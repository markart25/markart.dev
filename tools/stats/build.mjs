// Builds /stats.json for the /stats/ page from public GitHub data.
//
//   GITHUB_TOKEN=$(gh auth token) node tools/stats/build.mjs
//
// The GitHub Action runs this on every build (and the daily 01:17 UTC one)
// with its own token, so visitors never spend GitHub's 60-requests-an-hour
// limit. Only public data is read. If anything fails, stats.json is left as it
// was, so a GitHub hiccup can't break a deploy.

import { writeFileSync, renameSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const USER = 'markart25';
const OUT = join(import.meta.dirname, '..', '..', 'stats.json');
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
const ukParts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23', weekday: 'short' });
const DOW = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
// commit messages that swear stay on GitHub: the popup counts them but
// doesn't print the wording
const SWEARS = /\b(fuck\w*|shit\w*|crap|bitch\w*|bastard|dick|piss\w*|wank\w*|bollocks|twat|cunt\w*|arse\w*|asshole|damn)\b/i;
const UNSAID = ['8679340']; // the same for this one: what it names isn't on the site any more

// YYYY-MM-DD and HH:MM in UK time, for the graph's day popups
const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const ukTime = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function uk(iso) {
  const p = Object.fromEntries(ukParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { hour: Number(p.hour), dow: DOW[p.weekday] };
}

const repos = (await all(`users/${USER}/repos?type=owner&sort=pushed`)).filter((r) => !r.private);

const seen = new Set();
const byHour = Array(24).fill(0);
const byWeekday = Array(7).fill(0);
const byDay = {}; // YYYY-MM-DD → [[repo, sha, HH:MM, first line of the message], ...]
let first = null;

const rows = [];
const langBytes = {};

// Lines of text in each repo over time: additions minus deletions, summed
// commit by commit. One request per commit, so what each commit added and
// removed is remembered in lines-cache.json (committed) and only new commits
// are asked for.
const CACHE = join(import.meta.dirname, 'lines-cache.json');
const lineCache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
// saved on the way out whatever happens, so a run that dies half-way (a rate
// limit, say) still keeps what it fetched and the next run asks for less
process.on('SIGTERM', () => process.exit(1)); // the Action's time limit
process.on('exit', () => { try { writeFileSync(CACHE, JSON.stringify(lineCache)); } catch {} });
const growth = {}; // repo name → [[YYYY-MM-DD, lines after that day's commits], ...]
async function linesOf(repo, c) {
  if (c.parents && c.parents.length > 1) return [0, 0]; // a merge repeats what its commits already counted
  if (!lineCache[c.sha]) {
    const d = await gh(`repos/${repo}/commits/${c.sha}`);
    lineCache[c.sha] = [d.stats?.additions || 0, d.stats?.deletions || 0];
  }
  return lineCache[c.sha];
}
for (const r of repos) {
  const commits = await all(`repos/${r.full_name}/commits?author=${USER}`); // an empty repo answers 409, see gh(); its size says 0 for a new small one too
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
    let msg = (c.commit.message || '').split('\n')[0].trim();
    if (SWEARS.test(msg) || UNSAID.includes(c.sha.slice(0, 7))) msg = '';
    (byDay[ukDay.format(new Date(when))] ||= []).push([r.full_name, c.sha.slice(0, 7), ukTime.format(new Date(when)), msg.length > 100 ? `${msg.slice(0, 99)}…` : msg]);
    if (!first || when < first) first = when;
  }
  if (!r.fork && commits.length) {
    try {
      let lines = 0; const days = new Map();
      const oldestFirst = commits.filter((c) => c.commit?.author?.date).sort((a, b) => (a.commit.author.date < b.commit.author.date ? -1 : 1));
      for (const c of oldestFirst) {
        const [add, del] = await linesOf(r.full_name, c);
        lines += add - del;
        days.set(ukDay.format(new Date(c.commit.author.date)), lines);
      }
      growth[r.name] = [...days];
    } catch (e) {
      console.log(`stats: no line history for ${r.name} (${e.message})`);
    }
  }
  let bytes = 0; // bytes of code GitHub counts in the repo (the projects list sorts by it)
  if (!r.fork) {
    const langs = await gh(`repos/${r.full_name}/languages`);
    for (const [k, v] of Object.entries(langs)) { langBytes[k] = (langBytes[k] || 0) + v; bytes += v; }
  }
  rows.push({
    name: r.name,
    url: r.html_url,
    language: r.language || '',
    fork: r.fork,
    stars: r.stargazers_count,
    created: r.created_at,
    pushed: r.pushed_at,
    commits: mine,
    bytes,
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

// Extras for the home page: followers, the all-time number of contributions,
// and the count for each day that had any (the line graph's "lifetime").
// What can't be had stays as it was: not worth failing the build for.
const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
let { followers, contributions, history } = old, heatmap = null;
try {
  followers = (await gh(`users/${USER}`)).followers ?? followers;
} catch (e) { console.log(`stats: kept the last follower count (${e.message})`); }
try {
  // the service contributions.json comes from; y=all gives every year
  const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${USER}?y=all`, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const every = await res.json();
  // somebody else's service: only days and numbers may come in
  every.contributions = (every.contributions || []).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d.date) && Number.isInteger(d.count));
  const sum = Object.entries(every.total || {}).reduce((n, [year, count]) => n + (/^\d{4}$/.test(year) ? count : 0), 0);
  if (sum > 0) contributions = sum;
  const now = ukDay.format(new Date());
  const counted = (every.contributions || []).filter((d) => d.count > 0 && d.date <= now).map((d) => [d.date, d.count]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (counted.length) history = counted;
  // contributions.json (the heatmap) comes from the same answer, so the two files agree.
  // The levels are worked out here, in quarters of the busiest day, as GitHub does. Its own come a calendar year at
  // a time: in January one commit would be as bright as 29 in December. And one huge day (over twice what 95% of
  // the days stay under) doesn't set the scale, or it would leave all the others the palest
  const year = (every.contributions || []).filter((d) => d.date <= now).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-366);
  const busy = year.map((d) => d.count).filter(Boolean).sort((a, b) => a - b), most = busy.at(-1) || 1, usual = busy[Math.ceil(busy.length * 0.95) - 1];
  const top = most > 2 * usual ? usual : most;
  for (const d of year) d.level = Math.min(4, Math.ceil((d.count / top) * 4));
  if (year.length === 366) heatmap = { total: { lastYear: year.reduce((n, d) => n + d.count, 0) }, contributions: year };
} catch (e) { console.log(`stats: kept the last all-time contributions (${e.message})`); }

const total = Object.values(langBytes).reduce((a, b) => a + b, 0);
const languages = Object.entries(langBytes)
  .sort((a, b) => b[1] - a[1])
  .map(([name, bytes]) => ({ name, bytes, share: total ? bytes / total : 0 }));

const stats = {
  generated: new Date().toISOString(),
  user: USER,
  followers,
  contributions,
  history,
  repos: rows,
  languages,
  growth,
  commits: { total: seen.size, first, byHour, byWeekday, byDay },
  upstream,
};

const tmp = OUT + '.tmp';
writeFileSync(tmp, JSON.stringify(stats));
renameSync(tmp, OUT);
if (heatmap) writeFileSync(join(dirname(OUT), 'contributions.json'), JSON.stringify(heatmap));
console.log(`stats: ${rows.length} repos, ${seen.size} commits, ${languages.length} languages, ${upstream.length} upstream PRs → stats.json`);
