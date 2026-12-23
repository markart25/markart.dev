// demos/mste-config.js — the config on /mste/, with numbers that work.
//
// The nine settings are DEFAULT_COLORS in mste.py, and each colours what its
// init_pair calls say: the two bars, the line numbers, the current line's
// number and the selection. Slots 0 to 15 are --s0 to --s15 in the page's
// <style>; -1 is the terminal's own colour.

(() => {
  const main = window.Desk?.page?.el || document, slots = [...main.querySelectorAll('[data-slot]')], conf = {};
  if (!slots.length) return;
  const PART = { title_bg: 'title', title_fg: 'title', status_bg: 'status', status_fg: 'status', gutter_bg: 'gutter current', gutter_fg: 'gutter', gutter_current: 'current' }; // in the dust
  let changed = false;

  // where a slot is among the dust's five colours, dark to light (0 to 1). Black, grey and white aren't: null
  const tone = (n) => {
    const ac = window.__wall.colours()?.ac ?? 4, k = n % 8;
    return n < 1 || k === 0 || k === 7 ? null : (k === 1 ? ac : k === 6 ? (ac + 2) % 5 : k - 2) / 4;
  };
  const dust = () => { if (changed) window.Dust?.remake?.('/mste/', { mste: { title: tone(conf.title_bg), status: tone(conf.status_bg), gutter: tone(conf.gutter_fg), current: tone(conf.gutter_current) } }); };

  function draw() {
    main.querySelectorAll('.mste-editor').forEach((ed) => {
      for (const k in conf) ed.style.setProperty(`--${k}`, conf[k] >= 0 ? `var(--s${conf[k]})` : k.endsWith('_bg') ? 'transparent' : k === 'gutter_fg' ? 'var(--muted-soft)' : 'var(--text)');
    });
    main.querySelectorAll('[data-now]').forEach((el) => { el.textContent = conf[el.dataset.now]; });
    main.querySelectorAll('.mste-sw').forEach((el, n) => { // a slot lights what wears it
      const on = Object.keys(PART).filter((k) => conf[k] === n).map((k) => PART[k]).join(' ');
      if (on) el.dataset.dust = on; else delete el.dataset.dust;
    });
  }

  slots.forEach((el) => {
    const key = el.dataset.slot, pick = document.createElement('select');
    conf[key] = Number(el.textContent);
    pick.setAttribute('aria-label', key);
    for (let n = -1; n < 16; n++) { const o = new Option('', n); o.label = n < 0 ? '-1, the terminal’s own' : n; o.setAttribute('aria-label', o.label); pick.append(o); } // a label, not text: the copy button takes all the text there is (and a screen reader reads only the aria one)
    pick.value = conf[key];
    el.append(pick); // see-through, over the number
    pick.addEventListener('change', () => { conf[key] = Number(pick.value); el.firstChild.data = pick.value; changed = true; draw(); dust(); });
  });
  draw();
  main.querySelector('[data-try]').hidden = false; // says that they work
  const signal = window.Desk?.page?.signal;
  document.addEventListener('colours', dust, { signal });
  signal?.addEventListener('abort', () => { if (changed) window.Dust?.remake?.('/mste/', { mste: null }); }); // the page was closed: the default again
})();
