/** "Rp 15.000" -> 15000. "-500" -> -500. Kosong atau bukan angka -> NaN. */
export function parseMoney(text) {
  const clean = String(text ?? '').replace(/rp/gi, '').replace(/\s/g, '');
  if (!clean) return NaN;
  const normal = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean.replace(/\./g, '');
  return /^-?\d+(\.\d+)?$/.test(normal) ? Number(normal) : NaN;
}

/** "1,5" atau "1.5" -> 1.5. Kosong atau bukan angka -> NaN. */
export function parseQty(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(clean) ? Number(clean) : NaN;
}

export const hasMaxTwoDecimals = (n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-9;

/** Tampilan isian harga: 15000 -> "15.000". Teks yang bukan angka dibiarkan. */
export function moneyInput(text) {
  const raw = String(text ?? '');
  const negative = raw.trim().startsWith('-');
  const digits = raw.replace(/\D/g, '');
  if (!digits) return negative ? '-' : '';
  return `${negative ? '-' : ''}${Number(digits).toLocaleString('id-ID')}`;
}
