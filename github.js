(async () => {
  const user = 'markart25';
  let events = [];
  try {
    const r = await fetch(`https://api.github.com/users/${user}/events/public`);
    if (r.ok) events = await r.json();
  } catch {}

  if (!Array.isArray(events) || !events.length) {
    document.getElementById('activity')?.remove();
    return;
  }

  buildGraph(events);
  buildStats(events);
  buildFeed(events);
})();

function buildStats(events) {
  const statsEl = document.getElementById('contrib-stats');
  if (!statsEl) return;

  const dayCounts = {};
  const repoCounts = {};
  events.forEach(e => {
    const day = e.created_at.slice(0, 10);
    dayCounts[day] = (dayCounts[day] || 0) + 1;
    repoCounts[e.repo.name] = (repoCounts[e.repo.name] || 0) + 1;
  });

  const topRepoEntry = Object.entries(repoCounts).sort((a, b) => b[1] - a[1])[0];
  const topRepoName = topRepoEntry ? topRepoEntry[0].split('/').pop() : '—';

  const stats = [
    { num: String(events.length),             label: 'events'      },
    { num: String(Object.keys(dayCounts).length), label: 'active days' },
    { num: topRepoName,                       label: 'top repo'    },
  ];

  stats.forEach(({ num, label }) => {
    const wrap = document.createElement('div');
    wrap.className = 'stat';
    const n = document.createElement('span');
    n.className = 'stat-num';
    n.textContent = num;
    const l = document.createElement('span');
    l.className = 'stat-label';
    l.textContent = label;
    wrap.append(n, l);
    statsEl.appendChild(wrap);
  });
}

function buildGraph(events) {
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

  // Start on the Sunday that begins the week WEEKS-1 ago, so rows always align to weekdays
  const start = new Date(today);
  start.setDate(start.getDate() - todayDow - (WEEKS - 1) * 7);

  const days = [];
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    days.push({
      date: d.toISOString().slice(0, 10),
      month: d.getMonth(),
      label: d.toLocaleString('en', { month: 'short' }),
      future: d > today,
    });
  }

  // Month label row, offset by the day-label column width
  const monthsWrap = document.createElement('div');
  monthsWrap.className = 'contrib-months-wrap';
  const monthSpacer = document.createElement('div');
  monthSpacer.className = 'contrib-side-spacer';
  monthsWrap.appendChild(monthSpacer);

  const monthsRow = document.createElement('div');
  monthsRow.className = 'contrib-months';
  let lastMonth = -1;
  for (let w = 0; w < WEEKS; w++) {
    const day = days[w * 7];
    const span = document.createElement('span');
    if (day.month !== lastMonth) {
      span.textContent = day.label;
      lastMonth = day.month;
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
    const span = document.createElement('span');
    span.textContent = label;
    daysCol.appendChild(span);
  });

  const grid = document.createElement('div');
  grid.className = 'contrib-grid';
  days.forEach(({ date, future }) => {
    const cell = document.createElement('div');
    cell.className = 'contrib-cell';
    if (future) {
      cell.dataset.future = '1';
    } else {
      const count = counts[date] || 0;
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : 3;
      cell.dataset.level = level;
      cell.title = `${date} · ${count} event${count !== 1 ? 's' : ''}`;
    }
    grid.appendChild(cell);
  });

  content.append(daysCol, grid);

  wrapper.append(monthsWrap, content);
}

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

  events.slice(0, 15).forEach(e => {
    const when = new Date(e.created_at).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });

    const item = document.createElement('div');
    item.className = 'activity-item';

    const header = document.createElement('div');
    header.className = 'activity-header';

    const whenEl = document.createElement('span');
    whenEl.textContent = when;

    const repoEl = document.createElement('a');
    repoEl.href = `https://github.com/${e.repo.name}`;
    repoEl.target = '_blank';
    repoEl.rel = 'noopener';
    repoEl.textContent = e.repo.name;

    header.append(whenEl, repoEl);

    const body = document.createElement('div');
    body.className = 'activity-body';

    const desc = document.createElement('span');
    desc.textContent = label(e);
    body.appendChild(desc);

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

  const SHOW = 3;
  const items = feed.querySelectorAll('.activity-item');
  items.forEach((el, i) => { if (i >= SHOW) el.classList.add('hidden'); });

  if (items.length > SHOW) {
    const btn = document.createElement('button');
    btn.className = 'activity-toggle';
    btn.textContent = `show ${items.length - SHOW} more`;
    let expanded = false;
    btn.addEventListener('click', () => {
      expanded = !expanded;
      items.forEach((el, i) => { if (i >= SHOW) el.classList.toggle('hidden', !expanded); });
      btn.textContent = expanded ? 'show less' : `show ${items.length - SHOW} more`;
    });
    feed.appendChild(btn);
  }
}
