// Server HTTP tiruan yang meniru api-contract.md dan perilaku transactionController backend.
// BUKAN backend tim: hanya untuk menguji frontend tanpa database.
import { createServer } from 'node:http';

const product = (id, name, price, stock = 20, extra = {}) => ({
  id, name, category: 'Mi & Makanan Instan', unit: 'pcs', sell_price: String(price), stock: String(stock),
  min_stock: '0', is_favorite: true, nearest_exp_date: null, nearest_exp_status: 'unrecorded', ...extra,
});
const products = [product(1, 'Barang A', 5000), product(2, 'Barang B', 12500), product(3, 'Barang C', 3000), product(4, 'Barang D', 8000, 2)];
const saved = new Map(); // idempotency_key -> transaksi
const txs = [];
const state = { dropReplies: 0, revoked: false, calls: [] };
const TOKEN = 'token-uji';

const ok = (data, message = 'ok') => ({ success: true, message, data });
const err = (error_code, message, extra = {}) => ({ success: false, error_code, message, ...extra });
const wib = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type, authorization');
  res.setHeader('access-control-allow-methods', '*');
  const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (req.method === 'OPTIONS') return send(204, null);
  const url = new URL(req.url, 'http://x');
  const path = url.pathname.replace('/api/v1', '');
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};

  if (path === '/_state') { Object.assign(state, body); return send(200, state); }
  if (path === '/_log') return send(200, state.calls);
  if (path === '/health') return send(200, ok({ status: 'ok', timestamp: new Date().toISOString() }));
  if (path === '/auth/login') {
    if (body.username === 'pakdede' && body.password === 'password123') {
      state.revoked = false;
      return send(200, ok({ token: TOKEN, user: { id: 1, name: 'Pak Dede', username: 'pakdede' } }, 'Login berhasil'));
    }
    return send(401, err('UNAUTHORIZED', 'Username atau password salah'));
  }
  if (req.headers.authorization !== `Bearer ${TOKEN}` || state.revoked) {
    return send(401, err('INVALID_TOKEN', 'Sesi telah berakhir atau token tidak valid, silakan login kembali'));
  }
  if (path === '/products') return send(200, ok(products));
  if (path === '/recap/summary') {
    return send(200, ok({ sales_summary: { total_revenue: txs.reduce((s, t) => s + t.total_amount, 0), total_transactions: txs.length, total_items_sold: 0 } }));
  }
  if (path === '/transactions' && req.method === 'POST') {
    state.calls.push(body);
    const old = saved.get(body.idempotency_key);
    // Chromium mengulang POST sekali setelah koneksi terputus, jadi jatuhkan dua balasan.
    if (old && state.dropReplies > 0) { state.dropReplies -= 1; return req.socket.destroy(); }
    if (old) return send(200, ok(old, 'Transaksi sudah tercatat sebelumnya')); // apa pun isi barangnya
    const merged = new Map();
    for (const i of body.items) merged.set(i.product_id, (merged.get(i.product_id) ?? 0) + i.quantity);
    const rows = [...merged].map(([id, quantity]) => ({ p: products.find((x) => x.id === id), quantity }));
    if (rows.some((r) => !r.p)) return send(404, err('NOT_FOUND', 'Salah satu produk dalam keranjang tidak ditemukan'));
    const short = rows.filter((r) => r.quantity > Number(r.p.stock));
    if (short.length && !body.allow_negative_stock) {
      return send(409, err('INSUFFICIENT_STOCK', 'Stok tercatat tidak mencukupi', {
        data: { insufficient_items: short.map((r) => ({ product_id: r.p.id, product_name: r.p.name, recorded_stock: Number(r.p.stock), requested_qty: r.quantity })) },
      }));
    }
    const items = rows.map((r) => ({ product_id: r.p.id, product_name: r.p.name, unit: r.p.unit, quantity: r.quantity, unit_price: Number(r.p.sell_price), subtotal: r.quantity * Number(r.p.sell_price) }));
    rows.forEach((r) => { r.p.stock = String(Number(r.p.stock) - r.quantity); });
    const tx = { id: txs.length + 1, invoice_code: `TRX-${wib()}-${String(txs.length + 1).padStart(3, '0')}`, total_amount: items.reduce((s, i) => s + i.subtotal, 0),
      has_stock_correction: short.length > 0, created_at: new Date().toISOString(), items };
    txs.push(tx);
    saved.set(body.idempotency_key, tx);
    if (state.dropReplies > 0) { state.dropReplies -= 1; return req.socket.destroy(); } // tersimpan, balasan hilang
    return send(201, ok(tx, 'Transaksi berhasil disimpan'));
  }
  send(404, err('NOT_FOUND', `Endpoint ${req.method} ${req.url} tidak ditemukan`));
}).listen(Number(process.env.PORT ?? 4100));
