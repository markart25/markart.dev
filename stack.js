// stack.js — the wofi "tools I reach for" window.
// Click a tool and the window turns into a wofi result list of the
// projects and write-ups that use it (data: #stack-map in index.html).
// Picking a result opens that page out of this window.

(() => {
  const win = document.getElementById('stack');
  const mapEl = document.getElementById('stack-map');
  if (!win || !mapEl) return;

  let MAP = {};
  try { MAP = JSON.parse(mapEl.textContent); } catch { return; }

  const grid = win.querySelector('.tools');
  const panel = win.querySelector('.tool-results');
  const term = panel.querySelector('.tr-term');
  const count = panel.querySelector('.tr-count');
  const list = panel.querySelector('.tr-list');
  const back = panel.querySelector('.tr-back');
  const path = document.getElementById('tools-path');
  const hint = win.querySelector('.tools-hint');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const tools = [...grid.querySelectorAll('.tool')];
  let opener = null;

  // little usage counts on each tool
  tools.forEach((t) => {
    const n = (MAP[t.dataset.tech] || []).length;
    const badge = t.querySelector('.tool-n');
    if (badge) badge.textContent = n ? String(n) : '';
    const name = t.querySelector('.tool-name').textContent;
    t.setAttribute('aria-label', n ? `${name}: used in ${n} ${n === 1 ? 'thing' : 'things'}` : `${name}: nothing written up yet`);
  });

  const body = win.querySelector('.tools-body');

  function open(tool) {
    const key = tool.dataset.tech;
    const name = tool.querySelector('.tool-name').textContent;
    const rows = MAP[key] || [];
    opener = tool;
    term.textContent = name.toLowerCase();
    count.textContent = rows.length ? `${rows.length} match${rows.length === 1 ? '' : 'es'}` : '0 matches';
    list.textContent = '';
    // "_notes" in the map: a line about a tool whose builds were too small for a page
    const noteText = MAP._notes?.[key];
    if (!rows.length || noteText) {
      const li = document.createElement('li');
      li.className = 'tr-empty';
      li.textContent = noteText || `nothing written up with ${name} yet.`;
      list.appendChild(li);
    }
    rows.forEach(([href, title, note], i) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'tr-item';
      a.href = href;
      a.style.setProperty('--i', i);
      const kind = href.startsWith('/research/') ? 'research' : href.startsWith('http') ? 'github ↗' : 'project';
      if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
      a.innerHTML = '<span class="tr-kind"></span><span class="tr-title"></span><span class="tr-note"></span>';
      a.children[0].textContent = kind;
      a.children[1].textContent = title;
      a.children[2].textContent = note;
      li.appendChild(a);
      list.appendChild(li);
    });
    if (path) path.textContent = `tools › ${name.toLowerCase()}`;
    if (hint) hint.textContent = 'esc to go back';
    tools.forEach((t) => t.setAttribute('aria-pressed', String(t === tool)));
    const wasOpen = !panel.hidden;
    body.classList.add('is-filtered');
    panel.hidden = false;
    if (!reduce.matches) {
      list.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      if (!wasOpen) panel.animate?.([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.05,.9,.1,1.05)' });
    }
  }

  function close() {
    if (panel.hidden) return false;
    if (path) path.textContent = 'tools I reach for';
    if (hint) hint.textContent = 'click one';
    tools.forEach((t) => t.removeAttribute('aria-pressed'));
    body.classList.remove('is-filtered');
    panel.hidden = true;
    opener?.focus({ preventScroll: true });
    return true;
  }

  tools.forEach((t) => t.addEventListener('click', () => {
    if (t.getAttribute('aria-pressed') === 'true') close(); else open(t);
  }));
  back.addEventListener('click', close);

  // results open out of this window (the same morph as everywhere else)
  list.addEventListener('click', (e) => {
    const a = e.target.closest('a.tr-item');
    if (!a || a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    const Desk = window.Desk;
    if (!Desk?.ws?.deskMode || !Desk.openFrom) return;
    e.preventDefault();
    const others = Desk.ws.windowsOf(win.closest('.ws')).filter((w) => w !== win);
    Desk.openFrom(win, a.href, others);
  });

  // arrow keys move through the result list, Esc goes back
  win.addEventListener('keydown', (e) => {
    if (panel.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...list.querySelectorAll('a')];
    if (!items.length) return;
    e.preventDefault();
    e.stopPropagation();
    const i = items.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown' ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
    items[next].focus();
  });
})();
