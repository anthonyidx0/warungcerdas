import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Muat data satu kali dan bisa diulang.
 * status: loading (belum ada data) | ready | refreshing | stale (muat ulang gagal, data lama dipakai) | error
 * Balasan lama tidak boleh menimpa balasan baru.
 */
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const sequence = useRef(0);

  const run = useCallback(async () => {
    const id = ++sequence.current;
    setState((s) => ({ ...s, status: s.data ? 'refreshing' : 'loading', error: null }));
    try {
      const data = await loader();
      if (id === sequence.current) setState({ status: 'ready', data, error: null });
    } catch (error) {
      if (id === sequence.current) setState((s) => ({ status: s.data ? 'stale' : 'error', data: s.data, error }));
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    run();
    return () => { sequence.current += 1; };
  }, [run]);

  return { ...state, reload: run };
}
