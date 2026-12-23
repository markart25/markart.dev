// tools/og/build.mjs — renders the 1200×630 link-preview images in /og/:
// every page in every wallpaper, as /og/<wallpaper>/<page>.jpg. /og/<page>.jpg
// is a copy of one of them, for anything that asks without a wallpaper.
//
// Not part of the site and not shipped (tools/ is in .dockerignore). Run it
// when a page's title, description or shape changes, or for a new page:
//
//   python3 -m http.server 4173            # from the repo root, in another shell
//   npm i -g playwright && npx playwright install chromium   # once
//   node tools/og/build.mjs                # all pages
//   node tools/og/build.mjs mste tennis    # just these
//   node tools/og/build.mjs home           # the home page and its sections
//   node tools/og/build.mjs home-projects  # one section (/?ws=projects)
//
// Env: BASE (default http://127.0.0.1:4173), PLAYWRIGHT_MODULE (path to
// playwright or playwright-core if it isn't resolvable), CHROMIUM (binary),
// WALL (only this wallpaper, by its short name, to try something out).

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const only = process.argv.slice(2);

/* ---------- what each page says about itself ---------- */
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, '’').replace(/&middot;/g, '·');
const text = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function readPage(rel) {
  const html = readFileSync(join(ROOT, rel, 'index.html'), 'utf8');
  const title = text(html.match(/<title>(.*?)<\/title>/s)[1]).replace(/ · markart\.dev$/, '');
  const desc = unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]);
  const meta = html.match(/<p class="meta">(.*?)<\/p>/s);
  const slug = rel.replace(/\//g, '-');
  return { rel, slug, url: `/${rel}/`, shape: `/${rel}/`, title, desc, tags: meta ? text(meta[1]).split(' · ').slice(0, 4).join(' · ') : '' };
}
const dirs = readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(ROOT, d.name, 'index.html')) && d.name !== 'research')
  .map((d) => d.name);
const nested = (dir) => readdirSync(join(ROOT, dir)).filter((d) => existsSync(join(ROOT, dir, d, 'index.html'))).map((d) => `${dir}/${d}`);
const research = [...nested('research'), ...nested('resources')];
let pages = [...dirs, ...research].map((rel, i) => ({ ...readPage(rel), i }));
if (only.length) pages = pages.filter((p) => only.includes(p.slug) || only.includes(p.rel));

const WALLS = JSON.parse(readFileSync(join(ROOT, 'theme.js'), 'utf8').match(/WALLPAPERS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
const HOME_WALL = '/wallpapers/bluelake.jpg';
// the same short names as slugOf() in theme.js; nginx puts them in og:image
const slugOf = (u) => u.split('/').pop().replace(/\.[a-z]+$/i, '').toLowerCase().replace(/[\s_]+/g, '-');

// the home page's sections: each card is a picture of that section
const SECTIONS = [...readFileSync(join(ROOT, 'index.html'), 'utf8').matchAll(/<section class="ws [^"]*" id="([^"]+)"/g)].map((m) => m[1]).slice(1)
  .filter((id) => !only.length || only.includes('home') || only.includes(`home-${id}`));
const lost = only.filter((name) => name !== 'home' && !pages.some((p) => name === p.slug || name === p.rel) && !SECTIONS.some((id) => name === `home-${id}`));
if (lost.length) throw new Error(`no page called ${lost.join(', ')}`); // a slip of the keyboard used to make nothing, and say it had
// The activity feed, fetched once and given to every wallpaper: GitHub only
// allows 60 of these an hour.
const EVENTS_URL = 'https://api.github.com/users/markart25/events/public';
let events = null;
if (SECTIONS.includes('activity')) {
  const token = process.env.GITHUB_TOKEN; // in the Action, whose address is shared with other people's builds
  const res = await fetch(EVENTS_URL, token ? { headers: { authorization: `Bearer ${token}` } } : {});
  if (!res.ok) throw new Error(`GitHub's event feed: ${res.status}. Try again later, or the activity card would have an empty feed.`);
  events = await res.text();
}

// The dust needs WebGL. With a graphics card this takes a few minutes; without
// one (the Action), Chrome draws it on the processor, which is slower but the same:
// ?dots= tells dust.js that this is fine.
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'],
});

/* ---------- one wallpaper: the home page's sections, then a card per page ---------- */
async function renderWall(wall) {
  const dir = join(ROOT, 'og', slugOf(wall));
  mkdirSync(dir, { recursive: true });
  // less motion: the dust is in place at once, and holds still for the picture
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', reducedMotion: 'reduce' });
  await ctx.addInitScript((w) => {
    localStorage.setItem('desk-welcomed', '1');
    sessionStorage.setItem('wallpaper', w);
  }, wall);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { throw e; });
  const save = async (name, isDefault) => {
    const jpg = await p.screenshot({ type: 'jpeg', quality: 80 });
    writeFileSync(join(dir, `${name}.jpg`), jpg);
    // the page's own card, for anything that asks without a wallpaper
    if (isDefault) writeFileSync(join(ROOT, 'og', `${name}.jpg`), jpg);
  };

  for (const id of [...(!only.length || only.includes('home') ? ['home'] : []), ...SECTIONS]) {
    if (events) await p.route(EVENTS_URL, (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: events }));
    await p.goto(`${BASE}/?dots=160000${id === 'home' ? '' : `&ws=${id}`}`, { waitUntil: 'networkidle' });
    await p.waitForFunction((x) => document.getElementById(x).classList.contains('is-active') && document.documentElement.classList.contains('dusted'), id);
    await p.waitForTimeout(id === 'activity' ? 1800 : 700); // the numbers and the graph are in
    await save(id === 'home' ? 'home' : `home-${id}`, wall === HOME_WALL);
  }

  if (pages.length) await p.goto(`${BASE}/tools/og/card.html?dots=160000`, { waitUntil: 'networkidle' });
  for (const pg of pages) {
    const scene = await p.evaluate((d) => window.draw(d), pg);
    if (scene !== pg.shape) throw new Error(`${pg.slug} has no shape in dust/shapes.js`);
    await p.waitForTimeout(60);
    await save(pg.slug, wall === WALLS[(pg.i * 4) % WALLS.length]);
  }
  await ctx.close();
  console.log(`og/${slugOf(wall)}/`);
}

// a few wallpapers at a time
const queue = process.env.WALL ? WALLS.filter((w) => slugOf(w) === process.env.WALL) : [...WALLS];
await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await renderWall(queue.shift()); }));
await browser.close();
