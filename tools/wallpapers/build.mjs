// tools/wallpapers/build.mjs — writes wallpapers/palettes.json for /wallpapers/.
//
// Loads the site in a browser and runs theme.js's own extraction
// (window.__wall.inspect) over every full-size wallpaper, so the gallery shows
// exactly the accent and palette a visitor gets, without downloading 37 MB of
// images to work them out. Run it after adding a wallpaper:
//
//   python3 -m http.server 4173            # from the repo root, in another shell
//   node tools/wallpapers/build.mjs
//
// Env: BASE, PLAYWRIGHT_MODULE, CHROMIUM (same as tools/og/build.mjs).

import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
await page.goto(`${BASE}/404.html`, { waitUntil: 'load' });
const out = await page.evaluate(async () => {
  const W = window.__wall;
  const res = {};
  for (const url of W.list) {
    const c = await W.inspect(url);
    // null = nothing saturated enough in the image; theme.js then leaves the accent alone
    res[W.slug(url)] = c ? { accent: c.accent.map(Math.round), palette: c.palette } : null;
  }
  return res;
});
await browser.close();
const body = Object.entries(out).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
writeFileSync(join(ROOT, 'wallpapers', 'palettes.json'), `{\n${body}\n}\n`);
console.log(`wallpapers/palettes.json: ${Object.keys(out).length} wallpapers`);
