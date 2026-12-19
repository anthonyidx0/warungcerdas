import { WAKE_TIMEOUT_MS } from './http.js';
import { ApiError } from './errors.js';

export const MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED = /^image\/(jpeg|png|webp|heic|heif)$/i;
const MAX_SIDE = 1024;
const CONNECT_LIMIT_MS = 75000;

/** Perkecil foto besar di perangkat supaya unggahan cepat (disarankan kontrak AI). Gagal memperkecil = kirim apa adanya. */
async function shrink(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 2 * 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function validateImage(file) {
  if (!file) return 'Pilih foto dulu.';
  if (!ALLOWED.test(file.type)) return 'Pakai foto berformat JPG, PNG, WebP, atau HEIC.';
  if (file.size > MAX_BYTES) return 'Foto lebih dari 15 MB. Ambil ulang dengan resolusi lebih kecil.';
  return null;
}

// Foto dikirim lewat backend (POST /scan), bukan langsung ke layanan AI: backend yang memegang alamat dan kunci AI.
// `http` = instance Axios backend (sudah membawa token login dan memetakan kode galat).
export function createApiScanService(http) {
  return {
    // Tanya berulang apakah layanan AI sudah bangun, sampai siap atau waktu habis. shouldStop() = pengguna menutup lembar.
    async connect({ shouldStop = () => false } = {}) {
      const deadline = Date.now() + CONNECT_LIMIT_MS;
      while (Date.now() < deadline && !shouldStop()) {
        try {
          const { data } = await http.get('/scan/health', { timeout: WAKE_TIMEOUT_MS });
          if ((data?.data ?? data)?.ready) return true;
        } catch {
          // belum siap, tanya lagi sebentar lagi
        }
        await wait(3000);
      }
      return false;
    },
    async detect(file) {
      const invalid = validateImage(file);
      if (invalid) throw new ApiError('VALIDATION', { message: invalid });
      const body = new FormData();
      body.append('file', await shrink(file), file.name || 'foto.jpg');
      let lastError;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const { data: res } = await http.post('/scan', body, { timeout: 45000 });
          const data = res?.data ?? res;
          return {
            total: Number(data.total_items ?? 0),
            items: (data.items ?? []).map((i) => ({
              sku: i.sku,
              name: i.display_name,
              amount: Number(i.amount),
              level: i.level ?? 'periksa',
              note: i.note ?? null,
              source: i.source ?? 'detektor',
              boxes: i.boxes ?? [],
              counted: i.counted !== false,
            })),
            image: data.annotated_image_base64 ?? null,
            sources: data.sources ?? {},
            notice: data.notice ?? null,
          };
        } catch (error) {
          lastError = error instanceof ApiError ? error : new ApiError('SERVER');
          // 503 = model baru bangun. Coba lagi beberapa detik kemudian, sesuai kontrak.
          if (lastError.code !== 'TIMEOUT' || attempt === 2) break;
          await wait(4000);
        }
      }
      throw lastError;
    },
    feedback: createApiFeedbackMethod(http),
  };
}

// Kirim koreksi pengguna (foto + nama produk yang benar) supaya model belajar dari kesalahannya.
export function createApiFeedbackMethod(http) {
  // action: 'benar' (tebakan dibenarkan), 'ganti' (diganti produk lain), 'hapus' (bukan barang di foto).
  return async function feedback(file, { label = '', predicted = '', action = 'ganti', boxes = [], single = false }) {
    const body = new FormData();
    body.append('file', await shrink(file), file.name || 'foto.jpg');
    body.append('label', label);
    body.append('predicted', predicted);
    body.append('action', action);
    body.append('boxes', boxes.map((b) => b.join(',')).join(';'));
    body.append('single', single ? '1' : '');
    await http.post('/scan/feedback', body, { timeout: 30000 });
    return true;
  };
}

const norm = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

// Cocokkan nama dari AI dengan produk katalog: persis dulu, lalu saling memuat; ragu (lebih dari satu) = tidak dicocokkan.
export function matchProduct(name, products) {
  const target = norm(name);
  const exact = products.filter((p) => norm(p.name) === target);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const partial = products.filter((p) => norm(p.name) && (target.includes(norm(p.name)) || norm(p.name).includes(target)));
  return partial.length === 1 ? partial[0] : null;
}
