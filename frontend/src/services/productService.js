import { ApiError } from './errors.js';

// Bentuk backend (snake_case) -> bentuk yang dipakai komponen.
// isWeighed: hanya satuan kg yang memakai tombol berat; satuan lain dihitung bulat.
export const toProduct = (p) => ({
  id: p.id,
  name: p.name,
  category: p.category,
  unit: p.unit,
  price: Number(p.sell_price),
  stock: Number(p.stock),
  isWeighed: p.unit === 'kg',
  isFavorite: Boolean(p.is_favorite),
  lowStockThreshold: Number(p.min_stock ?? 0),
  isExpired: p.nearest_exp_status === 'expired',
  nearExpiry: p.nearest_exp_status === 'near_exp',
  nearestExpDate: p.nearest_exp_date ?? null,
});

export const toBatch = (b) => ({
  id: b.id,
  remaining: Number(b.remaining_qty),
  buyPrice: Number(b.buy_price ?? 0),
  expiredDate: b.expired_date ?? null,
  expStatus: b.exp_status,
  status: b.status,
});

const toBody = (input) => {
  const map = { name: 'name', category: 'category', unit: 'unit', price: 'sell_price', minStock: 'min_stock', isFavorite: 'is_favorite', aiLogId: 'ai_log_id' };
  return Object.fromEntries(Object.entries(input).filter(([k, v]) => map[k] && v !== undefined).map(([k, v]) => [map[k], v]));
};

const need = (data) => {
  if (!data?.data) throw new ApiError('SERVER');
  return data.data;
};

export const createApiProductService = (http) => ({
  async list() {
    const { data } = await http.get('/products');
    if (!Array.isArray(data?.data)) throw new ApiError('SERVER');
    return data.data.map(toProduct);
  },
  async get(id) {
    const { data } = await http.get(`/products/${id}`);
    const p = need(data);
    return { ...toProduct(p), batches: (p.batches ?? []).map(toBatch) };
  },
  async create(input) {
    const { data } = await http.post('/products', toBody(input));
    return toProduct(need(data));
  },
  async update(id, patch) {
    const { data } = await http.patch(`/products/${id}`, toBody(patch));
    return toProduct(need(data));
  },
  async remove(id) {
    await http.delete(`/products/${id}`);
  },
  // Selalu 200. fallback=true berarti layanan AI tidak bisa dipakai dan pengguna mengisi sendiri.
  async suggestMeta(name) {
    const { data } = await http.post('/products/suggest-meta', { name });
    const s = need(data);
    return {
      logId: s.ai_log_id ?? null,
      category: s.suggested_category ?? null,
      unit: s.suggested_unit ?? null,
      confidence: Number(s.confidence ?? 0),
      fallback: Boolean(s.fallback) || !s.suggested_category || !s.suggested_unit,
    };
  },
});
