import { addDays, startOfMonth } from '../../../lib/dates.js';

export const PERIODS = [
  { id: 'today', label: 'Hari ini' },
  { id: '7d', label: '7 hari' },
  { id: '30d', label: '30 hari' },
  { id: 'month', label: 'Bulan ini' },
];

export function periodRange(period, today) {
  if (period === 'today') return { from: today, to: today };
  if (period === '30d') return { from: addDays(today, -29), to: today };
  if (period === 'month') return { from: startOfMonth(today), to: today };
  return { from: addDays(today, -6), to: today };
}

export const OTHER = 'Lainnya';

export const filterSales = (rows, { from, to, category }) =>
  rows.filter((r) => r.date >= from && r.date <= to && (!category || (r.category || OTHER) === category));

export const totalOf = (rows) => rows.reduce((s, r) => s + r.total, 0);

export function byCategory(rows) {
  const sums = new Map();
  for (const r of rows) sums.set(r.category || OTHER, (sums.get(r.category || OTHER) ?? 0) + r.total);
  return [...sums].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
}

export function perDay(rows, from, to) {
  const sums = new Map();
  for (const r of rows) sums.set(r.date, (sums.get(r.date) ?? 0) + r.total);
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push({ date: d, total: sums.get(d) ?? 0 });
  return days;
}

export const FORECAST_DAYS = 14;

// Perkiraan stok habis: stok sekarang dibagi rata-rata terjual per hari selama 14 hari terakhir.
// Hitungan statistik sederhana (bukan model AI). Barang tanpa penjualan di periode itu tidak diperkirakan.
export function forecastRunOut(rows, products, today, horizon = 14) {
  const from = addDays(today, -(FORECAST_DAYS - 1));
  const sold = new Map();
  for (const r of rows) {
    if (r.date >= from && r.date <= today) sold.set(r.product.toLowerCase(), (sold.get(r.product.toLowerCase()) ?? 0) + r.qty);
  }
  return products
    .map((p) => {
      const perDay = (sold.get(p.name.toLowerCase()) ?? 0) / FORECAST_DAYS;
      return { product: p, perDay, days: perDay > 0 ? p.stock / perDay : null };
    })
    .filter((f) => f.days !== null && f.days <= horizon)
    .sort((a, b) => a.days - b.days);
}
