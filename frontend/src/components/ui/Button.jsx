const VARIANTS = {
  primary: 'bg-brand text-on-brand hover:bg-brand-press active:bg-brand-press',
  dark: 'bg-ink text-canvas hover:bg-ink-2 active:bg-ink-2',
  outline: 'border border-line bg-surface text-ink hover:border-ink-3',
  soft: 'bg-sunken text-ink hover:bg-hairline',
  danger: 'border border-ink bg-surface text-ink hover:bg-sunken',
};

export default function Button({
  variant = 'primary',
  busy = false,
  busyLabel = 'Menyimpan...',
  block = true,
  disabled,
  className = '',
  children,
  ...props
}) {
  const isOff = busy || disabled;
  const look = isOff ? 'bg-sunken text-ink-3 shadow-none' : VARIANTS[variant];
  const width = block ? 'w-full' : 'w-auto';

  return (
    <button
      type="button"
      {...props}
      disabled={isOff}
      aria-busy={busy}
      className={`inline-flex min-h-12 ${width} items-center justify-center gap-2 rounded-lg px-5 text-[0.9375rem] font-semibold transition active:scale-[0.98] ${look} ${className}`}
    >
      {busy && <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {busy ? busyLabel : children}
    </button>
  );
}
