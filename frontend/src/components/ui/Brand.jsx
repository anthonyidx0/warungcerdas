import terpalCanvas from '../../assets/brand/terpal-canvas.svg';
import terpalKunyit from '../../assets/brand/terpal-kunyit.svg';

// Renceng (sachet yang digantung) di bawah kanopi. a = sudut ayunan: angin 1, angin 2, diam.
const RENCENG = [
  { left: 20, sachets: 3, a: ['-7deg', '5deg', '-2deg'] },
  { left: 44, sachets: 4, a: ['-5deg', '6deg', '-1.5deg'] },
  { left: 68, sachets: 5, a: ['-6deg', '4deg', '-2deg'] },
];
const TERPAL = [terpalKunyit, terpalCanvas, terpalKunyit, terpalCanvas];

/**
 * Logo WarungCerdas: kanopi warung dengan renceng menggantung. 104 x 115 px pada skala 1.
 * animated = putar animasi pembuka (atap, kanopi turun, renceng, angin). breeze = hanya angin, sekali.
 * Tanpa keduanya logo diam.
 */
export function Awning({ animated = false, breeze = false, className = '' }) {
  return (
    <div aria-hidden="true" className={`relative h-[115px] w-[104px] ${className}`}>
      <div className={`absolute top-0 left-0 h-[9px] w-[104px] rounded-[4.5px] bg-kunyit ${animated ? 'animate-roof' : ''}`} />
      {TERPAL.map((src, i) => (
        <img key={i} src={src} alt="" width="24" height="28" draggable="false"
          className={`absolute top-2 h-7 w-6 ${animated ? 'animate-terpal' : ''}`} style={{ left: 4 + 24 * i }} />
      ))}
      {RENCENG.map((r) => (
        <div key={r.left} className={`absolute top-[30px] w-4 origin-top ${animated ? 'animate-sway' : breeze ? 'animate-breeze' : ''}`}
          style={{ left: r.left, height: 10 + 15 * r.sachets, rotate: r.a[2], '--a1': r.a[0], '--a2': r.a[1], '--a3': r.a[2] }}>
          <div className={`relative size-full ${animated ? 'animate-renceng' : ''}`}>
            <span className="absolute top-0 left-[7.25px] h-2.5 w-[1.5px] bg-canvas/80" />
            {Array.from({ length: r.sachets }, (_, k) => (
              <span key={k} className="absolute left-[1.5px] h-3 w-[13px] rounded-[2px] border border-ink bg-kunyit" style={{ top: 10 + 15 * k }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
