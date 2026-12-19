const KEY = 'wc_theme';

export const THEMES = [
  { id: 'auto', label: 'Otomatis' },
  { id: 'light', label: 'Terang' },
  { id: 'dark', label: 'Gelap' },
];

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function getTheme() {
  try {
    return localStorage.getItem(KEY) || 'auto';
  } catch {
    return 'auto';
  }
}

function apply(choice) {
  const dark = choice === 'dark' || (choice === 'auto' && query?.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#121212' : '#F7F6F2');
}

export function setTheme(choice) {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    // penyimpanan penuh atau diblokir: tema tetap berlaku sampai halaman ditutup
  }
  apply(choice);
}

// Mode Otomatis ikut berubah saat pengaturan HP/laptop berganti.
query?.addEventListener('change', () => getTheme() === 'auto' && apply('auto'));
