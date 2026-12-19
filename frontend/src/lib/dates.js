// Semua tanggal memakai zona Asia/Jakarta, sama seperti backend (expHelper, recapController).
const TZ = 'Asia/Jakarta';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const ymd = (iso) => iso.split('-').map(Number);
const utc = (iso) => new Date(`${iso}T00:00:00Z`);

/** YYYY-MM-DD menurut waktu Jakarta. */
export const todayIso = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
/** Tanggal (YYYY-MM-DD) dari sebuah timestamp ISO. */
export const dayOf = (timestamp) => todayIso(new Date(timestamp));

export function addDays(iso, n) {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / 86400000);
export const startOfMonth = (iso) => `${iso.slice(0, 8)}01`;

export const dateShort = (iso) => { const [y, m, d] = ymd(iso); return `${d} ${MONTHS[m - 1]} ${y}`; };
export const dayMonth = (iso) => { const [, m, d] = ymd(iso); return `${d} ${MONTHS[m - 1]}`; };
export const dayLong = (iso) => `${DAYS[utc(iso).getUTCDay()]}, ${dateShort(iso)}`;
export const weekdayShort = (iso) => DAYS_SHORT[utc(iso).getUTCDay()];
export const monthTitle = (year, month) => `${MONTHS_LONG[month]} ${year}`;

export function rangeText(from, to) {
  if (from === to) return dateShort(from);
  const [fy, fm, fd] = ymd(from);
  const [ty, tm, td] = ymd(to);
  if (fy === ty && fm === tm) return `${fd}–${td} ${MONTHS[tm - 1]} ${ty}`;
  if (fy === ty) return `${fd} ${MONTHS[fm - 1]}–${td} ${MONTHS[tm - 1]} ${ty}`;
  return `${dateShort(from)}–${dateShort(to)}`;
}

const clock = new Intl.DateTimeFormat('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
export const timeText = (timestamp) => clock.format(new Date(timestamp));
export const dayTimeText = (timestamp) => `${dayMonth(dayOf(timestamp))}, ${timeText(timestamp)}`;

/** Kisi bulan untuk kalender. Minggu mulai Senin. Sel kosong = null. */
export function monthGrid(year, month) {
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return cells;
}
export const isoFrom = (year, month, day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** Sama dengan backend (expHelper): tanpa tanggal = belum dicatat, lewat = kedaluwarsa, <= expDays = hampir. */
export function expStatusOf(date, expDays = 30, today = todayIso()) {
  if (!date) return 'unrecorded';
  const days = daysBetween(today, date);
  if (days < 0) return 'expired';
  return days <= expDays ? 'near_exp' : 'safe';
}
