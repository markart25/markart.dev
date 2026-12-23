// github.js — the activity section: the graph (squares or a line), a day's popup,
// the numbers and the feed.
//
// /stats.json (built in the GitHub Action) feeds the activity section, the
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
  const json = (r) => (r.ok ? r.json() : null);
  const soon = (p) => Promise.race([p, new Promise((done) => setTimeout(done, 8000))]);
  const asked = soon(fetch(`https://api.github.com/users/${user}/events/public`).then(json).catch(() => null)); // some networks never answer for GitHub
  // the graph and the numbers don't wait for GitHub
  const contribs = await soon((window.Desk?.file?.('/contributions.json') ?? fetch('/contributions.json', { cache: 'no-cache' }).then(json)).catch(() => null));
  const stats = contribs?.contributions?.length ? null : await STATS;
  const days = contribs?.contributions?.length ? contribs.contributions : stats?.history?.length ? yearFrom(stats) : null;
  STATS.then((s) => buildNums(days && { contributions: days }, s));
  const note = (text) => { const p = document.createElement('p'); p.className = 'activity-offline'; p.textContent = text; return p; };
  if (days) {
    buildGraph(days);
    LineGraph.start(days);
  } else document.getElementById('contrib-main')?.replaceChildren(note('the contribution graph couldn’t load. It’ll be back on the next visit.'));

  const answer = await asked;
  let events = Array.isArray(answer) ? answer : [];
  // GitHub doesn't promise an order (pushes from one day can come back
  // oldest-first), so sort newest-first before anything reads "the latest".
  events = events.filter((e) => e?.type && e.repo?.name && Date.parse(e.created_at)) // one odd one would stop the whole list
    .sort((x, y) => (x.created_at < y.created_at ? 1 : x.created_at > y.created_at ? -1 : 0));
  FEED_EVENTS = events;

  document.querySelector('.feed-skeleton')?.remove();
  if (events.length) {
    buildFeed(events);
    buildLastPush(events);
    return;
  }
  // nothing from GitHub: say so, and show the commits that came with the site
  const built = await STATS, commits = commitEvents(built);
  const why = Array.isArray(answer) ? 'GitHub lists nothing recent' : 'GitHub isn’t answering just now';
  document.getElementById('activity-feed')?.append(note(commits.length ? `${why}. My commits up to ${new Date(built.generated).toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' })}:` : `${why}.`));
  if (commits.length) buildFeed(commits);
})();

// every day with a contribution and how many: a build can fail to renew the history, but not the year
const everyDay = (stats, days) => new Map([...(stats?.history || []), ...days.filter((d) => d.count).map((d) => [d.date, d.count])]);

// the last 365 days of /stats.json's history, should /contributions.json be missing
function yearFrom({ history, generated }) {
  const counts = new Map(history), most = Math.max(...counts.values()), end = Date.parse(generated.slice(0, 10));
  return Array.from({ length: 365 }, (_, i) => {
    const date = new Date(end - (364 - i) * 864e5).toISOString().slice(0, 10), count = counts.get(date) || 0;
    return { date, count, level: Math.ceil((count / most) * 4) };
  });
}

function buildLastPush(events) {
  const el = document.getElementById('last-push');
  const when = document.getElementById('last-push-when');
  if (!el || !when) return;
  const push = events.find(e => e.type === 'PushEvent');
  if (!push) return;
  const label = el.querySelector('.lp-label');
  const say = () => {
    const hot = Date.now() - new Date(push.created_at) < 36e5; // within the last hour
    if (label) label.textContent = hot ? 'coding now' : 'last push';
    when.textContent = timeAgo(new Date(push.created_at));
    el.classList.toggle('is-hot', hot);
  };
  say();
  setInterval(say, 30_000); // a page can stay open for days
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

  const totalWeeks = cells.length / 7;
  let weeksEach = 0; // weeks in one row, as drawn now

  const render = (weeks) => {
    weeksEach = weeks;
    wrapper.innerHTML = '';
    wrapper.style.setProperty('--weeks', weeks);
    let lastMonth = -1;
    for (let start = 0; start < totalWeeks; start += weeks) {
      if (start) {
        const divider = document.createElement('div');
        divider.className = 'contrib-row-divider';
        wrapper.appendChild(divider);
      }
      const built = renderRow(cells.slice(start * 7, (start + weeks) * 7), lastMonth);
      wrapper.appendChild(built.row);
      lastMonth = built.lastMonth;
    }
    DayPop.wire(wrapper, days);
  };

  // The columns share whatever width there is (home.css). What is worked out
  // here is how many rows the year needs, and how tall a square is.
  const fit = () => {
    if (!wrapper.clientWidth) return; // a page is open over the home page on a phone
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), PITCH = 12, DAY_COL = rem * 1.875 + 4; // the narrowest a week gets; the names of the days
    const wide = window.Desk?.roomy(), room = wrapper.clientWidth - DAY_COL;
    // in equal rows, so a phone gets three short years rather than two and a bit
    const rows = wide ? 1 : Math.ceil(totalWeeks / Math.max(8, Math.floor(room / PITCH)));
    const weeks = Math.ceil(totalWeeks / rows), pitch = (room + 3) / weeks;
    // on big screens the graph runs along the bottom, where height is short
    const tall = wide ? Math.min(pitch, Math.max(12, Math.min(26, innerHeight * 0.018))) : Math.min(pitch, 26);
    if (weeks !== weeksEach) render(weeks);
    wrapper.style.setProperty('--cell', `${(tall - 3).toFixed(2)}px`);
    if (wide) document.querySelector('.ws-activity')?.style.setProperty('--graph-h', `${Math.round(tall * 7 + 44 + rem * 3)}px`); // the sides end above it
  };

  fit();
  if (!weeksEach) render(totalWeeks);
  // whenever its own width changes, or the window's height or layout
  if (window.ResizeObserver) new ResizeObserver(fit).observe(wrapper);
  addEventListener('resize', fit);
  document.addEventListener('layout-change', fit);
}

/* ---------- The line graph: the same days over a range you pick ---------- */

const LineGraph = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const KEY = 'graph-range'; // the range is remembered; the page always opens on the heatmap
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const main = document.getElementById('contrib-main');
  const plot = main?.querySelector('.cl-plot');
  const sum = main?.querySelector('.cl-sum');
  const svgEl = (name, attrs = {}, text) => {
    const e = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    return e;
  };
  const fmt = (n) => n.toLocaleString('en-GB');
  const dates = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }), date = (iso, how) => how.format(new Date(`${iso}T12:00:00Z`));
  const DM = dates({ day: 'numeric', month: 'short' }), MY = dates({ month: 'short', year: 'numeric' }), WDM = dates({ weekday: 'short', day: 'numeric', month: 'short' });
  const many = (n, what) => `${fmt(n)} ${what}${n === 1 ? '' : 's'}`;

  let days = [], stats = null, view = 'heat', range = 'year', frame = 0, shown = null, parts = null;

  // what a range looks like: the points, and the line of text above them
  function series() {
    const total = (list) => list.reduce((n, d) => n + d.count, 0);
    const rate = (n) => (n >= 10 ? fmt(Math.round(n)) : n.toFixed(1));
    const top = (pts) => pts.reduce((a, b) => (b.value > a.value ? b : a));
    if (range === 'all') {
      // every contribution since the first one, from the stats build
      const what = 'contribution', list = [...everyDay(stats, days)];
      const months = new Map();
      const sorted = [...list].sort((a, b) => (a[0] < b[0] ? -1 : 1));
      const end = [days[days.length - 1].date, sorted[sorted.length - 1][0]].sort().pop().slice(0, 7);
      for (let [y, m] = sorted[0][0].split('-').map(Number), id = ''; id < end; m === 12 ? (y++, m = 1) : m++) {
        id = `${y}-${String(m).padStart(2, '0')}`;
        months.set(id, 0);
      }
      for (const [d, n] of sorted) months.set(d.slice(0, 7), months.get(d.slice(0, 7)) + n);
      const pts = [...months].map(([m, value]) => ({ value, dust: days.filter((d) => d.date.startsWith(m)).map((d) => d.date), label: date(`${m}-01`, MY), tip: `${date(`${m}-01`, MY)} · ${many(value, what)}` }));
      const n = pts.reduce((a, p) => a + p.value, 0), best = top(pts);
      return { pts, text: `${many(n, what)} since ${pts[0].label} · ${rate(n / pts.length)} a month · busiest ${best.label} with ${fmt(best.value)}` };
    }
    if (range === 'year') {
      // a point a week: 365 single days are too spiky to read as a line
      const pts = [];
      for (let i = days.length; i >= 7; i -= 7) {
        const week = days.slice(i - 7, i), value = total(week);
        pts.unshift({ value, dust: week.map((d) => d.date), label: date(week[0].date, DM), tip: `${date(week[0].date, DM)} – ${date(week[6].date, DM)} · ${many(value, 'contribution')}` });
      }
      const n = total(days), best = top(pts);
      return { pts, text: `${many(n, 'contribution')} over the last year${n ? ` · ${rate(n / pts.length)} a week · busiest week ${fmt(best.value)}, from ${best.label}` : ''}` };
    }
    const list = days.slice(-Number(range)), n = total(list);
    const pts = list.map((d) => ({ value: d.count, dust: [d.date], label: date(d.date, DM), tip: `${date(d.date, WDM)} · ${many(d.count, 'contribution')}` }));
    const best = top(pts);
    const name = range === '90' ? '3 months' : `${range} days`;
    return { pts, text: `${many(n, 'contribution')} over the last ${name}${n ? ` · ${rate(n / list.length)} a day · peak ${fmt(best.value)} on ${best.label}` : ''}` };
  }

  // whole-number steps, three or four lines up the side
  function scale(max) {
    for (let unit = 1; ; unit *= 10) for (const s of [1, 2, 5]) if (s * unit * 4 >= max) return { step: s * unit, top: Math.max(1, Math.ceil(max / (s * unit))) * s * unit };
  }

  const path = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  // the height of a line at evenly spaced places, to slide one line into another
  const SLICES = 240;
  const sample = (pts) => Array.from({ length: SLICES + 1 }, (_, i) => {
    const at = (i / SLICES) * (pts.length - 1), a = Math.floor(at), b = Math.min(a + 1, pts.length - 1);
    return pts[a][1] + (pts[b][1] - pts[a][1]) * (at - a);
  });

  function draw(morph) {
    const w = plot.clientWidth, h = plot.clientHeight;
    if (!w || !h) return;
    cancelAnimationFrame(frame);
    const { pts, text } = series();
    const { step, top } = scale(Math.max(...pts.map((p) => p.value)));
    const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; // the text grows with the browser's
    const left = 10 + 6.5 * k * fmt(top).length, right = w - 6, base = h - 20 * k, head = 6;
    const x = (i) => left + (i / Math.max(1, pts.length - 1)) * (right - left);
    const y = (v) => base - (v / top) * (base - head);
    const line = pts.map((p, i) => [x(i), y(p.value)]);

    sum.textContent = text;
    const svg = svgEl('svg', { 'aria-hidden': 'true' });
    for (const [a, v] of Object.entries({ label: `Line graph: ${text}`, valuemin: 1, valuemax: pts.length, valuenow: pts.length, valuetext: pts[pts.length - 1].tip })) plot.setAttribute(`aria-${a}`, v);
    const axis = svgEl('g', { class: `cl-axis${morph ? ' is-new' : ''}` }), grid = svgEl('g', { class: 'cl-grid' });
    for (let v = 0; v <= top; v += step) {
      grid.appendChild(svgEl('line', { x1: left, x2: right, y1: y(v), y2: y(v) }));
      axis.appendChild(svgEl('text', { x: left - 8, y: y(v) + 3.5 * k, 'text-anchor': 'end' }, fmt(v)));
    }
    // the same number of days between every two dates, counted back from the last one
    const end = pts.length - 1, gap = Math.max(1, Math.ceil(end / Math.max(1, Math.floor((right - left) / (95 * k)))));
    for (let i = end; i >= 0; i -= gap) axis.appendChild(svgEl('text', { x: x(i), y: h - 3, 'text-anchor': i === end ? 'end' : i ? 'middle' : 'start' }, pts[i].label));
    const reveal = svgEl('g', { class: 'cl-reveal' }), area = svgEl('path', { class: 'cl-area' }), stroke = svgEl('path', { class: 'cl-line' });
    reveal.append(area, stroke);
    const hover = svgEl('g', { class: 'cl-hover' }), guide = svgEl('line', { class: 'cl-guide', y1: head, y2: base }), dot = svgEl('circle', { class: 'cl-dot', r: 4.5 });
    hover.append(guide, dot);
    svg.append(grid, axis, reveal, hover);
    const tip = document.createElement('div');
    tip.className = 'cl-tip cl-hover';
    plot.replaceChildren(svg, tip);
    parts = { pts, line, w, hover, guide, dot, tip };

    const put = (p) => {
      const d = path(p);
      stroke.setAttribute('d', d);
      area.setAttribute('d', `${d}L${right} ${base}L${left} ${base}Z`);
    };
    const to = sample(line), from = shown;
    shown = to;
    if (!morph || !from || still.matches) { put(line); return; }
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - t0) / 520)), k = 1 - (1 - t) ** 3;
      if (t === 1) { put(line); return; }
      shown = to.map((v, i) => from[i] + (v - from[i]) * k);
      put(shown.map((v, i) => [left + (i / SLICES) * (right - left), v]));
      shown = t < 1 ? shown : to;
      frame = requestAnimationFrame(tick);
    };
    tick(t0);
  }

  // play the opening animation again: the line draws, or the squares pop in
  let playing;
  function play() {
    main.classList.remove('play');
    void main.offsetWidth;
    main.classList.add('play');
    clearTimeout(playing);
    playing = setTimeout(() => main.classList.remove('play'), 1500);
  }

  function mark() {
    main.dataset.view = view;
    for (const b of main.querySelectorAll('[data-set-view]')) b.setAttribute('aria-pressed', b.dataset.setView === view);
    for (const b of main.querySelectorAll('[data-range]')) b.setAttribute('aria-pressed', b.dataset.range === range);
  }
  const save = () => { try { localStorage.setItem(KEY, range); } catch {} };

  function point(e) {
    if (!parts) return;
    const box = plot.getBoundingClientRect(), { pts, line, w } = parts;
    const px = (e.clientX - box.left) * (w / box.width); // the overview shrinks the window
    let i = Math.round(((px - line[0][0]) / Math.max(1, line[line.length - 1][0] - line[0][0])) * (pts.length - 1));
    pick(Math.max(0, Math.min(pts.length - 1, i)));
  }
  function pick(i) {
    const { pts, line, w } = parts, [x, y] = line[i];
    parts.guide.setAttribute('x1', x); parts.guide.setAttribute('x2', x);
    parts.dot.setAttribute('cx', x); parts.dot.setAttribute('cy', y);
    parts.tip.textContent = pts[i].tip;
    if (parts.at !== i) { parts.at = i; window.Dust?.light?.(pts[i].dust); }
    const tw = parts.tip.offsetWidth, ty = y - 6 - parts.tip.offsetHeight;
    const tx = x + 12 + tw > w ? x - 12 - tw : x + 12;
    parts.tip.style.transform = `translate(${Math.max(0, tx)}px, ${ty < 0 && tx < 0 ? y + 12 : Math.max(0, ty)}px)`; // no room beside the dot or above it: under it
    parts.hover.classList.add('on'); parts.tip.classList.add('on');
    plot.setAttribute('aria-valuenow', i + 1); plot.setAttribute('aria-valuetext', pts[i].tip);
  }
  // ← → go along the line, as they do on the squares
  function keys(e) {
    if (!parts || e.ctrlKey || e.metaKey || e.altKey) return;
    const last = parts.pts.length - 1, at = parts.at ?? last, to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(Math.max(0, Math.min(last, to)));
  }
  const unpoint = () => {
    parts?.hover.classList.remove('on'); parts?.tip.classList.remove('on');
    if (parts) parts.at = null;
    window.Dust?.light?.();
  };

  async function start(list) {
    if (!main || !plot) return;
    days = list;
    const ranges = [...main.querySelectorAll('[data-range]')].map((b) => b.dataset.range);
    try {
      const r = localStorage.getItem(KEY);
      if (ranges.includes(r)) range = r;
    } catch {}
    const all = main.querySelector('[data-range="all"]');
    const ready = STATS.then((s) => {
      stats = s;
      // the button is hidden until there is a whole history to draw
      all.hidden = !s?.history?.length;
      if (all.hidden && range === 'all') range = 'year';
    });
    if (range === 'all') await ready;
    main.querySelector('.cv-views').hidden = false;
    mark();
    draw(false);

    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-range], [data-set-view]');
      if (!b) return;
      if (b.dataset.range && b.dataset.range !== range) {
        range = b.dataset.range;
        main.classList.remove('play');
        mark(); draw(true); save();
      } else if (b.dataset.setView && b.dataset.setView !== view) {
        view = b.dataset.setView;
        mark(); draw(false); play();
      }
    });
    plot.addEventListener('pointermove', point);
    plot.addEventListener('pointerdown', point);
    plot.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') unpoint(); }); // what a tap showed stays until the next one
    addEventListener('pointerdown', (e) => { if (parts?.at != null && !plot.contains(e.target)) unpoint(); });
    plot.addEventListener('pointercancel', unpoint);
    plot.tabIndex = 0;
    plot.setAttribute('role', 'slider');
    plot.addEventListener('keydown', keys);
    plot.addEventListener('focus', () => { if (parts && plot.matches(':focus-visible')) pick(parts.at ?? parts.pts.length - 1); });
    plot.addEventListener('blur', unpoint);
    let size = `${plot.clientWidth} ${plot.clientHeight}`;
    new ResizeObserver(() => {
      const now = `${plot.clientWidth} ${plot.clientHeight}`;
      if (now !== size) { size = now; draw(false); }
    }).observe(plot);

    // On a big screen, arriving at the section plays it (home.css). On the
    // scrolling phone page, play it the first time it comes into view.
    if (!document.documentElement.classList.contains('desk') && 'IntersectionObserver' in window) {
      new IntersectionObserver((seen, io) => {
        if (seen.some((s) => s.isIntersecting)) { io.disconnect(); play(); }
      }, { threshold: 0.4 }).observe(main);
    }
  }
  return { start };
})();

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
      const m = new Date(firstOfWeek.date).getUTCMonth(), next = cells[(w + 1) * 7]?.date;
      if (m !== lastMonth) {
        // a month with one week left has no room for its name before the next one's
        if (!next || new Date(next).getUTCMonth() === m) span.textContent = new Date(firstOfWeek.date).toLocaleString('en', { month: 'short', timeZone: 'UTC' });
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
      el.dataset.future = '1'; // before the first day
    } else if (cell.future) {
      el.dataset.future = '1';
    } else {
      el.dataset.level = cell.level ?? 0;
      el.dataset.date = el.dataset.dust = cell.date; // pointing at it lights up its day in the dust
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

/* ---------- one number per tile ---------- */
// The markup holds the numbers from when it was written; a tile whose data
// didn't load keeps them.
function buildNums(contribs, stats) {
  const set = (id, value, label, dust) => {
    const el = document.getElementById(`gn-${id}`);
    if (!el || value == null) return;
    if (dust?.length) el.parentElement.dataset.dust = dust.join(' '); // the days it counts light up in the dust
    el.textContent = typeof value === 'number' ? value.toLocaleString('en-GB') : value;
    if (label) document.getElementById(`gn-${id}-label`).textContent = label;
  };
  const inDays = (n) => `${n} day${n === 1 ? '' : 's'}`;
  const before = (date, n) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const days = contribs?.contributions || [];
  const byDay = stats?.commits?.byDay || {};
  const uk = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/London' });
  // "15 Dec", once the daily build has missed a day: what is about now then says up to when
  const late = (date) => date < before(uk(Date.now()), 1) && new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

  if (stats) {
    const own = stats.repos.filter((r) => !r.fork);
    // every contribution GitHub has counted, once the build has fetched it
    if (stats.contributions) set('total', Math.max(stats.contributions, [...everyDay(stats, days).values()].reduce((a, b) => a + b, 0)), 'contributions · all time');
    else set('total', stats.commits.total, 'commits · all time');
    set('stars', own.reduce((n, r) => n + r.stars, 0));
    set('repos', own.length);
    set('followers', stats.followers);
    const upTo = uk(stats.generated || Date.now()); // the week the numbers were made in
    const from = before(upTo, 6);
    const week = Object.keys(byDay).filter((d) => d >= from), n = week.reduce((n, d) => n + byDay[d].length, 0);
    set('week', n, `commit${n === 1 ? '' : 's'}, ${late(upTo) ? `week to ${late(upTo)}` : 'last 7 days'}`, week);
  } else set('week', '—'); // the one in the markup is some other week's
  if (!days.length) { set('streak', '—'); return; }
  const year = days[days.length - 1].date.slice(0, 4);
  const inYear = days.reduce((n, d) => n + (d.date.startsWith(year) ? d.count : 0), 0);
  set('year', inYear, `contribution${inYear === 1 ? '' : 's'} in ${year}`, days.filter((d) => d.count && d.date.startsWith(year)).map((d) => d.date));

  // The two files can end on different days, so a day counts if either has
  // something on it (history goes back further than the graph's year: without
  // it a record would shrink as its days drop off the graph). The last day may
  // not be over yet: if it is empty, the current streak is counted from the day before.
  const active = new Set([...days.filter((d) => d.count).map((d) => d.date), ...Object.keys(byDay), ...(stats?.history || []).map(([d]) => d)]);
  const dates = [...active].sort();
  const last = [days[days.length - 1].date, dates[dates.length - 1] || ''].sort().pop();
  let current = 0, best = 0, end = 0;
  for (let d = active.has(last) ? last : before(last, 1); active.has(d); d = before(d, 1)) current++;
  for (let i = 0, run = 0; i < dates.length; i++) {
    run = i && before(dates[i], 1) === dates[i - 1] ? run + 1 : 1;
    if (run >= best) [best, end] = [run, i + 1];
  }
  set('streak', inDays(current), late(last) && `streak on ${late(last)}`, current ? dates.slice(-current) : []);
  set('best', inDays(best), '', dates.slice(end - best, end));
  document.getElementById('gn-bar')?.style.setProperty('--w', `${best ? Math.round((current / best) * 100) : 0}%`);
}

/* ---------- Activity feed ---------- */

// the newest commits in /stats.json, in the shape of GitHub's events
function commitEvents(stats) {
  const days = Object.entries(stats?.commits?.byDay || {}).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 15);
  return days.flatMap(([day, list]) => [...list].reverse().map(([name, , time, message]) => {
    const utc = new Date(`${day}T${time}:00Z`), uk = new Date(`${utc.toLocaleString('sv-SE', { timeZone: 'Europe/London' }).replace(' ', 'T')}Z`);
    return { type: 'Commit', created_at: new Date(2 * utc - uk).toISOString(), repo: { name }, payload: { commits: [{ message }] } }; // the times there are UK time
  }));
}

// Runs of the same thing on the same day collapse into one row: four pushes
// to markart.dev on 13 Dec read as one line, not four identical ones.
// (GitHub's events API stopped listing the commits inside a push, so rows
// say "pushed", never a made-up commit count.)
function groupEvents(events) {
  const dayOf = (e) => ukDate(e.created_at); // the rows say UK time, wherever they are read
  const keyOf = (e) => {
    const p = e.payload || {};
    switch (e.type) {
      case 'PushEvent':         return `push|${e.repo.name}|${p.ref || ''}`;
      case 'Commit':            return `commit|${e.repo.name}`;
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
    case 'Commit':            return `${n} commit${n === 1 ? '' : 's'} to`;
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

const titleOf = (e) => told(
  e.payload?.commits?.[0]?.message?.split('\n')[0] ||
  e.payload?.pull_request?.title ||
  e.payload?.issue?.title || '');
function told(title) { return title === 'markart25' ? '' : title; } // a pull request opened without a title gets the branch's name

// made once: toLocaleDateString() makes a new one each time, which for a year of squares held a phone up for a moment
const inUK = (lang, o) => new Intl.DateTimeFormat(lang, { timeZone: 'Europe/London', ...o });
const UK_DAY = inUK('en-CA'), UK_STAMP = inUK('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), UK_CLOCK = inUK('en-GB', { hour: '2-digit', minute: '2-digit' });
const DAY_NAME = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const ukDate = (iso) => UK_DAY.format(new Date(iso));
const stamp = (d) => UK_STAMP.format(d);
const clock = (d) => UK_CLOCK.format(d);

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
    t.textContent = `: ${title.length > 100 ? `${title.slice(0, 100).replace(/[\s,;:.]*\s\S*$/, '')}…` : title}`; // as long as /stats.json keeps them
    body.appendChild(t);
  }
  return body;
}

function buildFeed(events) {
  const feed = document.getElementById('activity-feed');
  if (!feed) return;

  const groups = groupEvents(events).slice(0, innerWidth < 720 ? 8 : 15); // stacked, the whole page has to scroll past them
  groups.forEach((g) => {
    const e = g.items[0];
    const newest = new Date(e.created_at);
    const oldest = new Date(g.items[g.items.length - 1].created_at);

    const item = document.createElement('div');
    item.className = 'activity-item';
    item.dataset.dust = [...new Set(g.items.map((x) => ukDate(x.created_at)))].join(' ');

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

  const n = groups.reduce((sum, g) => sum + g.items.length, 0);
  const count = document.getElementById('feed-count');
  if (count) count.textContent = `${n} ${events[0].type === 'Commit' ? 'commit' : 'event'}${n === 1 ? '' : 's'}`;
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
  // the stats row under elsewhere has them too
  set('e-commits', fmt(stats.commits.total));
  if (stats.repos) set('e-repos', fmt(stats.repos.filter((r) => !r.fork).length));
  if (stats.languages) set('e-langs', fmt(stats.languages.length));
  const h = stats.commits.byHour;
  const max = Math.max(...h);
  const peak = h.indexOf(max);
  const pad = (n) => String(n).padStart(2, '0');
  const note = `most between ${pad(peak)}:00 and ${pad((peak + 1) % 24)}:00`;
  const hour = (i) => `${pad(i)}:00–${pad((i + 1) % 24)}:00`;
  set('stt-note', `peak ${hour(peak)}`);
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
  const byDay = Object.entries(stats.commits.byDay || {});
  bars.addEventListener('pointerover', (e) => set('stt-note', e.target.dataset.say || `peak ${hour(peak)}`));
  bars.addEventListener('pointerleave', () => set('stt-note', `peak ${hour(peak)}`));
  h.forEach((v, i) => {
    const b = document.createElement('i');
    b.dataset.say = `${hour(i)} · ${fmt(v)}`;
    if (v) b.dataset.dust = byDay.filter(([, list]) => list.some((c) => Number(c[2].slice(0, 2)) === i)).map(([d]) => d).join(' '); // as on /stats/
    b.style.setProperty('--h', `${Math.round((v / max) * 100)}%`);
    if (i === peak) b.className = 'pk';
    bars.appendChild(b);
  });
})();

/* ---------- Day popups: click a square on the graph ---------- */

// "Sun 14 Dec 2026" for a YYYY-MM-DD (the date itself, no timezone shift)
function dayName(date) {
  return DAY_NAME.format(new Date(`${date}T12:00:00Z`)).replace(',', '');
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
  const say = el('p', 'visually-hidden'); // the popup is at the end of the page: a screen reader is told what came up
  say.setAttribute('role', 'status');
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
    wrapper.after(say);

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
      if (e.key !== 'Escape' || !pop || pop.hidden || window.Desk?.overlayOpen()) return;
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
    document.addEventListener('page', () => close(false)); // search opens a page without a click
    // another section (or scrolling the graph away) takes the square off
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
    const stats = await STATS || await window.Desk?.stats?.(); // if they failed, once more
    if (cell !== c) return; // another square was picked while this loaded
    fill(date, stats);
    pop.hidden = false;
    pop.dataset.dust = date;
    window.Dust?.hold?.([date]); // its tower stays lit while this is open
    place(c);
    requestAnimationFrame(() => pop.classList.add('on'));
    say.textContent = `${[...pop.querySelectorAll('.dp-count, .dp-k, .dp-rname')].map((e) => e.textContent).join(', ')}. Tab goes to it, Escape closes it`;
  }

  function close(refocus) {
    if (!pop || pop.hidden) { cell?.classList.remove('is-picked'); return; }
    const inside = pop.contains(document.activeElement);
    say.textContent = '';
    pop.classList.remove('on');
    pop.hidden = true;
    window.Dust?.hold?.(null);
    io?.disconnect();
    cell?.classList.remove('is-picked');
    if ((refocus || inside) && cell?.isConnected) cell.focus();
  }

  function place(c) {
    if (innerWidth < 600) {
      pop.classList.add('sheet'); pop.style.left = pop.style.top = '';
      const under = c.getBoundingClientRect().bottom + 14 - (innerHeight - 10 - pop.offsetHeight);
      if (under > 0) scrollBy({ top: under, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); // the day you tapped comes out from under it
      return;
    }
    pop.classList.remove('sheet');
    // below the whole graph (or above it), lined up with the square, so the
    // other days stay clickable while it's open
    const r = c.getBoundingClientRect();
    const g = (wrapperEl || c).getBoundingClientRect();
    const z = window.Desk?.zoom() || 1, pw = pop.offsetWidth * z, ph = pop.offsetHeight * z, m = 12; // it is larger on a big screen
    const fit = (x) => Math.min(innerWidth - pw - m, Math.max(m, x));
    let left = fit(r.left + r.width / 2 - pw / 2);
    let top = g.bottom + 10;
    if (top + ph > innerHeight - m && g.top - ph - 10 >= m) top = g.top - ph - 10;
    else if (top + ph > innerHeight - m) { top = innerHeight - m - ph; left = r.left - pw - m >= m ? r.left - pw - m : fit(r.right + m); } // a phone on its side: next to the square, not on it
    // a long one would hide the towers, and this day's is lit: over to the nearer side
    const room = window.Dust?.ok && window.Desk?.roomy?.() && window.Desk.homeRoom?.('activity');
    if (room && top < room.top + (room.bottom - room.top) * 0.7 && left < room.right && left + pw > room.left) {
      const [a, b] = [fit(room.left - pw), fit(room.right)];
      left = Math.abs(a - left) < Math.abs(b - left) ? a : b;
    }
    pop.style.left = `${left / z}px`;
    pop.style.top = `${Math.max(m, top) / z}px`;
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
        const rows = list.filter((c) => c[3]).map(([r, sha, time, msg]) => {
          const li = el('li');
          const a = el('a', null, msg);
          a.href = `https://github.com/${r}/commit/${sha}`; a.target = '_blank'; a.rel = 'noopener';
          li.append(el('time', null, time), a);
          return li;
        });
        const more = rows.splice(MAX_PER_REPO), silent = list.length - rows.length - more.length; // silent: no message to show
        ul.append(...rows);
        if (more.length) {
          const li = el('li', 'dp-more'), b = el('button', null, `+${more.length + silent} more`);
          b.type = 'button';
          b.addEventListener('click', () => {
            li.replaceWith(...more, ...(silent ? [el('li', 'dp-more', `+${silent} more`)] : []));
            place(cell);
            more[0].querySelector('a').focus({ preventScroll: true });
          });
          li.append(b);
          ul.append(li);
        } else if (silent) ul.append(el('li', 'dp-more', `+${silent} more`));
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
        body.append(`PR #${u.number} merged into `, a);
        if (told(u.title)) body.append(el('span', 'activity-title', `: ${u.title}`));
        li.append(el('time', null, ukClock.format(new Date(u.merged))), body);
        ul.append(li);
      }
      sec.append(ul);
      pop.append(sec);
      listed += evs.length + ups.length;
    }

    if (!listed) {
      pop.append(el('p', 'dp-empty', !stats ? 'The details for this day didn’t load.' : day.count
        ? 'Nothing to list here: the details for this day aren’t in the public data this site reads.'
        : 'A quiet day.'));
    }
    if (day.count || listed) {
      const gh = el('a', 'dp-gh', 'see this day on GitHub ↗\uFE0E');
      gh.href = `https://github.com/markart25?tab=overview&from=${date}&to=${date}`;
      gh.target = '_blank'; gh.rel = 'noopener';
      pop.append(gh);
    }
  }

  return { wire };
})();
