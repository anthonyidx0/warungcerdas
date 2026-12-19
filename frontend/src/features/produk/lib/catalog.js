import { hasMaxTwoDecimals, parseMoney, parseQty } from '../../../lib/parse.js';

// Daftar tetap, sama dengan backend (config/constants.ts) dan dataset tim Data Science (11 kategori, 10 satuan).
export const CATEGORIES = [
  'Bahan Pokok', 'Mi & Makanan Instan', 'Minyak Goreng', 'Bumbu & Penyedap', 'Minuman', 'Kopi & Teh',
  'Susu', 'Makanan Ringan & Roti', 'Perawatan Diri', 'Kebersihan Rumah', 'Lain-lain',
];
export const UNITS = ['kg', 'liter', 'pcs', 'bungkus', 'botol', 'sachet', 'renceng', 'pak', 'dus', 'kaleng'];

/** Periksa isian formulir produk. Kembalikan { field: pesan }. Kosong = valid. */
export function validateProduct({ name, category, unit, price, stock, minStock }, { creating }) {
  const errors = {};
  const trimmed = name.trim();
  if (!trimmed) errors.name = 'Nama produk belum diisi.';
  else if (trimmed.length < 2) errors.name = 'Nama produk minimal 2 karakter.';
  else if (trimmed.length > 150) errors.name = 'Nama produk maksimal 150 karakter.';
  if (!category) errors.category = 'Pilih satu kategori.';
  if (!unit) errors.unit = 'Pilih satu satuan.';
  const p = parseMoney(price);
  if (!(p > 0)) errors.price = 'Harga harus lebih dari Rp 0.';
  const check = (text, key, label) => {
    if (String(text).trim() === '') return;
    const n = parseQty(text);
    if (Number.isNaN(n)) errors[key] = 'Isi angka, misalnya 5.';
    else if (n < 0) errors[key] = `${label} tidak boleh minus.`;
    else if (!hasMaxTwoDecimals(n)) errors[key] = 'Maksimal 2 angka di belakang koma.';
  };
  if (creating) check(stock, 'stock', 'Stok awal');
  else check(minStock, 'minStock', 'Batas stok');
  return errors;
}

/** Nama kolom backend -> nama kolom formulir. */
export const FIELD_OF = { name: 'name', category: 'category', unit: 'unit', sell_price: 'price', min_stock: 'minStock' };
