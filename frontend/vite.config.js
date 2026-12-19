import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Alamat aset relatif ("./assets/..."), jadi hasil build bisa ditaruh di folder mana pun
  // (public_html, atau subfolder seperti public_html/kasir) tanpa pengaturan tambahan.
  base: './',
  // Uji dari HP lewat https (kamera butuh https): SSL_KEY/SSL_CERT diisi hanya saat uji lokal.
  preview: {
    https:
      process.env.SSL_KEY && process.env.SSL_CERT
        ? { key: readFileSync(process.env.SSL_KEY), cert: readFileSync(process.env.SSL_CERT) }
        : undefined,
    proxy: { '/api': 'http://localhost:5000' },
  },
});
