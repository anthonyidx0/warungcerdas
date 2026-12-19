import Logo from '../components/ui/Logo.jsx';
import ThemeToggle from '../components/ui/ThemeToggle.jsx';
import { LogoutIcon } from '../components/ui/icons.jsx';
import { extraItems, mainItems, photoItem, activeSideId } from './navItems.js';
import { Link, useLocation } from './router.jsx';

function NavLink({ item, activeId }) {
  const { label, to, icon: Icon } = item;
  const isActive = item.id === activeId;
  return (
    <Link
      to={to}
      aria-current={isActive ? 'page' : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] transition-colors duration-150 ${
        isActive ? 'bg-brand font-semibold text-on-brand' : 'font-medium text-ink-2 hover:bg-sunken hover:text-ink'
      }`}
    >
      <Icon className="size-5" />
      {label}
    </Link>
  );
}

function NavGroup({ title, items, activeId }) {
  return (
    <div className="space-y-1">
      <p className="px-3 pb-1 text-[0.75rem] font-medium text-ink-3">{title}</p>
      {items.map((item) => <NavLink key={item.id} item={item} activeId={activeId} />)}
    </div>
  );
}

export default function SideNav({ onLogout }) {
  const { path } = useLocation();
  const activeId = activeSideId(path);

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-hairline bg-surface px-3 py-5 lg:flex">
      <Link to="/" className="mb-7 flex items-center gap-2.5 px-3">
        <Logo className="size-8 text-ink" />
        <span className="text-[1.0625rem] font-bold tracking-[-0.02em]">WarungCerdas</span>
      </Link>

      <nav aria-label="Menu utama" className="flex flex-1 flex-col gap-6">
        <NavGroup title="Menu" items={[...mainItems, photoItem]} activeId={activeId} />
        <NavGroup title="Lainnya" items={extraItems} activeId={activeId} />
      </nav>

      <div className="space-y-3 border-t border-hairline pt-4">
        <div className="flex items-center gap-3 px-1">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-[0.9375rem] font-bold text-on-brand">P</span>
          <div className="min-w-0">
            <p className="truncate text-[0.875rem] font-semibold">Pak Dede</p>
            <p className="truncate text-xs text-ink-3">Toko Dede</p>
          </div>
        </div>
        <div className="flex gap-2">
          <ThemeToggle className="border border-hairline" />
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-hairline text-[0.875rem] font-medium text-ink-2 hover:bg-sunken hover:text-ink"
          >
            <LogoutIcon className="size-5" />
            Keluar
          </button>
        </div>
      </div>
    </aside>
  );
}
