// /stats.json (built in the GitHub Action) feeds the ~/stats window, the
// fastfetch line and the graph's day popups: fetched once, shared
const STATS = (window.Desk?.stats?.() ?? fetch('/stats.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
let FEED_EVENTS = [];

(async () => {
  const user = 'markart25';

  // Contributions come from /contributions.json (same-origin, never blocked).
  // The file is refreshed on each deploy. Events come from GitHub's public API
  // for the activity feed.
  //
  // GitHub serves public events with Cache-Control: max-age=300 for both
  // browsers and their own CDN, so there's an unavoidable ~5min lag between
  // `git push` and this indicator catching up. Let the browser honour that
  // max-age for the events endpoint — unauthenticated GitHub is 60 req/hr/IP,
  // and conditional requests still count against it without an auth header.
  const [contribsRes, eventsRes] = await Promise.allSettled([
    fetch('/contributions.json', { cache: 'no-cache' }),
    fetch(`https://api.github.com/users/${user}/events/public`),
  ]);

  let contribs = null;
  if (contribsRes.status === 'fulfilled' && contribsRes.value.ok) {
    try { contribs = await contribsRes.value.json(); } catch {}
  }

  let events = [];
  if (eventsRes.status === 'fulfilled' && eventsRes.value.ok) {
    try { events = await eventsRes.value.json(); } catch {}
  }
  if (!Array.isArray(events)) events = [];
  // GitHub doesn't promise an order (pushes from one day can come back
  // oldest-first), so sort newest-first before anything reads "the latest".
  events = events.filter((e) => e && e.created_at && e.repo)
    .sort((x, y) => (x.created_at < y.created_at ? 1 : x.created_at > y.created_at ? -1 : 0));
  FEED_EVENTS = events;

  if (!contribs && !events.length) {
    // Keep the workspace (it's part of the desktop); just say what happened
    const feed = document.getElementById('activity-feed');
    if (feed) {
      feed.textContent = '';
      const p = document.createElement('p');
      p.className = 'activity-offline';
      p.textContent = 'couldn’t reach GitHub just now. Try again in a bit.';
      feed.appendChild(p);
    }
    const layout = document.querySelector('.win-graph .contrib-layout');
    if (layout) {
      layout.textContent = '';
      const p = document.createElement('p');
      p.className = 'activity-offline';
      p.textContent = 'the contribution graph couldn’t load. It’ll be back on the next visit.';
      layout.appendChild(p);
    }
    return;
  }

  if (contribs?.contributions?.length) {
    buildGraph(contribs.contributions);
    buildStats(contribs, events);
  } else if (events.length) {
    buildGraphFromEvents(events);
    buildStatsFromEvents(events);
  }

  if (events.length) {
    buildFeed(events);
    buildLastPush(events);
  } else {
    // No events: replace the loading skeleton with a note
    const feed = document.getElementById('activity-feed');
    document.querySelector('.feed-skeleton')?.remove();
    if (feed) {
      const p = document.createElement('p');
      p.className = 'activity-offline';
      p.textContent = 'no public events right now (GitHub rate-limits this feed).';
      feed.appendChild(p);
    }
  }
})();

function buildLastPush(events) {
  const el = document.getElementById('last-push');
  const when = document.getElementById('last-push-when');
  if (!el || !when) return;
  const push = events.find(e => e.type === 'PushEvent');
  if (!push) return;
  const ago = (Date.now() - new Date(push.created_at).getTime()) / 1000;
  const label = el.querySelector('.lp-label');
  if (ago < 3600) {
    // Within the last hour — hot signal
    if (label) label.textContent = 'coding now';
    when.textContent = timeAgo(new Date(push.created_at));
    el.classList.add('is-hot');
  } else {
    when.textContent = timeAgo(new Date(push.created_at));
  }
  el.hidden = false;
}

function timeAgo(date) {
  const s = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (s < 60)            return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60)            return m + 'm ago';
  const h = Math.floor(m / 60);
  if (h < 24)            return h + 'h ago';
  const d = Math.floor(h / 24);
  if (d < 30)            return d + 'd ago';
  const mo = Math.floor(d / 30);
  if (mo < 12)           return mo + 'mo ago';
  return Math.floor(mo / 12) + 'y ago';
}

/* ---------- Graph from real contribution data ---------- */

function buildGraph(days) {
  const wrapper = document.getElementById('contrib-wrapper');
  if (!wrapper) return;

  // Align first entry to its Sunday column by padding
  // (the dates are plain days, which JS reads as UTC midnight: ask for the UTC
  // day, or visitors west of the UK get the whole graph one row off)
  const firstDow = new Date(days[0].date).getUTCDay();
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (const d of days) cells.push(d);

  // Pad to a whole number of weeks with "future" placeholders
  while (cells.length % 7 !== 0) cells.push({ future: true });

  const render = () => {
    wrapper.innerHTML = '';

    // Minimum cell pitch: 9px cell + 3px gap. Day-label column eats ~30px.
    const CELL_PITCH = 12;
    const DAY_COL = 34;
    // the largest square cell that still leaves the rest of the workspace
    // room on short screens
    const MAX_PITCH = Math.max(15, Math.min(34, Math.floor((innerHeight * 0.34 - 70) / 7)));
    const available = Math.max(wrapper.clientWidth, 280) - DAY_COL;
    const weeksPerRow = Math.max(8, Math.floor(available / CELL_PITCH));

    const totalWeeks = cells.length / 7;
    const rowCount = Math.ceil(totalWeeks / weeksPerRow);
    // If it fits in one row, just render it — no divider.
    // Otherwise, balance the rows so they're roughly equal width.
    const weeksEach = Math.ceil(totalWeeks / rowCount);
    // Stretch the cells so the year fills the window's width
    const pitch = Math.max(CELL_PITCH, Math.min(MAX_PITCH, Math.floor(available / weeksEach)));
    wrapper.style.setProperty('--cell', `${pitch - 3}px`);

    let lastMonth = -1;
    for (let r = 0; r < rowCount; r++) {
      const start = r * weeksEach;
      const end = Math.min(start + weeksEach, totalWeeks);
      const chunk = cells.slice(start * 7, end * 7);
      if (r > 0) {
        const divider = document.createElement('div');
        divider.className = 'contrib-row-divider';
        wrapper.appendChild(divider);
      }
      const built = renderRow(chunk, lastMonth);
      wrapper.appendChild(built.row);
      lastMonth = built.lastMonth;
    }
  };

  render();
  DayPop.wire(wrapper, days);

  // Re-render on resize so the row count adapts (debounced)
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { render(); DayPop.wire(wrapper, days); }, 120);
  });
}

function renderRow(cells, startingLastMonth = -1) {
  const row = document.createElement('div');
  row.className = 'contrib-row';

  const weeks = cells.length / 7;

  // Month label row, offset by the day-label column
  const monthsWrap = document.createElement('div');
  monthsWrap.className = 'contrib-months-wrap';
  const monthSpacer = document.createElement('div');
  monthSpacer.className = 'contrib-side-spacer';
  monthsWrap.appendChild(monthSpacer);

  const monthsRow = document.createElement('div');
  monthsRow.className = 'contrib-months';
  let lastMonth = startingLastMonth;
  for (let w = 0; w < weeks; w++) {
    const firstOfWeek = cells[w * 7];
    const span = document.createElement('span');
    if (firstOfWeek?.date) {
      const m = new Date(firstOfWeek.date).getUTCMonth();
      if (m !== lastMonth) {
        span.textContent = new Date(firstOfWeek.date).toLocaleString('en', { month: 'short', timeZone: 'UTC' });
        lastMonth = m;
      }
    }
    monthsRow.appendChild(span);
  }
  monthsWrap.appendChild(monthsRow);

  // Day labels + grid
  const content = document.createElement('div');
  content.className = 'contrib-content';

  const daysCol = document.createElement('div');
  daysCol.className = 'contrib-days';
  ['', 'Mon', '', 'Wed', '', 'Fri', ''].forEach(label => {
    const s = document.createElement('span');
    s.textContent = label;
    daysCol.appendChild(s);
  });

  const grid = document.createElement('div');
  grid.className = 'contrib-grid';

  cells.forEach((cell, i) => {
    const el = document.createElement('div');
    el.className = 'contrib-cell';
    el.style.setProperty('--ci', i);
    if (!cell) {
      el.dataset.level = 0;
    } else if (cell.future) {
      el.dataset.future = '1';
    } else {
      el.dataset.level = cell.level ?? 0;
      el.dataset.date = cell.date;
      const what = `${dayName(cell.date)} · ${cell.count || 'no'} contribution${cell.count !== 1 ? 's' : ''}`;
      el.title = what;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', `${what}. Show what happened`);
      el.tabIndex = -1;
    }
    grid.appendChild(el);
  });

  content.append(daysCol, grid);
  row.append(monthsWrap, content);
  return { row, lastMonth };
}

function buildStats(contribs, events) {
  const statsEl = document.getElementById('contrib-stats');
  if (!statsEl) return;
  statsEl.innerHTML = '';

  const total = contribs.total?.lastYear
    ?? contribs.contributions.reduce((n, d) => n + d.count, 0);
  const activeDays = contribs.contributions.filter(d => d.count > 0).length;

  const stats = [
    { num: String(total),      label: 'contributions', trail: buildSparkline(contribs.contributions.slice(-30)) },
    { num: String(activeDays), label: 'active days'   },
  ];

  stats.forEach(({ num, label, trail }) => {
    const wrap = document.createElement('div');
    wrap.className = 'stat';
    const n = document.createElement('span');
    n.className = 'stat-num';
    // If the target is numeric, mark for count-up; otherwise just set it.
    const asNum = Number(num);
    if (Number.isFinite(asNum) && /^\d+$/.test(num)) {
      n.textContent = '0';
      n.dataset.countTo = String(asNum);
    } else {
      n.textContent = num;
    }
    const l = document.createElement('span'); l.className = 'stat-label'; l.textContent = label;
    wrap.append(n, l);
    if (trail) wrap.appendChild(trail);
    statsEl.appendChild(wrap);
  });

  statsEl.appendChild(statsMore());

  // Start count-up when stats scroll into view
  observeCountUp(statsEl);
}

// the numbers panel is a link to /stats/; this line says so
function statsMore() {
  const more = document.createElement('span');
  more.className = 'stat-more';
  more.textContent = 'all stats →';
  return more;
}

function observeCountUp(root) {
  const targets = root.querySelectorAll('[data-count-to]');
  if (!targets.length) return;
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    targets.forEach(el => { el.textContent = el.dataset.countTo; });
    return;
  }
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      obs.unobserve(entry.target);
      countUp(entry.target, Number(entry.target.dataset.countTo));
    });
  }, { threshold: 0.4 });
  targets.forEach(el => io.observe(el));
}

function countUp(el, target) {
  const duration = 900;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    // easeOutCubic
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(target * eased);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function buildSparkline(days) {
  if (!days?.length) return null;
  const max = Math.max(1, ...days.map(d => d.count));
  const w = 120, h = 24, barW = w / days.length;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('class', 'sparkline');
  svg.setAttribute('preserveAspectRatio', 'none');
  days.forEach((d, i) => {
    const barH = Math.max(1, (d.count / max) * (h - 2));
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', i * barW);
    rect.setAttribute('y', h - barH);
    rect.setAttribute('width', Math.max(1, barW - 1));
    rect.setAttribute('height', barH);
    rect.setAttribute('rx', 0.5);
    rect.setAttribute('class', d.count ? 'bar' : 'bar bar-empty');
    svg.appendChild(rect);
  });
  svg.setAttribute('aria-label', 'Last 30 days of contributions');
  return svg;
}

/* ---------- Fallback: events-only graph/stats if the contributions API is down ---------- */

function buildGraphFromEvents(events) {
  const wrapper = document.getElementById('contrib-wrapper');
  if (!wrapper) return;

  const counts = {};
  events.forEach(e => {
    const day = e.created_at.slice(0, 10);
    counts[day] = (counts[day] || 0) + 1;
  });

  const WEEKS = 26;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const todayDow = today.getUTCDay();
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - todayDow - (WEEKS - 1) * 7);

  const days = [];
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const count = counts[iso] || 0;
    const level = d > today ? -1 : count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : 3;
    days.push({ date: iso, count, level });
  }
  buildGraph(days.map(d => d.level === -1 ? { future: true } : d));
}

function buildStatsFromEvents(events) {
  const statsEl = document.getElementById('contrib-stats');
  if (!statsEl) return;

  const dayCounts = {};
  events.forEach(e => {
    const day = e.created_at.slice(0, 10);
    dayCounts[day] = (dayCounts[day] || 0) + 1;
  });

  const stats = [
    { num: String(events.length),                 label: 'events'      },
    { num: String(Object.keys(dayCounts).length), label: 'active days' },
  ];

  stats.forEach(({ num, label }) => {
    const wrap = document.createElement('div');
    wrap.className = 'stat';
    const n = document.createElement('span'); n.className = 'stat-num'; n.textContent = num;
    const l = document.createElement('span'); l.className = 'stat-label'; l.textContent = label;
    wrap.append(n, l);
    statsEl.appendChild(wrap);
  });
  statsEl.appendChild(statsMore());
}

/* ---------- Activity feed ---------- */

// Runs of the same thing on the same day collapse into one row: four pushes
// to markart.dev on 13 Dec read as one line, not four identical ones.
// (GitHub's events API stopped listing the commits inside a push, so rows
// say "pushed", never a made-up commit count.)
function groupEvents(events) {
  const dayOf = (e) => new Date(e.created_at).toDateString();
  const keyOf = (e) => {
    const p = e.payload || {};
    switch (e.type) {
      case 'PushEvent':         return `push|${e.repo.name}|${p.ref || ''}`;
      case 'WatchEvent':        return 'star';
      case 'IssueCommentEvent': return `comment|${e.repo.name}|${p.issue?.number}`;
      default:                  return null; // never merged
    }
  };
  const groups = [];
  for (const e of events) {
    const key = keyOf(e);
    const last = groups[groups.length - 1];
    if (key && last && last.key === key && last.day === dayOf(e)) last.items.push(e);
    else groups.push({ key, day: dayOf(e), items: [e] });
  }
  return groups;
}

const times = (n) => (n === 1 ? '' : n === 2 ? ' twice' : ` ${n} times`);
const branchOf = (e) => {
  const ref = (e.payload?.ref || '').replace(/^refs\/heads\//, '');
  return ref && ref !== 'main' && ref !== 'master' ? ref : '';
};

// text before the repo link, for a group whose items all share one type
function feedLabel(g) {
  const e = g.items[0], p = e.payload || {}, n = g.items.length;
  switch (e.type) {
    case 'PushEvent': {
      const c = p.commits?.length;
      const what = n === 1 && c ? `pushed ${c} commit${c === 1 ? '' : 's'}` : `pushed${times(n)}`;
      const br = branchOf(e);
      return br ? `${what} to ${br} in` : `${what} to`;
    }
    case 'PullRequestEvent': {
      const n = p.number ?? p.pull_request?.number;
      // GitHub files "my PR got merged" under my account as action "merged"
      if (p.action === 'merged' || (p.action === 'closed' && p.pull_request?.merged)) return `PR #${n} merged into`;
      return `${p.action} PR #${n} in`;
    }
    case 'IssuesEvent':       return `${p.action} issue #${p.issue?.number} in`;
    case 'IssueCommentEvent': return `commented${times(n)} on #${p.issue?.number} in`;
    case 'CreateEvent':       return p.ref_type === 'repository' ? 'created' : `created ${p.ref_type} ${p.ref || ''} in`.replace('  ', ' ');
    case 'DeleteEvent':       return `deleted ${p.ref_type} ${p.ref || ''} from`.replace('  ', ' ');
    case 'PublicEvent':       return 'open-sourced';
    case 'ReleaseEvent':      return `released ${p.release?.tag_name || ''} in`.replace('  ', ' ');
    case 'WatchEvent':        return 'starred';
    case 'ForkEvent':         return 'forked';
    default: return e.type.replace('Event', '').toLowerCase() + ' in';
  }
}

const titleOf = (e) =>
  e.payload?.commits?.[0]?.message?.split('\n')[0] ||
  e.payload?.pull_request?.title ||
  e.payload?.issue?.title || '';

const stamp = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const clock = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

const repoLink = (name) => {
  const a = document.createElement('a');
  a.href = `https://github.com/${name}`;
  a.target = '_blank'; a.rel = 'noopener';
  a.textContent = name;
  return a;
};

// one feed row's sentence: "pushed twice to markart25/vibe: title"
function feedBody(g) {
  const e = g.items[0];
  const body = document.createElement('div');
  body.className = 'activity-body';
  const desc = document.createElement('span');
  desc.textContent = feedLabel(g) + ' ';
  body.append(desc);

  if (e.type === 'WatchEvent') {
    // starred a, b and c
    const names = [...new Set(g.items.map((x) => x.repo.name))];
    names.forEach((name, k) => {
      if (k) body.append(k === names.length - 1 ? ' and ' : ', ');
      body.append(repoLink(name));
    });
  } else {
    body.append(repoLink(e.repo.name));
  }

  const title = titleOf(e);
  if (title) {
    const t = document.createElement('span');
    t.className = 'activity-title';
    t.textContent = ': ' + title;
    body.appendChild(t);
  }
  return body;
}

function buildFeed(events) {
  const feed = document.getElementById('activity-feed');
  if (!feed) return;

  const groups = groupEvents(events).slice(0, 15);
  groups.forEach((g, i) => {
    const e = g.items[0];
    const newest = new Date(e.created_at);
    const oldest = new Date(g.items[g.items.length - 1].created_at);

    const item = document.createElement('div');
    item.className = 'activity-item';
    item.style.setProperty('--ai', i);

    const header = document.createElement('div');
    header.className = 'activity-header';
    const whenEl = document.createElement('span');
    // one row covering several events shows its span of time: "13 Dec, 21:38–21:59"
    whenEl.textContent = g.items.length > 1 && clock(oldest) !== clock(newest)
      ? `${stamp(oldest)}–${clock(newest)}`
      : stamp(newest);
    header.append(whenEl);

    const body = feedBody(g);

    item.append(header, body);
    feed.appendChild(item);
  });

  // the whole log, already expanded: the window scrolls if it runs long
  const n = groups.reduce((sum, g) => sum + g.items.length, 0);
  const count = document.getElementById('feed-count');
  if (count) count.textContent = `${n} event${n === 1 ? '' : 's'}`;
}

// ~/stats teaser (activity) and the fastfetch GitHub line (home): fresh numbers
// from /stats.json; the HTML already holds the last build's, so this only
// ever replaces a number with a newer one.
(async () => {
  const stats = await STATS;
  if (!stats?.commits?.byHour?.length) return;
  const fmt = (n) => n.toLocaleString('en-GB');
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('stt-commits', fmt(stats.commits.total));
  set('fetch-commits', fmt(stats.commits.total));
  if (stats.repos) set('stt-repos', fmt(stats.repos.filter((r) => !r.fork).length));
  if (stats.languages) set('stt-langs', fmt(stats.languages.length));
  // the stats window on the elsewhere workspace shows the same three
  set('e-commits', fmt(stats.commits.total));
  if (stats.repos) set('e-repos', fmt(stats.repos.filter((r) => !r.fork).length));
  if (stats.languages) set('e-langs', fmt(stats.languages.length));
  const h = stats.commits.byHour;
  const max = Math.max(...h);
  const peak = h.indexOf(max);
  const pad = (n) => String(n).padStart(2, '0');
  const note = `most between ${pad(peak)}:00 and ${pad((peak + 1) % 24)}:00`;
  set('stt-note', `peak ${pad(peak)}:00–${pad((peak + 1) % 24)}:00`);
  const lrows = document.getElementById('stt-lrows');
  const langs = (stats.languages || []).slice(0, 3);
  if (lrows && langs.length) {
    lrows.textContent = '';
    for (const l of langs) {
      const row = document.createElement('span');
      row.className = 'stt-lang';
      const name = document.createElement('span'); name.className = 'stt-ln'; name.textContent = l.name;
      const track = document.createElement('span'); track.className = 'stt-lt';
      const bar = document.createElement('i'); bar.style.setProperty('--w', `${Math.round((l.share / langs[0].share) * 100)}%`);
      track.appendChild(bar);
      const pct = document.createElement('span'); pct.className = 'stt-lp'; pct.textContent = `${Math.round(l.share * 100)}%`;
      row.append(name, track, pct);
      lrows.appendChild(row);
    }
  }
  const bars = document.getElementById('stt-bars');
  if (!bars || !max) return;
  bars.setAttribute('aria-label', `Commits by hour of the day: ${note}`);
  bars.textContent = '';
  h.forEach((v, i) => {
    const b = document.createElement('i');
    b.style.setProperty('--h', `${Math.round((v / max) * 100)}%`);
    if (i === peak) b.className = 'pk';
    bars.appendChild(b);
  });
})();

/* ---------- Day popups: click a square on the graph ---------- */

// "Sun 14 Dec 2026" for a YYYY-MM-DD (the date itself, no timezone shift)
function dayName(date) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(',', '');
}

const DayPop = (() => {
  const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
  const ukClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const dayOf = (iso) => ukDay.format(new Date(iso));
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const MAX_PER_REPO = 6;

  let pop = null, cell = null, wrapperEl = null, io = null;
  const byDate = new Map();

  const cellsOf = (w) => [...w.querySelectorAll('.contrib-cell[data-date]')];

  function wire(wrapper, days) {
    wrapperEl = wrapper;
    days.forEach((d) => byDate.set(d.date, d));
    const picked = cell?.dataset.date;
    close(false);
    const all = cellsOf(wrapper);
    const home = (picked && all.find((c) => c.dataset.date === picked)) || all[all.length - 1];
    if (home) home.tabIndex = 0;
    if (wrapper.dataset.dayPop) return;
    wrapper.dataset.dayPop = '1';

    wrapper.addEventListener('click', (e) => {
      const c = e.target.closest('.contrib-cell[data-date]');
      if (!c) return;
      if (pop && !pop.hidden && cell === c) close(); else open(c);
    });

    wrapper.addEventListener('keydown', (e) => {
      const c = e.target.closest('.contrib-cell[data-date]');
      if (!c || e.ctrlKey || e.metaKey || e.altKey) return;
      const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
      if (step) {
        // squares run down each week's column, so ↑↓ is a day and ←→ a week
        e.preventDefault();
        const all = cellsOf(wrapper);
        const next = all[Math.max(0, Math.min(all.length - 1, all.indexOf(c) + step))];
        if (next && next !== c) {
          c.tabIndex = -1; next.tabIndex = 0; next.focus();
          if (pop && !pop.hidden) open(next);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (pop && !pop.hidden && cell === c) close(); else open(c);
      } else if (e.key === 'Tab' && !e.shiftKey && pop && !pop.hidden) {
        // the popup sits at the end of <body>; Tab steps into it from the square
        const first = pop.querySelector('a, button');
        if (first) { e.preventDefault(); first.focus(); }
      }
    });
  }

  function build() {
    pop = el('div', 'day-pop');
    pop.setAttribute('role', 'dialog');
    pop.hidden = true;
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && e.shiftKey && document.activeElement === pop.querySelector('a, button')) {
        e.preventDefault(); cell?.focus();
      }
    });
    document.body.appendChild(pop);

    // Esc closes it before anything else hears the key
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !pop || pop.hidden) return;
      e.preventDefault(); e.stopPropagation();
      close(true);
    }, true);
    // a press anywhere else closes it (the squares handle their own clicks)
    addEventListener('pointerdown', (e) => {
      if (!pop || pop.hidden || pop.contains(e.target) || e.target.closest?.('.contrib-cell[data-date]')) return;
      close(false);
    }, true);
    addEventListener('wheel', (e) => { if (pop && !pop.hidden && !pop.contains(e.target)) close(false); }, { passive: true });
    addEventListener('resize', () => close(false));
    addEventListener('ws:switch', () => close(false));
    // switching workspace (or scrolling the graph away) takes the square off
    // screen: the popup goes with it
    io = new IntersectionObserver((entries) => {
      if (entries.some((en) => !en.isIntersecting)) close(false);
    });
  }

  async function open(c) {
    if (!pop) build();
    cell?.classList.remove('is-picked');
    cell = c;
    c.classList.add('is-picked');
    io.disconnect(); io.observe(c);
    const date = c.dataset.date;
    const stats = await STATS;
    if (cell !== c) return; // another square was picked while this loaded
    fill(date, stats);
    pop.hidden = false;
    place(c);
    requestAnimationFrame(() => pop.classList.add('on'));
  }

  function close(refocus) {
    if (!pop || pop.hidden) { cell?.classList.remove('is-picked'); return; }
    const inside = pop.contains(document.activeElement);
    pop.classList.remove('on');
    pop.hidden = true;
    io?.disconnect();
    cell?.classList.remove('is-picked');
    if ((refocus || inside) && cell?.isConnected) cell.focus();
  }

  function place(c) {
    if (innerWidth < 600) { pop.classList.add('sheet'); pop.style.left = pop.style.top = ''; return; }
    pop.classList.remove('sheet');
    // below the whole graph (or above it), lined up with the square, so the
    // other days stay clickable while it's open
    const r = c.getBoundingClientRect();
    const g = (wrapperEl || c).getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight, m = 12;
    const left = Math.min(innerWidth - pw - m, Math.max(m, r.left + r.width / 2 - pw / 2));
    let top = g.bottom + 10;
    if (top + ph > innerHeight - m && g.top - ph - 10 >= m) top = g.top - ph - 10;
    else if (top + ph > innerHeight - m) top = innerHeight - m - ph;
    pop.style.left = `${left}px`;
    pop.style.top = `${Math.max(m, top)}px`;
  }

  function fill(date, stats) {
    const day = byDate.get(date) || { count: 0, level: 0 };
    pop.textContent = '';
    pop.setAttribute('aria-label', `What happened on ${dayName(date)}`);

    const head = el('div', 'dp-head');
    const sq = el('span', 'dp-sq'); sq.dataset.level = day.level ?? 0;
    const x = el('button', 'dp-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', () => close(true));
    head.append(sq, el('span', 'dp-date', dayName(date)), x);
    pop.append(head, el('p', 'dp-count', day.count
      ? `${day.count} contribution${day.count === 1 ? '' : 's'} on GitHub`
      : 'no contributions on GitHub'));

    let listed = 0;

    // commits, grouped by repo
    const commits = stats?.commits?.byDay?.[date] || [];
    if (commits.length) {
      const sec = el('div', 'dp-sec');
      sec.append(el('p', 'dp-k', `${commits.length} commit${commits.length === 1 ? '' : 's'}`));
      const repos = new Map();
      commits.forEach((c) => { if (!repos.has(c[0])) repos.set(c[0], []); repos.get(c[0]).push(c); });
      for (const [repo, list] of repos) {
        const block = el('div', 'dp-repo');
        const name = el('a', 'dp-rname', repo.replace(/^markart25\//, ''));
        name.href = `https://github.com/${repo}`; name.target = '_blank'; name.rel = 'noopener';
        block.append(name);
        const ul = el('ul', 'dp-list');
        const shown = list.filter((c) => c[3]).slice(0, MAX_PER_REPO);
        for (const [r, sha, time, msg] of shown) {
          const li = el('li');
          const a = el('a', null, msg);
          a.href = `https://github.com/${r}/commit/${sha}`; a.target = '_blank'; a.rel = 'noopener';
          li.append(el('time', null, time), a);
          ul.append(li);
        }
        const rest = list.length - shown.length;
        if (rest) ul.append(el('li', 'dp-more', `+${rest} more`));
        block.append(ul);
        sec.append(block);
      }
      pop.append(sec);
      listed += commits.length;
    }

    // everything else from the public feed (the last few weeks): PRs, comments,
    // new repos and branches, stars. Pushes only where no commit above covers
    // them, e.g. a push to a branch that isn't main.
    const commitRepos = new Set(commits.map((c) => c[0]));
    const evs = FEED_EVENTS.filter((e) => dayOf(e.created_at) === date
      && !(e.type === 'PushEvent' && commitRepos.has(e.repo.name)));
    const merged = new Set(evs.filter((e) => e.type === 'PullRequestEvent').map((e) => `${e.repo.name}#${e.payload?.number ?? e.payload?.pull_request?.number}`));
    const ups = (stats?.upstream || []).filter((u) => u.merged && dayOf(u.merged) === date && !merged.has(`${u.repo}#${u.number}`));
    if (evs.length || ups.length) {
      const sec = el('div', 'dp-sec');
      sec.append(el('p', 'dp-k', commits.length ? 'also' : 'activity'));
      const ul = el('ul', 'dp-list dp-events');
      for (const g of groupEvents(evs)) {
        const li = el('li');
        li.append(el('time', null, ukClock.format(new Date(g.items[g.items.length - 1].created_at))), feedBody(g));
        ul.append(li);
      }
      for (const u of ups) {
        const li = el('li');
        const body = el('div', 'activity-body');
        const a = el('a', null, u.repo); a.href = u.url; a.target = '_blank'; a.rel = 'noopener';
        body.append(`PR #${u.number} merged into `, a, el('span', 'activity-title', `: ${u.title}`));
        li.append(el('time', null, ukClock.format(new Date(u.merged))), body);
        ul.append(li);
      }
      sec.append(ul);
      pop.append(sec);
      listed += evs.length + ups.length;
    }

    if (!listed) {
      pop.append(el('p', 'dp-empty', day.count
        ? 'Nothing to list here: the details for this day aren’t in the public data this site reads.'
        : 'A quiet day.'));
    }
    if (day.count || listed) {
      const gh = el('a', 'dp-gh', 'see this day on GitHub ↗');
      gh.href = `https://github.com/markart25?tab=overview&from=${date}&to=${date}`;
      gh.target = '_blank'; gh.rel = 'noopener';
      pop.append(gh);
    }
  }

  return { wire };
})();
