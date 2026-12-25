// demos/mste.js — mste itself, to type in: at the top of /mste/, and as the editor of the
// practice terminal on /resources/learn-linux/.
//
// Editor is the class in mste.py, method by method; where curses waits for a
// key, this yields. tools/site/mste-check.mjs plays the same random keys to
// both and compares every screen.
//
// A key is the character it types, or its name: enter, tab, esc, backspace,
// delete, up, down, left, right, home, end, pgup, pgdn, ctrl-a, …

(() => {
  const VERSION = '0.4.0', TAB_SIZE = 4, UNDO_LIMIT = 200;
  const KEYS = '^S Save  ^X Quit  ^Z Undo  ^Y Redo  ^A SelAll  ^K Cut  ^U Paste  ^W Search  ^G Help';
  const HELP = ['mste help', '', 'Movement:  Arrows, PgUp, PgDn, Home, End', 'Edit:      Type to insert, Backspace/Delete to remove, Enter for newline', 'Ctrl-S     Save', 'Ctrl-O     Save As', 'Ctrl-X     Quit', 'Ctrl-K     Cut current line (or selection)', 'Ctrl-U     Paste cut text', 'Ctrl-A     Select all', 'Ctrl-Z     Undo', 'Ctrl-Y     Redo', 'Ctrl-W     Search', 'Ctrl-G     This help', '', 'Press any key to return...'];
  const upTo = (s, n) => [...s].slice(0, n).join(''); // characters, as Python counts them
  const printable = (key) => /^(?: |[^\p{C}\p{Z}])$/u.test(key); // str.isprintable()
  const center = (s, width) => { const pad = Math.max(0, width - [...s].length), left = (pad >> 1) + (pad & width & 1); return ' '.repeat(left) + s + ' '.repeat(pad - left); }; // str.center()

  class Editor {
    // disk: read(name) gives a file's text, or null if there is none, and write(name, text) keeps it.
    // Either may throw what Python would say. size: () => [lines, columns] of the terminal
    constructor(disk, filename, size) {
      Object.assign(this, { disk, filename, size, lines: [[]], cy: 0, cx: 0, rowOff: 0, colOff: 0, dirty: false, status: '', cutBuffer: [], quit: false, anchor: null, undos: [], redos: [], lastEdit: null });
      try {
        const text = filename ? disk.read(filename) : null;
        if (text == null) return;
        this.lines = text.split('\n').map((l) => [...l]); // a line is a list of characters
        this.status = `Read "${filename}" (${this.lines.length} lines)`;
      } catch (e) { this.status = `Error reading ${filename}: ${e.message}`; }
    }

    *save(path) {
      path ||= this.filename;
      if (!path) {
        path = yield* this.prompt('File Name to Write: ');
        if (!path) { this.status = 'Save cancelled'; return false; }
        this.filename = path;
      }
      try { this.disk.write(path, this.lines.map((l) => l.join('')).join('\n')); } catch (e) { this.status = `Error saving: ${e.message}`; return false; }
      this.dirty = false;
      this.status = `Wrote ${this.lines.length} lines to "${path}"`;
      return true;
    }

    /* selection: from the anchor to the cursor */
    bounds() {
      const here = [this.cy, this.cx], d = this.anchor && (this.anchor[0] - here[0] || this.anchor[1] - here[1]);
      return !d ? null : d < 0 ? [this.anchor, here] : [here, this.anchor];
    }
    remove([[sy, sx], [ey, ex]]) {
      this.lines.splice(sy, ey - sy + 1, [...this.lines[sy].slice(0, sx), ...this.lines[ey].slice(ex)]);
      [this.cy, this.cx, this.dirty] = [sy, sx, true];
    }
    deleteSelection() {
      const b = this.bounds();
      if (!b) return false;
      this.pushUndo('replace');
      this.remove(b);
      this.anchor = null;
      return true;
    }
    selectAll() {
      this.anchor = [0, 0];
      this.cy = this.lines.length - 1;
      this.cx = this.lines[this.cy].length;
      this.status = 'Selected all';
    }

    /* undo: letters typed in a row are one step, and so is what is typed over a selection */
    snapshot() { return [[...this.lines], this.cy, this.cx, this.dirty]; }
    pushUndo(kind) {
      const joins = this.undos.length && ((kind === this.lastEdit && ['type', 'backspace', 'delete'].includes(kind)) || this.lastEdit === 'replace');
      if (!joins && this.undos.push(this.snapshot()) > UNDO_LIMIT) this.undos.shift();
      this.redos = [];
      this.lastEdit = kind;
    }
    step(from, to, word) {
      if (!from.length) { this.status = `Nothing to ${word.toLowerCase()}`; return; }
      to.push(this.snapshot());
      const [lines, cy, cx, dirty] = from.pop();
      Object.assign(this, { lines: [...lines], cy, cx, dirty, anchor: null, lastEdit: null, status: word });
    }

    /* what is on the screen until the next key */
    draw() {
      const [h, w] = this.size(), gutter = String(this.lines.length).length + 1, wide = Math.max(1, w - gutter - 1), sel = this.bounds(), { cy, cx, colOff } = this;
      if (cy < this.rowOff) this.rowOff = cy; // scroll()
      if (cy >= this.rowOff + h - 3) this.rowOff = cy - (h - 3) + 1;
      if (cx < colOff) this.colOff = cx;
      if (cx >= colOff + wide) this.colOff = cx - wide + 1;
      const from = this.colOff, name = ` mste ${VERSION} `;
      const rows = Array.from({ length: h - 3 }, (_, r) => {
        const y = this.rowOff + r, line = this.lines[y];
        if (!line) return null;
        const row = { n: `${String(y + 1).padStart(gutter - 1)} `, now: y === cy, text: line.slice(from, from + wide).join('') };
        if (sel && y >= sel[0][0] && y <= sel[1][0]) { // one more than the line has: its end is selected too
          const a = Math.max(y === sel[0][0] ? sel[0][1] : 0, from), b = Math.min(y === sel[1][0] ? sel[1][1] : line.length + 1, from + wide);
          if (b > a) row.sel = [a - from, b - from];
        }
        return row;
      });
      this.shown = {
        title: upTo(name + center(` File: ${this.filename || '[New File]'}${this.dirty ? ' [Modified]' : ''} `, w - name.length - 1), w - 1),
        rows, status: upTo(this.status || `Ln ${cy + 1}, Col ${cx + 1}`, w - 1), says: this.status, cursor: [1 + cy - this.rowOff, gutter + cx - from],
      };
      this.status = ''; // it is said once
    }

    /* editing */
    insert(ch) {
      this.pushUndo('type');
      const line = this.lines[this.cy];
      this.lines[this.cy] = [...line.slice(0, this.cx), ch, ...line.slice(this.cx++)];
      this.dirty = true;
    }
    newline() {
      this.pushUndo('newline');
      const line = this.lines[this.cy];
      this.lines.splice(this.cy++, 1, line.slice(0, this.cx), line.slice(this.cx));
      this.cx = 0;
      this.dirty = true;
    }
    backspace() {
      const { cy, cx, lines } = this;
      if (!cx && !cy) return;
      this.pushUndo('backspace');
      this.remove(cx ? [[cy, cx - 1], [cy, cx]] : [[cy - 1, lines[cy - 1].length], [cy, 0]]);
    }
    delete() {
      const { cy, cx, lines } = this, atEnd = cx >= lines[cy].length;
      if (atEnd && cy >= lines.length - 1) return;
      this.pushUndo('delete');
      this.remove([[cy, cx], atEnd ? [cy + 1, 0] : [cy, cx + 1]]);
    }
    cut() {
      const b = this.bounds();
      this.pushUndo('cut');
      if (b) {
        const [[sy, sx], [ey, ex]] = b, all = this.lines.slice(sy, ey + 1);
        this.cutBuffer = all.map((l, i) => l.slice(i ? 0 : sx, i === all.length - 1 ? ex : undefined));
        this.remove(b);
        this.anchor = null;
        this.status = `Cut ${this.cutBuffer.length} line(s)`;
        return;
      }
      this.cutBuffer = this.lines.splice(this.cy, 1);
      if (!this.lines.length) this.lines.push([]);
      this.cy = Math.min(this.cy, this.lines.length - 1);
      this.cx = 0;
      this.dirty = true;
      this.status = 'Cut 1 line';
    }
    paste() {
      if (!this.cutBuffer.length) { this.status = 'Nothing to paste'; return; }
      this.pushUndo('paste');
      this.lines.splice(this.cy, 0, ...this.cutBuffer);
      this.cy += this.cutBuffer.length;
      this.cx = 0;
      this.dirty = true;
    }

    /* questions in the status line */
    *prompt(question, initial = '') {
      const said = [...initial], [h, w] = this.size();
      let pos = said.length;
      for (;;) {
        this.shown = { ...this.shown, status: upTo(question + said.join(''), w - 1), says: question, cursor: [h - 2, Math.min(question.length + pos, w - 1)], asking: [said.join(''), said.slice(0, pos).join('').length] };
        const key = yield;
        if (key === 'enter') return said.join('');
        if (key === 'esc') return '';
        if (key === 'backspace') { if (pos) said.splice(--pos, 1); } else if (key === 'left') pos = Math.max(0, pos - 1);
        else if (key === 'right') pos = Math.min(said.length, pos + 1);
        else if (printable(key)) said.splice(pos++, 0, key);
      }
    }
    *mayQuit() {
      if (!this.dirty) return true;
      const answer = (yield* this.prompt('Save modified buffer? (y/n): ')).trim().toLowerCase();
      return answer.startsWith('y') ? yield* this.save() : answer.startsWith('n');
    }
    *search() {
      const query = yield* this.prompt('Search: ');
      if (!query) return;
      for (let i = 0; i < this.lines.length; i++) { // from the cursor on, and round again from the top
        const row = (this.cy + i) % this.lines.length, line = this.lines[row], skip = i ? '' : line.slice(0, this.cx + 1).join('');
        const at = line.join('').indexOf(query, skip.length);
        if (at < 0) continue;
        this.cy = row;
        this.cx = [...line.join('').slice(0, at)].length;
        this.status = `Found "${query}"`;
        return;
      }
      this.status = `"${query}" not found`;
    }

    *press(key) {
      const { cy, cx, lines } = this, line = lines[cy], page = this.size()[0] - 3;
      const move = (y, x) => { this.cy = y; this.cx = Math.min(x, lines[y].length); this.anchor = null; this.lastEdit = null; };
      switch (key) {
        case 'ctrl-a': return this.selectAll();
        case 'ctrl-z': return this.step(this.undos, this.redos, 'Undo');
        case 'ctrl-y': return this.step(this.redos, this.undos, 'Redo');
        case 'ctrl-x': this.quit = yield* this.mayQuit(); return;
        case 'ctrl-s': return void (yield* this.save());
        case 'ctrl-o': {
          const name = yield* this.prompt('File Name to Write: ', this.filename || '');
          if (name) { yield* this.save(name); this.filename = name; }
          return;
        }
        case 'ctrl-k': return this.cut();
        case 'ctrl-u': this.deleteSelection(); return this.paste();
        case 'ctrl-w': this.anchor = null; return yield* this.search();
        case 'ctrl-g': this.shown = { help: HELP }; yield; return;
        case 'enter': this.deleteSelection(); return this.newline();
        case 'tab': this.deleteSelection(); for (let i = 0; i < TAB_SIZE; i++) this.insert(' '); return;
        case 'backspace': if (!this.deleteSelection()) this.backspace(); return;
        case 'delete': if (!this.deleteSelection()) this.delete(); return;
        case 'esc': this.anchor = null; return;
        case 'up': if (cy) move(cy - 1, cx); return;
        case 'down': if (cy < lines.length - 1) move(cy + 1, cx); return;
        case 'left': return cx ? move(cy, cx - 1) : move(Math.max(0, cy - 1), cy ? Infinity : 0);
        case 'right': return cx < line.length ? move(cy, cx + 1) : cy < lines.length - 1 ? move(cy + 1, 0) : move(cy, cx);
        case 'home': return move(cy, 0);
        case 'end': return move(cy, Infinity);
        case 'pgup': return move(Math.max(0, cy - page), cx);
        case 'pgdn': return move(Math.min(lines.length - 1, cy + page), cx);
        default: if (printable(key)) { this.deleteSelection(); this.insert(key); }
      }
    }
    *run() {
      while (!this.quit) {
        this.draw();
        yield* this.press(yield);
      }
    }
  }
  // a disk without folders. files: what is on it, by name
  const shelf = (files) => ({
    read: (name) => files[name] ?? null,
    write(name, text) { if (name.includes('/')) throw new Error(`[Errno 2] No such file or directory: '${name}'`); files[name] = text; },
  });
  globalThis.mste = { VERSION, KEYS, Editor, shelf, frame, live };
  if (!globalThis.document) return; // for the check

  /* ---------- on a page ---------- */
  function make(tag, className = '', text = '') { return Object.assign(document.createElement(tag), { className, textContent: text }); }
  function frame() { // the editor's screen, as /mste/ has it in its HTML
    const mock = make('div', 'mste-editor mste-live'), body = make('div', 'tm-body'), title = make('div', 'mste-ed-title'), help = make('div', 'mste-ed-help');
    title.append(make('span', '', `mste ${VERSION}`), make('span'));
    help.append(...KEYS.split('  ').map((k) => make('span', '', k)));
    body.append(title, make('div', 'mste-ed-pane'), make('div', 'mste-ed-status'), help);
    mock.append(body);
    return mock;
  }

  // The screen becomes the program. Over its lines lies a see-through text box that holds the same
  // text. So every kind of keyboard, a click, the clipboard and a screen reader work as they do
  // anywhere, and whatever changes in it is played to the editor as keys.
  //   open(was)      gives the Editor to show: at the start, and again after was was closed
  //   fill           as many lines as mock has room for, and not 13: the help just fits on those
  //   pressed(keys)  hears of the keys, and blurred() of the focus going
  //   left()         it was closed, and that is the end of it here. Without it, Enter opens it again
  //   drawn(ed, closed)  hears of every new screen
  function live(mock, { open, fill, pressed, blurred, left, drawn, signal }) {
    const body = mock.querySelector('.tm-body'), [title, pane, status, help] = body.children, file = title.lastElementChild, hint = mock.querySelector('.mste-hint');
    const field = Object.assign(make('textarea', 'mste-field'), { autocomplete: 'off', autocapitalize: 'off', spellcheck: false, wrap: 'off', maxLength: 50000 });
    const over = make('div', 'mste-over'), screen = make('div', 'mste-screen'), says = make('span', 'visually-hidden');
    const touch = matchMedia('(pointer: coarse)').matches, end = new AbortController(), till = { signal: end.signal };
    let columns = 80, lines = 13, cell = 8, tall = 19, ed, run, closed = false, touched = false;

    field.setAttribute('autocorrect', 'off');
    field.setAttribute('aria-label', 'mste, a text editor. Escape leaves it');
    says.setAttribute('role', 'status');
    pane.setAttribute('aria-hidden', 'true'); // the box has the same text
    mock.removeAttribute('role');
    mock.removeAttribute('aria-label');
    over.append(field);
    pane.after(over);
    body.append(screen, says);
    if (hint) hint.hidden = false;
    help.replaceChildren(...[...help.children].map((was) => {
      const b = make('button', '', was.textContent), key = `ctrl-${was.textContent[1].toLowerCase()}`;
      b.type = 'button';
      b.tabIndex = -1; // Ctrl and the letter do the same in the box, so Tab needn't stop at all nine
      if (was.dataset.dust) b.dataset.dust = was.dataset.dust;
      b.addEventListener('click', () => { press([key]); if (!end.signal.aborted && (ed.shown.asking || !touch)) field.focus({ preventScroll: true }); });
      return b;
    }));
    help.addEventListener('mousedown', (e) => e.preventDefault()); // the box keeps the focus

    function start() {
      ed = open(ed);
      ed.size = () => [lines + 3, columns];
      closed = false;
      if (ed.going) { run = ed.going; if (editing()) again(); } else { run = ed.going = ed.run(); run.next(); } // it may have been open before, on a page you left
    }
    function again() { ed.status = ed.shown.says; ed.draw(); } // for another size: no key was pressed
    function press(keys) {
      for (const key of keys) {
        if (!closed) closed = run.next(key).done;
        else if (key === 'enter') start();
        if (closed && left) { stop(); left(); return; }
      }
      touched = true;
      draw();
      pressed?.(keys);
    }
    function stop() {
      arm(false);
      end.abort();
      sizes.disconnect();
    }

    /* what is on the screen */
    function letters(text, cursor, sel) { // letters that look the same share a piece
      const chars = [...text], pieces = [];
      while (chars.length < Math.max(cursor + 1 || 0, sel?.[1] || 0)) chars.push(' ');
      let last;
      chars.forEach((c, i) => {
        const kind = [i === cursor && 'mste-cursor', sel && i >= sel[0] && i < sel[1] && 'mste-on'].filter(Boolean).join(' ');
        if (kind !== last) pieces.push(kind ? make('span', kind) : document.createTextNode(''));
        pieces.at(-1).textContent += c;
        last = kind;
      });
      return pieces;
    }
    function draw() {
      const { title: top, rows, status: line, says: aloud, cursor: [y, x] = [], asking, help: page } = ed.shown;
      body.classList.toggle('is-covered', closed || !!page);
      if (closed) screen.replaceChildren(make('span', 'tm-prompt', '$'), ` mste ${ed.filename || ''}`, make('span', 'mste-cursor', ' '));
      else if (page) screen.textContent = page.join('\n');
      else {
        const gutter = rows[0].n.length;
        file.textContent = top.slice(` mste ${VERSION} `.length).trim();
        body.style.setProperty('--gutter', `${gutter}ch`);
        pane.replaceChildren(...rows.map((r, i) => {
          const el = make('div', `mste-ed-row${r?.now ? ' mste-ed-active' : ''}`), text = make('span');
          if (r) text.append(...letters(r.text, asking || y !== i + 1 ? undefined : x - gutter, r.sel));
          el.append(make('span', 'mste-ed-ln', r?.n.trim()), text);
          return el;
        }));
        status.replaceChildren(...letters(line, asking ? x : undefined));
      }
      const news = closed ? 'mste is closed. Enter opens it again' : page ? page.join('\n') : aloud;
      if (news !== says.textContent) says.textContent = news; // or Firefox has it read out again at every letter
      tell();
      mirror();
      drawn?.(ed, closed);
    }
    function tell() {
      const inside = document.activeElement === field;
      hint?.replaceChildren(...(closed ? [`${touch ? 'tap' : 'Enter'} opens it again`] : inside && !touch ? ['Esc leaves'] : [make('b', '', 'live'), ` · ${touch ? 'tap' : 'click'} and type`]));
    }

    /* the box, and where in its text something is */
    const flat = (y = ed.lines.length, x = 0) => ed.lines.slice(0, y + 1).map((l, i) => (i === y ? l.slice(0, x) : l).join('')).join('\n');
    const here = () => { // what the box should hold and what of it should be selected
      if (closed || ed.shown.help) return ['', 0, 0];
      if (ed.shown.asking) { const [said, at] = ed.shown.asking; return [said, at, at]; }
      const b = ed.bounds() || [[ed.cy, ed.cx], [ed.cy, ed.cx]];
      return [flat(), flat(...b[0]).length, flat(...b[1]).length];
    };
    let composing = false, pointing = false;
    function mirror() {
      if (composing) return;
      const [text, from, to] = here();
      if (field.value !== text) field.value = text;
      if (document.activeElement !== field) return; // in Safari this would take the focus
      if (!pointing && (field.selectionStart !== from || field.selectionEnd !== to)) field.setSelectionRange(from, to, ed.anchor && from !== to && flat(...ed.anchor).length === to ? 'backward' : 'forward');
      if (ed.shown.asking || pointing) return;
      field.scrollTop = ed.rowOff * tall;
      field.scrollLeft = ed.colOff * cell;
    }
    // the cursor to a place in the text; with another one, what is between them is selected
    function go(n, from = n, text = field.value) {
      const at = (n) => { const before = text.slice(0, n).split('\n'); return [before.length - 1, [...before.at(-1)].length]; };
      [ed.cy, ed.cx] = at(n);
      ed.anchor = from === n ? null : at(from);
      ed.lastEdit = null;
    }
    const editing = () => !closed && !ed.shown.help && !ed.shown.asking;
    function click(y, x) { // on line y of the screen, letter x of the text there
      if (closed) press(['enter']); else if (ed.shown.help) press(['esc']);
      else if (editing()) {
        ed.cy = Math.min(ed.lines.length - 1, ed.rowOff + y);
        ed.cx = Math.max(0, Math.min(ed.lines[ed.cy].length, x));
        ed.anchor = ed.lastEdit = null;
        ed.draw();
        draw();
      }
    }
    function enter() { field.focus({ preventScroll: true }); passing = false; }
    field.addEventListener('input', () => {
      const [was, from, to] = here(), now = field.value;
      if (now === was) return;
      // what stood from a to b is now something else: the selection, or else whatever differs
      let a = from, b = to;
      if (!(now.length >= was.length - to + from && now.startsWith(was.slice(0, from)) && now.endsWith(was.slice(to)))) {
        for (a = 0; a < Math.min(was.length, now.length) && was[a] === now[a];) a++;
        for (b = was.length; b > a && now.length - was.length + b > a && was[b - 1] === now[now.length - was.length + b - 1];) b--;
      }
      const typed = [...now.slice(a, now.length - was.length + b)].map((c) => ({ '\n': 'enter', '\t': 'tab' })[c] || c), gone = [...was.slice(a, b)].map(() => 'backspace');
      if (a === from && b === to) press(typed.length ? typed : gone.slice(0, 1));
      else {
        if (editing() && b !== to) go(b, b, was);
        press([...gone, ...typed]);
      }
    });
    field.addEventListener('compositionstart', () => { composing = true; });
    field.addEventListener('compositionend', () => { composing = false; mirror(); });
    field.addEventListener('beforeinput', (e) => { if (/^history/.test(e.inputType)) { e.preventDefault(); press([e.inputType === 'historyUndo' ? 'ctrl-z' : 'ctrl-y']); } }); // from a menu, or Cmd+Z
    function follow() { // the cursor was moved in the box: by a click, dragging, or a phone's handles
      if (document.activeElement !== field || composing) return;
      const [, from, to] = here(), { selectionStart: a, selectionEnd: b, selectionDirection: d } = field;
      if (a === from && b === to) return;
      if (!editing()) { mirror(); return; }
      if (d === 'backward') go(a, b); else go(b, a);
      passing = false;
      ed.draw();
      draw();
    }
    document.addEventListener('selectionchange', follow, till);

    /* keys. The letters come from the box */
    const NAMES = { Enter: 'enter', Tab: 'tab', Escape: 'esc', Backspace: 'backspace', Delete: 'delete', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'home', End: 'end', PageUp: 'pgup', PageDown: 'pgdn' };
    let passing = false; // Tab brought you here and nothing was typed yet: another Tab goes on
    field.addEventListener('keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      const ctrl = e.ctrlKey && !e.altKey && !e.metaKey, at = window.Desk?.keyOf(e) ?? e.key, letter = ctrl && !e.shiftKey && /^[azyxsokuwg]$/i.test(at) && `ctrl-${at.toLowerCase()}`, key = letter || (!e.ctrlKey && !e.altKey && !e.metaKey && NAMES[e.key]);
      arm(ctrl);
      if (key === 'tab' && (e.shiftKey || passing || closed)) return;
      if (key === 'esc' && (closed || (editing() && !ed.anchor))) { e.stopPropagation(); field.blur(); return; }
      if (e.key !== 'Shift') passing = false;
      if (ed.shown.help && !closed && !key && e.key.length === 1) { e.preventDefault(); press(['esc']); return; } // any key
      if (!key) return;
      e.preventDefault();
      e.stopPropagation(); // Ctrl+K is the site's search
      press([key]);
    });
    // A browser keeps Ctrl+W for itself and closes the tab. While Ctrl is down and something here isn't
    // saved it asks first, and if you stay you get the search you wanted
    const ask = (e) => { e.preventDefault(); setTimeout(() => { arm(false); if (editing()) press(['ctrl-w']); }, 300); };
    const arm = (on) => window[on && touched && ed.dirty && !closed ? 'addEventListener' : 'removeEventListener']('beforeunload', ask);
    field.addEventListener('keyup', (e) => { if (e.key === 'Control') arm(false); });

    /* coming and going */
    field.addEventListener('pointerdown', () => { pointing = true; });
    for (const up of ['pointerup', 'pointercancel']) addEventListener(up, () => { if (pointing) { follow(); pointing = passing = false; mirror(); } }, till);
    field.addEventListener('focus', () => { passing = !pointing; mock.classList.add('is-in'); mock.classList.remove('is-left'); tell(); mirror(); });
    field.addEventListener('blur', () => { arm(false); composing = false; blurred?.(); mock.classList.remove('is-in'); mock.classList.add('is-left'); tell(); });
    body.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (closed) press(['enter']); else if (ed.shown.help) press(['esc']);
      field.focus({ preventScroll: true });
    });
    signal?.addEventListener('abort', stop, till);

    // as many columns as there is room for, and lines if it fills its place
    function fit() {
      if (!mock.clientHeight) return; // not to be seen just now
      const probe = make('span', '', '0'.repeat(50)), scale = parseFloat(getComputedStyle(body).fontSize) / parseFloat(getComputedStyle(field).fontSize);
      const z = mock.getBoundingClientRect().width / mock.offsetWidth, high = (el) => el.getBoundingClientRect().height / z; // z: a very big window is zoomed in, and the rest counts in the page's own pixels
      probe.style.position = 'absolute';
      body.append(probe);
      const wide = probe.getBoundingClientRect().width / 50 / z;
      probe.remove();
      cell = wide / scale;
      tall = parseFloat(getComputedStyle(field).lineHeight);
      over.style.setProperty('--k', scale);
      const n = Math.max(24, Math.floor(over.parentElement.clientWidth / wide - 2 * parseFloat(getComputedStyle(status).paddingLeft) / wide)) + 1; // the last one stays empty
      const m = fill ? Math.max(3, Math.floor((mock.clientHeight - high(help)) / high(title) + 0.01) - 2) : 13;
      if (n === columns && m === lines) return;
      [columns, lines] = [n, m];
      mock.style.setProperty('--lines', m);
      if (editing()) { again(); draw(); }
    }
    start();
    const sizes = new ResizeObserver(fit);
    sizes.observe(body);
    document.fonts?.ready.then(() => { if (!end.signal.aborted) fit(); });
    fit();
    draw();
    return { get ed() { return ed; }, field, press, click, enter };
  }

  /* ---------- on /mste/ ---------- */
  // the same file as in the picture there, the same place in it. Its last : was only just typed and isn't saved yet
  const { Desk = {}, Dust } = window, page = Desk.page?.el || document, mock = page.querySelector('.mste-live'), signal = Desk.page?.signal;
  if (!mock) return;
  const text = [...mock.querySelectorAll('.mste-ed-row')].map((r) => r.lastElementChild.textContent.trimEnd()), touch = matchMedia('(pointer: coarse)').matches;
  text[6] = text[6].slice(0, -1);
  const disk = shelf({ 'hello.py': text.join('\n') });
  let name = '', held = 0, waiting = 0, mine = null, trying = false;

  /* The dust beside it is the same screen, a little narrower (dust/curses.js) */
  const COLUMNS = 54;
  function seen(ed, closed) {
    const { shown } = ed, screen = { cols: COLUMNS, rows: Array(13).fill(null) }, cut = (line) => upTo(line, COLUMNS - 1), long = (line) => [...line].length;
    if (closed) { const line = cut(`$ mste ${ed.filename || ''}`); return { ...screen, lines: [line], cursor: [0, long(line)] }; }
    if (shown.help) return { ...screen, lines: shown.help.map(cut) };
    const twin = Object.assign(Object.create(Editor.prototype), ed, { size: () => [16, COLUMNS], colOff: 0, status: shown.says });
    twin.draw();
    Object.assign(screen, twin.shown, { from: twin.colOff });
    const [said, at] = shown.asking || [], found = !shown.asking && /^Found "(.*)"$/s.exec(shown.says), [y, x] = screen.cursor;
    if (shown.asking) Object.assign(screen, { status: cut(shown.says + said), cursor: [14, Math.min(COLUMNS - 1, long(shown.says + said.slice(0, at)))] });
    if (found) screen.hit = [y, x, x + long(found[1])];
    return screen;
  }
  function show(screen) { Desk.mste.screen = screen; Dust?.settle?.(); }
  function light(names, ms) { // for a moment
    clearTimeout(held);
    held = names ? setTimeout(light, ms) : 0;
    Dust?.hold?.(names || null);
  }
  Desk.mste ||= {};
  const it = live(mock, {
    signal,
    open(was) {
      name = was?.filename || name || 'hello.py';
      const ed = new Editor(disk, name);
      if (!was) { Object.assign(ed, { cy: 6, cx: text[6].length, status: '' }); ed.insert(':'); ed.lastEdit = null; }
      return ed;
    },
    drawn(ed, closed) { clearTimeout(waiting); trying = false; show(mine = seen(ed, closed)); },
    pressed(keys) { // its two letters in the dust light up, and so does what was found
      const letter = keys.length === 1 && /^ctrl-([sxzyakuwg])$/.exec(keys[0]);
      if (touch) return;
      if (mine.hit) light(['cursor', 'hit'], 1400); else if (letter) light([`key-${letter[1]}`], 650);
    },
  });
  // a click in the dust is one in here: in the text, or on a key
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function come() {
    if (touch) return; // it would open the keyboard
    it.enter();
    const { top, bottom } = mock.getBoundingClientRect();
    if (top < 60 || bottom > innerHeight) mock.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  }
  Desk.mste.to = (y, x) => { it.click(y - 1, x - (mine.rows[0]?.n.length || 0) + (mine.from || 0)); come(); };
  Desk.mste.press = (key) => { it.press([key]); come(); };

  /* The keys in the text do what they say, in the dust: point at one and a copy of your text gets it (data-keys) */
  let over = null, from = 0;
  function tryOut(el) {
    clearTimeout(waiting);
    if (!el) { if (trying) { trying = false; show(mine); } return; }
    const { ed: { lines, undos, redos } } = it, keys = el.dataset.keys.split(' ');
    const ed = Object.assign(Object.create(Editor.prototype), it.ed, { disk: shelf({}), lines: [...lines], undos: [...undos], redos: [...redos], quit: false }), run = ed.run();
    trying = true;
    run.next();
    (function next() {
      const key = keys.shift(), { done } = run.next(key);
      show(seen(ed, done));
      if (keys.length && !done) waiting = setTimeout(next, key.length > 1 ? 700 : 140);
    })();
  }
  const finger = (e) => (e.pointerType ? e.pointerType === 'touch' : matchMedia('(hover: none)').matches);
  function point(el, wait) {
    if (el === over) return;
    over = el;
    clearTimeout(waiting);
    waiting = setTimeout(tryOut, wait, el);
  }
  for (const by of ['pointerover', 'pointermove']) page.addEventListener(by, (e) => { // it takes a move to begin: the page may only be scrolling along under the pointer
    const el = e.target.closest('[data-keys]');
    if (e.pointerType !== 'touch' && el !== over) point(by === 'pointermove' ? el : null, 150);
  }, { passive: true, signal });
  page.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') point(null, 150); }, { signal });
  addEventListener('click', (e) => { if (finger(e)) { const el = e.target.closest?.('[data-keys]'); from = scrollY; point(el === over ? null : el, 0); } }, { signal });
  addEventListener('scroll', () => { if (touch && over && Math.abs(scrollY - from) > 30) point(null, 0); }, { passive: true, signal });

  signal?.addEventListener('abort', () => { clearTimeout(waiting); if (held) light(null); Desk.mste = null; Dust?.settle?.(); }); // the page was closed
})();
