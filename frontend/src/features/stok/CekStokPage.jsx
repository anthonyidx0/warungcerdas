import { useEffect, useRef, useState } from 'react';
import { navigate, useLocation } from '../../app/router.jsx';
import Button from '../../components/ui/Button.jsx';
import { ListGroup, ListSkeleton, Message, PickerSheet, Row, StatusChip } from '../../components/ui/Bits.jsx';
import { Notice, PickerField, TextField } from '../../components/ui/Form.jsx';
import { AlertIcon, CameraIcon, SearchIcon } from '../../components/ui/icons.jsx';
import { BottomBar, SubHeader, SubPage } from '../../components/ui/Page.jsx';
import { useToast } from '../../components/ui/ToastHost.jsx';
import { num } from '../../lib/format.js';
import { groupByCategory } from '../../lib/group.js';
import { errorText, outcomeUnknown } from '../../lib/messages.js';
import { hasMaxTwoDecimals, parseQty } from '../../lib/parse.js';
import { useLoad } from '../../lib/useLoad.js';
import { api } from '../../services/index.js';
import { saveLastCheck } from '../../services/settings.js';
import ScanSheet from '../scan/ScanSheet.jsx';

const round = (n) => Math.round(n * 100) / 100;
export const REASONS = ['Pecah atau rusak', 'Salah catat', 'Hilang', 'Dipakai sendiri', 'Lainnya'];

export function compareCounts(products, counted) {
  const errors = {};
  const rows = [];
  for (const p of products) {
    const text = String(counted[p.id] ?? '').trim();
    if (text === '') continue;
    const n = parseQty(text);
    if (Number.isNaN(n)) errors[p.id] = 'Isi angka, misalnya 11,5.';
    else if (n < 0) errors[p.id] = 'Jumlah tidak boleh minus. Isi 0 kalau habis.';
    else if (!hasMaxTwoDecimals(n)) errors[p.id] = 'Maksimal 2 angka di belakang koma.';
    else rows.push({ product: p, recorded: p.stock, counted: n, diff: round(n - p.stock) });
  }
  return { errors, rows };
}

export default function CekStokPage() {
  const { status, data, error, reload } = useLoad(() => api.products.list(), []);
  const [phase, setPhase] = useState({ name: 'count' }); // count | result | adjust | done
  const [counted, setCounted] = useState({});
  const [adjusted, setAdjusted] = useState({}); // productId -> { diff, reason }

  const products = data ?? [];

  if (status === 'loading') return <SubPage><SubHeader title="Cek stok fisik" back="/stok" /><ListSkeleton rows={4} label="Memuat barang" /></SubPage>;
  if (status === 'error') return <SubPage><SubHeader title="Cek stok fisik" back="/stok" /><Message title="Barang belum bisa dimuat" text={errorText(error)} actionLabel="Muat ulang" onAction={reload} /></SubPage>;
  if (!products.length) return <SubPage><SubHeader title="Cek stok fisik" back="/stok" /><Message title="Belum ada barang" text="Tambah produk dan catat stok masuk dulu." actionLabel="Catat stok masuk" onAction={() => navigate('/stok/masuk')} /></SubPage>;

  if (phase.name === 'count') {
    return <Count products={products} counted={counted} setCounted={setCounted}
      onCompare={(rows) => {
        const mismatch = rows.filter((r) => r.diff !== 0);
        saveLastCheck({ at: new Date().toISOString(), total: rows.length, matched: rows.length - mismatch.length, diffs: mismatch.map((r) => ({ name: r.product.name, unit: r.product.unit, diff: r.diff })) });
        setAdjusted({});
        setPhase({ name: 'result', rows });
      }} />;
  }

  const rows = phase.rows;
  const pending = rows.filter((r) => r.diff !== 0 && !adjusted[r.product.id]);

  if (phase.name === 'adjust') {
    return <Adjust row={phase.row} onBack={() => setPhase({ name: 'result', rows })} onSaved={(reason) => {
      const next = { ...adjusted, [phase.row.product.id]: { diff: phase.row.diff, reason } };
      setAdjusted(next);
      const left = rows.filter((r) => r.diff !== 0 && !next[r.product.id]);
      setPhase(left.length ? { name: 'result', rows } : { name: 'done', rows });
    }} />;
  }

  if (phase.name === 'done') {
    return (
      <SubPage withBar>
        <SubHeader title="Cek stok fisik" back="/stok" />
        <h2 className="text-[1.375rem]/[1.75rem] font-semibold">Stok sudah sesuai rak</h2>
        <p className="text-[0.8125rem] text-ink-2">Penyesuaian tercatat di mutasi stok.</p>
        <ListGroup label="Penyesuaian">
          {rows.filter((r) => adjusted[r.product.id]).map((r) => (
            <Row key={r.product.id} title={r.product.name} sub={adjusted[r.product.id].reason} right={`${r.diff > 0 ? '+' : '−'}${num(Math.abs(r.diff))} ${r.product.unit}`} />
          ))}
        </ListGroup>
        <BottomBar><Button variant="dark" onClick={() => navigate('/stok')}>Kembali ke stok</Button></BottomBar>
      </SubPage>
    );
  }

  const matched = rows.filter((r) => r.diff === 0).length;
  const allMatch = rows.every((r) => r.diff === 0);
  return (
    <SubPage withBar>
      <SubHeader title="Hasil hitung" back="/stok" />
      <h2 className="text-[1.375rem]/[1.75rem] font-semibold">{allMatch ? 'Semua cocok' : `${matched + Object.keys(adjusted).length} dari ${rows.length} cocok`}</h2>
      {allMatch && <p className="text-[0.8125rem] text-ink-2">Catatan stok sudah sama dengan isi rak.</p>}
      <ListGroup label="Hasil hitung">
        {rows.map((r) => {
          const done = adjusted[r.product.id];
          const u = r.product.unit;
          const chip = r.diff === 0 || done ? <StatusChip tone="ok">{done ? 'Disesuaikan' : 'Cocok'}</StatusChip>
            : <StatusChip tone="warn">{r.diff < 0 ? 'Kurang' : 'Lebih'} {num(Math.abs(r.diff))} {u}</StatusChip>;
          return (
            <Row key={r.product.id} title={r.product.name} sub={`Tercatat ${num(r.recorded)} ${u}, dihitung ${num(r.counted)} ${u}`} chip={chip}
              onClick={r.diff !== 0 && !done ? () => setPhase({ name: 'adjust', row: r, rows }) : undefined} />
          );
        })}
      </ListGroup>
      <BottomBar>
        {pending.length > 0 ? <Button onClick={() => setPhase({ name: 'adjust', row: pending[0], rows })}>Sesuaikan {pending[0].product.name}</Button>
          : <Button variant="dark" onClick={() => navigate('/stok')}>Kembali ke stok</Button>}
        <Button variant="outline" onClick={() => { setCounted({}); setPhase({ name: 'count' }); }}>Hitung ulang</Button>
      </BottomBar>
    </SubPage>
  );
}

function Count({ products, counted, setCounted, onCompare }) {
  const [errors, setErrors] = useState({});
  const [empty, setEmpty] = useState(false);
  const [scanning, setScanning] = useState(false);
  // Tombol kamera di menu membuka halaman ini dengan ?foto=1: langsung buka kamera.
  const { query: params } = useLocation();
  useEffect(() => {
    if (params.foto !== '1') return;
    setScanning(true);
    navigate('/stok/cek', { replace: true });
  }, [params.foto]);
  const [term, setTerm] = useState('');
  const query = term.trim().toLowerCase();
  const shown = query ? products.filter((p) => p.name.toLowerCase().includes(query)) : products;
  const filled = products.filter((p) => String(counted[p.id] ?? '').trim() !== '').length;

  function compare() {
    const { errors: found, rows } = compareCounts(products, counted);
    setErrors(found);
    setEmpty(!Object.keys(found).length && rows.length === 0);
    if (Object.keys(found).length) requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
    else if (rows.length) onCompare(rows);
  }

  function change(id, value) {
    setCounted((c) => ({ ...c, [id]: value }));
    setErrors((e) => ({ ...e, [id]: undefined }));
    setEmpty(false);
  }

  return (
    <>
      <SubPage wide withBar>
        <SubHeader title="Cek stok fisik" back="/stok" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-[0.875rem] text-ink-2">
            Hitung barang di rak, lalu isi jumlahnya. Tidak perlu semua: barang yang dibiarkan kosong dilewati.
          </p>
          <p className="rounded-lg bg-sunken px-3 py-1.5 text-[0.8125rem] font-semibold">{filled} dari {products.length} barang diisi</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <label className="flex min-h-12 items-center gap-3 rounded-lg border border-line bg-surface px-3.5 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand">
            <SearchIcon className="size-5 text-ink-3" />
            <input value={term} onChange={(e) => setTerm(e.target.value)} type="search" aria-label="Cari barang yang dihitung" placeholder="Cari barang"
              className="w-full bg-transparent text-[0.9375rem] outline-none placeholder:text-ink-3" />
          </label>
          <Button variant="outline" block={false} onClick={() => setScanning(true)}><CameraIcon className="size-5" />Hitung dari foto</Button>
        </div>
        <p className="rounded-lg bg-sunken px-3 py-2 text-xs text-ink-2">
          Hitung dari foto: foto rak, lalu dua pengenal AI mengenali barang di foto (detektor 8 barang + model tim sekitar 47 produk). Jumlah dari foto hanya perkiraan. Hasilnya
          mengisi kolom jumlah di bawah, dan kamu tetap memeriksanya sebelum dibandingkan.
        </p>
        {empty && <Notice tone="warn">Isi jumlah minimal satu barang.</Notice>}
        {!shown.length && <p className="text-[0.875rem] text-ink-3">“{term.trim()}” tidak ada di daftar.</p>}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {groupByCategory(shown).map(({ category, items }) => (
            <section key={category} className="space-y-1.5">
              <h2 className="px-1 text-[0.75rem] font-semibold text-ink-3">{category} <span className="font-normal">· {items.length}</span></h2>
              <ul className="overflow-hidden rounded-lg border border-hairline bg-surface">
                {items.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 border-b border-hairline px-4 py-2.5 last:border-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.9375rem] font-medium">{p.name}</span>
                      <span className="block text-[0.8125rem] text-ink-3">Tercatat {num(p.stock)} {p.unit}</span>
                    </span>
                    <span className="relative w-28 shrink-0">
                      <input
                        inputMode="decimal"
                        aria-label={`Jumlah ${p.name}`}
                        aria-invalid={Boolean(errors[p.id])}
                        placeholder="0"
                        value={counted[p.id] ?? ''}
                        onChange={(e) => change(p.id, e.target.value)}
                        className={`h-11 w-full rounded-lg border bg-surface pr-11 pl-3 text-right text-[1rem] outline-none focus:border-brand focus:ring-1 focus:ring-brand ${errors[p.id] ? 'border-ink' : 'border-line'}`}
                      />
                      <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-[0.75rem] text-ink-3">{p.unit}</span>
                    </span>
                    {errors[p.id] && <span className="sr-only">{errors[p.id]}</span>}
                  </li>
                ))}
              </ul>
              {items.some((p) => errors[p.id]) && <p className="px-1 text-[0.8125rem] font-medium text-ink">{items.map((p) => errors[p.id]).find(Boolean)}</p>}
            </section>
          ))}
        </div>
      </SubPage>
      <BottomBar wide><Button onClick={compare}>Bandingkan{filled ? ` ${filled} barang` : ''}</Button></BottomBar>
      {scanning && <ScanSheet mode="all" products={products} onClose={() => setScanning(false)} onUse={(items) => {
        setCounted((c) => ({ ...c, ...Object.fromEntries(items.map((i) => [i.product.id, String(i.amount)])) }));
        setScanning(false);
      }} />}
    </>
  );
}

function Adjust({ row, onBack, onSaved }) {
  const toast = useToast();
  const { product, recorded, counted } = row;
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  async function submit() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    toast.hide();
    try {
      await api.stock.adjust({ productId: product.id, counted, reason, note: note.trim() });
      onSaved(reason);
    } catch (err) {
      if (outcomeUnknown(err)) {
        try { if (round((await api.products.get(product.id)).stock) === counted) { onSaved(reason); return; } } catch { /* tetap dianggap gagal */ }
      }
      const unsupported = err.code === 'NOT_SUPPORTED';
      toast.show({ icon: AlertIcon, title: 'Penyesuaian belum tersimpan', text: unsupported ? errorText(err) : 'Stok tidak berubah.', actionLabel: unsupported ? undefined : 'Coba lagi', onAction: submit });
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <SubPage withBar>
        <SubHeader title={`Sesuaikan ${product.name}`} back="/stok/cek" right={null} />
        <h2 className="text-[1.375rem]/[1.75rem] font-semibold">{num(recorded)} {product.unit} menjadi {num(counted)} {product.unit}</h2>
        <PickerField label="Penyebab" value={reason} disabled={saving} onClick={() => setPicking(true)} />
        <TextField label="Catatan (opsional)" placeholder="Contoh: retak saat ditata" value={note} disabled={saving} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        <button type="button" onClick={onBack} disabled={saving} className="min-h-10 text-[0.8125rem] font-medium text-ink-2 underline">Kembali ke hasil</button>
      </SubPage>
      <BottomBar><Button busy={saving} onClick={submit}>Simpan penyesuaian</Button></BottomBar>
      {picking && <PickerSheet title="Penyebab" value={reason} options={REASONS.map((r) => ({ value: r, label: r }))} onClose={() => setPicking(false)} onPick={(v) => { setReason(v); setPicking(false); }} />}
    </>
  );
}
