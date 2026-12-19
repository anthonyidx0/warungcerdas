import { BoxIcon, CameraIcon, CartIcon, ChartIcon, ChatIcon, GridIcon, HelpIcon, SlidersIcon } from '../components/ui/icons.jsx';

// Menu utama (HP: menu bawah, desktop: menu samping).
// "Stok" mencakup daftar barang, harga, batch dan tanggal EXP, jadi tidak ada lagi halaman Produk terpisah.
// `also` = bagian pertama alamat lain yang termasuk menu ini (misalnya /produk/baru termasuk Stok).
export const mainItems = [
  { id: 'kasir', label: 'Kasir', to: '/', icon: CartIcon },
  { id: 'stok', label: 'Stok', to: '/stok', icon: BoxIcon, also: ['produk'] },
  { id: 'rekap', label: 'Rekap', to: '/rekap', icon: ChartIcon },
  { id: 'ai', label: 'Asisten', to: '/ai', icon: ChatIcon },
];

// Tombol kamera terpisah dari tab: membuka "Cek stok fisik" langsung dengan kamera (hitung barang dari foto).
// Di HP berdiri di tengah menu bawah; di desktop jadi satu baris di menu samping.
export const photoItem = { id: 'foto', label: 'Hitung dari foto', short: 'Foto', to: '/stok/cek?foto=1', icon: CameraIcon };

// Tab kelima di HP. Berisi semua halaman lain dan tombol Keluar.
export const moreItem = {
  id: 'lainnya',
  label: 'Lainnya',
  to: '/lainnya',
  icon: GridIcon,
  also: ['dasbor', 'pengaturan', 'panduan'],
};

// Hanya tampil di menu samping desktop (di HP semuanya ada di tab Lainnya).
export const extraItems = [
  { id: 'dasbor', label: 'Dasbor insight', to: '/dasbor', icon: ChartIcon },
  { id: 'pengaturan', label: 'Pengaturan', to: '/pengaturan', icon: SlidersIcon },
  { id: 'panduan', label: 'Panduan', to: '/panduan', icon: HelpIcon },
];

const matches = (item, first) =>
  first === '' ? item.to === '/' : item.to === `/${first}` || Boolean(item.also?.includes(first));

const find = (items, path) => items.find((item) => matches(item, path.split('/')[1] ?? ''))?.id ?? null;

export const activeSideId = (path) => find([...mainItems, ...extraItems], path);

export const activeTabId = (path) => find([...mainItems, moreItem], path);
