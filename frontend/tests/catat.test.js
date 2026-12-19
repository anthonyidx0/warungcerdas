import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readEntries } from '../src/features/kasir/lib/catatCepat.js';

// Kalimat ditulis tangan (bukan dari pola pembangkit data latih): [teks, [[barang, jumlah, satuan baku]]]
const CASES = JSON.parse(readFileSync(new URL('./catat-uji.json', import.meta.url), 'utf8'));

const fmt = (list) => list.map((e) => [e.term ?? e[0], e.qty ?? e[1], e.unit ?? e[2]]);

test('pembaca Catat cepat: kalimat tulisan tangan terbaca benar', () => {
  const missed = CASES.filter(([text, gold]) => JSON.stringify(fmt(readEntries(text))) !== JSON.stringify(gold));
  for (const [text, gold] of missed) console.log('  MELESET:', text, '\n    harusnya', JSON.stringify(gold), '\n    terbaca ', JSON.stringify(fmt(readEntries(text))));
  const rate = 1 - missed.length / CASES.length;
  console.log(`  tepat ${CASES.length - missed.length} dari ${CASES.length} kalimat (${(rate * 100).toFixed(0)}%)`);
  assert.ok(rate >= 0.85, `hanya ${(rate * 100).toFixed(0)}% kalimat terbaca tepat`);
});
