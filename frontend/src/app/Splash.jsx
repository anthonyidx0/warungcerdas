import { Awning } from '../components/ui/Brand.jsx';
import ProgressNote from '../components/ui/ProgressNote.jsx';

const STAGES = [
  { at: 0, text: 'Memeriksa koneksi dan sesi masuk…' },
  { at: 4, text: 'Server sedang bangun dari tidur. Bisa sampai 30 detik, mohon tunggu.' },
  { at: 20, text: 'Hampir siap. Terus mencoba menghubungi server…' },
  { at: 40, text: 'Lebih lama dari biasa. Periksa sinyal Anda; aplikasi akan terus mencoba.' },
];

// animated = putar animasi pembuka (sekali per sesi; berikutnya logo langsung tampil).
export default function Splash({ animated = true }) {
  return (
    <main className="fixed inset-0 z-50 grid place-items-center bg-night px-6 text-white">
      <div className="flex flex-col items-center pb-28 text-center lg:pb-36">
        <div className="h-[115px] w-[104px] lg:h-[184px] lg:w-[166.4px]">
          <Awning animated={animated} className="origin-top-left lg:scale-[1.6]" />
        </div>
        <h1 className={`mt-[26px] text-[32px]/[46px] font-semibold tracking-[-0.02em] lg:mt-10 lg:text-[48px]/[68px] ${animated ? 'animate-brand-text' : ''}`}>WarungCerdas</h1>
        <p className={`text-base text-white/70 lg:text-xl ${animated ? 'animate-brand-text' : ''}`}>Catat jualan dan stok, cepat.</p>
      </div>

      <div className="absolute inset-x-6 bottom-14 mx-auto max-w-sm">
        <ProgressNote tone="night" title="Menghubungkan ke server" expected={30} stages={STAGES} />
      </div>
    </main>
  );
}
