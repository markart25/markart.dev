// badges.js — the strip of 88x31 badges on the contact section, sliding round and round
const wrap = document.getElementById('badge-strip-wrap');
const strip = document.getElementById('badge-strip');
const still = matchMedia('(prefers-reduced-motion: reduce)');

if (still.matches) {
  wrap.classList.add('is-still'); // no sliding: home.css lays them all out instead
} else {
  const badges = [...strip.children];
  // a second copy makes the loop seamless; it is only for the eye, so keep it
  // away from the Tab key and screen readers
  for (const a of badges) {
    const copy = a.cloneNode(true);
    copy.tabIndex = -1;
    copy.setAttribute('aria-hidden', 'true');
    strip.appendChild(copy);
  }

  const STEP = 88 + 6, SPEED = 30; // a badge and its gap in px, px a second
  const round = badges.length * STEP, time = round / SPEED * 1000;
  // the browser runs it: the same speed on every screen
  const slide = strip.animate({ transform: ['none', `translateX(-${round}px)`] }, { duration: time, iterations: Infinity });
  const to = (px) => { slide.currentTime = ((px % round) + round) % round / SPEED * 1000; };
  const at = () => slide.currentTime % time / 1000 * SPEED;
  let near = false; // behind another section or a page it would still be worked out 60 times a second, so there it stands still
  const shown = () => near && getComputedStyle(wrap).visibility === 'visible';
  const go = () => { if (still.matches || !shown() || wrap.matches(':hover') || strip.querySelector(':focus-visible')) slide.pause(); else slide.play(); };
  new IntersectionObserver((seen) => { near = seen.at(-1).isIntersecting; go(); }).observe(wrap);
  for (const ev of ['ws:switch', 'home', 'page', 'layout-change']) addEventListener(ev, go, true);

  still.addEventListener('change', go); // turned on since the page loaded: only the wheel moves it
  wrap.addEventListener('mouseenter', go);
  wrap.addEventListener('mouseleave', go);
  // the keyboard: hold still, with the badge in view
  wrap.addEventListener('focusin', (e) => {
    go();
    wrap.scrollLeft = 0;
    const x = badges.indexOf(e.target.closest('a')) * STEP, room = wrap.clientWidth;
    if (x < at() + 24 || x + 88 > at() + room - 24) to(Math.max(0, x - 24));
  });
  wrap.addEventListener('focusout', () => setTimeout(go));

  wrap.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // up and down belongs to the page
    e.preventDefault();
    to(at() + e.deltaX * 0.4);
  }, { passive: false });
}
