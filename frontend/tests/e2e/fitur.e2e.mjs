// Uji alur semua layar di mode mock (data simulasi). Jalankan: BASE_URL=... node tests/e2e/fitur.e2e.mjs
import { chromium } from 'playwright';
const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
// Kamera palsu supaya uji kamera langsung bisa jalan tanpa perangkat.
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const results = [], errors = [];
async function check(no, name, fn, { hash = '/', query = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, permissions: ['camera'] }); await ctx.addInitScript(() => sessionStorage.setItem('wc_intro', '1'));
  const page = await ctx.newPage(); page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(`${no}: ${e.message}`));
  try { await page.goto(`${BASE}/${query}#${hash}`); await fn(page); results.push({ no, name, ok: true }); }
  catch (e) { results.push({ no, name, ok: false, why: e.message.split('\n')[0] + ' || ' + (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160) }); }
  await ctx.close();
}
const see = (p, t) => p.getByText(t).first().waitFor();
const btn = (p, n) => p.getByRole('button', { name: n });
const dlg = (p) => p.locator('dialog[open]');
const settle = (p) => dlg(p).evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished)));

await check('F01', 'Stok (gabungan barang + stok): cari kosong menampilkan pesan; alamat lama /produk diteruskan', async (p) => {
  await see(p, 'Air Mineral 600ml'); await p.getByLabel('Cari barang').fill('zzzz'); await see(p, /tidak ada/);
}, { hash: '/produk' });

await check('F02', 'Produk baru: saran AI terisi, lalu simpan, kembali ke Stok dengan toast', async (p) => {
  await p.getByLabel('Nama produk').fill('Beras ramos'); await p.getByLabel('Nama produk').blur();
  await btn(p, 'Terapkan').click(); await see(p, /Dari saran AI/);
  await p.getByLabel('Harga jual').fill('15000');
  await btn(p, 'Simpan produk').click(); await see(p, /Beras ramos tersimpan/);
}, { hash: '/produk/baru' });

await check('F03', 'Produk baru: validasi nama/kategori/satuan/harga kosong', async (p) => {
  await btn(p, 'Simpan produk').click(); await see(p, /wajib|Isi |Pilih /);
}, { hash: '/produk/baru' });

await check('F04', 'Produk baru: AI gagal, form tetap bisa diisi manual', async (p) => {
  await p.getByLabel('Nama produk').fill('Beras ramos'); await p.getByLabel('Nama produk').blur();
  await see(p, /Saran otomatis tidak bisa dimuat/);
}, { hash: '/produk/baru', query: '?mock=aifail' });

await check('F05', 'Stok: filter Stok menipis', async (p) => {
  await see(p, 'Air Mineral 600ml'); await btn(p, /^Stok menipis/).first().click(); await see(p, 'Gula Pasir');
  if (await p.getByText('Air Mineral 600ml').count()) throw new Error('filter tidak menyaring');
}, { hash: '/stok' });

await check('F06', 'Stok detail: pisahkan batch kedaluwarsa dari rak', async (p) => {
  await see(p, 'Indomie Goreng'); await p.getByText('Indomie Goreng').first().click(); await see(p, 'Stok tercatat');
  await p.getByText(/EXP \d+ Nov 2026/).first().click(); await settle(p); await btn(p, 'Pisahkan dari rak').click(); await settle(p); await btn(p, 'Ya, pisahkan').click(); await see(p, /dipisah/i);
}, { hash: '/stok' });

await check('F07', 'Stok masuk: simpan satu batch, layar selesai', async (p) => {
  await p.getByText('Indomie Goreng').first().click();
  await p.getByLabel('Jumlah').first().fill('12'); await btn(p, 'Simpan stok masuk').click(); await see(p, /bertambah/);
}, { hash: '/stok/masuk' });

await check('F08', 'Cek stok fisik: selisih terdeteksi lalu penyesuaian tersimpan', async (p) => {
  await p.getByLabel('Jumlah Beras Medium').fill('19'); await btn(p, 'Bandingkan').click(); await btn(p, /^Sesuaikan/).click();
  await btn(p, 'Simpan penyesuaian').click(); await see(p, /Stok sudah sesuai rak/);
}, { hash: '/stok/cek' });

await check('F09', 'Rekap: ganti periode ke Bulan ini', async (p) => {
  await see(p, 'Penjualan'); await btn(p, 'Bulan ini').click(); await see(p, /Des 2026/);
}, { hash: '/rekap' });

await check('F10', 'Rekap: gagal muat menampilkan Coba lagi', async (p) => { await see(p, 'Muat ulang'); }, { hash: '/rekap', query: '?mock=loadfail' });

await check('F11', 'Riwayat transaksi: buka detail', async (p) => {
  await see(p, 'Riwayat transaksi'); await p.locator('main li button, main li a').first().click(); await see(p, /Stok yang berubah/);
}, { hash: '/rekap/transaksi' });

await check('F12', 'Pengaturan: nilai tidak valid ditolak, nilai valid tersimpan', async (p) => {
  const f = p.locator('input').first(); await f.fill('0'); await btn(p, 'Simpan pengaturan').click(); await see(p, /minimal|Isi|antara|harus/);
  await f.fill('45'); await btn(p, 'Simpan pengaturan').click(); await see(p, /tersimpan|Tersimpan/);
}, { hash: '/pengaturan' });

await check('F13', 'Asisten: Catat cepat membaca teks lalu memasukkan ke keranjang Kasir', async (p) => {
  await p.getByLabel(/Ketik apa yang dibeli|Contoh/).first().fill('telur 2 kg, kapal 3').catch(async () => p.locator('textarea, input').first().fill('telur 2 kg, kapal 3'));
  await btn(p, 'Baca teks').click(); await see(p, 'Telur'); await btn(p, 'Masukkan keranjang').click(); await p.getByRole('button', { name: /^\d+ Bayar Rp/ }).waitFor();
}, { hash: '/ai' });

await check('F14', 'Asisten: Tanya stok menipis dijawab dari data', async (p) => {
  await btn(p, 'Tanya').click(); await p.getByLabel('Pertanyaan').fill('stok apa yang menipis'); await btn(p, 'Kirim').click(); await see(p, /Ada \d+ barang/);
}, { hash: '/ai' });

await check('F15', 'Dasbor: unggah CSV salah format ditolak dengan pesan', async (p) => {
  await btn(p, 'Unggah data').first().click();
  await p.setInputFiles('input[type=file]', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b\n1,2\n') });
  await see(p, /kolom|format|tidak sesuai/i);
}, { hash: '/dasbor' });

await check('F16', 'Scan: foto gagal menampilkan jalur isi manual', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await p.locator('input[type=file]:not([capture])').setInputFiles({ name: 'f.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) });
  await see(p, /Isi manual|Coba foto lagi/);
}, { hash: '/stok/masuk', query: '?mock=scanfail' });

const JPEG = { name: 'f.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) };

await check('F25', 'Scan: dua pilihan (kamera langsung, file), peringatan, level, koreksi terkirim', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await btn(p, 'Kamera langsung').waitFor(); await btn(p, 'Pilih dari file foto').waitFor();
  await p.locator('input[type=file]:not([capture])').setInputFiles(JPEG);
  await see(p, /AI bisa keliru/); await see(p, 'Periksa lagi'); await see(p, /Hanya satu model yang yakin/);
  await btn(p, 'Ganti produk').first().click();
  await dlg(p).last().getByRole('button', { name: /Air Mineral 600ml/ }).first().click();
  await see(p, /Tercatat/);
  const log = await p.evaluate(() => globalThis.__scanFeedback);
  if (!log?.some((e) => e.action === 'ganti' && e.label === 'Air Mineral 600ml')) throw new Error('ganti produk tidak direkam');
}, { hash: '/stok/masuk' });

await check('F28', 'Scan: ubah jumlah, hapus barang, tebakan lemah dipisah', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await p.locator('input[type=file]:not([capture])').setInputFiles(JPEG);
  await see(p, /Kemungkinan salah deteksi \(1\)/);
  if (await p.getByText('Teh Pucuk Harum 350ml').first().isVisible()) throw new Error('tebakan lemah tampil di daftar utama');
  await btn(p, 'Pakai Air Mineral 600ml').waitFor();
  await btn(p, 'Tambah jumlah Air Mineral 600ml').click(); await btn(p, 'Tambah jumlah Air Mineral 600ml').click();
  await p.getByLabel('Jumlah Air Mineral 600ml').getByText('5').waitFor();
  await btn(p, 'Hapus Indomie Goreng').click();
  await dlg(p).getByText('Indomie Goreng').first().waitFor({ state: 'detached' });
  const log = await p.evaluate(() => globalThis.__scanFeedback);
  if (!log?.some((e) => e.action === 'hapus' && e.predicted === 'Indomie Goreng')) throw new Error('hapus tidak direkam');
  await p.getByText(/Kemungkinan salah deteksi/).click(); await btn(p, 'Hapus Teh Pucuk Harum 350ml').click();
  await p.getByText(/Kemungkinan salah deteksi/).waitFor({ state: 'detached' });
}, { hash: '/stok/masuk' });

await check('F29', 'Stok masuk (HP): tombol Foto di samping pencarian, daftar memuat semua barang per kategori', async (p) => {
  await p.getByRole('button', { name: /Hitung dari foto/ }).first().waitFor();
  await see(p, 'Sering masuk');
  await see(p, 'Air Mineral 600ml'); await see(p, 'Gula Pasir'); await see(p, 'Telur Ayam');
  const rows = await p.getByText(/^Sisa /).count();
  if (rows < 30) throw new Error(`hanya ${rows} barang tampil`);
}, { hash: '/stok/masuk' });

await check('F30', 'Scan: barang yang belum ada di katalog bisa langsung ditambahkan', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await p.locator('input[type=file]:not([capture])').setInputFiles(JPEG);
  await btn(p, 'Tambah ke katalog').first().click();
  await p.getByLabel('Nama produk').waitFor();
  if (!(await p.getByLabel('Nama produk').inputValue()).includes('Sari Roti Tawar')) throw new Error('nama belum terisi');
  await btn(p, 'Lanjut isi data produk').click();
  await see(p, 'Harga jual');
  if (!(await p.getByLabel('Nama produk').inputValue()).includes('Sari Roti Tawar')) throw new Error('nama tidak terbawa ke formulir');
}, { hash: '/stok/masuk' });

await check('F31', 'Scan: "Ini benar, pakai" direkam lalu mengisi form Stok masuk', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await p.locator('input[type=file]:not([capture])').setInputFiles(JPEG);
  await btn(p, 'Pakai Air Mineral 600ml').click();
  await see(p, 'Harga beli per botol');
  const log = await p.evaluate(() => globalThis.__scanFeedback);
  if (!log?.some((e) => e.action === 'benar' && e.label === 'Air Mineral 600ml')) throw new Error('"ini benar" tidak direkam');
}, { hash: '/stok/masuk' });

await check('F32', 'Scan: jumlah dari AI diminta dikonfirmasi; jumlah yang belum dihitung wajib diisi dulu', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await p.locator('input[type=file]:not([capture])').setInputFiles(JPEG);
  await see(p, /AI menghitung 3/);
  await btn(p, 'Pakai Air Mineral 600ml').waitFor();
  if (!(await btn(p, 'Pakai Oreo Original').isDisabled())) throw new Error('jumlah belum dihitung seharusnya mengunci tombol pakai');
  await see(p, /Jumlah belum bisa dihitung AI/);
  await btn(p, 'Tambah jumlah Oreo Original').click();
  if (await btn(p, 'Pakai Oreo Original').isDisabled()) throw new Error('setelah jumlah diisi tombol harus aktif');
  await see(p, /Jumlah dari kamu 2/);
}, { hash: '/stok/masuk' });

await check('F26', 'Scan: kamera langsung mengambil foto lalu menampilkan hasil', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await btn(p, 'Kamera langsung').click();
  await btn(p, 'Ambil foto').click();
  await see(p, /AI bisa keliru/);
}, { hash: '/stok/masuk' });

await check('F27', 'Scan: foto tak dikenali memberi jalan memberi tahu produknya', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await p.locator('input[type=file]:not([capture])').setInputFiles(JPEG);
  await see(p, /belum dikenali kedua pengenal/); await btn(p, 'Beri tahu ini produk apa').waitFor();
}, { hash: '/stok/masuk', query: '?mock=scanempty' });

await check('F33', 'Semua jendela punya tombol X: lembar berat Kasir dan daftar produk di layar foto', async (p) => {
  await p.getByRole('button', { name: /Telur Ayam/ }).first().click();
  await dlg(p).getByRole('button', { name: 'Tutup jendela' }).click();
  await p.locator('dialog[open]').waitFor({ state: 'detached' });
  await p.evaluate(() => { location.hash = '#/stok/masuk'; });
  await btn(p, /Hitung dari foto/).first().click();
  await p.locator('input[type=file]:not([capture])').setInputFiles(JPEG);
  await btn(p, 'Ganti produk').first().click();
  const picker = p.locator('dialog[open][aria-label="Produk yang benar"]');
  await picker.waitFor();
  await picker.getByRole('button', { name: 'Tutup jendela' }).click();
  await picker.waitFor({ state: 'detached' });
  await p.locator('dialog[open][aria-label="Hitung dari foto"]').getByRole('button', { name: 'Tutup jendela' }).click();
  await p.locator('dialog[open]').waitFor({ state: 'detached' });
});

await check('F34', 'Scan: foto tak dikenali -> Tambah produk baru dari daftar, foto direkam sebagai contoh produk itu', async (p) => {
  await btn(p, /Hitung dari foto/).first().click();
  await p.locator('input[type=file]:not([capture])').setInputFiles(JPEG);
  await btn(p, 'Beri tahu ini produk apa').click();
  await btn(p, 'Tidak ada di daftar? Tambah produk baru').click();
  await p.getByLabel('Nama produk').fill('Roti Gembong');
  await btn(p, 'Lanjut isi data produk').click();
  await see(p, 'Harga jual');
  if (!(await p.getByLabel('Nama produk').inputValue()).includes('Roti Gembong')) throw new Error('nama tidak terbawa');
  const log = await p.evaluate(() => globalThis.__scanFeedback);
  if (!log?.some((e) => e.action === 'benar' && e.label === 'Roti Gembong' && e.single === true)) throw new Error('contoh produk baru tidak direkam: ' + JSON.stringify(log));
}, { hash: '/stok/masuk', query: '?mock=scanempty' });

await check('F35', 'Asisten: Catat cepat membaca bahasa sehari-hari (dua kilo telur sama tiga kapal api)', async (p) => {
  await p.locator('textarea').first().fill('dua kilo telur sama tiga kapal api');
  await btn(p, 'Baca teks').click();
  await see(p, /2 kg/); await see(p, /3 sachet/);
}, { hash: '/ai' });

await check('F17', 'Navigasi: tombol kembali browser mengikuti rute', async (p) => {
  await p.evaluate(() => { location.hash = '#/stok'; }); await see(p, 'Stok masuk');
  await p.evaluate(() => { location.hash = '#/rekap'; }); await see(p, 'Penjualan'); await p.goBack(); await see(p, 'Stok masuk');
});

await check('F18', 'Keluar: logout kembali ke Masuk', async (p) => {
  await p.evaluate(() => { location.hash = '#/lainnya'; }); await btn(p, 'Keluar').last().click();
  await see(p, /Masuk/);
});

await check('F19', 'Kasir: bayar QRIS, struk lengkap dengan metode bayar', async (p) => {
  await p.getByRole('button', { name: /Kapal Api/ }).first().click();
  await btn(p, /Bayar/).click();
  await dlg(p).getByRole('radio', { name: 'QRIS' }).click();
  await dlg(p).getByRole('button', { name: 'Simpan transaksi' }).click();
  await dlg(p).getByText('Transaksi selesai').waitFor();
  for (const t of ['Lunas lewat QRIS', 'Toko Dede', 'Dibayar dengan']) await dlg(p).getByText(t).first().waitFor();
  await dlg(p).getByRole('button', { name: 'Salin struk' }).waitFor();
});

await check('F20', 'Stok: dari Rekap ada tombol Kembali ke Rekap', async (p) => {
  await p.getByRole('button', { name: /Kembali ke Rekap/ }).click(); await see(p, /Berapa yang terjual/);
  if (!/#\/rekap/.test(p.url())) throw new Error(`kembali ke ${p.url()}`);
}, { hash: '/stok?filter=menipis&from=rekap' });

await check('F21', 'Dasbor: kembali ke halaman asal (Rekap), filter bisa diatur ulang', async (p) => {
  await see(p, /Berapa yang terjual/);
  await p.evaluate(() => { location.hash = '#/dasbor'; });
  await p.getByRole('button', { name: /Ubah filter: 7 hari/ }).waitFor();
  await p.getByRole('button', { name: /Ubah filter: 7 hari/ }).click();
  await dlg(p).getByRole('button', { name: 'Terapkan' }).click();
  await p.getByRole('button', { name: 'Kembali' }).click();
  await p.waitForFunction(() => location.hash.startsWith('#/rekap'));
}, { hash: '/rekap' });

await check('F22', 'Cek stok fisik: semua barang tampil, dikelompokkan per kategori', async (p) => {
  await p.locator('input[aria-label^="Jumlah "]').first().waitFor();
  const n = await p.locator('input[aria-label^="Jumlah "]').count();
  if (n < 30) throw new Error(`hanya ${n} barang`);
}, { hash: '/stok/cek' });

await check('F23', 'Asisten: "telor 100kg" dikenali sebagai Telur', async (p) => {
  await p.getByLabel('Ketik apa yang dibeli').fill('telor 100kg'); await btn(p, 'Baca teks').click();
  await see(p, /dikira dari/); await see(p, 'Masukkan keranjang');
}, { hash: '/ai' });

await check('F24', 'Pengaturan: ukuran teks berubah, tidak ada tombol Keluar', async (p) => {
  await see(p, 'Ukuran teks'); await p.getByRole('radio', { name: 'Besar', exact: true }).click();
  const size = await p.evaluate(() => document.documentElement.style.fontSize);
  if (size !== '112%') throw new Error(`ukuran ${size}`);
  if (await p.getByRole('button', { name: 'Keluar' }).count()) throw new Error('masih ada tombol Keluar');
}, { hash: '/pengaturan' });

for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'} ${r.no} ${r.name}${r.ok ? '' : '  -> ' + r.why}`);
console.log(`pageerror: ${errors.length}`, errors.join('\n'));
console.log(`${results.filter((r) => r.ok).length}/${results.length} lulus`);
await browser.close();
process.exit(results.every((r) => r.ok) && !errors.length ? 0 : 1);
