# Demo dan catatan pengerjaan

## Urutan demo (sekitar 3 menit)
1. Ketuk tiga barang favorit, Simpan. Tunjukkan stok berkurang.
2. Telur 0,5 kg lewat tombol berat.
3. Ketik cepat `telur 2 kg, kopi 3`.
4. Terigu 5 kg: peringatan stok, catat koreksi.
5. `?mock=fail`: gagal simpan, keranjang aman, Coba lagi.

## Kendala dan solusi
| Kendala | Solusi |
|---|---|
| Kontrak API baru terisi 12 Des | Data tiruan di balik service; diadaptasi ke kontrak tanpa mengubah komponen |
| Balasan server bisa hilang di sinyal lemah | Kunci idempotensi disimpan bersama keranjang |
| Vite tidak tersedia saat pengembangan | Diverifikasi dengan esbuild dan Tailwind; jalankan `npm run build` sebelum merge |

## Belum dikerjakan
- Navigasi ke Produk, Stok, AI, Rekap, dan halaman login (bagian anggota lain).
- Panel bawah belum bisa ditutup dengan menyeretnya.
- Mode luring (simpan lalu kirim otomatis).
