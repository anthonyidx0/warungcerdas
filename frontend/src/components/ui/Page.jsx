import { goBack } from '../../app/router.jsx';
import { ArrowRightIcon, ChevronLeftIcon } from './icons.jsx';

export function TabHeader({ title, subtitle, eyebrow, action }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[1.625rem]/[2rem] font-bold tracking-[-0.02em]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-xl text-[0.875rem] text-ink-3">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function SubHeader({ title, back, right }) {
  return (
    <header className="flex min-h-14 items-center gap-3">
      <button
        type="button"
        aria-label="Kembali"
        onClick={() => goBack(back)}
        className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface hover:border-ink-3"
      >
        <ChevronLeftIcon className="size-5" />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-[1.25rem] font-bold tracking-[-0.02em] lg:text-[1.375rem]">{title}</h1>
      {right}
    </header>
  );
}

export const darkAction =
  'inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-[0.875rem] font-semibold text-on-brand transition-colors hover:bg-brand-press active:scale-[0.98]';

export function LinkTile({ title, text, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border border-hairline bg-surface p-4 text-left transition-colors hover:border-line"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] font-bold">{title}</span>
        {text && <span className="block text-[0.8125rem] text-ink-3">{text}</span>}
      </span>
      <ArrowRightIcon className="size-5 shrink-0 text-ink-3" />
    </button>
  );
}

export function TabPage({ children }) {
  return (
    <main className="mx-auto max-w-6xl animate-page space-y-4 px-4 pt-5 pb-28 lg:px-8 lg:pt-8 lg:pb-12">
      {children}
    </main>
  );
}

export function SubPage({ children, withBar = false, wide = false }) {
  return (
    <main
      className={`mx-auto animate-page space-y-4 px-4 pt-4 lg:px-8 lg:pt-8 ${wide ? 'max-w-6xl' : 'max-w-3xl'} ${
        withBar ? 'pb-64 lg:pb-40' : 'pb-28 lg:pb-14'
      }`}
    >
      {children}
    </main>
  );
}

export function BottomBar({ children, wide = false }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 border-t border-hairline bg-surface lg:bottom-0 lg:left-60">
      <div className={`mx-auto space-y-2 px-4 py-3 lg:px-8 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
        {children}
      </div>
    </div>
  );
}
