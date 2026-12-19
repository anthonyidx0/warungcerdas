// Memasukkan dataset simulasi tim Data Science (40 SKU, 262 batch, 3.007 transaksi) ke database,
// supaya Rekap dan Dasbor langsung berisi. SEMUA DATA INI SIMULASI, bukan data riil Toko Dede.
//
// Pakai: pnpm import:simulasi -- --dir=../data-science/dataset --reset
//   --dir     folder dataset (berisi operasional/*.csv). Bawaan: ../data-science/dataset
//   --reset   WAJIB bila tabel produk sudah berisi: semua produk, batch, transaksi, dan mutasi dihapus dulu
//             (akun pemilik tidak disentuh).
//   --shift=N geser semua tanggal sebanyak N hari. Bawaan: otomatis, supaya tanggal acuan data (1 Des 2026)
//             jatuh pada hari ini dan filter "7 hari" di Dasbor tidak kosong. --shift=0 = tanpa geser.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, WIB_TODAY } from '../src/config/db.js';
import { DETECTOR_SKUS } from './detector-skus.js';
import { insertPhotoSkus } from './photo-skus.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
    const [k, v] = a.slice(2).split('=');
    return [k, v ?? true];
  })
);
const dir = path.resolve(__dirname, args.dir || '../../data-science/dataset');

// Pembaca CSV sederhana (mendukung tanda kutip dan koma di dalam kutip).
function readCsv(file) {
  const text = fs.readFileSync(path.join(dir, 'operasional', file), 'utf8').replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

const REF_DATE = '2026-12-01'; // tanggal acuan dataset
const jakartaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const dayDiff = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);
const shift = args.shift !== undefined ? Number(args.shift) : dayDiff(jakartaToday(), REF_DATE);
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const day = (d) => (d ? addDays(d.slice(0, 10), shift) : null);
// "2026-09-01 06:00:00" (WIB) -> ISO dengan zona waktu, tanggal sudah digeser.
const stamp = (t) => new Date(`${day(t)}T${t.slice(11, 19)}+07:00`).toISOString().slice(0, 19).replace('T', ' ');
const num = (v) => (v === '' ? null : Number(v));

// Tiga produk dataset sama dengan SKU yang dikenali model foto. Namanya disamakan dengan nama model, supaya tidak ada produk ganda.
const RENAME = {
  'Indomie Goreng': 'Indomie Mi Goreng 85g',
  'Indomie Soto': 'Indomie Rasa Soto Mie 70g',
  'Mie Sedaap Goreng': 'Mie Sedaap Goreng 90g',
};
const MUT = { masuk: 'IN', jual: 'SALE', pisah: 'SEPARATE', retur: 'RETURN', koreksi: 'CORRECTION' };
const BATCH = { aktif: 'active', habis: 'depleted', dipisah: 'disposed', diretur: 'disposed' };

async function main() {
  const client = await pool.connect();
  try {
    const produk = readCsv('produk.csv');
    const batches = readCsv('batch_barang_masuk.csv');
    const trx = readCsv('transaksi.csv');
    const items = readCsv('transaksi_item.csv');
    const muts = readCsv('mutasi_stok.csv');
    const saldo = new Map(readCsv('saldo_stok_per_tgl_acuan.csv').map((r) => [r.product_id, Number(r.saldo_total)]));

    const { rows: n } = await client.query('SELECT COUNT(*) AS c FROM products');
    if (n[0].c > 0 && !args.reset) {
      throw new Error('Tabel produk sudah berisi. Tambahkan --reset untuk mengganti seluruh data produk dan transaksi.');
    }
    // TRUNCATE di MySQL commit otomatis dan butuh pemeriksaan kunci asing dimatikan, jadi dijalankan sebelum transaksi impor.
    await client.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of ['transaction_items', 'transactions', 'stock_mutations', 'product_batches', 'ai_logs', 'products']) {
      await client.query(`TRUNCATE TABLE ${table}`);
    }
    await client.query('SET FOREIGN_KEY_CHECKS = 1');
    await client.query('BEGIN');

    // Produk
    const pid = new Map();
    for (const p of produk) {
      const r = await client.query(
        `INSERT INTO products (name, category, unit, sell_price, stock, min_stock, is_favorite)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [RENAME[p.nama_produk] ?? p.nama_produk, p.kategori, p.satuan, Number(p.harga_jual), saldo.get(p.product_id) ?? 0, Number(p.stok_minimum), p.is_favorit === '1']
      );
      pid.set(p.product_id, r.insertId);
    }

    // Batch barang masuk
    const bid = new Map();
    for (const b of batches) {
      const r = await client.query(
        `INSERT INTO product_batches (product_id, quantity_in, remaining_qty, buy_price, expired_date, supplier, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [pid.get(b.product_id), Number(b.jumlah_masuk), Number(b.sisa_per_tgl_acuan), Number(b.harga_beli_satuan),
          day(b.tanggal_exp) , b.pemasok, BATCH[b.status_batch], stamp(b.waktu_masuk)]
      );
      bid.set(b.batch_id, r.insertId);
    }

    // Transaksi + item
    const perDay = new Map();
    const tid = new Map();
    const productInfo = new Map(produk.map((p) => [p.product_id, p]));
    const itemsByTrx = new Map();
    for (const i of items) {
      if (!itemsByTrx.has(i.transaksi_id)) itemsByTrx.set(i.transaksi_id, []);
      itemsByTrx.get(i.transaksi_id).push(i);
    }
    for (const t of trx) {
      const d = day(t.waktu).replace(/-/g, '');
      const seq = (perDay.get(d) ?? 0) + 1;
      perDay.set(d, seq);
      const list = itemsByTrx.get(t.transaksi_id) ?? [];
      const r = await client.query(
        `INSERT INTO transactions (invoice_code, idempotency_key, total_amount, has_stock_correction, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [`TRX-${d}-${String(seq).padStart(3, '0')}`, `sim-${t.transaksi_id}`, Number(t.total),
          list.some((i) => i.keterangan.includes('koreksi')), stamp(t.waktu)]
      );
      tid.set(t.transaksi_id, r.insertId);
    }
    for (const i of items) {
      const p = productInfo.get(i.product_id);
      await client.query(
        `INSERT INTO transaction_items (transaction_id, product_id, product_name, unit, quantity, unit_price, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [tid.get(i.transaksi_id), pid.get(i.product_id), RENAME[p.nama_produk] ?? p.nama_produk, p.satuan, Number(i.qty), Number(i.harga_satuan), Number(i.subtotal)]
      );
    }

    // Mutasi stok
    for (const m of muts) {
      await client.query(
        `INSERT INTO stock_mutations (product_id, batch_id, type, qty_change, stock_after, reference_note, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [pid.get(m.product_id), bid.get(m.batch_id) ?? null, MUT[m.jenis_mutasi], Number(m.qty),
          Number(m.saldo_produk_setelah), (m.keterangan || m.ref_id || '').slice(0, 255), stamp(m.waktu)]
      );
    }

    // 8 produk yang dikenali model foto, supaya "hitung dari foto" cocok dengan katalog.
    const renamed = new Set(Object.values(RENAME));
    const extra = DETECTOR_SKUS.filter((s) => !renamed.has(s.name));
    for (const s of extra) {
      const p = await client.query(
        `INSERT INTO products (name, category, unit, sell_price, stock, min_stock, is_favorite)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [s.name, s.category, s.unit, s.sell_price, s.qty, s.min_stock, s.fav]
      );
      const b = await client.query(
        `INSERT INTO product_batches (product_id, quantity_in, remaining_qty, buy_price, expired_date, supplier)
         VALUES ($1, $2, $2, $3, DATE_ADD(${WIB_TODAY}, INTERVAL $4 DAY), 'Stok awal')`,
        [p.insertId, s.qty, s.buy_price, s.exp_days]
      );
      await client.query(
        `INSERT INTO stock_mutations (product_id, batch_id, type, qty_change, stock_after, reference_note)
         VALUES ($1, $2, 'IN', $3, $3, 'Stok awal katalog')`,
        [p.insertId, b.insertId, s.qty]
      );
    }

    const photoSkus = await insertPhotoSkus(client);

    await client.query('COMMIT');
    console.log(`Impor data simulasi selesai (tanggal digeser ${shift} hari): ${produk.length} produk + ${extra.length} SKU detektor + ${photoSkus} SKU model foto tim tambahan, ${batches.length} batch, ${trx.length} transaksi, ${items.length} item, ${muts.length} mutasi.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Gagal impor:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
