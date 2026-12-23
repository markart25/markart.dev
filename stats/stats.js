// /stats/: draws the page from /stats.json (built by tools/stats/build.mjs in
// the GitHub Action) and /contributions.json (the home page's graph data).
// Both are same-origin, so a visitor never touches GitHub's rate limit.
(async () => {
  const signal = window.Desk?.page?.signal; // stops when this page is closed
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => n.toLocaleString('en-GB');
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  const load = (url) => fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [stats, contribs] = await Promise.all([window.Desk?.stats?.() ?? load('/stats.json'), window.Desk?.file?.('/contributions.json').catch(() => null) ?? load('/contributions.json')]);
  if (signal?.aborted) return;
  if (!stats) $('stats-offline').hidden = false;
  if (!stats && !contribs) return;

  /* ---------- tooltip: one element shared by every mark ---------- */
  const tip = el('div', 'stats-tip');
  tip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tip);
  let parts = () => {}; // what the other chart shows of the bar pointed at, see "when I commit"
  const showTip = (target) => {
    // columns point at their bar, rows at their bar's end
    const mark = target.querySelector('.vc-bar, .hc-bar') || target;
    const r = mark.getBoundingClientRect();
    tip.textContent = target.dataset.tip;
    const x = mark.classList.contains('hc-bar') ? r.right : r.left + r.width / 2;
    const size = tip.getBoundingClientRect(), half = size.width / 2 + 8; // keep the whole tip on screen
    const z = window.Desk?.zoom?.() || 1; // big screens show it larger, see style.css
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
    const d = el('details', 'chart-table');
    d.appendChild(el('summary', null, 'show the numbers'));
    const t = el('table');
    const tr = el('tr');
    head.forEach((h) => { const th = el('th', null, h); th.scope = 'col'; tr.appendChild(th); });
    const thead = el('thead'); thead.appendChild(tr); t.appendChild(thead);
    const tb = el('tbody');
    rows.forEach((r) => { const row = el('tr'); r.forEach((c) => row.appendChild(el('td', null, c))); tb.appendChild(row); });
    t.appendChild(tb);
    d.appendChild(t);
    host.after(d);
  }

  // a round number at or above max, for the top gridline
  const niceMax = (max) => {
    if (max <= 5) return Math.max(1, max);
    const mag = 10 ** Math.floor(Math.log10(max));
    for (const s of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (s * mag >= max) return s * mag;
    return max;
  };

  /* ---------- column chart ---------- */
  function columns(host, data, { label, unit }) {
    if (!host) return;
    const max = Math.max(0, ...data.map((d) => d.value));
    const top = niceMax(max);
    const peak = data.findIndex((d) => d.value === max && max > 0);
    host.style.setProperty('--n', data.length);
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', `${label}. ${data[peak] ? `Highest: ${data[peak].long} with ${fmt(max)}` : 'No'} ${unit}.`);

    const plot = el('div', 'vc-plot');
    for (const frac of [0.5, 1]) {
      const g = el('div', 'vc-grid');
      g.style.bottom = `${frac * 100}%`;
      g.appendChild(el('span', null, fmt(Math.round(top * frac))));
      plot.appendChild(g);
    }
    data.forEach((d) => {
      const col = el('div', 'vc-col' + (d.value ? (d.cut ? ' cut' : '') : ' zero'));
      col.style.setProperty('--h', `${(d.value / top) * 100}%`);
      col.dataset.tip = `${d.long} · ${fmt(d.value)} ${d.value === 1 ? unit.replace(/s$/, '') : unit}`;
      if (d.dust?.length) col.dataset.dust = d.dust.join(' ');
      col.appendChild(el('div', 'vc-bar'));
      plot.appendChild(col);
    });
    const x = el('div', 'vc-x'), last = data.findLastIndex((d) => d.tick);
    data.forEach((d, i) => {
      const t = el('span', (last - i) % 2 ? 'alt' : null, d.tick || ''); // every other one, on a narrow phone, and always the newest
      if (d.tick2) t.appendChild(el('small', null, d.tick2)); // a year under the month where it changes
      x.appendChild(t);
    });
    host.append(plot, x);
    tableView(host, [label.split(' by ')[1] || '', unit], data.map((d) => [d.long, fmt(d.value)]));
  }

  /* ---------- bar rows ---------- */
  function rows(host, data, { label, valueText, head, table }) {
    if (!host) return;
    const max = Math.max(0, ...data.map((d) => d.value));
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', `${label}: ${data.map((d) => `${d.name} ${valueText(d)}`).join(', ')}`);
    data.forEach((d) => {
      const r = el('div', 'hc-row' + (d.value ? '' : ' zero'));
      r.dataset.tip = d.tip;
      if (d.dust?.length) r.dataset.dust = d.dust.join(' ');
      r.appendChild(el('span', 'hc-lbl', d.name));
      const track = el('span', 'hc-track');
      const bar = el('span', 'hc-bar');
      bar.style.setProperty('--w', `${max ? (d.value / max) * 100 : 0}%`);
      track.appendChild(bar);
      r.append(track, el('span', 'hc-val', valueText(d)));
      host.appendChild(r);
    });
    tableView(host, head, table);
  }

  const ukDate = (iso, withYear) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'Europe/London' });
  const thisYear = new Date().getUTCFullYear(); // the UK's, not the visitor's: the dates are UK dates
  // the days with a commit that passes `test`: pointing at a bar lights them up in the dust (data-dust, see dust.js)
  const daysWith = (test) => Object.entries(stats.commits.byDay).filter(([day, list]) => list.some((c) => test(c, day))).map(([day]) => day);
  const ukDay = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/London' });
  const dateFor = (iso) => ukDate(iso, new Date(iso).getUTCFullYear() !== thisYear);

  /* ---------- tiles ---------- */
  const days = contribs?.contributions || [];
  if (days.length) {
    const total = contribs.total?.lastYear ?? days.reduce((s, d) => s + d.count, 0);
    $('st-contribs').textContent = fmt(total);
  }
  if (days.length) {
    // a day counts if either file has something on it, as on the home page
    const on = [...new Set([...days.filter((d) => d.count).map((d) => d.date), ...Object.keys(stats?.commits?.byDay || {}), ...(stats?.history || []).map(([d]) => d)])].sort();
    let best = 0, run = 0, end = 0;
    on.forEach((d, i) => { run = i && Date.parse(d) - Date.parse(on[i - 1]) === 864e5 ? run + 1 : 1; if (run >= best) { best = run; end = i; } }); // of two as long, the later one, as on the home page
    $('st-streak').textContent = `${fmt(best)} day${best === 1 ? '' : 's'}`;
    const streak = on.slice(end - best + 1, end + 1);
    if (best > 1) {
      const span = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', ...(streak.at(-1) < `${thisYear}` ? { year: 'numeric' } : {}), timeZone: 'UTC' }).formatRange(new Date(streak[0]), new Date(streak.at(-1))).replace(/^(\d+)\s*–\s*(?=\d)/, '$1–');
      $('st-streak-lbl').append(',', el('br'), span);
      $('st-streak').parentElement.dataset.dust = streak.join(' ');
    }
  }
  if (stats) {
    $('st-commits').textContent = fmt(stats.commits.total);
    if (stats.commits.first) $('st-commits-lbl').textContent = `commits since ${new Date(stats.commits.first).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'Europe/London' })}`;
    $('st-repos').textContent = fmt(stats.repos.filter((r) => !r.fork).length);
    $('st-repos').parentElement.dataset.dust = stats.repos.filter((r) => !r.fork).map((r) => ukDay(r.created)).join(' '); // the days they were made
    // what changed since this browser was last here (Desk.since, see desk.js)
    const since = window.Desk?.since;
    if (since) {
      const [day] = since.split(' ');
      // count from the data this browser last saw, which can be older than the visit (see desk.js)
      const cut = window.Desk.sinceData || since, [cutDay] = cut.split(' ');
      let commits = 0;
      for (const [d, list] of Object.entries(stats.commits.byDay)) if (d >= cutDay) for (const c of list) if (`${d} ${c[2]}` > cut) commits++;
      const repos = stats.repos.filter((r) => !r.fork && new Date(r.created).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).slice(0, 16) > cut).length;
      const when = new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
      const delta = (id, n) => {
        const el = document.createElement('span');
        el.className = n ? 'st-delta is-up' : 'st-delta';
        el.textContent = n ? `+${fmt(n)} since you were here on ${when}` : `no change since ${when}`;
        $(id).parentElement.appendChild(el);
      };
      delta('st-commits', commits);
      delta('st-repos', repos);
    }
    $('st-updated').textContent = ` · updated ${ukDate(stats.generated)}`;
  }

  /* ---------- when I commit ---------- */
  if (stats) {
    const h = stats.commits.byHour;
    const pad = (n) => String(n).padStart(2, '0');
    const hours = h.map((v, i) => ({
      value: v,
      dust: daysWith((c) => Number(c[2].slice(0, 2)) === i),
      long: `${pad(i)}:00–${pad((i + 1) % 24)}:00`,
      tick: i % 6 === 0 ? pad(i) : '',
    }));
    columns($('hour-chart'), hours, { label: 'Commits by hour of the day, UK time', unit: 'commits' });
    const peakH = h.indexOf(Math.max(...h));
    $('hour-note').textContent = `most between ${pad(peakH)}:00 and ${pad((peakH + 1) % 24)}:00`;
    $('hour-note').dataset.dust = hours[peakH].dust.join(' ');

    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const w = stats.commits.byWeekday;
    const wTotal = w.reduce((a, b) => a + b, 0) || 1;
    const share = (v) => `${Math.round((v / wTotal) * 100)}%`;
    const weekday = (day) => (new Date(`${day}T12:00Z`).getUTCDay() + 6) % 7;
    const grid = names.map(() => Array(24).fill(0)); // commits for every hour of every weekday
    for (const [day, list] of Object.entries(stats.commits.byDay)) for (const c of list) grid[weekday(day)][Number(c[2].slice(0, 2))]++;
    // the highest of a list by name, unless three or more share it
    const most = (list, name) => { const max = Math.max(...list), at = list.flatMap((v, i) => (v === max ? [name(i)] : [])); return at.length < 3 ? at.join(', ') : ''; };
    const mostAt = (d) => most(grid[d], (i) => `${pad(i)}:00`), mostOn = (i) => most(grid.map((r) => r[i]), (d) => names[d].slice(0, 3));
    const week = w.map((v, i) => ({
      name: names[i].slice(0, 3), value: v,
      dust: daysWith((c, day) => weekday(day) === i),
      tip: `${names[i]} · ${fmt(v)} commit${v === 1 ? '' : 's'} (${share(v)})`,
    }));
    rows($('dow-chart'), week, { label: 'Commits by day of the week', valueText: (d) => fmt(d.value), head: ['day', 'commits', 'share', 'most at'], table: w.map((v, i) => [names[i], fmt(v), share(v), (v && mostAt(i)) || '—']) });
    const top = w.indexOf(Math.max(...w));
    $('dow-note').textContent = `${names[top]}s are the busiest`;
    $('dow-note').dataset.dust = week[top].dust.join(' ');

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
    const daysOf = fill('dow-chart', lines, 'dow-note', cols, (i, d) => grid[d][i] / (w[d] || 1), (i) => `${pad(i)}:00${mostOn(i) && `: most on ${mostOn(i)}`}`);
    parts = (t) => { hoursOf(t); daysOf(t); };
  }

  /* ---------- contributions by month ---------- */
  if (days.length) {
    const months = new Map();
    for (const d of days) {
      const k = d.date.slice(0, 7);
      months.set(k, (months.get(k) || 0) + d.count);
    }
    const data = [...months].map(([k, v], i) => {
      const dt = new Date(`${k}-15T12:00:00Z`);
      const has = days.filter((d) => d.date.startsWith(k)).map((d) => Number(d.date.slice(8))), a = has[0], b = has.at(-1);
      const cut = has.length < new Date(Date.UTC(k.slice(0, 4), k.slice(5), 0)).getUTCDate(); // the days it has aren't the whole month
      return {
        cut,
        value: v,
        dust: days.filter((d) => d.count && d.date.startsWith(k)).map((d) => d.date),
        long: (cut ? `${a === b ? a : `${a}–${b}`} ` : '') + dt.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
        tick: dt.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3),
        tick2: i === 0 || k.endsWith('-01') ? `’${k.slice(2, 4)}` : '',
      };
    });
    columns($('month-chart'), data, { label: 'Contributions by month', unit: 'contributions' });
    const cut = [data[0].cut && 'first', data.at(-1).cut && 'last'].filter(Boolean);
    $('month-cap').textContent = `last 12 months${cut.length ? `, the ${cut.join(' and ')} ${cut[1] ? 'are' : 'is'} partial` : ''}`;
    const most = Math.max(...days.map((d) => d.count)), busiest = days.filter((d) => d.count === most);
    if (most && busiest.length < 3) {
      $('month-note').textContent = `busiest day${busiest[1] ? 's' : ''}: ${busiest.map((d) => dateFor(d.date)).join(' and ')}, with ${fmt(most)}${busiest[1] ? ' each' : ''}`;
      $('month-note').dataset.dust = busiest.map((d) => d.date).join(' ');
    }
  }

  /* ---------- languages ---------- */
  if (stats?.languages?.length) {
    const top = stats.languages.slice(0, 7);
    const rest = stats.languages.slice(7);
    const data = top.map((l) => ({ name: l.name, value: l.share, bytes: l.bytes }));
    if (rest.length) {
      data.push({
        name: 'other', value: rest.reduce((s, l) => s + l.share, 0), bytes: rest.reduce((s, l) => s + l.bytes, 0),
        list: rest.map((l) => l.name).join(', '),
      });
    }
    const pct = (v) => (v >= 0.095 ? `${Math.round(v * 100)}%` : v < 0.0005 ? '<0.1%' : `${(v * 100).toFixed(1)}%`);
    const kb = (b) => `${b < 10240 ? (b / 1024).toFixed(1) : fmt(Math.round(b / 1024))} KB`;
    data.forEach((d) => { d.tip = `${d.list || d.name} · ${pct(d.value)} · ${kb(d.bytes)}`; });
    // the table names what "other" is made of
    rows($('lang-chart'), data, { label: 'Languages by share of code', valueText: (d) => pct(d.value), head: ['language', 'share', 'size'], table: stats.languages.map((l) => [l.name, pct(l.share), kb(l.bytes)]) });
  }

  /* ---------- repos ---------- */
  const PAGES = {
    'markart.dev': '/markart-dev/', mste: '/mste/', vibe: '/vibe/', labscreen: '/labscreen/', shellfish: '/shellfish/', glare: '/glare/', markdots: '/markdots/', 'dice-bot': '/dice-bot/',
    'blackjack-rust': '/blackjack-rust/', facial_sentiment_analisys: '/facial-sentiment/', tennis: '/tennis/',
    'markart25.github.io': '/markfolio/', 'prompt-expander': '/resources/prompt-expander/', 'agent-debate': '/resources/agent-debate/', 'learn-linux': '/resources/learn-linux/',
  };
  if (stats) {
    const tb = $('repo-rows');
    [...stats.repos].sort((a, b) => (a.pushed < b.pushed ? 1 : -1)).forEach((r) => {
      const tr = el('tr'), on = daysWith((c) => c[0].split('/')[1] === r.name);
      if (on.length) tr.dataset.dust = on.join(' ');
      const name = el('td');
      const a = el('a', null, r.name);
      a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
      name.appendChild(a);
      if (r.fork) name.appendChild(el('span', 'repo-tag', 'fork'));
      if (PAGES[r.name]) {
        const p = el('a', 'repo-page', 'page →');
        p.href = PAGES[r.name];
        p.setAttribute('aria-label', `${r.name} page`); // or a list of links has thirteen called “page”
        name.appendChild(p);
      }
      tr.append(
        name,
        el('td', null, r.language || '—'),
        el('td', 'num', r.commits ? fmt(r.commits) : '—'),
        el('td', 'num', dateFor(r.pushed)),
      );
      tb.appendChild(tr);
    });
  }

  /* ---------- merged upstream ---------- */
  if (stats) {
    const ul = $('upstream-list');
    [...stats.upstream].sort((a, b) => (a.merged < b.merged ? 1 : -1)).forEach((p) => {
      const li = el('li');
      li.dataset.dust = ukDay(p.merged);
      const head = el('span', 'up-head');
      const a = el('a', null, `${p.repo} #${p.number}`);
      a.href = p.url; a.target = '_blank'; a.rel = 'noopener';
      head.appendChild(a);
      const meta = [];
      // some PR titles are just my username (gallery submissions); skip those
      if (p.title && p.title !== stats.user) meta.push(p.title);
      meta.push(`merged ${dateFor(p.merged)}`);
      li.append(head, el('span', 'up-meta', meta.join(' · ')));
      const WRITEUPS = { 'gurgeous/tennis': '/tennis/', 'unixporn-dots/unixporn-dots.github.io': '/unixporn-dots/' };
      if (WRITEUPS[p.repo]) {
        const w = el('a', 'repo-page', 'write-up →');
        w.href = WRITEUPS[p.repo];
        w.setAttribute('aria-label', `${p.repo} write-up`);
        head.appendChild(w);
      }
      ul.appendChild(li);
    });
  }
})();
