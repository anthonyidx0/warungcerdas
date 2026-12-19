import Logo from '../components/ui/Logo.jsx';
import ThemeToggle from '../components/ui/ThemeToggle.jsx';
import { GridIcon } from '../components/ui/icons.jsx';
import { moreItem, activeTabId } from './navItems.js';
import { Link, useLocation } from './router.jsx';

export default function MobileBar() {
  const { path } = useLocation();
  const moreActive = activeTabId(path) === moreItem.id;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-hairline bg-surface/95 px-4 backdrop-blur lg:hidden">
      <Link to="/" className="flex items-center gap-2">
        <Logo className="size-8 text-ink" />
        <span className="text-[1.0625rem] font-bold tracking-[-0.02em]">WarungCerdas</span>
      </Link>
      <div className="-mr-2 flex items-center">
        <ThemeToggle />
        <Link to={moreItem.to} aria-label={moreItem.label} aria-current={moreActive ? 'page' : undefined}
          className={`grid size-10 place-items-center rounded-lg ${moreActive ? 'bg-brand text-on-brand' : 'text-ink-2 hover:bg-sunken'}`}>
          <GridIcon className="size-5" />
        </Link>
      </div>
    </header>
  );
}
