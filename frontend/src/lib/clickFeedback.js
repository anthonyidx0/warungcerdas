import { getPendingRequests } from './activity.js';

// Setiap tombol atau tautan yang ditekan menampilkan lingkaran putar (ring) di tengahnya,
// supaya pengguna tahu tekanannya diterima. Putaran berhenti bila sudah lewat MIN_MS dan tidak ada permintaan ke server
// yang masih berjalan, atau paling lama MAX_MS.
const MIN_MS = 550;
const MAX_MS = 8000;
const TARGETS = 'button, a[href], [role="button"]';

// Kapan tombol terakhir ditekan (ms sejak epoch). Dipakai router agar perpindahan halaman menunggu putaran terlihat.
let lastPressAt = 0;
export const msSincePress = () => Date.now() - lastPressAt;

function shouldSkip(element) {
  return (
    !element ||
    element.disabled ||
    element.hasAttribute('data-loading') ||
    element.getAttribute('aria-busy') === 'true' || // tombol ini sudah punya putaran sendiri
    // Kontrol input cepat (kartu barang, tombol +/-, angka timbangan) memberi umpan balik langsung lewat angka,
    // sehingga putaran justru akan memperlambat kasir.
    element.closest('[data-no-feedback]')
  );
}

function onClick(event) {
  const element = event.target.closest?.(TARGETS);
  if (shouldSkip(element)) return;

  lastPressAt = Date.now();
  element.style.setProperty('--ring-color', getComputedStyle(element).color);
  element.setAttribute('data-loading', '');

  const startedAt = Date.now();
  const timer = setInterval(() => {
    const elapsed = Date.now() - startedAt;
    const idle = getPendingRequests() === 0;
    if ((elapsed >= MIN_MS && idle) || elapsed >= MAX_MS || !element.isConnected) {
      clearInterval(timer);
      element.removeAttribute('data-loading');
      element.style.removeProperty('--ring-color');
    }
  }, 100);
}

export function installClickFeedback() {
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
