import { useState } from 'react';
import { groupByCategory } from '../../lib/group.js';
import Button from './Button.jsx';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, SearchIcon } from './icons.jsx';
import Sheet from './Sheet.jsx';

const chipTones = {
  danger: 'bg-ink text-canvas',
  warn: 'bg-brand-soft text-warn ring-1 ring-inset ring-brand/60',
  ok: 'bg-sunken text-ink-2',
  muted: 'bg-sunken text-ink-3',
};

export const StatusChip = ({ tone = 'muted', children }) => (
  <span className={`inline-flex shrink-0 items-center self-center rounded-md px-2 py-0.5 text-[0.75rem]/[1rem] font-semibold ${chipTones[tone]}`}>
    {children}
  </span>
);

export function Monogram({ name, className = 'size-10 text-sm' }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-lg bg-sunken font-bold text-ink-2 ${className}`}>
      {letters}
    </span>
  );
}

export function Chips({ items, active, onSelect, label, className = '' }) {
  return (
    <div role="group" aria-label={label} data-no-feedback className={`-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 ${className}`}>
      {items.map(({ id, label: text, count }) => (
        <button
          key={id}
          type="button"
          aria-pressed={active === id}
          onClick={() => onSelect(id)}
          className={`min-h-10 shrink-0 rounded-lg px-3.5 text-[0.8125rem] font-semibold transition-colors ${
            active === id ? 'border border-brand bg-brand text-on-brand' : 'border border-line bg-surface text-ink-2 hover:border-ink-3 hover:bg-sunken'
          }`}
        >
          {text}
          {count !== undefined && <span className="ml-1.5 font-medium opacity-60">{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented({ items, active, onSelect, label }) {
  return (
    <div
      role="group"
      aria-label={label}
      data-no-feedback
      className="grid rounded-lg bg-sunken p-1"
      style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}
    >
      {items.map(({ id, label: text }) => (
        <button
          key={id}
          type="button"
          aria-pressed={active === id}
          onClick={() => onSelect(id)}
          className={`min-h-10 rounded-lg px-3 text-[0.8125rem] font-bold transition-colors ${
            active === id ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Card({ as: Tag = 'section', className = '', children, ...props }) {
  return (
    <Tag className={`rounded-lg border border-hairline bg-surface shadow-card ${className}`} {...props}>
      {children}
    </Tag>
  );
}

export function Stat({ label, value, sub, tone = 'plain', onClick, active = false }) {
  const tones = { plain: 'bg-surface border-hairline', warn: 'bg-warn-bg border-transparent', danger: 'bg-danger-bg border-transparent' };
  const body = (
    <>
      <span className="block text-[0.8125rem] font-medium text-ink-2">{label}</span>
      <span className="mt-0.5 block text-[1.5rem]/[1.875rem] font-bold tracking-[-0.02em]">{value}</span>
      {sub && <span className="block text-xs text-ink-3">{sub}</span>}
    </>
  );
  const cls = `block w-full rounded-lg border p-3.5 text-left ${tones[tone]} ${active ? 'ring-2 ring-ink' : ''}`;
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={active} className={cls}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export const ListGroup = ({ children, label, className = '' }) => (
  <ul aria-label={label} className={`overflow-hidden rounded-lg border border-hairline bg-surface shadow-card ${className}`}>
    {children}
  </ul>
);

export function Row({ title, sub, right, rightSub, chip, onClick, lead }) {
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[0.9375rem]/[1.25rem] font-medium">{title}</span>
        {sub && <span className="mt-0.5 block truncate text-[0.8125rem]/[1.125rem] text-ink-3">{sub}</span>}
      </span>
      {chip}
      {right !== undefined && (
        <span className="text-right">
          <span className="block text-[0.9375rem]/[1.25rem] font-semibold">{right}</span>
          {rightSub && <span className="block text-xs text-ink-3">{rightSub}</span>}
        </span>
      )}
      {onClick && <ChevronRightIcon className="row-chevron size-4 shrink-0 text-ink-3" />}
    </>
  );
  const cls = 'flex min-h-[3.75rem] w-full items-center gap-3 border-b border-hairline px-4 py-3 last:border-0';
  return (
    <li>
      {onClick ? (
        <button type="button" data-ring="end" onClick={onClick} className={`${cls} transition-colors hover:bg-sunken/70 active:bg-sunken`}>{body}</button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

export const Skeleton = ({ className = 'h-16' }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-lg bg-sunken ${className}`} />
);

export function ListSkeleton({ rows = 6, label = 'Memuat' }) {
  return (
    <div role="status" aria-label={label} className="space-y-2">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-16" />)}
    </div>
  );
}

export function Message({ title, text, actionLabel, onAction, secondLabel, onSecond }) {
  return (
    <section className="mx-auto max-w-sm space-y-3 rounded-lg border border-dashed border-line bg-surface px-6 py-10 text-center">
      <h2 className="text-lg font-bold">{title}</h2>
      {text && <p className="text-[0.9375rem] text-ink-2">{text}</p>}
      <div className="space-y-2 pt-1">
        {actionLabel && <Button variant="dark" onClick={onAction}>{actionLabel}</Button>}
        {secondLabel && <Button variant="outline" onClick={onSecond}>{secondLabel}</Button>}
      </div>
    </section>
  );
}

export function PickerSheet({ title, options, value, onPick, onClose, footer = null }) {
  const [term, setTerm] = useState('');
  const searchable = options.length > 10;
  const query = term.trim().toLowerCase();
  const shown = query ? options.filter((o) => o.label.toLowerCase().includes(query)) : options;
  const grouped = shown.some((o) => o.group);
  const sections = grouped
    ? groupByCategory(shown, (o) => o.group)
    : [{ category: null, items: shown }];

  return (
    <Sheet label={title} onClose={onClose}>
      <h2 className="mb-2 text-lg font-bold">{title}</h2>
      {searchable && (
        <label className="mb-2 flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-3 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand">
          <SearchIcon className="size-5 text-ink-3" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            type="search"
            aria-label={`Cari ${title.toLowerCase()}`}
            placeholder="Cari nama"
            className="w-full bg-transparent text-[0.9375rem] outline-none placeholder:text-ink-3"
          />
        </label>
      )}
      <div className="max-h-[60dvh] overflow-y-auto">
        {sections.map(({ category, items }) => (
          <section key={category ?? 'semua'}>
            {category && <h3 className="sticky top-0 bg-surface py-1.5 text-[0.75rem] font-semibold text-ink-3">{category}</h3>}
            <ul>
              {items.map((o) => (
                <li key={o.value}>
                  <button
                    type="button"
                    onClick={() => onPick(o.value)}
                    aria-pressed={o.value === value}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border-b border-hairline px-2 py-3 text-left text-[0.9375rem] transition-colors last:border-0 hover:bg-sunken/70"
                  >
                    <span>
                      <span className={o.value === value ? 'font-bold' : ''}>{o.label}</span>
                      {o.sub && <span className="block text-xs text-ink-3">{o.sub}</span>}
                    </span>
                    {o.value === value && <CheckIcon className="size-5 text-ink" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!shown.length && <p className="py-4 text-center text-[0.8125rem] text-ink-3">Tidak ada yang cocok.</p>}
      </div>
      {footer && <div className="mt-3">{footer}</div>}
    </Sheet>
  );
}

/**
 * Favorit dan Semua tetap berupa tombol; semua kategori ada di balik satu tombol "Kategori" yang membuka daftar.
 * Jadi tidak ada yang perlu digeser ke samping. Id kategori diawali "cat:".
 */
export function CategoryChips({ chips, active, onSelect }) {
  const [picking, setPicking] = useState(false);
  const fixed = chips.filter((c) => !c.id.startsWith('cat:'));
  const categories = chips.filter((c) => c.id.startsWith('cat:'));
  const chosen = categories.find((c) => c.id === active);
  const pill = (on) => `flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-4 text-[0.8125rem] font-semibold ${on ? 'bg-ink text-canvas' : 'border border-hairline bg-surface'}`;
  return (
    <>
      <div role="group" aria-label="Pilih kategori" data-no-feedback className="grid grid-cols-[auto_auto_minmax(0,1fr)] gap-2 sm:flex">
        {fixed.map(({ id, label, count }) => (
          <button key={id} type="button" aria-pressed={active === id} onClick={() => onSelect(id)} className={pill(active === id)}>
            {label}{count !== undefined && <span className="font-medium opacity-60">{count}</span>}
          </button>
        ))}
        {categories.length > 0 && (
          <button type="button" aria-haspopup="dialog" aria-pressed={Boolean(chosen)} onClick={() => setPicking(true)} className={pill(Boolean(chosen))}>
            <span className="truncate">{chosen ? chosen.label : 'Kategori'}</span>
            <ChevronDownIcon className="size-4 shrink-0" />
          </button>
        )}
      </div>
      {picking && (
        <PickerSheet title="Kategori" value={chosen?.id ?? ''}
          options={categories.map((c) => ({ value: c.id, label: c.label, sub: c.count !== undefined ? `${c.count} barang` : undefined }))}
          onClose={() => setPicking(false)} onPick={(id) => { onSelect(id); setPicking(false); }} />
      )}
    </>
  );
}
