# Panduan deploy (urutan dan langkah)

> **Berlaku untuk jalur lama (Render + Neon PostgreSQL).** Backend sejak 17 Des 2026 memakai **MySQL** dan dipasang di cPanel: ikuti `docs/DEPLOY_CPANEL.md`. Bagian database/backend di bawah tidak cocok lagi untuk kode terbaru.

Dibuat 17 Des 2026. Semua langkah di bawah **belum dijalankan** (butuh akun tim). Urutan penting: database, layanan AI teks, backend, frontend, lalu CORS.

## Siapa memegang apa
| Bagian | Pemilik akun | Layanan |
|---|---|---|
| Database | Yasyfi | Neon (PostgreSQL) |
| Backend | Yasyfi | Render (`warungcerdas-backend`) |
| Layanan AI foto | Hafiz | Hugging Face Space (sudah hidup) |
| Layanan AI teks (kategori & satuan) | Hafiz | Hugging Face Space baru |
| Frontend | Yusuf / siapa saja | Netlify (atau Cloudflare Pages, Vercel) |

Jangan pernah menempelkan kata sandi, `DATABASE_URL`, atau kunci API di chat, GitHub, atau dokumen. Isi hanya di kolom *Environment* tiap layanan.

## 1. Database (Neon)
1. Simpan `DATABASE_URL` Neon di tempat aman.
2. Di komputer yang punya folder `backend/`: `OWNER_PASSWORD="<kata sandi baru>" DATABASE_URL="<url>" NODE_ENV=production pnpm seed`.
   Ini aman diulang: menambah kolom baru, menambah kolom `payment_method` (metode bayar) pada transaksi, mengganti nama kategori/satuan lama ke daftar baru (11/10), dan mengganti kata sandi `pakdede`. **Kata sandi lama `password123` tidak berlaku lagi setelah ini.**
3. (Opsional, hanya bila tim setuju) isi data simulasi untuk demo: `pnpm import:simulasi -- --reset`.
   **Perintah ini menghapus semua produk, batch, dan transaksi yang ada**, lalu mengisi data simulasi. Jangan dijalankan bila Pak Dede sudah memakai data sungguhan.

## 2. Layanan AI teks (`classifier-service`)
1. Buat Space baru di Hugging Face, jenis **Docker**.
2. Unggah isi folder `classifier-service/` (termasuk `model/model.joblib` dan **`model/photo/`** (±90 MB: `backbone.onnx`, `gallery.npz`, `meta.json`) serta `photo/labels.json`; tanpa `data/` juga boleh). Layanan ini sekarang juga mengenali foto (`/photo/*`) dan menyimpan koreksi di folder `feedback/`: di hosting pilih folder yang tidak terhapus saat deploy ulang (atau atur `PHOTO_FEEDBACK_DIR`). Hosting gratis dengan RAM kecil bisa kewalahan memuat model foto; bila gagal, foto tetap jalan lewat detektor saja.
3. Di paling atas `README.md` Space tambahkan:
   ```
   ---
   title: WarungCerdas Saran Kategori
   sdk: docker
   app_port: 8000
   ---
   ```
4. Di *Settings → Variables and secrets* buat secret `AI_API_KEY` (teks acak panjang).
5. Tes: `https://<space>.hf.space/health` harus menjawab `{"status":"ok",...}`.

## 3. Backend (Render)
Di *Environment* `warungcerdas-backend`:
`DATABASE_URL`, `JWT_SECRET`, `OWNER_PASSWORD`, `AI_SERVICE_URL` (alamat Space langkah 2; dipakai juga untuk model foto tim), `AI_API_KEY` (sama dengan langkah 2), `AI_VISION_CONF` (opsional, bawaan 0,5), `CORS_ORIGIN` (diisi di langkah 5), `NODE_ENV=production`.
Lalu *Manual Deploy* dari `main` setelah perubahan backend digabung. Tes: `/api/v1/health` dan `/docs`.

## 4. Frontend (Netlify)
1. Gabungkan branch `feature/kasir-cepat` ke `main` di folder `frontend`.
2. Netlify → *Add new site → Import from GitHub* → pilih repositori ini dan atur *Base directory* = `frontend` (membaca `netlify.toml`).
3. Environment: `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=https://warungcerdas-backend.onrender.com/api/v1`.
4. Catat alamat situs (mis. `https://warungcerdas.netlify.app`).

## 5. Kunci CORS
Isi `CORS_ORIGIN` di Render dengan alamat frontend (tanpa garis miring di akhir), lalu *Manual Deploy* ulang. Sebelum ini backend menerima panggilan dari alamat mana pun.

## 6. Uji akhir (5 menit)
Buka alamat frontend di HP → masuk → jual 2 barang → catat stok masuk dengan EXP → tambah produk baru (saran muncul) → Cek stok fisik → foto rak (boleh gagal; harus ada pesan jelas). Tunggu ±30 detik bila backend baru bangun.

## Yang perlu diingat
- Layanan gratis tidur bila lama tidak dipakai; permintaan pertama bisa 30 detik. Buka aplikasi beberapa menit sebelum demo.
- Neon gratis bisa dijeda; simpan cadangan (`pg_dump`) sebelum demo.
- Bila layanan AI mati, aplikasi tetap jalan (kasir, stok, rekap); hanya saran dan foto yang hilang dengan pesan jelas.
