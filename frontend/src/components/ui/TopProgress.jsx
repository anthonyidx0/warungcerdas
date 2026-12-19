import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation } from '../../app/router.jsx';
import { getPendingRequests, subscribeActivity } from '../../lib/activity.js';

// Lama bilah tampil setiap kali pindah halaman, supaya perpindahan terasa merespons.
const ROUTE_FLASH_MS = 450;

export default function TopProgress({ active = false }) {
  const requests = useSyncExternalStore(subscribeActivity, getPendingRequests, () => 0);
  const { path } = useLocation();
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    setChanging(true);
    const timer = setTimeout(() => setChanging(false), ROUTE_FLASH_MS);
    return () => clearTimeout(timer);
  }, [path]);

  const visible = active || changing || requests > 0;

  return (
    <div
      role="progressbar"
      aria-label="Memuat"
      aria-hidden={!visible}
      className={`pointer-events-none fixed inset-x-0 top-0 z-[60] h-1 overflow-hidden transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}
    >
      <div className="h-full w-2/5 animate-slide rounded-full bg-brand" />
    </div>
  );
}
