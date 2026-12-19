const KEY = 'wc_token';

export const getToken = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};
export const setToken = (token) => {
  try { localStorage.setItem(KEY, token); } catch { /* penyimpanan diblokir */ }
};
export const clearToken = () => {
  try { localStorage.removeItem(KEY); } catch { /* penyimpanan diblokir */ }
};

export const emitUnauthorized = () => globalThis.dispatchEvent?.(new Event('wc:unauthorized'));
export function onUnauthorized(handler) {
  globalThis.addEventListener('wc:unauthorized', handler);
  return () => globalThis.removeEventListener('wc:unauthorized', handler);
}
