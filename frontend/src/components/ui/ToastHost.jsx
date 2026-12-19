import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Toast from './Toast.jsx';

const ToastContext = createContext({ show: () => {}, hide: () => {} });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const hide = useCallback(() => { clearTimeout(timer.current); setToast(null); }, []);
  const show = useCallback((next, { ms = 4500 } = {}) => {
    clearTimeout(timer.current);
    setToast(next);
    // Toast yang punya tombol aksi (Coba lagi) tidak hilang sendiri.
    if (!next.actionLabel) timer.current = setTimeout(() => setToast(null), ms);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const value = useMemo(() => ({ show, hide }), [show, hide]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 mx-auto max-w-md px-3 lg:bottom-6">
          <div className="pointer-events-auto"><Toast {...toast} /></div>
        </div>
      )}
    </ToastContext.Provider>
  );
}
