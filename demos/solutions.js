// demos/solutions.js — /solutions/.
// /solutions/index.json lists every file under solutions/files/ (written by
// tools/site/build.mjs from the file names). A row loads its source the
// first time it is opened.

(async () => {
  const host = document.getElementById('sol-list');
  if (!host) return;
  let rows;
  try { rows = await (await fetch('/solutions/index.json')).json(); }
  catch { host.textContent = 'could not load the list'; return; }
  host.textContent = '';
  const groups = new Map();
  for (const r of rows) (groups.get(r.group) || groups.set(r.group, []).get(r.group)).push(r);

  const stats = document.getElementById('sol-stats');
  stats.querySelector('[data-n]').textContent = rows.length;
  stats.querySelector('[data-lines]').textContent = rows.reduce((a, r) => a + r.lines, 0);
  stats.querySelector('[data-sets]').textContent = groups.size;
  stats.hidden = false;

  let turn = 0;
  for (const [name, list] of groups) {
    const h = document.createElement('h2'); h.textContent = name; host.appendChild(h);
    h.id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    h.style.setProperty('--c', `var(--c${++turn % 5})`);
    if (location.hash === `#${h.id}`) requestAnimationFrame(() => h.scrollIntoView());
    const box = document.createElement('div'); box.className = 'sol-group'; host.appendChild(box);
    for (const r of list) {
      const d = document.createElement('details'); d.className = 'sol';
      const s = document.createElement('summary');
      const title = document.createElement('span'); title.className = 'sol-title'; title.textContent = r.title;
      const meta = document.createElement('span'); meta.className = 'sol-meta'; meta.textContent = `${r.lang} · ${r.lines} line${r.lines === 1 ? '' : 's'}`;
      s.append(title, meta); d.appendChild(s);
      const body = document.createElement('div'); body.className = 'sol-body';
      if (r.link) { const a = document.createElement('a'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'the problem'; a.className = 'sol-link'; body.appendChild(a); }
      const pre = document.createElement('pre'); pre.className = 'sol-code'; pre.textContent = 'loading…'; body.appendChild(pre);
      d.appendChild(body);
      d.addEventListener('toggle', async () => {
        if (!d.open || d.dataset.loaded) return;
        d.dataset.loaded = '1';
        try {
          const got = await fetch(`/solutions/files/${r.file}`);
          if (!got.ok) throw new Error(got.status);
          pre.textContent = (await got.text()).replace(/\s+$/, '');
        } catch { pre.textContent = 'could not load this file'; delete d.dataset.loaded; } // opening it again tries again
      });
      box.appendChild(d);
    }
  }
})();
