import { ApiError } from './errors.js';
import { WAKE_TIMEOUT_MS } from './http.js';

const cents = (n) => Math.round(n * 100);

const toTransaction = (t) => ({
  id: t.id,
  number: t.invoice_code,
  createdAt: t.created_at,
  total: Number(t.total_amount),
  hasCorrection: Boolean(t.has_stock_correction),
  paymentMethod: t.payment_method ?? 'cash',
  corrections: [],
  items: t.items.map((i) => ({
    productId: i.product_id,
    name: i.product_name,
    unit: i.unit,
    qty: Number(i.quantity),
    unitPrice: Number(i.unit_price),
    subtotal: Number(i.subtotal),
  })),
});

// Backend menggabungkan barang kembar dan membulatkan jumlah ke 2 desimal.
const merged = (items) => {
  const byId = new Map();
  for (const i of items) byId.set(i.productId, (byId.get(i.productId) ?? 0) + cents(i.qty));
  return byId;
};

// Backend membalas 200 dengan transaksi LAMA bila kunci sama, apa pun isi barangnya.
// Kita bandingkan, supaya perubahan keranjang tidak hilang diam-diam.
function sameItems(requested, saved) {
  const a = merged(requested);
  const b = merged(saved);
  return a.size === b.size && [...a].every(([id, qty]) => b.get(id) === qty);
}

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD waktu setempat

export const createApiTransactionService = (http) => ({
  async create({ items, allowStockCorrection, paymentMethod = 'cash' }, idempotencyKey) {
    const { data } = await http.post('/transactions', {
      idempotency_key: idempotencyKey,
      allow_negative_stock: Boolean(allowStockCorrection),
      payment_method: paymentMethod,
      items: items.map((i) => ({ product_id: i.productId, quantity: i.qty })),
    });
    if (!data?.data?.items) throw new ApiError('SERVER');
    const transaction = toTransaction(data.data);
    if (!sameItems(items, transaction.items)) throw new ApiError('ALREADY_SAVED', { transaction });
    return transaction;
  },

  async list({ dateFrom, dateTo } = {}) {
    const { data } = await http.get('/transactions', { params: { date_from: dateFrom, date_to: dateTo } });
    if (!Array.isArray(data?.data)) throw new ApiError('SERVER');
    return data.data.map((t) => ({
      id: t.id, number: t.invoice_code, total: Number(t.total_amount), itemCount: Number(t.item_count), itemNames: t.item_names ?? [], paymentMethod: t.payment_method ?? 'cash',
      hasCorrection: Boolean(t.has_stock_correction), createdAt: t.created_at,
    }));
  },

  async get(id) {
    const { data } = await http.get(`/transactions/${id}`);
    if (!data?.data?.items) throw new ApiError('SERVER');
    return toTransaction(data.data);
  },

  async summaryToday() {
    const { data } = await http.get('/recap/summary', { params: { date_from: today(), date_to: today() } });
    const sales = data?.data?.sales_summary;
    if (!sales) throw new ApiError('SERVER');
    return { count: Number(sales.total_transactions), total: Number(sales.total_revenue) };
  },
});
