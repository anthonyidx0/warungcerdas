# Kamus Data — Dataset Simulasi Toko Dede (A26-CS184)

> ⚠️ **DATA SIMULASI.** Semua tabel dibuat oleh `generate_data_simulasi.py` (seed 2026). Isinya **bukan** data riil Toko Dede dan tidak boleh dipakai untuk klaim kinerja bisnis. Setiap baris memiliki kolom `sumber_data = "data simulasi"`.

- Periode transaksi: **1 Sep – 30 Nov 2026** (91 hari)
- Tanggal acuan status EXP & saldo: **1 Des 2026**
- Ambang "Hampir kedaluwarsa": **≤ 30 hari** (default, sesuai Project Plan)
- Format tanggal: `YYYY-MM-DD`; waktu: `YYYY-MM-DD HH:MM:SS` (WIB). Mata uang: Rupiah (bilangan bulat).

---

## A. `operasional/` — tabel inti aplikasi (cocok dengan skema database)

### `produk.csv` — katalog 40 SKU
| Kolom | Tipe | Keterangan | Contoh / nilai valid |
|---|---|---|---|
| product_id | string (PK) | ID produk | `P001` … `P040` |
| nama_produk | string | Nama tampil | `Indomie Goreng` |
| kategori | string | 11 kategori (lihat bagian D) | `Mi & Makanan Instan` |
| satuan | string | Satuan jual | `kg, liter, pcs, bungkus, botol, sachet, pak, kaleng` |
| harga_beli | int | Harga beli acuan per satuan | `3000` |
| harga_jual | int | Harga jual per satuan | `3500` |
| stok_minimum | int | Batas stok menipis | `20` |
| is_favorit | 0/1 | Tampil di daftar favorit kasir | `1` |
| perlu_exp | 0/1 | 1 = barang biasanya punya tanggal EXP | `0` untuk beras curah, korek, lilin |
| satuan_timbang | 0/1 | 1 = dijual per kg/liter (qty boleh desimal) | `1` |
| sumber_data | string | Label data | `data simulasi` |

### `batch_barang_masuk.csv` — satu baris per batch barang masuk
| Kolom | Tipe | Keterangan | Contoh / nilai valid |
|---|---|---|---|
| batch_id | string (PK) | ID batch | `B00001` |
| product_id | string (FK → produk) | | `P006` |
| waktu_masuk | datetime | Waktu barang diterima | `2026-09-04 08:12:31` |
| jumlah_masuk | float | Qty diterima (desimal hanya untuk kg/liter) | `40` |
| harga_beli_satuan | int | Harga beli batch ini (bervariasi ±4%) | `3050` |
| tanggal_exp | date / kosong | **Diisi sekali saat barang masuk**; kosong = belum dicatat | `2027-04-30` |
| pemasok | string | `Stok awal`, `Sales distributor`, `Belanja sendiri (grosir/pasar)` | |
| sisa_per_tgl_acuan | float | Sisa stok batch per 1 Des 2026 | `12` |
| status_batch | string | `aktif`, `habis`, `dipisah`, `diretur` | |
| tanggal_tindakan | date / kosong | Tanggal batch dipisah/diretur | |
| status_exp_per_tgl_acuan | string | `Aman` / `Hampir kedaluwarsa` / `Kedaluwarsa` / `Belum dicatat` | |
| hari_menuju_exp | float / kosong | tanggal_exp − tanggal acuan (negatif = lewat) | `-4` |

### `transaksi.csv` — header transaksi kasir
| Kolom | Tipe | Keterangan | Contoh |
|---|---|---|---|
| transaksi_id | string (PK) | | `T000001` |
| waktu | datetime | Waktu simpan | `2026-09-01 07:15:02` |
| jumlah_item | int | Jumlah baris produk | `3` |
| total | int | Σ subtotal item | `31500` |
| metode_input | string | Cara memilih produk: `favorit`, `pencarian`, `teks_bebas` | |
| status | string | `tersimpan` | |

### `transaksi_item.csv` — detail per produk per transaksi
| Kolom | Tipe | Keterangan |
|---|---|---|
| item_id | string (PK) | `I000001` |
| transaksi_id | string (FK → transaksi) | |
| product_id | string (FK → produk) | |
| qty | float | Jumlah dijual (desimal untuk kg/liter, mis. 0.5) |
| harga_satuan | int | Harga jual saat transaksi |
| subtotal | int | qty × harga_satuan (dibulatkan) |
| keterangan | string / kosong | `koreksi stok` = stok tercatat kurang, pemilik memilih lanjut; `jumlah disesuaikan stok` |

### `mutasi_stok.csv` — buku besar stok (setiap perubahan stok)
| Kolom | Tipe | Keterangan |
|---|---|---|
| mutasi_id | string (PK) | `M000001` (urut waktu) |
| waktu | datetime | |
| product_id | string (FK) | |
| batch_id | string (FK → batch) | Batch yang terkena |
| jenis_mutasi | string | `masuk` (+), `jual` (−), `pisah` (−), `retur` (−), `koreksi` (+) |
| qty | float | Bertanda: positif menambah, negatif mengurangi |
| saldo_produk_setelah | float | Saldo produk setelah mutasi ini |
| ref_id | string | `jual` → item_id; `masuk/pisah/retur` → batch_id |
| keterangan | string | Penjelasan singkat |

Aturan: penjualan mengambil batch dengan **FEFO** (EXP paling awal dulu; batch tanpa EXP diperkirakan dari tanggal masuk + umur simpan). Batch kedaluwarsa tidak dijual.

### `saldo_stok_per_tgl_acuan.csv`
| Kolom | Keterangan |
|---|---|
| product_id, nama_produk, satuan, stok_minimum | dari katalog |
| saldo_total | Σ qty mutasi = Σ sisa batch |
| stok_layak_jual | Sisa batch berstatus Aman / Hampir kedaluwarsa / Belum dicatat |
| stok_kedaluwarsa_belum_ditangani | Sisa batch Kedaluwarsa yang belum dipisah/diretur |
| status_stok | `Menipis` bila stok_layak_jual ≤ stok_minimum, selain itu `Aman` |
| tanggal_acuan | `2026-12-01` |

---

## B. `fitur_analisis/` — hasil transformasi & feature engineering (untuk analisis & dasbor)

### `rekap_harian.csv`
tanggal, jumlah_transaksi, omzet, laba_kotor_est (omzet − qty × harga_beli acuan), baris_item, rata2_nilai_transaksi, hari (Senin…Minggu), is_akhir_pekan (0/1), is_periode_gajian (tgl 25–3 → 1), minggu_ke (ISO), bulan.

### `pola_jam_transaksi.csv`
jam (6–21), jumlah_transaksi, omzet, rata2_transaksi_per_hari.

### `fitur_produk.csv`
| Kolom | Keterangan |
|---|---|
| total_terjual, omzet, laba_kotor_est, frekuensi_transaksi | Agregat 91 hari |
| rata2_terjual_harian / rata2_terjual_harian_30h | Rata-rata 91 hari / 30 hari terakhir |
| margin_per_unit, margin_pct | harga_jual − harga_beli; persentase dari harga jual |
| stok_layak_jual, stok_minimum, status_stok | dari saldo |
| hari_cakupan_stok | stok_layak_jual ÷ rata2 30 hari (perkiraan hari sampai habis) |
| jumlah_batch_berisiko, nilai_stok_berisiko_rp | Batch Hampir kedaluwarsa/Kedaluwarsa yang masih bersisa |
| qty_dipisah_diretur, nilai_dipisah_diretur_rp | Total barang yang dipisah/diretur |
| peringkat_omzet | 1 = omzet tertinggi |

---

## C. `model_klasifikasi/` — dataset nama produk berlabel (model saran kategori & satuan)

### `nama_produk_berlabel.csv` (semua) dan `train.csv` / `val.csv` / `test.csv`
| Kolom | Keterangan |
|---|---|
| nama_id | ID baris |
| nama_produk | Nama mentah seperti diketik pengguna (variasi huruf besar, singkatan, salah ketik, ukuran, kata kemasan) |
| nama_normal | Hasil transformasi: huruf kecil, simbol dibuang, koma desimal → titik, angka+satuan digabung (`1 kg` → `1kg`) |
| kategori | **Label 1** (11 kelas) |
| satuan | **Label 2** (10 kelas) — ditentukan oleh kata kemasan di nama, bila tidak ada memakai satuan default grup |
| grup_produk | Kunci grup `kategori|nama dasar` — **dipakai untuk pembagian data** |
| jumlah_kata, ada_angka, token_kemasan | Fitur bantu (hanya di file gabungan) |
| split | `train` / `val` / `test` |

**Pencegahan kebocoran data:**
1. Pembagian **per grup produk** (GroupSplit ±70/15/15, per kategori): semua variasi "indomie goreng" berada di satu split saja, sehingga data uji berisi produk yang benar-benar belum pernah dilihat model.
2. Duplikat setelah normalisasi dibuang; nama yang sama dengan label berbeda dibuang.
3. Semua 11 kategori ada di setiap split.
4. Vectorizer (mis. TF-IDF) **harus di-fit hanya pada train**, lalu dipakai untuk transform val/test.

### `demo_katalog_toko.csv`
40 nama dari katalog toko untuk demo di aplikasi. Sebagian grupnya ada di train → **jangan** dipakai untuk metrik akhir.

---

## D. Nilai label

**Kategori (11):** Bahan Pokok · Mi & Makanan Instan · Minyak Goreng · Bumbu & Penyedap · Minuman · Kopi & Teh · Susu · Makanan Ringan & Roti · Perawatan Diri · Kebersihan Rumah · Lain-lain

**Satuan (10):** kg · liter · pcs · bungkus · botol · sachet · renceng · pak · dus · kaleng

**Status EXP:** Aman (> 30 hari) · Hampir kedaluwarsa (0–30 hari) · Kedaluwarsa (< 0 hari) · Belum dicatat (EXP kosong)

---

## E. `uji_validasi/kasus_uji_validasi.csv`
19 kasus uji input (valid & tidak valid) yang mengikuti bagian F *Rencana Pengujian*: id_uji, fitur, aksi, input, hasil_diharapkan.
