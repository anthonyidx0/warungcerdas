// Menjawab pertanyaan dari catatan toko. Berbasis kata kunci, bukan model AI, jadi jawabannya
// selalu angka yang sama dengan layar Stok dan Rekap.
const has = (text, words) => words.some((w) => text.includes(w));

export function detectIntent(question) {
  const q = question.toLowerCase();
  if (has(q, ['paling laku', 'terlaris', 'laris', 'terjual paling', 'best seller'])) return 'top';
  if (has(q, ['menipis', 'hampir habis', 'stok habis', 'sisa sedikit', 'kurang stok', 'stok rendah'])) return 'low_stock';
  if (has(q, ['laku berapa', 'penjualan', 'omzet', 'pemasukan', 'untung', 'laku hari', 'hari ini'])) return 'sales_today';
  return null;
}

export const SUGGESTIONS = [
  'Stok apa yang menipis?',
  'Hari ini laku berapa?',
  'Barang apa yang paling laku?',
];
