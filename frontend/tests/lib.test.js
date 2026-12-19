import test from 'node:test';
import assert from 'node:assert/strict';
import { rupiah, qtyText } from '../src/features/kasir/lib/format.js';
import { addQty, setQty, cartTotal, findShortages } from '../src/features/kasir/lib/cart.js';
import { forecastRunOut } from '../src/features/dasbor/lib/insight.js';
import { parseQuickInput, isQuickInput } from '../src/features/kasir/lib/quickInput.js';

const p = (id, name, price, extra = {}) => ({ id, name, price, unit: 'pcs', stock: 10, isWeighed: false, ...extra });
const telur = p('t', 'Telur', 29000, { unit: 'kg', isWeighed: true, stock: 12 });
const kopi = p('k', 'Kopi sachet', 2000);
const mie = p('m', 'Mie instan', 3500);
const minyak = p('g', 'Minyak goreng', 19000, { unit: 'liter' });
const air = p('a', 'Air mineral 600ml', 4000);
const all = [telur, kopi, mie, minyak, air];

test('format rupiah dan jumlah', () => {
  assert.equal(rupiah(38500), 'Rp 38.500');
  assert.equal(qtyText(0.5, telur), '0,5 kg');
  assert.equal(qtyText(0.25, telur), '0,25 kg');
  assert.equal(qtyText(2, kopi), '2');
});

test('total Project Plan: 2x5000 + 1x12500 + 3x3000 = 31500', () => {
  let c = [];
  c = addQty(c, p('1', 'A', 5000), 2);
  c = addQty(c, p('2', 'B', 12500), 1);
  c = addQty(c, p('3', 'C', 3000), 3);
  assert.equal(cartTotal(c), 31500);
});

test('jumlah 0 menghapus baris; desimal tidak melenceng', () => {
  let c = addQty([], telur, 0.1);
  c = addQty(c, telur, 0.2);
  assert.equal(c[0].qty, 0.3);
  assert.deepEqual(setQty(c, 't', 0), []);
});

test('kekurangan stok dihitung per barang', () => {
  const c = addQty([], p('x', 'Terigu', 14000, { unit: 'kg' }), 5);
  const s = findShortages(c, [p('x', 'Terigu', 14000, { unit: 'kg', stock: 4 })]);
  assert.equal(s[0].short, 1);
});

test('ketik cepat: dua barang', () => {
  const r = parseQuickInput('telur 2 kg, kopi 3', all);
  assert.deepEqual(r.map((x) => [x.product?.id, x.qty]), [['t', 2], ['k', 3]]);
});

test('ketik cepat: koma desimal dan gram', () => {
  assert.equal(parseQuickInput('telur 0,5 kg', all)[0].qty, 0.5);
  assert.equal(parseQuickInput('telur 500 gram,kopi 1', all)[0].qty, 0.5);
});

test('ketik cepat: tidak dikenal, ambigu, satuan salah', () => {
  assert.equal(parseQuickInput('roti 1', all)[0].problem, 'unknown');
  assert.equal(parseQuickInput('mi 2', all)[0].problem, 'ambiguous');
  assert.equal(parseQuickInput('kopi 2 kg', all)[0].problem, 'invalid');
  assert.equal(parseQuickInput('kopi 1,5', all)[0].problem, 'invalid');
});

test('ketik cepat: salah ketik ringan dikenali, kata pendek tidak ditebak', () => {
  const r = parseQuickInput('telor 100kg', all)[0];
  assert.equal(r.product?.id, 't');
  assert.equal(r.qty, 100);
  assert.equal(r.guessed, true);
  assert.equal(parseQuickInput('tlr 2', all)[0].problem, 'unknown');
  assert.equal(parseQuickInput('telur 2 kg', all)[0].guessed, undefined);
});

test('nama berangka tetap dianggap pencarian biasa', () => {
  assert.equal(isQuickInput('air mineral 600ml'), false);
  assert.equal(isQuickInput('kopi'), false);
  assert.equal(isQuickInput('telur 2 kg'), true);
});

test('ketik cepat: cara menulis sehari-hari (kilo, angka dalam kata, jumlah di depan)', () => {
  const rows = (text) => parseQuickInput(text, all).map((x) => [x.product?.id ?? x.problem, x.qty]);
  assert.deepEqual(rows('telur 2 kilo, kopi 3'), [['t', 2], ['k', 3]]);
  assert.deepEqual(rows('dua kilo telur sama tiga kopi'), [['t', 2], ['k', 3]]);
  assert.deepEqual(rows('tolong catat telur setengah kilo'), [['t', 0.5]]);
  assert.deepEqual(rows('sekilo telur 2 bungkus mie'), [['t', 1], ['m', 2]]);
  assert.deepEqual(rows('migor 2 liter'), [['g', 2]]);
});

test('barang yang datanya belum dimuat tidak dianggap stok 0', () => {
  assert.deepEqual(findShortages(addQty([], kopi, 2), []), []);
});

test('jumlah dibatasi 2 desimal seperti kolom database', () => {
  assert.equal(addQty([], telur, 0.125)[0].qty, 0.13);
  assert.equal(parseQuickInput('telur 125 gram', all)[0].problem, 'invalid');
  assert.equal(parseQuickInput('telur 250 gram', all)[0].qty, 0.25);
});

test('perkiraan stok habis: stok dibagi rata-rata harian 14 hari', () => {
  const rows = [{ date: '2026-12-16', product: 'Gula', qty: 14 }, { date: '2026-11-01', product: 'Gula', qty: 99 }];
  const f = forecastRunOut(rows, [{ id: 1, name: 'Gula', stock: 4, unit: 'kg' }, { id: 2, name: 'Teh', stock: 4, unit: 'pcs' }], '2026-12-17');
  assert.equal(f.length, 1);
  assert.equal(f[0].days, 4);
});

test('ketik cepat: satuan salah ketik tetap terbaca, jumlah tak masuk akal ditolak', () => {
  const r = parseQuickInput('telor 2 kiloo', all);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].product?.id, r[0].qty], ['t', 2]);
  assert.equal(parseQuickInput('telor 250000 kiloo', all)[0].problem, 'invalid');
  assert.equal(parseQuickInput('kopi 9999', all)[0].problem, 'invalid');
  assert.equal(parseQuickInput('telur 250000 gram', all)[0].problem, 'invalid');
});

test('ketik cepat: huruf kembar berlebihan dan singkatan "jg" tidak jadi barang', () => {
  const r = parseQuickInput('telorrr 2 kg jg', all);
  assert.deepEqual(r.map((x) => [x.product?.id, x.qty]), [['t', 2]]);
  assert.equal(parseQuickInput('telorrr 50000 jg', all)[0].problem, 'invalid');
});
