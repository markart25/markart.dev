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
  buildFeed(events);
})();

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

  const days = [];
  for (let i = WEEKS * 7 - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push({
      date: d.toISOString().slice(0, 10),
      month: d.getMonth(),
      label: d.toLocaleString('en', { month: 'short' }),
    });
  }

  // Month labels — one span per week column (15px each)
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

  const grid = document.createElement('div');
  grid.className = 'contrib-grid';
  days.forEach(({ date }) => {
    const count = counts[date] || 0;
    const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : 3;
    const cell = document.createElement('div');
    cell.className = 'contrib-cell';
    cell.dataset.level = level;
    cell.title = `${date} · ${count} event${count !== 1 ? 's' : ''}`;
    grid.appendChild(cell);
  });

  wrapper.appendChild(monthsRow);
  wrapper.appendChild(grid);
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
