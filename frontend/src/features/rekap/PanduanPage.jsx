import { SubHeader, SubPage } from '../../components/ui/Page.jsx';
import { ChevronDownIcon } from '../../components/ui/icons.jsx';

const START = [
  ['1', 'Catat penjualan', 'Buka Kasir, ketuk barang yang dibeli, lalu tekan Bayar dan Simpan transaksi.'],
  ['2', 'Catat barang datang', 'Buka Stok, tekan Stok masuk, isi jumlah dan tanggal EXP di kemasan.'],
  ['3', 'Lihat hasilnya', 'Buka Rekap untuk omzet, barang laku, dan barang yang perlu perhatian.'],
];

const GROUPS = [
  {
    title: 'Kasir',
    items: [
      ['Mencatat penjualan', 'Ketuk barang untuk menambahkannya, ketuk lagi untuk menambah satu. Di HP, tekan tombol Bayar di bawah. Di laptop, pesanan selalu terlihat di sisi kanan.'],
      ['Mencari barang dan kategori', 'Ketik nama di kolom cari. Pilih Favorit, Semua, atau satu kategori di atas daftar. Di laptop semua kategori ditampilkan sekaligus, di HP digeser ke samping.'],
      ['Barang timbangan', 'Untuk barang per kilo seperti telur atau beras, ketuk barang lalu pilih beratnya (mis. 0,5 atau 2,5 kg), kemudian Masukkan keranjang.'],
      ['Mengubah atau menghapus barang di pesanan', 'Gunakan tombol + dan − untuk mengubah jumlah. Tombol tempat sampah di kanan atas tiap barang langsung menghapusnya. Di laptop, tombol Kosongkan menghapus semua sekaligus.'],
      ['Metode pembayaran', 'Pilih Tunai, QRIS, atau Transfer. Untuk Tunai, pilih uang pas atau nominal yang diterima dan kembalian dihitung otomatis. Untuk QRIS dan Transfer, tekan Simpan setelah uangnya benar-benar masuk. Aplikasi mencatat metodenya, tetapi belum terhubung ke bank atau QRIS secara otomatis.'],
      ['Struk transaksi', 'Setelah tersimpan muncul struk berisi nama toko, nomor, jam, daftar barang, total, metode bayar, dan kembalian. Tekan Salin struk atau Kirim WhatsApp untuk membagikannya, atau Transaksi baru untuk lanjut.'],
      ['Stok kurang saat menjual', 'Bila stok tercatat lebih sedikit dari yang dibeli, aplikasi bertanya dulu. Bila barangnya memang ada, lanjutkan: selisihnya dicatat sebagai koreksi dan dapat diperiksa lagi di Stok.'],
      ['Ketik cepat', 'Di kolom cari ketik beberapa barang sekaligus, misalnya “telur 2 kg, kopi 3”. Salah ketik ringan seperti “telor” tetap dikenali. Periksa daftarnya, lalu masukkan ke keranjang.'],
    ],
  },
  {
    title: 'Stok dan kedaluwarsa',
    items: [
      ['Membaca halaman Stok', 'Tiap barang menunjukkan harga, saldo, dan status berupa tulisan: Aman, Menipis, Hampir kedaluwarsa, Kedaluwarsa, atau EXP belum dicatat. Gunakan kolom cari dan tombol penyaring untuk menyempitkan daftar.'],
      ['Menambah barang baru', 'Tekan Tambah barang, tulis namanya. Aplikasi menyarankan kategori dan satuan dari nama itu (hasil model AI buatan tim). Saran bisa diubah. Bila layanan AI sedang tidak aktif, isi manual saja dan semuanya tetap jalan.'],
      ['Mencatat barang datang dan tanggal EXP', 'Stok, lalu Stok masuk. Pilih barang (daftar dikelompokkan per kategori), isi jumlah, harga beli, dan tanggal EXP. Satu barang bisa punya beberapa tanggal EXP: tekan Tambah batch lain. Barang dengan EXP terdekat dijual lebih dulu.'],
      ['Hitung dari foto', 'Di Stok masuk atau Cek stok fisik, tekan Hitung dari foto, lalu foto barangnya. Model AI menghitung barang yang dikenalnya. Saat ini baru 8 barang: Aqua 600ml, Le Minerale 600ml, Teh Pucuk 350ml, Indomie Goreng, Indomie Soto, Mie Sedaap Goreng, Bear Brand, dan Ultra Milk Cokelat. Barang lain tidak terdeteksi, isi manual. Hasilnya hanya saran, periksa dulu.'],
      ['Barang kedaluwarsa', 'Buka barangnya di Stok, pilih batch yang sudah lewat, lalu tekan Pisahkan dari rak atau Retur ke sales. Barang kedaluwarsa tidak ikut terjual dan tidak dihitung sebagai stok layak jual.'],
      ['Cek stok fisik', 'Hitung barang di rak, isi jumlahnya (barang yang dikosongkan dilewati), lalu tekan Bandingkan. Selisih dengan catatan bisa disesuaikan dan diberi alasan, misalnya rusak, hilang, atau salah catat.'],
    ],
  },
  {
    title: 'Rekap dan Dasbor',
    items: [
      ['Membaca Rekap', 'Pilih periode Hari ini, 7 hari, atau Bulan ini. Rekap menunjukkan omzet, jumlah transaksi, barang laku, dan daftar Perlu tindakan. Ketuk satu baris untuk membuka barangnya, lalu tekan Kembali ke Rekap untuk pulang.'],
      ['Riwayat transaksi dan stok masuk', 'Dari Rekap, buka Riwayat transaksi untuk semua struk per hari (lengkap dengan metode bayarnya), dan Riwayat stok masuk untuk barang yang datang.'],
      ['Dasbor insight', 'Menampilkan penjualan per kategori, apakah stok sesuai rak, dan barang yang berisiko. Ubah periode dan kategori lewat tombol di atas, dan tekan Atur ulang filter untuk kembali ke awal. Tombol kembali membawa ke halaman sebelumnya.'],
      ['Unggah data sendiri', 'Di Dasbor, tekan Unggah data untuk memakai file CSV (kolom tanggal, produk, jumlah, total). File hanya dibaca di perangkat ini dan tidak dikirim ke server.'],
    ],
  },
  {
    title: 'Asisten',
    items: [
      ['Catat cepat', 'Ketik belanjaan pembeli, mis. “telur 2 kg, kopi 3”, lalu tekan Baca teks. Barang yang bertanda “Pilih barang”, “Belum di katalog”, atau “Jumlah tidak cocok” perlu kamu selesaikan dulu sebelum masuk keranjang.'],
      ['Tanya', 'Pilih salah satu pertanyaan tentang stok menipis, penjualan hari ini, atau barang terlaris. Jawabannya diambil dari catatan toko.'],
      ['Apakah Asisten itu AI?', 'Sebagian. Catat cepat dibaca model AI buatan tim (membedakan nama barang, jumlah, dan satuan), tetapi mencocokkan ke katalog memakai aturan. Tanya memakai aturan kata kunci, bukan AI. AI lain di aplikasi ini: saran kategori dan satuan saat menambah barang, serta hitung dari foto.'],
    ],
  },
  {
    title: 'Pengaturan dan tampilan',
    items: [
      ['Tema dan ukuran teks', 'Di Pengaturan pilih tema Otomatis, Terang, atau Gelap, dan ukuran teks Kecil sampai Sangat besar. Tombol bulan atau matahari di pojok juga mengganti tema.'],
      ['Kurangi animasi', 'Aktifkan bila HP terasa berat atau kamu tidak suka gerakan. Perpindahan dan lingkaran putar dibuat nyaris tanpa gerak.'],
      ['Tanda stok dan EXP', 'Atur berapa hari sebelum EXP barang diberi tanda, dan batas stok menipis bawaan untuk barang baru.'],
      ['Nama toko dan catatan struk', 'Nama dan catatan ini tampil di struk. Pengaturan disimpan di perangkat yang dipakai.'],
    ],
  },
  {
    title: 'Masalah yang sering terjadi',
    items: [
      ['Koneksi terputus saat menyimpan', 'Keranjang tidak hilang. Sambungkan sinyal lalu tekan Simpan lagi. Transaksi yang sama tidak akan tercatat dua kali.'],
      ['Server lambat saat pertama dibuka', 'Layanan gratis bisa “tidur” bila lama tidak dipakai dan butuh sekitar 20 sampai 30 detik untuk bangun. Tunggu tulisan progres selesai, jangan tutup halaman.'],
      ['Foto tidak terdeteksi', 'Model baru mengenal 8 barang tertentu. Foto lebih dekat, terang, kemasan menghadap depan, dan tidak tertutup. Bila tetap gagal, isi jumlahnya manual.'],
      ['Salah mencatat penjualan', 'Buka Rekap, Riwayat transaksi, lalu lihat stok yang berubah. Perbaiki saldonya lewat Cek stok fisik dengan alasan Salah catat.'],
      ['Tombol Kembali', 'Tombol kembali di pojok kiri atas membawa ke halaman asal, misalnya dari Dasbor ke Rekap.'],
    ],
  },
];

function Item({ title, text }) {
  return (
    <details className="group border-b border-hairline last:border-0">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[0.9375rem] font-medium hover:bg-sunken/70">
        {title}
        <ChevronDownIcon className="size-4 shrink-0 text-ink-3 transition-transform group-open:rotate-180" />
      </summary>
      <p className="px-4 pb-4 text-[0.875rem] leading-relaxed text-ink-2">{text}</p>
    </details>
  );
}

export default function PanduanPage() {
  return (
    <SubPage wide>
      <SubHeader title="Panduan penggunaan" back="/lainnya" />

      <section className="rounded-lg border border-hairline bg-surface p-5">
        <h2 className="text-[1.0625rem] font-bold">Mulai dalam 3 langkah</h2>
        <ol className="mt-3 grid gap-4 md:grid-cols-3">
          {START.map(([number, title, text]) => (
            <li key={number} className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-[0.875rem] font-bold text-on-brand">{number}</span>
              <span>
                <span className="block text-[0.9375rem] font-semibold">{title}</span>
                <span className="block text-[0.8125rem] text-ink-2">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {GROUPS.map((group) => (
          <section key={group.title} className="space-y-2">
            <h2 className="text-[1.0625rem] font-bold tracking-[-0.01em]">{group.title}</h2>
            <div className="overflow-hidden rounded-lg border border-hairline bg-surface">
              {group.items.map(([title, text]) => (
                <Item key={title} title={title} text={text} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </SubPage>
  );
}
