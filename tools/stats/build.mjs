// Builds /stats.json for the /stats/ page from public GitHub data.
//
//   GITHUB_TOKEN=$(gh auth token) node tools/stats/build.mjs
//
// The GitHub Action runs this on every build (and the daily 04:17 UTC one)
// with its own token, so visitors never spend GitHub's 60-requests-an-hour
// limit. Only public data is read. If anything fails, stats.json is left as it
// was, so a GitHub hiccup can't break a deploy.

import { writeFileSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const USER = 'markart25';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'stats.json');
const TZ = 'Europe/London';

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) {
  console.error('stats: set GITHUB_TOKEN (e.g. GITHUB_TOKEN=$(gh auth token))');
  process.exit(1);
}

async function gh(path) {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'markart.dev-stats',
    },
  });
  if (res.status === 409) return []; // empty repository
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${path}`);
  return res.json();
}

async function all(path) {
  const out = [];
  for (let page = 1; page <= 30; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const batch = await gh(`${path}${sep}per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

// hour 0-23 and weekday 0 (Mon) - 6 (Sun), in UK time
const ukParts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit' });
const DOW = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
// commit messages that swear stay on GitHub: the popup counts them but
// doesn't print the wording
const SWEARS = /\b(fuck\w*|shit\w*|crap|bitch\w*|bastard|dick|piss\w*|wank\w*|bollocks|twat|cunt\w*|arse\w*|asshole|damn)\b/i;

// YYYY-MM-DD and HH:MM in UK time, for the graph's day popups
const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const ukTime = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function uk(iso) {
  const p = Object.fromEntries(ukParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { hour: Number(p.hour), dow: DOW[p.weekday], month: `${p.year}-${p.month}` };
}

const repos = (await all(`users/${USER}/repos?type=owner&sort=pushed`)).filter((r) => !r.private);

const seen = new Set();
const byHour = Array(24).fill(0);
const byWeekday = Array(7).fill(0);
const byMonth = {};
const byDay = {}; // YYYY-MM-DD → [[repo, sha, HH:MM, first line of the message], ...]
let first = null, latest = null;

const rows = [];
const langBytes = {};
for (const r of repos) {
  const commits = r.size === 0 ? [] : await all(`repos/${r.full_name}/commits?author=${USER}`);
  let mine = 0;
  for (const c of commits) {
    if (seen.has(c.sha)) continue; // forks and mirrors can share history
    seen.add(c.sha);
    mine++;
    const when = c.commit?.author?.date;
    if (!when) continue;
    const t = uk(when);
    byHour[t.hour]++;
    byWeekday[t.dow]++;
    byMonth[t.month] = (byMonth[t.month] || 0) + 1;
    let msg = (c.commit.message || '').split('\n')[0].trim();
    if (SWEARS.test(msg)) msg = '';
    (byDay[ukDay.format(new Date(when))] ||= []).push([r.full_name, c.sha.slice(0, 7), ukTime.format(new Date(when)), msg.length > 100 ? `${msg.slice(0, 99)}…` : msg]);
    if (!first || when < first) first = when;
    if (!latest || when > latest) latest = when;
  }
  if (!r.fork) {
    const langs = await gh(`repos/${r.full_name}/languages`);
    for (const [k, v] of Object.entries(langs)) langBytes[k] = (langBytes[k] || 0) + v;
  }
  rows.push({
    name: r.name,
    url: r.html_url,
    description: r.description || '',
    language: r.language || '',
    fork: r.fork,
    stars: r.stargazers_count,
    created: r.created_at,
    pushed: r.pushed_at,
    commits: mine,
  });
}

// pull requests merged into other people's repos
const prs = await gh(`search/issues?q=${encodeURIComponent(`is:pr is:merged author:${USER} -user:${USER}`)}&per_page=50`);
const upstream = (prs.items || []).map((p) => ({
  title: p.title,
  url: p.html_url,
  repo: p.repository_url.split('/').slice(-2).join('/'),
  number: p.number,
  merged: p.pull_request?.merged_at || p.closed_at,
}));

for (const list of Object.values(byDay)) list.sort((a, b) => (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0));

const total = Object.values(langBytes).reduce((a, b) => a + b, 0);
const languages = Object.entries(langBytes)
  .sort((a, b) => b[1] - a[1])
  .map(([name, bytes]) => ({ name, bytes, share: total ? bytes / total : 0 }));

const stats = {
  generated: new Date().toISOString(),
  user: USER,
  timezone: TZ,
  repos: rows,
  languages,
  commits: { total: seen.size, first, latest, byHour, byWeekday, byMonth, byDay },
  upstream,
};

const tmp = OUT + '.tmp';
writeFileSync(tmp, JSON.stringify(stats));
renameSync(tmp, OUT);
console.log(`stats: ${rows.length} repos, ${seen.size} commits, ${languages.length} languages, ${upstream.length} upstream PRs → stats.json`);
