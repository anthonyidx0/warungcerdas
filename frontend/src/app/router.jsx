import { useMemo, useSyncExternalStore } from 'react';
import { msSincePress } from '../lib/clickFeedback.js';
import { parseLocation } from './routing.js';

const subscribe = (callback) => {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
};
const read = () => window.location.hash.slice(1) || '/';

// Router berbasis hash (#/stok). Tidak perlu pengaturan server dan aman dibuka dari alamat mana pun.
export function useLocation() {
  const raw = useSyncExternalStore(subscribe, read, () => '/');
  return useMemo(() => parseLocation(raw), [raw]);
}

// Bila perpindahan dipicu langsung oleh ketukan tombol, tunggu sebentar agar lingkaran putar di tombol itu
// sempat terlihat sebelum halaman berganti. Perpindahan setelah proses lain (misalnya sehabis menyimpan) tidak ditunda.
const RING_MS = 450;
const PRESS_WINDOW_MS = 150;

// Menandai bahwa pengguna sudah berpindah halaman di dalam aplikasi, jadi "kembali" aman memakai riwayat browser.
let hasInternalHistory = false;
window.addEventListener('hashchange', () => {
  hasInternalHistory = true;
});

function afterPress(go) {
  const sincePress = msSincePress();
  if (sincePress < PRESS_WINDOW_MS) setTimeout(go, RING_MS - sincePress);
  else go();
}

export function navigate(to, { replace = false } = {}) {
  afterPress(() => {
    if (replace) window.location.replace(`#${to}`);
    else window.location.hash = to;
  });
}

// Kembali ke halaman sebelumnya. Bila halaman ini dibuka langsung (tanpa riwayat), pindah ke `fallback`.
export function goBack(fallback = '/') {
  afterPress(() => {
    if (hasInternalHistory) window.history.back();
    else window.location.hash = fallback;
  });
}

export function Link({ to, replace = false, children, ...props }) {
  function handleClick(event) {
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0;
    if (modified) return; // buka di tab baru: biarkan browser
    event.preventDefault();
    navigate(to, { replace });
  }

  return (
    <a href={`#${to}`} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}
