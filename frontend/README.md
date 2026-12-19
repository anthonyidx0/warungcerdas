# WarungCerdas · Frontend

Aplikasi web (HP dan laptop) untuk **Toko Dede**, warung sembako di Indramayu. Pemilik mencatat jualan dan stok dengan cepat; masalah utama yang dijawab adalah *input yang terlalu lambat*.

- **Aplikasi yang berjalan:** https://asah.anthony.web.id
- **Bagian dari proyek:** Capstone Asah 2026, tim A26-CS184. Folder lain di repositori ini: `backend`, `classifier-service`, `ai-service`, `data-science` (lihat [README utama](../README.md)).
- Semua data contoh di aplikasi ini adalah **data simulasi**, bukan data riil toko.

## Fitur
| Menu | Isi |
|---|---|
| **Kasir** | Ketuk barang atau ketik cepat ("telur 2 kg, kopi 3"), barang timbangan lewat lembar berat, bayar tunai / QRIS / transfer, kembalian otomatis, struk. Tanda Kedaluwarsa, Menipis, Stok habis tampil di tiap kartu barang. |
| **Stok** | Daftar barang + saldo, detail per batch beserta tanggal EXP, **Stok masuk**, **Cek stok fisik** (bandingkan hitungan rak dengan catatan, lalu sesuaikan). |
| **Hitung dari foto** (tombol kamera) | Foto rak, dua pengenal AI (detektor foto + model tim) menyarankan barang dan jumlahnya. Hasil selalu dikonfirmasi pengguna; koreksi dikirim untuk pelatihan ulang berkala. |
| **Rekap** | Penjualan per periode, barang terlaris, riwayat transaksi, ekspor. |
| **Asisten** | *Catat cepat*: kalimat sehari-hari dibaca model buatan tim yang berjalan di browser. *Tanya*: jawaban dari data toko memakai aturan kata kunci (bukan AI). |
| **Dasbor insight** | Unggah CSV penjualan, lihat insight dan perkiraan stok habis (statistik). |
| **Pengaturan, Panduan** | Tema Terang/Gelap, ukuran teks, kurangi animasi, nama toko, bantuan penggunaan. |

Aplikasi tetap bisa dipakai (kasir, stok, rekap) bila layanan AI mati.

## Tampilan
Satu aplikasi untuk HP (menu bawah dengan tombol kamera di tengah) dan layar lebar (menu samping, panel pesanan di kanan). Font Geist, warna kunyit `#FFC21A` untuk aksi utama, status selalu berupa teks.

## Menjalankan di laptop
Butuh Node.js 20.19 atau lebih baru.

```bash
npm install
cp .env.example .env     # VITE_USE_MOCK=true memakai data simulasi, tanpa server
npm run dev              # buka http://localhost:5173
```

Memakai server sungguhan: di `.env` isi `VITE_USE_MOCK=false` dan `VITE_API_BASE_URL=http://localhost:5000/api/v1` (lihat folder `backend`). Frontend **tidak** memanggil layanan AI langsung; semuanya lewat backend.

### Variabel lingkungan
| Variabel | Fungsi |
|---|---|
| `VITE_USE_MOCK` | `true` = data simulasi di browser, tanpa login. `false` = REST API |
| `VITE_API_BASE_URL` | Alamat API, mis. `https://api.asah.anthony.web.id/api/v1` |

Di server hosting, alamat API juga bisa diubah **tanpa build ulang** lewat berkas `config.js` di folder tampilan (`window.WC_CONFIG.apiBaseUrl`).

## Pengujian
```bash
npm test                 # uji logika: keranjang, ketik cepat, pembaca Catat cepat, service
npx playwright install chromium     # sekali saja
npm run dev              # terminal lain, mode data simulasi
npm run test:e2e         # alur lengkap di browser: kasir (24 skenario) dan semua layar (35 skenario)
```
Skenario gagal pada mode simulasi: tambahkan `?mock=fail`, `timeout`, `offline`, `loadfail`, `empty`, `aifail`, `scanfail`, atau `scanempty` sebelum `#`, mis. `/?mock=scanfail#/stok/masuk`. Catatan hasil uji: `docs/CATATAN_UJI.md`.

## Build dan pemasangan
```bash
npm run build            # hasil di dist/
```
Isi `dist/` ditaruh di folder web mana pun (alamat memakai hash `#/stok`, jadi tidak butuh aturan pengalihan). Panduan lengkap untuk cPanel ada di folder `backend`: `backend/docs/DEPLOY_CPANEL.md`. `netlify.toml` tersedia untuk hosting statis Netlify.

## Struktur
```
src/
  app/            kerangka: router hash, menu bawah dan samping, splash
  components/ui/  komponen bersama (tombol, jendela, daftar, logo)
  features/       kasir, stok, scan (foto), rekap, dasbor, asisten, produk, auth, lainnya
  services/       klien API (Axios) dan data simulasi berbentuk sama
  lib/            format, tema, umpan balik klik, utilitas
tests/            uji logika (node --test) dan uji browser (Playwright)
docs/             panduan pengguna, catatan uji, catatan integrasi backend
```
Model **Catat cepat** ada di `src/features/kasir/lib/catatModel.json` (bobot hasil pelatihan di folder `classifier-service/catat/`); pembacanya `catatCepat.js`.

## Dokumen
- `docs/PANDUAN_PENGGUNA.md`: cara memakai aplikasi (akan dilengkapi sebagai panduan resmi)
- `docs/CATATAN_UJI.md`: catatan hasil uji
- `docs/catatan-integrasi-backend.md`: pemetaan ke kontrak API
- `docs/panduan-kasir.md`, `docs/demo-dan-kendala.md`: alur demo dan kendala yang dijumpai

## Tim
Tim A26-CS184 (Capstone Asah 2026): frontend, backend, AI, dan data science. Penjelasan tiap bagian ada di README masing-masing folder.
