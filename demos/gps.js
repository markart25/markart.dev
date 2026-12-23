// demos/gps.js — the handheld GPS's screen and its one button.
//
// The screens, the 16-character padding, the 250 ms redraw, the 600 ms long
// press and the five backlight colours are taken from the firmware (gps.ino).
// There is no receiver in a web page, so the readings behind "fix" are
// example values; the UTC clock is the real time.

(() => {
  const host = document.getElementById('gps-demo');
  if (!host) return;
  const lcd = host.querySelector('.gps-lcd');
  const rows = lcd.querySelectorAll('span');
  const btn = host.querySelector('.gps-btn');
  const fixBox = host.querySelector('[data-fix]');
  const label = host.querySelector('[data-mode]');
  const list = document.querySelectorAll('.hg-modes li'); // the five screens, above the demo

  const MODES = ['location', 'speed', 'altitude', 'satellites', 'UTC time'];
  // palette[] in the firmware drives the backlight at half brightness; doubled here for a screen
  const PALETTE = [['blue', '0, 160, 255'], ['amber', '255, 128, 0'], ['green', '0, 255, 0'], ['magenta', '255, 0, 128'], ['white', '255, 255, 255']];
  const LONGPRESS = 600;
  const EXAMPLE = { lat: 27.9881, lng: 86.925, kmph: 0, metres: 8848.9, sats: 9 }; // the summit of Mount Everest

  let mode = 0, colour = 0;
  const bootedAt = performance.now();
  const pad = (s) => s.slice(0, 16).padEnd(16, ' ');
  const two = (v) => String(v).padStart(2, '0');

  function drawScreen() {
    const fix = fixBox.checked;
    // bytes the parser has seen: the module talks at 9600 baud whether or not it has a fix
    const chars = Math.floor((performance.now() - bootedAt) * 0.4);
    let l0, l1;
    switch (mode) {
      case 0:
        if (fix) { l0 = `Lat:${EXAMPLE.lat.toFixed(5)}`; l1 = `Lng:${EXAMPLE.lng.toFixed(5)}`; }
        else { l0 = 'Location'; l1 = 'No fix Sats:0'; }
        break;
      case 1: l0 = 'Speed'; l1 = fix ? `${EXAMPLE.kmph.toFixed(1)} km/h` : 'No fix'; break;
      case 2: l0 = 'Altitude'; l1 = fix ? `${EXAMPLE.metres.toFixed(1)} m` : 'No fix'; break;
      case 3:
        if (chars < 10) { l0 = 'GPS NOT TALKING'; l1 = `chars:${chars}`; }
        else if (!fix) { l0 = 'No signal'; l1 = `RX ok c:${chars}`; }
        else { l0 = 'Satellites'; l1 = `In view: ${EXAMPLE.sats}`; }
        break;
      default: {
        const d = new Date();
        l0 = 'Time (UTC)';
        l1 = fix ? `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}` : 'No fix';
      }
    }
    rows[0].textContent = pad(l0);
    rows[1].textContent = pad(l1);
    lcd.setAttribute('aria-label', `The 16 by 2 LCD: ${l0}, ${l1}`);
  }
  function describe() {
    label.textContent = `screen ${mode + 1} of 5: ${MODES[mode]} · backlight: ${PALETTE[colour][0]}`;
    const says = document.createElement('span'); // the screen itself is a picture to a screen reader
    says.className = 'visually-hidden';
    says.textContent = `. It says: ${[...rows].map((r) => r.textContent.trim()).join(', ')}`;
    label.append(says);
    list.forEach((li, i) => li.classList.toggle('is-on', i === mode));
  }
  function applyColour() { lcd.style.setProperty('--bl', PALETTE[colour][1]); }

  // handleButton(): a long press fires the moment the threshold passes, and
  // then the release does not also count as a short press
  let down = false, longFired = false, timer = 0, lifted = -1e3;
  function press() {
    if (down) return;
    down = true; longFired = false;
    btn.classList.add('is-down');
    timer = setTimeout(() => { longFired = true; colour = (colour + 1) % PALETTE.length; applyColour(); describe(); }, LONGPRESS);
  }
  function release(count = true) {
    if (!down) return;
    down = false;
    lifted = performance.now();
    clearTimeout(timer);
    btn.classList.remove('is-down');
    if (count && !longFired) { mode = (mode + 1) % MODES.length; drawScreen(); describe(); }
  }
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.focus(); press(); });
  btn.addEventListener('pointerup', () => release());
  btn.addEventListener('pointerleave', () => release(false));
  btn.addEventListener('pointercancel', () => release(false));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(); } }); // held down, Enter would click again and again
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release(); } });
  btn.addEventListener('click', () => { if (performance.now() - lifted > 500) { press(); release(); } }); // from a screen reader, which sends nothing else
  btn.addEventListener('blur', () => release(false));
  fixBox.addEventListener('change', () => { drawScreen(); describe(); window.Dust?.hold?.(fixBox.checked ? ['satellites', 'summit'] : null); }); // a fix comes from the satellites, and says where you are

  applyColour();
  drawScreen();
  describe();
  const clock = setInterval(() => { if (!document.hidden) drawScreen(); }, 250);
  window.Desk?.page?.signal.addEventListener('abort', () => clearInterval(clock)); // the page was closed
})();
