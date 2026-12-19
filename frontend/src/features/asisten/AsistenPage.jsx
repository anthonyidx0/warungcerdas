import { useState } from 'react';
import { navigate } from '../../app/router.jsx';
import { setFlash } from '../../app/flash.js';
import Button from '../../components/ui/Button.jsx';
import { ListGroup, ListSkeleton, Row, Segmented, StatusChip } from '../../components/ui/Bits.jsx';
import { Notice, inputClass } from '../../components/ui/Form.jsx';
import { TabHeader, TabPage } from '../../components/ui/Page.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { useToast } from '../../components/ui/ToastHost.jsx';
import { addDays, dateShort, timeText, todayIso } from '../../lib/dates.js';
import { num, rupiah } from '../../lib/format.js';
import { errorText } from '../../lib/messages.js';
import { useLoad } from '../../lib/useLoad.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { USE_MOCK } from '../../services/config.js';
import { api } from '../../services/index.js';
import { appendToCart } from '../kasir/lib/cartStorage.js';
import { parseQuickInput, resolveRow } from '../kasir/lib/quickInput.js';
import { loadStockRows } from '../stok/StokPage.jsx';
import { detectIntent, SUGGESTIONS } from './lib/tanya.js';

function Panel({ title, text, children }) {
  return (
    <section className="space-y-3 rounded-lg border border-hairline bg-surface p-5">
      <div>
        <h2 className="text-[1.0625rem] font-bold">{title}</h2>
        <p className="text-[0.8125rem] text-ink-3">{text}</p>
      </div>
      {children}
    </section>
  );
}

export default function AsistenPage() {
  const isWide = useMediaQuery('(min-width: 1024px)');
  const [tab, setTab] = useState('catat');

  return (
    <TabPage>
      <TabHeader title="Asisten" subtitle="Catat cepat dibaca model AI buatan tim. Tanya memakai aturan kata kunci, bukan AI." />
      {isWide ? (
        // Desktop: dua fitur berdampingan, tidak perlu berpindah tab.
        <div className="grid grid-cols-2 items-start gap-6">
          <Panel title="Catat cepat" text="Ketik belanjaan pembeli dengan bahasa sehari-hari, lalu masukkan ke keranjang.">
            <CatatCepat />
          </Panel>
          <Panel title="Tanya" text="Pilih pertanyaan tentang stok dan penjualan.">
            <Tanya />
          </Panel>
        </div>
      ) : (
        <>
          <Segmented items={[{ id: 'catat', label: 'Catat cepat' }, { id: 'tanya', label: 'Tanya' }]} active={tab} onSelect={setTab} label="Fitur asisten" />
          {tab === 'catat' ? <CatatCepat /> : <Tanya />}
        </>
      )}
    </TabPage>
  );
}

const lineText = (row) =>
  `${num(row.qty)} ${row.product.unit} × ${rupiah(row.product.price)}${row.guessed ? ` · dikira dari “${row.term}”` : ''}`;

const PROBLEM_CHIP = { unknown: 'Belum di katalog', ambiguous: 'Pilih barang', invalid: 'Jumlah tidak cocok' };

function CatatCepat() {
  const toast = useToast();
  const { status, data: products, reload } = useLoad(() => api.products.list(), []);
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [rows, setRows] = useState(null); // null = belum dibaca
  const [resolving, setResolving] = useState(null);

  function read() {
    if (!text.trim()) { setError('Tulis minimal satu barang, misalnya “telur 2 kg”.'); return; }
    setError(null);
    setRows(parseQuickInput(text, products).map((r, i) => ({ ...r, id: i })));
  }

  if (rows) {
    const ok = rows.filter((r) => r.product);
    const open = rows.filter((r) => !r.product);
    const total = ok.reduce((s, r) => s + Math.round(r.qty * r.product.price), 0);
    const replace = (id, next) => setRows((list) => list.map((r) => (r.id === id ? { ...next, id } : r)));
    const remove = (id) => { setRows((list) => list.filter((r) => r.id !== id)); setResolving(null); };
    const toCart = () => {
      if (!appendToCart(ok.map((r) => ({ product: r.product, qty: r.qty })))) {
        toast.show({ icon: undefined, title: 'Keranjang belum tersimpan', text: 'Penyimpanan perangkat penuh atau diblokir.' });
        return;
      }
      setFlash({ title: `${ok.length} barang masuk keranjang`, text: `Total sementara ${rupiah(total)}.` });
      navigate('/');
    };

    if (!rows.length) {
      return (
        <section className="space-y-3">
          <p className="rounded-lg bg-warn-bg p-3 text-[0.8125rem] text-warn">Tidak ada barang yang terbaca. Tulis nama barang dan jumlahnya.</p>
          <Button onClick={() => setRows(null)}>Ubah teks</Button>
          <Button variant="outline" onClick={() => navigate('/')}>Catat manual di Kasir</Button>
        </section>
      );
    }
    return (
      <section className="space-y-3">
        <h2 className="text-[0.9375rem] font-semibold">{rows.length} barang terbaca</h2>
        <ListGroup label="Barang terbaca">
          {rows.map((r) => (r.product
            ? <Row key={r.id} title={r.product.name} sub={lineText(r)} right={rupiah(r.qty * r.product.price)} />
            : <Row key={r.id} title={r.term} sub={`Dari “${r.raw}”`} chip={<StatusChip tone="warn">{PROBLEM_CHIP[r.problem]}</StatusChip>} onClick={() => setResolving(r.id)} />))}
        </ListGroup>
        <div className="flex items-baseline justify-between">
          <span className="text-[0.8125rem] text-ink-2">{open.length ? 'Total sementara' : 'Total'}</span>
          <span className="text-2xl font-semibold">{rupiah(total)}</span>
        </div>
        {open.length > 0 && (
          <p className="rounded-lg bg-warn-bg p-3 text-[0.8125rem] text-warn">
            {open.length} barang belum bisa dibaca. Ketuk barang yang bertanda untuk memilih yang benar, mengubah, atau menghapusnya.
          </p>
        )}
        {open.length ? <Button variant="outline" onClick={() => setResolving(open[0].id)}>Selesaikan {open.length} barang yang belum jelas</Button>
          : <Button disabled={!ok.length} onClick={toCart}>Masukkan keranjang</Button>}
        <Button variant="outline" onClick={() => setRows(null)}>Ubah teks</Button>
        {resolving !== null && rows.find((r) => r.id === resolving) && (
          <Resolve row={rows.find((r) => r.id === resolving)} onClose={() => setResolving(null)} onRemove={() => remove(resolving)}
            onPick={(p) => {
              const next = resolveRow(rows.find((r) => r.id === resolving), p);
              replace(resolving, { ...next, raw: rows.find((r) => r.id === resolving).raw });
              setResolving(null);
            }} />
        )}
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <label className="block text-[0.8125rem] font-medium" htmlFor="catat-teks">Ketik apa yang dibeli</label>
      <textarea id="catat-teks" value={text} rows={3} placeholder="Contoh: telur 2 kg, kopi 3" aria-invalid={Boolean(error)}
        onChange={(e) => { setText(e.target.value); setError(null); }}
        className={`${inputClass(error)} min-h-28 py-3 placeholder:text-ink-3`} />
      {error && <p className="-mt-2 text-xs text-danger">{error}</p>}
      {status === 'error' && <Notice tone="danger">Daftar barang belum bisa dimuat. <button type="button" onClick={reload} className="font-semibold underline">Muat ulang</button></Notice>}
      <Button disabled={status !== 'ready' && status !== 'refreshing' && status !== 'stale'} onClick={read}>{status === 'loading' ? 'Memuat barang…' : 'Baca teks'}</Button>
      <p className="rounded-lg bg-sunken p-3 text-xs text-ink-2">Model AI buatan tim (dilatih dari data simulasi) membaca nama barang, jumlah, dan satuan, misalnya “telur 2 kilo”, “dua kopi”, atau “gula setengah kilo”. Salah ketik ringan ikut dikenali. Kamu selalu memeriksa dulu sebelum disimpan.</p>
    </section>
  );
}

function Resolve({ row, onClose, onRemove, onPick }) {
  const remove = <Button variant="outline" onClick={onRemove}>{row.problem === 'ambiguous' ? 'Bukan keduanya, hapus' : 'Hapus dari daftar'}</Button>;
  if (row.problem === 'ambiguous') {
    return (
      <Sheet label="Pilih barang" onClose={onClose}>
        <h2 className="mb-2 text-[1.0625rem] font-semibold">“{row.term}” maksudnya apa?</h2>
        <ListGroup label="Pilihan barang">
          {row.candidates.map((p) => <Row key={p.id} title={p.name} sub={`${rupiah(p.price)} /${p.unit}`} onClick={() => onPick(p)} />)}
        </ListGroup>
        <div className="mt-3">{remove}</div>
      </Sheet>
    );
  }
  const unknown = row.problem === 'unknown';
  return (
    <Sheet label="Periksa barang" onClose={onClose}>
      <h2 className="text-[1.0625rem] font-semibold">{unknown ? `“${row.term}” belum ada di katalog` : `Jumlah atau satuan “${row.term}” tidak cocok`}</h2>
      <p className="mt-1 mb-3 text-[0.8125rem] text-ink-2">{unknown ? 'Tambahkan ke katalog, atau hapus dari daftar ini.' : 'Periksa angkanya (jumlah sangat besar ditolak), ubah teks lalu baca lagi, atau hapus barang ini.'}</p>
      <div className="space-y-2">
        {unknown && <Button onClick={() => navigate(`/produk/baru?nama=${encodeURIComponent(row.term)}`)}>Tambah ke katalog</Button>}
        {remove}
      </div>
    </Sheet>
  );
}

async function answer(intent) {
  const today = todayIso();
  const at = new Date().toISOString();
  if (intent === 'low_stock') {
    const rows = await loadStockRows();
    return { intent, at, low: rows.filter((r) => r.flags.low).sort((a, b) => a.product.stock - b.product.stock) };
  }
  if (intent === 'sales_today') {
    const [summary, txs] = await Promise.all([api.recap.summary({ dateFrom: today, dateTo: today }), api.transactions.list({ dateFrom: today, dateTo: today })]);
    return { intent, at, summary, last: [...txs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] };
  }
  const summary = await api.recap.summary({ dateFrom: addDays(today, -6), dateTo: today });
  return { intent, at, top: summary.top[0] ?? null };
}

function Tanya() {
  const [question, setQuestion] = useState('');
  const [error, setError] = useState(null);
  const [turn, setTurn] = useState(null); // { q, status: 'loading'|'done'|'unknown'|'error', result }
  const [runId, setRunId] = useState(0);

  async function ask(text) {
    const q = text.trim();
    if (!q) { setError('Tulis pertanyaannya dulu.'); return; }
    setError(null);
    setQuestion('');
    const intent = detectIntent(q);
    const id = runId + 1;
    setRunId(id);
    if (!intent) { setTurn({ q, status: 'unknown' }); return; }
    setTurn({ q, status: 'loading', intent });
    try {
      const result = await answer(intent);
      setTurn((t) => (t && t.q === q ? { q, status: 'done', result } : t));
    } catch (err) {
      setTurn((t) => (t && t.q === q ? { q, status: 'error', intent, message: errorText(err) } : t));
    }
  }

  const suggestions = (
    <ListGroup label="Coba tanyakan">
      {SUGGESTIONS.map((s) => <Row key={s} title={s} onClick={() => ask(s)} />)}
    </ListGroup>
  );
  const box = (
    <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="space-y-1">
      <div className={`flex items-center gap-2 rounded-lg border bg-surface pl-3 ${error ? 'border-danger-line' : 'border-line focus-within:border-brand'}`}>
        <input value={question} onChange={(e) => { setQuestion(e.target.value); setError(null); }} aria-label="Pertanyaan" aria-invalid={Boolean(error)}
          placeholder="Tanya stok atau penjualan" className="min-h-12 w-full bg-transparent text-[0.9375rem] outline-none placeholder:text-ink-3" />
        <button type="submit" className="m-1 min-h-10 rounded-md bg-ink px-4 text-[0.8125rem] font-semibold text-canvas">Kirim</button>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </form>
  );

  if (!turn) {
    return (
      <section className="space-y-3">
        {box}
        <h2 className="pt-1 text-[0.8125rem] font-semibold">Coba tanyakan</h2>
        {suggestions}
        <p className="rounded-lg bg-sunken p-3 text-xs text-ink-2">Jawaban hanya dari catatan stok dan penjualan toko.</p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-sunken px-3 py-2 text-[0.8125rem]">{turn.q}</p>
      {turn.status === 'loading' && (
        <>
          <p className="text-[0.9375rem] font-semibold">Mencari di catatan toko…</p>
          <ListSkeleton rows={2} label="Mencari jawaban" />
          <Button variant="outline" onClick={() => setTurn(null)}>Batal</Button>
        </>
      )}
      {turn.status === 'unknown' && (
        <>
          <h2 className="text-[1.375rem]/[1.75rem] font-semibold">Itu belum bisa kujawab.</h2>
          <p className="text-[0.8125rem] text-ink-2">Aku hanya bisa menjawab dari catatan stok dan penjualan.</p>
          <h3 className="text-[0.8125rem] font-semibold">Coba tanyakan</h3>
          {suggestions}
        </>
      )}
      {turn.status === 'error' && (
        <>
          <Notice tone="danger">Catatan toko belum bisa dimuat. {turn.message} Angka yang sama ada di Stok dan Rekap.</Notice>
          <Button onClick={() => ask(turn.q)}>Coba lagi</Button>
          <Button variant="outline" onClick={() => navigate('/stok')}>Buka Stok</Button>
        </>
      )}
      {turn.status === 'done' && <Answer result={turn.result} />}
      {turn.status !== 'loading' && box}
    </section>
  );
}

function Answer({ result }) {
  const source = `Dari data toko, ${dateShort(todayIso())} ${timeText(result.at)}.${USE_MOCK ? ' Data simulasi.' : ''}`;
  if (result.intent === 'low_stock') {
    const list = result.low;
    return (
      <>
        <h2 className="text-[1.375rem]/[1.75rem] font-semibold">{list.length ? `Ada ${list.length} barang yang menipis.` : 'Tidak ada barang yang menipis.'}</h2>
        {list.length > 0 && (
          <ListGroup label="Barang menipis">
            {list.slice(0, 5).map((r) => <Row key={r.product.id} title={r.product.name} sub={`Di bawah batas ${num(r.product.lowStockThreshold)} ${r.product.unit}`} right={`${num(r.product.stock)} ${r.product.unit}`} onClick={() => navigate(`/stok/${r.product.id}`)} />)}
          </ListGroup>
        )}
        {list.length > 5 && <p className="text-xs text-ink-3">dan {list.length - 5} lagi.</p>}
        <p className="text-xs text-ink-3">{source}</p>
        {list.length > 0 && <Button variant="outline" onClick={() => navigate('/stok?filter=menipis')}>Buka stok menipis</Button>}
      </>
    );
  }
  if (result.intent === 'sales_today') {
    const { summary, last } = result;
    return (
      <>
        <h2 className="text-[1.375rem]/[1.75rem] font-semibold">{summary.transactions ? `${rupiah(summary.revenue)} dari ${summary.transactions} transaksi.` : 'Belum ada penjualan hari ini.'}</h2>
        {last && <p className="text-[0.8125rem] text-ink-2">Transaksi terakhir pukul {timeText(last.createdAt)} senilai {rupiah(last.total)}.</p>}
        <p className="text-xs text-ink-3">{source}</p>
        <Button variant="outline" onClick={() => navigate('/rekap?periode=today')}>Buka rekap hari ini</Button>
      </>
    );
  }
  return (
    <>
      <h2 className="text-[1.375rem]/[1.75rem] font-semibold">{result.top ? `${result.top.name}, ${num(result.top.qty)} ${result.top.unit} dalam 7 hari.` : 'Belum ada penjualan dalam 7 hari.'}</h2>
      <p className="text-xs text-ink-3">{source}</p>
      <Button variant="outline" onClick={() => navigate('/rekap?periode=7d')}>Buka rekap 7 hari</Button>
    </>
  );
}
