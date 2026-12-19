import { useId } from 'react';
import { AlertIcon, ChevronDownIcon } from './icons.jsx';

export const inputClass = (error) =>
  `min-h-12 w-full rounded-lg border bg-surface px-4 text-[0.9375rem] outline-none transition-colors focus:border-brand disabled:bg-sunken disabled:text-ink-2 ${
    error ? 'border-danger-line' : 'border-line'
  }`;

export function Field({ label, hint, error, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[0.8125rem] font-medium text-ink-2">{label}</label>
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-danger">{error}</p> : hint && <p className="mt-1.5 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

export function TextField({ label, hint, error, suffix, ...input }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <div className="relative">
        <input
          id={id}
          aria-invalid={Boolean(error)}
          {...input}
          className={`${inputClass(error)} ${suffix ? 'pr-16' : ''} placeholder:text-ink-3`}
        />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-[0.8125rem] font-medium text-ink-3">{suffix}</span>}
      </div>
    </Field>
  );
}

export function PickerField({ label, value, placeholder, hint, error, onClick, disabled }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <button
        id={id}
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-invalid={Boolean(error)}
        className={`${inputClass(error)} flex items-center justify-between text-left`}
      >
        <span className={value ? '' : 'text-ink-3'}>{value || placeholder}</span>
        <ChevronDownIcon className="size-4 text-ink-3" />
      </button>
    </Field>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }) {
  return (
    <div data-no-feedback className="flex items-center justify-between gap-4">
      <div>
        <p className="text-[0.9375rem] font-semibold">{label}</p>
        {hint && <p className="text-xs text-ink-3">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${checked ? 'bg-brand' : 'bg-line'}`}
      >
        <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${checked ? 'left-7' : 'left-1'}`} />
      </button>
    </div>
  );
}

const tones = {
  warn: 'bg-brand-soft text-warn',
  danger: 'border-l-4 border-ink bg-danger-bg text-ink',
  info: 'bg-sunken text-ink-2',
  ok: 'bg-sunken text-ink',
};

export function Notice({ tone = 'warn', icon = true, children, role }) {
  return (
    <p role={role ?? (tone === 'danger' ? 'alert' : 'status')} className={`flex gap-2 rounded-lg p-3.5 text-[0.8125rem] ${tones[tone]}`}>
      {icon && tone !== 'info' && tone !== 'ok' && <AlertIcon className="size-4 shrink-0" />}
      <span>{children}</span>
    </p>
  );
}
