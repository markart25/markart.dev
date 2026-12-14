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
  const firstDow = new Date(days[0].date).getDay();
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

  // Re-render on resize so the row count adapts (debounced)
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(render, 120);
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
      const m = new Date(firstOfWeek.date).getMonth();
      if (m !== lastMonth) {
        span.textContent = new Date(firstOfWeek.date).toLocaleString('en', { month: 'short' });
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
      el.title = `${cell.date} · ${cell.count} contribution${cell.count !== 1 ? 's' : ''}`;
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

  // Start count-up when stats scroll into view
  observeCountUp(statsEl);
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
  today.setHours(0, 0, 0, 0);
  const todayDow = today.getDay();
  const start = new Date(today);
  start.setDate(start.getDate() - todayDow - (WEEKS - 1) * 7);

  const days = [];
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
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
}

/* ---------- Activity feed (unchanged) ---------- */

function buildFeed(events) {
  const feed = document.getElementById('activity-feed');
  if (!feed) return;

  const label = e => {
    switch (e.type) {
      case 'PushEvent': {
        const n = e.payload.commits?.length ?? 1;
        return `pushed ${n} commit${n !== 1 ? 's' : ''} to`;
      }
      case 'PullRequestEvent':  return `${e.payload.action} PR #${e.payload.pull_request?.number} in`;
      case 'IssuesEvent':       return `${e.payload.action} issue #${e.payload.issue?.number} in`;
      case 'IssueCommentEvent': return `commented on issue #${e.payload.issue?.number} in`;
      case 'CreateEvent':       return `created ${e.payload.ref_type} in`;
      case 'WatchEvent':        return 'starred';
      case 'ForkEvent':         return 'forked';
      case 'DeleteEvent':       return `deleted ${e.payload.ref_type} from`;
      default: return e.type.replace('Event', '').toLowerCase() + ' in';
    }
  };

  const titleOf = e =>
    e.payload.commits?.[0]?.message?.split('\n')[0] ||
    e.payload.pull_request?.title ||
    e.payload.issue?.title || '';

  events.slice(0, 15).forEach((e, i) => {
    const when = new Date(e.created_at).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });

    const item = document.createElement('div');
    item.className = 'activity-item';
    item.style.setProperty('--ai', i);

    const header = document.createElement('div');
    header.className = 'activity-header';
    const whenEl = document.createElement('span'); whenEl.textContent = when;
    const repoEl = document.createElement('a');
    repoEl.href = `https://github.com/${e.repo.name}`;
    repoEl.target = '_blank'; repoEl.rel = 'noopener';
    repoEl.textContent = e.repo.name;
    header.append(whenEl);

    const body = document.createElement('div');
    body.className = 'activity-body';
    const desc = document.createElement('span');
    desc.textContent = label(e) + ' ';
    body.append(desc, repoEl);

    const title = titleOf(e);
    if (title) {
      const t = document.createElement('span');
      t.className = 'activity-title';
      t.textContent = ': ' + title;
      body.appendChild(t);
    }

    item.append(header, body);
    feed.appendChild(item);
  });

  // the whole log, already expanded: the window scrolls if it runs long
  const n = feed.querySelectorAll('.activity-item').length;
  const count = document.getElementById('feed-count');
  if (count) count.textContent = `${n} event${n === 1 ? '' : 's'}`;
}
