import { useEffect, useRef, useState } from 'react';
import { navigate } from '../../app/router.jsx';
import Button from '../../components/ui/Button.jsx';
import { ListGroup, ListSkeleton, Message, PickerSheet, Row, StatusChip } from '../../components/ui/Bits.jsx';
import { Notice, PickerField } from '../../components/ui/Form.jsx';
import { AlertIcon, CheckIcon, OfflineIcon } from '../../components/ui/icons.jsx';
import { SubHeader, SubPage } from '../../components/ui/Page.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { useToast } from '../../components/ui/ToastHost.jsx';
import { dateShort, dayMonth, dayOf, rangeText, timeText, todayIso } from '../../lib/dates.js';
import { num, rupiah } from '../../lib/format.js';
import { useLoad } from '../../lib/useLoad.js';
import { USE_MOCK } from '../../services/config.js';
import { api } from '../../services/index.js';
import { getLastCheck, getSettings } from '../../services/settings.js';
import { STATUS_LABEL, STATUS_TONE } from '../stok/lib/status.js';
import { readSalesCsv } from './lib/csv.js';
import { byCategory, FORECAST_DAYS, filterSales, forecastRunOut, PERIODS, periodRange, totalOf } from './lib/insight.js';

const MAX_FILE = 5 * 1024 * 1024;
const UPLOAD_KEY = 'wc_dasbor_upload';
const DEFAULT_FILTER = { period: '7d', category: null };

const loadUpload = () => { try { return JSON.parse(localStorage.getItem(UPLOAD_KEY)); } catch { return null; } };
function persistUpload(upload) {
  try {
    if (!upload) localStorage.removeItem(UPLOAD_KEY);
    else { const text = JSON.stringify(upload); if (text.length < 1.5e6) localStorage.setItem(UPLOAD_KEY, text); else localStorage.removeItem(UPLOAD_KEY); }
  } catch { /* penyimpanan penuh atau diblokir: data tetap dipakai selama halaman terbuka */ }
}

async function loadDasbor() {
  const { expDays } = getSettings();
  const [lines, products, batches] = await Promise.all([api.recap.exportData('transactions'), api.products.list(), api.batches.list({ expDays })]);
  const category = new Map(products.map((p) => [String(p.id), p.category]));
  const rows = lines.map((l) => ({ date: dayOf(l.createdAt), product: l.productName, qty: l.qty, total: l.subtotal, category: category.get(String(l.productId)) ?? '', invoice: l.invoice }));
  return { rows, products, batches, at: new Date().toISOString() };
}

export default function DasborPage() {
  const toast = useToast();
  const { status, data, reload } = useLoad(loadDasbor, []);
  const [filter, setFilter] = useState(DEFAULT_FILTER);
  const [sheet, setSheet] = useState(null); // 'filter' | 'upload'
  const [upload, setUpload] = useState(loadUpload);
  const today = todayIso();

  useEffect(() => {
    if (status === 'stale') toast.show({ icon: OfflineIcon, title: 'Dasbor tidak merespons', text: 'Coba beberapa detik lagi.', actionLabel: 'Muat ulang', onAction: reload });
  }, [status, toast, reload]);

  const header = (
    <SubHeader title="Dasbor insight" back="/rekap" right={
      <button type="button" onClick={() => setSheet('upload')} className="min-h-11 px-2 text-[0.8125rem] font-semibold text-brand-dark">Unggah data</button>
    } />
  );

  if (status === 'loading') return <SubPage>{header}<ListSkeleton rows={5} label="Memuat dasbor" /></SubPage>;
  if (!data) {
    return (
      <SubPage>
        <SubHeader title="Dasbor insight" back="/rekap" />
        <Message title="Dasbor belum bisa dimuat" text="Pencatatan di Kasir tetap bisa dipakai." actionLabel="Kembali ke Kasir" onAction={() => navigate('/')} secondLabel="Muat ulang" onSecond={reload} />
      </SubPage>
    );
  }

  const nameCategory = new Map(data.products.map((p) => [p.name.toLowerCase(), p.category]));
  const rows = upload ? upload.rows.map((r) => ({ ...r, category: r.category || nameCategory.get(r.product.toLowerCase()) || '' })) : data.rows;
  const { from, to } = periodRange(filter.period, today);
  const inPeriod = filterSales(rows, { from, to });
  const categories = byCategory(inPeriod);
  const selected = filter.category ? categories.filter((c) => c.category === filter.category) : categories;
  const total = totalOf(filter.category ? filterSales(rows, { from, to, category: filter.category }) : inPeriod);
  const biggest = categories[0]?.total || 1;
  const categoriesTotal = totalOf(inPeriod);
  const allCategories = byCategory(rows).map((c) => c.category);
  const risky = data.batches.filter((b) => b.expStatus === 'expired' || b.expStatus === 'near_exp').sort((a, b) => (a.expStatus === 'expired' ? 0 : 1) - (b.expStatus === 'expired' ? 0 : 1));
  const runOut = forecastRunOut(data.rows, data.products, today);
  const check = getLastCheck();
  const source = upload ? `Dari file ${upload.name}, diunggah ${dayMonth(dayOf(upload.at))} ${timeText(upload.at)}`
    : `${USE_MOCK ? 'Data simulasi' : 'Dari catatan toko'}, diperbarui ${dateShort(dayOf(data.at))}, ${timeText(data.at)}`;
  const periodLabel = PERIODS.find((p) => p.id === filter.period).label;
  const changed = filter.period !== DEFAULT_FILTER.period || filter.category !== DEFAULT_FILTER.category;

  return (
    <SubPage wide>
      {header}
      <div className="flex flex-wrap items-center gap-2">
        {[periodLabel, rangeText(from, to), filter.category ?? 'Semua kategori'].map((text, i) => (
          <button key={i} type="button" onClick={() => setSheet('filter')} aria-label={`Ubah filter: ${text}`}
            className={`min-h-10 shrink-0 rounded-lg px-3.5 text-[0.8125rem] font-semibold ${i === 0 ? 'bg-ink text-canvas' : 'border border-hairline bg-surface hover:border-line'}`}>{text}</button>
        ))}
        {changed && (
          <button type="button" onClick={() => setFilter(DEFAULT_FILTER)}
            className="min-h-10 rounded-lg px-3 text-[0.8125rem] font-semibold text-ink-2 underline underline-offset-4 hover:text-ink">Atur ulang filter</button>
        )}
      </div>
      <p className="rounded-lg bg-sunken px-3 py-2 text-xs text-ink-2">{source}</p>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4 rounded-lg border border-hairline bg-surface p-5">
      {!inPeriod.length ? (
          <Message title="Belum ada data di periode ini" text="Pilih periode lain atau unggah data." actionLabel="Ubah filter" onAction={() => setSheet('filter')} />
        ) : (
          <>
            <section>
              <p className="text-xs font-medium text-ink-3">Penjualan{filter.category ? ` ${filter.category}` : ''}</p>
              <p className="text-[2rem]/[2.375rem] font-bold tracking-[-0.03em]">{rupiah(total)}</p>
            </section>
            <ul aria-label="Penjualan per kategori" className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {selected.map((c) => (
                <li key={c.category} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
                    <span className="truncate font-medium">{c.category}</span>
                    <span className="shrink-0 font-semibold">{rupiah(c.total)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sunken">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max((c.total / biggest) * 100, 3)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-ink-3">{Math.round((c.total / (categoriesTotal || 1)) * 100)}% dari seluruh penjualan</p>
                </li>
              ))}
            </ul>
          </>
        )}
        </div>
        <div className="min-w-0 space-y-5">
      <section className="space-y-2">
          <h2 className="text-[0.9375rem] font-bold">Apakah stok sesuai rak?</h2>
          <ListGroup label="Cek stok fisik terakhir">
            {check
              ? <Row title={`${check.matched} dari ${check.total} sampel cocok`} sub={check.diffs.length ? check.diffs.map((d) => `${d.name} ${d.diff < 0 ? 'kurang' : 'lebih'} ${num(Math.abs(d.diff))} ${d.unit}`).join(', ') : `Dicek ${dayMonth(dayOf(check.at))}`} onClick={() => navigate('/stok/cek')} />
              : <Row title="Belum pernah cek stok fisik" sub="Mulai dari 3 sampai 5 barang di rak." onClick={() => navigate('/stok/cek')} />}
          </ListGroup>
        </section>

        <section className="space-y-2">
          <h2 className="text-[0.9375rem] font-bold">Perkiraan stok habis</h2>
          {runOut.length ? (
            <ListGroup label="Perkiraan stok habis">
              {runOut.slice(0, 5).map((f) => (
                <Row key={f.product.id} title={f.product.name}
                  sub={`Stok ${num(f.product.stock)} ${f.product.unit}, terjual ±${num(Math.round(f.perDay * 10) / 10)} ${f.product.unit}/hari`}
                  right={f.days < 1 ? 'Hari ini' : `±${Math.round(f.days)} hari`} onClick={() => navigate(`/stok/${f.product.id}`)} />
              ))}
            </ListGroup>
          ) : <p className="text-[0.8125rem] text-ink-3">Belum ada barang yang diperkirakan habis dalam 14 hari.</p>}
          <p className="text-xs text-ink-3">Hitungan dari rata-rata penjualan {FORECAST_DAYS} hari terakhir, bukan AI. Hanya perkiraan kasar.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-[0.9375rem] font-bold">Barang mana yang berisiko?</h2>
          {risky.length ? (
            <ListGroup label="Barang berisiko">
              {risky.slice(0, 5).map((b) => {
                const s = b.expStatus === 'expired' ? 'expired' : 'near';
                return <Row key={b.id} title={b.productName} sub={`${num(b.remaining)} ${b.unit} EXP ${dateShort(b.expiredDate)}`} chip={<StatusChip tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</StatusChip>} onClick={() => navigate(`/stok/${b.productId}`)} />;
              })}
              {risky.length > 5 && <Row title={`Lihat ${risky.length - 5} lainnya`} onClick={() => navigate('/stok?filter=kedaluwarsa&from=dasbor')} />}
            </ListGroup>
          ) : <p className="text-[0.8125rem] text-ink-3">Tidak ada barang kedaluwarsa atau hampir kedaluwarsa.</p>}
        </section>
        </div>
      </div>

      {sheet === 'filter' && <FilterSheet filter={filter} categories={allCategories} onClose={() => setSheet(null)} onApply={(f) => { setFilter(f); setSheet(null); }} />}
      {sheet === 'upload' && (
        <UploadSheet active={upload} onClose={() => setSheet(null)}
          onReset={() => { setUpload(null); persistUpload(null); setSheet(null); toast.show({ icon: CheckIcon, title: 'Memakai data toko', text: 'File unggahan tidak dipakai lagi.' }); }}
          onLoaded={(result, name) => {
            const next = { name, at: new Date().toISOString(), rows: result.rows };
            setUpload(next); persistUpload(next); setSheet(null);
            toast.show({ icon: CheckIcon, title: 'Data diperbarui', text: `${num(result.transactions)} ${result.hasInvoice ? 'transaksi' : 'baris'} terbaca${result.skipped ? `, ${result.skipped} baris dilewati` : ''}.` });
          }} />
      )}
    </SubPage>
  );
}

function FilterSheet({ filter, categories, onClose, onApply }) {
  const [draft, setDraft] = useState(filter);
  const [picking, setPicking] = useState(null);
  const { from, to } = periodRange(draft.period, todayIso());
  return (
    <>
      <Sheet label="Filter" onClose={onClose}>
        <h2 className="mb-3 text-[1.0625rem] font-semibold">Filter</h2>
        <div className="space-y-3">
          <PickerField label="Periode" value={`${PERIODS.find((p) => p.id === draft.period).label}, ${rangeText(from, to)}`} onClick={() => setPicking('period')} />
          <PickerField label="Kategori" value={draft.category ?? 'Semua kategori'} onClick={() => setPicking('category')} />
          <Button onClick={() => onApply(draft)}>Terapkan</Button>
          <Button variant="outline" onClick={() => onApply(DEFAULT_FILTER)}>Hapus filter</Button>
        </div>
      </Sheet>
      {picking === 'period' && <PickerSheet title="Periode" value={draft.period} options={PERIODS.map((p) => ({ value: p.id, label: p.label }))} onClose={() => setPicking(null)} onPick={(v) => { setDraft((d) => ({ ...d, period: v })); setPicking(null); }} />}
      {picking === 'category' && <PickerSheet title="Kategori" value={draft.category ?? ''} options={[{ value: '', label: 'Semua kategori' }, ...categories.map((c) => ({ value: c, label: c }))]} onClose={() => setPicking(null)} onPick={(v) => { setDraft((d) => ({ ...d, category: v || null })); setPicking(null); }} />}
    </>
  );
}

function UploadSheet({ active, onClose, onLoaded, onReset }) {
  const input = useRef(null);
  const [state, setState] = useState({ status: 'idle' }); // idle | reading | error

  async function read(file) {
    if (!file) return;
    setState({ status: 'reading', name: file.name });
    if (file.size > MAX_FILE) { setState({ status: 'error', name: file.name, message: `${file.name} lebih dari 5 MB. Data lama tidak berubah.` }); return; }
    try {
      const result = readSalesCsv(await file.text(), file.name);
      if (result.error) setState({ status: 'error', name: file.name, message: result.error });
      else onLoaded(result, file.name);
    } catch {
      setState({ status: 'error', name: file.name, message: `${file.name} tidak bisa dibuka. Data lama tidak berubah.` });
    }
  }

  const reading = state.status === 'reading';
  return (
    <Sheet label="Unggah data" onClose={onClose} locked={reading}>
      <h2 className="text-[1.0625rem] font-semibold">Unggah data</h2>
      <input ref={input} type="file" accept=".csv,text/csv,text/plain" hidden aria-label="Pilih file CSV" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
      {reading && <p className="mt-1 mb-2 text-[0.8125rem] text-ink-2">{state.name}<br />Memeriksa isi file…</p>}
      {state.status === 'error' && <div className="my-2"><Notice tone="danger">{state.message}</Notice></div>}
      {state.status !== 'error' && !reading && <p className="mt-1 mb-3 text-[0.8125rem] text-ink-2">File CSV dengan kolom tanggal, produk, jumlah, dan total. File dibaca di perangkat ini dan tidak dikirim ke server.</p>}
      <div className="space-y-2">
        {reading ? <Button busy busyLabel="Mengunggah..." disabled>Mengunggah</Button>
          : <Button onClick={() => input.current.click()}>{state.status === 'error' ? 'Pilih file lain' : 'Pilih file'}</Button>}
        {active && !reading && <Button variant="outline" onClick={onReset}>Pakai data toko lagi</Button>}
        <Button variant="outline" disabled={reading} onClick={onClose}>Batal</Button>
      </div>
    </Sheet>
  );
}
