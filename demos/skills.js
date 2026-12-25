// demos/skills.js — /resources/ and the two skills under it.
// On the page of a skill every paragraph of the debate, or line of the prompt, is a part of the dust (dust/skills.js).
// Point at it on the page and it is told; point at it in the dust and a label says what is written there, and a click goes
// to it, also where it is folded away. On /resources/ a click on one of the things over the book opens its page.

(() => {
  const { el, signal } = window.Desk?.page ?? {}, root = document.documentElement;
  if (!el || !window.Dust?.ok) return;
  const lines = new Map(), says = new Map(); // by the name of the part: where it is on the page, and its label
  const short = (s) => (s.length > 120 ? `${s.slice(0, s.lastIndexOf(' ', 120)).replace(/[,.:;]$/, '')}…` : s);
  function tie(line, part, title, text) {
    line.dataset.dust = part;
    lines.set(part, line);
    says.set(part, [title, short(text)].filter(Boolean).join('\n'));
  }

  const talk = el.querySelector('.db-transcript');
  let round = '';
  for (const said of talk?.children || []) {
    if (said.matches('h3')) { round = said.textContent; continue; }
    const { dust } = said.dataset, who = said.querySelector('.db-who').textContent;
    said.querySelectorAll('p:not(.db-who)').forEach((p, i) => tie(p, `${dust}-${i + 1}`, `${who} · ${round}`, p.textContent));
    says.set(dust[0], who);
  }
  if (talk) says.set('agreed', el.querySelector('p[data-dust="agreed"]').previousElementSibling.textContent);

  for (const part of el.querySelectorAll('.px-prompt > code > span')) {
    const { dust } = part.dataset, title = part.querySelector('b')?.textContent.slice(3);
    let n = 0;
    part.replaceChildren(...part.textContent.split('\n').flatMap((text, i) => {
      if (!text) return i ? '\n' : [];
      const head = text.startsWith('## '), line = document.createElement(head ? 'b' : 'span');
      line.textContent = text;
      tie(line, `${dust}-${n++}`, title, head ? '' : text);
      return i ? ['\n', line] : line;
    }));
  }
  const idea = el.querySelector('.px-idea');
  if (idea) says.set('idea', idea.textContent.trim());

  // while they are folded away, the line about the whole of it answers for them
  for (const line of el.querySelectorAll('.db-report li[data-dust^="a-"], ol > li[data-dust^="part-"]:not([data-dust*=" "])')) {
    const whole = line.dataset.dust.split(' ');
    line.dataset.dust += ` ${[...lines.keys()].filter((part) => whole.some((name) => part.startsWith(`${name}-`))).join(' ')}`;
  }
  for (const item of el.querySelectorAll('.rs-item')) lines.set(item.dataset.dust, item);

  const onDust = (e) => { const { asked, base } = Dust.info(); return asked === base && !root.classList.contains('bare') && e.target.matches?.('#dust, html, body, main'); };
  const at = (e) => (onDust(e) && Dust.under(e.clientX, e.clientY)) || '';
  let on = '', waiting = 0, mouse, press = {}; // press: where it was, and for a finger the line that was marked by then
  // The prompt scrolls by itself. The page goes there a moment later (dust.js)
  function bring(line) {
    const box = line?.closest('.px-prompt');
    if (!box) return;
    const top = line.offsetTop - (line.offsetParent === box ? 0 : box.offsetTop), tall = line.offsetHeight;
    if (top < box.scrollTop || top + tall > box.scrollTop + box.clientHeight) box.scrollTop = top - (box.clientHeight - tall) / 2;
  }
  function say() {
    if (signal.aborted) return;
    Desk.tip?.(says.get(on), mouse);
    bring(lines.get(on));
  }
  function point(e, part) {
    mouse = e;
    if (part === on) return;
    on = part;
    clearTimeout(waiting);
    waiting = setTimeout(say, 60); // when dust.js marks the line: not every one that the pointer runs over
  }
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') point(e, e.buttons ? '' : at(e)); }, { passive: true, signal });
  root.addEventListener('pointerleave', (e) => point(e, ''), { signal });
  addEventListener('pointerdown', (e) => { press = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', told: el.querySelector('.is-told') }; }, { passive: true, signal });
  addEventListener('click', (e) => { // before dust.js goes to that line: it has to be there
    const line = !e.defaultPrevented && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= 5 && lines.get((!press.touch && onDust(e) && on) || at(e)); // with a mouse the one it says
    if (!line) return;
    const link = line.querySelector('.btn-primary'), fold = line.closest('details');
    if (link && (!press.touch || press.told === line)) { e.stopPropagation(); link.click(); } // a finger's first tap only says which it is
    if (fold) fold.open = true;
    bring(line);
  }, { capture: true, signal });
})();
