const KEY = 'wc_prefs';

export const FONT_SCALES = [
  { value: 90, label: 'Kecil' },
  { value: 100, label: 'Normal' },
  { value: 112, label: 'Besar' },
  { value: 125, label: 'Sangat besar' },
];

const DEFAULTS = {
  storeName: 'Toko Dede',
  receiptNote: 'Terima kasih sudah berbelanja',
  fontScale: 100,
  reduceMotion: false,
};

export function getPrefs() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function applyPrefs(prefs = getPrefs()) {
  const root = document.documentElement;
  root.style.fontSize = `${prefs.fontScale}%`;
  root.dataset.motion = prefs.reduceMotion ? 'reduced' : 'full';
}

export function setPrefs(patch) {
  const next = { ...getPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Penyimpanan penuh atau dimatikan: pengaturan tetap berlaku sampai halaman ditutup.
  }
  applyPrefs(next);
  return next;
}

export function resetPrefs() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // diabaikan
  }
  applyPrefs({ ...DEFAULTS });
  return { ...DEFAULTS };
}
