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
  const [stats, contribs] = await Promise.all([window.Desk?.stats?.() ?? load('/stats.json'), load('/contributions.json')]);
  if (signal?.aborted) return;
  if (!stats) $('stats-offline').hidden = false;
  if (!stats && !contribs) return;

  /* ---------- tooltip: one element shared by every mark ---------- */
  const tip = el('div', 'stats-tip');
  tip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tip);
  const showTip = (target) => {
    // columns point at their bar, rows at their bar's end
    const mark = target.querySelector('.vc-bar, .hc-bar') || target;
    const r = mark.getBoundingClientRect();
    tip.textContent = target.dataset.tip;
    const x = mark.classList.contains('hc-bar') ? r.right : r.left + r.width / 2;
    const half = tip.offsetWidth / 2 + 8; // keep the whole tip on screen
    tip.style.left = `${Math.min(innerWidth - half, Math.max(half, x))}px`;
    tip.style.top = `${r.top}px`;
    tip.classList.add('on');
  };
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest?.('[data-tip]');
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
    host.setAttribute('aria-label', `${label}. Highest: ${data[peak]?.long} with ${fmt(max)} ${unit}.`);

    const plot = el('div', 'vc-plot');
    for (const frac of [0.5, 1]) {
      const g = el('div', 'vc-grid');
      g.style.bottom = `${frac * 100}%`;
      g.appendChild(el('span', null, fmt(Math.round(top * frac))));
      plot.appendChild(g);
    }
    data.forEach((d, i) => {
      const col = el('div', 'vc-col' + (d.value ? '' : ' zero'));
      col.style.setProperty('--h', `${(d.value / top) * 100}%`);
      col.dataset.tip = `${d.long} · ${fmt(d.value)} ${d.value === 1 ? unit.replace(/s$/, '') : unit}`;
      if (d.dust?.length) col.dataset.dust = d.dust.join(' ');
      col.appendChild(el('div', 'vc-bar'));
      plot.appendChild(col);
    });
    const x = el('div', 'vc-x'), year = Math.max(0, data.findLastIndex((d) => d.tick2));
    data.forEach((d, i) => {
      const t = el('span', (i - year) % 2 ? 'alt' : null, d.tick || ''); // every other one, on a narrow phone
      if (d.tick2) t.appendChild(el('small', null, d.tick2)); // a year under the month where it changes
      x.appendChild(t);
    });
    host.append(plot, x);
    tableView(host, [label.split(' by ')[1] || '', unit], data.map((d) => [d.long, fmt(d.value)]));
  }

  /* ---------- bar rows ---------- */
  function rows(host, data, { label, valueText, head }) {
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
    tableView(host, head, data.map((d) => [d.name, valueText(d)]));
  }

  const ukDate = (iso, withYear) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'Europe/London' });
  const thisYear = new Date().getFullYear();
  // the days with a commit that passes `test`: pointing at a bar lights them up in the dust (data-dust, see dust.js)
  const daysWith = (test) => Object.entries(stats.commits.byDay).filter(([day, list]) => list.some((c) => test(c, day))).map(([day]) => day);
  const dateFor = (iso) => ukDate(iso, new Date(iso).getFullYear() !== thisYear);

  /* ---------- tiles ---------- */
  const days = contribs?.contributions || [];
  if (contribs?.total) {
    const total = contribs.total.lastYear ?? days.reduce((s, d) => s + d.count, 0);
    $('st-contribs').textContent = fmt(total);
  }
  if (days.length) {
    // a day counts if either file has something on it, as on the home page
    const on = [...new Set([...days.filter((d) => d.count).map((d) => d.date), ...Object.keys(stats?.commits?.byDay || {})])].sort();
    let best = 0, run = 0;
    on.forEach((d, i) => { run = i && Date.parse(d) - Date.parse(on[i - 1]) === 864e5 ? run + 1 : 1; best = Math.max(best, run); });
    $('st-streak').textContent = fmt(best);
  }
  if (stats) {
    $('st-commits').textContent = fmt(stats.commits.total);
    $('st-repos').textContent = fmt(stats.repos.filter((r) => !r.fork).length);
    // what changed since this browser was last here (Desk.since, see desk.js)
    const since = window.Desk?.since;
    if (since) {
      const [day] = since.split(' ');
      // count from the data this browser last saw, which can be older than the visit (see desk.js)
      const cut = window.Desk.sinceData || since, [cutDay] = cut.split(' ');
      let commits = 0;
      for (const [d, list] of Object.entries(stats.commits.byDay)) if (d >= cutDay) for (const c of list) if (`${d} ${c[2]}` > cut) commits++;
      const repos = stats.repos.filter((r) => !r.fork && new Date(r.created).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).slice(0, 16) > cut).length;
      const when = new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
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
    columns($('hour-chart'), h.map((v, i) => ({
      value: v,
      dust: daysWith((c) => Number(c[2].slice(0, 2)) === i),
      long: `${pad(i)}:00–${pad((i + 1) % 24)}:00`,
      tick: i % 6 === 0 ? pad(i) : '',
    })), { label: 'Commits by hour of the day, UK time', unit: 'commits' });
    const peakH = h.indexOf(Math.max(...h));
    $('hour-note').textContent = `most between ${pad(peakH)}:00 and ${pad((peakH + 1) % 24)}:00`;

    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const w = stats.commits.byWeekday;
    const wTotal = w.reduce((a, b) => a + b, 0) || 1;
    rows($('dow-chart'), w.map((v, i) => ({
      name: names[i].slice(0, 3), value: v,
      dust: daysWith((c, day) => (new Date(`${day}T12:00Z`).getUTCDay() + 6) % 7 === i),
      tip: `${names[i]} · ${fmt(v)} commit${v === 1 ? '' : 's'} (${Math.round((v / wTotal) * 100)}%)`,
    })), { label: 'Commits by day of the week', valueText: (d) => fmt(d.value), head: ['day', 'commits'] });
    $('dow-note').textContent = `${names[w.indexOf(Math.max(...w))]}s are the busiest`;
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
      return {
        value: v,
        dust: days.filter((d) => d.count && d.date.startsWith(k)).map((d) => d.date),
        long: dt.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
        tick: dt.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3),
        tick2: i === 0 || k.endsWith('-01') ? `’${k.slice(2, 4)}` : '',
      };
    });
    columns($('month-chart'), data, { label: 'Contributions by month', unit: 'contributions' });
    let busiest = days[0];
    for (const d of days) if (d.count > busiest.count) busiest = d;
    if (busiest?.count) $('month-note').textContent = `busiest day: ${dateFor(busiest.date)}, ${fmt(busiest.count)}`;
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
    const pct = (d) => (d.value >= 0.095 ? `${Math.round(d.value * 100)}%` : `${(d.value * 100).toFixed(1)}%`);
    data.forEach((d) => { d.tip = `${d.list || d.name} · ${pct(d)} · ${fmt(Math.round(d.bytes / 1024))} KB`; });
    rows($('lang-chart'), data, { label: 'Languages by share of code', valueText: pct, head: ['language', 'share'] });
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
    stats.upstream.forEach((p) => {
      const li = el('li');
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
        head.appendChild(w);
      }
      ul.appendChild(li);
    });
  }
})();
