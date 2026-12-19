// Pengaturan pemilik. Backend belum punya endpoint pengaturan, jadi disimpan di perangkat ini.
const KEY = 'wc_settings';
export const DEFAULT_SETTINGS = { expDays: 30, minStock: 5 };

export function validateSettings({ expDays, minStock }) {
  const errors = {};
  if (!Number.isInteger(expDays) || expDays < 1 || expDays > 365) errors.expDays = 'Isi 1 sampai 365 hari.';
  if (!(minStock >= 0) || !Number.isFinite(minStock)) errors.minStock = 'Isi 0 atau lebih.';
  return errors;
}

export function getSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    const merged = { ...DEFAULT_SETTINGS, ...saved };
    return Object.keys(validateSettings(merged)).length ? DEFAULT_SETTINGS : merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings) {
  if (Object.keys(validateSettings(settings)).length) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    return getSettings().expDays === settings.expDays;
  } catch {
    return false;
  }
}

// Hasil cek stok fisik terakhir, dipakai Dasbor ("Apakah stok sesuai rak?").
const CHECK_KEY = 'wc_last_check';
export function saveLastCheck(check) {
  try { localStorage.setItem(CHECK_KEY, JSON.stringify(check)); } catch { /* diabaikan */ }
}
export function getLastCheck() {
  try { return JSON.parse(localStorage.getItem(CHECK_KEY)); } catch { return null; }
}
