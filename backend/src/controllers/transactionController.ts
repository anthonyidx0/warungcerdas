import type { Request, Response, NextFunction } from 'express';
import { pool, query, WIB_TODAY, wibDate, type DbClient } from '../config/db.js';
import type { BatchStatus } from '../types/index.js';
import { round2 } from '../utils/schemas.js';

type QueryableClient = Pick<DbClient, 'query'>;

interface TransactionHeaderRow {
  id: number;
  invoice_code: string;
  total_amount: string | number;
  has_stock_correction: boolean;
  payment_method: string;
  created_at: Date | string;
}

interface TransactionItemRow {
  product_id: number;
  product_name: string;
  unit: string;
  quantity: string | number;
  unit_price: string | number;
  subtotal: string | number;
}

interface CreateTransactionBody {
  idempotency_key: string;
  allow_negative_stock: boolean;
  payment_method: string;
  items: Array<{
    product_id: number;
    quantity: number;
  }>;
}

interface LockedProductRow {
  id: number;
  name: string;
  unit: string;
  sell_price: string | number;
  stock: string | number;
}

interface InsufficientItem {
  product_id: number;
  product_name: string;
  recorded_stock: number;
  requested_qty: number;
}

interface TransactionListQuery {
  date_from?: string;
  date_to?: string;
}

interface TransactionListRow extends TransactionHeaderRow {
  product_name: string | null;
}

async function buildTransactionResponse(
  dbClient: QueryableClient,
  txRow: TransactionHeaderRow
) {
  const { rows: itemRows } = await dbClient.query<TransactionItemRow>(
    `SELECT
       product_id,
       product_name,
       unit,
       quantity,
       unit_price,
       subtotal
     FROM transaction_items
     WHERE transaction_id = $1
     ORDER BY id ASC`,
    [txRow.id]
  );

  return {
    id: txRow.id,
    invoice_code: txRow.invoice_code,
    total_amount: Number(txRow.total_amount),
    has_stock_correction: txRow.has_stock_correction,
    payment_method: txRow.payment_method,
    created_at:
      txRow.created_at instanceof Date
        ? txRow.created_at.toISOString()
        : txRow.created_at,
    items: itemRows.map((item) => ({
      product_id: item.product_id,
      product_name: item.product_name,
      unit: item.unit,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      subtotal: Number(item.subtotal),
    })),
  };
}

export async function createTransaction(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const { idempotency_key, allow_negative_stock, payment_method, items } =
    req.body as CreateTransactionBody;

  // 1. Cek idempotency_key terlebih dahulu (pencegahan double submit / retry timeout)
  try {
    const { rows: existingTx } = await query<TransactionHeaderRow>(
      `SELECT id, invoice_code, total_amount, has_stock_correction, payment_method, created_at
       FROM transactions
       WHERE idempotency_key = $1
       LIMIT 1`,
      [idempotency_key]
    );

    if (existingTx[0]) {
      const data = await buildTransactionResponse({ query }, existingTx[0]);
      return res.status(200).json({
        success: true,
        message: 'Transaksi sudah tercatat sebelumnya',
        data,
      });
    }
  } catch (err) {
    return next(err);
  }

  // Gabungkan item jika product_id yang sama dikirim lebih dari sekali dalam satu keranjang
  const mergedMap = new Map<number, number>();
  for (const item of items) {
    const current = mergedMap.get(item.product_id) || 0;
    mergedMap.set(item.product_id, current + Number(item.quantity));
  }
  const normalizedItems = Array.from(mergedMap.entries())
    .map(([product_id, quantity]) => ({ product_id, quantity }))
    .sort((a, b) => a.product_id - b.product_id);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const productIds = normalizedItems.map((i) => i.product_id);
    const { rows: productRows } = await client.query<LockedProductRow>(
      `SELECT id, name, unit, sell_price, stock
       FROM products
       WHERE id IN ($1) AND is_active = TRUE
       ORDER BY id
       FOR UPDATE`,
      [productIds]
    );

    if (productRows.length !== normalizedItems.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        error_code: 'NOT_FOUND',
        message:
          'Salah satu produk dalam keranjang tidak ditemukan atau sudah dinonaktifkan',
      });
    }

    const productMap = new Map(productRows.map((p) => [p.id, p]));

    // Stok layak jual = stok tercatat dikurangi batch yang sudah lewat EXP (tidak boleh dijual).
    const { rows: expiredRows } = await client.query<{
      product_id: number;
      expired_qty: string | number;
    }>(
      `SELECT product_id, COALESCE(SUM(remaining_qty), 0) AS expired_qty
       FROM product_batches
       WHERE product_id IN ($1)
         AND status = 'active'
         AND remaining_qty > 0
         AND expired_date IS NOT NULL
         AND expired_date < ${WIB_TODAY}
       GROUP BY product_id`,
      [productIds]
    );
    const expiredQty = new Map(expiredRows.map((r) => [r.product_id, Number(r.expired_qty)]));
    const sellableOf = (p: LockedProductRow) =>
      Math.max(round2(Number(p.stock) - (expiredQty.get(p.id) ?? 0)), 0);

    const insufficientItems: InsufficientItem[] = [];
    let hasStockCorrection = false;
    let totalAmount = 0;

    for (const item of normalizedItems) {
      const product = productMap.get(item.product_id)!;
      const sellable = sellableOf(product);

      if (item.quantity > sellable) {
        hasStockCorrection = true;
        insufficientItems.push({
          product_id: product.id,
          product_name: product.name,
          recorded_stock: sellable,
          requested_qty: item.quantity,
        });
      }

      totalAmount += Number(product.sell_price) * item.quantity;
    }
    totalAmount = round2(totalAmount);

    // 2. Jika stok kurang dan belum dikonfirmasi pemilik, kembalikan 409 Conflict
    if (insufficientItems.length > 0 && !allow_negative_stock) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error_code: 'INSUFFICIENT_STOCK',
        message: 'Stok tercatat tidak mencukupi untuk beberapa barang',
        data: {
          insufficient_items: insufficientItems,
        },
      });
    }

    // 3. Simpan header transaksi & generate kode invoice harian (WIB)
    const wibDateCompact = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
    })
      .format(new Date())
      .replace(/-/g, '');

    const tempInvoice = `TMP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const header = await client.query(
      `INSERT INTO transactions (invoice_code, idempotency_key, total_amount, has_stock_correction, payment_method)
       VALUES ($1, $2, $3, $4, $5)`,
      [tempInvoice, idempotency_key, totalAmount, hasStockCorrection, payment_method]
    );
    const { rows: txRows } = await client.query<Omit<TransactionHeaderRow, 'invoice_code'>>(
      `SELECT id, total_amount, has_stock_correction, payment_method, created_at
       FROM transactions WHERE id = $1`,
      [header.insertId]
    );

    const insertedTx = txRows[0];
    const invoiceCode = `TRX-${wibDateCompact}-${String(insertedTx.id).padStart(3, '0')}`;
    await client.query(
      'UPDATE transactions SET invoice_code = $1 WHERE id = $2',
      [invoiceCode, insertedTx.id]
    );

    const tx: TransactionHeaderRow = {
      ...insertedTx,
      invoice_code: invoiceCode,
    };

    // 4. Simpan detail item, kurangi stok produk & batch layak jual (FEFO), catat mutasi.
    // Bila stok tercatat kurang, selisih ditambahkan lebih dulu sebagai mutasi CORRECTION
    // supaya saldo tidak pernah minus dan jejaknya tetap terbaca.
    for (const item of normalizedItems) {
      const product = productMap.get(item.product_id)!;
      const unitPrice = Number(product.sell_price);
      const subtotal = round2(unitPrice * item.quantity);
      const shortfall = Math.max(round2(item.quantity - sellableOf(product)), 0);
      let running = Number(product.stock);

      await client.query(
        `INSERT INTO transaction_items
           (transaction_id, product_id, product_name, unit, quantity, unit_price, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          tx.id,
          product.id,
          product.name,
          product.unit,
          item.quantity,
          unitPrice,
          subtotal,
        ]
      );

      if (shortfall > 0) {
        running = round2(running + shortfall);
        await client.query(
          `INSERT INTO stock_mutations
             (product_id, type, qty_change, stock_after, reference_note)
           VALUES ($1, 'CORRECTION', $2, $3, $4)`,
          [product.id, shortfall, running, `${invoiceCode}: koreksi, stok tercatat kurang ${shortfall}`]
        );
      }
      running = round2(running - item.quantity);

      await client.query(
        'UPDATE products SET stock = $1, updated_at = NOW() WHERE id = $2',
        [running, product.id]
      );

      // Hanya batch yang belum lewat EXP; EXP terdekat dijual lebih dulu, tanpa EXP paling akhir.
      let qtyToDeduct = round2(item.quantity - shortfall);
      let firstBatchId: number | null = null;
      const { rows: sellableBatches } = await client.query<{
        id: number;
        remaining_qty: string | number;
      }>(
        `SELECT id, remaining_qty
         FROM product_batches
         WHERE product_id = $1 AND status = 'active' AND remaining_qty > 0
           AND (expired_date IS NULL OR expired_date >= ${WIB_TODAY})
         ORDER BY (expired_date IS NULL), expired_date ASC, id ASC
         FOR UPDATE`,
        [product.id]
      );

      for (const batch of sellableBatches) {
        if (qtyToDeduct <= 0) break;
        const batchRem = Number(batch.remaining_qty);
        const deduct = Math.min(batchRem, qtyToDeduct);
        const nextRem = round2(batchRem - deduct);
        const nextStatus: BatchStatus = nextRem === 0 ? 'depleted' : 'active';

        await client.query(
          'UPDATE product_batches SET remaining_qty = $1, status = $2 WHERE id = $3',
          [nextRem, nextStatus, batch.id]
        );
        firstBatchId = firstBatchId ?? batch.id;
        qtyToDeduct = round2(qtyToDeduct - deduct);
      }

      await client.query(
        `INSERT INTO stock_mutations
           (product_id, batch_id, type, qty_change, stock_after, reference_note)
         VALUES ($1, $2, 'SALE', $3, $4, $5)`,
        [product.id, firstBatchId, -item.quantity, running, invoiceCode]
      );
    }

    await client.query('COMMIT');

    const data = await buildTransactionResponse({ query }, tx);
    return res.status(201).json({
      success: true,
      message: 'Transaksi berhasil disimpan',
      data,
    });
  } catch (err) {
    await client.query('ROLLBACK');

    // Jika terjadi race condition pada idempotency_key yang sama persis (kunci unik ganda)
    const dbError = err as { code?: string };
    if (dbError.code === 'ER_DUP_ENTRY') {
      const { rows: existingTx } = await query<TransactionHeaderRow>(
        `SELECT id, invoice_code, total_amount, has_stock_correction, payment_method, created_at
         FROM transactions
         WHERE idempotency_key = $1
         LIMIT 1`,
        [idempotency_key]
      );
      if (existingTx[0]) {
        const data = await buildTransactionResponse({ query }, existingTx[0]);
        return res.status(200).json({
          success: true,
          message: 'Transaksi sudah tercatat sebelumnya',
          data,
        });
      }
    }

    return next(err);
  } finally {
    client.release();
  }
}

export async function getTransactions(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { date_from, date_to } =
      req.query as unknown as TransactionListQuery;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (date_from) {
      params.push(date_from);
      conditions.push(`${wibDate('t.created_at')} >= $${params.length}`);
    }

    if (date_to) {
      params.push(date_to);
      conditions.push(`${wibDate('t.created_at')} <= $${params.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Satu baris per barang; dilipat per transaksi di sini (GROUP_CONCAT MySQL memotong teks panjang).
    const { rows } = await query<TransactionListRow>(
      `SELECT
         t.id,
         t.invoice_code,
         t.total_amount,
         t.has_stock_correction,
         t.payment_method,
         t.created_at,
         ti.product_name
       FROM transactions t
       LEFT JOIN transaction_items ti ON ti.transaction_id = t.id
       ${whereClause}
       ORDER BY t.created_at DESC, t.id DESC, ti.id ASC`,
      params
    );

    const folded = new Map<number, TransactionListRow & { item_names: string[] }>();
    for (const row of rows) {
      let entry = folded.get(row.id);
      if (!entry) {
        entry = { ...row, item_names: [] };
        folded.set(row.id, entry);
      }
      if (row.product_name) entry.item_names.push(row.product_name);
    }

    const data = [...folded.values()].map((row) => ({
      id: row.id,
      invoice_code: row.invoice_code,
      total_amount: Number(row.total_amount),
      item_count: row.item_names.length,
      item_names: row.item_names,
      payment_method: row.payment_method,
      has_stock_correction: row.has_stock_correction,
      created_at:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : row.created_at,
    }));

    return res.status(200).json({
      success: true,
      message: 'Riwayat transaksi berhasil dimuat',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTransactionById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id } = req.params;

    const { rows } = await query<TransactionHeaderRow>(
      `SELECT id, invoice_code, total_amount, has_stock_correction, payment_method, created_at
       FROM transactions
       WHERE id = $1
       LIMIT 1`,
      [id]
    );

    if (!rows[0]) {
      return res.status(404).json({
        success: false,
        error_code: 'NOT_FOUND',
        message: 'Transaksi tidak ditemukan',
      });
    }

    const data = await buildTransactionResponse({ query }, rows[0]);
    return res.status(200).json({
      success: true,
      message: 'Detail transaksi ditemukan',
      data,
    });
  } catch (err) {
    return next(err);
  }
}