import { ApiError } from './errors.js';

const toRow = (b) => ({
  id: b.id,
  productId: b.product_id,
  productName: b.product_name,
  unit: b.unit,
  remaining: Number(b.remaining_qty),
  expiredDate: b.expired_date ?? null,
  daysUntilExp: b.days_until_exp ?? null,
  expStatus: b.exp_status,
});

export const createApiBatchService = (http) => ({
  async list({ expDays = 30, productId } = {}) {
    const { data } = await http.get('/batches', { params: { exp_days: expDays, product_id: productId } });
    if (!Array.isArray(data?.data)) throw new ApiError('SERVER');
    return data.data.map(toRow);
  },
  async create({ productId, quantity, buyPrice, expiredDate, supplier }) {
    const { data } = await http.post('/batches', {
      product_id: productId, quantity, buy_price: buyPrice, expired_date: expiredDate ?? null, supplier: supplier || null,
    });
    const b = data?.data;
    if (!b) throw new ApiError('SERVER');
    return { id: b.id, productId: b.product_id, quantity: Number(b.quantity_in), expiredDate: b.expired_date ?? null, expStatus: b.exp_status };
  },
  async dispose(batchId, { action, quantity, notes }) {
    const { data } = await http.patch(`/batches/${batchId}/dispose`, { action, quantity, notes: notes || undefined });
    const d = data?.data;
    if (!d) throw new ApiError('SERVER');
    return { remaining: Number(d.remaining_qty), status: d.status, stockAfter: Number(d.product_stock_after) };
  },
  // Isi atau perbaiki tanggal EXP batch yang sudah tercatat. Stok tidak berubah.
  async setExpiry(batchId, expiredDate) {
    await http.patch(`/batches/${batchId}`, { expired_date: expiredDate ?? null });
  },
});

// Penyesuaian stok hasil cek fisik: stok jadi sama dengan hitungan di rak, selisihnya dicatat sebagai koreksi.
export const createApiStockService = (http) => ({
  async adjust({ productId, counted, reason, note }) {
    const { data } = await http.post('/stock/adjustments', {
      product_id: productId, counted_qty: counted, reason, notes: note || undefined,
    });
    const d = data?.data;
    if (!d) throw new ApiError('SERVER');
    return { change: Number(d.change), stockAfter: Number(d.stock_after) };
  },
});
