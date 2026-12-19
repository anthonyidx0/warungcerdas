import { useEffect, useState } from 'react';
import { navigate } from '../../app/router.jsx';
import { Card, ListGroup, ListSkeleton, Message, Row, Segmented, StatusChip } from '../../components/ui/Bits.jsx';
import { OfflineIcon, SlidersIcon } from '../../components/ui/icons.jsx';
import { LinkTile, TabHeader, TabPage } from '../../components/ui/Page.jsx';
import { useToast } from '../../components/ui/ToastHost.jsx';
import { dateShort, dayLong, dayOf, rangeText, timeText, todayIso, weekdayShort } from '../../lib/dates.js';
import { itemsText, num, rupiah } from '../../lib/format.js';
import { errorText } from '../../lib/messages.js';
import { useLoad } from '../../lib/useLoad.js';
import { USE_MOCK } from '../../services/config.js';
import { api } from '../../services/index.js';
import { getSettings } from '../../services/settings.js';
import { periodRange, perDay } from '../dasbor/lib/insight.js';
import { paymentLabel } from '../kasir/lib/payment.js';
import { loadStockRows } from '../stok/StokPage.jsx';

const PERIODS = [{ id: 'today', label: 'Hari ini' }, { id: '7d', label: '7 hari' }, { id: 'month', label: 'Bulan ini' }];

async function loadRekap(period) {
  const today = todayIso();
  const { from, to } = periodRange(period, today);
  const { expDays } = getSettings();
  const [summary, txs, rows] = await Promise.all([
    api.recap.summary({ dateFrom: from, dateTo: to, expDays }),
    api.transactions.list({ dateFrom: from, dateTo: to }),
    loadStockRows().catch(() => []), // daftar tindakan tidak boleh menggagalkan angka penjualan
  ]);
  return { period, from, to, today, expDays, summary, txs: [...txs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), rows };
}

export default function RekapPage({ query }) {
  const toast = useToast();
  const [period, setPeriod] = useState(PERIODS.some((p) => p.id === query.periode) ? query.periode : '7d');
  const { status, data, error, reload } = useLoad(() => loadRekap(period), [period]);
  const fresh = data?.period === period ? data : null;

  useEffect(() => {
    if (status === 'stale') toast.show({ icon: OfflineIcon, title: 'Koneksi terputus', text: 'Angka bisa belum yang terbaru.', actionLabel: 'Muat ulang', onAction: reload });
  }, [status, toast, reload]);

  let content;
  if (!fresh && status === 'error') {
    content = <Message title="Rekap belum bisa dimuat" text={error?.code === 'NETWORK' ? 'Koneksi internet terputus. Catatan penjualan tetap aman.' : errorText(error)} actionLabel="Muat ulang" onAction={reload} />;
  } else if (!fresh) content = <ListSkeleton rows={5} label="Memuat rekap" />;
  else content = <Body d={fresh} />;

  return (
    <TabPage>
      <TabHeader
        eyebrow={USE_MOCK ? 'Data simulasi' : 'Penjualan toko'}
        title="Rekap"
        subtitle="Berapa yang terjual, apa yang laku, dan apa yang perlu ditindak."
        action={
          <button
            type="button"
            aria-label="Pengaturan"
            onClick={() => navigate('/pengaturan')}
            className="hidden size-11 place-items-center rounded-lg border border-line bg-surface hover:border-ink-3 lg:grid"
          >
            <SlidersIcon />
          </button>
        }
      />
      <div className="max-w-md">
        <Segmented items={PERIODS} active={period} onSelect={setPeriod} label="Periode rekap" />
      </div>
      {content}
    </TabPage>
  );
}

function Body({ d }) {
  const { summary, txs, rows, period, from, to, today, expDays } = d;
  const average = summary.transactions ? summary.revenue / summary.transactions : 0;
  const empty = summary.transactions === 0;
  const simulasi = USE_MOCK ? ', data simulasi' : '';

  const label = period === 'today' ? dayLong(today) : period === '7d' ? `Penjualan · ${rangeText(from, to)}` : `${rangeText(from, to)}${simulasi}`;
  const flagged = rows.filter((r) => r.flags.expired || r.flags.near || r.flags.low);
  const need = [
    { id: 'expired', filter: 'kedaluwarsa', title: 'Kedaluwarsa', list: rows.filter((r) => r.flags.expired), tone: 'text-danger' },
    { id: 'near', filter: 'hampir', title: 'Hampir kedaluwarsa', list: rows.filter((r) => r.flags.near), tone: 'text-warn' },
    { id: 'low', filter: 'menipis', title: 'Stok menipis', list: rows.filter((r) => r.flags.low), tone: 'text-ink' },
  ].filter((n) => n.list.length);
  const needSub = (n) => {
    const names = n.list.slice(0, 2);
    const more = n.list.length > 2 ? `, +${n.list.length - 2}` : '';
    if (n.id === 'expired') return `${names[0].product.name} · ${num(names[0].expired)} ${names[0].product.unit}, pisahkan dari rak${n.list.length > 1 ? `, +${n.list.length - 1}` : ''}`;
    if (n.id === 'near') return `${names.map((r) => r.product.name).join(', ')}${more} · ≤ ${expDays} hari`;
    return `${names.map((r) => `${r.product.name} ${num(r.product.stock)} ${r.product.unit}`).join(', ')}${more} · di bawah batas`;
  };

  const hero = (
    <section className="rounded-lg border border-hairline bg-surface p-5 lg:p-6">
      <p className="text-[0.8125rem] font-medium text-ink-3">{label}</p>
      <p className="mt-1 text-[2.5rem]/[2.875rem] font-bold tracking-[-0.03em]">{rupiah(summary.revenue)}</p>
      <p className="mt-0.5 text-[0.875rem] text-ink-2">
        {num(summary.transactions)} transaksi
        {summary.transactions ? `, rata-rata ${rupiah(average)} per transaksi` : ''}
      </p>
    </section>
  );

  const recent = period !== '7d' && txs.length > 0 && (
    <section className="space-y-2">
      <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Transaksi terakhir</h2>
      <ListGroup label="Transaksi terakhir">
        {txs.slice(0, 3).map((t) => (
          <Row
            key={t.id}
            title={itemsText(t.itemNames, t.itemCount)}
            sub={`${timeText(t.createdAt)} · ${t.itemCount} barang · ${paymentLabel(t.paymentMethod)}`}
            right={rupiah(t.total)}
            onClick={() => navigate(`/rekap/transaksi/${t.id}`)}
          />
        ))}
        <Row title="Lihat semua transaksi" onClick={() => navigate('/rekap/transaksi')} />
      </ListGroup>
    </section>
  );

  const top = period === 'today' ? (
    <Card className="space-y-1 p-5">
      <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Barang laku dan lambat belum bisa dihitung</h2>
      <p className="text-[0.875rem] text-ink-2">Muncul setelah ada transaksi selama 7 hari.</p>
    </Card>
  ) : summary.top.length > 0 && (
    <section className="space-y-2">
      <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Barang laku</h2>
      <ListGroup label="Barang laku">
        {summary.top.map((t, index) => (
          <Row
            key={t.productId}
            lead={<span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-[0.8125rem] font-bold">{index + 1}</span>}
            title={t.name}
            sub={`${num(t.qty)} ${t.unit} terjual`}
            right={rupiah(t.revenue)}
          />
        ))}
      </ListGroup>
    </section>
  );

  const actions = period !== 'today' && need.length > 0 && (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Perlu tindakan</h2>
        <span className="text-xs text-ink-3">{flagged.length} barang</span>
      </div>
      <ListGroup label="Perlu tindakan">
        {need.map((n) => (
          <Row key={n.id} title={n.title} sub={needSub(n)} right={<span className={n.tone}>{n.list.length}</span>} onClick={() => navigate(`/stok?filter=${n.filter}&from=rekap`)} />
        ))}
      </ListGroup>
    </section>
  );

  return (
    <div className="space-y-5">
      {hero}

      {empty ? (
        <Message title="Belum ada penjualan" text="Penjualan yang dicatat di Kasir akan muncul di sini." actionLabel="Catat penjualan" onAction={() => navigate('/')} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            {period === '7d' && (
              <Card className="p-5">
                <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Penjualan per hari</h2>
                <Chart days={perDay(txs.map((t) => ({ date: dayOf(t.createdAt), total: t.total })), from, to)} />
              </Card>
            )}
            {recent}
            {top}
          </div>
          <div className="min-w-0 space-y-5">
            {actions}
            <div className="space-y-2">
              <LinkTile title="Dasbor insight" text="Penjualan per kategori dan barang berisiko" onClick={() => navigate('/dasbor')} />
              <LinkTile title="Riwayat transaksi" text="Semua struk yang pernah disimpan" onClick={() => navigate('/rekap/transaksi')} />
              <LinkTile title="Riwayat stok masuk" text="Barang yang datang, per tanggal" onClick={() => navigate('/rekap/masuk')} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function shortMoney(value) {
  if (value >= 1_000_000) return `${num(Math.round(value / 100_000) / 10)} jt`;
  if (value >= 1000) return `${num(Math.round(value / 1000))} rb`;
  return num(value);
}

function Chart({ days }) {
  const max = Math.max(...days.map((day) => day.total), 1);

  return (
    <ul aria-label="Penjualan per hari" className="flex h-48 items-end gap-2 pt-5 lg:gap-4">
      {days.map((day, index) => {
        const isLast = index === days.length - 1;
        const barHeight = Math.max((day.total / max) * 100, day.total ? 6 : 2);

        return (
          <li
            key={day.date}
            aria-label={`${dayLong(day.date)}: ${rupiah(day.total)}`}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
          >
            <span className={`text-[0.6875rem] ${isLast ? 'font-bold' : 'text-ink-3'}`}>{shortMoney(day.total)}</span>
            <span className={`w-full rounded-t-xl ${isLast ? 'bg-brand' : 'bg-brand'}`} style={{ height: `${barHeight}%` }} />
            <span className={`text-[0.6875rem] ${isLast ? 'font-semibold' : 'text-ink-3'}`}>{weekdayShort(day.date)}</span>
          </li>
        );
      })}
    </ul>
  );
}
