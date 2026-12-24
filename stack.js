// stack.js — "Tools I reach for", on the about section.
// Click a tool to list the projects and write-ups that use it
// (data: #stack-map in index.html). /?tool=rust#about opens one: the tags on the
// project pages lead there, and the address keeps it. The dust shows what is in the
// open list, going round the tool's logo (dust/tools.js): point at a row and its
// small shape lights up, point at that and it is the row. A click opens the page.

(() => {
  const { Desk, Dust } = window, win = document.getElementById('tools-used'), box = win.closest('.in');
  const MAP = JSON.parse(document.getElementById('stack-map').textContent);
  const grid = win.querySelector('.tools');
  const panel = win.querySelector('.tool-results');
  const list = panel.querySelector('.tr-list');
  const back = panel.querySelector('.tr-back');
  const path = document.getElementById('tools-path');
  const hint = win.querySelector('.tools-hint');
  const name0 = path.textContent, hint0 = hint.textContent;
  const tools = [...grid.querySelectorAll('.tool')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let opener = null;
  const ring = (key) => { const name = `made-with-${key}`; return MAP[key]?.some(([href]) => Dust.has(href)) && Dust.has(name) ? name : ''; };
  function dust(key) {
    Desk.aboutShape = key && ring(key);
    if (Desk.home?.section === 'about' && !Desk.reading) Dust.show(Desk.aboutShape || 'about');
  }
  // pointing at one is enough for its logo. While a list is open the dust stays with that
  const logos = () => tools.forEach((t) => { t.dataset.shape = panel.hidden ? t.querySelector('img').src.match(/(\w+)\.svg/)[1] : ''; });
  logos();
  const address = (key) => {
    const here = new URL(location.href);
    if (key) here.searchParams.set('tool', key); else here.searchParams.delete('tool');
    history.replaceState(history.state, '', here);
  };

  // little usage counts on each tool
  tools.forEach((t) => {
    const n = (MAP[t.dataset.tech] || []).length;
    t.querySelector('.tool-n').textContent = n || '';
    const name = t.querySelector('.tool-name').textContent;
    t.setAttribute('aria-label', n ? `${name}: used in ${n} ${n === 1 ? 'thing' : 'things'}` : `${name}: nothing written up yet`);
  });

  function open(tool) {
    const key = tool.dataset.tech;
    const name = tool.querySelector('.tool-name').textContent;
    const rows = MAP[key] || [];
    opener = tool;
    address(key);
    list.textContent = '';
    // "_notes" in the map: a line about a tool whose builds were too small for a page
    const noteText = MAP._notes?.[key];
    if (!rows.length || noteText) {
      const li = document.createElement('li');
      li.className = 'tr-empty';
      li.textContent = noteText || `nothing written up with ${name} yet.`;
      list.appendChild(li);
    }
    rows.forEach(([href, title, note]) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'tr-item';
      a.href = href;
      const kind = href.startsWith('/research/') ? 'research' : href === '/solutions/' ? 'puzzles' : href.startsWith('/resources/') ? 'guide' : href.startsWith('http') ? 'github ↗\uFE0E' : 'project';
      if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; } else a.dataset.dust = href;
      a.innerHTML = '<span class="tr-kind"></span><span class="tr-title"></span><span class="tr-note"></span>';
      a.children[0].textContent = kind;
      a.children[1].textContent = title;
      a.children[2].textContent = note;
      li.appendChild(a);
      list.appendChild(li);
    });
    path.textContent = `Made with ${name}`;
    hint.textContent = matchMedia('(pointer: coarse)').matches ? '' : 'esc to go back';
    tools.forEach((t) => t.setAttribute('aria-pressed', String(t === tool)));
    dust(key);
    const wasOpen = !panel.hidden;
    if (!wasOpen && window.Desk?.roomy()) box.style.height = `${box.offsetHeight}px`; // the tools stay under the pointer
    panel.hidden = false;
    logos();
    box.dispatchEvent(new Event('scroll')); // home.js fades the end of a long list: now, not once it has settled
    if (!calm.matches) {
      list.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      if (!wasOpen) panel.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  function close() {
    address('');
    shut();
    dust('');
    opener.focus({ preventScroll: true });
  }
  function shut() {
    path.textContent = name0;
    hint.textContent = hint0;
    tools.forEach((t) => t.removeAttribute('aria-pressed'));
    panel.hidden = true;
    logos();
    box.style.height = '';
    box.dispatchEvent(new Event('scroll'));
  }

  let rest = 0;
  tools.forEach((t) => {
    t.addEventListener('click', () => {
      if (t.getAttribute('aria-pressed') === 'true') { close(); return; }
      open(t);
      if (Desk.aboutShape) Dust.near(t); // on a phone the shape is further up the page
    });
    t.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && ring(t.dataset.tech)) rest = setTimeout(Dust.warm, 90, ring(t.dataset.tech)); });
    t.addEventListener('pointerleave', () => clearTimeout(rest));
  });
  back.addEventListener('click', close);

  // dust.js marks the row of the small one you point at: a long list goes to it. On a phone the row may be out of
  // sight, so the name comes above the finger
  let tap = null;
  addEventListener('pointerdown', (e) => { tap = e; }, { passive: true });
  new MutationObserver(() => {
    const row = list.querySelector('.is-told');
    if (!Desk.roomy()) Desk.tip?.(row?.children[1].textContent, tap);
    else row?.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  }).observe(list, { subtree: true, childList: true, attributeFilter: ['class'] });

  const inAddress = () => { const key = new URLSearchParams(location.search).get('tool'); return tools.find((t) => t.dataset.tech === key); };
  function asked() {
    const tool = inAddress();
    if (!tool) return;
    const had = document.activeElement, left = !panel.hidden && list.contains(had) && had.getAttribute('href');
    open(tool);
    // the keys come along from the page you were on: to the result you left by, or from a tag to the first
    if (had !== document.body) (list.querySelector(`a[href="${left}"]`) || list.querySelector('a') || tool).focus({ preventScroll: true });
    if (window.Desk && !Desk.roomy()) Desk.home.show('about', { y: win.getBoundingClientRect().top + scrollY - 76 }); // the tools are further down there
  }
  addEventListener('home', asked);
  asked();
  // it closes when you go to another section, and Back opens it again
  addEventListener('ws:switch', ({ detail }) => {
    if (detail !== 'about') { if (!panel.hidden) shut(); Desk.aboutShape = ''; } else if (panel.hidden && inAddress()) open(inAddress());
  });

  addEventListener('resize', () => { box.style.height = ''; });
  // Esc goes back from anywhere on the section, not only from inside the list
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || panel.hidden || e.defaultPrevented || window.Desk?.reading || window.Desk?.overlayOpen() || !win.closest('.ws.is-active')) return;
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
