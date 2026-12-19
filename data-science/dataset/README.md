# Dataset Simulasi — Toko Dede (Capstone Asah 2026 · A26-CS184)

> ⚠️ **LABEL: DATA SIMULASI.** Data ini dibuat dengan program karena data riil Toko Dede belum tersedia. Data ini **tidak mewakili kinerja nyata toko** dan tidak boleh dipakai untuk klaim omzet atau hasil bisnis. Gunakan hanya untuk pengembangan, pengujian, dan demonstrasi metode.

## Isi folder
```
operasional/        produk, batch_barang_masuk, transaksi, transaksi_item, mutasi_stok, saldo_stok_per_tgl_acuan
fitur_analisis/     rekap_harian, pola_jam_transaksi, fitur_produk   (hasil feature engineering)
model_klasifikasi/  nama_produk_berlabel, train, val, test, demo_katalog_toko
uji_validasi/       kasus_uji_validasi (input valid & tidak valid untuk test log)
KAMUS_DATA.md       penjelasan setiap tabel dan kolom
generate_data_simulasi.py   skrip pembuat data (seed 2026, hasil selalu sama)
```

## Ringkasan
| Item | Jumlah |
|---|---|
| SKU | 40 (11 kategori) |
| Batch barang masuk | 262 |
| Transaksi / baris item | 3.007 / 7.054 |
| Mutasi stok | 7.394 (jual, masuk, pisah, retur, koreksi) |
| Nama produk berlabel | 2.506 (train 1.736 · val 383 · test 387) |
| Periode | 1 Sep – 30 Nov 2026; tanggal acuan 1 Des 2026 |

## Cara data dibuat
1. **Katalog** 40 SKU warung sembako disusun dengan harga perkiraan pasar 2026 (bukan harga Toko Dede).
2. **Permintaan harian** per produk mengikuti distribusi Poisson, dinaikkan ±15% pada akhir pekan dan periode gajian (tgl 25–3). Jam ramai: pagi, siang, dan sore.
3. **Stok** dimulai dari stok awal 1 Sep, berkurang dengan aturan FEFO setiap transaksi, dan diisi ulang saat menipis (sales datang Senin/Kamis atau belanja sendiri esok hari).
4. **EXP** diisi saat barang masuk berdasarkan umur simpan tiap produk. Sebagian batch sengaja dikosongkan (status *Belum dicatat*). Batch yang lewat EXP dipisah atau diretur beberapa hari kemudian, dan 3 batch skenario ditambahkan supaya keempat status EXP muncul pada tanggal acuan.
5. **Stok kurang saat kasir**: pemilik memilih lanjut (tercatat sebagai mutasi `koreksi`) atau mengurangi jumlah/batal, sesuai alur di Project Plan.
6. **Nama produk berlabel** dibuat dari template nama produk umum warung (merek, ukuran, kata kemasan), lalu diberi variasi: huruf besar/kecil, singkatan (`grg`, `skm`, `bks`), dan salah ketik.

## Pemeriksaan yang sudah lulus
- Saldo dari mutasi = total sisa batch untuk setiap produk
- Tidak ada sisa batch negatif
- Total transaksi = Σ subtotal item; subtotal = qty × harga
- Qty item terjual = qty mutasi `jual`
- Setiap grup produk hanya ada di satu split; tidak ada nama sama antar split; semua kategori ada di setiap split

## Panduan penggunaan
**Tim FS (seed database):** impor `operasional/*.csv` sesuai urutan FK: produk → batch_barang_masuk → transaksi → transaksi_item → mutasi_stok. Kolom `*_per_tgl_acuan` adalah snapshot; aplikasi sebaiknya menghitung ulang status EXP dari `tanggal_exp` dan tanggal hari ini.

**Tim AE (model):**
```python
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
tr = pd.read_csv("model_klasifikasi/train.csv"); te = pd.read_csv("model_klasifikasi/test.csv")
vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4)).fit(tr.nama_normal)  # fit di TRAIN saja
for target in ["kategori", "satuan"]:
    m = LogisticRegression(max_iter=2000).fit(vec.transform(tr.nama_normal), tr[target])
    print(target, f1_score(te[target], m.predict(vec.transform(te.nama_normal)), average="macro"))
```
Pakai `val.csv` untuk penyetelan hyperparameter dan `test.csv` **sekali saja** untuk angka akhir di README AI. Bandingkan minimal 2 model/konfigurasi (mis. TF-IDF char n-gram vs word n-gram, LogReg vs LinearSVC/Naive Bayes) dengan macro-F1.

**Tim DS (analisis & dasbor):** `fitur_analisis/` siap dipakai untuk menjawab tiga pertanyaan bisnis (kesesuaian stok, produk/batch berisiko, pola penjualan). Periksa silang angka dengan SQL terhadap tabel `operasional/`.

## Keterbatasan
- Pola permintaan, harga, dan umur simpan adalah asumsi tim, bukan hasil observasi di Toko Dede.
- Nama produk dibuat dari template, sehingga lebih "rapi" daripada ketikan nyata. Macro-F1 pada data ini kemungkinan **lebih tinggi** daripada pada data riil.
- Merek yang disebut hanya contoh nama produk umum dan tidak berarti ada kerja sama atau data dari pemilik merek.
- Bila Pak Dede memberi izin data primer, ganti/kalibrasi katalog dan harga, lalu jalankan ulang skrip.
