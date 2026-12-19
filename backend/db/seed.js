// Menyiapkan database: tabel, akun pemilik, penyeragaman kategori/satuan lama, dan sedikit data awal.
// Jalankan: pnpm seed   (butuh DATABASE_URL; OWNER_PASSWORD wajib di server produksi)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { pool, WIB_TODAY } from '../src/config/db.js';
import { DETECTOR_SKUS } from './detector-skus.js';
import { insertPhotoSkus } from './photo-skus.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';

// Kategori/satuan versi lama (14 dan 13 nilai) -> versi baru yang sama dengan data Data Science.
const CATEGORY_MAP = {
  'Beras & Biji-bijian': 'Bahan Pokok',
  'Minyak, Gula & Tepung': 'Bahan Pokok',
  'Telur & Produk Segar': 'Bahan Pokok',
  'Mie & Makanan Instan': 'Mi & Makanan Instan',
  'Bumbu Dapur & Penyedap': 'Bumbu & Penyedap',
  'Minuman Kemasan & Botol': 'Minuman',
  'Kopi, Teh & Seduhan': 'Kopi & Teh',
  'Makanan Ringan & Biskuit': 'Makanan Ringan & Roti',
  'Roti & Kue Kemasan': 'Makanan Ringan & Roti',
  'Sabun, Sampo & Perawatan Diri': 'Perawatan Diri',
  'Detergen & Kebersihan Rumah': 'Kebersihan Rumah',
  'Kebutuhan Bayi & Kesehatan': 'Lain-lain',
  'Rokok & Korek Api': 'Lain-lain',
  'Gas, Galon & Perlengkapan Umum': 'Lain-lain',
};
const UNIT_MAP = { renteng: 'renceng', karung: 'pak', bal: 'dus', gram: 'pcs', tabung: 'pcs', galon: 'botol' };

const STARTER = [
  { name: 'Telur Ayam', category: 'Bahan Pokok', unit: 'kg', sell_price: 30000, buy_price: 27000, qty: 12.5, min_stock: 3, fav: true, exp_days: 20 },
  { name: 'Beras Medium', category: 'Bahan Pokok', unit: 'kg', sell_price: 14000, buy_price: 12500, qty: 80, min_stock: 10, fav: true, exp_days: 200 },
  { name: 'Minyak Goreng Bimoli 1L', category: 'Minyak Goreng', unit: 'pcs', sell_price: 19000, buy_price: 17000, qty: 15, min_stock: 5, fav: true, exp_days: 300 },
  { name: 'Kopi Kapal Api Special', category: 'Kopi & Teh', unit: 'renceng', sell_price: 15000, buy_price: 13000, qty: 10, min_stock: 3, fav: true, exp_days: 150 },
  ...DETECTOR_SKUS,
];

async function seed() {
  const client = await pool.connect();
  try {
    // CREATE TABLE di MySQL tidak bisa dibatalkan (commit otomatis), jadi dijalankan di luar transaksi, satu per satu.
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8')
      .split('\n').filter((line) => !line.trim().startsWith('--')).join('\n');
    for (const statement of schemaSql.split(';').map((s) => s.trim()).filter(Boolean)) {
      await client.query(statement);
    }
    await client.query('BEGIN');

    // Akun pemilik. Kata sandi dari OWNER_PASSWORD, tidak pernah ditulis di kode atau dokumentasi.
    const ownerPassword = process.env.OWNER_PASSWORD || (isProd ? '' : 'password123');
    const { rows: users } = await client.query('SELECT id FROM users WHERE username = $1', ['pakdede']);
    if (!users[0] && !ownerPassword) {
      throw new Error('OWNER_PASSWORD wajib diisi di server produksi untuk membuat akun pakdede.');
    }
    if (ownerPassword) {
      const hash = await bcrypt.hash(ownerPassword, 10);
      await client.query(
        `INSERT INTO users (name, username, password_hash) VALUES ('Pak Dede', 'pakdede', $1)
         ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
        [hash]
      );
    }

    // Penyeragaman data lama (aman dijalankan berulang).
    for (const [from, to] of Object.entries(CATEGORY_MAP)) {
      await client.query('UPDATE products SET category = $1 WHERE category = $2', [to, from]);
    }
    for (const [from, to] of Object.entries(UNIT_MAP)) {
      await client.query('UPDATE products SET unit = $1 WHERE unit = $2', [to, from]);
    }
    await client.query(
      `UPDATE products SET category = 'Susu' WHERE name LIKE 'Bear Brand%' OR name LIKE 'Ultra Milk%'`
    );

    const { rows: existing } = await client.query('SELECT COUNT(*) AS count FROM products');
    if (existing[0].count === 0) {
      for (const item of STARTER) {
        const product = await client.query(
          `INSERT INTO products (name, category, unit, sell_price, stock, min_stock, is_favorite)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [item.name, item.category, item.unit, item.sell_price, item.qty, item.min_stock, item.fav]
        );
        const batch = await client.query(
          `INSERT INTO product_batches (product_id, quantity_in, remaining_qty, buy_price, expired_date, supplier)
           VALUES ($1, $2, $2, $3, DATE_ADD(${WIB_TODAY}, INTERVAL $4 DAY), 'Stok awal')`,
          [product.insertId, item.qty, item.buy_price, item.exp_days]
        );
        await client.query(
          `INSERT INTO stock_mutations (product_id, batch_id, type, qty_change, stock_after, reference_note)
           VALUES ($1, $2, 'IN', $3, $3, 'Stok awal katalog')`,
          [product.insertId, batch.insertId, item.qty]
        );
      }
    }

    await insertPhotoSkus(client);

    await client.query('COMMIT');
    console.log('Schema & seed data berhasil dijalankan.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Gagal menjalankan seed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
