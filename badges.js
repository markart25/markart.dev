const wrap = document.getElementById('badge-strip-wrap');
const strip = document.getElementById('badge-strip');
const still = matchMedia('(prefers-reduced-motion: reduce)');

if (wrap && strip && still.matches) {
  wrap.classList.add('is-still'); // no sliding: home.css lays them all out instead
} else if (wrap && strip) {
  // a second copy makes the loop seamless; it is only for the eye, so keep it
  // away from the Tab key and screen readers
  for (const a of [...strip.children]) {
    const copy = a.cloneNode(true);
    copy.tabIndex = -1;
    copy.setAttribute('aria-hidden', 'true');
    strip.appendChild(copy);
  }

  const SPEED = 0.5;
  let pos = 0;
  let paused = false;
  let halfWidth = 0;

  // Wait for images to load so scrollWidth is correct
  Promise.allSettled([...strip.querySelectorAll('img')].map(
    img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })
  )).then(() => {
    halfWidth = strip.scrollWidth / 2;

    function tick() {
      if (!paused && !still.matches) { // turned on since the page loaded: only the wheel moves it
        pos += SPEED;
        if (pos >= halfWidth) pos -= halfWidth;
      }
      strip.style.transform = `translateX(-${pos}px)`;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });

  wrap.addEventListener('mouseenter', () => paused = true);
  wrap.addEventListener('mouseleave', () => paused = false);
  // the keyboard: hold still, with the badge in view
  wrap.addEventListener('focusin', (e) => {
    paused = true;
    wrap.scrollLeft = 0;
    const a = e.target.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    if (a.left < w.left + 24 || a.right > w.right - 24) pos = Math.max(0, pos + a.left - w.left - 24);
  });
  wrap.addEventListener('focusout', () => { paused = false; });

  wrap.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // up and down belongs to the page
    e.preventDefault();
    pos += e.deltaX * 0.4;
    if (pos < 0) pos += halfWidth;
    if (pos >= halfWidth) pos -= halfWidth;
  }, { passive: false });
}
