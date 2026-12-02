const wrap = document.getElementById('badge-strip-wrap');
const strip = document.getElementById('badge-strip');

if (wrap && strip) {
  strip.innerHTML += strip.innerHTML;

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
      if (!paused) {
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

  wrap.addEventListener('wheel', e => {
    e.preventDefault();
    pos += (e.deltaX || e.deltaY) * 0.4;
    if (pos < 0) pos += halfWidth;
    if (pos >= halfWidth) pos -= halfWidth;
  }, { passive: false });
}
