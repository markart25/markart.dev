// boot.js — a very short systemd-style boot on the first visit of a tab.
//
// Only on the home page, only when it's the first page of the session
// (the inline script in index.html's <head> decides and adds html.booting),
// never with prefers-reduced-motion. Under a second; any key, click or
// scroll skips it. When it ends it fires `boot-done`, and workspaces.js
// pops the windows in.

(() => {
  const root = document.documentElement;
  if (!root.classList.contains('booting')) return;
  // boot.js is running, so the <head> failsafe (for when it can't) can stand down
  clearTimeout(window.__bootFailsafe);

  const n = (sel) => document.querySelectorAll(sel).length;
  const projects = n('.plist .prow');
  const research = n('.ws-research .win-r');
  const LINES = [
    ['welcome', 'Welcome to <b>Mark’s portfolio</b>!'],
    ['ok', 'Reached target <b>Local File Systems</b>.'],
    ['ok', `Mounted <b>/home/mark/projects</b> (${projects} items).`],
    ['ok', `Mounted <b>/home/mark/research</b> (${research} write-ups).`],
    ['ok', 'Started <b>Wallpaper Sampler</b> (theme.js).'],
    ['ok', 'Started <b>GitHub Activity Feed</b>.'],
    ['ok', 'Started <b>Workspace Manager</b>.'],
    ['ok', 'Reached target <b>Graphical Interface</b>.'],
    ['plain', 'Starting <b>Hyprland</b>…'],
  ];
  const STEP = 42;      // ms between lines
  const HOLD = 150;     // ms on the last line before the desktop appears

  const el = document.createElement('div');
  el.className = 'boot';
  el.setAttribute('aria-hidden', 'true');
  const log = document.createElement('div');
  log.className = 'boot-log';
  el.appendChild(log);
  document.body.appendChild(el);

  let i = 0, timer = 0, done = false;
  function add() {
    const [kind, html] = LINES[i++];
    const p = document.createElement('p');
    p.className = `boot-line is-${kind}`;
    p.innerHTML = kind === 'ok' ? `<span class="boot-ok">[  <i>OK</i>  ]</span> ${html}` : (kind === 'plain' ? `<span class="boot-ok boot-blank"></span> ${html}` : html);
    log.appendChild(p);
    if (i < LINES.length) timer = setTimeout(add, STEP);
    else timer = setTimeout(finish, HOLD);
  }
  function finish() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    removeEventListener('keydown', skip, true);
    removeEventListener('pointerdown', skip, true);
    removeEventListener('wheel', skip, true);
    el.classList.add('is-out');
    root.classList.remove('booting');
    try { sessionStorage.setItem('booted', '1'); } catch {}
    document.dispatchEvent(new CustomEvent('boot-done'));
    setTimeout(() => el.remove(), 450);
  }
  function skip(e) {
    if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    e.preventDefault?.();
    e.stopImmediatePropagation();
    finish();
  }
  addEventListener('keydown', skip, true);
  addEventListener('pointerdown', skip, true);
  addEventListener('wheel', skip, { capture: true, passive: false });
  // first line straight away, so the very first paint is already the boot
  add();
})();
