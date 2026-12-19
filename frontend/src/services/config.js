const env = import.meta.env ?? {};

// Data tiruan hanya dipakai bila diminta, supaya produksi tidak diam-diam memakainya.
export const USE_MOCK = env.VITE_USE_MOCK === 'true';
// config.js (di samping index.html) boleh mengisi window.WC_CONFIG.apiBaseUrl, jadi alamat server
// bisa diganti di File Manager tanpa build ulang. Bila kosong, dipakai alamat saat build.
const runtime = typeof window === 'undefined' ? {} : (window.WC_CONFIG ?? {});
export const API_BASE_URL = runtime.apiBaseUrl || env.VITE_API_BASE_URL || '/api/v1';
