// demos/dice.js — type a command at dice-bot.
//
// The replies are the bot's own strings and checks, copied from main.py, in
// the same order. Rolls are a fresh Math.random each time. The real bot is
// not involved: nothing leaves the page.

(() => {
  const host = document.getElementById('dice-demo');
  if (!host) return;
  const body = host.querySelector('.mc-live');
  const form = host.querySelector('form');
  const input = form.querySelector('input');
  const ME = '@you';
  const randint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const show = (...rolled) => window.Dust?.roll?.(rolled); // the die beside the page lands on the same numbers
  // Python's int(): optional sign, digits of any length, 1_000 too, nothing else
  const toInt = (s) => (/^[+-]?\d+(_\d+)*$/.test(s) ? BigInt(s.replace(/[+_]/g, '')) : null);

  const COMMANDS = {
    dice: () => { const n = randint(1, 6); show(n); return `${ME} mate you rolled a **${n}** nice one`; },
    twodice: () => { const a = randint(1, 6), b = randint(1, 6); show(a, b); return `${ME} rolled 2 dices,  mate you rolled a **${a + b}** nice one, ei ${a} + ${b}`; },
    dicesides: (msg) => {
      const sides = toInt(msg.trim());
      if (sides === null) return null;
      if (sides === 0n) return `${ME} i cant roll a 0 sided dice bro`;
      if (sides < 0) return `${ME} i cant roll a negative sided dice bro, lock tf in`;
      if (sides === 1n) return `${ME} i cant roll a 1 sided dice bro`;
      if (sides > 1000000) return `${ME} too many sides`;
      const n = randint(1, Number(sides));
      if (sides === 6n) show(n);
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
      return `${ME} rolled a dice between ${min} and ${max} sided dice, mate you rolled a **${min + BigInt(randint(0, Number(max - min)))}** nice one `;
    },
    coinflip: () => `${ME} mate you flipped a **${randint(1, 2) === 1 ? 'head' : 'tail'}** nice one`,
    job: () => `${ME} you can find jobs here: https://www.seek.com.au/ or here: https://www.linkedin.com/jobs/ `,
    mark: () => '@mark mark is cool, creator of this amazing bot, mtn',
  };
  const NEEDS_ARG = new Set(['dicesides', 'dicemm']);
  const PRIVATE = new Set(['goon', 'looksmax', 'elkin']);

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
    body.append(make('div', 'mc-msg', make('div', `mc-avatar${bot}`), words));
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
    message('you', make('code', '', text));
    if (!text.startsWith('!')) system('no reply: the bot only reads messages that start with !');
    else {
      const [name, ...rest] = text.slice(1).split(/\s+/);
      const arg = rest.join(' ');
      const fn = Object.hasOwn(COMMANDS, name) && COMMANDS[name]; // not !toString
      if (PRIVATE.has(name)) system('that one is an inside joke, so it stays off this page.');
      else if (!fn) system(`no reply: there is no !${name} command.`);
      else if (NEEDS_ARG.has(name) && !arg) system(`no reply: !${name} needs a number after it. The real bot just logs an error here.`);
      else {
        const reply = fn(arg);
        if (reply === null) system('no reply: that is not a whole number, so the real bot logs an error and says nothing.');
        else message('dice-bot', ...rich(reply));
      }
    }
    while (body.children.length > 40) body.firstElementChild.remove();
    body.scrollTop = body.scrollHeight;
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); input.value = ''; });
  // shake the phone and it rolls: dust/dust.js says when. The box mentions it once the phone has said how it moves, which an iPhone never does
  const { signal } = window.Desk?.page || {};
  document.addEventListener('shaken', () => send('!dice'), { signal });
  addEventListener('devicemotion', (e) => { if (typeof e.accelerationIncludingGravity?.x === 'number' && matchMedia('(pointer: coarse)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches && window.Dust?.ok) input.placeholder = 'Message #dice, or shake your phone'; }, { once: true, signal });
  const typable = matchMedia('(hover: hover)'); // on a phone the keyboard would cover the reply
  const fill = (text) => {
    input.value = text; // it stays in the box with its numbers selected, to try others
    if (typable.matches) { input.focus({ preventScroll: true }); input.setSelectionRange(text.indexOf(' ') + 1, text.length); }
  };
  host.querySelectorAll('.mc-chips button').forEach((b) => b.addEventListener('click', () => {
    send(b.textContent);
    if (b.dataset.fill) fill(b.dataset.fill);
  }));
  // the names in the list can be pressed too. They are buttons only here: without this script they would do nothing
  document.querySelectorAll('.db-cmd-grid [data-say]').forEach((s) => {
    const b = make('button', s.className, s.textContent);
    b.type = 'button';
    b.dataset.say = s.dataset.say;
    s.replaceWith(b);
  });
  // under the title and in the list: sent from there, and the page moves to the answer
  host.closest('main').querySelectorAll('[data-say]').forEach((b) => b.addEventListener('click', () => { // not in the whole document: the charts on the home page have data-say too
    send(b.dataset.say);
    fill(b.dataset.say.includes(' ') ? b.dataset.say : '');
    host.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
})();
