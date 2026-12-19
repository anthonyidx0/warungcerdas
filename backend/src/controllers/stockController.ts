import type { Request, Response, NextFunction } from 'express';
import { pool } from '../config/db.js';
import { round2 } from '../utils/schemas.js';

interface AdjustBody {
  product_id: number;
  counted_qty: number;
  reason: string;
  notes?: string | null;
}

// Penyesuaian stok dari hitungan fisik (cek stok). Selisih dicatat sebagai mutasi CORRECTION.
export async function adjustStock(req: Request, res: Response, next: NextFunction) {
  const client = await pool.connect();
  try {
    const { product_id, counted_qty, reason, notes } = req.body as AdjustBody;
    await client.query('BEGIN');

    const { rows } = await client.query<{ id: number; stock: string | number }>(
      'SELECT id, stock FROM products WHERE id = $1 AND is_active = TRUE FOR UPDATE',
      [product_id]
    );
    const product = rows[0];
    if (!product) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        error_code: 'NOT_FOUND',
        message: 'Produk tidak ditemukan',
      });
    }

    const before = Number(product.stock);
    const counted = round2(Number(counted_qty));
    const change = round2(counted - before);

    if (change === 0) {
      await client.query('ROLLBACK');
      return res.status(200).json({
        success: true,
        message: 'Stok sudah sesuai hitungan, tidak ada perubahan',
        data: { product_id, stock_before: before, stock_after: before, change: 0 },
      });
    }

    let batchId: number | null = null;
    if (change > 0) {
      // Barang lebih dari catatan: dicatat sebagai batch baru tanpa EXP.
      const inserted = await client.query(
        `INSERT INTO product_batches (product_id, quantity_in, remaining_qty, buy_price, supplier)
         VALUES ($1, $2, $2, 0, 'Penyesuaian stok')`,
        [product_id, change]
      );
      batchId = inserted.insertId;
    } else {
      // Barang kurang: kurangi batch aktif, EXP terdekat lebih dulu.
      let left = -change;
      const { rows: batches } = await client.query<{ id: number; remaining_qty: string | number }>(
        `SELECT id, remaining_qty FROM product_batches
         WHERE product_id = $1 AND status = 'active' AND remaining_qty > 0
         ORDER BY (expired_date IS NULL), expired_date ASC, id ASC
         FOR UPDATE`,
        [product_id]
      );
      for (const batch of batches) {
        if (left <= 0) break;
        const remaining = Number(batch.remaining_qty);
        const take = Math.min(remaining, left);
        const next = round2(remaining - take);
        await client.query(
          'UPDATE product_batches SET remaining_qty = $1, status = $2 WHERE id = $3',
          [next, next === 0 ? 'disposed' : 'active', batch.id]
        );
        batchId = batchId ?? batch.id;
        left = round2(left - take);
      }
    }

    await client.query('UPDATE products SET stock = $1, updated_at = NOW() WHERE id = $2', [
      counted,
      product_id,
    ]);
    await client.query(
      `INSERT INTO stock_mutations (product_id, batch_id, type, qty_change, stock_after, reference_note)
       VALUES ($1, $2, 'CORRECTION', $3, $4, $5)`,
      [product_id, batchId, change, counted, `Disesuaikan, ${reason}${notes ? `: ${notes}` : ''}`.slice(0, 255)]
    );
    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: 'Penyesuaian stok berhasil dicatat',
      data: { product_id, stock_before: before, stock_after: counted, change },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}
