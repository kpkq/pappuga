/**
 * Иконки для домашнего экрана телефона из public/favicon.svg (SPEC §2).
 * Запуск после изменения попугая: node scripts/build-icons.mjs
 * Рисует установленный Edge или Chrome — отдельных библиотек не нужно.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const browser = BROWSERS.find((p) => existsSync(p));
if (!browser) throw new Error('Не найден Edge или Chrome');

const parrot = readFileSync('public/favicon.svg', 'utf8').replace(/^[\s\S]*?<svg[^>]*>/, '').replace('</svg>', '');
const BASE = 512; // рисуем в одном размере, нужный получаем масштабом окна
const CENTER = [34.5, 27]; // середина попугая в координатах 64×64

/** zoom — во сколько раз увеличен попугай; у maskable он меньше: телефон обрезает края кругом */
const ICONS = [
  { file: 'icon-192.png', size: 192, zoom: 7.4, radius: 112 },
  { file: 'icon-512.png', size: 512, zoom: 7.4, radius: 112 },
  { file: 'icon-maskable-512.png', size: 512, zoom: 6.6, radius: 0 },
  { file: 'apple-touch-icon.png', size: 180, zoom: 7.4, radius: 0 }, // iPhone скругляет сам
];

/** На Windows команда браузера завершается раньше, чем он сохранит снимок, — ждём целый PNG. */
async function waitPng(path) {
  for (let i = 0; i < 150; i++) {
    if (existsSync(path)) {
      const png = readFileSync(path);
      if (png.includes('IEND')) return png;
    }
    await sleep(200);
  }
  throw new Error(`Снимок не появился: ${path}`);
}

const dir = mkdtempSync(join(tmpdir(), 'pappuga-icons-'));
for (const { file, size, zoom, radius } of ICONS) {
  const [x, y] = CENTER.map((c) => BASE / 2 - c * zoom);
  const html = join(dir, `${file}.html`);
  const out = resolve('public', file);
  rmSync(out, { force: true });
  writeFileSync(
    html,
    `<!doctype html><style>*{margin:0}body{overflow:hidden}svg{display:block}</style>` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="${BASE}" height="${BASE}" viewBox="0 0 ${BASE} ${BASE}">` +
      `<rect width="${BASE}" height="${BASE}" rx="${radius}" fill="#fff"/>` +
      `<g transform="translate(${x} ${y}) scale(${zoom})">${parrot}</g></svg>`,
  );
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--user-data-dir=${join(dir, `profile-${file}`)}`,
    '--default-background-color=00000000',
    `--window-size=${BASE},${BASE}`,
    `--force-device-scale-factor=${size / BASE}`,
    `--screenshot=${out}`,
    pathToFileURL(html).href,
  ], { stdio: 'ignore' });
  const png = await waitPng(out);
  const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  if (w !== size || h !== size) throw new Error(`${file}: ${w}×${h}, нужно ${size}×${size}`);
  console.log(`${file} ${w}×${h}, ${png.length} байт`);
}
