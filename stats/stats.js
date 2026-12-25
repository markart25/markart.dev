// /stats/: draws the page from /stats.json (built by tools/stats/build.mjs in
// the GitHub Action) and /contributions.json (the home page's graph data).
// Both are same-origin, so a visitor never touches GitHub's rate limit.
(async () => {
  const signal = window.Desk?.page?.signal; // stops when this page is closed
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => n.toLocaleString('en-GB');
  const many = (n, what) => `${fmt(n)} ${what}${n === 1 ? '' : 's'}`;
  const el = (tag, cls, ...inside) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.append(...inside);
    return e;
  };

  const read = (path) => fetch(path, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null); // should desk.js not have arrived
  const [stats, contribs] = await Promise.all([window.Desk?.stats() ?? read('/stats.json'), window.Desk?.file('/contributions.json').catch(() => null) ?? read('/contributions.json')]);
  if (signal?.aborted) return;
  if (!stats) $('stats-offline').hidden = false;
  if (!stats && !contribs) return;

  /* ---------- tooltip: one element shared by every mark ---------- */
  const tip = el('div', 'stats-tip');
  tip.setAttribute('aria-hidden', 'true');
  document.body.append(tip);
  let parts = () => {}; // what the other chart shows of the bar pointed at, see "when I commit"
  const showTip = (target) => {
    // columns point at their bar, rows at their bar's end
    const mark = target.querySelector('.vc-bar, .hc-bar') || target;
    const r = mark.getBoundingClientRect();
    tip.textContent = target.dataset.tip;
    const x = mark.classList.contains('hc-bar') ? r.right : r.left + r.width / 2;
    const size = tip.getBoundingClientRect(), half = size.width / 2 + 8; // keep the whole tip on screen
    const z = window.Desk?.zoom() || 1; // big screens show it larger, see style.css
    const roof = Math.max($('bar').getBoundingClientRect().bottom, document.querySelector('.win-scroll').getBoundingClientRect().top); // a bar can go on above what is scrolled into view
    tip.style.left = `${Math.min(innerWidth - half, Math.max(half, x)) / z}px`;
    tip.style.top = `${Math.max(r.top, roof + size.height + 12 * z) / z}px`;
    tip.classList.add('on');
  };
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest?.('[data-tip]');
    parts(t);
    if (t) showTip(t); else tip.classList.remove('on');
  }, { signal });
  document.addEventListener('scroll', () => tip.classList.remove('on'), { capture: true, signal });
  signal?.addEventListener('abort', () => tip.remove());

  // every chart also gets its numbers as a small table, so nothing is hover-only
  function tableView(host, head, rows) {
    const row = (tag, cells) => el('tr', null, ...cells.map((c) => el(tag, null, c)));
    const table = el('table', null, el('thead', null, row('th', head)), el('tbody', null, ...rows.map((r) => row('td', r))));
    table.querySelectorAll('th').forEach((th) => { th.scope = 'col'; });
    const what = host.getAttribute('aria-label').split(/[.:]/)[0].toLowerCase(); // there are four of them
    host.after(el('details', 'chart-table', el('summary', null, 'show the numbers', el('span', 'visually-hidden', ` for ${what}`)), table));
  }

  // a round number at or above max, for the top gridline
  const niceMax = (max) => {
    const mag = 10 ** Math.floor(Math.log10(max));
    return mag * [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * mag >= max);
  };

  /* ---------- column chart ---------- */
  function columns(host, data, { label, unit }) {
    const max = Math.max(...data.map((d) => d.value)), top = niceMax(max);
    host.style.setProperty('--n', data.length);
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', `${label}. Highest: ${data.find((d) => d.value === max).long} with ${fmt(max)} ${unit}s.`);

    const plot = el('div', 'vc-plot');
    for (const part of [0.5, 1]) {
      const line = el('div', 'vc-grid', el('span', null, fmt(Math.round(top * part))));
      line.style.bottom = `${part * 100}%`;
      plot.append(line);
    }
    data.forEach((d) => {
      const col = el('div', `vc-col${!d.value ? ' zero' : d.cut ? ' cut' : ''}`, el('div', 'vc-bar'));
      col.style.setProperty('--h', `${(d.value / top) * 100}%`);
      col.dataset.tip = `${d.long} · ${many(d.value, unit)}`;
      if (d.dust) col.dataset.dust = d.dust;
      plot.append(col);
    });
    const last = data.findLastIndex((d) => d.tick);
    const ticks = data.map((d, i) => el('span', (last - i) % 2 && 'alt', d.tick, ...(d.tick2 ? [el('small', null, d.tick2)] : []))); // alt: every other one goes on a narrow phone, never the newest
    host.append(plot, el('div', 'vc-x', ...ticks));
    tableView(host, [label.split(' by ')[1], `${unit}s`], data.map((d) => [d.long, fmt(d.value)]));
  }

  /* ---------- bar rows ---------- */
  function rows(host, data, { label, valueText, head, table }) {
    const max = Math.max(...data.map((d) => d.value));
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', `${label}: ${data.map((d) => `${d.name} ${valueText(d)}`).join(', ')}`);
    data.forEach((d) => {
      const bar = el('span', 'hc-bar'), row = el('div', `hc-row${d.value ? '' : ' zero'}`, el('span', 'hc-lbl', d.name), el('span', 'hc-track', bar), el('span', 'hc-val', valueText(d)));
      bar.style.setProperty('--w', `${(d.value / max) * 100}%`);
      row.dataset.tip = d.tip;
      if (d.dust) row.dataset.dust = d.dust;
      if (d.shape) row.dataset.shape = d.shape;
      host.append(row);
    });
    tableView(host, head, table);
  }

  const inUK = (when, o) => new Date(when).toLocaleDateString('en-GB', { timeZone: 'Europe/London', ...o });
  const thisYear = new Date().getUTCFullYear(); // the UK's, not the visitor's: the dates are UK dates
  const dateFor = (when) => inUK(when, { day: 'numeric', month: 'short', ...(new Date(when).getUTCFullYear() !== thisYear && { year: 'numeric' }) });
  const ukTime = (when) => new Date(when).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).slice(0, 16); // "2026-12-14 18:09"
  const ukDay = (when) => ukTime(when).slice(0, 10);
  // Pointing at a number or a bar lights exactly what it counts in the dust: data-dust, with the names from dust/year.js
  const lights = (id, dust) => { $(id).parentElement.dataset.dust = dust; };

  /* ---------- tiles ---------- */
  const days = contribs?.contributions || [];
  if (days.length) {
    $('st-contribs').textContent = fmt(contribs.total.lastYear);
    lights('st-contribs', 'contributions');
    // a day counts if either file has something on it, as on the home page
    const on = [...new Set([...days.filter((d) => d.count).map((d) => d.date), ...Object.keys(stats?.commits.byDay || {}), ...(stats?.history || []).map(([d]) => d)])].sort();
    let best = 0, run = 0, end = 0;
    on.forEach((d, i) => {
      run = Date.parse(d) - Date.parse(on[i - 1]) === 864e5 ? run + 1 : 1;
      if (run >= best) [best, end] = [run, i + 1]; // of two as long, the later one
    });
    const streak = on.slice(end - best, end);
    const span = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', ...(streak.at(-1) < `${thisYear}` && { year: 'numeric' }), timeZone: 'UTC' }).formatRange(new Date(streak[0]), new Date(streak.at(-1))).replace(/^(\d+)\s*–\s*(?=\d)/, '$1–');
    $('st-streak').textContent = many(best, 'day');
    lights('st-streak', streak.join(' '));
    $('st-streak-lbl').append(',', el('br'), span);
  }
  if (stats) {
    const own = stats.repos.filter((r) => !r.fork);
    $('st-commits').textContent = fmt(stats.commits.total);
    $('st-commits-lbl').textContent = `commits since ${inUK(stats.commits.first, { month: 'short', year: 'numeric' })}`;
    $('st-repos').textContent = fmt(own.length);
    lights('st-commits', 'commits');
    lights('st-repos', 'repos');
    // what changed since this browser was last here (Desk.since, see desk.js)
    if (window.Desk?.since && Desk.since.slice(0, 10) < ukDay(Date.now())) { // not for a second tab, or a second look today
      const cut = Desk.sinceData; // the data this browser last saw can be older than the visit (see desk.js)
      const commits = Object.entries(stats.commits.byDay).flatMap(([day, list]) => list.filter((c) => `${day} ${c[2]}` > cut));
      const when = inUK(Desk.since.slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short' });
      const delta = (id, n) => $(id).parentElement.append(n ? el('span', 'st-delta is-up', `+${fmt(n)} since you were here on ${when}`) : el('span', 'st-delta', `no change since ${when}`));
      delta('st-commits', commits.length);
      delta('st-repos', own.filter((r) => ukTime(r.created) > cut).length);
    }
    $('st-updated').textContent = ` · updated ${inUK(stats.generated, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
  }

  /* ---------- when I commit ---------- */
  if (stats) {
    const h = stats.commits.byHour;
    const oclock = (i) => `${String(i % 24).padStart(2, '0')}:00`;
    const hours = h.map((v, i) => ({
      value: v,
      dust: v && `hour-${i}`,
      long: `${oclock(i)}–${oclock(i + 1)}`,
      tick: i % 6 ? '' : oclock(i).slice(0, 2),
    }));
    columns($('hour-chart'), hours, { label: 'Commits by hour of the day, UK time', unit: 'commit' });
    const peakH = h.indexOf(Math.max(...h));
    $('hour-note').textContent = `most between ${oclock(peakH)} and ${oclock(peakH + 1)}`;
    $('hour-note').dataset.dust = hours[peakH].dust;

    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const w = stats.commits.byWeekday;
    const wTotal = w.reduce((a, b) => a + b, 0);
    const share = (v) => `${Math.round((v / wTotal) * 100)}%`;
    const weekday = (day) => (new Date(`${day}T12:00Z`).getUTCDay() + 6) % 7;
    const grid = names.map(() => Array(24).fill(0)); // commits for every hour of every weekday
    for (const [day, list] of Object.entries(stats.commits.byDay)) for (const c of list) grid[weekday(day)][Number(c[2].slice(0, 2))]++;
    // the highest of a list by name, unless three or more share it
    const most = (list, name) => { const max = Math.max(...list), at = list.flatMap((v, i) => (v === max ? [name(i)] : [])); return at.length < 3 ? at.join(', ') : ''; };
    const mostAt = (d) => most(grid[d], oclock), mostOn = (i) => most(grid.map((r) => r[i]), (d) => names[d].slice(0, 3));
    const week = w.map((v, i) => ({
      name: names[i].slice(0, 3), value: v,
      dust: v && `commits-${(i + 1) % 7}`,
      tip: `${names[i]} · ${many(v, 'commit')} (${share(v)})`,
    }));
    rows($('dow-chart'), week, { label: 'Commits by day of the week', valueText: (d) => fmt(d.value), head: ['day', 'commits', 'share', 'most at'], table: w.map((v, i) => [names[i], fmt(v), share(v), (v && mostAt(i)) || '—']) });
    const top = w.indexOf(Math.max(...w));
    $('dow-note').textContent = `${names[top]}s are the busiest`;
    $('dow-note').dataset.dust = week[top].dust;

    // point at a day and the hours fill with that day's part of them, and the other way round
    const cols = [...$('hour-chart').querySelectorAll('.vc-col')], lines = [...$('dow-chart').children];
    const fill = (id, bars, note, on, part, words) => {
      const usual = $(note).textContent;
      return (t) => {
        const i = on.indexOf(t), any = i >= 0 && !t.classList.contains('zero');
        if (any) bars.forEach((b, k) => b.style.setProperty('--part', `${part(i, k) * 100}%`));
        $(id).classList.toggle('parts', any);
        const cap = $(note).parentElement;
        cap.style.minHeight = any ? `${cap.offsetHeight}px` : ''; // a shorter note must not move the rows under a finger
        $(note).textContent = any ? words(i) : usual;
      };
    };
    const hoursOf = fill('hour-chart', cols, 'hour-note', lines, (d, i) => grid[d][i] / (h[i] || 1), (d) => `${names[d].slice(0, 3)}${mostAt(d) && `: most at ${mostAt(d)}`}`);
    const daysOf = fill('dow-chart', lines, 'dow-note', cols, (i, d) => grid[d][i] / (w[d] || 1), (i) => `${oclock(i)}${mostOn(i) && `: most on ${mostOn(i)}`}`);
    parts = (t) => { hoursOf(t); daysOf(t); };
  }

  /* ---------- contributions by month ---------- */
  if (days.length) {
    const months = [...new Set(days.map((d) => d.date.slice(0, 7)))];
    const data = months.map((month, i) => {
      const its = days.filter((d) => d.date.startsWith(month)), [a, b] = [its[0], its.at(-1)].map((d) => Number(d.date.slice(8)));
      const cut = its.length < new Date(Date.UTC(month.slice(0, 4), month.slice(5), 0)).getUTCDate(); // the days it has aren't the whole month
      return {
        cut,
        value: its.reduce((sum, d) => sum + d.count, 0),
        dust: its.some((d) => d.count) && month,
        long: (cut ? `${a === b ? a : `${a}–${b}`} ` : '') + inUK(month, { month: 'long', year: 'numeric' }),
        tick: inUK(month, { month: 'short' }).slice(0, 3),
        tick2: i === 0 || month.endsWith('-01') ? `’${month.slice(2, 4)}` : '', // a year under the month where it changes
      };
    });
    columns($('month-chart'), data, { label: 'Contributions by month', unit: 'contribution' });
    const cut = [data[0].cut && 'first', data.at(-1).cut && 'last'].filter(Boolean);
    $('month-cap').textContent = `last 12 months${cut.length ? `, the ${cut.join(' and ')} ${cut[1] ? 'are' : 'is'} partial` : ''}`;
    const most = Math.max(...days.map((d) => d.count)), busiest = days.filter((d) => d.count === most);
    if (most && busiest.length < 3) {
      $('month-note').textContent = `busiest day${busiest[1] ? 's' : ''}: ${busiest.map((d) => dateFor(d.date)).join(' and ')}, with ${fmt(most)}${busiest[1] ? ' each' : ''}`;
      $('month-note').dataset.dust = busiest.map((d) => d.date).join(' ');
    }
  }

  /* ---------- languages ---------- */
  if (stats) {
    const data = stats.languages.slice(0, 7), rest = stats.languages.slice(7), sum = (what) => rest.reduce((n, l) => n + l[what], 0);
    if (rest.length) data.push({ name: 'other', share: sum('share'), bytes: sum('bytes'), list: rest.map((l) => l.name).join(', ') });
    const pct = (v) => (v >= 0.095 ? `${Math.round(v * 100)}%` : v < 0.0005 ? '<0.1%' : `${(v * 100).toFixed(1)}%`);
    const kb = (b) => `${b < 1e4 ? (b / 1e3).toFixed(1) : fmt(Math.round(b / 1e3))} KB`; // of 1,000, as in the projects list
    const logo = (l) => ({ HTML: 'html5', Shell: 'gnubash', Dockerfile: 'docker', 'C++': 'cplusplus' })[l.name] || l.name.toLowerCase(); // as in /icons/
    rows($('lang-chart'), data.map((l) => ({ name: l.name, value: l.share, shape: (l.list ? rest : [l]).map(logo).join(' '), tip: `${l.list || l.name} · ${pct(l.share)} · ${kb(l.bytes)}` })), {
      label: 'Languages by share of code',
      valueText: (d) => pct(d.value),
      head: ['language', 'share', 'size'],
      table: stats.languages.map((l) => [l.name, pct(l.share), kb(l.bytes)]), // names what "other" is made of
    });
  }

  const extLink = (href, text) => Object.assign(el('a', null, text), { href, target: '_blank', rel: 'noopener' });
  const pageLink = (href, text, name) => { const a = el('a', 'repo-page', text); a.href = href; a.setAttribute('aria-label', name); return a; };

  /* ---------- repos ---------- */
  // a repo's page here has its name, but for these
  const PAGES = { 'markart.dev': '/markart-dev/', facial_sentiment_analisys: '/facial-sentiment/', 'markart25.github.io': '/markfolio/' };
  const pageOf = (name) => PAGES[name] || [...Desk.SITE.PROJECTS, ...Desk.SITE.PAGES].find(([href]) => href.endsWith(`/${name}/`))?.[0];
  if (stats) {
    [...stats.repos].sort((a, b) => (a.pushed < b.pushed ? 1 : -1)).forEach((r) => {
      const link = extLink(r.url, ''), name = el('td', null, link);
      r.name.match(/\.?[^_.]*_?/g).filter(Boolean).forEach((part, i) => link.append(...(i ? [el('wbr')] : []), part)); // on a phone a long name breaks after a _ or before a dot
      if (r.fork) name.append(' ', el('span', 'repo-tag', 'fork'));
      if (pageOf(r.name)) name.append(' ', pageLink(pageOf(r.name), 'page →', `${r.name} page`)); // or a list of links has thirteen called “page”
      const row = el('tr', null, name, el('td', null, r.language || '—'), el('td', 'num', r.commits ? fmt(r.commits) : '—'), el('td', 'num', dateFor(r.pushed)));
      row.dataset.dust = `repo-${r.name} ${ukDay(r.created)}/${r.name}`; // its commits, and the day it was made
      $('repo-rows').append(row);
    });
  }

  /* ---------- merged upstream ---------- */
  if (stats) {
    const WRITEUPS = { 'gurgeous/tennis': '/tennis/', 'unixporn-dots/unixporn-dots.github.io': '/unixporn-dots/' };
    [...stats.upstream].sort((a, b) => (a.merged < b.merged ? 1 : -1)).forEach((p) => {
      const head = el('span', 'up-head', extLink(p.url, `${p.repo} #${p.number}`));
      if (WRITEUPS[p.repo]) head.append(' ', pageLink(WRITEUPS[p.repo], 'write-up →', `${p.repo} write-up`));
      // some PR titles are just my username (gallery submissions); skip those
      const li = el('li', null, head, el('span', 'up-meta', `${p.title === stats.user ? '' : `${p.title} · `}merged ${dateFor(p.merged)}`));
      li.dataset.dust = ukDay(p.merged);
      $('upstream-list').append(li);
    });
  }

  /* ---------- the year in the dust ---------- */
  // Point at a block of a tower and it says which commit it is, and the bars and rows that count it are marked. A click goes
  // to its repo in the list, or to the month if there is more to a contribution than GitHub tells
  const canvas = document.getElementById('dust'), counting = [...document.querySelectorAll('.vc-col[data-dust], .hc-row[data-dust], #repo-rows tr, #upstream-list li')];
  let there = null, press = [], rest = 0;
  const point = (e, on, again) => {
    clearTimeout(rest);
    const at = (on && e.target.matches?.('#dust, html, body, main') && Desk.blockAt?.(e.clientX, e.clientY)) || null;
    if (!at) Desk.block = null;
    else if (!again) rest = setTimeout(point, 400, e, on, true); // the towers were still turning with the pointer
    if (at === there) return;
    if (at?.day !== there?.day) Dust.hold(at && [at.day]);
    there = at;
    counting.forEach((bar) => bar.classList.toggle('is-told', !!at && bar.dataset.dust.split(' ').some((name) => at.names.includes(name))));
    canvas.classList.toggle('answers', !!at);
    Desk.tip?.(at?.says, e);
  };
  if (window.Dust?.ok && window.Desk) {
    document.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') point(e, Desk.roomy() && !e.buttons); }, { signal });
    document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') point(e); }, { signal });
    document.addEventListener('pointerdown', (e) => { clearTimeout(rest); press = [e.clientX, e.clientY, e.pointerType]; }, { signal }); // from here on it is what the label says
    document.addEventListener('click', (e) => {
      if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5) return; // the end of a drag
      if (press[2] === 'touch') { point(e, true, true); return; } // a finger can't point: its tap does
      const row = there && (counting.find((bar) => bar.matches('tr.is-told')) || counting.find((bar) => bar.matches('#month-chart .is-told')));
      row?.scrollIntoView({ block: 'center', behavior: Desk.reduceMotion.matches ? 'instant' : 'smooth' });
    }, { signal });
    signal?.addEventListener('abort', () => { clearTimeout(rest); Desk.block = null; canvas.classList.remove('answers'); });
  }
})();
