# Pasang WarungCerdas di cPanel (demo untuk tim)

Panduan memasang aplikasi di hosting cPanel (tampilan, server, dan layanan AI). Tujuannya: rekan tim bisa membuka dan mencoba aplikasi lewat alamat web, tanpa menjalankan apa pun di laptop mereka.

> Semua langkah di bawah belum dicoba di cPanel Anda (saya tidak punya akses). Zip sudah diperiksa di laptop: server hidup dan menjawab `/api/v1/health`, tampilan membaca alamat server dari `config.js`. Bagian AI belum dicoba dengan pemasangan Python penuh. Pembuat zip: `python deploy-cpanel/buat-zip.py`.

## 0. Isi paket (folder `deploy-cpanel/`)

| Zip | Isi | Ukuran | Wajib? |
|---|---|---|---|
| `1-tampilan-warungcerdas.zip` | Tampilan aplikasi (yang dibuka Pak Dede dan tim) | 0,2 MB | **Wajib** |
| `2-server-warungcerdas.zip` | Server (login, stok, transaksi), sudah dikompilasi, plus skrip pengisi database dan data simulasi | 0,2 MB | **Wajib** |
| `3-ai-warungcerdas.zip` | AI teks (saran kategori/satuan) + model foto buatan tim | 84 MB | Opsional |
| `3b-ai-teks-saja-warungcerdas.zip` | Sama, tapi tanpa model foto tim | 1,4 MB | Pilih salah satu: 3 atau 3b |

**Sengaja tidak dimasukkan** (jangan diunggah): `node_modules` (dipasang otomatis oleh cPanel), berkas `.env` dan kata sandi apa pun (diisi di menu cPanel), kode sumber TypeScript/React, `all-docs` (ada nomor HP dan alamat), dataset foto, data latih, tes, dan `dist-hp`.

Alamat dan folder yang dipakai (akun cPanel `akuncpanel`, domain utama `domainutama.com`):

| Bagian | Alamat | Folder dokumen subdomain | Folder berkas aplikasi |
|---|---|---|---|
| Tampilan | `https://asah.contoh.web.id` | `/home/akuncpanel/public_html/asah.contoh.web.id` | langsung di folder dokumen |
| Server | `https://api.asah.contoh.web.id` | `/home/akuncpanel/public_html/api.asah.contoh.web.id` | subfolder **`_app`** di dalamnya |
| AI | `https://ai.asah.contoh.web.id` | `/home/akuncpanel/public_html/ai.asah.contoh.web.id` | subfolder **`_app`** di dalamnya |

Karena hosting ini mengharuskan semuanya di dalam `public_html`, folder-folder itu bisa dibuka lewat web. Dua kunci `.htaccess` di **bagian 3A** menutupnya. **Kerjakan 3A sebelum mengunggah server dan AI.**

## 1. Cek dulu menu cPanel

Di kotak pencarian cPanel, ketik dan lihat apakah menu ini ada:

| Menu | Untuk | Kalau tidak ada |
|---|---|---|
| **Setup Node.js App** (pilihan Node 20 atau lebih baru) | Server | Lihat "Bila menu Node.js tidak ada" di bagian 9 |
| **Setup Python App** (Python 3.12) | AI | Lewati bagian 5. Aplikasi tetap jalan tanpa AI |
| **Subdomains** atau **Domains** dan **SSL/TLS Status** | Alamat dan HTTPS | Wajib ada |

HTTPS wajib: kamera foto di HP hanya jalan di HTTPS, dan browser memblokir halaman HTTPS yang memanggil server HTTP.

## 2. Database MySQL di cPanel (5 menit)

Server sekarang memakai **MySQL/MariaDB** (yang tersedia di cPanel), bukan PostgreSQL.

1. cPanel → **MySQL® Databases**.
   - *Create New Database*: isi `warung` → jadinya `akuncpanel_warung`.
   - *MySQL Users → Add New User*: nama `warung` (jadi `akuncpanel_warung`) dan kata sandi kuat. **Pilih sandi hanya huruf dan angka, 20 karakter atau lebih** (tombol *Password Generator* boleh, hapus simbolnya). Simpan di tempat aman, jangan ditempel di chat atau GitHub.
   - *Add User To Database*: pilih pengguna dan database tadi → centang **ALL PRIVILEGES**.
2. Susun alamat database (dipakai di bagian 3):
   ```
   mysql://PENGGUNA:SANDI@localhost:3306/akuncpanel_warung
   mysql://PENGGUNA:SANDI@localhost:3306/akuncpanel_warung
   ```
   Bila sandi terlanjur memuat simbol, tulis sebagai kode: `@` jadi `%40`, `:` jadi `%3A`, `/` jadi `%2F`, `#` jadi `%23`, `?` jadi `%3F`, `%` jadi `%25`.
3. Tabel dan akun Pak Dede diisi **sesudah server terpasang** (bagian 3, langkah 8), lewat tombol di cPanel. Tidak perlu menjalankan apa pun di laptop.

## 3A. Kunci folder (wajib, 5 menit)

Aktifkan **Show Hidden Files (dotfiles)** di File Manager → Settings. Jika `.htaccess` sudah ada, **jangan ditimpa**: salin dulu sebagai cadangan (`.htaccess.bak`), lalu tempel blok baru **di paling atas**.

**Kunci 1: domain utama tidak boleh membuka folder subdomain.** Berkas `/home/akuncpanel/public_html/.htaccess`:
```apache
# --- Tutup folder subdomain bila dibuka lewat domain utama ---
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteCond %{HTTP_HOST} ^(www\.)?cwbt\.web\.id$ [NC]
RewriteRule ^[^/.][^/]*\.[^/]+/ - [R=404,L]
</IfModule>
# --- akhir ---
```
Artinya: bila yang dibuka `domainutama.com` dan alamatnya masuk ke folder yang namanya mengandung titik (`asah.contoh.web.id/...`, `domainlain.com/...`), jawabannya 404. Domain lain tidak terpengaruh karena aturannya hanya berlaku untuk tamu yang mengetik `domainutama.com`. Folder tersembunyi seperti `.well-known` (dipakai sertifikat SSL) tetap terbuka. Efek samping: sama sekali tidak ada pada situs utama, kecuali ia punya folder sendiri yang namanya bertitik.

**Kunci 2: kode server dan AI tidak boleh diunduh.** Taruh di `.htaccess` folder `api.asah.contoh.web.id` **dan** `ai.asah.contoh.web.id` (masing-masing di luar `_app`):
```apache
# --- Tutup folder aplikasi (jangan hapus) ---
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule ^_app(/|$) - [R=404,L]
</IfModule>
# --- akhir ---
```
Menu Setup Node.js App / Python App akan menulis blok miliknya sendiri di berkas yang sama; biarkan, jangan dihapus, dan jangan menghapus blok di atas.

**Uji kuncinya** (setelah server terpasang, bagian 3 dan 5): semua ini harus menjawab **404**:
- `https://domainutama.com/asah.contoh.web.id/`
- `https://api.asah.contoh.web.id/_app/package.json`
- `https://ai.asah.contoh.web.id/_app/passenger_wsgi.py`

Dan ini harus tetap terbuka: `https://asah.contoh.web.id`, `https://api.asah.contoh.web.id/api/v1/health`, situs utama `https://domainutama.com`. Jika situs utama mendadak galat 500, hapus blok kunci 1 (atau kembalikan `.htaccess.bak`).

Celah kecil: orang yang membuka lewat alamat IP server atau nama server hosting (bukan `domainutama.com`) tidak terkena kunci 1. Karena kunci 2 sudah menutup kode dan model, yang tersisa hanya tampilan, yang memang publik.

## 3. Pasang server (Setup Node.js App)

1. Subdomain `api.asah.contoh.web.id` sudah ada. Pastikan kunci di bagian 3A sudah terpasang.
2. **File Manager** → masuk ke `public_html/api.asah.contoh.web.id` → **New Folder** `_app`. Di folder `api.asah.contoh.web.id` (bukan di dalam `_app`) buat berkas `.htaccess` berisi blok **kunci server** dari bagian 3A.
3. Masuk folder `_app` → **Upload** `2-server-warungcerdas.zip` → klik kanan zip → **Extract**. Hasilnya: `app.cjs`, `package.json`, folder `dist`, folder `docs`. Hapus zipnya.
4. cPanel → **Setup Node.js App** → **Create Application**:
   - Node.js version: 22 (atau 20)
   - Application mode: **Production**
   - Application root: `public_html/api.asah.contoh.web.id/_app`
   - Application URL: `api.asah.contoh.web.id`
   - Application startup file: `app.cjs`
5. Simpan (**Create**). Di halaman aplikasi, bagian **Environment variables**, tambahkan satu per satu (**Add Variable**):

   | Nama | Isi |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | alamat MySQL dari bagian 2 |
   | `OWNER_PASSWORD` | kata sandi untuk akun `pakdede` yang Anda pilih. Dipakai hanya saat langkah 8; boleh dihapus sesudahnya |
   | `JWT_SECRET` | teks acak panjang. Buat di PowerShell: `[guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')` |
   | `CORS_ORIGIN` | `https://asah.contoh.web.id` (tanpa garis miring di akhir) |
   | `AI_SERVICE_URL` | `https://ai.asah.contoh.web.id` bila memasang bagian 5; kalau tidak, kosongkan |
   | `AI_API_KEY` | teks acak lain, **harus sama** dengan di bagian 5 |

   Simpan semua.
6. Klik **Run NPM Install** (tunggu selesai), lalu **Restart**.
7. **Uji server**: buka `https://api.asah.contoh.web.id/api/v1/health`. Harus tampil `"status":"ok"` (belum menyentuh database).
8. **Isi database** (sekali saja). Di halaman aplikasi Setup Node.js App, cari bagian **Run JS script**:
   - Pilih `seed` → **Run script**. Hasilnya harus berisi "Schema & seed data berhasil dijalankan". Ini membuat tabel, akun `pakdede`, dan beberapa produk awal.
   - Untuk demo tim yang punya riwayat penjualan: pilih `simulasi:reset-dan-isi` → **Run script**. **Ini menghapus semua produk dan transaksi** lalu mengisi data simulasi (40 produk, 3.007 transaksi). Hanya untuk database demo; jangan dijalankan lagi bila Pak Dede sudah memakai data sungguhan.
   - Bila tombol *Run JS script* tidak ada tetapi cPanel punya **Terminal**: salin perintah *"Enter to the virtual environment"* dari halaman aplikasi, jalankan, lalu `npm run seed` (dan bila perlu `npm run simulasi:reset-dan-isi`).
   - Bila keduanya tidak ada: minta saya menyiapkan jalur dari laptop (butuh *Remote MySQL* aktif di hosting, sering diblokir).
   Sesudah selesai, hapus variabel `OWNER_PASSWORD` dari daftar.
9. **Uji database**: buka `https://api.asah.contoh.web.id/api/v1/products` di browser. Harus muncul `"success":false` dengan pesan perlu login (artinya server hidup), bukan halaman galat 500.

Bila muncul halaman galat "Incomplete response" atau 503: lihat bagian 8.

## 4. Pasang tampilan

1. Subdomain `asah.contoh.web.id` sudah ada. Folder dokumennya: `public_html/asah.contoh.web.id`.
2. SSL/TLS Status → **Run AutoSSL** agar `asah`, `api.asah` (dan `ai.asah`) bergembok.
3. File Manager → masuk folder `public_html/asah.contoh.web.id` → **Upload** `1-tampilan-warungcerdas.zip` → **Extract** → hapus zipnya.
   *Pembaruan tampilan berikutnya:* pakai `1b-tampilan-pembaruan-warungcerdas.zip` (isinya sama, tanpa `config.js`) supaya alamat server yang sudah kamu isi tidak tertimpa.
   Pastikan di **Settings → Show Hidden Files (dotfiles)** dicentang; harus ada berkas `.htaccess`, `index.html`, `config.js`, folder `assets`.
4. Klik kanan `config.js` → **Edit**, ganti alamatnya:
   ```js
   window.WC_CONFIG = {
     apiBaseUrl: 'https://api.asah.contoh.web.id/api/v1',
   };
   ```
   Simpan. Alamat server cukup diubah di sini, tidak perlu build ulang.
5. Buka `https://asah.contoh.web.id`. Masuk dengan `pakdede` dan `OWNER_PASSWORD` dari bagian 2.
   
Alamat aplikasi memakai tanda `#` (mis. `/#/stok`), jadi tidak perlu pengaturan pengalihan.

## 5. (Opsional) Pasang AI teks + foto tim (Setup Python App)

AI di sini hanya menambah: saran kategori/satuan saat tambah produk, dan pengenal foto buatan tim. **Detektor foto Hafiz (8 SKU) sudah jalan lewat Hugging Face tanpa langkah ini.** Tanpa bagian 5, kasir, stok, dan rekap tetap normal.

Beban: pemasangan paket Python (scikit-learn, onnxruntime) cukup besar dan sebagian hosting bersama menolaknya. Coba dulu; bila gagal, lewati.

1. Di File Manager masuk ke `public_html/ai.asah.contoh.web.id` → **New Folder** `_app`, dan pastikan blok **kunci server** (bagian 3A) sudah ada di `.htaccess` folder itu.
2. Unggah dan extract **ke dalam `_app`**, **salah satu**: `3-ai-warungcerdas.zip` (84 MB; bila unggahan ditolak karena ukuran, pakai 3b) atau `3b-ai-teks-saja-warungcerdas.zip`.
3. **Setup Python App** → **Create Application**:
   - Python version: 3.12 (atau lebih baru)
   - Application root: `public_html/ai.asah.contoh.web.id/_app`
   - Application URL: `ai.asah.contoh.web.id`
   - Application startup file: `passenger_wsgi.py`
   - Application Entry point: `application`
4. Di **Configuration files** tambahkan `requirements.txt`, lalu `requirements-cpanel.txt`. Klik **Run Pip Install** (butuh beberapa menit).
5. **Environment variables**: `AI_API_KEY` = nilai yang **sama** dengan di server (bagian 3). **Restart**.
6. Uji: `https://ai.asah.contoh.web.id/health` harus tampil `"status":"ok"`. Jika memakai zip 3, `https://ai.asah.contoh.web.id/photo/health` juga harus tampil (kalau tidak, model foto tim belum termuat; fitur lain tetap jalan).
7. Pastikan `AI_SERVICE_URL` dan `AI_API_KEY` sudah diisi di server (bagian 3 langkah 5), lalu **Restart** server.

## 6. Uji akhir (5 menit)

Dari HP, buka `https://asah.contoh.web.id`:
1. Masuk, jual 2 barang, bayar.
2. Catat stok masuk dengan tanggal EXP.
3. Tambah produk baru (saran kategori muncul bila bagian 5 dipasang).
4. Hitung dari foto (kamera harus meminta izin; tolak berarti HTTPS belum aktif).
5. Lihat Rekap dan Dasbor.

Lalu bagikan alamat + `pakdede` dan kata sandinya ke tim. Ingatkan: data **simulasi**, boleh dicoba bebas. Reset data kapan saja dengan perintah `pnpm import:simulasi -- --reset` di bagian 2.

## 7. Memperbarui aplikasi

Minta saya membuat ulang zip setelah ada perubahan, lalu:
- **Tampilan**: hapus folder `assets` lama di `asah.contoh.web.id`, extract zip baru. **`config.js` ikut tertimpa dengan isi contoh**: isi lagi alamat servernya (atau jangan timpa saat Extract).
- **Server**: hapus folder `dist` lama, extract zip baru, klik **Run NPM Install** bila ada paket baru, lalu **Restart**.

## 8. Bila ada masalah

| Gejala | Penyebab biasa | Perbaikan |
|---|---|---|
| Aplikasi tampil, tapi "tidak bisa masuk" / jaringan galat | `CORS_ORIGIN` salah, atau `config.js` masih berisi `GANTI-DENGAN...` | Samakan `CORS_ORIGIN` persis dengan alamat tampilan (https, tanpa `/` di akhir), Restart server. Periksa `config.js`. Tekan Ctrl+F5 |
| Perubahan `config.js` tidak terasa | Cache browser | Ctrl+F5. Pastikan `.htaccess` ikut terunggah |
| `/api/v1/health` galat 500/503 "Incomplete response" | Server gagal start | Di Setup Node.js App klik **Run NPM Install** lagi lalu Restart. Pastikan startup file `app.cjs` dan versi Node 20+. Lihat berkas `stderr.log` di folder `_app` |
| Masuk gagal "kata sandi salah" | Skrip `seed` belum dijalankan, atau `OWNER_PASSWORD` saat itu berbeda | Isi lagi `OWNER_PASSWORD`, jalankan `seed` sekali lagi (aman diulang, kata sandi diganti) |
| Galat "Access denied" / "Unknown database" / koneksi ditolak | `DATABASE_URL` salah: nama pengguna atau database tanpa awalan akun, sandi bersimbol belum di-encode, pengguna belum ditambahkan ke database | Cek tiga hal itu di MySQL Databases. Nama harus lengkap `akuncpanel_...`. Host `localhost` |
| Kamera tidak mau terbuka | Halaman tidak HTTPS | Jalankan AutoSSL |
| Pip install AI gagal / kehabisan memori | Batas hosting bersama | Hapus aplikasi Python itu, kosongkan `AI_SERVICE_URL`. Aplikasi tetap jalan |

## 9. Bila menu Node.js tidak ada

Server ini butuh Node.js. Tanyakan ke penyedia hosting apakah **Node.js Selector / Application Manager** bisa diaktifkan di paket Anda. Bila tidak bisa, kabari saya: pilihannya menaruh server di layanan Node terpisah (database MySQL cPanel diakses jarak jauh lewat *Remote MySQL*), dan zip tampilan tetap dipakai dengan `config.js` diarahkan ke alamat server itu.

---

# Jawaban: tim bisa membuka file lewat web (tanpa FileZilla)

**Singkatnya: cPanel tidak bisa memberi satu orang akses File Manager hanya ke satu folder.** File Manager cPanel menempel pada login cPanel Anda, dan login itu membuka **semua** domain dan berkas Anda. Menu *User Manager* hanya membuat akun email/FTP/Web Disk, bukan akun File Manager. Jadi jangan bagikan login cPanel.

**Solusi yang cocok: pasang File Manager berbasis web terpisah yang dikunci ke satu folder.** Yang paling ringan untuk hosting bersama adalah **Tiny File Manager** (gratis, open source, satu berkas PHP, ada di GitHub `prasathmani/tinyfilemanager`). Tampilannya mirip File Manager cPanel: lihat, buka, edit, unggah, unduh berkas lewat browser, dengan login sendiri dan akun yang Anda atur.

Langkah (sekitar 10 menit):
1. Buat subdomain, mis. `berkas.asah.contoh.web.id`, lalu AutoSSL.
2. Unduh `tinyfilemanager.php` dari halaman *Releases/Code* repo resminya (unduh sendiri dari sumber resmi). Unggah ke folder subdomain itu lewat File Manager cPanel, ganti nama menjadi `index.php`.
3. Buat hash kata sandi (kata sandi tidak disimpan polos). Di laptop, PowerShell di folder `backend`:
   ```powershell
   node -e "console.log(require('bcryptjs').hashSync('KATA-SANDI-PILIHAN', 10))"
   ```
   Salin hasilnya (berawalan `$2a$` atau `$2b$`).
4. Edit `index.php` (cPanel → klik kanan → Edit), cari dan ubah pengaturan di bagian atas:
   - `$auth_users`: ganti isinya dengan akun Anda, mis. `'admin' => '<hash>'` untuk Anda (boleh ubah) dan `'tim' => '<hash lain>'` untuk rekan. **Hapus akun bawaan `admin / admin@123` dan `user / 12345`.**
   - `$readonly_users = array('tim');` bila rekan hanya boleh melihat dan mengunduh. Hilangkan bila boleh mengedit.
   - `$root_path = '/home/akuncpanel/public_html/asah.contoh.web.id';` Inilah kuncinya: mereka hanya melihat folder itu, bukan domain lain. (Bila ingin menyertakan server: tambah folder `api.asah.contoh.web.id/_app`; kata sandi tidak ada di sana karena disimpan di menu cPanel.)
   - Nama pengaturan bisa sedikit berbeda antar versi; cocokkan dengan README resmi.
5. Lapis kedua: cPanel → **Directory Privacy** → pilih folder subdomain `berkas` → beri kata sandi. Browser meminta dua kali kata sandi, jauh lebih sulit ditembus.
6. Bagikan `https://berkas.asah.contoh.web.id` dan akun `tim` ke rekan lewat pesan pribadi.

Risiko yang perlu Anda tahu:
- Berkas PHP yang bisa menulis berkas adalah target peretas. Pakai kata sandi panjang, aktifkan Directory Privacy, jangan taruh alamatnya di tempat publik, dan **hapus subdomain itu setelah demo selesai**.
- Cukup `$root_path` ke folder `asah.contoh.web.id`. Jangan arahkan ke `/home/akuncpanel` atau `public_html`.
- Untuk sekadar membaca **kode**, rekan lebih aman memakai GitHub (org `warungcerdas-id`); File Manager ini untuk berkas hasil pasang. Jangan unggah `all-docs` (berisi nomor HP dan alamat).

Alternatif: bila hosting Anda mendukung **Git Version Control** (menu cPanel), berkas bisa ditarik dari GitHub otomatis, jadi tim tidak perlu menyentuh berkas sama sekali. Perlu repo dengan hasil build, belum disiapkan.
