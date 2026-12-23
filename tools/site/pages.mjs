// tools/site/pages.mjs — what the site is made of, for build.mjs and tools/og:
// its pages, its wallpapers and the sections of the home page.

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';

export const ROOT = join(import.meta.dirname, '..', '..');
export const read = (file) => readFileSync(join(ROOT, file), 'utf8');

// every folder with an index.html, however deep: 'mste', 'research/nbody'
export const PAGES = readdirSync(ROOT, { recursive: true }).filter((f) => /^(?!\.|tools\/|design-audit\/).*\/index\.html$/.test(f)).map(dirname).sort();

export const WALLS = [...read('theme.js').match(/WALLPAPERS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
// their short names, the same as slugOf() in theme.js; nginx puts them in og:image
export const slugOf = (url) => url.split('/').pop().replace(/\.[a-z]+$/i, '').toLowerCase().replace(/[\s_]+/g, '-');

// all but the first, which is the home page itself
export const HOME_SECTIONS = [...read('index.html').matchAll(/<section class="ws [^"]*" id="([^"]+)"/g)].map((m) => m[1]).slice(1);
