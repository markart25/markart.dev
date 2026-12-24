// tools/wallpapers/build.mjs — works out every wallpaper's colours, once, so no
// visitor's browser has to:
//
//   theme.js                   the COLOURS table: the five dust colours, the
//                              accent and the ground, dark and light
//   wallpapers/palettes.json   the accent and eight-colour palette on /wallpapers/,
//                              and which hues of the picture gave them
//
// It runs wallpapers/extract.js in a browser: the dust colours come from the
// 480×300 thumbnail, the palette from the full-size picture. Run it after
// adding a wallpaper:
//
//   python3 -m http.server 4173            # from the repo root, in another shell
//   node tools/wallpapers/build.mjs
//
// Env: BASE, PLAYWRIGHT_MODULE, CHROMIUM (same as tools/og/build.mjs).

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
await page.goto(`${BASE}/404.html`, { waitUntil: 'load' });
await page.addScriptTag({ url: '/wallpapers/extract.js' });
const { table, schemes } = await page.evaluate(async () => {
  const W = window.__wall, X = window.Extract, table = {}, schemes = {};
  const hex = (c) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  for (const url of W.list) {
    const px = await X.pixels(W.thumb(url), 480), row = {};
    let piles;
    for (const theme of ['dark', 'light']) {
      const c = X.dust(px, theme === 'light');
      row[theme] = [hex(c.bg), ...c.pal.map(hex), c.ac];
      piles = c.piles.map((p) => p.map((v) => Math.round(v * 255)));
    }
    table[W.slug(url)] = row;
    // null = nothing saturated enough in the picture to build a palette from: the page
    // takes the five dust colours then, and they came from these piles
    const s = await X.scheme(url), ac = row.dark[1 + row.dark[6]];
    schemes[W.slug(url)] = s ? { accent: [1, 3, 5].map((i) => parseInt(ac.slice(i, i + 2), 16)), ...s } : { piles };
  }
  return { table, schemes };
});
await browser.close();

const theme = join(ROOT, 'theme.js');
const rows = Object.entries(table).map(([k, v]) => `    '${k}': { dark: ${JSON.stringify(v.dark)}, light: ${JSON.stringify(v.light)} },`).join('\n').replace(/"/g, "'").replace(/','/g, "', '");
writeFileSync(theme, readFileSync(theme, 'utf8').replace(/\/\* colours:start \*\/[\s\S]*?\/\* colours:end \*\//, `/* colours:start */\n  const COLOURS = {\n${rows}\n  };\n  /* colours:end */`));
writeFileSync(join(ROOT, 'wallpapers', 'palettes.json'), `{\n${Object.entries(schemes).map(([k, v]) => ` "${k}": ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
console.log(`theme.js and wallpapers/palettes.json: ${Object.keys(table).length} wallpapers`);
