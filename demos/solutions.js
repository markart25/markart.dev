// demos/solutions.js — /solutions/.
// /solutions/index.json lists every file under solutions/files/ (written by
// tools/site/build.mjs from the file names). A row loads its source the
// first time it is opened. /solutions/#aoc-2026-day3p2 opens that one.

(async () => {
  const host = document.getElementById('sol-list'), page = window.Desk?.page;
  if (!host) return;
  const signal = page?.signal; // stops when this page is closed
  host.innerHTML = '<p class="demo-note">loading the list…</p>';
  let rows;
  try { rows = await (await fetch('/solutions/index.json')).json(); }
  catch { host.textContent = 'could not load the list'; host.style.minHeight = 0; document.getElementById('sol-stats')?.remove(); return; }
  if (signal?.aborted) return;
  host.textContent = '';
  const groups = new Map();
  for (const r of rows) (groups.get(r.group) || groups.set(r.group, []).get(r.group)).push(r);

  const stats = document.getElementById('sol-stats');
  stats.querySelector('[data-n]').textContent = rows.length;
  stats.querySelector('[data-lines]').textContent = rows.reduce((a, r) => a + r.lines, 0);
  stats.querySelector('[data-sets]').textContent = groups.size;
  stats.hidden = false;

  // the one the address names is opened, and scrolled to once its code is there
  let wanted = null;
  const openLinked = () => {
    const d = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (d && d.matches('.sol') && !d.open) { wanted = d; d.open = true; }
  };
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { wanted = null; }, { passive: true, signal }); // you have moved on

  let turn = 0;
  for (const [name, list] of groups) {
    const h = document.createElement('h2'); h.textContent = name; host.appendChild(h);
    h.id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    h.style.setProperty('--c', `var(--c${++turn % 5})`);
    if (location.hash === `#${h.id}`) requestAnimationFrame(() => h.scrollIntoView());
    const box = document.createElement('div'); box.className = 'sol-group'; host.appendChild(box);
    for (const r of list) {
      const d = document.createElement('details'); d.className = 'sol';
      d.id = r.file.replace(/\.\w+$/, '').replace('/', '-');
      const s = document.createElement('summary');
      const title = document.createElement('span'); title.className = 'sol-title'; title.textContent = r.title;
      const meta = document.createElement('span'); meta.className = 'sol-meta'; meta.textContent = `${r.lang} · ${r.lines} line${r.lines === 1 ? '' : 's'}`;
      s.append(title, meta); d.appendChild(s);
      const body = document.createElement('div'); body.className = 'sol-body';
      if (r.link) { const a = document.createElement('a'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'the problem'; a.className = 'sol-link'; body.appendChild(a); }
      const share = document.createElement('a'); share.href = `#${d.id}`; share.textContent = 'copy link'; share.className = 'sol-link'; body.appendChild(share);
      share.addEventListener('click', async (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        e.stopPropagation(); // desk.js would scroll to it
        history.replaceState(history.state, '', share.hash);
        let ok = false;
        try { await navigator.clipboard.writeText(location.href); ok = true; } catch {}
        window.Desk?.notify?.({ app: 'link', title: ok ? 'link copied' : 'couldn’t copy', body: ok ? location.href.replace(/^https?:\/\//, '') : 'the link is in the address bar', timeout: 2600 });
      });
      const wrap = document.createElement('div'); wrap.className = 'pre-wrap'; body.appendChild(wrap);
      const pre = document.createElement('pre'); pre.className = 'sol-code src'; pre.textContent = 'loading…'; wrap.appendChild(pre);
      d.appendChild(body);
      d.addEventListener('toggle', async () => {
        if (!d.open || d.dataset.loaded) return;
        d.dataset.loaded = '1';
        try {
          const got = await fetch(`/solutions/files/${r.file}`);
          if (!got.ok) throw new Error(got.status);
          pre.textContent = (await got.text()).replace(/\s+$/, '');
          const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'copy-btn'; btn.textContent = 'copy'; // as copy.js does
          let back = 0;
          btn.addEventListener('click', async () => {
            let ok = false;
            try { await navigator.clipboard.writeText(pre.textContent); ok = true; } catch {}
            btn.textContent = ok ? 'copied!' : 'couldn’t copy'; btn.classList.toggle('copied', ok);
            clearTimeout(back); // pressed twice
            back = setTimeout(() => { btn.textContent = 'copy'; btn.classList.remove('copied'); }, 2000);
          });
          wrap.appendChild(btn);
        } catch { pre.textContent = 'could not load this file'; delete d.dataset.loaded; } // opening it again tries again
        if (wanted === d) { wanted = null; d.scrollIntoView(); }
      });
      box.appendChild(d);
    }
  }
  page?.outline?.(); // the groups are the headings of this page
  window.Dust?.settle?.(); // which stands above that list
  openLinked();
  addEventListener('hashchange', openLinked, { signal });
})();
