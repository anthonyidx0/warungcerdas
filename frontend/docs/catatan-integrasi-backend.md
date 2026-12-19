# Catatan integrasi dengan backend

Acuan: `docs/api-contract.md` di folder `backend` (v1.0). Adaptasi ada di `src/services/`; komponen tidak tahu bentuk backend.

## Pemetaan
| Kontrak backend | Dipakai frontend |
|---|---|
| `{success, message, data}` | `services/*Service.js` membuka `data.data` |
| `sell_price`, `is_favorite`, `min_stock` | `price`, `isFavorite`, `lowStockThreshold` |
| `nearest_exp_status`: `near_exp`, `expired` | `nearExpiry`, `isExpired` (tag "Hampir kedaluwarsa", "Kedaluwarsa") |
| `unit === 'kg'` | `isWeighed` (tombol berat). Satuan lain dihitung bulat. Keputusan frontend |
| `POST /transactions` body `idempotency_key`, `allow_negative_stock`, `items[{product_id, quantity}]` | `create({items, allowStockCorrection}, key)` |
| `409 INSUFFICIENT_STOCK` | Sheet "Stok kurang"; lanjut = kirim ulang dengan `allow_negative_stock: true` |
| `GET /recap/summary?date_from&date_to` (hari ini) | Ringkasan di header Kasir |
| `GET /health` (30 dtk), request lain 15 dtk | Dipanggil sekali saat aplikasi dibuka |
| 502/503/504 atau `SERVER_TIMEOUT` | Pesan "Server sedang dalam proses pemanasan (cold start)..." |
| `401` | Kembali ke halaman login; keranjang tetap |

## Status 17 Des 2026 (setelah integrasi akhir)

Diuji langsung ke backend yang berjalan lokal (`VITE_USE_MOCK=false`): masuk, Kasir (ketik cepat + simpan), Produk baru dengan saran AI, Stok masuk dengan pemasok, Isi EXP, dan Cek stok fisik + Sesuaikan. Semua lewat API sungguhan.

**Pertanyaan lama, sudah dijawab di backend:**
1. **Kunci sama, isi beda:** belum ditolak (tetap 200 dengan transaksi lama); frontend yang memberi tahu pengguna. Cukup untuk MVP.
2. **Stok minus saat koreksi:** diperbaiki. Selisih dicatat sebagai mutasi `CORRECTION` sebesar kekurangan, lalu `SALE`; stok berakhir 0, tidak pernah minus.
3. **Kedaluwarsa:** barang kedaluwarsa tidak ikut dijual. `409 INSUFFICIENT_STOCK` memakai stok yang bisa dijual (stok dikurangi batch kedaluwarsa). Jumlah kedaluwarsa per produk masih belum ada di `GET /products`.
4. **Presisi:** 2 desimal, divalidasi di server.
5. **Timeout:** retry dengan kunci sama tetap wajib.
6. **Login:** `username`. Percobaan gagal dibatasi (429 `TOO_MANY_ATTEMPTS`).

**Yang tadinya belum ada, sekarang ada:** `POST /stock/adjustments` (Cek stok fisik), `PATCH /batches/:id` (Isi EXP), `supplier` di batch ("Sales atau toko"), `POST /scan` (foto lewat backend; frontend tidak lagi memanggil Space AI langsung, jadi tidak ada `VITE_AI_BASE_URL`).

**Daftar kategori (11) dan satuan (10)** di `src/features/produk/lib/catalog.js` sama dengan backend dan dataset DS.

**Masih berlaku:** Pengaturan (hari "hampir kedaluwarsa", batas stok) tersimpan di browser saja; `POST /products` dan `POST /batches` tidak idempoten (frontend memeriksa hasilnya sebelum kirim ulang); Asisten "Catat cepat" dan "Tanya" berbasis aturan, bukan model AI, jadi tidak diberi label AI.
