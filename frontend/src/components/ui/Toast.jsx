export default function Toast({ icon: Icon, title, text, actionLabel, onAction }) {
  return (
    <div role="status" className="flex animate-rise items-center gap-3 rounded-lg bg-ink px-4 py-3 text-canvas shadow-float">
      {Icon && (
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-canvas/15">
          <Icon className="size-5 text-brand" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[0.875rem] font-bold">{title}</p>
        {text && <p className="text-xs text-canvas/75">{text}</p>}
      </div>
      {actionLabel && (
        <button type="button" onClick={onAction} className="min-h-10 rounded-lg bg-brand px-4 text-[0.8125rem] font-bold text-on-brand">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
