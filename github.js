// github.js — the activity section: the graph (squares or a line), a day's popup,
// the numbers and the feed. /stats.json and /contributions.json are made in the
// GitHub Action; the feed is asked from GitHub itself.
// If desk.js or dust.js never arrives, home still works (see theme.js), and so does this.

const read = (path) => fetch(path, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const STATS = window.Desk?.stats() ?? read('/stats.json');
let FEED_EVENTS = [];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const el = (tag, cls, ...inside) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...inside);
  return e;
};
const extLink = (href, text, cls) => Object.assign(el('a', cls, text), { href, target: '_blank', rel: 'noopener' });
// a repo, on GitHub. If it has a page here the dust shows that: its row under projects knows which, or the page has its name
const repoLink = (repo, text = repo, cls) => {
  const a = extLink(`https://github.com/${repo}`, text, cls), [who, name] = repo.split('/'), mine = who === 'markart25';
  const row = document.querySelector(mine ? `.prow[data-repo="${name}"]` : [name, who].map((slug) => `.plist-group ~ li .prow[href="/${slug}/"]`).join());
  const page = row?.getAttribute('href') || (mine && Object.values(window.Desk?.SITE || {}).flat().find(([href]) => href.endsWith(`/${name}/`))?.[0]);
  if (page) a.dataset.shape = page;
  return a;
};

const NUM = new Intl.NumberFormat('en-GB'), fmt = (n) => NUM.format(n);
const many = (n, what) => `${fmt(n)} ${what}${n === 1 ? '' : 's'}`;
const contributions = (n) => (n ? many(n, 'contribution') : 'no contributions');

// A day is written "2026-12-14" and is a UK day, wherever this is read. Each format is made once:
// toLocaleDateString() makes a new one each time, which for a year of squares held a phone up for a moment
const format = (o, lang = 'en-GB') => {
  const f = new Intl.DateTimeFormat(lang, { timeZone: 'Europe/London', ...o });
  return (when) => f.format(new Date(when));
};
const ukDate = format({}, 'en-CA'); // the day of a moment
const clock = format({ hour: '2-digit', minute: '2-digit' });
const stamp = format({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dayMonth = format({ day: 'numeric', month: 'short' });
const monthYear = format({ month: 'short', year: 'numeric' });
const monthName = format({ month: 'short' }, 'en');
const weekday = format({ weekday: 'short', day: 'numeric', month: 'short' });
const fullDay = format({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dayName = (day) => fullDay(day).replace(',', ''); // "Sun 14 Dec 2026"
const dayBefore = (day, n = 1) => new Date(Date.parse(day) - n * 864e5).toISOString().slice(0, 10);

(async () => {
  const soon = (p) => Promise.race([p, new Promise((done) => setTimeout(done, 8000))]); // some networks never answer
  // GitHub's public answer can be five minutes old, so a push takes that long to show up
  // here. Don't get round its cache: it allows 60 requests an hour from one address
  const asked = soon(fetch('https://api.github.com/users/markart25/events/public').then((r) => (r.ok ? r.json() : null)).catch(() => null));
  // the graph and the numbers don't wait for GitHub
  const year = await soon(window.Desk?.file('/contributions.json').catch(() => null) ?? read('/contributions.json'));
  const days = year?.contributions ?? yearFrom(await STATS);
  STATS.then((stats) => buildNums(days || [], stats));
  const note = (text) => el('p', 'activity-offline', text);
  if (days) {
    buildGraph(days);
    LineGraph.start(days);
  } else document.getElementById('contrib-main').replaceChildren(note('the contribution graph couldn’t load. It’ll be back on the next visit.'));

  const answer = await asked;
  // newest first, which GitHub doesn't promise (pushes from one day can come back oldest-first)
  const events = (Array.isArray(answer) ? answer : [])
    .filter((e) => e?.type && e.repo?.name && e.payload && Date.parse(e.created_at)) // one odd one would stop the whole list
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  FEED_EVENTS = events;

  document.querySelector('.feed-skeleton').remove();
  if (events.length) {
    buildFeed(events);
    buildLastPush(events);
    return;
  }
  // nothing from GitHub: say so, and show the commits that came with the site
  const stats = await STATS;
  const why = Array.isArray(answer) ? 'GitHub lists nothing recent' : 'GitHub isn’t answering just now';
  document.getElementById('activity-feed').append(note(stats ? `${why}. My commits up to ${dayMonth(stats.generated)}:` : `${why}.`));
  if (stats) buildFeed(commitEvents(stats));
})();

// [day, contributions] for every day that had any: a build can fail to renew the history, but not the year
const everyDay = (stats, days) => [...new Map([...(stats?.history || []), ...days.filter((d) => d.count).map((d) => [d.date, d.count])])].sort();

// the last 365 days of /stats.json's history, should /contributions.json be missing
function yearFrom(stats) {
  if (!stats) return null;
  const counts = new Map(stats.history), most = Math.max(...counts.values());
  return Array.from({ length: 365 }, (_, i) => {
    const date = dayBefore(stats.generated.slice(0, 10), 364 - i), count = counts.get(date) || 0;
    return { date, count, level: Math.ceil((count / most) * 4) };
  });
}

function buildLastPush(events) {
  const push = events.find((e) => e.type === 'PushEvent');
  const chip = document.getElementById('last-push'); // only in the bar of the home page, not if you came from another one
  if (!push || !chip) return;
  const say = () => {
    const minutes = Math.floor((Date.now() - Date.parse(push.created_at)) / 6e4), hot = minutes < 60;
    chip.querySelector('.lp-label').textContent = hot ? 'coding now' : 'last push';
    document.getElementById('last-push-when').textContent = timeAgo(minutes);
    chip.classList.toggle('is-hot', hot);
  };
  say();
  setInterval(say, 30_000); // a page can stay open for days
  Object.assign(chip.dataset, { shape: 'activity', dust: ukDate(push.created_at) }); // the towers of the year, and that day's lit
  chip.hidden = false;
}

function timeAgo(minutes) {
  const hours = Math.floor(minutes / 60), days = Math.floor(hours / 24);
  if (minutes < 1) return 'just now';
  if (hours < 1) return `${minutes}m ago`;
  if (days < 1) return `${hours}h ago`;
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

/* ---------- The heatmap ---------- */

function buildGraph(days) {
  const wrapper = document.getElementById('contrib-wrapper');
  // whole weeks from Sunday, with nothing (null) in the days before the first and after the last.
  // (JS reads a plain day as UTC midnight: ask for the UTC weekday, or visitors west of the UK get the whole graph one row off)
  const cells = [...Array(new Date(days[0].date).getUTCDay()).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const totalWeeks = cells.length / 7;
  const redrawn = dayPopup(wrapper, days);
  const darkest = days.filter((d) => d.level === 4).map((d) => d.count), ends = document.querySelectorAll('.contrib-legend span:not(.cell)');
  if (darkest.length) [ends[0].textContent, ends[1].textContent] = ['0', `${fmt(Math.min(...darkest))}+ a day`];

  const monthOf = (week) => cells[week * 7]?.date.slice(0, 7);
  function monthLabel(week) {
    const month = monthOf(week), next = monthOf(week + 1);
    if (!month || month === monthOf(week - 1)) return '';
    return next && next !== month ? '' : monthName(month); // a month with one week left has no room for its name before the next one's
  }

  // a word beside the squares: pointing at it lights in the dust what it stands for
  const word = (text, dust) => { const span = el('span', null, text); if (text) span.dataset.dust = dust; return span; };
  document.querySelectorAll('.contrib-legend .cell').forEach((c) => { c.dataset.dust = `level-${c.dataset.level}`; });

  function square(d, i) {
    const cell = el('div', 'contrib-cell');
    cell.style.setProperty('--ci', i);
    if (!d) { cell.dataset.future = 1; return cell; }
    const what = `${dayName(d.date)} · ${contributions(d.count)}${d === days.at(-1) ? ' so far' : ''}`;
    cell.dataset.level = d.level;
    cell.dataset.date = cell.dataset.dust = d.date; // pointing at it lights up its day in the dust
    cell.title = what;
    cell.setAttribute('role', 'button');
    cell.setAttribute('aria-label', `${what}. Show what happened`);
    cell.tabIndex = -1;
    return cell;
  }

  let weeksEach = 0; // weeks in one row, as drawn now
  const render = (weeks) => {
    weeksEach = weeks;
    wrapper.textContent = '';
    wrapper.style.setProperty('--weeks', weeks);
    for (let from = 0; from < totalWeeks; from += weeks) {
      const inRow = cells.slice(from * 7, (from + weeks) * 7);
      const months = Array.from({ length: inRow.length / 7 }, (_, i) => word(monthLabel(from + i), monthOf(from + i)));
      if (from) wrapper.append(el('div', 'contrib-row-divider'));
      wrapper.append(el('div', 'contrib-row',
        el('div', 'contrib-months-wrap', el('div', 'contrib-side-spacer'), el('div', 'contrib-months', ...months)),
        el('div', 'contrib-content',
          el('div', 'contrib-days', ...['', 'Mon', '', 'Wed', '', 'Fri', ''].map((name, i) => word(name, `weekday-${i}`))),
          el('div', 'contrib-grid', ...inRow.map(square)))));
    }
    redrawn();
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
    if (wide) document.querySelector('.ws-activity').style.setProperty('--graph-h', `${Math.round(tall * 7 + 44 + rem * 3)}px`); // the sides end above it
  };

  fit();
  // whenever its own width changes, or the window's height or layout
  new ResizeObserver(fit).observe(wrapper);
  addEventListener('resize', fit);
  document.addEventListener('layout-change', fit);
}

/* ---------- The line graph: the same days over a range you pick ---------- */

const LineGraph = (() => {
  const KEY = 'graph-range'; // the range is remembered; the page always opens on the heatmap
  const main = document.getElementById('contrib-main');
  const plot = main.querySelector('.cl-plot');
  const svgEl = (name, attrs = {}, text = '') => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    e.append(text);
    return e;
  };
  const total = (list) => list.reduce((n, d) => n + d.count, 0);
  const rate = (n) => (n >= 10 ? fmt(Math.round(n)) : n.toFixed(1));

  let days = [], stats = null, view = 'heat', range = 'year', frame = 0, shown = null, parts = null;

  // what a range looks like: the points, and the line of text above them
  function series() {
    const best = (pts) => pts.reduce((a, b) => (b.value > a.value ? b : a));
    if (range === 'all') {
      // every contribution since the first one, from the stats build: a point a month
      const list = everyDay(stats, days), last = [days.at(-1).date, list.at(-1)[0]].sort()[1];
      const months = new Map();
      for (const d = new Date(list[0][0].slice(0, 7)); d <= new Date(last); d.setUTCMonth(d.getUTCMonth() + 1)) months.set(d.toISOString().slice(0, 7), 0);
      for (const [d, n] of list) months.set(d.slice(0, 7), months.get(d.slice(0, 7)) + n);
      const pts = [...months].map(([m, value]) => ({ value, dust: [m], label: monthYear(m), tip: `${monthYear(m)} · ${many(value, 'contribution')}` }));
      const n = pts.reduce((sum, p) => sum + p.value, 0), top = best(pts);
      return { pts, text: `${many(n, 'contribution')} since ${pts[0].label} · ${rate(n / pts.length)} a month · busiest ${top.label} with ${fmt(top.value)}` };
    }
    if (range === 'year') {
      // a point a week: 365 single days are too spiky to read as a line
      const pts = [];
      for (let i = days.length; i >= 7; i -= 7) {
        const week = days.slice(i - 7, i), value = total(week);
        pts.unshift({ value, dust: week.map((d) => d.date), label: dayMonth(week[6].date), tip: `${dayMonth(week[0].date)} – ${dayMonth(week[6].date)} · ${many(value, 'contribution')}` });
      }
      const n = total(days), top = best(pts);
      return { pts, text: `${many(n, 'contribution')} over the last year${n ? ` · ${rate(n / pts.length)} a week · busiest week ${fmt(top.value)}, to ${top.label}` : ''}` };
    }
    const list = days.slice(-range), n = total(list);
    const pts = list.map((d) => ({ value: d.count, dust: [d.date], label: dayMonth(d.date), tip: `${weekday(d.date)} · ${many(d.count, 'contribution')}` }));
    const top = best(pts), name = range === '90' ? '3 months' : `${range} days`;
    return { pts, text: `${many(n, 'contribution')} over the last ${name}${n ? ` · ${rate(n / list.length)} a day · peak ${fmt(top.value)} on ${top.label}` : ''}` };
  }

  // whole-number steps, three or four lines up the side. (Not ">= max": a day without a number would never end it)
  function scale(max) {
    for (let unit = 1; ; unit *= 10) for (const s of [1, 2, 5]) if (!(s * unit * 4 < max)) return { step: s * unit, top: Math.max(1, Math.ceil(max / (s * unit))) * s * unit };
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
    pts.at(-1).tip += ' so far'; // today, or this month, isn't over
    const { step, top } = scale(Math.max(...pts.map((p) => p.value)));
    const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; // the text grows with the browser's
    const left = 10 + 6.5 * k * fmt(top).length, right = w - 6, base = h - 20 * k, head = 6;
    const x = (i) => left + (i / Math.max(1, pts.length - 1)) * (right - left);
    const y = (v) => base - (v / top) * (base - head);
    const line = pts.map((p, i) => [x(i), y(p.value)]);

    main.querySelector('.cl-sum').textContent = text;
    const svg = svgEl('svg', { 'aria-hidden': 'true' });
    for (const [a, v] of Object.entries({ label: `Line graph: ${text}`, valuemin: 1, valuemax: pts.length, valuenow: pts.length, valuetext: pts.at(-1).tip })) plot.setAttribute(`aria-${a}`, v);
    const axis = svgEl('g', { class: `cl-axis${morph ? ' is-new' : ''}` }), grid = svgEl('g', { class: 'cl-grid' });
    for (let v = 0; v <= top; v += step) {
      grid.appendChild(svgEl('line', { x1: left, x2: right, y1: y(v), y2: y(v) }));
      axis.appendChild(svgEl('text', { x: left - 8, y: y(v) + 3.5 * k, 'text-anchor': 'end' }, fmt(v)));
    }
    // the same number of days between every two dates, counted back from the last one
    const end = pts.length - 1, gap = Math.max(1, Math.ceil(end / Math.max(1, Math.floor((right - left) / (95 * k)))));
    for (let i = end; i >= 0; i -= gap) axis.appendChild(svgEl('text', { x: x(i), y: h - 3, 'text-anchor': i === end ? 'end' : i ? 'middle' : 'start' }, pts[i].label));
    const reveal = svgEl('g', { class: 'cl-reveal' }), area = svgEl('path', { class: 'cl-area' }), stroke = svgEl('path', { class: 'cl-line' }), tail = svgEl('path', { class: 'cl-line cl-tail' });
    reveal.append(area, stroke, tail);
    const hover = svgEl('g', { class: 'cl-hover' }), guide = svgEl('line', { class: 'cl-guide', y1: head, y2: base }), dot = svgEl('circle', { class: 'cl-dot', r: 4.5 });
    hover.append(guide, dot);
    svg.append(grid, axis, reveal, hover);
    const tip = el('div', 'cl-tip cl-hover');
    plot.replaceChildren(svg, tip);
    parts = { pts, line, w, hover, guide, dot, tip };

    const over = range === 'year' ? 1 : 1 - 1 / Math.max(1, end); // how much of the line is final: the way to the last day, or month, is dashed
    const put = (p) => {
      const d = path(p), at = Math.round((p.length - 1) * over);
      stroke.setAttribute('d', path(p.slice(0, at + 1)));
      tail.setAttribute('d', path(p.slice(at)));
      area.setAttribute('d', `${d}L${right} ${base}L${left} ${base}Z`);
    };
    const to = sample(line), from = shown;
    shown = to;
    if (!morph || !from || calm.matches) return put(line);
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - t0) / 520)), k = 1 - (1 - t) ** 3;
      shown = to.map((v, i) => from[i] + (v - from[i]) * k);
      if (t === 1) return put(line);
      put(shown.map((v, i) => [left + (i / SLICES) * (right - left), v]));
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
    // the dust shows the same days as the line: a few of them large, or every month there has been
    const now = view === 'line' ? range : 'year';
    if (!window.Desk || (Desk.range || 'year') === now) return;
    Desk.range = now;
    for (const id of ['year', 'last-push']) Object.assign(document.getElementById(id)?.dataset || {}, { shape: now === 'year' ? 'activity' : '/stats/' }); // these are about the whole year
    window.Dust?.remake?.('activity', {});
  }

  function point(e) {
    const box = plot.getBoundingClientRect(), { pts, line, w } = parts;
    const px = (e.clientX - box.left) * (w / box.width); // a big screen shows it larger
    pick(Math.round(((px - line[0][0]) / Math.max(1, line.at(-1)[0] - line[0][0])) * (pts.length - 1)));
  }
  function pick(to, told) { // told: it is the dust that was pointed at, and says it there
    const { pts, line, w } = parts, i = Math.max(0, Math.min(pts.length - 1, to)), [x, y] = line[i];
    parts.guide.setAttribute('x1', x); parts.guide.setAttribute('x2', x);
    parts.dot.setAttribute('cx', x); parts.dot.setAttribute('cy', y);
    parts.tip.textContent = pts[i].tip;
    if (parts.at !== i && !told) window.Dust?.light?.(pts[i].dust);
    parts.at = i;
    const tw = parts.tip.offsetWidth, ty = y - 6 - parts.tip.offsetHeight;
    const tx = x + 12 + tw > w ? x - 12 - tw : x + 12;
    parts.tip.style.transform = `translate(${Math.max(0, tx)}px, ${ty < 0 && tx < 0 ? y + 12 : Math.max(0, ty)}px)`; // no room beside the dot or above it: under it
    parts.hover.classList.add('on'); parts.tip.classList.toggle('on', !told);
    if (told) return;
    plot.setAttribute('aria-valuenow', i + 1); plot.setAttribute('aria-valuetext', pts[i].tip);
  }
  // ← → go along the line, as they do on the squares
  function keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const last = parts.pts.length - 1, at = parts.at ?? last, to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(to);
  }
  const hide = () => { parts.hover.classList.remove('on'); parts.tip.classList.remove('on'); parts.at = null; };
  const unpoint = () => { hide(); window.Dust?.light?.(); };
  // marks the point on the line for a tower in the dust, and gives it back
  let telling = false;
  function tell(tower) {
    const i = tower && view === 'line' && parts ? parts.pts.findIndex((p) => p.dust.some((name) => tower.startsWith(name))) : -1; // a day is in its month
    if (i >= 0) pick(i, true); else if (telling) hide();
    telling = i >= 0;
    return telling && parts.dot;
  }

  async function start(list) {
    days = list;
    try {
      const r = localStorage.getItem(KEY);
      if (main.querySelector(`[data-range="${CSS.escape(r)}"]`)) range = r;
    } catch {}
    const all = main.querySelector('[data-range="all"]');
    const ready = STATS.then((s) => {
      stats = s;
      all.hidden = !s; // no history to draw
      if (!s && range === 'all') range = 'year';
    });
    if (range === 'all') await ready;
    main.querySelector('.cv-views').hidden = false;
    mark();

    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-range], [data-set-view]');
      if (!b) return;
      if (b.dataset.range && b.dataset.range !== range) {
        range = b.dataset.range;
        main.classList.remove('play');
        mark(); draw(true);
        try { localStorage.setItem(KEY, range); } catch {}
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
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) pick(parts.at ?? parts.pts.length - 1); });
    plot.addEventListener('blur', unpoint);
    new ResizeObserver(() => requestAnimationFrame(() => draw(false))).observe(plot); // the first time as well. Not at once: the line above it can change its size

    // On a big screen, arriving at the section plays it (home.css). On the
    // scrolling phone page, play it the first time it comes into view.
    if (!window.Desk?.roomy()) {
      new IntersectionObserver((seen, io) => {
        if (seen.some((s) => s.isIntersecting)) { io.disconnect(); play(); }
      }, { threshold: 0.4 }).observe(main);
    }
  }
  return { start, tell };
})();

/* ---------- The numbers ---------- */
// The markup holds the numbers from when it was written; one whose data didn't
// load keeps them.

// what depends on the days as well as /stats.json: some of the tiles
function buildNums(days, stats) {
  const set = (id, text, label, dust = []) => {
    const num = document.getElementById(`gn-${id}`);
    num.textContent = text;
    if (label) document.getElementById(`gn-${id}-label`).textContent = label;
    if (dust.length) num.parentElement.dataset.dust = dust.join(' '); // the days or commits it counts light up in the dust (dust/year.js has their names)
  };
  const byDay = stats?.commits.byDay || {}, counted = everyDay(stats, days);
  // "15 Dec", once the daily build has missed a day: what is about now then says up to when
  const yesterday = dayBefore(ukDate(Date.now())), late = (day) => day < yesterday && dayMonth(day).replace(' ', '\xa0');

  if (stats) {
    set('total', fmt(Math.max(stats.contributions, counted.reduce((sum, [, n]) => sum + n, 0))));
    const upTo = ukDate(stats.generated), from = dayBefore(upTo, 6); // the week the numbers were made in
    const week = Object.keys(byDay).filter((d) => d >= from), n = week.reduce((sum, d) => sum + byDay[d].length, 0);
    set('week', fmt(n), `commit${n === 1 ? '' : 's'}, ${late(upTo) ? `week to ${late(upTo)}` : 'last 7 days'}`, week.flatMap((d) => byDay[d].map((_, i) => `${d}/${i}`)));
  } else set('week', '—'); // the one in the markup is some other week's
  if (!days.length) { set('streak', '—'); return; }

  const year = days.at(-1).date.slice(0, 4), inYear = days.filter((d) => d.count && d.date.startsWith(year));
  const n = inYear.reduce((sum, d) => sum + d.count, 0);
  set('year', fmt(n), `contribution${n === 1 ? '' : 's'} in ${year}`, n ? [year] : []);

  // The two files can end on different days, so a day counts if either has
  // something on it (history goes back further than the graph's year: without
  // it a record would shrink as its days drop off the graph).
  const active = [...new Set([...counted.map(([d]) => d), ...Object.keys(byDay)])].sort();
  let run = 0, best = 0, end = 0;
  active.forEach((d, i) => {
    run = active[i - 1] === dayBefore(d) ? run + 1 : 1;
    if (run >= best) [best, end] = [run, i + 1];
  });
  // The last day may not be over yet: if it is empty, the streak up to the day before still counts
  const last = [days.at(-1).date, ...active].sort().at(-1), current = active.at(-1) >= dayBefore(last) ? run : 0;
  set('streak', many(current, 'day'), late(last) && `streak on ${late(last)}`, current ? active.slice(-current) : []);
  set('best', many(best, 'day'), '', active.slice(end - best, end));
  document.getElementById('gn-bar').style.setProperty('--w', `${best ? Math.round((current / best) * 100) : 0}%`);
}

// what comes from /stats.json alone: the other tiles, the box that opens /stats/,
// the fastfetch line on ~ and the row under elsewhere
STATS.then((stats) => {
  if (!stats) return;
  const set = (text, ...ids) => ids.forEach((id) => { document.getElementById(id).textContent = text; });
  const own = stats.repos.filter((r) => !r.fork);
  set(fmt(stats.commits.total), 'stt-commits', 'fetch-commits', 'e-commits');
  set(fmt(own.length), 'gn-repos', 'stt-repos', 'e-repos');
  set(fmt(stats.languages.length), 'stt-langs', 'e-langs');
  set(fmt(own.reduce((n, r) => n + r.stars, 0)), 'gn-stars');
  set(fmt(stats.followers), 'gn-followers');
  // pointed at, a number lights what it counts in the dust, or turns the dust into it: the months since the first one, the projects with stars
  const about = (id, how) => Object.assign(document.getElementById(id).parentElement.dataset, how);
  const logo = ({ name }) => ({ HTML: 'html5', Shell: 'gnubash', Dockerfile: 'docker', 'C++': 'cplusplus' })[name] || name.toLowerCase(); // as in /icons/
  const starred = own.filter((r) => r.stars).sort((a, b) => b.stars - a.stars).map((r) => repoLink(`markart25/${r.name}`).dataset.shape);
  about('gn-total', { shape: 'lifetime' });
  about('gn-stars', { shape: starred.filter(Boolean).join(' ') });
  about('gn-followers', { shape: 'github' });
  about('stt-langs', { shape: stats.languages.map(logo).join(' ') });
  for (const id of ['gn-repos', 'stt-repos']) about(id, { dust: 'repos' });
  about('stt-commits', { dust: 'commits' });

  document.getElementById('stt-lrows').replaceChildren(...stats.languages.slice(0, 3).map((l) => {
    const bar = el('i');
    const share = `${Math.round(l.share * 100)}%`;
    bar.style.setProperty('--w', share);
    const row = el('span', 'stt-lang', el('span', 'stt-ln', l.name), el('span', 'stt-lt', bar), el('span', 'stt-lp', share));
    row.dataset.shape = logo(l);
    return row;
  }));

  const { byHour } = stats.commits, max = Math.max(...byHour), peak = byHour.indexOf(max);
  const oclock = (h) => `${String(h % 24).padStart(2, '0')}:00`, hour = (h) => `${oclock(h)}–${oclock(h + 1)}`;
  const bars = document.getElementById('stt-bars'), cap = bars.previousElementSibling;
  const note = (text) => {
    cap.style.minHeight = text ? `${cap.offsetHeight}px` : ''; // a shorter note must not move the bars, as on /stats/
    set(text || `peak ${hour(peak)} · ${fmt(max)}`, 'stt-note');
  };
  note();
  bars.setAttribute('aria-label', `Commits by hour of the day: most between ${oclock(peak)} and ${oclock(peak + 1)}`);
  bars.addEventListener('pointerover', (e) => note(e.target.dataset.say));
  bars.addEventListener('pointerleave', () => note());
  bars.replaceChildren(...byHour.map((n, h) => {
    const bar = el('i', h === peak ? 'pk' : !n && 'zero');
    bar.dataset.say = `${hour(h)} · ${fmt(n)}`;
    if (n) bar.dataset.dust = `hour-${h}`; // as on /stats/
    bar.style.setProperty('--h', `${Math.round((n / max) * 100)}%`);
    return bar;
  }));
});

/* ---------- Activity feed ---------- */

// the newest commits in /stats.json, in the shape of GitHub's events
function commitEvents(stats) {
  const { byDay } = stats.commits;
  return Object.keys(byDay).sort().slice(-15).reverse().flatMap((day) => [...byDay[day]].reverse().map(([name, , time, message]) => {
    const utc = `${day}T${time}:00Z`, summer = clock(utc) !== time; // the times there are UK time
    return { type: 'Commit', created_at: new Date(Date.parse(utc) - (summer ? 36e5 : 0)).toISOString(), repo: { name }, payload: { message } };
  }));
}

// Runs of the same thing on the same day collapse into one row: four pushes
// to markart.dev on 13 Dec read as one line, not four identical ones.
// (GitHub's events API stopped listing the commits inside a push, so rows
// say "pushed", never a made-up commit count.)
function groupEvents(events) {
  const keyOf = (e) => {
    const p = e.payload;
    switch (e.type) {
      case 'PushEvent':         return `push|${e.repo.name}|${p.ref}`;
      case 'Commit':            return `commit|${e.repo.name}`;
      case 'WatchEvent':        return 'star';
      case 'IssueCommentEvent': return `comment|${e.repo.name}|${p.issue?.number}`;
      default:                  return null; // never merged
    }
  };
  const groups = [];
  for (const e of events) {
    const key = keyOf(e), day = ukDate(e.created_at), last = groups.at(-1);
    if (key && last?.key === key && last.day === day) last.items.push(e);
    else groups.push({ key, day, items: [e] });
  }
  return groups;
}

// text before the repo link, for a group whose items all share one type
// (the ?. are for GitHub, which has stopped sending parts of these before)
function feedLabel(g) {
  const e = g.items[0], p = e.payload, n = g.items.length;
  const times = n === 1 ? '' : n === 2 ? ' twice' : ` ${n} times`;
  switch (e.type) {
    case 'PushEvent': {
      const branch = (p.ref || '').replace('refs/heads/', '');
      return /^(main|master)?$/.test(branch) ? `pushed${times} to` : `pushed${times} to ${branch} in`;
    }
    case 'Commit':            return `${many(n, 'commit')} to`;
    // GitHub files "my PR got merged" under my account as action "merged"
    case 'PullRequestEvent':  return p.action === 'merged' || (p.action === 'closed' && p.pull_request?.merged) ? `PR #${p.number} merged into` : `${p.action} PR #${p.number} in`;
    case 'IssuesEvent':       return `${p.action} issue #${p.issue?.number} in`;
    case 'IssueCommentEvent': return `commented${times} on #${p.issue?.number} in`;
    case 'CreateEvent':       return p.ref_type === 'repository' ? 'created' : `created ${p.ref_type} ${p.ref} in`;
    case 'DeleteEvent':       return `deleted ${p.ref_type} ${p.ref} from`;
    case 'PublicEvent':       return 'open-sourced';
    case 'ReleaseEvent':      return `released ${p.release?.tag_name} in`;
    case 'WatchEvent':        return 'starred';
    case 'ForkEvent':         return 'forked';
    default:                  return `${e.type.replace('Event', '').toLowerCase()} in`;
  }
}

const told = (title) => (title === 'markart25' ? '' : title); // a pull request opened without a title gets the branch's name

// one feed row's sentence: "pushed twice to markart25/vibe: title", "starred a, b and c"
function feedBody(g) {
  const body = el('div', 'activity-body', el('span', null, `${feedLabel(g)} `));
  const names = [...new Set(g.items.map((e) => e.repo.name))];
  names.forEach((name, i) => {
    if (i) body.append(i === names.length - 1 ? ' and ' : ', ');
    body.append(repoLink(name));
  });
  const p = g.items[0].payload, title = told(p.message || p.pull_request?.title || p.issue?.title || '');
  if (title) body.append(el('span', 'activity-title', `: ${title.length > 100 ? `${title.slice(0, 100).replace(/[\s,;:.]*\s\S*$/, '')}…` : title}`)); // as long as /stats.json keeps them
  return body;
}

function buildFeed(events) {
  const groups = groupEvents(events).slice(0, innerWidth < 720 ? 8 : 15); // stacked, the whole page has to scroll past them
  document.getElementById('activity-feed').append(...groups.map((g) => {
    const newest = g.items[0].created_at, oldest = g.items.at(-1).created_at;
    // one row covering several events shows its span of time: "13 Dec, 21:38–21:59"
    const when = clock(oldest) !== clock(newest) ? `${stamp(oldest)}–${clock(newest)}` : stamp(newest);
    const item = el('div', 'activity-item', el('div', 'activity-header', el('span', null, when)), feedBody(g));
    item.dataset.dust = g.day;
    return item;
  }));
  document.getElementById('feed-count').textContent = many(groups.reduce((sum, g) => sum + g.items.length, 0), events[0].type === 'Commit' ? 'commit' : 'event');
}

/* ---------- Day popups: click a square on the graph ---------- */

// gives back what to call when the squares have been drawn again
function dayPopup(wrapper, days) {
  const MAX_PER_REPO = 6, SQUARE = '.contrib-cell[data-date]';
  const byDate = new Map(days.map((d) => [d.date, d]));
  let cell = null; // the square it is about
  let block = null; // and the one contribution in it that was clicked, as dust/year.js calls it
  let from = null; // where the page was scrolled to when a tower was clicked: on a phone the square is somewhere else
  const pop = el('div', 'day-pop');
  pop.setAttribute('role', 'dialog');
  pop.hidden = true;
  document.body.append(pop);
  const say = el('p', 'visually-hidden'); // the popup is at the end of the page: a screen reader is told what came up
  say.setAttribute('role', 'status');
  wrapper.after(say);

  const squares = () => [...wrapper.querySelectorAll(SQUARE)];
  const squareOf = (date) => squares().find((c) => c.dataset.date === date), opened = () => !pop.hidden && cell.dataset.date;
  // The dust shows the same days, with a block for each contribution. What is about the one pointed at is marked: its
  // point on the line, its hour, that day in the feed
  let there = null;
  function tell(hit = null) {
    LineGraph.tell(hit ? hit.day : opened());
    if (hit === there) return;
    there = hit;
    for (const [all, mark] of [['#stt-bars i', 'is-on'], ['.activity-item', 'is-told']]) document.querySelectorAll(all).forEach((e) => e.classList.toggle(mark, !!hit?.names.includes(e.dataset.dust)));
  }
  // for home.js: the square of the day at this point of the window, with what to say about it in .says. A month has no
  // square: something stands in for it, and a click opens the day
  const months = {};
  if (window.Desk) Desk.dayAt = (x, y) => {
    const hit = Desk.blockAt?.(x, y);
    tell(hit || null);
    if (!hit) { Desk.block = block; return null; }
    const c = squareOf(hit.day) || (months[hit.day] ||= Object.assign(el('i'), { onclick: () => squareOf(Desk.block)?.click() }));
    c.dataset.date = hit.day;
    c.says = hit.says;
    c.opens = !!squareOf(Desk.block.slice(0, 10)); // the squares only go back a year
    return c;
  };
  // the ring in the dust goes to the commit you point at in the list, or else back to the one that was clicked
  const ring = (e) => {
    tell();
    if (window.Desk) Desk.block = e.target.closest?.('.dp-list [data-dust]')?.dataset.dust || block;
  };
  for (const [on, by] of [[document, 'pointerover'], [pop, 'focusin'], [document.documentElement, 'pointerleave'], [window, 'ws:switch']]) on.addEventListener(by, ring);
  addEventListener('pointermove', (e) => { if (e.buttons && there) ring(e); }, { passive: true }); // it is being turned
  // a click on the same square closes it, one on another block of the same tower goes to that commit
  const toggle = (c, clicked) => { if (!pop.hidden && cell === c && (!clicked || clicked === block)) close(); else open(c, clicked); };
  wrapper.addEventListener('click', (e) => {
    const c = e.target.closest(SQUARE);
    if (c) toggle(c, e.isTrusted ? undefined : window.Desk?.block?.startsWith(`${c.dataset.date}/`) ? Desk.block : null); // home.js hands on a click on the dust
  });
  wrapper.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const c = e.target, step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    if (step) {
      // squares run down each week's column, so ↑↓ is a day and ←→ a week
      e.preventDefault();
      const all = squares(), next = all[Math.max(0, Math.min(all.length - 1, all.indexOf(c) + step))];
      if (next === c) return;
      c.tabIndex = -1; next.tabIndex = 0; next.focus();
      if (!pop.hidden) open(next);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(c);
    } else if (e.key === 'Tab' && !e.shiftKey && !pop.hidden) {
      // the popup sits at the end of <body>; Tab steps into it from the square
      e.preventDefault();
      pop.querySelector('button').focus();
    }
  });
  pop.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && e.shiftKey && document.activeElement === pop.querySelector('button')) { e.preventDefault(); cell.focus(); }
  });

  // Esc closes it before anything else hears the key
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || pop.hidden || window.Desk?.overlayOpen()) return;
    e.preventDefault(); e.stopPropagation();
    close(true);
  }, true);
  // a press anywhere else closes it (the squares, and their towers in the dust, handle their own clicks)
  addEventListener('pointerdown', (e) => { if (!pop.contains(e.target) && !e.target.closest?.(SQUARE) && !document.querySelector('.on-shape')) close(); }, true);
  addEventListener('wheel', (e) => { if (!pop.contains(e.target)) close(); }, { passive: true });
  addEventListener('resize', () => close());
  addEventListener('ws:switch', () => close());
  document.addEventListener('page', () => close()); // search opens a page without a click
  // scrolling the graph away takes the square off screen: the popup goes with it. Or the dust, if that was clicked
  const inView = new IntersectionObserver((seen) => { if (seen.some((s) => !s.isIntersecting)) close(); });
  addEventListener('scroll', () => { if (from !== null && Math.abs(scrollY - from) > innerHeight / 3) close(); }, { passive: true });

  let details; // /stats.json, once it is here
  STATS.then((s) => { details = s; });
  function open(c, clicked) { // clicked: in the dust, a block or null
    cell?.classList.remove('is-picked');
    cell = c;
    block = clicked || null;
    from = clicked === undefined ? null : scrollY;
    c.classList.add('is-picked');
    inView.disconnect();
    if (from === null) inView.observe(c);
    show(c.dataset.date);
    // still on its way: what the graph knows is there meanwhile. If it failed, once more
    if (!details) STATS.then((s) => s || window.Desk?.stats()).then((s) => { details = s || null; if (cell === c && !pop.hidden) show(c.dataset.date); });
  }
  function show(date) {
    const inside = pop.contains(document.activeElement);
    fill(date, details);
    if (inside) pop.querySelector('button').focus({ preventScroll: true });
    pop.hidden = false;
    pop.scrollTop = 0; // hidden it can't be scrolled
    pop.dataset.dust = date;
    window.Dust?.hold?.([date]); // its tower stays lit while this is open
    place();
    const told = block && pop.querySelector(`[data-dust="${block}"]`);
    if (told) { told.classList.add('is-told'); pop.scrollTop = told.offsetTop - pop.clientHeight / 2; }
    requestAnimationFrame(() => pop.classList.add('on'));
    say.textContent = `${[...pop.querySelectorAll('.dp-count, .dp-k, .dp-rname')].map((e) => e.textContent).join(', ')}. Tab goes to it, Escape closes it`;
  }

  function close(refocus = pop.contains(document.activeElement)) {
    if (pop.hidden) return;
    cell.classList.remove('is-picked');
    say.textContent = '';
    pop.classList.remove('on');
    pop.hidden = true;
    block = from = null;
    tell();
    if (window.Desk) Desk.block = null;
    window.Dust?.hold?.(null);
    inView.disconnect();
    if (refocus && cell.isConnected) cell.focus();
  }

  function place() {
    const r = (LineGraph.tell(cell.dataset.date) || cell).getBoundingClientRect(), g = wrapper.getBoundingClientRect();
    const sheet = innerWidth < 600 || (from !== null && !window.Desk?.roomy());
    pop.classList.toggle('sheet', sheet);
    if (sheet) {
      pop.style.left = pop.style.top = '';
      const under = r.bottom + 14 - (innerHeight - 10 - pop.offsetHeight);
      if (under > 0 && from === null) scrollBy({ top: under, behavior: calm.matches ? 'instant' : 'smooth' }); // the day you tapped comes out from under it
      return;
    }
    // below the whole graph (or above it), lined up with the square, so the
    // other days stay clickable while it's open
    const z = window.Desk?.zoom() || 1, pw = pop.offsetWidth * z, ph = pop.offsetHeight * z, m = 12; // it is larger on a big screen
    const fit = (x) => Math.min(innerWidth - pw - m, Math.max(m, x));
    let left = fit(r.left + r.width / 2 - pw / 2);
    let top = g.bottom + 10;
    if (top + ph > innerHeight - m && g.top - ph - 10 >= m) top = g.top - ph - 10;
    else if (top + ph > innerHeight - m) { top = innerHeight - m - ph; left = r.left - pw - m >= m ? r.left - pw - m : fit(r.right + m); } // a phone on its side: next to the square, not on it
    // a long one would hide the towers, and this day's is lit: over to the nearer side
    const room = window.Desk?.roomy() && Dust.ok && Desk.homeRoom();
    if (room && top < room.top + (room.bottom - room.top) * 0.7 && left < room.right && left + pw > room.left) {
      const [a, b] = [fit(room.left - pw), fit(room.right)];
      left = Math.abs(a - left) < Math.abs(b - left) ? a : b;
    }
    pop.style.left = `${left / z}px`;
    pop.style.top = `${Math.max(m, top) / z}px`;
  }

  function fill(date, stats) {
    const day = byDate.get(date), row = (time, ...what) => el('li', null, el('time', null, time), ...what);
    const lit = (li, name) => { li.dataset.dust = `${date}/${name}`; return li; }; // pointing at it lights its block in the dust
    const square = el('span', 'dp-sq'), x = el('button', 'dp-x', '×');
    square.dataset.level = day.level;
    x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', () => close(true));
    pop.setAttribute('aria-label', `What happened on ${dayName(date)}`);
    // the last day had only begun when it was counted, which is no quiet day
    const early = day === days.at(-1) && (stats && ukDate(stats.generated) === date ? `by ${clock(stats.generated)}, the last update` : 'so far');
    pop.replaceChildren(el('div', 'dp-head', square, el('span', 'dp-date', dayName(date)), x), el('p', 'dp-count', `${contributions(day.count)} ${early || 'on GitHub'}`));

    // commits, grouped by repo
    const commits = stats?.commits.byDay[date] || [], repos = [...new Set(commits.map(([repo]) => repo))];
    const blocks = repos.map((repo) => {
      const all = commits.filter((c) => c[0] === repo), rows = all.filter((c) => c[3]).map((c) => lit(row(c[2], extLink(`https://github.com/${repo}/commit/${c[1]}`, c[3])), commits.indexOf(c)));
      const more = rows.findIndex((li) => li.dataset.dust === block) < MAX_PER_REPO ? rows.splice(MAX_PER_REPO) : [], silent = all.length - rows.length - more.length; // silent: no message to show
      const last = silent ? [el('li', 'dp-more', `+${silent} more`)] : [], list = el('ul', 'dp-list', ...rows);
      if (more.length) {
        const button = el('button', null, `+${more.length + silent} more`), li = el('li', 'dp-more', button);
        button.type = 'button';
        button.addEventListener('click', () => {
          li.replaceWith(...more, ...last);
          place();
          more[0].querySelector('a').focus({ preventScroll: true });
        });
        list.append(li);
      } else list.append(...last);
      const name = repo.replace('markart25/', ''), link = repoLink(repo, name, 'dp-rname'), href = link.dataset.shape, page = href ? [Object.assign(el('a', 'dp-page', 'page →'), { href, ariaLabel: `${name} page` })] : [];
      return el('div', 'dp-repo', link, ...page, list);
    });
    if (commits.length) pop.append(el('div', 'dp-sec', el('p', 'dp-k', many(commits.length, 'commit')), ...blocks));

    // everything else from the public feed (the last few weeks): PRs, comments,
    // new repos and branches, stars. Pushes only where no commit above covers
    // them, e.g. a push to a branch that isn't main, or one from after the numbers were made.
    const made = (stats?.repos || []).filter((r) => !r.fork && ukDate(r.created) === date), isMade = (e) => e.type === 'CreateEvent' && e.payload.ref_type === 'repository' && made.some((r) => e.repo.name === `markart25/${r.name}`);
    const events = FEED_EVENTS.filter((e) => ukDate(e.created_at) === date && !isMade(e) && !(e.type === 'PushEvent' && repos.includes(e.repo.name) && e.created_at < stats.generated));
    const inFeed = (pr) => events.some((e) => e.type === 'PullRequestEvent' && e.repo.name === pr.repo && e.payload.number === pr.number);
    const merged = (stats?.upstream || []).filter((pr) => ukDate(pr.merged) === date && !inFeed(pr));
    const others = [
      ...made.map((r) => lit(row(clock(r.created), el('div', 'activity-body', 'created ', repoLink(`markart25/${r.name}`))), r.name)),
      ...groupEvents(events).map((g) => row(clock(g.items.at(-1).created_at), feedBody(g))),
      ...merged.map((pr) => row(clock(pr.merged), el('div', 'activity-body', `PR #${pr.number} merged into `, Object.assign(repoLink(pr.repo), { href: pr.url }), ...(told(pr.title) ? [el('span', 'activity-title', `: ${pr.title}`)] : [])))),
    ];
    if (others.length) pop.append(el('div', 'dp-sec', el('p', 'dp-k', commits.length ? 'also' : 'activity'), el('ul', 'dp-list dp-events', ...others)));

    const listed = commits.length + others.length;
    if (!listed && (day.count || !early)) {
      pop.append(el('p', 'dp-empty', !stats ? `The details for this day ${stats === undefined ? 'are on their way…' : 'didn’t load.'}` : day.count
        ? 'Nothing to list here: the details for this day aren’t in the public data this site reads.'
        : 'A quiet day.'));
    }
    if (day.count || listed) pop.append(extLink(`https://github.com/markart25?tab=overview&from=${date}&to=${date}`, 'see this day on GitHub ↗\uFE0E', 'dp-gh'));

    // a square is small for a finger: on a phone the days beside this one are buttons (home.css)
    const all = squares(), at = all.indexOf(cell);
    pop.append(el('div', 'dp-days', ...[-1, 1].map((by) => {
      const to = all[at + by], b = el('button', 'win-btn', to ? `${by < 0 ? '← ' : ''}${dayMonth(to.dataset.date)}${by > 0 ? ' →' : ''}` : '');
      b.type = 'button'; b.hidden = !to;
      b.addEventListener('click', async () => {
        if (from === null) to.scrollIntoView({ block: 'nearest' }); // off the screen it would close this
        await open(to, from === null ? undefined : null);
        pop.querySelectorAll('.dp-days button')[by < 0 ? 0 : 1].focus({ preventScroll: true });
      });
      return b;
    })));
  }

  // one of the new squares can be reached with Tab: the day picked last, or the newest
  return () => {
    const all = squares();
    close();
    (all.find((c) => c.dataset.date === cell?.dataset.date) || all.at(-1)).tabIndex = 0;
  };
}
