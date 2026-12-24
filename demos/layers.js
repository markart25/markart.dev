// demos/layers.js — while the table of layers on /facial-sentiment/ is in the middle of the window, the dust is the
// network itself (dust/faces.js): point at a layer of it and its row lights up. Further on it is the face again.
// On a phone the shape is out of sight by then, and comes when you tap a row.
(() => {
  const { el, signal } = window.Desk?.page || {}, table = el?.querySelector('.fs-net'), own = el?.dataset.shape || '/facial-sentiment/';
  if (!window.Dust?.ok || !table) return;
  let now = own;
  const read = new IntersectionObserver((seen) => {
    const to = seen.at(-1).isIntersecting && Desk.roomy() ? 'cnn' : own;
    if (to !== now && !signal.aborted) Dust.show((now = to));
  }, { rootMargin: '-45% 0px' });
  read.observe(table);
  signal.addEventListener('abort', () => read.disconnect());
})();
