import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dedupeDetections, fuse } from '../src/utils/scanFusion.ts';

const det = (sku, name, confidence = 0.8) => ({ sku, display_name: name, confidence, bbox_xyxy: [0, 0, 10, 10] });
const own = (cls, display, level, catalog = display) => ({
  class: cls, display_name: display, catalog_name: catalog, similarity: 0.8, level, candidates: [{ class: cls, display_name: display, catalog_name: catalog }],
});

test('fusi: dua pengenal sepakat -> yakin, jumlah dari detektor', () => {
  const d = [det('aqua_botol_600ml', 'Aqua Botol 600ml'), det('aqua_botol_600ml', 'Aqua Botol 600ml')];
  const o = { whole: own('aqua_air_mineral', 'Aqua', 'yakin'), boxes: d.map(() => own('aqua_air_mineral', 'Aqua', 'yakin')) };
  const { items } = fuse({ detections: d, own: o });
  assert.equal(items.length, 1);
  assert.equal(items[0].amount, 2);
  assert.equal(items[0].level, 'yakin');
});

test('fusi: detektor keliru (Pepsodent dikira mie goreng) dikoreksi model tim dan diberi peringatan', () => {
  const d = [det('indomie_mi_goreng_85g', 'Indomie Mi Goreng 85g', 0.7)];
  const o = {
    whole: own('pepsodent', 'Pepsodent', 'yakin', 'Pasta Gigi Pepsodent 75g'),
    boxes: [own('pepsodent', 'Pepsodent', 'yakin', 'Pasta Gigi Pepsodent 75g')],
  };
  const { items } = fuse({ detections: d, own: o });
  assert.equal(items[0].display_name, 'Pasta Gigi Pepsodent 75g');
  assert.equal(items[0].level, 'periksa');
  assert.match(items[0].note, /Indomie Mi Goreng 85g/);
});

test('fusi: model tim tidak mengenali kemasan yang dikira detektor -> tidak yakin bila keyakinan detektor rendah', () => {
  const d = [det('indomie_mi_goreng_85g', 'Indomie Mi Goreng 85g', 0.62)];
  const { items } = fuse({ detections: d, own: { whole: own('x', 'X', 'tidak_dikenal'), boxes: [own('x', 'X', 'tidak_dikenal')] } });
  assert.equal(items[0].level, 'tidak_yakin');
});

test('fusi: detektor kosong -> pakai foto utuh model tim, jumlah tidak dihitung', () => {
  const { items } = fuse({ detections: [], own: { whole: own('korek', 'Korek Api Gas', 'yakin'), boxes: [] } });
  assert.equal(items[0].display_name, 'Korek Api Gas');
  assert.equal(items[0].amount, 1);
  assert.match(items[0].note, /Jumlah tidak dihitung/);
});

test('fusi: detektor mati, model tim jalan; keduanya mati -> pemberitahuan', () => {
  assert.equal(fuse({ detections: null, own: { whole: own('korek', 'Korek', 'periksa'), boxes: [] } }).items[0].level, 'periksa');
  assert.match(fuse({ detections: null, own: null }).notice, /tidak bisa dihubungi/);
});

test('fusi: detektor ragu dan model tim yakin pada foto utuh -> barang model tim jadi hasil utama', () => {
  const d = [det('ultra_milk_uht_cokelat_200ml', 'Ultra Milk UHT Cokelat 200ml', 0.55)];
  const o = { whole: own('sarimi', 'Sarimi', 'yakin', 'Sarimi Isi 2 Ayam Kecap'), boxes: [own('beng_beng', 'Beng-Beng', 'periksa')] };
  const { items } = fuse({ detections: d, own: o });
  assert.equal(items.find((i) => i.display_name === 'Sarimi Isi 2 Ayam Kecap').level, 'yakin');
  assert.equal(items.find((i) => i.display_name.startsWith('Ultra Milk')).level, 'tidak_yakin');
});

test('dedupe: tiga kotak menimpa satu benda dihitung satu; benda terpisah tetap dua', () => {
  const box = (name, c, b) => ({ sku: name, display_name: name, confidence: c, bbox_xyxy: b });
  const one = dedupeDetections([box('a', 0.9, [0, 0, 100, 100]), box('b', 0.6, [5, 5, 95, 95]), box('c', 0.55, [10, 0, 100, 90])]);
  assert.deepEqual(one.map((d) => d.sku), ['a']);
  const two = dedupeDetections([box('a', 0.9, [0, 0, 100, 100]), box('a', 0.8, [200, 0, 300, 100])]);
  assert.equal(two.length, 2);
});

test('fusi: kotak dari foto utuh model tim ikut dibawa untuk memotong contoh latih', () => {
  const w = { ...own('korek', 'Korek', 'periksa'), box: [10, 20, 200, 180] };
  assert.deepEqual(fuse({ detections: null, own: { whole: w, boxes: [] } }).items[0].boxes, [[10, 20, 200, 180]]);
});

test('fusi: kotak detektor yang menimpa barang dikenal model tim jadi "tidak yakin"; jumlah foto utuh dipakai', () => {
  const d = [{ sku: 'mie_sedaap_goreng_90g', display_name: 'Mie Sedaap Goreng 90g', confidence: 0.6, bbox_xyxy: [100, 100, 200, 260] }];
  const whole = { ...own('indocafe', 'Indocafe Coffeemix', 'periksa'), count: { n: 3, boxes: [[90, 90, 210, 270], [300, 90, 420, 270], [500, 90, 620, 270]] } };
  const { items } = fuse({ detections: d, own: { whole, boxes: [own('mie_sedaap_goreng', 'Mie Sedaap', 'tidak_dikenal')] } });
  const indocafe = items.find((i) => i.display_name === 'Indocafe Coffeemix');
  assert.equal(indocafe.amount, 3);
  assert.equal(indocafe.counted, true);
  assert.equal(items.find((i) => i.display_name.startsWith('Mie Sedaap')).level, 'tidak_yakin');
});

test('fusi: tanpa hitungan model tim, jumlah ditandai belum dihitung', () => {
  const { items } = fuse({ detections: null, own: { whole: own('oreo', 'Oreo', 'periksa'), boxes: [] } });
  assert.equal(items[0].counted, false);
});
