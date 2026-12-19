const round = (n) => Math.round(n * 100) / 100;
const sum = (list) => round(list.reduce((s, n) => s + n, 0));

export const STATUS_LABEL = { expired: 'Kedaluwarsa', near: 'Hampir kedaluwarsa', low: 'Stok menipis', unrecorded: 'Belum dicatat', safe: 'Aman' };
export const STATUS_TONE = { expired: 'danger', near: 'warn', low: 'warn', unrecorded: 'muted', safe: 'ok' };

/**
 * Satu baris per produk. Status dari batch yang masih ada sisanya (batches dari GET /batches).
 * primary = status terpenting yang ditampilkan: kedaluwarsa > hampir > menipis > belum dicatat > aman.
 */
export function stockRows(products, batches) {
  return products.map((product) => {
    const mine = batches.filter((b) => String(b.productId) === String(product.id));
    const qty = (status) => sum(mine.filter((b) => b.expStatus === status).map((b) => b.remaining));
    const expired = qty('expired');
    const near = qty('near_exp');
    const unrecorded = qty('unrecorded');
    const flags = { expired: expired > 0, near: near > 0, low: product.stock <= product.lowStockThreshold, unrecorded: unrecorded > 0 };
    const primary = flags.expired ? 'expired' : flags.near ? 'near' : flags.low ? 'low' : flags.unrecorded ? 'unrecorded' : 'safe';
    // EXP terdekat dari batch yang masih ada sisanya. Batch tanpa tanggal tidak dihitung.
    const nextExp = mine.filter((b) => b.remaining > 0 && b.expiredDate).map((b) => b.expiredDate).sort()[0] ?? null;
    return { product, expired, near, unrecorded, flags, primary, nextExp };
  });
}

export const countFilters = (rows) => ({
  all: rows.length,
  low: rows.filter((r) => r.flags.low).length,
  near: rows.filter((r) => r.flags.near).length,
  expired: rows.filter((r) => r.flags.expired).length,
  unrecorded: rows.filter((r) => r.flags.unrecorded).length,
});

export function filterRows(rows, filter, term = '') {
  const t = term.trim().toLowerCase();
  return rows.filter((r) => (filter === 'all' || r.flags[filter]) && (!t || r.product.name.toLowerCase().includes(t)));
}

/** Teks chip di daftar Stok. */
export function chipText(row) {
  if (row.primary === 'low' && row.product.stock <= 0) return 'Habis';
  if (row.primary === 'unrecorded' && row.unrecorded < row.product.stock) return `${new Intl.NumberFormat('id-ID').format(row.unrecorded)} belum dicatat`;
  return STATUS_LABEL[row.primary];
}

/** Penjelasan singkat di atas daftar batch. */
export function batchSummary(batches, unit) {
  const n = (v) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(v);
  const expired = sum(batches.filter((b) => b.expStatus === 'expired').map((b) => b.remaining));
  if (expired > 0) return `${n(expired)} ${unit} kedaluwarsa, perlu dipisahkan`;
  const near = sum(batches.filter((b) => b.expStatus === 'near_exp').map((b) => b.remaining));
  if (near > 0) return `${n(near)} ${unit} hampir kedaluwarsa`;
  return null;
}
