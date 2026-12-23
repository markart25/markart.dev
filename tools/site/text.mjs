// tools/site/text.mjs — a page's HTML as words. build.mjs uses it twice:
// sections() + words() for search.json, sections() + lay() for what curl gets.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–', hellip: '…', copy: '©', rarr: '→', larr: '←', times: '×' };
const unesc = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/g, (m, n) => ENT[n] ?? m);

/* ---------- the tree ---------- */
export function parse(html) {
  const root = { tag: '', attrs: '', kids: [] }, open = [root];
  for (const [, end, tag, attrs, said] of html.replace(/<!--[\s\S]*?-->|<(script|style|svg|template|noscript)\b[\s\S]*?<\/\1>/gi, '').matchAll(/<(\/?)([a-z]\w*)((?:"[^"]*"|[^">])*)>|([^<]+)/gi)) {
    if (said) open.at(-1).kids.push(unesc(said));
    else if (end) { const i = open.findLastIndex((n) => n.tag === tag); if (i > 0) open.length = i; }
    else { const n = { tag, attrs, kids: [] }; open.at(-1).kids.push(n); if (!/^(br|hr|img|input|wbr)$/.test(tag)) open.push(n); }
  }
  return root;
}
export const attr = (n, name) => unesc(n.attrs?.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] || '');
const is = (n, re) => re.test(attr(n, 'class'));
export const find = (n, test) => (typeof n === 'string' ? null : test(n) ? n : n.kids.reduce((got, k) => got || find(k, test), null));
const raw = (n) => (typeof n === 'string' ? n : n.kids.map(raw).join(''));
// what a reader never sees, can't use here, or sees only until a script has filled it in
const WAITING = /^\s*([–—…]|--:--|loading .*…|needs JavaScript)\s*$/;
const gone = (n) => typeof n !== 'string' && (/(^|\s)hidden(?=[\s=]|$)/.test(n.attrs) || /^(button|input|select|textarea|output|canvas|label)$/.test(n.tag) || (!is(n, /visually-hidden/) && WAITING.test(raw(n)) && (n.tag !== 'td' || /JavaScript/.test(raw(n)))));

/* ---------- words: all on one line ---------- */
// Bold or a link can be part of a word. Anything else, or one with a look of its own,
// ends the word, but not before a full stop. <b>SAFE</b>Nothing is two words too
const INLINE = /^(a|abbr|b|cite|code|em|i|kbd|small|strong|sub|sup|time|var|wbr)$/;
// for curl, a tag after a name goes in brackets and a note after one behind a colon: the page tells them apart by colour
const TAG = /^(md-tag|hs-tag public|mad-egg-where|hg-status)$/, NOTE = /^(fs-pl|hg-mode)-note$/;
const mark = (n, link) => (typeof n === 'string' ? n : gone(n) ? '\x01' : link && unseen(n) ? '' : ((s) => (link && is(n, TAG) ? `\x01(${s})\x01` : link && is(n, NOTE) ? `:\x01${s}\x01` : (INLINE.test(n.tag) && !attr(n, 'class')) || is(n, /^nw$/) ? s : `\x01${s}\x01`))(n.kids.map((k, i) => mark(k, link) + (k.tag === 'b' && /^[A-Z]/.test(n.kids[i + 1]) ? '\x01' : '')).join('') + (link?.(n) || '')));
export const words = (n, link) => mark(n, link).replace(/([(“‘])\x01+/g, '$1').replace(/\x01+(?=[.,;:!?)”’]+(?:[\s\x01]|$))/g, '').replace(/[\s\x01]+/g, ' ').trim();

/* ---------- the parts of a page, one for each h2: [heading, nodes] ---------- */
export function sections(html) {
  const out = [[null, []]];
  (function walk(n) {
    const kids = n.kids.filter((k) => (typeof k === 'string' ? k.trim() : !gone(k)));
    if (kids[0]?.tag === 'span' && kids[1]?.tag === 'h2') kids.unshift(...kids.splice(1, 1)); // a label over a heading belongs under it
    for (const k of kids) {
      if (k.tag === 'h2') out.push([k, []]);
      else if (find(k, (x) => x.tag === 'h2')) walk(k);
      else out.at(-1)[1].push(k);
    }
  })(parse(html));
  return out;
}

/* ---------- lay: lines for a terminal ---------- */
export const fold = (s, width) => s.replace(/ ([·—]) /g, '\xa0$1 ').split(' ').reduce((lines, w) => { if (lines.length && (`${lines.at(-1)} ${w}`).length <= width) lines[lines.length - 1] += ` ${w}`; else lines.push(w); return lines; }, []).map((l) => l.replace(/\xa0/g, ' ')); // no line starts with a dot or a dash
const BLOCK = /^(p|div|section|ul|ol|li|dl|table|pre|figure|figcaption|h1|h3|blockquote|cite|details|summary|form|img)$/;
const block = (n) => typeof n !== 'string' && (BLOCK.test(n.tag) || n.kids.some(block));
// decoration, and the small print of the pretend chat
const unseen = (n) => typeof n !== 'string' && ((/aria-hidden="true"/.test(n.attrs) && !is(n, /sd-arrow|hs-fanout/)) || is(n, /mc-(time|badge|header)|os-pick|db-big-die|win-head/) || (n.tag === 'a' && /↓\s*$/.test(raw(n))));

// the parts something is made of, or none if it is a sentence
function parts(n, whole) {
  const kids = n.kids.filter((k) => (typeof k === 'string' ? k.trim() : !gone(k) && !unseen(k) && (words(k) || find(k, (x) => x.tag === 'img'))));
  if (kids.some((k) => typeof k === 'string') || /^(p|h\d|td|th)$/.test(n.tag)) return [];
  return kids.length === 1 && !whole && !INLINE.test(kids[0].tag) ? parts(kids[0]) : kids;
}
// a list whose items all have a name and a note (and maybe one thing more) is a table
function rows(n) {
  if (!/^(ul|ol|dl|div)$/.test(n.tag)) return null;
  const out = [];
  for (const k of parts(n, n.tag === 'dl')) {
    const inner = rows(k), cells = parts(k);
    if (/^[↑↓→←]+$/.test(words(k))) out.push([k]);
    else if (inner) out.push(...inner);
    else if (/^(li|div)$/.test(k.tag) && cells.length > 1 && cells.length < 4 && !cells.some((c) => find(c, (x) => /^(ul|ol|table|pre|img|h3)$/.test(x.tag)))) out.push(cells);
    else return null;
  }
  const many = out.filter((r) => r.length > 1);
  return many.length > (n.tag === 'dl' ? 0 : 1) && many.every((r) => r.length === many[0].length) ? out : null;
}
// a terminal gives ✅ two columns. Without the mark that asks for a colour picture, ⚔ takes one in all of them
const wide = (s) => [...s].length + (s.match(/\p{Emoji_Presentation}/gu)?.length || 0);
function grid(cells, width, head) {
  cells = cells.map((r) => r.map((c) => c.replace(/\ufe0f/g, '')));
  // a column of numbers lines up on the right
  cells[0]?.forEach((_, i) => {
    const col = cells.map((r) => r[i] || ''), body = col.slice(head ? 1 : 0), most = Math.max(...col.map((c) => c.length));
    if (body.some((c) => c !== '—') && body.every((c) => /^([\d,.]+( B|%)?|—)$/.test(c))) for (const r of cells) r[i] = r[i].padStart(most, '\xa0');
  });
  const n = Math.max(...cells.map((r) => r.length)), w = [], least = [];
  for (let i = 0; i < n; i++) {
    const col = cells.map((r) => r[i] || '');
    w[i] = Math.max(...col.map(wide));
    least[i] = Math.min(w[i], Math.max(...col.flatMap((c) => c.split(' ').map((x) => x.length))));
  }
  const over = () => w.reduce((a, b) => a + b + 2, -2) - width;
  // a long name goes above its note, not beside it
  if (!head && over() > 0 && w[0] + (n > 2 ? w[1] : 0) > (n > 2 ? 40 : 30)) return cells.flatMap((r, i) => [...(i ? [''] : []), ...fold(r[0], width), ...r.slice(1).flatMap((c) => fold(c, width - 2).map((l) => `  ${l}`))]);
  while (over() > 0) { const i = w.reduce((best, x, j) => (x > least[j] && (best < 0 || x > w[best]) ? j : best), -1); if (i < 0) break; w[i]--; }
  const out = cells.flatMap((r) => { const c = r.map((x, i) => fold(x, w[i])); return Array.from({ length: Math.max(...c.map((x) => x.length)) }, (_, l) => w.map((x, i) => ((t) => t + ' '.repeat(Math.max(0, x - wide(t))))(c[i]?.[l] || '')).join('  ').trimEnd()); });
  if (head) out.splice(Math.max(...cells[0].map((x, i) => fold(x, w[i]).length)), 0, w.map((x) => '-'.repeat(x)).join('  ').trimEnd());
  return out;
}

// link(node) gives what to print after a link's words, such as " [3]"
export function lay(nodes, width, link) {
  const say = (n) => words(n, link).replace(/ (?=\[\d+\])/g, '\xa0'), indent = (lines, first, rest = first) => lines.map((l, i) => (l ? (i ? rest : first) + l : l));
  const join = (list) => list.filter((l) => l.length).flatMap((l, i) => (i ? ['', ...l] : l));
  const verbatim = (n) => indent(raw(n).replace(/^\n+|\s+$/g, '').split('\n').map((l) => l.trimEnd()), '  ');
  // words between blocks make a paragraph of their own; names side by side get a dot between them
  const inside = (n, w, tight) => {
    const out = [], kids = n.kids.filter((k) => !gone(k) && !unseen(k));
    let run = [];
    const flush = () => {
      const got = run.filter((k) => (typeof k === 'string' ? k.trim() : words(k)));
      if (got.length) out.push(fold(got.length > 1 && n.tag !== 'p' && got.every((k) => typeof k !== 'string') ? got.map(say).reduce((a, b) => `${a}${/[:.]$/.test(a) ? '' : ' ·'} ${b}`) : say({ tag: 'b', attrs: '', kids: run }), w));
      run = [];
    };
    for (const k of kids) if (block(k)) { flush(); out.push(one(k, w, tight)); } else run.push(k);
    flush();
    return tight ? out.flat() : join(out);
  };
  function one(n, w, tight) {
    if (typeof n === 'string') return n.trim() ? fold(n.trim().replace(/\s+/g, ' '), w) : [];
    if (gone(n) || unseen(n) || n.tag === 'h1') return [];
    if (n.tag === 'pre') return is(n, /px-prompt/) ? raw(n).split('\n').flatMap((l) => indent(fold(l, w - 2), '  ')) : verbatim(n);
    if (is(n, /^demo( |$)/) || /-demo$/.test(attr(n, 'id'))) return fold(`[${words(find(n, (x) => x.tag === 'figcaption')?.kids.find((k) => k.tag) || 'live').replace(/^(.*?)( · |$)/, (_, kind, more) => `${kind}, on the page${more && ': '}`)}]`, w);
    if (is(n, /mste-editor/) || (attr(n, 'role') === 'img' && !words(n))) return fold(`[picture: ${attr(n, 'aria-label')}]`, w);
    if (is(n, /terminal-mock/)) return verbatim(find(n, (x) => x.tag === 'pre' || is(x, /tm-body/)) || n);
    if (n.tag === 'img') return attr(n, 'alt') ? fold(`[picture: ${attr(n, 'alt')}]`, w) : [];
    if (n.tag === 'table') { const t = []; (function tr(x) { x.kids?.forEach((k) => (k.tag === 'tr' ? t.push(k.kids.filter((c) => c.tag).map(say)) : tr(k))); })(n); return grid(t, w, !!find(n, (x) => x.tag === 'thead')); }
    if (n.tag === 'h3') { const l = fold(say(n), w); return tight ? l : [...l, '~'.repeat(l.at(-1).length)]; }
    if (n.tag === 'blockquote') return inside(n, w - 2).map((l) => `> ${l}`.trimEnd());
    if (n.tag === 'cite') return fold(`— ${say(n)}`, w);
    if (is(n, /pill-row|mste-palette( row2)?$/)) return fold(parts(n).map(say).join(' · '), w);
    if (is(n, /^md-flow$/)) return fold(n.kids.map((k) => find(k, (x) => x.tag === 'h3')).filter(Boolean).map(say).join(' → '), w);
    const r = rows(n);
    if (r) return grid(r.map((c) => c.map(say)), w);
    if (is(n, /^stack-diagram/)) return inside(n, w, true);
    if (/^[uo]l$/.test(n.tag)) {
      const items = n.kids.filter((k) => k.tag === 'li' && !gone(k)).map((k, i) => { const dot = n.tag === 'ol' ? `${i + 1}. ` : '- '; return indent(inside(k, w - dot.length, true), dot, ' '.repeat(dot.length)); });
      if (items.length > 20) return fold(n.kids.filter((k) => k.tag).map(say).join(', '), w);
      return items.some((l) => l.length > 3) ? join(items) : items.flat();
    }
    return inside(n, w);
  }
  return inside({ tag: 'div', kids: nodes }, width);
}
