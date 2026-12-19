import { useEffect, useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import { Awning } from '../../components/ui/Brand.jsx';
import { CameraIcon, CartIcon, ClipboardIcon, LockIcon } from '../../components/ui/icons.jsx';
import TopProgress from '../../components/ui/TopProgress.jsx';
import { api } from '../../services/index.js';
import { setToken } from '../../services/auth.js';
import { USE_MOCK } from '../../services/config.js';

// Pesan yang ramah untuk tiap penyebab gagal masuk.
const FAILURE_MESSAGES = {
  UNAUTHORIZED: 'Username atau kata sandi salah. Periksa lagi, lalu coba masuk.',
  NETWORK: 'Koneksi terputus. Belum bisa masuk. Periksa sinyal, lalu coba lagi.',
  TIMEOUT: 'Server sedang bangun atau sibuk. Tunggu sebentar (bisa sampai 30 detik), lalu coba lagi.',
  TOO_MANY_ATTEMPTS: 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.',
};

// Panel merek (desktop): apa yang bisa dilakukan aplikasi, dengan bahasa warung.
const FEATURES = [
  { icon: CartIcon, title: 'Kasir cepat', text: 'Catat jualan, termasuk barang timbangan.' },
  { icon: ClipboardIcon, title: 'Stok dan kedaluwarsa', text: 'Tahu barang yang menipis atau hampir lewat EXP.' },
  { icon: CameraIcon, title: 'Hitung stok dari foto', text: 'AI menghitung barang di rak. Masih beta.' },
];

// Tiap bagian panel merek muncul 90 ms setelah bagian sebelumnya.
const enter = (step) => ({ animationDelay: `${step * 90}ms` });

const field = (error) =>
  `h-13 w-full rounded-xl border bg-surface px-3.5 text-base outline-none placeholder:text-ink-3 disabled:bg-sunken disabled:text-ink-2 ${
    error ? 'border-danger-line shadow-[inset_0_0_0_1px_var(--color-danger-line)]' : 'border-line focus:border-brand focus:shadow-[inset_0_0_0_1px_var(--color-brand)]'}`;

export default function LoginPage({ expired = false, onLoggedIn }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [slow, setSlow] = useState(false); // masuk menunggu server yang masih tidur: beri tahu setelah beberapa detik

  useEffect(() => {
    if (!busy) { setSlow(false); return undefined; }
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [busy]);

  const missingUsername = !username.trim();
  const missingPassword = !password;
  const wrong = Boolean(error) && error.code === 'UNAUTHORIZED';

  async function submit(event) {
    event.preventDefault();
    setTriedSubmit(true);
    if (busy || missingUsername || missingPassword) return;

    setBusy(true);
    setError(null);
    try {
      const { token, user } = await api.auth.login(username.trim(), password);
      setToken(token);
      onLoggedIn(user);
    } catch (failure) {
      setError({ code: failure.code, text: FAILURE_MESSAGES[failure.code] ?? 'Belum bisa masuk. Coba lagi beberapa saat.' });
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh bg-canvas lg:grid lg:grid-cols-2">
      <TopProgress active={busy} />

      {/* Panel merek (desktop): kolom 440 px dan titik tengah yang sama dengan formulir, jadi dua sisinya sejajar. */}
      <section className="hidden items-center justify-center bg-night px-12 text-white lg:flex">
        <div className="w-full max-w-[440px]">
          <div className="h-[126.5px] w-[114.4px] animate-enter"><Awning breeze className="origin-top-left scale-[1.1]" /></div>
          <p className="mt-6 animate-enter text-[48px]/[56px] font-semibold tracking-[-0.02em]" style={enter(1)}>WarungCerdas</p>
          <p className="mt-2 animate-enter text-xl/[28px] text-white/70" style={enter(2)}>Catat jualan dan stok warung, cepat dan rapi.</p>
          <ul className="mt-10 space-y-4 border-t border-white/10 pt-8">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex animate-enter gap-3.5" style={enter(3 + i)}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/8 text-kunyit"><Icon className="size-5" /></span>
                <span>
                  <span className="block text-[15px]/[20px] font-semibold">{title}</span>
                  <span className="block text-sm/[20px] text-white/60">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="lg:flex lg:items-center lg:justify-center lg:px-12 lg:py-16">
        {/* Kepala merek (HP): memberi layar ini identitas warung, bukan formulir polos. */}
        <header className="bg-night px-6 pt-[max(3.5rem,env(safe-area-inset-top))] pb-14 text-white lg:hidden">
          <div className="mx-auto max-w-md">
            <div className="h-[69px] w-[62.4px] animate-enter"><Awning breeze className="origin-top-left scale-[0.6]" /></div>
            <p className="mt-4 animate-enter text-[30px]/[36px] font-semibold tracking-[-0.02em]" style={enter(1)}>WarungCerdas</p>
            <p className="mt-1 animate-enter text-[15px]/[21px] text-white/70" style={enter(2)}>Catat jualan dan stok warung, cepat dan rapi.</p>
          </div>
        </header>

        <div className="relative mx-auto -mt-8 max-w-md px-4 pb-10 lg:mt-0 lg:w-[440px] lg:max-w-none lg:px-0 lg:pb-0">
          <form onSubmit={submit} noValidate
            className="flex flex-col gap-4 rounded-[20px] bg-surface p-5 shadow-float lg:gap-[18px] lg:bg-transparent lg:p-0 lg:shadow-none">
            <div>
              <h1 className="text-[24px]/[30px] font-semibold tracking-[-0.02em] lg:text-[32px]/[43px]">Masuk</h1>
              <p className="mt-1 text-base/[22px] text-ink-2">Masuk untuk mulai mencatat.</p>
            </div>
            {expired && !error && (
              <p role="status" className="rounded-xl bg-warn-bg p-3 text-[13px] text-warn">Sesi Anda sudah habis. Masuk lagi. Keranjang tetap aman.</p>
            )}
            {error && <p role="alert" className="animate-shake rounded-xl bg-danger-bg p-3 text-[13px] text-danger">{error.text}</p>}

            <label className="block text-sm/[19px] font-semibold">Username
              <input value={username} onChange={(e) => { setUsername(e.target.value); setError(null); }} disabled={busy}
                autoComplete="username" autoCapitalize="none" placeholder="Contoh: pakdede"
                aria-invalid={(triedSubmit && missingUsername) || wrong}
                className={`mt-1.5 font-normal ${field((triedSubmit && missingUsername) || wrong)}`} />
              {triedSubmit && missingUsername && <span className="mt-1.5 block text-[13px] font-normal text-danger">Isi username.</span>}
            </label>
            <label className="block text-sm/[19px] font-semibold">Kata sandi
              <span className="relative mt-1.5 block font-normal">
                <input value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} disabled={busy}
                  type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Kata sandi"
                  aria-invalid={(triedSubmit && missingPassword) || wrong}
                  className={`${field((triedSubmit && missingPassword) || wrong)} pr-28`} />
                <button type="button" onClick={() => setShowPassword((shown) => !shown)} aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 px-4 text-sm font-semibold text-ink-2">{showPassword ? 'Sembunyikan' : 'Lihat'}</button>
              </span>
              {triedSubmit && missingPassword && <span className="mt-1.5 block text-[13px] font-normal text-danger">Isi kata sandi.</span>}
            </label>
            <Button type="submit" busy={busy} busyLabel="Masuk...">Masuk</Button>
            {slow && <p role="status" className="text-center text-[13px] text-ink-2">Server sedang bangun. Bisa sampai 1 menit, mohon tunggu.</p>}
          </form>
          <p className="mt-5 flex items-center justify-center gap-1.5 text-[13px] text-ink-2"><LockIcon className="size-4" />Data toko hanya terbuka setelah masuk.</p>
          {USE_MOCK && <p className="mt-2 text-center text-xs text-ink-3">Mode data simulasi: isi username apa saja dan kata sandi password123.</p>}
        </div>
      </div>
    </main>
  );
}
