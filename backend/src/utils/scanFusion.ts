// Menggabungkan dua pengenal foto: detektor teman (8 barang, menghitung jumlah) dan model tim (puluhan barang, tanpa hitung).
// Tujuan: bila keduanya sepakat, yakin; bila berbeda atau salah satunya ragu, beri peringatan agar pengguna memeriksa.

export type Level = 'yakin' | 'periksa' | 'tidak_yakin';

export interface FriendDetection {
  sku: string;
  display_name: string;
  confidence: number;
  bbox_xyxy: [number, number, number, number];
}

export interface OwnJudgement {
  class: string;
  display_name: string;
  catalog_name: string | null;
  similarity: number;
  level: 'yakin' | 'periksa' | 'tidak_dikenal';
  count?: { n: number; boxes: number[][] }; // perkiraan jumlah barang ini di foto (hanya hasil foto utuh)
  box?: number[]; // potongan foto tempat barang ini paling terlihat (hanya hasil foto utuh)
  candidates: Array<{ class: string; display_name: string; catalog_name: string | null }>;
}

export interface ScanItem {
  sku: string;
  display_name: string;
  amount: number;
  level: Level;
  note: string | null;
  source: 'detektor+model_tim' | 'detektor' | 'model_tim';
  counted: boolean; // false = jumlah belum dihitung AI, pengguna wajib mengisi sendiri
  boxes: number[][]; // kotak (x1,y1,x2,y2) di foto; dipakai memotong contoh latih saat pengguna mengoreksi
}

// Kelas detektor teman -> kelas model tim. Teh Pucuk dan Bear Brand belum ada di model tim.
export const FRIEND_TO_OWN: Record<string, string> = {
  aqua_botol_600ml: 'aqua_air_mineral',
  le_minerale_botol_600ml: 'le_minerale_air_mineral',
  indomie_mi_goreng_85g: 'indomie_goreng',
  indomie_rasa_soto_mie_70g: 'indomie_soto_mie',
  mie_sedaap_goreng_90g: 'mie_sedaap_goreng',
  ultra_milk_uht_cokelat_200ml: 'ultra_milk_cokelat',
};

const ownName = (r: OwnJudgement) => r.catalog_name ?? r.display_name;
const maybeAlso = (r: OwnJudgement) =>
  r.candidates.length > 1 ? ` Mungkin juga: ${r.candidates.slice(1, 3).map((c) => c.catalog_name ?? c.display_name).join(', ')}.` : '';

interface Judged {
  name: string;
  sku: string;
  level: Level;
  note: string | null;
  source: ScanItem['source'];
  ownClass: string | null;
}

function judgeDetection(d: FriendDetection, own: OwnJudgement | undefined): Judged {
  const friendOwn = FRIEND_TO_OWN[d.sku] ?? null;
  const base = { name: d.display_name, sku: d.sku, ownClass: friendOwn };
  if (!own) {
    return { ...base, level: d.confidence >= 0.9 ? 'periksa' : 'tidak_yakin', source: 'detektor', note: 'Hanya detektor yang mengenali (model tim tidak aktif). Cek kemasannya.' };
  }
  if (own.level !== 'tidak_dikenal' && friendOwn && own.class === friendOwn) {
    const strong = own.level === 'yakin' || d.confidence >= 0.75;
    return { ...base, level: strong ? 'yakin' : 'periksa', source: 'detektor+model_tim', note: strong ? null : 'Dua pengenal sepakat tetapi keyakinannya rendah. Cek kemasannya.' };
  }
  if (own.level === 'yakin') {
    // model tim yakin pada barang lain: percaya yang bisa menolak barang asing, tetapi tetap minta dicek
    return {
      name: ownName(own), sku: own.class, ownClass: own.class, level: 'periksa', source: 'model_tim',
      note: `Detektor mengira “${d.display_name}”, tetapi model tim melihat “${ownName(own)}”. Cek kemasannya.`,
    };
  }
  if (!friendOwn && own.level === 'periksa') {
    return { ...base, level: 'tidak_yakin', source: 'detektor', note: `Detektor melihat “${d.display_name}”, model tim menduga “${ownName(own)}”. Dua pengenal berbeda pendapat, cek kemasannya.` };
  }
  if (!friendOwn) {
    return { ...base, level: d.confidence >= 0.9 ? 'yakin' : 'periksa', source: 'detektor', note: d.confidence >= 0.9 ? null : 'Hanya detektor yang mengenali barang ini. Cek kemasannya.' };
  }
  if (own.level === 'periksa') {
    return { ...base, level: 'tidak_yakin', source: 'detektor', note: `Detektor melihat “${d.display_name}”, model tim menduga “${ownName(own)}”. Dua pengenal berbeda pendapat, cek kemasannya.` };
  }
  return {
    ...base, level: d.confidence >= 0.85 ? 'periksa' : 'tidak_yakin', source: 'detektor',
    note: `Model tim tidak mengenali kemasan ini sebagai “${d.display_name}”. Bisa jadi barang lain, cek kemasannya.`,
  };
}

const boxArea = (b: number[]) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
export function overlapRatio(a: number[], b: number[]): number {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  const smaller = Math.min(boxArea(a), boxArea(b));
  return w > 0 && h > 0 && smaller > 0 ? (w * h) / smaller : 0;
}

export interface FusionInput {
  detections: FriendDetection[] | null; // null = detektor tidak aktif
  own: { whole: OwnJudgement; boxes: OwnJudgement[] } | null; // null = model tim tidak aktif
}

export function fuse({ detections, own }: FusionInput): { items: ScanItem[]; notice: string | null } {
  const groups = new Map<string, ScanItem>();
  const add = (j: Judged, amount: number, box?: number[], counted = true, boxes: number[][] = box ? [box] : []) => {
    const key = `${j.name}|${j.level}`;
    const found = groups.get(key);
    if (found) {
      found.amount += amount;
      found.boxes.push(...boxes);
    } else groups.set(key, { sku: j.sku, display_name: j.name, amount, level: j.level, note: j.note, source: j.source, counted, boxes });
  };

  const seenClasses = new Set<string>();
  const countBoxes = own && own.whole.level !== 'tidak_dikenal' ? own.whole.count?.boxes ?? [] : [];
  (detections ?? []).forEach((d, i) => {
    let judged = judgeDetection(d, own?.boxes[i]);
    // Kotak detektor yang menimpa barang yang dikenali model tim (kelas lain) dan tidak yakin: kemungkinan salah deteksi di barang yang sama.
    if (own && judged.level !== 'yakin' && judged.ownClass !== own.whole.class && countBoxes.some((b) => overlapRatio(d.bbox_xyxy, b) >= 0.5)) {
      judged = { ...judged, level: 'tidak_yakin', note: `Kotak ini menimpa “${ownName(own.whole)}” yang dikenali model tim. Kemungkinan salah deteksi.` };
    }
    if (judged.ownClass) seenClasses.add(judged.ownClass);
    add(judged, 1, d.bbox_xyxy.map((v) => Math.round(v)));
  });

  const whole = own?.whole;
  if (whole && whole.level !== 'tidak_dikenal' && !seenClasses.has(whole.class)) {
    // "sendirian" = tidak ada hasil detektor yang cukup bisa dipercaya
    const lone = ![...groups.values()].some((item) => item.level !== 'tidak_yakin');
    add(
      {
        name: ownName(whole), sku: whole.class, ownClass: whole.class,
        // model tim ragu ("periksa") tetap ditampilkan sebagai "Periksa lagi" dengan kandidat lain; tersembunyi hanya bila bersaing dengan detektor
        level: whole.level === 'yakin' && lone ? 'yakin' : 'periksa',
        source: 'model_tim',
        note: `${lone ? 'Dikenali model tim dari foto utuh.' : 'Hanya model tim yang melihat barang ini.'} ${whole.count ? `Jumlah ${whole.count.n} adalah perkiraan AI dari foto, cek lagi.` : 'Jumlah tidak dihitung, isi sendiri.'}${whole.level === 'yakin' ? '' : maybeAlso(whole)}`,
      },
      whole.count?.n ?? 1,
      undefined,
      Boolean(whole.count),
      whole.count?.boxes ?? (whole.box ? [whole.box] : []),
    );
  }

  const items = [...groups.values()];
  let notice: string | null = null;
  if (detections === null && own === null) notice = 'Kedua layanan AI foto tidak bisa dihubungi.';
  else if (!items.length && own) notice = 'Barang di foto belum dikenali kedua pengenal. Bisa jadi belum ada di data latihnya.';
  return { items, notice };
}

// Detektor kadang memberi beberapa kotak (dengan nama berbeda) pada satu benda. Simpan yang paling yakin, buang kotak yang menimpanya.
export function dedupeDetections(detections: FriendDetection[]): FriendDetection[] {
  const area = (b: number[]) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const kept: FriendDetection[] = [];
  for (const d of [...detections].sort((a, b) => b.confidence - a.confidence)) {
    const duplicate = kept.some((k) => {
      const w = Math.min(d.bbox_xyxy[2], k.bbox_xyxy[2]) - Math.max(d.bbox_xyxy[0], k.bbox_xyxy[0]);
      const h = Math.min(d.bbox_xyxy[3], k.bbox_xyxy[3]) - Math.max(d.bbox_xyxy[1], k.bbox_xyxy[1]);
      const inter = Math.max(0, w) * Math.max(0, h);
      const smaller = Math.min(area(d.bbox_xyxy), area(k.bbox_xyxy));
      return smaller > 0 && inter / smaller > 0.6;
    });
    if (!duplicate) kept.push(d);
  }
  return kept;
}

export function boxesQuery(detections: FriendDetection[]): string {
  return detections.map((d) => d.bbox_xyxy.map((v) => Math.round(v)).join(',')).join(';');
}
