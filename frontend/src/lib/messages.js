export const COLD_START = 'Server sedang dalam proses pemanasan (cold start) atau sementara sibuk. Silakan tunggu sebentar atau kembali lagi dalam 15 menit.';

export function errorText(err, fallback = 'Belum berhasil. Coba lagi.') {
  switch (err?.code) {
    case 'TIMEOUT': return COLD_START;
    case 'NETWORK': return 'Koneksi terputus. Periksa sinyal, lalu coba lagi.';
    case 'UNAUTHORIZED': return 'Sesi habis. Masuk lagi untuk melanjutkan.';
    case 'NOT_SUPPORTED': return 'Fitur ini belum tersedia di server. Tidak ada data yang berubah.';
    case 'VALIDATION': return err.message || fallback;
    default: return fallback;
  }
}

export const outcomeUnknown = (err) => err?.code === 'TIMEOUT' || err?.code === 'NETWORK';
