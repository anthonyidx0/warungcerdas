import test from 'node:test';
import assert from 'node:assert/strict';
import { createHttp } from '../src/services/http.js';
import { createApiTransactionService } from '../src/services/transactionService.js';
import { createApiProductService } from '../src/services/productService.js';
import { createMockApi } from '../src/services/mock/mockApi.js';
import { createCheckout } from '../src/features/kasir/lib/checkout.js';
import { addQty } from '../src/features/kasir/lib/cart.js';

const mock = (scenario) => createMockApi({ scenario, delay: 5 });
async function cartOf(api, id, qty) {
  const product = (await api.products.list()).find((p) => p.id === id);
  return { lines: addQty([], product, qty), key: null };
}
const stockOf = async (api, id) => (await api.products.list()).find((p) => p.id === id).stock;

test('simpan mengurangi stok di service dan menambah ringkasan', async () => {
  const api = mock();
  const before = await api.transactions.summaryToday();
  const checkout = createCheckout(api.transactions);
  const tx = await checkout.submit(await cartOf(api, 'P021', 3), false, () => {});
  assert.equal(tx.total, 4500);
  assert.equal(await stockOf(api, 'P021'), 37);
  assert.equal((await api.transactions.summaryToday()).count, before.count + 1);
});

test('dua ketukan beruntun hanya satu transaksi', async () => {
  const api = mock();
  const checkout = createCheckout(api.transactions);
  const cart = await cartOf(api, 'P021', 1);
  const [a, b] = await Promise.all([checkout.submit(cart, false, () => {}), checkout.submit(cart, false, () => {})]);
  assert.ok(a);
  assert.equal(b, null);
  assert.equal(await stockOf(api, 'P021'), 39);
});

test('balasan hilang lalu coba lagi: tidak tercatat dua kali', async () => {
  const api = mock('timeout');
  const checkout = createCheckout(api.transactions);
  let cart = await cartOf(api, 'P021', 2);
  const keep = (key) => { cart = { ...cart, key }; };
  await assert.rejects(checkout.submit(cart, false, keep), { code: 'TIMEOUT' });
  await checkout.submit(cart, false, keep);
  assert.equal(await stockOf(api, 'P021'), 38);
});

test('balasan hilang, keranjang diubah: diberi tahu sudah tersimpan', async () => {
  const api = mock('timeout');
  const checkout = createCheckout(api.transactions);
  let cart = await cartOf(api, 'P021', 2);
  const keep = (key) => { cart = { ...cart, key }; };
  await assert.rejects(checkout.submit(cart, false, keep));
  cart = { ...cart, lines: [{ ...cart.lines[0], qty: 5 }] };
  await assert.rejects(checkout.submit(cart, false, keep), (e) => e.code === 'ALREADY_SAVED' && e.transaction.total === 3000);
  assert.equal(await stockOf(api, 'P021'), 38);
});

test('stok kurang ditolak; dengan koreksi tersimpan dan selisih dicatat', async () => {
  const api = mock();
  const checkout = createCheckout(api.transactions);
  const cart = await cartOf(api, 'P002', 5);
  await assert.rejects(checkout.submit(cart, false, () => {}), { code: 'INSUFFICIENT_STOCK' });
  assert.equal(await stockOf(api, 'P002'), 4);
  const tx = await checkout.submit(cart, true, () => {});
  assert.equal(tx.hasCorrection, true);
  assert.equal(await stockOf(api, 'P002'), 0); // sama seperti backend: kekurangan dicatat sebagai koreksi, stok tidak pernah minus
});

const envelope = (data, message = 'ok') => ({ success: true, message, data });
const reply = (http, status, body) => {
  http.defaults.adapter = async (config) => {
    const response = { data: body, status, statusText: '', headers: {}, config };
    if (status >= 400) throw Object.assign(new Error('x'), { config, response });
    return response;
  };
};
const fail = (http, code) => {
  http.defaults.adapter = async (config) => { throw Object.assign(new Error('x'), { config, code }); };
};
const backendTx = (items, total) => ({
  id: 102, invoice_code: 'TRX-20261212-001', total_amount: total, has_stock_correction: false,
  created_at: '2026-12-12T03:00:00Z',
  items: items.map(([product_id, quantity, unit_price]) => ({
    product_id, product_name: `P${product_id}`, unit: 'pcs', quantity, unit_price, subtotal: quantity * unit_price,
  })),
});

test('produk: snake_case backend dipetakan ke bentuk frontend', async () => {
  const http = createHttp('http://x/api/v1');
  reply(http, 200, envelope([
    { id: 1, name: 'Telur Ayam Negeri', category: 'Bahan Pokok', unit: 'kg', sell_price: '28000.00',
      stock: '12.50', min_stock: '5.00', is_favorite: true, nearest_exp_date: '2026-12-20', nearest_exp_status: 'near_exp' },
    { id: 2, name: 'Kopi', category: 'Kopi & Teh', unit: 'renceng', sell_price: 15000,
      stock: 0, min_stock: 3, is_favorite: false, nearest_exp_date: null, nearest_exp_status: 'expired' },
  ]));
  const [telur, kopi] = await createApiProductService(http).list();
  assert.deepEqual(telur, {
    id: 1, name: 'Telur Ayam Negeri', category: 'Bahan Pokok', unit: 'kg', price: 28000, stock: 12.5,
    isWeighed: true, isFavorite: true, lowStockThreshold: 5, isExpired: false, nearExpiry: true, nearestExpDate: "2026-12-20",
  });
  assert.equal(kopi.isWeighed, false);
  assert.equal(kopi.isExpired, true);
});

test('transaksi: body sesuai kontrak (idempotency_key di body, tanpa harga) dan hasil dipetakan', async () => {
  let seen;
  const http = createHttp('http://x/api/v1');
  http.defaults.adapter = async (config) => {
    seen = config;
    return { data: envelope(backendTx([[1, 2, 28000], [4, 3, 15000]], 101000)), status: 201, statusText: '', headers: {}, config };
  };
  const tx = await createApiTransactionService(http).create({
    items: [{ productId: 1, qty: 2, unitPrice: 28000 }, { productId: 4, qty: 3, unitPrice: 15000 }],
    allowStockCorrection: false,
  }, 'key-12345678');
  const body = JSON.parse(seen.data);
  assert.equal(seen.url, '/transactions');
  assert.equal(seen.headers['Idempotency-Key'], undefined);
  assert.deepEqual(body, {
    idempotency_key: 'key-12345678', allow_negative_stock: false, payment_method: 'cash',
    items: [{ product_id: 1, quantity: 2 }, { product_id: 4, quantity: 3 }],
  });
  assert.equal(tx.number, 'TRX-20261212-001');
  assert.equal(tx.total, 101000);
  assert.equal(tx.items[0].qty, 2);
});

test('transaksi: metode bayar dikirim apa adanya', async () => {
  let sent;
  const http = createHttp('http://x/api/v1');
  http.defaults.adapter = async (config) => {
    sent = JSON.parse(config.data);
    return { data: envelope(backendTx([[1, 2, 28000]], 56000)), status: 201, statusText: '', headers: {}, config };
  };
  await createApiTransactionService(http).create(
    { items: [{ productId: 1, qty: 2, unitPrice: 28000 }], allowStockCorrection: false, paymentMethod: 'qris' }, 'key-12345678');
  assert.equal(sent.payment_method, 'qris');
});

test('transaksi: kunci sama tetapi isi keranjang berbeda dikenali, bukan dianggap berhasil', async () => {
  const http = createHttp('http://x/api/v1');
  reply(http, 200, envelope(backendTx([[1, 2, 28000]], 56000), 'Transaksi sudah tercatat sebelumnya'));
  await assert.rejects(
    createApiTransactionService(http).create({ items: [{ productId: 1, qty: 3, unitPrice: 28000 }], allowStockCorrection: false }, 'key-12345678'),
    (e) => e.code === 'ALREADY_SAVED' && e.transaction.total === 56000,
  );
});

test('transaksi: kunci sama dan isi sama (balasan hilang lalu coba lagi) dianggap berhasil', async () => {
  const http = createHttp('http://x/api/v1');
  reply(http, 200, envelope(backendTx([[1, 2, 28000]], 56000)));
  const tx = await createApiTransactionService(http).create({
    items: [{ productId: 1, qty: 1, unitPrice: 28000 }, { productId: 1, qty: 1, unitPrice: 28000 }], allowStockCorrection: false,
  }, 'key-12345678');
  assert.equal(tx.total, 56000);
});

test('ringkasan hari ini dari /recap/summary', async () => {
  let seen;
  const http = createHttp('http://x/api/v1');
  http.defaults.adapter = async (config) => {
    seen = config;
    return { data: envelope({ sales_summary: { total_revenue: 850000, total_transactions: 24, total_items_sold: 68 } }), status: 200, statusText: '', headers: {}, config };
  };
  const summary = await createApiTransactionService(http).summaryToday();
  assert.equal(seen.url, '/recap/summary');
  assert.match(seen.params.date_from, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(seen.params.date_from, seen.params.date_to);
  assert.deepEqual(summary, { count: 24, total: 850000 });
});

test('error backend dipetakan ke kode frontend', async () => {
  const http = createHttp('http://x/api/v1');
  const api = createApiTransactionService(http);
  const call = () => api.create({ items: [{ productId: 1, qty: 1, unitPrice: 1 }], allowStockCorrection: false }, 'key-12345678');
  for (const [status, body, expected] of [
    [401, { success: false, error_code: 'INVALID_TOKEN', message: 'x' }, 'UNAUTHORIZED'],
    [404, { success: false, error_code: 'NOT_FOUND', message: 'x' }, 'NOT_FOUND'],
    [400, { success: false, error_code: 'VALIDATION_ERROR', message: 'x', errors: [] }, 'VALIDATION'],
    [500, { success: false, error_code: 'INTERNAL_SERVER_ERROR', message: 'x' }, 'SERVER'],
    [502, null, 'TIMEOUT'],
    [503, null, 'TIMEOUT'],
    [504, { success: false, error_code: 'SERVER_TIMEOUT', retry_after_minutes: 15 }, 'TIMEOUT'],
  ]) {
    reply(http, status, body);
    await assert.rejects(call(), { code: expected }, `HTTP ${status}`);
  }
  fail(http, 'ECONNABORTED');
  await assert.rejects(call(), { code: 'TIMEOUT' });
  fail(http, 'ERR_NETWORK');
  await assert.rejects(call(), { code: 'NETWORK' });

  reply(http, 409, { success: false, error_code: 'INSUFFICIENT_STOCK', message: 'x',
    data: { insufficient_items: [{ product_id: 1, product_name: 'Telur', recorded_stock: 1, requested_qty: 2 }] } });
  await assert.rejects(call(), (e) => e.code === 'INSUFFICIENT_STOCK' && e.details[0].recorded_stock === 1);
});

test('401 saat login tidak memicu logout otomatis; 401 lain memicu', async () => {
  const events = [];
  globalThis.dispatchEvent = (e) => events.push(e.type);
  const http = createHttp('http://x/api/v1');
  reply(http, 401, { success: false, error_code: 'UNAUTHORIZED', message: 'Username atau password salah' });
  await assert.rejects(http.post('/auth/login', {}), { code: 'UNAUTHORIZED' });
  assert.deepEqual(events, []);
  await assert.rejects(http.get('/products'), { code: 'UNAUTHORIZED' });
  assert.deepEqual(events, ['wc:unauthorized']);
  delete globalThis.dispatchEvent;
});

test('jalur baru ke backend: penyesuaian stok, ubah EXP, foto lewat /scan', async () => {
  const { createApiBatchService, createApiStockService } = await import('../src/services/batchService.js');
  const { createApiScanService } = await import('../src/services/scanService.js');
  const calls = [];
  const fake = {
    post: async (url, body) => {
      calls.push(['post', url, body]);
      if (url === '/stock/adjustments') return { data: { data: { change: -3, stock_after: 7 } } };
      if (url === '/scan') return { data: { success: true, data: { total_items: 1, items: [{ sku: 'a', display_name: 'Aqua Botol 600ml', amount: 5 }] } } };
    },
    patch: async (url, body) => { calls.push(['patch', url, body]); return { data: { data: {} } }; },
    get: async () => ({}),
  };
  const adj = await createApiStockService(fake).adjust({ productId: 4, counted: 7, reason: 'Rusak', note: '' });
  assert.deepEqual(adj, { change: -3, stockAfter: 7 });
  assert.deepEqual(calls[0], ['post', '/stock/adjustments', { product_id: 4, counted_qty: 7, reason: 'Rusak', notes: undefined }]);

  await createApiBatchService(fake).setExpiry(9, '2027-01-31');
  assert.deepEqual(calls[1], ['patch', '/batches/9', { expired_date: '2027-01-31' }]);

  // File.type kosong di Node, jadi uji lewat validateImage + bentuk balasan: foto sah harus dibungkus {success,data}.
  const file = new Blob([new Uint8Array(10)], { type: 'image/jpeg' });
  const res = await createApiScanService(fake).detect(file);
  // Balasan tanpa level dianggap "periksa" supaya tidak pernah tampak lebih pasti dari yang diketahui.
  assert.deepEqual(res.items, [{ sku: 'a', name: 'Aqua Botol 600ml', amount: 5, level: 'periksa', note: null, source: 'detektor', boxes: [], counted: true }]);
  assert.equal(res.total, 1);

  await createApiScanService(fake).feedback(file, { label: 'Pasta Gigi Pepsodent 75g', predicted: 'Mie Sedaap Goreng 90g' });
  const sent = calls.at(-1);
  assert.equal(sent[1], '/scan/feedback');
  assert.equal(sent[2].get('label'), 'Pasta Gigi Pepsodent 75g');
  assert.equal(sent[2].get('predicted'), 'Mie Sedaap Goreng 90g');
  assert.equal(sent[2].get('action'), 'ganti');
});
