const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export const num = (n) => number.format(n);
export const rupiah = (n) => `Rp ${number.format(Math.round(n))}`;
export const qtyText = (qty, item) => (item.isWeighed ? `${num(qty)} ${item.unit}` : num(qty));
export const qtyUnit = (qty, unit) => `${num(qty)} ${unit}`;

export const dateText = (date = new Date()) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(date);

/** Ringkasan nama barang untuk daftar transaksi, mis. "Beras, Gula +2 lagi". */
export function itemsText(names = [], count = names.length) {
  if (!names.length) return `${count} barang`;
  const shown = names.slice(0, 2).join(', ');
  return names.length > 2 ? `${shown} +${names.length - 2} lagi` : shown;
}
