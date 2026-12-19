# Panduan WarungCerdas untuk Pak Dede

Aplikasi dibuka lewat browser di HP, tablet, atau laptop. Semua contoh angka di panduan ini hanya contoh. Menu ada di bawah layar (HP: **Kasir, Stok, Rekap, Asisten, Lainnya**) atau di sisi kiri (laptop). Halaman lain (Dasbor, Pengaturan, Panduan, riwayat) ada di **Lainnya**. Tema **Terang/Gelap/Otomatis** dipilih di **Pengaturan** atau **Lainnya**.

## 1. Masuk
Isi *Username* dan *Kata sandi*, lalu **Masuk**. Bila server baru bangun, tunggu sampai 30 detik. Kasir tetap tersimpan kalau koneksi putus sebentar.

## 2. Menjual (Kasir)
1. Ketuk barang di daftar **Favorit** (atau pilih **Semua**, atau ketik namanya di kotak pencarian). Barang yang sudah dipilih diberi angka kuning.
2. Atau ketik cepat: `telur 2 kg, kopi 3`. Hasil yang terbaca muncul di bawah; periksa, lalu ketuk **Masukkan**.
3. Untuk barang timbangan (kg), ketuk barang lalu isi beratnya.
4. Cek pesanan: di layar lebar ada panel **Pesanan** di kanan; di HP ketuk tombol kuning "N Bayar Rp ..." di bawah untuk melihat keranjang dan mengubah jumlah (tombol tempat sampah di tiap barang untuk menghapus).
5. Tekan **Bayar**. Pilih metode **Tunai**, **QRIS**, atau **Transfer**. Untuk Tunai pilih **Uang pas** atau pecahan yang diterima (kembalian dihitung otomatis). Lalu **Simpan transaksi**. QRIS dan Transfer hanya dicatat sebagai metode; belum terhubung ke bank.
6. Muncul struk **Transaksi selesai**: nama toko, nomor, jam, daftar barang, total, metode bayar, dan kembalian. Bisa **Salin struk** atau **Kirim WhatsApp**. Tekan **Transaksi baru** untuk pembeli berikutnya.

Bila stok tercatat kurang dari jumlah yang dijual, muncul pesan *Stok kurang*. Pilih **Lanjutkan, catat koreksi** kalau barang memang ada di rak: selisihnya dicatat dan stok tidak pernah jadi minus. Barang yang sudah kedaluwarsa tidak ikut dijual.

Uang diterima hanya dipakai untuk menghitung kembalian di layar. Yang tersimpan: barang, jumlah, dan total.

## 3. Produk baru
**Stok → Tambah barang.** Ketik nama; aplikasi menyarankan kategori dan satuan ("Saran: Minuman, satuan botol"). Ketuk **Terapkan** atau ubah sendiri. Isi harga jual, lalu **Simpan produk**. Bila saran tidak muncul, pilih sendiri; tidak ada yang terhalang.

## 4. Stok masuk
**Stok → Stok masuk.** Pilih barang (atau **Hitung dari foto**), isi jumlah, harga beli, dan pemasok ("Sales atau toko"). Isi **Tanggal EXP** dari kemasan; boleh dikosongkan dan diisi nanti. Satu kedatangan bisa punya beberapa batch dengan EXP berbeda (**Tambah batch lain**).

## 5. EXP, pisah, dan retur
**Stok →** ketuk barang → ketuk batch. Pilihan: **Isi tanggal EXP** (kalau belum), **Pisahkan dari rak** (barang rusak/kedaluwarsa), **Retur ke sales**. Status selalu berupa tulisan: *Aman, Hampir kedaluwarsa, Kedaluwarsa, Belum dicatat*.

## 6. Cek stok fisik
**Stok → Cek stok fisik.** Hitung barang di rak, isi jumlahnya, **Bandingkan**. Kalau beda, ketuk **Sesuaikan**, pilih penyebab, **Simpan penyesuaian**. Dicatat sebagai koreksi di riwayat.

## 7. Hitung dari foto
Di Stok masuk dan Cek stok fisik: ketuk **Hitung dari foto**, foto barang di rak. Ada dua cara: **Kamera langsung** (foto saat itu juga) atau **Pilih dari file foto**. Di HP lewat alamat http biasa, kamera langsung diganti kamera bawaan HP (browser hanya mengizinkan kamera langsung di alamat https).

Barang dikenali oleh dua pengenal: detektor AI milik tim (8 barang) dan model buatan tim dari foto Toko Dede (sekitar 47 produk). Tiap barang diberi tanda:
- **Cocok**: kedua pengenal sepakat atau model tim sangat yakin.
- **Periksa lagi**: hanya satu yang yakin atau keduanya berbeda pendapat. **Cocokkan dengan kemasan aslinya.**
- **Tidak yakin**: sebaiknya diabaikan atau dikoreksi.

AI juga memperkirakan **jumlah** tiap barang ("AI menghitung 3"). Itu hanya perkiraan: cocokkan dengan barang di foto, ubah dengan − dan +, lalu tekan tombol **Benar N, pakai** (angka di tombol = jumlah yang kamu setujui). Bila AI tidak bisa menghitung, tombol terkunci sampai kamu mengisi jumlahnya sendiri. Barang yang ditimbang (kg, liter) tidak bisa dihitung dari foto; isi manual. Setiap tombol di bawah dicatat (foto + pilihanmu) untuk melatih model berkala. Tiap barang punya tiga tombol: **Ini benar, pakai** (dipakai, dan fotonya dicatat sebagai contoh yang benar bila fotonya berisi satu barang), **Ganti produk** (pilih produk yang benar; fotonya dikumpulkan supaya model dilatih ulang berkala), dan **Hapus** (bukan barang di foto). Jumlah bisa diubah dengan − dan +. Tebakan yang lemah dipisah di "Kemungkinan salah deteksi" dan tidak ikut diisi. Foto yang terlalu jauh membuat AI menebak barang yang tidak ada: dekatkan sampai satu barang memenuhi sekitar separuh foto. Barang di luar daftar tetap bisa diajarkan lewat **Beri tahu ini produk apa**. Produk yang belum ada di katalog sama sekali: tekan **Produk baru? Tambah ke katalog** (atau **Tidak ada di daftar? Tambah produk baru** di dalam daftar produk), ketik namanya; fotonya disimpan sebagai contoh produk baru itu, lalu kamu mengisi harga dan satuannya. Setiap jendela punya tombol **X** di pojok kanan atas untuk menutupnya. Hasilnya saran; foto pertama bisa agak lama.

## 8. Rekap dan Dasbor
**Rekap:** penjualan hari ini, 7 hari, atau bulan ini, riwayat transaksi, riwayat barang masuk, dan mutasi stok. **Dasbor:** grafik per kategori dan produk; bisa **Unggah data CSV** untuk melihat data lain.

## 9. Asisten
Menu **Asisten**. **Catat cepat** dibaca model AI buatan tim dan mengerti bahasa sehari-hari: "telur 2 kilo, kopi 3", "dua kilo beras sama tiga indomie", "gula setengah kilo". Periksa dulu hasilnya sebelum dimasukkan keranjang. **Tanya** menjawab pertanyaan sederhana dari data stok dan rekap dengan aturan kata kunci, bukan AI.

## Bila ada masalah
- *Server sedang bangun*: tunggu 30 detik, coba lagi.
- *Tidak ada sinyal*: isian tetap ada, ketuk **Coba lagi** saat sinyal kembali.
- Salah catat: perbaiki lewat **Cek stok fisik → Sesuaikan** (stok) atau **Isi tanggal EXP** (EXP).
