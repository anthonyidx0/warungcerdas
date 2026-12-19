import { useCallback, useMemo, useRef, useState } from 'react';
import { EMPTY_CART, loadCart, saveCart } from '../lib/cartStorage.js';

const EMPTY = EMPTY_CART;
const load = loadCart;

// Keranjang disimpan di perangkat agar tidak hilang saat gagal simpan atau halaman dimuat ulang.
export function useCart() {
  const [cart, setCart] = useState(load);
  const current = useRef(cart);
  const locked = useRef(false);

  const commit = useCallback((next) => {
    current.current = next;
    saveCart(next);
    setCart(next);
  }, []);

  const actions = useMemo(() => ({
    get: () => current.current,
    update(change) {
      if (locked.current) return;
      const lines = change(current.current.lines);
      commit({ lines, key: lines.length ? current.current.key : null });
    },
    setKey: (key) => commit({ ...current.current, key }),
    clear: () => commit(EMPTY),
    lock: (value) => { locked.current = value; },
  }), [commit]);

  return { ...cart, ...actions };
}
