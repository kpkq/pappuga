/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // GitHub Pages отдаёт сайт из подпапки /<репозиторий>/ — workflow передаёт её в BASE_PATH.
  // Локально остаётся '/'.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
  server: {
    // Доступ с телефона: домашний Wi-Fi и Tailscale (http://100.x.y.z:5173 или http://andreipc:5173)
    host: true,
    // Имена, по которым можно открывать (по IP и localhost Vite пускает и так)
    allowedHosts: ['andreipc', '.ts.net'],
    // Всегда 5173: статистика в браузере привязана к адресу, порт не должен «переезжать» на 5174
    port: 5173,
    strictPort: true,
    // На этом диске Windows-watcher иногда пропускает быстрые повторные правки — опрос надёжнее
    watch: { usePolling: true, interval: 150 },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
