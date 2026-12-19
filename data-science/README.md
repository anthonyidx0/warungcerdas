# WarungCerdas · Data Science

Dataset simulasi, kamus data, dan analisis untuk proyek WarungCerdas (lihat [README utama](../README.md); Toko Dede, tim A26-CS184, Capstone Asah 2026).

> **Seluruh data di sini adalah DATA SIMULASI.** Dibuat dengan program karena data riil Toko Dede belum tersedia. Tidak mewakili kinerja nyata toko dan tidak boleh dipakai untuk klaim omzet atau hasil bisnis.

## Isi
```
dataset/    tabel operasional, fitur analisis, data klasifikasi nama produk, data uji validasi
            + KAMUS_DATA.md (penjelasan tiap tabel dan kolom) + generate_data_simulasi.py (pembuat data)
analisis/   notebook analisis tiga pertanyaan bisnis dan berkas pendukungnya
```
Penjelasan data, cara pembuatan, dan pemeriksaan kualitasnya: `dataset/README.md` dan `dataset/KAMUS_DATA.md`.

## Tiga pertanyaan bisnis yang dijawab
Notebook `analisis/analisis_toko_dede.ipynb` menjawab pertanyaan tentang penjualan dan stok. Hasilnya dicek silang dengan dua cara (pandas dan SQL) agar angkanya konsisten. File `analisis/penjualan_simulasi_untuk_dasbor.csv` dipakai untuk mencoba fitur **Dasbor insight** di aplikasi.

## Membuat ulang data
```bash
cd dataset
python generate_data_simulasi.py      # seed 2026, hasil selalu sama
```
Butuh Python 3.10+ dengan pandas dan numpy.

## Dipakai oleh
- `backend`: skrip `db/import-simulasi.js` mengisi database dengan data ini untuk demo.
- `classifier-service`: data klasifikasi nama produk (`dataset/model_klasifikasi`) menjadi bahan latih model saran kategori dan satuan.
