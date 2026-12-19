// Menghitung permintaan ke server yang sedang berjalan.
// Dipakai bilah loading di atas layar, supaya setiap tombol yang memanggil server terlihat "bekerja".

let pending = 0;
const listeners = new Set();

const notify = () => listeners.forEach((listener) => listener());

export function requestStarted() {
  pending += 1;
  notify();
}

export function requestFinished() {
  pending = Math.max(0, pending - 1);
  notify();
}

export function subscribeActivity(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getPendingRequests = () => pending;
