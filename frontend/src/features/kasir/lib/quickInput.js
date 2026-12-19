// Pembaca "telur 2 kg, kopi 3". Kata-katanya dibaca model buatan tim (catatCepat.js), sedangkan mencocokkan ke katalog
// memakai aturan: nama persis, kata depan, lalu salah ketik ringan lewat jarak huruf.
import { readEntries } from './catatCepat.js';
import distance from '../../../lib/editDistance.js';

// Satu barang dengan jumlah ditulis, atau lebih dari satu barang: dianggap catatan cepat, bukan pencarian biasa.
export const isQuickInput = (text) => {
  const entries = readEntries(text);
  return entries.length > 1 || entries.some((e) => e.explicit);
};

const allowedMistakes = (length) => (length <= 3 ? 0 : length <= 6 ? 1 : 2);
// Huruf kembar berlebihan ("telorrr") tidak dihitung salah: "telorrr" dan "telor" dianggap sama.
const squeeze = (w) => w.replace(/(.)\1+/g, '$1');
const closeWord = (token, word) => distance(token, word) <= allowedMistakes(token.length) || distance(squeeze(token), squeeze(word)) <= allowedMistakes(squeeze(token).length);

// Kata pendek tidak ditebak: terlalu mudah salah kira.
function fuzzyMatches(term, products) {
  const tokens = term.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length || tokens.some((token) => token.length < 4)) return [];
  return products.filter((p) => {
    const words = p.name.toLowerCase().split(/[\s/]+/);
    return tokens.every((token) => words.some((word) => closeWord(token, word)));
  });
}

function matches(term, products) {
  const t = term.toLowerCase();
  const exact = products.filter((p) => p.name.toLowerCase() === t);
  if (exact.length) return { found: exact, guessed: false };
  const byWord = products.filter((p) => ` ${p.name.toLowerCase()}`.includes(` ${t}`));
  if (byWord.length) return { found: byWord, guessed: false };
  return { found: fuzzyMatches(term, products), guessed: true };
}

// Sebutan sehari-hari yang beda dari nama di katalog.
const ALIASES = { telor: 'telur', tlur: 'telur', gulpas: 'gula pasir', migor: 'minyak goreng', skm: 'susu kental manis', saos: 'saus', krupuk: 'kerupuk', cabe: 'cabai', coklat: 'cokelat', odol: 'pasta gigi', aqua: 'air mineral', shampoo: 'shampo', sampo: 'shampo' };
const aliased = (term) => term.split(/\s+/).map((w) => ALIASES[w] ?? ALIASES[squeeze(w)] ?? w).join(' ');

// Satuan berat/isi harus cocok dengan satuan barangnya; satuan hitungan (bungkus, biji, ...) bebas untuk barang yang tidak ditimbang.
const COUNT_UNITS = new Set(['pcs', 'bungkus', 'sachet', 'botol', 'pak', 'kotak', 'dus', 'kaleng', 'karung', 'ekor', 'ikat', 'sisir', 'lembar', 'slop', 'bal', 'tray']);
function convert(qty, unit, product) {
  if (!unit) return qty;
  if (unit === 'gram') return product.unit === 'kg' ? qty / 1000 : null;
  if (unit === 'ons') return product.unit === 'kg' ? qty / 10 : null;
  if (unit === 'kg' || unit === 'liter') return product.unit === unit ? qty : null;
  return COUNT_UNITS.has(unit) && !product.isWeighed ? qty : null;
}

const MAX_QTY = { weighed: 100, counted: 500 };

function build(entry, product) {
  const qty = convert(entry.qty, entry.unit, product);
  const two = qty === null ? null : Math.round(qty * 100) / 100;
  // Maksimal 2 desimal, dan tidak lebih dari yang masuk akal dibeli sekali di warung (salah ketik nol, titik, atau satuan).
  const ok = two !== null && two === qty && qty > 0 && qty <= MAX_QTY[product.isWeighed ? 'weighed' : 'counted'] && (product.isWeighed || Number.isInteger(qty));
  return ok ? { raw: entry.raw, term: entry.term, entry, product, qty } : { raw: entry.raw, term: entry.term, entry, problem: 'invalid' };
}

export const resolveRow = (row, product) => build(row.entry, product);

export function parseQuickInput(text, products) {
  return readEntries(text).map((entry) => {
    const { term } = entry;
    let { found, guessed } = matches(aliased(term), products);
    // Kata pertama/terakhir bisa saja kata sisipan yang salah dikira nama barang: coba tanpa itu.
    const words = term.split(' ');
    for (const shorter of found.length || words.length < 2 ? [] : [words.slice(1).join(' '), words.slice(0, -1).join(' ')]) {
      const retry = matches(aliased(shorter), products);
      if (retry.found.length === 1) { ({ found, guessed } = retry); break; }
    }
    if (found.length === 0) return { raw: entry.raw, term, entry, problem: 'unknown' };
    if (found.length > 1) return { raw: entry.raw, term, entry, problem: 'ambiguous', candidates: found };
    const row = build(entry, found[0]);
    return (guessed || aliased(term) !== term) && row.product ? { ...row, guessed: true } : row;
  });
}
