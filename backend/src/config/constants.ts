// Sama persis dengan label pada dataset tim Data Science dan model saran kategori/satuan.
export const PRODUCT_CATEGORIES = [
  'Bahan Pokok',
  'Mi & Makanan Instan',
  'Minyak Goreng',
  'Bumbu & Penyedap',
  'Minuman',
  'Kopi & Teh',
  'Susu',
  'Makanan Ringan & Roti',
  'Perawatan Diri',
  'Kebersihan Rumah',
  'Lain-lain',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_UNITS = [
  'kg',
  'liter',
  'pcs',
  'bungkus',
  'botol',
  'sachet',
  'renceng',
  'pak',
  'dus',
  'kaleng',
] as const;

export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export const MUTATION_TYPES = [
  'IN',
  'SALE',
  'CORRECTION',
  'SEPARATE',
  'RETURN',
] as const;

export type MutationType = (typeof MUTATION_TYPES)[number];