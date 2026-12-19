// Pembaca file CSV transaksi untuk Dasbor. Seluruhnya di perangkat, tidak ada yang dikirim ke server.
const ALIASES = {
  date: ['tanggal', 'date', 'created_at', 'waktu', 'tgl'],
  product: ['produk', 'product', 'product_name', 'nama_produk', 'barang', 'nama'],
  qty: ['jumlah', 'qty', 'quantity'],
  total: ['total', 'subtotal', 'jumlah_harga', 'harga_total'],
  invoice: ['invoice_code', 'no_transaksi', 'transaction_id', 'nomor', 'invoice'],
  category: ['kategori', 'category'],
};
const LABEL = { date: 'tanggal', product: 'produk', qty: 'jumlah', total: 'total' };

export function parseCsv(text) {
  const clean = text.replace(/^﻿/, '');
  const first = clean.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [';', '\t', ','].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  return rows;
}

/** "12.500" -> 12500, "12,5" -> 12.5, "Rp 3.500" -> 3500. Bukan angka -> NaN. */
export function parseNumber(value) {
  const t = String(value ?? '').replace(/rp/gi, '').replace(/\s/g, '');
  if (!t) return NaN;
  const normal = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(normal) ? Number(normal) : NaN;
}

/** YYYY-MM-DD (boleh diikuti jam) atau DD/MM/YYYY atau DD-MM-YYYY -> YYYY-MM-DD. Lainnya -> null. */
export function parseDate(value) {
  const t = String(value ?? '').trim();
  let y; let m; let d;
  let match = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (match) [, y, m, d] = match;
  else if ((match = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/))) [, d, m, y] = match;
  else return null;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (date.getUTCMonth() !== Number(m) - 1 || date.getUTCDate() !== Number(d)) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const key = (h) => h.replace(/^﻿/, '').trim().toLowerCase().replace(/[\s-]+/g, '_');

/**
 * Hasil: { rows: [{ date, product, qty, total, category, invoice }], skipped, transactions, hasInvoice }
 * Gagal: { error } dengan pesan untuk pengguna. Data lama tidak disentuh.
 */
export function readSalesCsv(text, fileName = 'file') {
  const table = parseCsv(text);
  if (table.length < 2) return { error: `${fileName} kosong atau tidak punya baris data. Data lama tidak berubah.` };
  const header = table[0].map(key);
  const col = Object.fromEntries(Object.entries(ALIASES).map(([name, names]) => [name, header.findIndex((h) => names.includes(h))]));
  const missing = Object.keys(LABEL).find((name) => col[name] < 0);
  if (missing) return { error: `Kolom “${LABEL[missing]}” tidak ada di ${fileName}. Data lama tidak berubah.` };

  const rows = [];
  let skipped = 0;
  for (const r of table.slice(1)) {
    const date = parseDate(r[col.date]);
    const qty = parseNumber(r[col.qty]);
    const total = parseNumber(r[col.total]);
    const product = (r[col.product] ?? '').trim();
    if (!date || !product || !(qty > 0) || !(total >= 0)) { skipped += 1; continue; }
    rows.push({
      date, product, qty, total,
      category: col.category >= 0 ? (r[col.category] ?? '').trim() : '',
      invoice: col.invoice >= 0 ? (r[col.invoice] ?? '').trim() : '',
    });
  }
  if (!rows.length) return { error: `Tidak ada baris yang bisa dibaca di ${fileName}. Periksa format tanggal, jumlah, dan total. Data lama tidak berubah.` };
  const hasInvoice = col.invoice >= 0;
  const transactions = hasInvoice ? new Set(rows.map((r) => r.invoice || `${r.date}`)).size : rows.length;
  return { rows, skipped, transactions, hasInvoice };
}
