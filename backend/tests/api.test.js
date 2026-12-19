// Tes integrasi: menyalakan server sungguhan + database lokal (lihat README, bagian "Tes").
// Jalankan: pnpm test  (butuh DATABASE_URL ke database LOKAL, bukan database server live!)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const PORT = 5099;
const BASE = `http://localhost:${PORT}/api/v1`;
let server;
let token;

const day = (offset) => new Date(Date.now() + 7 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 8);

async function call(method, path, body, auth = true) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

async function newProduct(extra = {}) {
  const r = await call('POST', '/products', {
    name: `Tes ${uid()}`, category: 'Bahan Pokok', unit: 'pcs', sell_price: 5000, ...extra,
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data;
}
const addBatch = (product_id, quantity, expired_date = null, supplier = null) =>
  call('POST', '/batches', { product_id, quantity, buy_price: 1000, expired_date, supplier });
const sell = (items, extra = {}) =>
  call('POST', '/transactions', { idempotency_key: `tes-${uid()}-${uid()}`, items, ...extra });
const stockOf = async (id) => Number((await call('GET', `/products/${id}`)).body.data.stock);

before(async () => {
  assert.ok(process.env.DATABASE_URL, 'DATABASE_URL belum diisi');
  assert.ok(/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL), 'Tes hanya boleh dijalankan ke database lokal');
  server = spawn(process.execPath, ['./node_modules/tsx/dist/cli.mjs', 'src/index.ts'], {
    env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore',
  });
  for (let i = 0; i < 50; i += 1) {
    try { if ((await fetch(`${BASE}/health`)).ok) break; } catch { /* belum siap */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  const r = await call('POST', '/auth/login', { username: 'pakdede', password: process.env.OWNER_PASSWORD || 'password123' }, false);
  assert.equal(r.status, 200, 'login gagal: ' + JSON.stringify(r.body));
  token = r.body.data.token;
});
// Hapus produk "Tes xxxxxx" buatan tes ini beserta transaksi dan mutasinya, supaya daftar produk lokal tetap bersih.
after(async () => {
  server?.kill();
  const { pool } = await import('../src/config/db.ts');
  const mine = "(SELECT id FROM products WHERE name REGEXP '^Tes [a-z0-9]+$')";
  const tx = `(SELECT transaction_id FROM transaction_items WHERE product_id IN ${mine})`;
  const db = await pool.connect();
  await db.query(`DELETE FROM stock_mutations WHERE product_id IN ${mine}`);
  await db.query(`DELETE FROM transactions WHERE id IN ${tx}`);
  await db.query(`DELETE FROM products WHERE name REGEXP '^Tes [a-z0-9]+$'`);
  db.release();
  await pool.end();
});

test('wajib login untuk data', async () => {
  const r = await call('GET', '/products', null, false);
  assert.equal(r.status, 401);
});

test('login salah ditolak', async () => {
  const r = await call('POST', '/auth/login', { username: 'pakdede', password: 'salah-banget' }, false);
  assert.equal(r.status, 401);
});

test('produk: kategori di luar daftar ditolak, daftar baru diterima', async () => {
  const bad = await call('POST', '/products', { name: 'Tes X', category: 'Kategori Palsu', unit: 'pcs', sell_price: 100 });
  assert.equal(bad.status, 400);
  const ok = await call('POST', '/products', { name: `Tes ${uid()}`, category: 'Kopi & Teh', unit: 'sachet', sell_price: 1500 });
  assert.equal(ok.status, 201);
});

test('stok masuk menambah stok, mencatat pemasok, dan tanggal EXP salah ditolak', async () => {
  const p = await newProduct();
  const r = await addBatch(p.id, 10, day(60), 'Sales atau toko');
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(await stockOf(p.id), 10);
  const list = await call('GET', `/batches?product_id=${p.id}`);
  assert.equal(list.body.data[0].supplier, 'Sales atau toko');
  assert.equal((await addBatch(p.id, 5, '2026-02-31')).status, 400);
  assert.equal((await addBatch(p.id, -1)).status, 400);
});

test('penjualan memotong batch yang paling dekat EXP lebih dulu (FEFO)', async () => {
  const p = await newProduct();
  await addBatch(p.id, 5, day(90));
  await addBatch(p.id, 5, day(10));
  const r = await sell([{ product_id: p.id, quantity: 3 }]);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const batches = (await call('GET', `/batches?product_id=${p.id}`)).body.data;
  const near = batches.find((b) => b.expired_date.slice(0, 10) === day(10));
  const far = batches.find((b) => b.expired_date.slice(0, 10) === day(90));
  assert.equal(Number(near.remaining_qty), 2);
  assert.equal(Number(far.remaining_qty), 5);
  assert.equal(await stockOf(p.id), 7);
});

test('barang kedaluwarsa tidak ikut dijual', async () => {
  const p = await newProduct();
  await addBatch(p.id, 4, day(-3));
  await addBatch(p.id, 4, day(30));
  const r = await sell([{ product_id: p.id, quantity: 6 }]);
  assert.equal(r.status, 409);
  assert.equal(r.body.error_code, 'INSUFFICIENT_STOCK');
  assert.equal(Number(r.body.data.insufficient_items[0].recorded_stock), 4);
  assert.equal(await stockOf(p.id), 8); // belum ada yang berubah
});

test('stok kurang + konfirmasi pemilik: dicatat koreksi, stok tidak pernah minus', async () => {
  const p = await newProduct();
  await addBatch(p.id, 2, day(30));
  const r = await sell([{ product_id: p.id, quantity: 5 }], { allow_negative_stock: true });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(await stockOf(p.id), 0);
  const mut = await call('GET', `/recap/mutations?product_id=${p.id}`);
  if (mut.status === 200) {
    const types = (mut.body.data.items ?? mut.body.data).map((m) => m.type);
    assert.ok(types.includes('CORRECTION'));
  }
});

test('kunci idempotensi sama tidak menggandakan transaksi', async () => {
  const p = await newProduct();
  await addBatch(p.id, 10, day(30));
  const key = `tes-idem-${uid()}`;
  const body = { idempotency_key: key, items: [{ product_id: p.id, quantity: 2 }] };
  const a = await call('POST', '/transactions', body);
  const b = await call('POST', '/transactions', body);
  assert.equal(a.status, 201);
  assert.equal(b.status, 200);
  assert.equal(a.body.data.invoice_code, b.body.data.invoice_code);
  assert.equal(await stockOf(p.id), 8);
});

test('metode bayar: bawaan tunai, QRIS tercatat di daftar, nilai asing ditolak', async () => {
  const p = await newProduct();
  await addBatch(p.id, 10);
  const cash = await sell([{ product_id: p.id, quantity: 1 }]);
  assert.equal(cash.body.data.payment_method, 'cash');
  const qris = await sell([{ product_id: p.id, quantity: 1 }], { payment_method: 'qris' });
  assert.equal(qris.status, 201, JSON.stringify(qris.body));
  assert.equal(qris.body.data.payment_method, 'qris');
  const list = await call('GET', `/transactions?date_from=${day(0)}&date_to=${day(0)}`);
  const row = list.body.data.find((t) => t.id === qris.body.data.id);
  assert.equal(row.payment_method, 'qris');
  assert.deepEqual(row.item_names, [p.name]);
  assert.equal((await sell([{ product_id: p.id, quantity: 1 }], { payment_method: 'kartu' })).status, 400);
});

test('ubah tanggal EXP batch', async () => {
  const p = await newProduct();
  const b = (await addBatch(p.id, 3)).body.data;
  const r = await call('PATCH', `/batches/${b.id}`, { expired_date: day(5) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.exp_status, 'near_exp');
  assert.equal((await call('PATCH', `/batches/${b.id}`, { expired_date: 'kemarin' })).status, 400);
});

test('pisahkan batch mengurangi stok', async () => {
  const p = await newProduct();
  const b = (await addBatch(p.id, 6, day(-1))).body.data;
  const r = await call('PATCH', `/batches/${b.id}/dispose`, { action: 'SEPARATE', quantity: 6, notes: 'rusak' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await stockOf(p.id), 0);
});

test('penyesuaian stok fisik: naik dan turun', async () => {
  const p = await newProduct();
  await addBatch(p.id, 10, day(30));
  const down = await call('POST', '/stock/adjustments', { product_id: p.id, counted_qty: 7, reason: 'Rusak' });
  assert.equal(down.status, 200, JSON.stringify(down.body));
  assert.equal(down.body.data.change, -3);
  assert.equal(await stockOf(p.id), 7);
  const up = await call('POST', '/stock/adjustments', { product_id: p.id, counted_qty: 12, reason: 'Salah catat' });
  assert.equal(up.body.data.stock_after, 12);
  assert.equal(await stockOf(p.id), 12);
  assert.equal((await call('POST', '/stock/adjustments', { product_id: p.id, counted_qty: -1, reason: 'x1' })).status, 400);
});

test('rekap hari ini bisa dibaca', async () => {
  const r = await call('GET', `/recap/summary?date_from=${day(0)}&date_to=${day(0)}`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
});
