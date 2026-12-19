import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../../services/index.js';

export function useProducts() {
  const [state, setState] = useState({ status: 'loading', products: [], summary: null, stale: false });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    setState((s) => (s.status === 'error' ? { ...s, status: 'loading' } : s));
    const [list, summary] = await Promise.allSettled([api.products.list(), api.transactions.summaryToday()]);
    if (request !== latest.current) return null; // balasan lama tidak boleh menimpa yang baru
    setState((s) => ({
      status: list.status === 'fulfilled' ? 'ready' : s.status === 'ready' ? 'ready' : 'error',
      products: list.status === 'fulfilled' ? list.value : s.products,
      summary: summary.status === 'fulfilled' ? summary.value : s.summary,
      stale: list.status === 'rejected' && s.status === 'ready',
    }));
    return list.status === 'fulfilled' ? list.value : null;
  }, []);

  // Bangunkan server (cold start, batas 30 detik) sebelum memuat katalog.
  useEffect(() => { Promise.resolve(api.auth?.wake?.()).catch(() => {}).then(reload); }, [reload]);

  return { ...state, reload };
}
