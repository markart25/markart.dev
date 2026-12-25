// demos/dice.js — type a command at dice-bot.
//
// The replies are the bot's own strings and checks, copied from main.py, in
// the same order. Rolls are a fresh Math.random each time. The real bot is
// not involved: nothing leaves the page. What came up shows in the dust.

(() => {
  const host = document.getElementById('dice-demo');
  if (!host) return;
  const body = host.querySelector('.mc-live');
  const form = host.querySelector('form');
  const input = form.querySelector('input');
  const ME = '@you';
  const randint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const { signal } = window.Desk?.page || {};
  // What came up goes to the dust beside the page as well. The plain die is in dust/dust.js, everything else in dust/dice.js
  const DIE = '/dice-bot/', DICE = { '1 6': DIE, '1 20': 'd20', '5 10': '5-to-10' }; // the ones the buttons here throw. Any other is made when it's needed
  const again = { [DIE]: '!dice', coin: '!coinflip', 'two-dice': '!twodice', d20: '!dicesides 20', '5-to-10': '!dicemm 5 10', 'many-sided': '!dicesides 100' }; // what throws them once more
  let said = '', last = DIE, about = null, over = ''; // about: what the reply is about, for whoever points at it. over: what a click on the dust would send, while the pointer is on it
  async function show(shape, parts, what) { // parts: the names of the sides that came up
    const { Dust } = window, now = { shape, ...what };
    about = { shape, parts };
    if (shape in again) { last = shape; again[shape] = said; }
    if (!Dust?.ok) return;
    Dust.thrown = now;
    await Dust.show(shape);
    if (Dust.thrown !== now) return; // the next one was quicker
    if (over) point(again[shape]); // it is another one under the pointer now
    if (shape === DIE) Dust.roll([now.came]); else Dust.settle(); // with reduced motion nothing is drawn until something changes
  }
  function numbered(min, max, came) { // a die with these numbers on it. Only the one from 1 to 6 has pips
    const shape = DICE[`${min} ${max}`] || 'many-sided';
    show(shape, `${shape === DIE ? 'face' : 'side'}-${came}`, { from: String(min), sides: Number(max - min) + 1, came: String(came) });
  }
  // Python's int(): optional sign, digits of any length, 1_000 too, nothing else
  const toInt = (s) => (/^[+-]?\d+(_\d+)*$/.test(s) ? BigInt(s.replace(/[+_]/g, '')) : null);

  const COMMANDS = {
    dice: () => { const n = randint(1, 6); numbered(1n, 6n, n); return `${ME} mate you rolled a **${n}** nice one`; },
    twodice: () => { const a = randint(1, 6), b = randint(1, 6); show('two-dice', `first-${a} second-${b}`, { came: [a, b] }); return `${ME} rolled 2 dices,  mate you rolled a **${a + b}** nice one, ei ${a} + ${b}`; },
    dicesides: (msg) => {
      const sides = toInt(msg.trim());
      if (sides === null) return null;
      if (sides === 0n) { show('none'); return `${ME} i cant roll a 0 sided dice bro`; } // so there is only dust
      if (sides < 0) return `${ME} i cant roll a negative sided dice bro, lock tf in`;
      if (sides === 1n) return `${ME} i cant roll a 1 sided dice bro`;
      if (sides > 1000000) return `${ME} too many sides`;
      const n = randint(1, Number(sides));
      numbered(1n, sides, n);
      return `${ME} rolled a ${sides} sided dice, mate you rolled a **${n}** nice one`;
    },
    dicemm: (msg) => {
      const parts = msg.trim().split(' ');
      const min = toInt(parts[0] || ''), max = toInt(parts[1] || '');
      if (min === null || max === null) return null;
      if (min >= max) return `${ME} min side has to be more than maxside btw`;
      if (max === 0n) return `${ME} i cant roll a 0 sided dice bro`;
      if (max === 1n) return `${ME} i cant roll a 1 sided dice bro`;
      if (max > 1000000) return `${ME} too many sides`;
      const n = min + BigInt(randint(0, Number(max - min)));
      numbered(min, max, n);
      return `${ME} rolled a dice between ${min} and ${max} sided dice, mate you rolled a **${n}** nice one `;
    },
    coinflip: () => { const side = randint(1, 2) === 1 ? 'head' : 'tail'; show('coin', side, { came: side }); return `${ME} mate you flipped a **${side}** nice one`; },
    job: () => `${ME} you can find jobs here: https://www.seek.com.au/ or here: https://www.linkedin.com/jobs/ `,
  };
  const NEEDS_ARG = new Set(['dicesides', 'dicemm']);

  const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  function make(tag, cls, ...inside) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.append(...inside);
    return el;
  }
  function message(name, ...content) {
    const bot = name === 'dice-bot' ? ' bot' : '';
    const words = make('div', '', make('span', `mc-name${bot}`, name));
    if (bot) words.append(make('span', 'mc-badge', 'BOT'));
    words.append(make('span', 'mc-time', `Today at ${now()}`), make('div', 'mc-content', ...content));
    const whole = make('div', 'mc-msg', make('div', `mc-avatar${bot}`), words);
    body.append(whole);
    return whole;
  }
  // Discord markdown, as far as the bot uses it: **bold**, bare links and who it is talking to
  const rich = (text) => text.split(/(\*\*[^*]+\*\*|https?:\/\/\S+|^@\w+)/).map((part) => {
    if (part.startsWith('@')) return make('span', 'db-at', part);
    if (part.startsWith('**')) return make('span', 'db-roll-num', part.slice(2, -2));
    if (!part.startsWith('http')) return part;
    const a = make('a', '', part);
    a.href = part; a.target = '_blank'; a.rel = 'noopener';
    return a;
  });
  const system = (text) => body.append(make('p', 'mc-sys', text));

  function send(raw) {
    const text = raw.trim();
    if (!text) return;
    said = text;
    about = null;
    const line = message('you', make('code', '', text));
    if (!text.startsWith('!')) system('no reply: the bot only reads messages that start with !');
    else {
      const [name, ...rest] = text.slice(1).split(/\s+/);
      const arg = rest.join(' ');
      const fn = Object.hasOwn(COMMANDS, name) && COMMANDS[name]; // not !toString
      if (!fn) system(`no reply: !${name} is not a command here.`);
      else if (NEEDS_ARG.has(name) && !arg) system(`no reply: !${name} needs a number after it. The real bot just logs an error here.`);
      else {
        const reply = fn(arg);
        if (reply === null) system('no reply: that is not a whole number, so the real bot logs an error and says nothing.');
        else {
          const answer = message('dice-bot', ...rich(reply));
          if (about) { // point at it later and that throw comes back. Of the dice made to order only the last one is still there
            if (about.shape === 'many-sided') for (const old of body.querySelectorAll('[data-shape="many-sided"]')) { delete old.dataset.shape; delete old.dataset.dust; }
            line.dataset.shape = answer.dataset.shape = about.shape;
            if (about.parts) answer.dataset.dust = about.parts;
            if (typable.matches) { // but not because it slid under a pointer at rest
              body.classList.add('new');
              addEventListener('pointermove', () => body.classList.remove('new'), { once: true, signal });
            }
          }
        }
      }
    }
    while (body.children.length > 40) body.firstElementChild.remove();
    body.scrollTop = body.scrollHeight;
  }

  const near = (el) => window.Dust?.near?.(el); // on a phone the shape may be far up the page: then a strip of it comes here
  const stay = (el) => { el.scrollIntoView({ block: 'nearest' }); near(el); }; // the answer pushes down what you pressed, in a low window out of sight
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); input.value = ''; stay(input); });
  // shake the phone and what is there is thrown again: dust/dust.js says when. The box mentions it once the phone has said how it moves, which an iPhone never does
  document.addEventListener('shaken', () => { send(again[last]); near(host); }, { signal });
  addEventListener('devicemotion', (e) => { if (typeof e.accelerationIncludingGravity?.x === 'number' && matchMedia('(pointer: coarse)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches && window.Dust?.ok) input.placeholder = 'Message #dice, or shake your phone'; }, { once: true, signal });
  const typable = matchMedia('(hover: hover)'); // on a phone the keyboard would cover the reply
  const fill = (text) => {
    input.value = text; // it stays in the box with its numbers selected, to try others
    if (typable.matches) { input.focus({ preventScroll: true }); input.setSelectionRange(text.indexOf(' ') + 1, text.length); }
  };
  host.querySelectorAll('.mc-chips button').forEach((b) => b.addEventListener('click', () => {
    send(b.textContent);
    if (b.dataset.fill) fill(b.dataset.fill);
    stay(document.activeElement === input ? input : b);
  }));
  // the names in the list can be pressed too. They are buttons only here: without this script they would do nothing
  document.querySelectorAll('.db-cmd-grid [data-say]').forEach((s) => {
    const b = make('button', s.className, s.textContent);
    b.type = 'button';
    b.dataset.say = s.dataset.say;
    s.replaceWith(b);
  });
  // under the title and in the list: sent from there, and the page moves to the answer
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), toChat = () => host.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  host.closest('main').querySelectorAll('[data-say]').forEach((b) => b.addEventListener('click', () => { // not in the whole document: the charts on the home page have data-say too
    send(b.dataset.say);
    fill(b.dataset.say.includes(' ') ? b.dataset.say : '');
    toChat();
    let was = -1;
    (function arrived() { if (signal?.aborted) return; if (scrollY === was) near(host); else { was = scrollY; setTimeout(arrived, 150); } })();
  }));

  // The thing in the dust is a button too: a click throws it again, a drag still only turns it
  const { Dust } = window;
  function point(what = '', e) { // the command it stands for, beside the pointer
    if (what === over) return;
    over = what;
    document.getElementById('dust').classList.toggle('throws', !!what);
    window.Desk.tip(what, e);
  }
  if (!Dust?.ok) return;
  const onIt = (e) => { // the line of sight through that point passes the middle of it close enough
    if (!e.target.matches?.('#dust, html, body, main') || !(Dust.info().scene in again)) return false;
    const [eye, to] = window.DustShapes.kit.sight(e.clientX, e.clientY) || [], way = eye?.map((v, i) => to[i] - v), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return !!eye && Math.hypot(...eye.map((v, i) => v - way[i] * dot(eye, way) / dot(way, way))) < 0.96;
  };
  let press = null;
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && !e.buttons) point(onIt(e) ? again[Dust.info().scene] : '', e); }, { capture: true, passive: true, signal }); // before dust.js looks for a line about it
  document.documentElement.addEventListener('pointerleave', () => point(), { signal });
  addEventListener('pointerdown', (e) => { press = e.button === 0 && e.isPrimary && onIt(e) ? [e.clientX, e.clientY] : null; }, { capture: true, signal });
  addEventListener('click', (e) => { // before dust.js too, where a click on a part goes to the line about it
    if (!press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5) return;
    press = null;
    e.preventDefault();
    e.stopImmediatePropagation();
    send(again[Dust.info().scene] || again[last]);
    const { top, bottom } = host.getBoundingClientRect();
    if (!window.Desk.roomy()) near(host); else if (!document.documentElement.classList.contains('bare') && (top < 0 || bottom > innerHeight)) toChat();
  }, { capture: true, signal });
  signal?.addEventListener('abort', () => { point(); Dust.thrown = null; });
})();
