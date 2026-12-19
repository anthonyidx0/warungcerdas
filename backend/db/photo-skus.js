// 16 produk yang dikenali model foto tim tetapi belum ada di 40 produk dataset. Harga = DATA SIMULASI (perkiraan harga warung),
// bukan harga riil Toko Dede; Pak Dede mengubahnya di layar Produk. Stok awal 0: stok dicatat lewat Stok masuk.
export const PHOTO_SKUS = [
  { name: 'ABC Kecap Manis', category: 'Bumbu & Penyedap', unit: 'botol', sell_price: 8500, min_stock: 3 },
  { name: 'ABC Sambal Extra Pedas', category: 'Bumbu & Penyedap', unit: 'botol', sell_price: 9000, min_stock: 3 },
  { name: 'ABC Sambal Asli', category: 'Bumbu & Penyedap', unit: 'botol', sell_price: 9000, min_stock: 3 },
  { name: 'Beng-Beng', category: 'Makanan Ringan & Roti', unit: 'pcs', sell_price: 2500, min_stock: 10 },
  { name: 'Energen Cokelat', category: 'Minuman', unit: 'sachet', sell_price: 2500, min_stock: 10 },
  { name: 'Indocafe Coffeemix', category: 'Kopi & Teh', unit: 'sachet', sell_price: 2000, min_stock: 20 },
  { name: 'Indomie Ayam Spesial', category: 'Mi & Makanan Instan', unit: 'bungkus', sell_price: 3500, min_stock: 15 },
  { name: 'Kara Santan Kelapa', category: 'Bumbu & Penyedap', unit: 'sachet', sell_price: 4500, min_stock: 5 },
  { name: 'Kunci Biru Tepung Terigu', category: 'Bahan Pokok', unit: 'bungkus', sell_price: 13000, min_stock: 3 },
  { name: 'Luwak White Koffie', category: 'Kopi & Teh', unit: 'sachet', sell_price: 2000, min_stock: 20 },
  { name: 'Mie Sedaap Kari Spesial', category: 'Mi & Makanan Instan', unit: 'bungkus', sell_price: 3500, min_stock: 10 },
  { name: 'Nabati Richoco', category: 'Makanan Ringan & Roti', unit: 'pcs', sell_price: 2000, min_stock: 10 },
  { name: 'Oreo Original', category: 'Makanan Ringan & Roti', unit: 'bungkus', sell_price: 2500, min_stock: 10 },
  { name: 'Pop Mie Soto', category: 'Mi & Makanan Instan', unit: 'pcs', sell_price: 6000, min_stock: 5 },
  { name: 'Supermi Ayam Bawang', category: 'Mi & Makanan Instan', unit: 'bungkus', sell_price: 3000, min_stock: 10 },
  { name: 'Ultra Milk Stroberi', category: 'Susu', unit: 'pcs', sell_price: 6500, min_stock: 6 },
];

// Nama katalog sebagai upsert tanpa duplikat; aman dijalankan berulang.
export async function insertPhotoSkus(client) {
  for (const s of PHOTO_SKUS) {
    const { rows } = await client.query('SELECT 1 FROM products WHERE name = $1 LIMIT 1', [s.name]);
    if (rows.length) continue;
    await client.query(
      `INSERT INTO products (name, category, unit, sell_price, stock, min_stock, is_favorite)
       VALUES ($1, $2, $3, $4, 0, $5, FALSE)`,
      [s.name, s.category, s.unit, s.sell_price, s.min_stock]
    );
  }
  return PHOTO_SKUS.length;
}
