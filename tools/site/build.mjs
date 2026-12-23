// tools/site/build.mjs — small files worked out from the pages themselves.
//
//   search.json   the text of every page, by heading, for the launcher's
//                 "search inside pages"
//   updated.json  when each page's content last changed, from git (cache-bust
//                 bumps and shared bar edits don't count: only the <article>)
//   txt/          every page as plain text, for `curl markart.dev/mste`
//                 (nginx.conf sends command-line clients here); txt/index.txt
//                 is the front page. text.mjs turns the HTML into lines
//   sitemap.xml   the date of each page in updated.json, as its <lastmod>
//   solutions/index.json  one row per file in solutions/files/
//   docker/walls.conf     which wallpaper a link preview gets, for nginx
//   data-js-size  how much script the home page loads, gzipped, written into the
//                 pages that say so
//   deploy.json   the commit being built. Not committed (a commit can't name
//                 itself): the GitHub Action writes it just before the image
//                 is built, and /homeserver/ shows it when it is there
//
// Not shipped (tools/ is in .dockerignore). The GitHub Action runs it before
// the image is built; run it by hand after editing pages to refresh the
// committed copies:
//
//   node tools/site/build.mjs

import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { parse, sections, words, lay, fold, find, attr } from './text.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKIP = new Set(['tools', 'node_modules', 'design-audit', 'docker', 'og', 'projects', 'fonts', 'badges', 'demos']);

const text = (html) => words(parse(html));
const article = (html) => (html.match(/<article\b[^>]*>([\s\S]*)<\/article>/i) || html.match(/<main\b[^>]*>([\s\S]*)<\/main>/i) || [, ''])[1];

// every folder with an index.html, however deep
function pages(dir = '') {
  const out = [];
  for (const d of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith('.') || (!dir && SKIP.has(d.name))) continue;
    const rel = dir ? `${dir}/${d.name}` : d.name;
    if (existsSync(join(ROOT, rel, 'index.html'))) out.push(rel);
    out.push(...pages(rel));
  }
  return out;
}
const rels = pages().sort();

/* ---------- the size of the home page's scripts ---------- */
{ // first, because the search text has it too
  const files = [...readFileSync(join(ROOT, 'index.html'), 'utf8').matchAll(/<script\b[^>]*\bsrc="\/([^"?]+)/g)].map((m) => m[1]);
  const kb = Math.round(files.reduce((sum, f) => sum + gzipSync(readFileSync(join(ROOT, f)), { level: 5 }).length, 0) / 1000); // level 5, as nginx.conf has it
  for (const rel of rels) {
    const file = join(ROOT, rel, 'index.html'), was = readFileSync(file, 'utf8');
    const now = was.replace(/(data-js-size>)[^<]*/g, `$1~${kb} KB`);
    if (now !== was) writeFileSync(file, now);
  }
}

/* ---------- search.json ---------- */
// a page marked noindex is only reachable from where it is linked: not searched, not in the sitemap
const unlisted = new Set(rels.filter((rel) => /<meta name="robots" content="noindex">/.test(readFileSync(join(ROOT, rel, 'index.html'), 'utf8'))).map((rel) => `/${rel}/`));
const index = rels.filter((rel) => !unlisted.has(`/${rel}/`)).map((rel) => {
  const html = readFileSync(join(ROOT, rel, 'index.html'), 'utf8');
  const title = text(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || rel).replace(/ · markart\.dev$/, '');
  // split the article at its h2s: each part is searched, and shown, on its own
  const parts = sections(article(html)).map(([h, nodes]) => [h ? words(h) : '', words({ kids: nodes })]);
  return { u: `/${rel}/`, t: title, s: parts.filter(([, body]) => body) };
});
writeFileSync(join(ROOT, 'search.json'), JSON.stringify(index));

/* ---------- updated.json ---------- */
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const updated = {};
try {
  // a shallow clone has no history to read the dates from
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error('shallow clone');
  // how it is dressed doesn't count either: classes, styles, comments, line breaks
  const said = (html) => article(html).replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '').replace(/\?v=\d+/g, '').replace(/ (class|style)="[^"]*"/g, '').replace(/\s*[→↗]<\/a>/g, '</a>').replace(/\s+/g, ' ').replace(/ </g, '<');
  for (const rel of rels.filter((r) => !unlisted.has(`/${r}/`))) {
    const file = `${rel}/index.html`;
    const now = said(readFileSync(join(ROOT, file), 'utf8'));
    const log = git('log', '--format=%H %cs', '--', file).trim().split('\n').filter(Boolean);
    let date = null;
    // newest first: walk back while the article is still what it is today
    for (const line of log) {
      const [sha, day] = line.split(' ');
      let then = '';
      try { then = said(git('show', `${sha}:${file}`)); } catch { break; }
      if (then !== now) break;
      date = day;
    }
    // not committed yet, or edited since the last commit: today
    updated[`/${rel}/`] = date || new Date().toISOString().slice(0, 10);
  }
  writeFileSync(join(ROOT, 'updated.json'), JSON.stringify(updated));
} catch (e) {
  console.log(`updated.json: kept the previous one (${String(e.message).split('\n')[0]})`);
}
{ // search engines look at a page again when its date here changes
  const file = join(ROOT, 'sitemap.xml'), was = readFileSync(file, 'utf8');
  writeFileSync(file, was.replace(/(<loc>https:\/\/markart\.dev([^<]*)<\/loc>)(\s*<lastmod>[^<]*<\/lastmod>)?/g, (all, loc, page) => (updated[page] ? `${loc}\n    <lastmod>${updated[page]}</lastmod>` : all)));
  for (const { u } of index) if (!was.includes(`<loc>https://markart.dev${u}</loc>`)) console.log(`sitemap.xml: ${u} is not in it`);
}

/* ---------- txt/: what curl gets ---------- */
const home = readFileSync(join(ROOT, 'index.html'), 'utf8');
const all = (re, s = home) => [...s.matchAll(re)];
const wrap = (s) => fold(s, 68).map((l) => `    ${l}`).join('\n');
// A link's address goes under the text, by number: "pywal [3]"
const linker = () => {
  const list = [];
  return { list, link: (n) => {
    const href = n.tag === 'a' ? attr(n, 'href').replace(/^mailto:/, '').replace(/^\/(?!\/)/, 'https://markart.dev/') : '';
    if (!href || href[0] === '#') return '';
    return ` [${(list.includes(href) ? list.indexOf(href) : list.push(href) - 1) + 1}]`;
  } };
};
const page = (html, { list, link }) => lay(parse(html).kids, 74, link).concat(list.length ? '' : [], list.map((l, i) => `[${i + 1}] ${l}`)).map((l) => l && `  ${l}`).join('\n');
const about = page(home.match(/id="about-heading">[^<]*<\/h2>([\s\S]*?)<dl/)?.[1] || '', linker());
const facts = all(/<div><dt\b[^>]*>([\s\S]*?)<\/dt><dd\b[^>]*>([\s\S]*?)<\/dd><\/div>/g, home.match(/<dl class="facts">[\s\S]*?<\/dl>/)?.[0] || '').map((m) => `  ${text(m[1]).padEnd(18)}${text(m[2])}`).join('\n');
const projects = all(/<a class="prow" href="([^"]+)"[^>]*><span class="pr-name">([\s\S]*?)<\/span><span class="pr-tag">([\s\S]*?)<\/span><span class="pr-desc">([\s\S]*?)<\/span>/g)
  .map((m) => `  ${text(m[2]).padEnd(18)}https://markart.dev${m[1]}\n${wrap(text(m[4]))}`).join('\n\n');
const question = (slug) => text(home.match(new RegExp(`<div class="pv[^"]*" data-slug="${slug}">\\s*<h2 class="pv-q">([\\s\\S]*?)</h2>`))?.[1] || '');
const research = all(/<a class="prow rrow" href="(\/research\/[^"]+)" data-slug="([^"]+)"[^>]*><span class="r-title">((?:[^<]|<span class="nw">[^<]*<\/span>)*)<\/span>/g)
  .map((m) => `  ${text(m[3])}\n${wrap(question(m[2]))}\n    https://markart.dev${m[1]}`).join('\n\n');
const elsewhere = all(/<a class="rrow" href="([^"]+)"[^>]*><span class="r-title">[^<]*<\/span><span class="r-q">((?:[^<]|<span class="nw">[^<]*<\/span>)*)<\/span>/g)
  .map((m) => `  ${`https://markart.dev${m[1]}`.padEnd(33)}${text(m[2])}`).join('\n');
// the year as the home page draws it: a column a week, Sunday on top
const DAYS = JSON.parse(readFileSync(join(ROOT, 'contributions.json'), 'utf8')).contributions, STATS = JSON.parse(readFileSync(join(ROOT, 'stats.json'), 'utf8'));
const num = (n) => n.toLocaleString('en-GB'), lastYear = DAYS.reduce((sum, d) => sum + d.count, 0);
const lead = new Date(DAYS[0].date).getUTCDay();
const activity = `${Array.from({ length: 7 }, (_, row) => `  ${Array.from({ length: Math.ceil((lead + DAYS.length) / 7) }, (_, week) => ' ·░▒▓█'[(DAYS[week * 7 + row - lead]?.level ?? -1) + 1]).join('')}`.trimEnd()).join('\n')}\n\n  ${num(lastYear)} contributions in the last 12 months, more in https://markart.dev/stats/`;
const contact = all(/<span class="cr-label">([\s\S]*?)<\/span><span class="cr-value">([\s\S]*?)<\/span>/g).map((m) => `  ${text(m[1]).padEnd(18)}${text(m[2])}`).join('\n');
const rule = (t) => `\n${t}\n${'-'.repeat(t.length)}\n`;
for (const [name, got] of Object.entries({ about, facts, activity, projects, research, elsewhere, contact })) if (!got) throw new Error(`txt/: nothing found for ${name}: has the home page's HTML changed?`);
const txt = {}; // file name: text
txt.index = [
  'markart.dev',
  '===========',
  '',
  '  hi, i\'m mark. you asked with curl, so here is the site as text.',
  '  the real thing is made of dust, in your browser: https://markart.dev',
  rule('about'), about, '', facts,
  rule('projects'), projects,
  rule('research'), research,
  rule('activity'), activity,
  rule('elsewhere'), elsewhere,
  rule('contact'), contact,
  '',
  '  any page as text:  curl markart.dev/mste',
  '                     curl markart.dev/research/tiny-lm',
  '',
].join('\n');

/* ---------- solutions/index.json ---------- */
// Every file under solutions/files/ becomes a row on /solutions/. The name
// says what it is: dayN.py / dayNp2.py (Advent of Code, folder aoc-YYYY),
// 4A.py (Codeforces contest 4, problem A), CSES1635.py, BIO2026-1A.py.
// To add a solution, drop the file in and run this script.
{
  const base = join(ROOT, 'solutions', 'files');
  const out = [];
  for (const set of existsSync(base) ? readdirSync(base).sort() : []) {
    for (const file of readdirSync(join(base, set)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
      const src = readFileSync(join(base, set, file), 'utf8');
      const name = file.replace(/\.[a-z0-9]+$/i, '');
      let group = set, title = name, link = '', m;
      if ((m = set.match(/^aoc-(\d{4})$/)) && /^day\d+(p\d)?$/.test(name)) {
        const [, day, , part] = name.match(/^day(\d+)(p(\d))?$/);
        group = `Advent of Code ${m[1]}`; title = `Day ${day}, part ${part || 1}`; link = `https://adventofcode.com/${m[1]}/day/${day}`;
      } else if ((m = name.match(/^(\d+)([A-Z]\d?)$/))) {
        group = 'Codeforces'; title = `${m[1]}${m[2]}`; link = `https://codeforces.com/problemset/problem/${m[1]}/${m[2]}`;
      } else if ((m = name.match(/^CSES(\d+)$/))) {
        group = 'CSES'; title = `Task ${m[1]}`; link = `https://cses.fi/problemset/task/${m[1]}`;
      } else if ((m = name.match(/^BIO(\d{4})-(\d)([A-Z])$/))) {
        group = 'British Informatics Olympiad'; title = `${m[1]}, question ${m[2]}(${m[3].toLowerCase()})`;
      }
      const lang = { py: 'Python', rs: 'Rust', cpp: 'C++', c: 'C' }[file.split('.').pop()] || file.split('.').pop();
      out.push({ group, title, link, lang, file: `${set}/${file}`, lines: src.split('\n').filter((l) => l.trim()).length, bytes: Buffer.byteLength(src) });
    }
  }
  if (out.length) writeFileSync(join(ROOT, 'solutions', 'index.json'), JSON.stringify(out));
}

/* ---------- txt/, the pages ---------- */
// What scripts draw on their pages, as HTML, by the id of the element it goes in
const cells = (rows) => rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
const bars = (rows, say = num) => { const max = Math.max(...rows.map((r) => r[1])); return `<table>${cells(rows.map(([name, n]) => [name, '█'.repeat(Math.round((n / max) * 30)) || (n ? '▏' : ''), say(n)]))}</table>`; };
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
const drawn = () => {
  const { commits, repos, languages, upstream, generated } = STATS;
  // the longest streak, counted as in stats.js
  const on = [...new Set([...DAYS.filter((d) => d.count).map((d) => d.date), ...Object.keys(commits.byDay), ...(STATS.history || []).map(([d]) => d)])].sort();
  let run = 0; const streak = Math.max(...on.map((d, i) => (run = i && Date.parse(d) - Date.parse(on[i - 1]) === 864e5 ? run + 1 : 1)));
  const months = {}; for (const d of DAYS) months[d.date.slice(0, 7)] = (months[d.date.slice(0, 7)] || 0) + d.count;
  const done = JSON.parse(readFileSync(join(ROOT, 'solutions', 'index.json'), 'utf8'));
  const walls = readFileSync(join(ROOT, 'theme.js'), 'utf8').match(/WALLPAPERS = \[([\s\S]*?)\];/)[1];
  return {
    'st-updated': ` · updated ${day(generated)}`, 'st-contribs': num(lastYear), 'st-commits': num(commits.total), 'st-commits-lbl': `commits since ${day(commits.first).replace(/^\d+ /, '')}`, 'st-repos': repos.filter((r) => !r.fork).length, 'st-streak': `${streak} days`,
    'hour-chart': bars(commits.byHour.map((n, h) => [`${String(h).padStart(2, '0')}:00`, n])),
    'dow-chart': bars(commits.byWeekday.map((n, d) => [['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d], n])),
    'month-chart': bars(Object.entries(months).map(([m, n]) => [new Date(m).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }), n])),
    'lang-chart': bars(languages.filter((l) => l.share >= 0.0005).map((l) => [l.name, l.share]), (n) => `${(n * 100).toFixed(1)}%`),
    'repo-rows': cells([...repos].sort((a, b) => (a.pushed < b.pushed ? 1 : -1)).map((r) => [`<a href="${r.url}">${r.name}</a>${r.fork ? ' (fork)' : ''}`, r.language || '—', r.commits ? num(r.commits) : '—', day(r.pushed)])),
    'upstream-list': [...upstream].sort((a, b) => (a.merged < b.merged ? 1 : -1)).map((p) => `<li><a href="${p.url}">${p.repo} #${p.number}</a>, merged ${day(p.merged)}</li>`).join(''),
    'sol-list': `<ul>${[[done.length, 'solutions'], [num(done.reduce((sum, f) => sum + f.lines, 0)), 'lines of code, blank lines left out'], [new Set(done.map((f) => f.group)).size, 'places they come from']].map(([n, what]) => `<li><b>${n}</b><span>${what}</span></li>`).join('')}</ul>` + [...new Set(done.map((f) => f.group))].map((g) => `<h3>${g}</h3><table>${cells(done.filter((f) => f.group === g).map((f) => [f.link ? `<a href="${f.link}">${f.title}</a>` : f.title, `markart.dev/solutions/files/${f.file}`]))}</table>`).join(''),
    wg: [...walls.matchAll(/'([^']+)'/g)].map((m) => m[1].split('/').pop().replace(/\.[a-z]+$/i, '').toLowerCase().replace(/[\s_]+/g, '-')).map((w) => `<li>https://markart.dev/?wall=${w}</li>`).join(''),
  };
};
{
  const fill = drawn();
  for (const u of [...index.map((p) => p.u), ...unlisted]) {
    const links = linker(), url = `https://markart.dev${u}`, whole = readFileSync(join(ROOT, u, 'index.html'), 'utf8');
    let html = article(whole);
    // /start/ is a tool, with no text that says what it is
    if (unlisted.has(u)) html = `<p>${whole.match(/<meta name="description" content="([^"]*)"/)?.[1] || ''}</p>${html}`;
    for (const [id, what] of Object.entries(fill)) html = html.replace(new RegExp(`(<\\w+\\b[^>]*\\bid="${id}"[^>]*>)[^<]*`), (_, open) => open + what);
    const parts = sections(html), h1 = find({ kids: parts[0][1] }, (n) => n.tag === 'h1'), name = h1 ? words(h1, links.link) : u;
    const body = parts.map(([h, nodes]) => (h ? rule(words(h, links.link)) : '') + lay(nodes, 74, links.link).map((l) => l && `  ${l}`).join('\n')).join('\n');
    txt[u.slice(1, -1)] = `${name}\n${'='.repeat(name.length)}\n\n  ${url}\n\n${body}\n${links.list.length ? `${rule('links')}${links.list.map((l, i) => `  ${`[${i + 1}]`.padEnd(5)}${l}`).join('\n')}\n` : ''}\n  the front page:  curl markart.dev\n`;
  }
  // only now, when nothing can go wrong any more, do the old files go
  rmSync(join(ROOT, 'txt'), { recursive: true, force: true });
  for (const [name, said] of Object.entries(txt)) {
    mkdirSync(dirname(join(ROOT, 'txt', name)), { recursive: true });
    writeFileSync(join(ROOT, 'txt', `${name}.txt`), said);
  }
}

/* ---------- docker/walls.conf ---------- */
// nginx has to know the wallpapers to pick a link preview (see nginx.conf).
{
  const list = readFileSync(join(ROOT, 'theme.js'), 'utf8').match(/WALLPAPERS = \[([\s\S]*?)\];/)[1];
  // the same short names as slugOf() in theme.js
  const slugs = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1].split('/').pop().replace(/\.[a-z]+$/i, '').toLowerCase().replace(/[\s_]+/g, '-'));
  const share = (Math.floor(10000 / slugs.length) / 100).toFixed(2);
  // The other ways findWall() in theme.js lets a name be written: any case, _ or
  // a space for -, a file extension, or just a part of it (totoro). nginx can't
  // rewrite text, so the list goes in the string and one pattern reads the words
  // in the link, then looks for them, joined by -, in the first name that has them.
  const words = Math.max(...slugs.map((s) => s.split('-').length));
  const sep = '(?:[-_+]|%20)', more = Array.from({ length: words - 1 }, (_, i) => i + 2);
  const asked = `([a-z0-9]+)${more.map(() => `(?:${sep}+([a-z0-9]+))?`).join('')}`;
  const again = `\\1${more.map((n) => `(?(${n})-\\${n})`).join('')}`;
  const loose = `~*^${sep}*${asked}${sep}*(?:\\.[a-z]+)? walls: (?:[a-z0-9-]+ )*?(?<wall_found>[a-z0-9-]*${again}[a-z0-9-]*) `;
  // The home page's sections have previews of their own: /?ws=projects. The
  // picture is /og/<wallpaper>/home-projects.jpg, the words are these.
  const SECTIONS = {
    about: ['A bit about me', 'What I’m studying, what I run, and what I’m reading and playing right now.'],
    projects: ['Things I’ve built', 'Terminal apps, my dotfiles, electronics and more, each with its own page.'],
    research: ['Research projects', 'Experiments and write-ups on information theory, machine learning and complexity.'],
    activity: ['GitHub activity', 'My GitHub in numbers: contributions, streaks, and when I commit.'],
    elsewhere: ['Elsewhere', 'What I’m up to, what I use, my numbers, and a few things to take with you.'],
    contact: ['Contact', 'Say hi by email, GitHub or Discord.'],
  };
  const home = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const said = (prop) => home.match(new RegExp(`<meta property="og:${prop}" content="([^"$\\\\]*)">`))[1];
  const inHome = [...home.matchAll(/<section class="ws [^"]*" id="([^"]+)"/g)].map((m) => m[1]).slice(1);
  if (inHome.join() !== Object.keys(SECTIONS).join()) throw new Error(`walls.conf: the home page has the sections ${inHome.join(', ')}: update SECTIONS, then run tools/og/build.mjs home`);
  // The Action remakes the activity picture from each day's stats. Apps keep a
  // preview picture by its address, so the address has the day in it.
  const statsDay = JSON.parse(readFileSync(join(ROOT, 'stats.json'), 'utf8')).generated.slice(0, 10);
  const perWs = (name, normal, value) => `map $ws_asked ${name} {
    default "${normal}";
${inHome.map((id) => `    ${id} "${value(id, ...SECTIONS[id])}";`).join('\n')}
}`;
  writeFileSync(join(ROOT, 'docker', 'walls.conf'), `# Written by tools/site/build.mjs from the list in theme.js: don't edit.

# the wallpaper in the link, from a part of its name or a looser spelling
map "$arg_wall walls: ${slugs.join(' ')} " $wall_loose {
    default "";
    "${loose}" $wall_found;
}

# the wallpaper named in the link, if it is one of ours
map $arg_wall $wall_asked {
    default $wall_loose;
${slugs.map((s) => `    ${s} ${s};`).join('\n')}
}

# /now/index.html -> /now/
map $uri $wall_page {
    default $uri;
    "~^(?<wall_dir>.*/)index\\.html$" $wall_dir;
}

# A plain link gets one at random: a different one for each page, changed
# every day (UTC). It holds for the day so that whoever opens the link finds
# the wallpaper its preview showed.
map $time_iso8601 $wall_day {
    default "";
    "~^(?<wall_date>\\d+-\\d+-\\d+)" $wall_date;
}
split_clients "$wall_day$wall_page" $wall_today {
${slugs.map((s, i) => `    ${i === slugs.length - 1 ? '*' : `${share}%`} ${s};`).join('\n')}
}

map $wall_asked $wall {
    default $wall_asked;
    "" $wall_today;
}

# The section named in a link to the home page (/?ws=projects), and what its
# preview says. Without one, or on any other page, nothing changes.
map "$wall_page?$arg_ws" $ws_asked {
    default "";
${inHome.map((id) => `    "/?${id}" ${id};`).join('\n')}
}
${perWs('$ws_card', 'home.jpg', (id) => `home-${id}.jpg${id === 'activity' ? `?v=${statsDay}` : ''}`)}
${perWs('$ws_query', '', (id) => `&amp;ws=${id}`)}
${perWs('$ws_title', said('title'), (id, title) => `${title} · markart.dev`)}
${perWs('$ws_text', said('description'), (id, title, text) => text)}
# the words in index.html that those take the place of
map "" $home_title { default "${said('title')}"; }
map "" $home_text { default "${said('description')}"; }
`);
}

/* ---------- deploy.json ---------- */
try {
  const [sha, date, ...subject] = git('log', '-1', '--format=%H %cI %s').trim().split(' ');
  if (/^[0-9a-f]{40}$/.test(sha)) writeFileSync(join(ROOT, 'deploy.json'), JSON.stringify({ commit: sha, date, subject: subject.join(' ') }));
} catch {}

console.log(`site: ${index.length} pages indexed → search.json (${(JSON.stringify(index).length / 1024).toFixed(0)} KB), updated.json, txt/, deploy.json`);
