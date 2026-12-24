// demos/beads.js — the ring round the M on /markart-dev/ is every shape the dust knows (dust/beads.js). Point at a
// bead and it says which one it is, click it and the dust turns into that, until nobody has touched it for a while.
(() => {
  const { el, signal } = window.Desk?.page || {}, HERE = '/markart-dev/', LOOK = 9000;
  if (!window.Dust?.ok || !el) return;
  const canvas = document.getElementById('dust'), one = el.querySelector('[data-one]'), says = el.querySelector('[data-one-is]'), lines = [...el.querySelectorAll('.mad-egg[data-dust]')];
  let shown = '', pointed = '', mouse = null, press = {}, timer = 0, looking = 0, hiding = 0; // shown: what a click has turned the dust into

  const onDust = (e) => e.target.matches?.('#dust, html, body, main');
  const asked = () => Dust.info().asked, bare = () => document.documentElement.classList.contains('bare');
  // what is there: a bead, or the shape a click has brought, or one of the small ones that projects and research are made of
  function at({ clientX, clientY }) {
    const now = asked(), part = Dust.under(clientX, clientY);
    if (now === HERE) return part?.match(/^bead:(.*)/)?.[1] || '';
    return now !== shown || part === null ? '' : part[0] === '/' && Dust.has(part) ? part : shown;
  }
  // where a shape is at home: its page, its section of the first page, a tool's list there, or the box that draws formulas
  const placeOf = (name) => (bare() ? '' : name[0] === '/' ? name : name === 'hello' ? '/' : Desk.SECTIONS.some((s) => s.id === name) ? `/?ws=${name}` : name.startsWith('made-with-') ? `/?tool=${name.slice(10)}#about` : /^(curve|surface)$/.test(name) ? '#formula' : '');

  const wait = () => { clearTimeout(timer); timer = setTimeout(back, LOOK); };
  function back() {
    clearTimeout(timer);
    if ([shown, null].includes(asked())) Dust.visit(); // else it has gone already, for a link that was pointed at
    shown = says.textContent = '';
    look();
  }
  const graph = (surface) => [el.querySelector('#formula input').value, 'sin(x)', 'sin(r) / r'].map((text) => { try { return Plot.read(text); } catch { return null; } }).find((g) => g?.surface === surface);
  function turnInto(name) {
    if (/^(curve|surface)$/.test(name)) Dust.remake(name, { graph: graph(name === 'surface') }); // the formula in the box, if it makes one of these
    const keep = mouse;
    mouse = null;
    look(); // lets go of the bead
    shown = name;
    Dust.visit(name);
    mouse = keep;
    look();
    keepLooking(9);
    wait();
  }

  const itself = () => asked() === 'about'; // the globe says what you point at by itself, and turns to where you click (dust/globe.js)
  function look() {
    const name = mouse && !itself() ? at(mouse) : '', ring = asked() === HERE, was = pointed;
    if (name !== was) {
      pointed = name;
      const part = ring ? name && `bead:${name}` : name !== shown && name;
      Dust.hold(part ? [part] : null, ring ? 0.55 : undefined); // which also stops the ring
      const kind = Dust.bead?.(ring ? name : ''), own = lines.filter((l) => l.dataset.dust.split(' ').includes(`shape:${name}`));
      for (const line of lines) line.classList.toggle('is-told', !!name && (own.length ? own.includes(line) : line.dataset.dust === kind));
    }
    if (!name && !was) return;
    canvas.classList.toggle('answers', !!name && (ring ? name !== HERE : !!placeOf(name)));
    Desk.tip(ring && name === HERE ? `${name}, you are here` : name, mouse);
  }
  function keepLooking(n) { // the ring takes a moment to stop under the pointer, and a shape to get there
    clearTimeout(looking);
    if (n) looking = setTimeout(() => { look(); keepLooking(n - 1); }, 150);
  }
  const on = (what, fn, who = window) => who.addEventListener(what, fn, { passive: true, signal });
  on('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mouse = onDust(e) && !e.buttons ? e : null;
    if (!mouse && !pointed) return;
    if (shown && mouse && at(mouse)) wait();
    look();
    keepLooking(3);
  });
  on('pointerleave', () => { mouse = null; look(); }, document.documentElement);
  on('pointerdown', (e) => { press = e; if (shown && onDust(e)) wait(); });
  on('click', (e) => {
    if (!onDust(e) || Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > 5) return; // the end of a drag
    const name = (press.pointerType === 'mouse' && pointed) || at(e); // the one the label says, however little the ring still turned
    if (asked() === HERE) {
      if (name && name !== HERE) turnInto(name);
      if (name && press.pointerType === 'touch') { Desk.tip(name, press); clearTimeout(hiding); hiding = setTimeout(() => Desk.tip(), 2500); }
    } else if (shown && asked() === shown) {
      const place = name && placeOf(name);
      if (name && itself()) return;
      if (!place) back();
      else if (place[0] !== '#') Desk.visit(place);
      else el.querySelector(place).scrollIntoView({ block: 'center', behavior: Desk.reduceMotion.matches ? 'instant' : 'smooth' });
    }
  });
  signal.addEventListener('abort', () => { for (const t of [timer, looking, hiding]) clearTimeout(t); mouse = null; look(); Desk.tip(); });

  // the same without a pointer that can hit a bead: one after another, in no order
  let bag = [];
  one.addEventListener('click', () => {
    if (!bag.length) bag = [...new Set(Dust.names)].filter((n) => n !== HERE).map((n) => [Math.random(), n]).sort(([a], [b]) => a - b).map(([, n]) => n);
    const name = bag.pop();
    turnInto(name);
    says.textContent = name;
    Dust.near(one);
  });
})();
