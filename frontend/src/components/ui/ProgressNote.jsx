import { useEffect, useState } from 'react';

// tone="night": untuk latar gelap tetap (splash).
export default function ProgressNote({ title, stages = [], expected = 30, className = '', tone = 'normal' }) {
  const night = tone === 'night';
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const stage = [...stages].reverse().find((s) => seconds >= s.at);
  const percent = Math.min(95, Math.round((seconds / expected) * 100));

  return (
    <div role="status" aria-live="polite" className={`space-y-3 rounded-lg border p-4 ${night ? 'border-white/15 bg-white/8 text-white' : 'border-hairline bg-sunken/50'} ${className}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={`size-5 shrink-0 animate-spin rounded-full border-[2.5px] ${night ? 'border-white' : 'border-ink'} border-r-transparent`} />
        <p className="min-w-0 flex-1 text-[0.875rem] font-semibold">{title}</p>
        <span className={`text-[0.8125rem] ${night ? 'text-white/70' : 'text-ink-3'}`}>{seconds} dtk</span>
      </div>
      <div className={`h-1.5 overflow-hidden rounded-full ${night ? 'bg-white/18' : 'bg-hairline'}`}>
        <div className="h-full rounded-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: `${Math.max(percent, 4)}%` }} />
      </div>
      {stage && <p className={`text-[0.8125rem] ${night ? 'text-white/80' : 'text-ink-2'}`}>{stage.text}</p>}
    </div>
  );
}
