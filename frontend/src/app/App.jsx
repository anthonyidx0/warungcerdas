import { Suspense, useCallback, useEffect, useState } from 'react';
import { Message } from '../components/ui/Bits.jsx';
import PageLoading from '../components/ui/PageLoading.jsx';
import { ToastProvider } from '../components/ui/ToastHost.jsx';
import TopProgress from '../components/ui/TopProgress.jsx';
import LoginPage from '../features/auth/LoginPage.jsx';
import { api } from '../services/index.js';
import { clearToken, getToken, onUnauthorized } from '../services/auth.js';
import { USE_MOCK } from '../services/config.js';
import BottomNav from './BottomNav.jsx';
import { navigate, useLocation } from './router.jsx';
import { preloadPages, routes } from './routes.jsx';
import { installClickFeedback } from '../lib/clickFeedback.js';
import { matchRoute } from './routing.js';
import SideNav from './SideNav.jsx';
import MobileBar from './MobileBar.jsx';
import Splash from './Splash.jsx';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Animasi pembuka dimainkan sekali per sesi browser (sekitar 4 detik); muat ulang berikutnya singkat.
const INTRO_KEY = 'wc_intro';
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
const playIntro = () => !reducedMotion() && !sessionStorage.getItem(INTRO_KEY);

export default function App() {
  return (
    <ToastProvider>
      <Root />
    </ToastProvider>
  );
}

function Root() {
  const [phase, setPhase] = useState('splash');
  const [intro] = useState(playIntro);
  const [expired, setExpired] = useState(false);

  // Sesi habis di tengah pemakaian: kembali ke halaman login.
  useEffect(
    () =>
      onUnauthorized(() => {
        setExpired(true);
        setPhase('login');
      }),
    [],
  );

  // Splash: bangunkan server (cold start bisa sampai 30 detik), lalu periksa apakah sesi masih berlaku.
  useEffect(() => {
    if (phase !== 'splash') return undefined;

    let stillOpen = true;
    const startedAt = Date.now();

    async function prepare() {
      if (USE_MOCK) return 'app';

      await api.auth.wake().catch(() => {});
      if (!getToken()) return 'login';

      try {
        await api.auth.me();
        return 'app';
      } catch (error) {
        if (error.code === 'UNAUTHORIZED') {
          clearToken();
          return 'login';
        }
        // Tidak ada sinyal: tetap masuk, tiap halaman menampilkan pesannya sendiri.
        return 'app';
      }
    }

    prepare().then(async (next) => {
      const minimumMs = intro ? 3900 : USE_MOCK ? 400 : 900;
      await sleep(Math.max(0, minimumMs - (Date.now() - startedAt)));
      if (!stillOpen) return;
      sessionStorage.setItem(INTRO_KEY, '1');
      setPhase(next);
    });

    return () => {
      stillOpen = false;
    };
  }, [phase, intro]);

  const logout = useCallback(() => {
    clearToken();
    setExpired(false);
    navigate('/', { replace: true });
    setPhase('login');
  }, []);

  if (phase === 'splash') return <Splash animated={intro} />;

  if (phase === 'login') {
    return (
      <LoginPage
        expired={expired}
        onLoggedIn={() => {
          setExpired(false);
          setPhase('app');
        }}
      />
    );
  }

  return <AppShell onLogout={logout} />;
}

function AppShell({ onLogout }) {
  const { path, query } = useLocation();
  const match = matchRoute(routes, path);

  // Lingkaran putar di tombol yang ditekan, dan unduhan halaman lain di latar belakang.
  useEffect(() => {
    preloadPages();
    return installClickFeedback();
  }, []);

  // Setiap pindah halaman mulai dari atas.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  return (
    <div className="min-h-dvh lg:flex">
      <TopProgress />
      <SideNav onLogout={onLogout} />

      <div className="min-w-0 flex-1">
        <MobileBar />
        {match ? (
          <Suspense fallback={<PageLoading />}>
            <match.route.component key={path} params={match.params} query={query} onLogout={onLogout} />
          </Suspense>
        ) : (
          <NotFound />
        )}
      </div>

      <BottomNav />
    </div>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-md space-y-3 px-4 pt-16">
      <Message
        title="Halaman tidak ketemu"
        text="Alamat ini tidak ada di WarungCerdas."
        actionLabel="Ke Kasir"
        onAction={() => navigate('/', { replace: true })}
      />
    </main>
  );
}
