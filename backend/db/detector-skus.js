// 8 produk yang dikenali model deteksi foto (nama sama persis dengan display_name di API AI).
// Dipakai seed.js dan import-simulasi.js supaya fitur "hitung dari foto" langsung cocok dengan katalog.
export const DETECTOR_SKUS = [
  { name: 'Aqua Botol 600ml', category: 'Minuman', unit: 'botol', sell_price: 4000, buy_price: 3000, qty: 24, min_stock: 10, fav: true, exp_days: 240 },
  { name: 'Bear Brand Susu Steril 189ml', category: 'Susu', unit: 'kaleng', sell_price: 11000, buy_price: 9500, qty: 12, min_stock: 6, fav: false, exp_days: 150 },
  { name: 'Indomie Mi Goreng 85g', category: 'Mi & Makanan Instan', unit: 'bungkus', sell_price: 3500, buy_price: 2900, qty: 40, min_stock: 20, fav: true, exp_days: 120 },
  { name: 'Indomie Rasa Soto Mie 70g', category: 'Mi & Makanan Instan', unit: 'bungkus', sell_price: 3500, buy_price: 2900, qty: 30, min_stock: 15, fav: true, exp_days: 120 },
  { name: 'Le Minerale Botol 600ml', category: 'Minuman', unit: 'botol', sell_price: 4000, buy_price: 3000, qty: 24, min_stock: 10, fav: true, exp_days: 240 },
  { name: 'Mie Sedaap Goreng 90g', category: 'Mi & Makanan Instan', unit: 'bungkus', sell_price: 3500, buy_price: 2900, qty: 25, min_stock: 15, fav: false, exp_days: 110 },
  { name: 'Teh Pucuk Harum 350ml', category: 'Minuman', unit: 'botol', sell_price: 4000, buy_price: 3100, qty: 24, min_stock: 12, fav: true, exp_days: 200 },
  { name: 'Ultra Milk UHT Cokelat 200ml', category: 'Susu', unit: 'pcs', sell_price: 6500, buy_price: 5500, qty: 18, min_stock: 10, fav: false, exp_days: 170 },
];
// Satuan 'kaleng' ada di daftar resmi; 'pcs' untuk kemasan kotak.
