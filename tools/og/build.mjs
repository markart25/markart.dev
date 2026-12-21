// tools/og/build.mjs — renders the 1200×630 link-preview images in /og/:
// every page in every wallpaper, as /og/<wallpaper>/<page>.jpg. /og/<page>.jpg
// is a copy of one of them, for anything that asks without a wallpaper.
//
// Not part of the site and not shipped (tools/ is in .dockerignore). Run it
// when a page's title, description or screenshot changes, or for a new page:
//
//   python3 -m http.server 4173            # from the repo root, in another shell
//   npm i -g playwright && npx playwright install chromium   # once
//   node tools/og/build.mjs                # all pages
//   node tools/og/build.mjs mste tennis    # just these
//   node tools/og/build.mjs home           # the home page and its workspaces
//   node tools/og/build.mjs home-projects  # one workspace (/?ws=projects)
//
// Env: BASE (default http://127.0.0.1:4173), PLAYWRIGHT_MODULE (path to
// playwright or playwright-core if it isn't resolvable), CHROMIUM (binary).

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
  const ws = html.match(/<body[^>]*data-ws="([^"]+)"/)?.[1] || 'projects';
  const path = html.match(/<main[^>]*data-title="([^"]+)"/)?.[1] || `~/${rel}`;
  const slug = rel.replace(/\//g, '-');
  const kind = rel.startsWith('research/') ? 'research' : rel.startsWith('resources/') ? 'resource' : rel === 'tennis' || rel === 'unixporn-dots' ? 'open source' : ws === 'projects' ? 'project' : 'page';
  return { rel, slug, url: `/${rel}/`, title, desc, tags: meta ? text(meta[1]) : '', ws, path, kind };
}
const dirs = readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(ROOT, d.name, 'index.html')) && d.name !== 'research')
  .map((d) => d.name);
const nested = (dir) => readdirSync(join(ROOT, dir)).filter((d) => existsSync(join(ROOT, dir, d, 'index.html'))).map((d) => `${dir}/${d}`);
const research = [...nested('research'), ...nested('resources')];
let pages = [...dirs, ...research].map((rel, i) => ({ ...readPage(rel), i }));
if (only.length) pages = pages.filter((p) => only.includes(p.slug) || only.includes(p.rel));

// real screenshots where a project has one; otherwise the preview art from
// the home page's projects window is captured instead
const SHOTS = {
  mste: 'projects/thumbs/mste.webp',
  vibe: 'projects/thumbs/vibe.webp',
  labscreen: 'projects/thumbs/labscreen.webp',
  shellfish: 'projects/thumbs/shellfish.webp',
  glare: 'projects/thumbs/glare.webp',
  'unixporn-dots': 'projects/thumbs/unixporn-dots.webp',
  'blackjack-rust': 'projects/thumbs/blackjack.webp',
  markdots: 'projects/thumbs/markdots.webp',
  markfolio: 'projects/thumbs/markfolio-2025.webp',
};
const PREVIEW_ART = ['dice-bot', 'homeserver', 'facial-sentiment', 'handheld-gps', 'pico-adblocker', 'tennis'];
const WALLS = JSON.parse(readFileSync(join(ROOT, 'theme.js'), 'utf8').match(/WALLPAPERS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
const HOME_WALL = '/wallpapers/bluelake.jpg';
// the same short names as slugOf() in theme.js; nginx puts them in og:image
const slugOf = (u) => u.split('/').pop().replace(/\.[a-z]+$/i, '').toLowerCase().replace(/[\s_]+/g, '-');

// the home page's workspaces: each card is a picture of that workspace
const WORKSPACES = [...readFileSync(join(ROOT, 'index.html'), 'utf8').matchAll(/<section class="ws [^"]*" id="([^"]+)"/g)].map((m) => m[1]).slice(1)
  .filter((id) => !only.length || only.includes('home') || only.includes(`home-${id}`));
// The activity feed, fetched once and given to every wallpaper: GitHub only
// allows 60 of these an hour.
const EVENTS_URL = 'https://api.github.com/users/markart25/events/public';
let events = null;
if (WORKSPACES.includes('activity')) {
  const token = process.env.GITHUB_TOKEN; // in the Action, whose address is shared with other people's builds
  const res = await fetch(EVENTS_URL, token ? { headers: { authorization: `Bearer ${token}` } } : {});
  if (!res.ok) throw new Error(`GitHub's event feed: ${res.status}. Try again later, or the activity card would have an empty feed.`);
  events = await res.text();
}

const dataUrl = (buf, type) => `data:${type};base64,${buf.toString('base64')}`;
const fileUrl = (rel) => dataUrl(readFileSync(join(ROOT, rel)), rel.endsWith('.webp') ? 'image/webp' : 'image/png');

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

/* ---------- one wallpaper: the live desktop in it, then a card per page ---------- */
async function renderWall(wall) {
/* the live desktop: home card, markart.dev's shot, preview art */
const desk = await browser.newContext({ viewport: { width: 1600, height: 840 }, deviceScaleFactor: 2 });
await desk.addInitScript((w) => {
  sessionStorage.setItem('booted', '1');
  localStorage.setItem('desk-welcomed', '1');
  if (!sessionStorage.getItem('wallpaper')) sessionStorage.setItem('wallpaper', w);
}, wall);
const dp = await desk.newPage();
await dp.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await dp.waitForFunction(() => sessionStorage.getItem('accent'), null, { timeout: 8000 }).catch(() => {});
await dp.waitForTimeout(1500);
const homeShot = await dp.screenshot({ type: 'png', scale: 'css' });
const wsShots = {};
for (const id of WORKSPACES) {
  if (events) await dp.route(EVENTS_URL, (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: events }));
  await dp.goto(`${BASE}/?ws=${id}`, { waitUntil: 'networkidle' });
  await dp.waitForFunction((x) => document.getElementById(x).classList.contains('is-active'), id);
  await dp.waitForTimeout(2500); // the windows, numbers and graph have settled
  wsShots[id] = await dp.screenshot({ type: 'png', scale: 'css' });
}
const art = {};
for (const slug of PREVIEW_ART.filter((x) => pages.some((pg) => pg.slug === x))) {
  await dp.goto(`${BASE}/?ws=projects`, { waitUntil: 'networkidle' });
  await dp.waitForTimeout(500);
  // ask until that project's own art is the one on screen
  await dp.waitForFunction((s) => {
    document.querySelector(`.prow[data-slug="${s}"]`)?.focus();
    const m = document.querySelector(`.pv.is-shown[data-slug="${s}"] .pv-media`)?.getBoundingClientRect();
    return m && m.width > 100 && m.left >= 0 && m.right <= innerWidth;
  }, slug, { polling: 200 });
  await dp.waitForTimeout(900);
  // crop tight around the art itself (plus a margin), not the whole panel
  const measure = () => dp.evaluate((s) => {
    const media = document.querySelector(`.pv.is-shown[data-slug="${s}"] .pv-media`);
    if (!media) return null;
    const m = media.getBoundingClientRect();
    // the tight box around what's actually drawn: text, plus empty leaf
    // elements like avatars (the stamp is positioned off in a corner, skip it)
    const kids = [];
    const walker = document.createTreeWalker(media, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === 1 && (n.closest('.stamp') || n.children.length || n.textContent.trim())) continue;
      if (n.nodeType === 3 && (!n.textContent.trim() || n.parentElement.closest('.stamp'))) continue;
      if (n.nodeType === 3) { const r = document.createRange(); r.selectNodeContents(n); kids.push(...r.getClientRects()); }
      else kids.push(n.getBoundingClientRect());
    }
    kids.splice(0, kids.length, ...kids.filter((r) => r.width && r.height));
    const pad = 30;
    const x0 = Math.max(m.left, Math.min(...kids.map((r) => r.left)) - pad);
    const y0 = Math.max(m.top, Math.min(...kids.map((r) => r.top)) - pad);
    const x1 = Math.min(m.right, Math.max(...kids.map((r) => r.right)) + pad);
    const y1 = Math.min(m.bottom, Math.max(...kids.map((r) => r.bottom)) + pad);
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }, slug);
  // only once it has stopped moving: the same box twice running
  let clip = null;
  for (let tries = 0, last = ''; ; tries++) {
    clip = await measure();
    const now = JSON.stringify(clip);
    if (clip?.width > 40 && clip?.height > 40 && now === last) break;
    if (tries > 40) throw new Error(`${slug} never settled in ${wall}: ${now}`);
    last = now;
    if (!clip) await dp.evaluate((s) => document.querySelector(`.prow[data-slug="${s}"]`)?.focus(), slug);
    await dp.waitForTimeout(250);
  }
  art[slug] = await dp.screenshot({ type: 'png', clip });
}
await desk.close();

/* the cards: one page, drawn again for each */
const dir = join(ROOT, 'og', slugOf(wall));
mkdirSync(dir, { recursive: true });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 } });
await ctx.addInitScript((w) => {
  sessionStorage.setItem('wallpaper', w);
  sessionStorage.removeItem('accent');
  sessionStorage.removeItem('palette');
}, wall);
const p = await ctx.newPage();
await p.goto(`${BASE}/tools/og/card.html`, { waitUntil: 'networkidle' });
// a wallpaper with no strong colour never sets an accent
await p.waitForFunction(() => sessionStorage.getItem('accent'), null, { timeout: 2500 }).catch(() => {});
async function card(name, data, isDefault) {
  await p.evaluate((d) => window.render(d), data);
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    window.fit();
  });
  await p.waitForTimeout(120);
  const jpg = await p.screenshot({ type: 'jpeg', quality: 78 });
  writeFileSync(join(dir, `${name}.jpg`), jpg);
  // the page's own card, for anything that asks without a wallpaper
  if (isDefault) writeFileSync(join(ROOT, 'og', `${name}.jpg`), jpg);
}
if (!only.length || only.includes('home')) await card('home', { raw: dataUrl(homeShot, 'image/png') }, wall === HOME_WALL);
for (const id of WORKSPACES) await card(`home-${id}`, { raw: dataUrl(wsShots[id], 'image/png') }, wall === HOME_WALL);
for (const pg of pages) {
  let img = null;
  if (SHOTS[pg.slug]) img = fileUrl(SHOTS[pg.slug]);
  else if (art[pg.slug]) img = dataUrl(art[pg.slug], 'image/png');
  else if (pg.slug === 'markart-dev') img = dataUrl(homeShot, 'image/png');
  await card(pg.slug, { ...pg, img }, wall === WALLS[(pg.i * 4) % WALLS.length]);
}
await ctx.close();
console.log(`og/${slugOf(wall)}/`);
}

// a few wallpapers at a time
const queue = [...WALLS];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await renderWall(queue.shift()); }));
await browser.close();
