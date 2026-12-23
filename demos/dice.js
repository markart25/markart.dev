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
  function message(name, bot, fill) {
    const msg = document.createElement('div');
    msg.className = 'mc-msg';
    const av = document.createElement('div');
    av.className = 'mc-avatar' + (bot ? ' bot' : '');
    const wrap = document.createElement('div');
    const who = document.createElement('span');
    who.className = 'mc-name' + (bot ? ' bot' : '');
    who.textContent = name;
    wrap.appendChild(who);
    if (bot) { const b = document.createElement('span'); b.className = 'mc-badge'; b.textContent = 'BOT'; wrap.appendChild(b); }
    const time = document.createElement('span');
    time.className = 'mc-time';
    time.textContent = `Today at ${now()}`;
    const content = document.createElement('div');
    content.className = 'mc-content';
    fill(content);
    wrap.append(time, content);
    msg.append(av, wrap);
    body.appendChild(msg);
  }
  // Discord markdown, as far as the bot uses it: **bold**, bare links and who it is talking to
  function rich(el, text) {
    text.split(/(\*\*[^*]+\*\*|https?:\/\/\S+|^@\w+)/).forEach((part) => {
      if (!part) return;
      if (part.startsWith('@')) { const at = document.createElement('span'); at.className = 'db-at'; at.textContent = part; el.appendChild(at); }
      else if (part.startsWith('**')) { const b = document.createElement('span'); b.className = 'db-roll-num'; b.textContent = part.slice(2, -2); el.appendChild(b); }
      else if (/^https?:/.test(part)) { const a = document.createElement('a'); a.href = part; a.textContent = part; a.target = '_blank'; a.rel = 'noopener'; el.appendChild(a); }
      else el.appendChild(document.createTextNode(part));
    });
  }
  function system(text) {
    const p = document.createElement('p');
    p.className = 'mc-sys';
    p.textContent = text;
    body.appendChild(p);
  }

  function send(raw) {
    const text = raw.trim();
    if (!text) return;
    message('you', false, (c) => { const code = document.createElement('code'); code.textContent = text; c.appendChild(code); });
    if (!text.startsWith('!')) system('no reply: the bot only reads messages that start with !');
    else {
      const [name, ...rest] = text.slice(1).split(/\s+/);
      const arg = rest.join(' ');
      const fn = Object.prototype.hasOwnProperty.call(COMMANDS, name) ? COMMANDS[name] : null; // not !toString
      if (PRIVATE.has(name)) system('that one is an inside joke, so it stays off this page.');
      else if (!fn) system(`no reply: there is no !${name} command.`);
      else if (NEEDS_ARG.has(name) && !arg) system(`no reply: !${name} needs a number after it. The real bot just logs an error here.`);
      else {
        const reply = fn(arg);
        if (reply === null) system('no reply: that is not a whole number, so the real bot logs an error and says nothing.');
        else message('dice-bot', true, (c) => rich(c, reply));
      }
    }
    while (body.children.length > 40) body.firstElementChild.remove();
    body.scrollTop = body.scrollHeight;
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); input.value = ''; });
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
    const b = document.createElement('button');
    b.type = 'button';
    b.className = s.className;
    b.dataset.say = s.dataset.say;
    b.textContent = s.textContent;
    s.replaceWith(b);
  });
  // under the title and in the list: sent from there, and the page moves to the answer
  document.querySelectorAll('[data-say]').forEach((b) => b.addEventListener('click', () => {
    send(b.dataset.say);
    fill(b.dataset.say.includes(' ') ? b.dataset.say : '');
    host.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
})();
