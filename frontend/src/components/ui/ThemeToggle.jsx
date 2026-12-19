import { useState } from 'react';
import { setTheme } from '../../lib/theme.js';
import { MoonIcon, SunIcon } from './icons.jsx';

const isDark = () => document.documentElement.dataset.theme === 'dark';

export default function ThemeToggle({ className = '' }) {
  const [dark, setDark] = useState(isDark);

  function toggle() {
    setTheme(dark ? 'light' : 'dark');
    setDark(!dark);
  }

  return (
    <button
      type="button"
      data-no-feedback
      onClick={toggle}
      aria-label={dark ? 'Pakai tema terang' : 'Pakai tema gelap'}
      title={dark ? 'Tema terang' : 'Tema gelap'}
      className={`grid size-10 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-sunken hover:text-ink ${className}`}
    >
      {dark ? <SunIcon className="size-5" /> : <MoonIcon className="size-5" />}
    </button>
  );
}
