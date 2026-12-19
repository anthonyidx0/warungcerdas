import { lazy } from 'react';

// Setiap halaman diunduh saat pertama dibuka (lazy), sehingga aplikasi awal ringan.
// Riwayat.jsx berisi beberapa halaman, jadi diambil per nama.
const loaders = [];
const page = (loader, name = 'default') => {
  loaders.push(loader);
  return lazy(() => loader().then((module) => ({ default: module[name] })));
};

// Setelah aplikasi tampil, unduh semua halaman di latar belakang supaya perpindahan berikutnya langsung mulus.
export function preloadPages() {
  const run = () => loaders.forEach((load) => load().catch(() => {}));
  if ('requestIdleCallback' in window) requestIdleCallback(run);
  else setTimeout(run, 1500);
}

const KasirPage = page(() => import('../features/kasir/KasirPage.jsx'));
const ProdukRedirect = page(() => import('../features/produk/ProdukRedirect.jsx'));
const LainnyaPage = page(() => import('../features/lainnya/LainnyaPage.jsx'));
const ProdukFormPage = page(() => import('../features/produk/ProdukFormPage.jsx'));
const AsistenPage = page(() => import('../features/asisten/AsistenPage.jsx'));
const StokPage = page(() => import('../features/stok/StokPage.jsx'));
const StokMasukPage = page(() => import('../features/stok/StokMasukPage.jsx'));
const CekStokPage = page(() => import('../features/stok/CekStokPage.jsx'));
const StokDetailPage = page(() => import('../features/stok/StokDetailPage.jsx'));
const RekapPage = page(() => import('../features/rekap/RekapPage.jsx'));
const PengaturanPage = page(() => import('../features/rekap/PengaturanPage.jsx'));
const PanduanPage = page(() => import('../features/rekap/PanduanPage.jsx'));
const DasborPage = page(() => import('../features/dasbor/DasborPage.jsx'));
const RiwayatTransaksiPage = page(() => import('../features/rekap/Riwayat.jsx'), 'RiwayatTransaksiPage');
const TransaksiDetailPage = page(() => import('../features/rekap/Riwayat.jsx'), 'TransaksiDetailPage');
const RiwayatMasukPage = page(() => import('../features/rekap/Riwayat.jsx'), 'RiwayatMasukPage');
const MasukDetailPage = page(() => import('../features/rekap/Riwayat.jsx'), 'MasukDetailPage');
const MutasiPage = page(() => import('../features/rekap/Riwayat.jsx'), 'MutasiPage');

// Rute statis harus di atas rute ':id'.
// tab = halaman utama, di HP menampilkan menu bawah.
export const routes = [
  { path: '/', component: KasirPage, tab: true },
  { path: '/produk', component: ProdukRedirect },
  { path: '/produk/baru', component: ProdukFormPage },
  { path: '/produk/:id', component: ProdukFormPage },
  { path: '/ai', component: AsistenPage, tab: true },
  { path: '/stok', component: StokPage, tab: true },
  { path: '/stok/masuk', component: StokMasukPage },
  { path: '/stok/cek', component: CekStokPage },
  { path: '/stok/:id', component: StokDetailPage },
  { path: '/rekap', component: RekapPage, tab: true },
  { path: '/rekap/transaksi', component: RiwayatTransaksiPage },
  { path: '/rekap/transaksi/:id', component: TransaksiDetailPage },
  { path: '/rekap/masuk', component: RiwayatMasukPage },
  { path: '/rekap/masuk/:productId/:date', component: MasukDetailPage },
  { path: '/rekap/mutasi', component: MutasiPage },
  { path: '/lainnya', component: LainnyaPage, tab: true },
  { path: '/pengaturan', component: PengaturanPage },
  { path: '/panduan', component: PanduanPage },
  { path: '/dasbor', component: DasborPage },
];
