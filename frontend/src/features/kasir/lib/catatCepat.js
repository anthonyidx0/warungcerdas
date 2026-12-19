// Pembaca tulisan kasir ("telur 2 kilo, kopi tiga"). Tiap kata diberi label ITEM / QTY / UNIT / O oleh model yang dilatih
// sendiri (classifier-service/catat, bobot di catatModel.json); sesudah itu kata-kata dirangkai jadi daftar barang.
// Pemecah kata dan ciri di sini HARUS sama dengan classifier-service/catat/bahasa.py.
import MODEL from './catatModel.json' with { type: 'json' };
import distance from '../../../lib/editDistance.js';

const NUM_WORDS = {
  satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11,
  belas: 0, puluh: 0, ratus: 0, seratus: 100, setengah: 0.5, seperempat: 0.25, sepertiga: 0.33, se: 0,
};
const UNITS = new Set([
  'kg', 'kilo', 'kilogram', 'kiloan', 'gram', 'gr', 'g', 'ons', 'liter', 'lt', 'ltr', 'l',
  'pcs', 'buah', 'biji', 'bj', 'butir', 'bungkus', 'bks', 'bgks', 'sachet', 'saset', 'sct', 'renteng', 'renceng',
  'botol', 'btl', 'kotak', 'dus', 'pak', 'pack', 'kaleng', 'lusin', 'karung', 'gelas', 'batang', 'papan',
  'ekor', 'ikat', 'sisir', 'lembar', 'slop', 'bal', 'tray',
]);
const SE_UNITS = 'kilo|kg|gram|ons|liter|bungkus|bks|botol|sachet|saset|biji|buah|butir|kotak|pak|dus|kaleng|lusin|pcs|renteng|renceng|karung|gelas|batang|papan|ekor|ikat|sisir|lembar|slop|bal|tray';
const TOKEN = /\d+\/\d+|\d+(?:[.,]\d+)?|[a-z]+|[,;+&]/g;
const SEPARATORS = new Set([',', ';', '+', '&']);

// Satuan ditulis apa pun jadi satu nama baku.
const CANON = {
  kg: 'kg', kilo: 'kg', kilogram: 'kg', kiloan: 'kg', gram: 'gram', gr: 'gram', g: 'gram', ons: 'ons',
  liter: 'liter', lt: 'liter', ltr: 'liter', l: 'liter',
  pcs: 'pcs', buah: 'pcs', biji: 'pcs', bj: 'pcs', butir: 'pcs', batang: 'pcs', papan: 'pcs', gelas: 'pcs',
  bungkus: 'bungkus', bks: 'bungkus', bgks: 'bungkus', sachet: 'sachet', saset: 'sachet', sct: 'sachet', renteng: 'sachet', renceng: 'sachet',
  botol: 'botol', btl: 'botol', kotak: 'kotak', dus: 'dus', pak: 'pak', pack: 'pak', kaleng: 'kaleng', lusin: 'lusin', karung: 'karung',
  ekor: 'ekor', ikat: 'ikat', sisir: 'sisir', lembar: 'lembar', slop: 'slop', bal: 'bal', tray: 'tray',
};

// Model sudah tahu kata ini satuan (walau salah ketik: "kiloo", "klo"); di sini hanya dicari nama bakunya lewat jarak huruf.
function canonUnit(word) {
  if (!word) return null;
  if (CANON[word]) return CANON[word];
  if (word.length < 3) return null; // kata sependek ini terlalu mudah salah tebak
  const limit = word.length >= 5 ? 2 : 1;
  const best = Object.keys(CANON).filter((u) => u.length > 1).map((u) => [distance(word, u), u]).sort((x, y) => x[0] - y[0])[0];
  return best && best[0] <= limit ? CANON[best[1]] : null;
}

function normalize(text) {
  return text.toLowerCase()
    .replace(/½/g, ' 1/2 ').replace(/¼/g, ' 1/4 ').replace(/¾/g, ' 3/4 ')
    .replace(/[\r\n]+/g, ',')
    .replace(/-/g, ' ')
    .replace(new RegExp(`\\bse(${SE_UNITS})\\b`, 'g'), '1 $1')
    .replace(/\bx\s*(\d)/g, '$1')
    .replace(/(\d)\s*x\b/g, '$1');
}

export const tokenize = (text) => normalize(text).match(TOKEN) ?? [];

const shape = (t) => {
  if (SEPARATORS.has(t)) return 'sep';
  if (t.includes('/')) return 'frac';
  if (/\d/.test(t[0])) return /[.,]/.test(t) ? 'dec' : 'int';
  return 'alpha';
};
const word = (t) => (/\d/.test(t[0]) ? '<n>' : t);
const kind = (t) => {
  if (t === '<s>' || t === '</e>') return t;
  if (UNITS.has(t)) return 'unit';
  if (t in NUM_WORDS) return 'numw';
  return shape(t);
};

function features(tokens, i) {
  const pad = ['<s>', '<s>', ...tokens, '</e>', '</e>'];
  const c = i + 2;
  const cur = pad[c];
  const f = ['bias', `w=${word(cur)}`, `k=${kind(cur)}`];
  for (const d of [-2, -1, 1, 2]) {
    const t = pad[c + d];
    f.push(`w${d}=${t === '<s>' || t === '</e>' ? t : word(t)}`, `k${d}=${kind(t)}`);
  }
  const prev = pad[c - 1];
  const next = pad[c + 1];
  f.push(
    `w-1|w=${word(prev)}|${word(cur)}`,
    `w|w1=${word(cur)}|${word(next)}`,
    `k-1|k=${kind(prev)}|${kind(cur)}`,
    `k|k1=${kind(cur)}|${kind(next)}`,
    `k-1|k|k1=${kind(prev)}|${kind(cur)}|${kind(next)}`,
  );
  if (/[a-z]/.test(cur[0]) && cur.length > 3) f.push(`suf3=${cur.slice(-3)}`, `pre3=${cur.slice(0, 3)}`);
  return f;
}

function tag(tokens) {
  return tokens.map((t, i) => {
    if (SEPARATORS.has(t)) return 'SEP';
    const score = [...MODEL.bias];
    for (const name of features(tokens, i)) {
      const w = MODEL.weights[name];
      if (w) for (let k = 0; k < score.length; k += 1) score[k] += w[k];
    }
    return MODEL.labels[score.indexOf(Math.max(...score))];
  });
}

// "dua puluh lima", "1,5", "satu setengah", "1/2" -> angka
export function quantityOf(words) {
  let total = 0;
  for (const w of words) {
    if (/^\d+\/\d+$/.test(w)) { const [a, b] = w.split('/').map(Number); total += b ? a / b : 0; continue; }
    if (/^\d/.test(w)) { total += Number(w.replace(',', '.')); continue; }
    if (w === 'belas') total += 10;
    else if (w === 'puluh') { const ones = total % 10; total += (ones || 1) * 10 - ones; }
    else if (w === 'ratus') { const ones = total % 10; total += (ones || 1) * 100 - ones; }
    else total += NUM_WORDS[w] ?? 0;
  }
  return Math.round(total * 100) / 100;
}

// Daftar barang yang terbaca: { term, qty, unit (baku atau null), explicit (jumlah memang ditulis), raw }
export function readEntries(text) {
  const tokens = tokenize(text);
  const tags = tag(tokens);
  const entries = [];
  let cur = null;
  let gap = false; // ada pemisah atau kata lain sejak token barang terakhir
  const flush = () => { if (cur) entries.push(cur); cur = null; };
  const fresh = () => ({ items: [], qty: [], unit: null, itemFirst: false, words: [] });

  tokens.forEach((tok, i) => {
    const label = tags[i];
    if (label === 'SEP') { flush(); gap = true; return; }
    if (label === 'O') { gap = true; return; }
    if (label === 'ITEM') {
      if (cur?.items.length && (gap || (cur.itemFirst && cur.qty.length))) flush();
      cur ??= fresh();
      if (!cur.qty.length) cur.itemFirst = true;
      cur.items.push(tok);
    } else if (label === 'QTY') {
      const continuing = cur && cur.qty.length && !gap && tags[i - 1] === 'QTY';
      if (cur?.qty.length && !continuing) flush();
      cur ??= fresh();
      cur.qty.push(tok);
    } else if (label === 'UNIT') {
      cur ??= fresh();
      if (!cur.unit) cur.unit = tok;
      else { flush(); cur = fresh(); cur.unit = tok; }
    }
    cur.words.push(tok);
    gap = false;
  });
  flush();

  return entries.filter((e) => e.items.length).map((e) => {
    const unit = canonUnit(e.unit);
    const lusin = unit === 'lusin';
    const qty = e.qty.length ? quantityOf(e.qty) : 1;
    return {
      term: e.items.join(' '),
      qty: lusin ? qty * 12 : qty,
      unit: lusin ? 'pcs' : unit,
      explicit: e.qty.length > 0 || e.unit !== null,
      raw: e.words.join(' '),
    };
  });
}
