import { addQty } from './cart.js';

// Keranjang disimpan di perangkat agar tidak hilang saat gagal simpan atau halaman dimuat ulang.
export const STORAGE_KEY = 'wc_cart';
export const EMPTY_CART = { lines: [], key: null };

export function loadCart() {
  try {
    const cart = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const valid = Array.isArray(cart?.lines) && cart.lines.every((l) => l.productId && l.qty > 0 && l.unitPrice >= 0);
    return valid ? cart : EMPTY_CART;
  } catch {
    return EMPTY_CART;
  }
}

export function saveCart(cart) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); return true; } catch { return false; }
}

export function appendToCart(items) {
  const cart = loadCart();
  const lines = items.reduce((next, { product, qty }) => addQty(next, product, qty), cart.lines);
  return saveCart({ lines, key: cart.key });
}
