// demos/termplay.js — plays a recorded terminal session.
//
// <figure class="demo tp" data-cast="/demos/casts/mste.json"> … </figure>
//
// A recording is what the real program drew, captured by tools/record/rec.py:
// the screen after every change, as rows of coloured runs. Because the
// terminal emulation happened at recording time, playing it back is only
// "replace these rows, wait, repeat". Starts when scrolled into view; with
// reduced motion it waits for the play button. The slider goes to any moment.

(() => {
  const ANSI = { black: '#0c0c11', red: 'var(--accent)', green: '#8fd6a0', brown: '#e5c07b', yellow: '#e5c07b', blue: 'var(--accent)', magenta: '#c9a0f0', cyan: '#7fd1d8', white: '#d6d9e6' };
  const colour = (c) => (c === 'default' ? null : ANSI[c.replace(/^bright/, '')] || (/^[0-9a-f]{6}$/i.test(c) ? `#${c}` : null));
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const rowHtml = (runs) => runs.map(([text, fg, bg, fl]) => {
    let f = colour(fg), b = colour(bg);
    if (fl & 2) [f, b] = [b || '#0c0c11', f || 'var(--text)'];
    const st = `${f ? `color:${f};` : ''}${b ? `background:${b};` : ''}${fl & 1 ? 'font-weight:700;' : ''}${fl & 4 ? 'text-decoration:underline;' : ''}`;
    return st ? `<span style="${st}">${esc(text)}</span>` : esc(text);
  }).join('') || ' ';

  document.querySelectorAll('figure.tp[data-cast]').forEach(async (host) => {
    const screen = host.querySelector('.tp-screen'), btn = host.querySelector('[data-play]'), bar = host.querySelector('.tp-bar'), clock = host.querySelector('[data-clock]');
    let cast;
    try { cast = await (await fetch(host.dataset.cast)).json(); } catch { host.hidden = true; return; }
    const { cols, rows, frames } = cast, total = frames[frames.length - 1][0] + 1.5;
    screen.style.setProperty('--cols', cols);
    bar.max = total;
    const lines = Array.from({ length: rows }, () => { const d = document.createElement('div'); d.textContent = ' '; screen.appendChild(d); return d; });
    const cursor = document.createElement('i'); cursor.className = 'tp-cursor'; screen.appendChild(cursor);

    let at = 0, next = 0, playing = false, raf = 0, last = 0;
    let started = false, away = false; // away: it stopped because it was scrolled off, not by hand
    const paint = () => {
      const now = {}; // the first screen is there from 0 on. A jump runs through many frames: only the last state of each row is drawn
      for (; next < frames.length && frames[next][0] <= Math.max(at, 0.1); next++) {
        const [, changed, cur] = frames[next];
        Object.assign(now, changed);
        cursor.hidden = !cur;
        if (cur) { cursor.style.setProperty('--x', cur[0]); cursor.style.setProperty('--y', cur[1]); }
      }
      for (const y in now) lines[y].innerHTML = rowHtml(now[y]);
      showTime();
      host.dispatchEvent(new CustomEvent('cast', { detail: at })); // for a page that shows more of it than the screen
    };
    const showTime = () => {
      bar.value = at;
      const text = `${Math.min(at, total).toFixed(0)}s / ${total.toFixed(0)}s`;
      if (clock.textContent !== text) { clock.textContent = text; bar.setAttribute('aria-valuetext', text); }
    };
    const reset = () => { at = 0; next = 0; lines.forEach((d) => { d.textContent = ' '; }); };
    const tick = (now) => {
      if (!host.isConnected) return; // the page was closed
      at = Math.max(0, at + Math.min(0.1, (now - last) / 1000)); last = now; // the frame that comes first may have begun before play()
      paint();
      if (at >= total) { playing = false; btn.textContent = 'play again'; return; }
      raf = requestAnimationFrame(tick);
    };
    const play = () => {
      if (!started || at >= total) reset();
      started = true; away = false;
      playing = true; btn.textContent = 'pause'; last = performance.now(); raf = requestAnimationFrame(tick);
    };
    const pause = () => { playing = false; cancelAnimationFrame(raf); btn.textContent = 'play'; };
    btn.addEventListener('click', () => (playing ? pause() : play()));
    bar.addEventListener('input', () => {
      const to = Number(bar.value);
      if (to < at || !started) reset(); // rows only ever change forwards
      started = true; at = to;
      paint();
      if (!playing) btn.textContent = at >= total ? 'play again' : 'play';
    });

    // show the last frame of the first second as a poster, so it is never blank
    at = Math.min(1.7, total); paint(); at = 0; next = 0; showTime();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      new IntersectionObserver((es) => {
        const vis = es.at(-1).isIntersecting; // in and out again can come in one go
        if (vis && !playing && (!started || away)) play();
        else if (!vis && playing) { pause(); away = true; }
      }, { threshold: 0.4 }).observe(host);
    }
  });
})();
