import { mainItems, photoItem, activeTabId } from './navItems.js';
import { Link, useLocation } from './router.jsx';

// Empat tab + kamera di tengah (simetris). "Lainnya" ada di pojok kanan atas header (MobileBar).
const items = mainItems;

export default function BottomNav() {
  const { path } = useLocation();
  const activeId = activeTabId(path);
  const PhotoIcon = photoItem.icon;

  const tab = ({ id, label, to, icon: Icon }) => {
    const isActive = id === activeId;
    return (
      <li key={id}>
        <Link
          to={to}
          aria-current={isActive ? 'page' : undefined}
          className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.75rem] ${
            isActive ? 'font-bold text-ink' : 'font-medium text-ink-3'
          }`}
        >
          <span className={`grid h-7 w-14 place-items-center rounded-full transition-colors ${isActive ? 'bg-brand text-on-brand' : ''}`}>
            <Icon className="size-[22px]" />
          </span>
          {label}
        </Link>
      </li>
    );
  };

  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-[1fr_1fr_5rem_1fr_1fr]">
        {items.slice(0, 2).map(tab)}
        {/* Kamera: terpisah dari tab, menonjol di tengah. */}
        <li>
          <Link to={photoItem.to} aria-label={photoItem.label} className="flex min-h-16 flex-col items-center justify-end gap-0.5 pb-2 text-[0.75rem] font-medium text-ink-3">
            <span className="-mt-7 grid size-14 place-items-center rounded-full bg-brand text-on-brand shadow-float ring-4 ring-surface">
              <PhotoIcon className="size-7" />
            </span>
            {photoItem.short}
          </Link>
        </li>
        {items.slice(2).map(tab)}
      </ul>
    </nav>
  );
}
