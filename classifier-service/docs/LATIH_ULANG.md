# Cara melatih ulang AI dari pemakaian nyata

Ada dua model buatan tim yang bisa dilatih ulang. Pengumpulan data **otomatis**, tetapi pelatihannya **dijalankan manual** (sengaja: foto dan pilihan pengguna perlu diperiksa dulu, karena orang bisa salah pilih).

## A. Pengenal foto kemasan

### Yang tersimpan otomatis di server
Setiap tombol di layar **Hitung dari foto** mengirim foto + pilihan pengguna ke folder `feedback/` milik layanan AI:

| Tombol | Disimpan di | Ikut dilatih? |
|---|---|---|
| Benar N, pakai | `feedback/<nama_produk>/` (dipotong sesuai kotak bila ada) | ya |
| Ganti produk (pilih produk lain) | `feedback/<produk_yang_dipilih>/` | ya |
| Tambah produk baru (ketik nama) | `feedback/<nama_baru>/` dan `feedback/names.json` | ya, jadi kelas baru |
| Hapus (bukan barang / salah deteksi) | `feedback/_bukan_produk/` | tidak (contoh negatif) |
| Foto berisi banyak barang tanpa kotak | `feedback/_gabungan/` | tidak (perlu dipotong manual) |

Semua kejadian tercatat di `feedback/log.csv` (waktu, berkas, aksi, produk benar, tebakan model, dipakai latih ya/tidak).

### Langkah melatih (mis. seminggu sekali)
1. **Ambil datanya.** cPanel → File Manager → folder aplikasi AI → folder `feedback` → klik kanan **Compress** → unduh zipnya → ekstrak ke `classifier-service/feedback/` di laptop (gabung dengan isi yang ada).
2. **Periksa.** Buka tiap folder produk, hapus foto yang salah. Satu foto yang salah label ikut menyesatkan model. Lihat juga `log.csv`.
3. **Latih** (di laptop, Python 3.12 dengan torch, transformers, onnx, onnxruntime, scikit-learn, pillow):
   ```
   cd classifier-service/photo
   python build_model.py "../../DATASET FOTO TOKO DEDE" ../model/photo dinov2-small --feedback ../feedback
   ```
   Sekitar beberapa menit. Di akhir tercetak angka uji (top-1, cakupan "yakin"). Bandingkan dengan angka lama di `model/photo/meta.json` (sebelumnya top-1 71%). Bila turun, jangan dipakai.
4. **Bungkus ulang:** `python deploy-cpanel/buat-zip.py` lalu unggah `3-ai-warungcerdas.zip` ke folder aplikasi AI di cPanel (Extract, timpa), lalu **Restart** aplikasi Python. Folder `feedback` di server tidak tertimpa (tidak ada di zip) dan tetap menampung data berikutnya.
5. Produk baru dari tombol "Tambah produk baru" sudah masuk katalog lewat formulir produk. Kelas fotonya dikenali setelah langkah 3-4.

## B. Pembaca "Catat cepat" (Asisten)

Model ini membedakan nama barang, jumlah, dan satuan di kalimat seperti "telur 2 kilo, kopi 3". Ia ikut terpasang di tampilan (berkas `frontend/src/features/kasir/lib/catatModel.json`, tanpa server).

Data latihnya **simulasi**: pola tulisan kasir dibangkitkan program (`classifier-service/catat/buat_data.py`) dari nama produk warung tim dan daftar sebutan sehari-hari. Untuk menambah kata yang belum dikenal (kata sisipan, nama barang, satuan), tambahkan ke daftar di `buat_data.py` / `bahasa.py`, lalu:
```
cd classifier-service/catat
python latih.py
cd ../../frontend
npm test          # kalimat uji tulisan tangan ada di tests/catat-uji.json
```
Tambahkan kalimat yang meleset ke `tests/catat-uji.json` supaya tidak terulang. Lalu bungkus ulang tampilan (`python deploy-cpanel/buat-zip.py`) dan unggah `1b-tampilan-pembaruan-warungcerdas.zip`.
