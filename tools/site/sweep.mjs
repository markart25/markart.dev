#!/usr/bin/env node
// tools/site/sweep.mjs — open the whole site in more than one browser engine
// and report where they disagree.
//
//   PLAYWRIGHT_MODULE=/path/to/playwright-core/index.mjs CHROMIUM=/path/to/chrome \
//     node tools/site/sweep.mjs [--engines chromium,firefox] [--base http://127.0.0.1:4173]
//                               [--out /some/dir] [--only check,check] [--no-sweep]
//   node tools/site/sweep.mjs --report [--out /some/dir]
//
// Two parts, both run in every engine:
//   1. the sweep: every page in sitemap.xml at desktop (1440) and phone (390)
//      width — script errors, files that fail to load, anything wider than
//      the screen, broken images, blank demo canvases;
//   2. the checks in sweep-checks.js, which use the pages (sort the projects,
//      search, run the demos, open the dialogs) and say what they saw.
// Then a few things that need a real click (clipboard, downloads, keys), and,
// in Chromium only, every page again set up as a touch-screen phone.
//
// --only takes names of checks, and sweep, touch or clicks for the other
// parts, so a run can be split over several terminals (with their own --out).
// Results go to <out>/results-<engine>.json. --report reads every results
// file there, including the one sweep-webkit.py writes for the system's
// WebKitGTK (Safari's engine), and prints the differences from Chromium.
// The site is served by whatever is at --base; start it first, e.g.
//   python3 -m http.server 4173 --bind 127.0.0.1

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback; };
const flag = (name) => args.includes(`--${name}`);
const BASE = opt('base', 'http://127.0.0.1:4173').replace(/\/$/, '');
const OUT = opt('out', join(tmpdir(), 'markart-sweep'));
const ONLY = opt('only', '').split(',').filter(Boolean);
const SIZES = { 1440: { width: 1440, height: 900 }, 390: { width: 390, height: 844 } };
const CHECKS = readFileSync(join(here, 'sweep-checks.js'), 'utf8');
const PATHS = [...readFileSync(join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1] || '/');
mkdirSync(OUT, { recursive: true });

if (flag('report')) { report(); process.exit(0); }

const pw = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core').catch(() => null);
if (!pw) { console.error('set PLAYWRIGHT_MODULE to playwright-core/index.mjs'); process.exit(2); }
const api = pw.default ?? pw;

for (const engine of opt('engines', 'chromium,firefox').split(',')) {
  const started = Date.now();
  // CHROMIUM names the Chromium to use when Playwright's own copy isn't the one installed (as tools/og does)
  // The dust is only drawn with a graphics card (without one the page shows the
  // wallpaper instead), so let the headless browser use it.
  const browser = await api[engine].launch(engine === 'chromium'
    ? { args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) }
    : { firefoxUserPrefs: { 'webgl.force-enabled': true } });
  const context = await browser.newContext({ viewport: SIZES[1440], acceptDownloads: true });
  const page = await context.newPage();

  // everything that goes wrong in a tab lands in the list this gives back
  const local = (url) => url.startsWith(BASE);
  const watch = (tab) => {
    const list = [];
    const note = (kind, what, url = '') => list.push(`${kind}: ${String(what).split('\n')[0].slice(0, 200)}${url && !local(url) ? ' (another site)' : ''}`);
    tab.on('pageerror', (e) => note('script error', e.message));
    tab.on('console', (m) => { if (m.type() === 'error') note('console', m.text()); });
    tab.on('response', (r) => { if (r.status() >= 400) note(`HTTP ${r.status()}`, r.url().replace(BASE, ''), r.url()); });
    tab.on('requestfailed', (r) => {
      const why = r.failure()?.errorText || '';
      if (/abort|cancel/i.test(why)) return; // the page moved on before the file arrived
      note('failed to load', `${r.url().replace(BASE, '')} ${why}`, r.url());
    });
    return list;
  };
  const errors = watch(page);
  const open = async (path, size) => {
    await page.setViewportSize(SIZES[size]);
    errors.length = 0;
    await page.goto(BASE + path, { waitUntil: 'load', timeout: 45000 });
    await page.evaluate(CHECKS);
  };
  const fresh = async (setup) => {
    await page.goto(`${BASE}/now/`, { waitUntil: 'load' });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    if (setup) await page.evaluate(`(${setup})()`);
  };

  const result = { engine, version: browser.version(), sweep: {}, checks: {}, clicks: {} };
  await page.goto(`${BASE}/now/`);
  result.userAgent = await page.evaluate(() => navigator.userAgent);
  await page.evaluate(CHECKS);
  const meta = await page.evaluate(() => SWEEP_CHECKS.map((c) => ({ name: c.name, path: c.path, width: c.width, shot: !!c.shot, setup: c.setup ? c.setup.toString() : null })));

  if (!flag('no-sweep') && (!ONLY.length || ONLY.includes('sweep'))) {
    // four pages at a time, each in a tab of its own
    const jobs = [1440, 390].flatMap((size) => PATHS.map((path) => ({ size, path })));
    for (const size of [1440, 390]) result.sweep[size] = Object.fromEntries(PATHS.map((p) => [p, null]));
    await Promise.all(Array.from({ length: 4 }, async () => {
      const tab = await (await browser.newContext({ viewport: SIZES[1440] })).newPage(), bad = watch(tab);
      while (jobs.length) {
        const { size, path } = jobs.shift();
        try {
          await tab.setViewportSize(SIZES[size]);
          bad.length = 0;
          await tab.goto(`${BASE}${path}?wall=sakura`, { waitUntil: 'load', timeout: 45000 });
          await tab.evaluate(CHECKS);
          result.sweep[size][path] = { ...(await tab.evaluate('SWEEP_PAGE()')), errors: [...bad] };
        } catch (e) { result.sweep[size][path] = { errors: [`could not check: ${e.message.split('\n')[0]}`] }; }
      }
      await tab.context().close();
    }));
    console.log(`${engine}: swept ${PATHS.length} pages at 1440 and 390`);
  }

  for (const c of meta) {
    if (ONLY.length && !ONLY.includes(c.name)) continue;
    try {
      await fresh(c.setup);
      await open(c.path, c.width);
      const value = await page.evaluate((name) => SWEEP_CHECKS.find((x) => x.name === name).run(), c.name);
      if (c.shot) await page.screenshot({ path: join(OUT, `${c.name}-${engine}.png`) });
      result.checks[c.name] = { ...value, errors: [...errors] };
    } catch (e) { result.checks[c.name] = { errors: [`check failed to run: ${e.message.split('\n')[0]}`, ...errors] }; }
    console.log(`${engine}: ${c.name}`);
  }

  // ---- things that only count with a real click or key press ----
  const clicks = {
    'glare: copy as text, save as image': async () => {
      await open('/glare/?wall=sakura', 1440);
      await page.waitForTimeout(3000);
      await page.locator('[data-save="text"]').click();
      await page.waitForTimeout(500);
      const copied = await page.locator('[data-save="text"]').innerText();
      const download = page.waitForEvent('download', { timeout: 8000 }).then((d) => d.suggestedFilename()).catch(() => 'no download');
      await page.locator('[data-save="png"]').click();
      return { copied: copied.replace(/\d+/g, '#'), saved: await download };
    },
    'wallpapers: copy and download a colour scheme; keys stay in the dialog': async () => {
      await open('/wallpapers/?wall=sakura', 1440);
      await page.waitForTimeout(1500);
      const dialogOpen = async () => !!(await page.locator('dialog.wg-dialog[open]').count());
      const here = () => new URL(page.url()).pathname === '/wallpapers/';
      await page.locator('.wg-export').nth(3).click();
      await page.locator('dialog.wg-dialog[open]').waitFor({ timeout: 5000 });
      await page.locator('.wg-dialog [data-copy]').click();
      await page.waitForTimeout(300);
      const copied = await page.locator('.wg-dialog [data-copy]').innerText();
      const download = page.waitForEvent('download', { timeout: 8000 }).then((d) => d.suggestedFilename()).catch(() => 'no download');
      await page.locator('.wg-dialog [data-save]').click();
      const saved = await download;
      // shortcuts belong to the page behind: w picks another wallpaper, q closes the page
      const wall = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent'));
      await page.keyboard.press('w');
      await page.keyboard.press('q');
      await page.waitForTimeout(1500); // long enough for the page to have gone, if q got through
      const shortcutsIgnored = here() && (await dialogOpen()) && wall === await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent'));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1500);
      const escapeClosesOnlyTheDialog = here() && !(await dialogOpen());
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1500);
      return { copied, saved, shortcutsIgnored, escapeClosesOnlyTheDialog, secondEscapeClosesThePage: !here() };
    },
    'ad blocker: copy link': async () => {
      await open('/pico-adblocker/?wall=sakura&domain=ads.criteo.com', 1440);
      await page.waitForTimeout(1200);
      await page.locator('#ab-demo .demo-share').click();
      await page.waitForTimeout(600);
      return { told: (await page.locator('.notify').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim().slice(0, 90)) };
    },
    'search with the keyboard, Enter opens the result at the words': async () => {
      await fresh();
      await open('/?wall=sakura', 1440);
      await page.waitForTimeout(1500);
      await page.keyboard.press('/');
      await page.waitForTimeout(400);
      const opened = await page.locator('.launch-input').count();
      await page.keyboard.type('sanitizer', { delay: 30 });
      await page.locator('.launch-text').first().waitFor({ timeout: 6000 }).catch(() => {});
      const rows = await page.locator('.launch-text').count();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(2500);
      const scrolled = await page.evaluate(() => scrollY > 200 || [...document.querySelectorAll('body *')].some((e) => e.scrollTop > 200));
      return { opened: !!opened, rows, landedOn: new URL(page.url()).pathname, scrolledToTheWords: scrolled };
    },
    'keys: 4 goes to the fourth section, ? opens the shortcut sheet, typing in the terminal': async () => {
      await fresh();
      await open('/?wall=sakura', 1440);
      await page.waitForTimeout(1500);
      await page.keyboard.press('4');
      await page.waitForTimeout(700);
      const hash = await page.evaluate(() => `#${new URLSearchParams(location.search).get('ws') || ''}`);
      await page.keyboard.press('?');
      await page.waitForTimeout(500);
      const sheet = await page.evaluate(() => [...document.querySelectorAll('.overlay.visible, .overlay.open, [class*="overlay"].visible')].length > 0);
      await page.keyboard.press('Escape');
      await page.keyboard.press('1');
      await page.waitForTimeout(700);
      await page.locator('#term-input').click();
      await page.keyboard.type('whoami', { delay: 20 });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(600);
      const last = await page.evaluate(() => document.getElementById('term-out').innerText.split('\n').map((l) => l.trim()).filter(Boolean).slice(-1)[0]);
      return { hash, sheet, terminalAnswered: !!last && !/^>/.test(last) };
    },
  };
  if (!ONLY.length || ONLY.includes('clicks')) {
    for (const [name, run] of Object.entries(clicks)) {
      try { result.clicks[name] = { ...(await run()), errors: [...errors] }; }
      catch (e) { result.clicks[name] = { errors: [`could not run: ${e.message.split('\n')[0]}`, ...errors] }; }
      console.log(`${engine}: ${name}`);
    }
  }

  // ---- the site as a touch-screen phone sees it ----
  // Only Chromium can pretend to be one (touch as the main pointer), so this
  // pass runs there. It is what catches a text box an iPhone would zoom in on.
  if (engine === 'chromium' && !flag('no-sweep') && (!ONLY.length || ONLY.includes('touch'))) {
    result.touch = {};
    const phone = await browser.newContext({ viewport: SIZES[390], hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
    const tp = await phone.newPage();
    for (const path of PATHS) {
      try {
        await tp.goto(`${BASE}${path}?wall=sakura`, { waitUntil: 'load', timeout: 45000 });
        await tp.evaluate(CHECKS);
        if (path === '/') { await tp.locator('[data-launch]').first().tap().catch(() => {}); await tp.waitForTimeout(400); } // the search box only exists once opened
        const seen = await tp.evaluate(async () => ({ touch: matchMedia('(pointer: coarse)').matches, smallFields: SWEEP_FIELDS(), ...(await SWEEP_PAGE()) }));
        result.touch[path] = { touch: seen.touch, smallFields: seen.smallFields, overflow: seen.overflow, wide: seen.wide };
      } catch (e) { result.touch[path] = { errors: [`could not check: ${e.message.split('\n')[0]}`] }; }
    }
    await phone.close();
    console.log(`${engine}: swept ${PATHS.length} pages as a touch-screen phone`);
  }

  await browser.close();
  const file = join(OUT, `results-${engine}.json`);
  let merged = result;
  if (ONLY.length && existsSync(file)) { // a partial run updates the earlier results
    merged = JSON.parse(readFileSync(file, 'utf8'));
    Object.assign(merged.checks, result.checks);
    Object.assign(merged.clicks ||= {}, result.clicks);
    if (result.touch) merged.touch = result.touch;
    if (Object.keys(result.sweep).length) merged.sweep = result.sweep;
  }
  writeFileSync(file, JSON.stringify(merged, null, 1));
  console.log(`${engine} ${result.version}: done in ${Math.round((Date.now() - started) / 1000)} s → ${file}`);
}
report();

function report() {
  const files = readdirSync(OUT).filter((f) => /^results-.+\.json$/.test(f));
  const runs = files.map((f) => JSON.parse(readFileSync(join(OUT, f), 'utf8')));
  if (!runs.length) { console.log(`no results in ${OUT}`); return; }
  const base = runs.find((r) => r.engine === 'chromium') || runs[0];
  const others = runs.filter((r) => r !== base);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const show = (v) => { const s = JSON.stringify(v); return s === undefined ? 'nothing' : s.length > 230 ? `${s.slice(0, 230)}…` : s; };
  console.log(`\n=== engines: ${runs.map((r) => `${r.engine} ${r.version}`).join(' · ')} (compared with ${base.engine})`);

  console.log('\n--- sweep: problems on a page');
  let problems = 0;
  for (const r of runs) for (const [size, pages] of Object.entries(r.sweep || {})) for (const [path, p] of Object.entries(pages)) {
    const bad = [...(p.errors || [])];
    if (p.overflow) bad.push(`${p.overflow}px wider than the screen (${(p.wide || []).join(', ')})`);
    if (p.brokenImages?.length) bad.push(`broken images: ${p.brokenImages.join(', ')}`);
    if (p.blankCanvases) bad.push(`${p.blankCanvases} blank demo canvas`);
    if (bad.length) { problems++; console.log(`${r.engine} ${size} ${path}\n    ${[...new Set(bad)].join('\n    ')}`); }
  }
  if (!problems) console.log('none');

  console.log(`\n--- sweep: pages that are built differently from ${base.engine}`);
  let diffs = 0;
  for (const r of others) for (const [size, pages] of Object.entries(r.sweep || {})) for (const [path, p] of Object.entries(pages)) {
    const b = base.sweep?.[size]?.[path];
    if (!b) continue;
    const d = ['title', 'els', 'demos', 'h1'].filter((k) => !same(p[k], b[k]));
    if (d.length) { diffs++; console.log(`${r.engine} ${size} ${path}: ${d.map((k) => `${k} ${show(b[k])} → ${show(p[k])}`).join('; ')}`); }
  }
  if (!diffs) console.log('none');

  console.log('\n--- as a touch-screen phone (Chromium set up as one)');
  const touch = Object.entries(base.touch || {});
  if (!touch.length) console.log('not run');
  else {
    const bad = touch.flatMap(([path, t]) => [
      ...(t.errors || []),
      ...(t.touch === false ? ['the browser did not act as a touch screen'] : []),
      ...(t.overflow ? [`${t.overflow}px wider than the screen (${(t.wide || []).join(', ')})`] : []),
      ...(t.smallFields?.length ? [`an iPhone would zoom in on: ${t.smallFields.join(', ')}`] : []),
    ].map((line) => `${path}  ${line}`));
    console.log(bad.length ? bad.join('\n') : `none on ${touch.length} pages`);
  }

  for (const part of ['checks', 'clicks']) {
    console.log(`\n--- ${part}`);
    for (const name of Object.keys(base[part] || {})) {
      const b = base[part][name];
      const lines = [];
      for (const r of runs) if (r[part]?.[name]?.errors?.length) lines.push(`    ${r.engine} errors: ${[...new Set(r[part][name].errors)].join(' | ')}`);
      for (const r of others) {
        const v = r[part]?.[name];
        if (!v) { lines.push(`    ${r.engine}: not run`); continue; }
        for (const k of new Set([...Object.keys(b), ...Object.keys(v)])) {
          if (k === 'errors' || k.startsWith('_')) continue;
          if (!same(b[k], v[k])) lines.push(`    ${k}: ${base.engine} ${show(b[k])}\n    ${' '.repeat(k.length)}  ${r.engine} ${show(v[k])}`);
        }
      }
      console.log(lines.length ? `DIFFERENT  ${name}\n${lines.join('\n')}` : `same       ${name}`);
      const info = Object.keys(b).filter((k) => k.startsWith('_'));
      if (info.length) console.log(`    ${runs.map((r) => `${r.engine}: ${info.map((k) => `${k.slice(1)} ${show(r[part]?.[name]?.[k])}`).join(', ')}`).join('\n    ')}`);
    }
  }
}
