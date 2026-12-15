// tiling.js — fullscreen and overview on the home desktop, Hyprland style.
//
//  - double-click a title (or press f) to fullscreen a window, Esc to leave
//  - o (or the grid button in the bar) zooms out to every workspace
//
// Windows stay in their designed tiles (moving them around was dropped:
// it broke layouts more than it added). Only runs in desk-mode (big
// screens). Builds on window.Desk.ws from workspaces.js.

(() => {
  const Desk = window.Desk;
  const W = Desk && Desk.ws;
  if (!W) return;

  const root = document.documentElement;
  const reduce = Desk.reduceMotion;
  const HYPR = 'cubic-bezier(.05,.9,.1,1.05)';
  const typing = (el) => el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]');
  const overlayOpen = () => !!document.querySelector('.overlay.visible');
  const inOverview = () => root.classList.contains('overview');
  // layouts saved by the old drag-to-swap feature
  try { sessionStorage.removeItem('desk-layout'); } catch {}

  /* ------------------------------------------------------------------
     FLIP: animate windows from where they were to where they are now
     ------------------------------------------------------------------ */
  function flip(wins, mutate) {
    const before = new Map(wins.map((w) => [w, w.getBoundingClientRect()]));
    mutate();
    if (reduce.matches) return;
    wins.forEach((w) => {
      const a = before.get(w), b = w.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
      w.animate([
        { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
        { transformOrigin: '0 0', transform: 'none' },
      ], { duration: 520, easing: HYPR });
    });
  }

  /* ------------------------------------------------------------------
     Fullscreen
     ------------------------------------------------------------------ */
  function exitFullscreen(ws, animated = true) {
    const fs = ws.querySelector(':scope > .win.is-fullscreen');
    if (!fs) return false;
    const off = () => { fs.classList.remove('is-fullscreen'); ws.classList.remove('has-fullscreen'); };
    if (animated) flip([fs], off); else off();
    return true;
  }
  function toggleFullscreen(win) {
    const ws = win.closest('.ws');
    if (win.classList.contains('is-fullscreen')) { exitFullscreen(ws); return; }
    flip([win], () => {
      ws.querySelectorAll(':scope > .win.is-fullscreen').forEach((w) => w.classList.remove('is-fullscreen'));
      win.classList.add('is-fullscreen');
      ws.classList.add('has-fullscreen');
    });
    W.focusWin(win);
  }

  const headOf = (target) => {
    const head = target.closest('.ws > .win > .win-head');
    if (!head || target.closest('a:not(.win), button, input, kbd')) return null;
    return head;
  };
  document.addEventListener('dblclick', (e) => {
    if (!W.deskMode || inOverview()) return;
    const head = headOf(e.target);
    if (!head) return;
    e.preventDefault();
    toggleFullscreen(head.parentElement);
  });

  function focusedWin() {
    const ws = W.wss[W.cur];
    return ws.querySelector(':scope > .win.is-focused') || W.windowsOf(ws)[0];
  }

  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !W.deskMode || overlayOpen() || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (inOverview()) { overviewKeys(e); return; }
    if (e.key === 'f') { e.preventDefault(); const w = focusedWin(); if (w) toggleFullscreen(w); }
    else if (e.key === 'Escape') { if (exitFullscreen(W.wss[W.cur])) e.preventDefault(); }
    else if (e.key === 'o') { e.preventDefault(); overview(true); }
  }, true);

  /* ------------------------------------------------------------------
     Overview: every workspace at once (hyprexpo-ish)
     ------------------------------------------------------------------ */
  let ovSel = 0;
  let outTimer = 0;
  function layoutOverview() {
    const first = W.wss[0];
    const w = first.offsetWidth, h = first.offsetHeight;
    const cols = W.wss.length > 6 ? 4 : 3, rows = Math.ceil(W.wss.length / cols);
    const gap = Math.max(18, w * 0.022), label = 34;
    const s = Math.min((w - gap * (cols - 1)) / cols / w, (h - gap * (rows - 1) - label * rows) / rows / h) * 0.94;
    const tw = w * s, th = h * s;
    const gw = cols * tw + (cols - 1) * gap, gh = rows * (th + label) + (rows - 1) * gap;
    const ox = (w - gw) / 2, oy = (h - gh) / 2;
    W.wss.forEach((ws, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      ws.style.setProperty('--ox', `${ox + c * (tw + gap)}px`);
      ws.style.setProperty('--oy', `${oy + r * (th + label + gap)}px`);
      ws.style.setProperty('--os', s.toFixed(4));
      ws.dataset.wsN = i + 1;
    });
  }
  function markSel() {
    W.wss.forEach((ws, i) => ws.classList.toggle('is-ov-sel', i === ovSel));
  }
  function overview(on) {
    if (!W.deskMode || W.busy) return;
    if (on === undefined) on = !inOverview();
    if (on === inOverview()) return;
    if (on) {
      clearTimeout(outTimer);
      root.classList.remove('overview-out');
      layoutOverview();
      W.wss.forEach((ws) => { ws.inert = false; });
      ovSel = W.cur;
      markSel();
      root.classList.add('overview');
      Desk.setTitle('all workspaces');
      document.activeElement?.blur?.();
    } else {
      pick(W.cur);
    }
  }
  function pick(i) {
    if (!inOverview()) return;
    const prev = W.cur;
    W.setActive(i);
    history.replaceState(null, '', `#${W.ids[i]}`);
    root.classList.add('overview-out');
    root.classList.remove('overview');
    W.wss.forEach((ws) => ws.classList.remove('is-ov-sel'));
    if (i !== prev) W.enter(W.wss[i], false);
    clearTimeout(outTimer);
    outTimer = setTimeout(() => root.classList.remove('overview-out'), 560);
  }
  function overviewKeys(e) {
    const k = e.key;
    const cols = W.wss.length > 6 ? 4 : 3;
    let handled = true;
    if (/^[1-9]$/.test(k) && Number(k) <= W.wss.length) pick(Number(k) - 1);
    else if (k === 'ArrowRight' || k === 'l') ovSel = Math.min(W.wss.length - 1, ovSel + 1);
    else if (k === 'ArrowLeft' || k === 'h') ovSel = Math.max(0, ovSel - 1);
    else if (k === 'ArrowDown' || k === 'j') ovSel = Math.min(W.wss.length - 1, ovSel + cols);
    else if (k === 'ArrowUp' || k === 'k') ovSel = Math.max(0, ovSel - cols);
    else if (k === 'Enter' || k === ' ') pick(ovSel);
    else if (k === 'Escape' || k === 'o') pick(W.cur);
    else handled = false;
    if (handled) {
      e.preventDefault();
      e.stopImmediatePropagation();
      markSel();
    }
  }
  W.wss.forEach((ws, i) => {
    ws.addEventListener('click', (e) => {
      if (!inOverview()) return;
      e.preventDefault();
      e.stopPropagation();
      pick(i);
    }, true);
    ws.addEventListener('pointerenter', () => { if (inOverview()) { ovSel = i; markSel(); } });
  });
  document.querySelectorAll('[data-overview]').forEach((b) => b.addEventListener('click', () => overview()));

  let rt = 0;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (!W.deskMode) { root.classList.remove('overview', 'overview-out'); return; }
      if (inOverview()) layoutOverview();
    }, 150);
  });

  Desk.overview = overview;
  Desk.overviewPick = pick; // the bar's workspace buttons, while the overview is open
})();
