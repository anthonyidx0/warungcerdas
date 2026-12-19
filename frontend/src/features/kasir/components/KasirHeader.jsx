import { USE_MOCK } from '../../../services/config.js';
import { dateText, rupiah } from '../lib/format.js';

export default function KasirHeader({ summary }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div>
        <h1 className="text-[1.625rem]/[2rem] font-bold tracking-[-0.02em]">Kasir</h1>
        <p className="text-[0.8125rem] text-ink-3">{dateText()}{USE_MOCK && ' · Data simulasi'}</p>
      </div>
      {summary && (
        <p className="text-[0.8125rem] text-ink-2">
          Hari ini <span className="font-semibold text-ink">{summary.count} transaksi</span> ·{' '}
          <span className="font-bold text-ink">{rupiah(summary.total)}</span>
        </p>
      )}
    </header>
  );
}
