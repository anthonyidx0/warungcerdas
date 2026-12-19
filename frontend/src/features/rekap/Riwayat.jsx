import { useState } from 'react';
import { navigate } from '../../app/router.jsx';
import DatePickerSheet from '../../components/ui/DatePickerSheet.jsx';
import { Chips, ListGroup, ListSkeleton, Message, Row, StatusChip } from '../../components/ui/Bits.jsx';
import { ChevronRightIcon } from '../../components/ui/icons.jsx';
import { Notice } from '../../components/ui/Form.jsx';
import { SubHeader, SubPage } from '../../components/ui/Page.jsx';
import { addDays, dateShort, dayLong, dayMonth, dayOf, expStatusOf, startOfMonth, timeText, todayIso } from '../../lib/dates.js';
import { itemsText, num, rupiah } from '../../lib/format.js';
import { errorText } from '../../lib/messages.js';
import { useLoad } from '../../lib/useLoad.js';
import { api } from '../../services/index.js';
import { getSettings } from '../../services/settings.js';
import { paymentLabel } from '../kasir/lib/payment.js';
import { signed } from '../stok/StokDetailPage.jsx';
import { STATUS_LABEL, STATUS_TONE } from '../stok/lib/status.js';

const round = (n) => Math.round(n * 100) / 100;

function useRange(options, firstId) {
  const [value, setValue] = useState({ id: firstId, date: null });
  const [picking, setPicking] = useState(false);
  const today = todayIso();
  const range = value.id === 'date' ? { from: value.date, to: value.date }
    : value.id === 'today' ? { from: today, to: today }
      : value.id === 'month' ? { from: startOfMonth(today), to: today } : { from: addDays(today, -6), to: today };
  const chips = [...options, { id: 'date', label: value.date ? dateShort(value.date) : 'Pilih tanggal' }];
  const picker = picking && (
    <DatePickerSheet title="Pilih tanggal" value={value.date} onClose={() => setPicking(false)} onPick={(d) => { setValue({ id: 'date', date: d }); setPicking(false); }} />
  );
  const select = (id) => { if (id === 'date') setPicking(true); else setValue({ id, date: null }); };
  return { value, range, chips, select, picker };
}

const TODAY = { id: 'today', label: 'Hari ini' };
const WEEK = { id: '7d', label: '7 hari' };
const MONTH = { id: 'month', label: 'Bulan ini' };

function DayBlock({ day, items }) {
  const total = items.reduce((sum, t) => sum + t.total, 0);
  return (
    <section className="overflow-hidden rounded-lg border border-hairline bg-surface">
      <header className="flex items-baseline justify-between gap-3 border-b border-hairline bg-sunken/60 px-4 py-2.5">
        <h2 className="text-[0.875rem] font-semibold">{dayLong(day)}</h2>
        <p className="text-[0.8125rem] text-ink-3">{items.length} transaksi · <span className="font-semibold text-ink">{rupiah(total)}</span></p>
      </header>
      <ul>
        {items.map((t) => (
          <li key={t.id} className="border-b border-hairline last:border-0">
            <button
              type="button"
              onClick={() => navigate(`/rekap/transaksi/${t.id}`)}
              className="grid min-h-14 w-full grid-cols-[3.5rem_1fr_auto_1rem] items-center gap-x-3 px-4 py-2.5 text-left transition-colors hover:bg-sunken/50 md:grid-cols-[4rem_1fr_10rem_8rem_1rem]"
            >
              <span className="text-[0.875rem] font-medium">{timeText(t.createdAt)}</span>
              <span className="min-w-0">
                <span className="block truncate text-[0.875rem] font-medium">{itemsText(t.itemNames, t.itemCount)}</span>
                <span className="block truncate text-[0.75rem] text-ink-3">
                  {t.itemCount} barang · {paymentLabel(t.paymentMethod)}
                  <span className="md:hidden"> · {t.number}</span>
                </span>
              </span>
              <span className="hidden truncate text-[0.8125rem] text-ink-3 md:block">{t.number}</span>
              <span className="text-right text-[0.9375rem] font-semibold">{rupiah(t.total)}</span>
              <ChevronRightIcon className="size-4 text-ink-3" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RiwayatTransaksiPage() {
  const r = useRange([TODAY, WEEK], '7d');
  const { from, to } = r.range;
  const { status, data, error, reload } = useLoad(() => api.transactions.list({ dateFrom: from, dateTo: to }), [from, to]);
  const list = (data ?? []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const days = [...new Set(list.map((t) => dayOf(t.createdAt)))];
  const total = list.reduce((sum, t) => sum + t.total, 0);

  return (
    <SubPage>
      <SubHeader title="Riwayat transaksi" back="/rekap" />
      <Chips items={r.chips} active={r.value.id} onSelect={r.select} label="Periode" />
      {status === 'loading' && <ListSkeleton label="Memuat transaksi" />}
      {status === 'error' && <Message title="Transaksi belum bisa dimuat" text={errorText(error)} actionLabel="Muat ulang" onAction={reload} />}
      {(status === 'ready' || status === 'refreshing' || status === 'stale') && !list.length && <Message title="Belum ada transaksi" text="Pilih periode lain atau catat penjualan di Kasir." actionLabel="Ke Kasir" onAction={() => navigate('/')} />}
      {list.length > 0 && (
        <p className="text-[0.875rem] text-ink-3">{list.length} transaksi, total <span className="font-semibold text-ink">{rupiah(total)}</span></p>
      )}
      {days.map((day) => <DayBlock key={day} day={day} items={list.filter((t) => dayOf(t.createdAt) === day)} />)}
      {r.picker}
    </SubPage>
  );
}

export function TransaksiDetailPage({ params }) {
  const { status, data, error, reload } = useLoad(async () => {
    const tx = await api.transactions.get(params.id);
    const day = dayOf(tx.createdAt);
    const changes = await api.recap.mutations({ dateFrom: day, dateTo: day })
      .then((all) => all.filter((m) => m.note === tx.number && (m.type === 'SALE' || m.type === 'CORRECTION'))).catch(() => null);
    return { tx, changes };
  }, [params.id]);

  if (status === 'loading') return <SubPage><SubHeader title="Transaksi" back="/rekap/transaksi" /><ListSkeleton rows={4} label="Memuat transaksi" /></SubPage>;
  if (status === 'error') {
    return (
      <SubPage>
        <SubHeader title="Transaksi" back="/rekap/transaksi" />
        {error?.code === 'NOT_FOUND' ? <Message title="Transaksi tidak ditemukan" actionLabel="Kembali ke riwayat" onAction={() => navigate('/rekap/transaksi')} />
          : <Message title="Transaksi belum bisa dimuat" text={errorText(error)} actionLabel="Muat ulang" onAction={reload} />}
      </SubPage>
    );
  }
  const { tx, changes } = data;
  return (
    <SubPage>
      <SubHeader title={`Transaksi ${timeText(tx.createdAt)}`} back="/rekap/transaksi" />
      <section>
        <p className="text-[2.125rem]/[2.5rem] font-semibold tracking-[-0.03em]">{rupiah(tx.total)}</p>
        <p className="text-[0.8125rem] text-ink-2">{dayLong(dayOf(tx.createdAt))}, {tx.items.length} barang · {paymentLabel(tx.paymentMethod)} · {tx.number}</p>
      </section>
      {tx.hasCorrection && <Notice tone="warn">Transaksi ini dicatat sebagai koreksi karena stok tercatat kurang.</Notice>}
      <ListGroup label="Barang">
        {tx.items.map((i) => <Row key={i.productId} title={i.name} sub={`${num(i.qty)} ${i.unit} × ${rupiah(i.unitPrice)}`} right={rupiah(i.subtotal)} />)}
      </ListGroup>
      {changes?.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-[0.8125rem] font-semibold">Stok yang berubah</h2>
          <ListGroup label="Stok yang berubah">
            {changes.map((m) => (
              <Row key={m.id} title={m.productName} sub={`${num(round(m.stockAfter - m.change))} menjadi ${num(m.stockAfter)} ${m.unit}`}
                chip={m.type === 'CORRECTION' ? <StatusChip tone="warn">Koreksi</StatusChip> : null} right={signed(m.change)} />
            ))}
          </ListGroup>
        </section>
      )}
    </SubPage>
  );
}

function groupIntake(batches) {
  const groups = new Map();
  for (const b of batches) {
    const day = dayOf(b.createdAt);
    const key = `${b.productId}|${day}`;
    const g = groups.get(key) ?? { key, productId: b.productId, productName: b.productName, unit: b.unit, day, qty: 0, total: 0, batches: [] };
    g.qty = round(g.qty + b.quantityIn);
    g.total += b.quantityIn * b.buyPrice;
    g.batches.push(b);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.day.localeCompare(a.day) || a.productName.localeCompare(b.productName));
}

export function RiwayatMasukPage() {
  const r = useRange([WEEK, MONTH], '7d');
  const { from, to } = r.range;
  const { status, data, error, reload } = useLoad(() => api.recap.exportData('batches'), []);
  const groups = groupIntake((data ?? []).filter((b) => dayOf(b.createdAt) >= from && dayOf(b.createdAt) <= to));
  return (
    <SubPage>
      <SubHeader title="Riwayat stok masuk" back="/rekap" />
      <Chips items={r.chips} active={r.value.id} onSelect={r.select} label="Periode" />
      {status === 'loading' && <ListSkeleton label="Memuat riwayat" />}
      {status === 'error' && <Message title="Riwayat belum bisa dimuat" text={errorText(error)} actionLabel="Muat ulang" onAction={reload} />}
      {data && !groups.length && <Message title="Belum ada stok masuk" text="Pilih periode lain atau catat barang yang datang." actionLabel="Catat stok masuk" onAction={() => navigate('/stok/masuk')} />}
      {groups.length > 0 && (
        <ListGroup label="Stok masuk">
          {groups.map((g) => <Row key={g.key} title={g.productName} sub={`${dayMonth(g.day)}, ${num(g.qty)} ${g.unit}`} right={rupiah(g.total)} onClick={() => navigate(`/rekap/masuk/${g.productId}/${g.day}`)} />)}
        </ListGroup>
      )}
      {r.picker}
    </SubPage>
  );
}

export function MasukDetailPage({ params }) {
  const { expDays } = getSettings();
  const { status, data, error, reload } = useLoad(() => api.recap.exportData('batches'), []);
  if (status === 'loading') return <SubPage><SubHeader title="Stok masuk" back="/rekap/masuk" /><ListSkeleton rows={3} label="Memuat detail" /></SubPage>;
  if (status === 'error') return <SubPage><SubHeader title="Stok masuk" back="/rekap/masuk" /><Message title="Detail belum bisa dimuat" text={errorText(error)} actionLabel="Muat ulang" onAction={reload} /></SubPage>;
  const g = groupIntake(data.filter((b) => String(b.productId) === params.productId && dayOf(b.createdAt) === params.date))[0];
  if (!g) return <SubPage><SubHeader title="Stok masuk" back="/rekap/masuk" /><Message title="Catatan tidak ditemukan" actionLabel="Kembali ke riwayat" onAction={() => navigate('/rekap/masuk')} /></SubPage>;
  const prices = [...new Set(g.batches.map((b) => b.buyPrice))];
  return (
    <SubPage>
      <SubHeader title={`Stok masuk ${dayMonth(g.day)}`} back="/rekap/masuk" />
      <section>
        <p className="text-[1.375rem]/[1.75rem] font-semibold">{g.productName}, {num(g.qty)} {g.unit}</p>
        <p className="text-[0.8125rem] text-ink-2">{prices.length === 1 ? `${rupiah(prices[0])} per ${g.unit}, ` : ''}total {rupiah(g.total)}</p>
      </section>
      <ListGroup label="Batch">
        {g.batches.map((b) => {
          const s = { expired: 'expired', near_exp: 'near', unrecorded: 'unrecorded', safe: 'safe' }[expStatusOf(b.expiredDate, expDays)];
          return <Row key={b.batchId} title={`${num(b.quantityIn)} ${g.unit}`} sub={b.expiredDate ? `EXP ${dateShort(b.expiredDate)}` : 'EXP belum dicatat'} chip={<StatusChip tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</StatusChip>} />;
        })}
      </ListGroup>
    </SubPage>
  );
}

const MUTATION_FILTERS = [
  { id: 'all', label: 'Semua', types: null },
  { id: 'sale', label: 'Penjualan', types: ['SALE'] },
  { id: 'in', label: 'Masuk', types: ['IN'] },
  { id: 'out', label: 'Pisah dan retur', types: ['SEPARATE', 'RETURN'] },
  { id: 'fix', label: 'Koreksi', types: ['CORRECTION'] },
];
const unitShown = (m) => (['kg', 'gram', 'liter'].includes(m.unit) ? ` ${m.unit}` : '');
const mutationText = (m) => ({
  SALE: `penjualan ${timeText(m.createdAt)}`, IN: 'stok masuk', SEPARATE: 'dipisahkan', RETURN: 'diretur', CORRECTION: m.note.charAt(0).toLowerCase() + m.note.slice(1),
}[m.type]);
const PAGE = 100;

export function MutasiPage({ query }) {
  const [filter, setFilter] = useState('all');
  const [shown, setShown] = useState(PAGE);
  const { status, data, error, reload } = useLoad(() => api.recap.mutations({ productId: query.produk }), [query.produk]);
  const types = MUTATION_FILTERS.find((f) => f.id === filter).types;
  const list = (data ?? []).filter((m) => !types || types.includes(m.type));
  return (
    <SubPage>
      <SubHeader title="Mutasi stok" back={query.produk ? `/stok/${query.produk}` : '/rekap'} />
      <Chips items={MUTATION_FILTERS} active={filter} onSelect={(id) => { setFilter(id); setShown(PAGE); }} label="Jenis mutasi" />
      {status === 'loading' && <ListSkeleton label="Memuat mutasi" />}
      {status === 'error' && <Message title="Mutasi belum bisa dimuat" text={errorText(error)} actionLabel="Muat ulang" onAction={reload} />}
      {data && !list.length && <Message title="Belum ada mutasi" text="Pergerakan stok muncul di sini setelah ada penjualan atau stok masuk." />}
      {list.length > 0 && (
        <ListGroup label="Mutasi stok">
          {list.slice(0, shown).map((m) => <Row key={m.id} title={m.productName} sub={`${dayMonth(dayOf(m.createdAt))}, ${mutationText(m)}`} right={`${signed(m.change)}${unitShown(m)}`} />)}
          {list.length > shown && <Row title={`Tampilkan ${Math.min(PAGE, list.length - shown)} lagi`} onClick={() => setShown((n) => n + PAGE)} />}
        </ListGroup>
      )}
    </SubPage>
  );
}
