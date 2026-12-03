/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Cloudflare Web Analytics (SPEC §15). Токен не секретный — он виден в коде страницы.
// Пусто — маяк не вставляется.
const CF_BEACON_TOKEN = '3e5a800cccdb4489873b62b54ba352bc';

// Маяк только в сборке: локальный запуск не засоряет статистику.
function cloudflareAnalytics(token: string): Plugin {
  return {
    name: 'cloudflare-analytics',
    apply: 'build',
    transformIndexHtml() {
      if (!token) return [];
      return [
        {
          tag: 'script',
          attrs: {
            defer: true,
            src: 'https://static.cloudflareinsights.com/beacon.min.js',
            'data-cf-beacon': JSON.stringify({ token }),
          },
          injectTo: 'body',
        },
      ];
    },
  };
}

export default defineConfig({
  // GitHub Pages отдаёт сайт из подпапки /<репозиторий>/ — workflow передаёт её в BASE_PATH.
  // Локально остаётся '/'.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), cloudflareAnalytics(CF_BEACON_TOKEN)],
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
