import { useState } from 'react';
import { dateShort, isoFrom, monthGrid, monthTitle, todayIso } from '../../lib/dates.js';
import Button from './Button.jsx';
import { ChevronLeftIcon, ChevronRightIcon } from './icons.jsx';
import Sheet from './Sheet.jsx';

const WEEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export default function DatePickerSheet({ value, onPick, onClose, noneLabel, title }) {
  const today = todayIso();
  const start = value ?? today;
  const [view, setView] = useState({ year: Number(start.slice(0, 4)), month: Number(start.slice(5, 7)) - 1 });
  const [picked, setPicked] = useState(value);

  const shift = (delta) => setView(({ year, month }) => {
    const d = new Date(Date.UTC(year, month + delta, 1));
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
  });

  return (
    <Sheet label={title ?? 'Pilih tanggal'} onClose={onClose}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[1.0625rem] font-semibold">{monthTitle(view.year, view.month)}</h2>
        <div className="flex gap-1">
          <button type="button" aria-label="Bulan sebelumnya" onClick={() => shift(-1)} className="grid size-10 place-items-center rounded-full"><ChevronLeftIcon /></button>
          <button type="button" aria-label="Bulan berikutnya" onClick={() => shift(1)} className="grid size-10 place-items-center rounded-full"><ChevronRightIcon /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-ink-3">
        {WEEK.map((d) => <span key={d} className="py-1">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 text-center">
        {monthGrid(view.year, view.month).map((day, i) => {
          if (!day) return <span key={i} />;
          const iso = isoFrom(view.year, view.month, day);
          const selected = iso === picked;
          return (
            <button key={i} type="button" aria-pressed={selected} aria-label={dateShort(iso)} onClick={() => setPicked(iso)}
              className={`mx-auto my-0.5 grid size-10 place-items-center rounded-full text-[0.8125rem] ${selected ? 'bg-ink font-semibold text-canvas' : iso === today ? 'border border-line' : ''}`}>
              {day}
            </button>
          );
        })}
      </div>
      <div className="mt-3 space-y-2">
        <Button disabled={!picked} onClick={() => onPick(picked)}>{picked ? `Pakai ${dateShort(picked)}` : 'Pilih tanggal dulu'}</Button>
        {noneLabel && <Button variant="outline" onClick={() => onPick(null)}>{noneLabel}</Button>}
      </div>
    </Sheet>
  );
}
