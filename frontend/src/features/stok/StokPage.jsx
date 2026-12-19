import { useEffect, useState } from 'react';
import { takeFlash } from '../../app/flash.js';
import { goBack, navigate } from '../../app/router.jsx';
import { Card, Chips, ListGroup, ListSkeleton, Message, Row, StatusChip } from '../../components/ui/Bits.jsx';
import { ChevronLeftIcon, CheckIcon, OfflineIcon, PlusIcon, SearchIcon } from '../../components/ui/icons.jsx';
import { darkAction, TabHeader, TabPage } from '../../components/ui/Page.jsx';
import { useToast } from '../../components/ui/ToastHost.jsx';
import { dateShort } from '../../lib/dates.js';
import { num, rupiah } from '../../lib/format.js';
import { errorText } from '../../lib/messages.js';
import { useLoad } from '../../lib/useLoad.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { api } from '../../services/index.js';
import { getSettings } from '../../services/settings.js';
import { chipText, countFilters, filterRows, STATUS_TONE, stockRows } from './lib/status.js';

// Alamat lama (?filter=menipis) -> nama filter di halaman ini.
const FROM_QUERY = { menipis: 'low', hampir: 'near', kedaluwarsa: 'expired', belum: 'unrecorded' };

const ORIGINS = { rekap: { path: '/rekap', label: 'Kembali ke Rekap' }, dasbor: { path: '/dasbor', label: 'Kembali ke Dasbor' } };

const outlineAction =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-[0.875rem] font-semibold hover:border-ink-3';

export async function loadStockRows() {
  const { expDays } = getSettings();
  const [products, batches] = await Promise.all([api.products.list(), api.batches.list({ expDays })]);
  return stockRows(products, batches);
}

function StockTable({ rows }) {
  const open = (row) => navigate(`/stok/${row.product.id}`);
  return (
    <Card className="overflow-hidden">
      <table className="w-full text-left text-[0.875rem]">
        <thead className="bg-sunken text-xs font-semibold text-ink-2">
          <tr>
            <th className="px-4 py-3">Barang</th>
            <th className="px-4 py-3">Kategori</th>
            <th className="px-4 py-3 text-right">Harga jual</th>
            <th className="px-4 py-3 text-right">Stok</th>
            <th className="px-4 py-3">EXP terdekat</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.product.id}
              tabIndex={0}
              onClick={() => open(row)}
              onKeyDown={(event) => event.key === 'Enter' && open(row)}
              className="cursor-pointer border-t border-hairline transition-colors hover:bg-canvas"
            >
              <td className="px-4 py-3 font-medium">{row.product.name}</td>
              <td className="px-4 py-3 text-ink-2">{row.product.category}</td>
              <td className="px-4 py-3 text-right">
                {rupiah(row.product.price)} <span className="text-xs text-ink-3">/{row.product.unit}</span>
              </td>
              <td className="px-4 py-3 text-right">
                <span className="font-semibold">{num(row.product.stock)}</span>{' '}
                <span className="text-xs text-ink-3">{row.product.unit}</span>
              </td>
              <td className="px-4 py-3 text-ink-2">{row.nextExp ? dateShort(row.nextExp) : 'Belum dicatat'}</td>
              <td className="px-4 py-3">
                <StatusChip tone={STATUS_TONE[row.primary]}>{chipText(row)}</StatusChip>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function StockList({ rows }) {
  return (
    <ListGroup label="Saldo stok">
      {rows.map((row) => (
        <Row
          key={row.product.id}
          title={row.product.name}
          sub={`${rupiah(row.product.price)} /${row.product.unit} · stok ${num(row.product.stock)}`}
          chip={<StatusChip tone={STATUS_TONE[row.primary]}>{chipText(row)}</StatusChip>}
          onClick={() => navigate(`/stok/${row.product.id}`)}
        />
      ))}
    </ListGroup>
  );
}

export default function StokPage({ query }) {
  const toast = useToast();
  const isWide = useMediaQuery('(min-width: 768px)');
  const { status, data, error, reload } = useLoad(loadStockRows, []);
  const [filter, setFilter] = useState(FROM_QUERY[query.filter] ?? 'all');
  const [term, setTerm] = useState('');
  const rows = data ?? [];
  const counts = countFilters(rows);

  useEffect(() => {
    const flash = takeFlash();
    if (flash) toast.show({ icon: CheckIcon, title: flash.title, text: flash.text });
  }, [toast]);

  useEffect(() => {
    if (status === 'stale') {
      toast.show({
        icon: OfflineIcon,
        title: 'Koneksi terputus',
        text: 'Stok bisa belum yang terbaru.',
        actionLabel: 'Muat ulang',
        onAction: reload,
      });
    }
  }, [status, toast, reload]);

  const chips = [
    { id: 'all', label: 'Semua', count: counts.all },
    { id: 'low', label: 'Stok menipis', count: counts.low },
    { id: 'near', label: 'Hampir kedaluwarsa', count: counts.near },
    { id: 'expired', label: 'Kedaluwarsa', count: counts.expired },
    { id: 'unrecorded', label: 'EXP belum dicatat', count: counts.unrecorded },
  ];
  const visible = filterRows(rows, filter, term);
  const noStock = rows.every((row) => row.product.stock === 0 && !row.flags.unrecorded);
  const ready = status !== 'loading' && status !== 'error';
  const attention = counts.low + counts.near + counts.expired;

  let content;
  if (status === 'loading') {
    content = <ListSkeleton label="Memuat stok" />;
  } else if (status === 'error') {
    content = (
      <Message title="Stok belum bisa dimuat" text={errorText(error, 'Coba muat ulang sebentar lagi.')} actionLabel="Muat ulang" onAction={reload} />
    );
  } else if (rows.length === 0) {
    content = (
      <Message
        title="Belum ada barang"
        text="Tambah 5 sampai 10 barang yang paling sering dibeli dulu. Sisanya bisa menyusul."
        actionLabel="Tambah barang pertama"
        onAction={() => navigate('/produk/baru')}
      />
    );
  } else if (visible.length === 0) {
    content = (
      <Message
        title={term ? `“${term.trim()}” tidak ada` : 'Tidak ada barang di sini'}
        text="Pilih Semua untuk melihat seluruh barang, atau tambahkan sebagai barang baru."
        actionLabel="Lihat semua"
        onAction={() => { setFilter('all'); setTerm(''); }}
        secondLabel={term ? `Tambah “${term.trim()}”` : undefined}
        onSecond={() => navigate(`/produk/baru?nama=${encodeURIComponent(term.trim())}`)}
      />
    );
  } else {
    content = isWide ? <StockTable rows={visible} /> : <StockList rows={visible} />;
  }

  const origin = ORIGINS[query.from];

  return (
    <TabPage>
      {origin && (
        <button
          type="button"
          onClick={() => goBack(origin.path)}
          className="-mb-1 inline-flex min-h-10 items-center gap-1.5 self-start rounded-lg border border-line bg-surface pr-3.5 pl-2.5 text-[0.875rem] font-semibold hover:border-ink-3"
        >
          <ChevronLeftIcon className="size-5" />
          {origin.label}
        </button>
      )}
      <TabHeader
        title="Stok"
        subtitle={ready && rows.length ? `${rows.length} barang${attention ? `, ${attention} perlu perhatian` : ', semua aman'}` : undefined}
        action={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <button type="button" onClick={() => navigate('/stok/masuk')} className={`${darkAction} col-span-2 justify-center`}>
              <PlusIcon className="size-5" />
              Stok masuk
            </button>
            <button type="button" onClick={() => navigate('/produk/baru')} className={outlineAction}>Tambah barang</button>
            <button type="button" onClick={() => navigate('/stok/cek')} className={outlineAction}>Cek stok fisik</button>
          </div>
        }
      />

      {ready && rows.length > 0 && !noStock && (
        <>
          <label className="flex min-h-12 items-center gap-3 rounded-lg border border-line bg-surface px-3.5 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand lg:max-w-md">
            <SearchIcon className="size-5 text-ink-3" />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              type="search"
              aria-label="Cari barang"
              placeholder="Cari barang"
              className="w-full bg-transparent text-[0.9375rem] outline-none placeholder:text-ink-3"
            />
          </label>
          <Chips items={chips} active={filter} onSelect={setFilter} label="Saring stok" />
        </>
      )}

      {content}
    </TabPage>
  );
}
