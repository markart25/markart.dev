// stack.js — "Tools I reach for", on the about section.
// Click a tool to list the projects and write-ups that use it
// (data: #stack-map in index.html).

(() => {
  const win = document.getElementById('tools-used');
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
  const name0 = path?.textContent, hint0 = hint?.textContent;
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
      const kind = href.startsWith('/research/') ? 'research' : href === '/solutions/' ? 'puzzles' : href.startsWith('http') ? 'github ↗\uFE0E' : 'project';
      if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
      a.innerHTML = '<span class="tr-kind"></span><span class="tr-title"></span><span class="tr-note"></span>';
      a.children[0].textContent = kind;
      a.children[1].textContent = title;
      a.children[2].textContent = note;
      li.appendChild(a);
      list.appendChild(li);
    });
    if (path) path.textContent = `Made with ${name}`;
    if (hint) hint.textContent = matchMedia('(pointer: coarse)').matches ? '' : 'esc to go back';
    tools.forEach((t) => t.setAttribute('aria-pressed', String(t === tool)));
    const wasOpen = !panel.hidden, box = win.closest('.in');
    if (!wasOpen && document.documentElement.classList.contains('desk')) box.style.height = `${box.offsetHeight}px`; // the tools stay under the pointer
    panel.hidden = false;
    box.dispatchEvent(new Event('scroll')); // home.js fades the end of a long list: now, not once it has settled
    if (!reduce.matches) {
      list.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      if (!wasOpen) panel.animate?.([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  function close() {
    if (panel.hidden) return false;
    if (path) path.textContent = name0;
    if (hint) hint.textContent = hint0;
    tools.forEach((t) => t.removeAttribute('aria-pressed'));
    panel.hidden = true;
    win.closest('.in').style.height = '';
    win.closest('.in').dispatchEvent(new Event('scroll'));
    opener?.focus({ preventScroll: true });
    return true;
  }

  tools.forEach((t) => t.addEventListener('click', () => {
    if (t.getAttribute('aria-pressed') === 'true') close(); else open(t);
  }));
  back.addEventListener('click', close);

  addEventListener('resize', () => { win.closest('.in').style.height = ''; });
  // Esc goes back from anywhere on the section, not only from inside the list
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || panel.hidden || e.defaultPrevented || window.Desk?.reading || document.querySelector('.overlay.visible, dialog[open]') || !win.closest('.ws.is-active')) return;
    e.preventDefault();
    close();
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
