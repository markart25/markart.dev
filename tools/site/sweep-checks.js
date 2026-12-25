// tools/site/sweep-checks.js — the checks themselves. This file runs INSIDE
// the page, in every browser engine: sweep.mjs feeds it to Chromium and
// Firefox (Playwright), sweep-webkit.py feeds it to the system's WebKitGTK.
//
// Nothing here says what the right answer is. Each check does something on
// a page (clicks, types, waits) and returns plain data about what it saw;
// the harness then compares the engines with each other. A difference is
// the finding. Keys that start with "_" are timings and other values that
// are expected to differ, so they are printed but never compared. If the part
// of the page a check is about has gone, must() and until() make it fail:
// without that, all engines would agree that there is nothing.
//
// A check is { name, path, width, setup?, run }:
//   path   opened after storage has been cleared (and `setup` run) on /now/
//   width  1440 (desktop) or 390 (phone); the height is fixed by the harness
//   run    async function, called in the page once it has loaded
//
// SWEEP_PAGE() is the generic look at any page, used for the sweep of the
// whole sitemap at both widths.

(() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // waits for something to be true, and gives it back
  const until = async (fn, ms = 8000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { const v = fn(); if (v) return v; }
    throw new Error(`waited ${ms / 1000} s in vain for ${fn}`);
  };
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const must = (s, root) => { const el = $(s, root); if (!el) throw new Error(`nothing on the page matches ${s}`); return el; };
  const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const text = (s, root) => flat($(s, root)?.textContent);
  const fire = (el, name) => el.dispatchEvent(new Event(name, { bubbles: true }));
  const pick = (el, v) => { el.value = v; fire(el, 'input'); fire(el, 'change'); };
  const type = (el, v) => { el.focus(); pick(el, v); };
  const key = (el, k) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  // share of a canvas that is not black, from a copy (works for any context type)
  const inked = (canvas) => {
    try {
      const w = Math.min(canvas.width, 400), h = Math.min(canvas.height, 300);
      if (!w || !h) return 0;
      const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
      const ctx = tmp.getContext('2d'); ctx.drawImage(canvas, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data;
      let on = 0, n = 0;
      for (let i = 0; i < d.length; i += 16) { n++; if (d[i] + d[i + 1] + d[i + 2] > 40) on++; }
      return on / n;
    } catch (e) { return -1; }
  };
  // numbers that change with the clock: one # for each run of digits, so 9m and 10m compare equal
  const digits = (s) => String(s || '').replace(/\d+/g, '#');

  // where a heading breaks into lines, e.g. "hi, i’m / mark ."
  const lineBreaks = (el) => {
    if (!el || !el.getBoundingClientRect().width) return null;
    const range = document.createRange(), rows = new Map();
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walk.nextNode())) for (const m of node.textContent.matchAll(/\S+/g)) {
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      const box = range.getBoundingClientRect();
      if (!box.width) continue;
      const top = Math.round(box.top / 4); // words on one line can sit a pixel or two apart
      rows.set(top, [...(rows.get(top) || []), m[0]]);
    }
    return [...rows.entries()].sort((a, b) => a[0] - b[0]).map((r) => r[1].join(' ')).join(' / ');
  };

  // text boxes and menus with text under 16px. On a touch screen that is a bug:
  // an iPhone zooms the whole page in when one of them is tapped.
  globalThis.SWEEP_FIELDS = () => $$('input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=hidden]), select, textarea')
    .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16)
    .map((e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : e.className ? `.${String(e.className).split(' ')[0]}` : ''} ${parseFloat(getComputedStyle(e).fontSize).toFixed(1)}px`);

  globalThis.SWEEP_PAGE = async () => {
    // wait until the page has stopped building itself (the same number of
    // elements three looks in a row, 6 s at most): a fixed pause once caught
    // Firefox's first page before its activity graph was drawn
    await sleep(700);
    for (let last = -1, calm = 0, end = Date.now() + 6000; Date.now() < end && calm < 3;) {
      const n = document.querySelectorAll('*').length;
      calm = n === last ? calm + 1 : 0;
      last = n;
      await sleep(200);
    }
    const root = document.documentElement;
    const overflow = Math.max(0, root.scrollWidth - innerWidth);
    const wide = overflow
      ? $$('body *').filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.children.length).slice(0, 3)
        .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} ${Math.round(e.getBoundingClientRect().right)}`)
      : [];
    return {
      title: document.title,
      overflow,
      wide,
      h1: lineBreaks($('h1')),
      // one screenful of slack: a count that differs a little is only different wrapping
      els: Math.round(document.querySelectorAll('*').length / 25),
      brokenImages: $$('img').filter((i) => i.getAttribute('src') && i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src')).slice(0, 5),
      demos: $$('figure.demo').map((f) => `${f.id || f.className}${f.hidden ? ' (hidden)' : ''}`),
      blankCanvases: $$('figure.demo:not([hidden]) canvas').filter((c) => c.getBoundingClientRect().top < innerHeight && inked(c) === 0).length,
    };
  };

  globalThis.SWEEP_CHECKS = [
    {
      name: 'home', path: '/?wall=sakura#projects', width: 1440, shot: true,
      run: async () => {
        await sleep(2600);
        const root = document.documentElement, cs = getComputedStyle(root);
        const order = () => $$('a.prow .pr-name').slice(0, 4).map((n) => flat(n.textContent));
        const sort = must('#plist-sort'), before = order();
        const short = $$('.pr-short').filter((s) => s.offsetWidth), cut = short.filter((s) => s.firstChild.scrollWidth > s.firstChild.clientWidth).length; // what each one is, beside its name
        pick(sort, 'commits'); await sleep(1000);
        const sparkWidth = Math.round(must('.pr-spark').getBoundingClientRect().width); // a list sorted by a number shows them, and so does the chosen row
        return {
          bigScreen: root.classList.contains('desk'),
          dust: root.classList.contains('dusted') || root.classList.contains('no-dust'),
          overflow: root.scrollWidth - innerWidth,
          rows: $$('a.prow').length,
          short: short.length, cut,
          sparks: $$('.pr-spark').length,
          sparkWidth,
          wallpaper: window.__wall.current(),
          accent: cs.getPropertyValue('--ac').trim().replace(/\s+/g, ''),
          fonts: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')))].sort(),
          sortOptions: [...sort.options].map((o) => o.value).join(','),
          before, byCommits: order(), tag: text('.prow .pr-tag'),
          sections: $$('section.ws').map((s) => `${s.id}:${Math.round(s.querySelectorAll('*').length / 10)}`),
          bar: $$('.bar-mod').map((b) => digits(flat(b.textContent)).slice(0, 28)),
          clock: /\d\d:\d\d/.test(text('#profile-time')),
        };
      },
    },
    {
      name: 'home-since', path: '/?wall=sakura#projects', width: 1440,
      setup: () => { localStorage.setItem('last-visit', '2026-12-14 09:00'); },
      run: async () => {
        await sleep(3400);
        must('.pr-new');
        return {
          since: window.Desk?.since, sinceData: window.Desk?.sinceData,
          notes: $$('.notify').map((n) => flat(n.innerText).slice(0, 160)),
          dots: $$('.pr-new').length,
          stored: digits(localStorage.getItem('last-visit')),
          seenBuild: !!localStorage.getItem('seen-build'),
          label: new Date('2026-12-14T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
        };
      },
    },
    {
      name: 'home-hello-ru', path: '/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(1400);
        const en = must('.hello-lede:not([lang])'), ru = must('.hello-lede[lang=ru]'), title = getComputedStyle(must('.hello-title')), seen = () => [en, ru].map((el) => !!el.getClientRects().length);
        const first = seen(); must('.bio-to[data-bio=ru]').click(); await sleep(300);
        const then = seen(), focus = document.activeElement.dataset.bio, starts = flat(ru.textContent).slice(0, 30); must('.bio-to[data-bio=en]').click(); await sleep(300);
        return {
          first, then, focus, back: seen(), starts, aboutInEnglish: text('#about-heading'),
          letters: /data:image/.test(title.maskImage || title.webkitMaskImage), plain: title.opacity === (document.documentElement.classList.contains('dusted') ? '0' : '1'), // the heading, until the dust has written it
        };
      },
    },
    {
      name: 'home-search', path: '/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(1400);
        must('[data-launch]').click(); await sleep(500);
        const input = must('.launch-input');
        type(input, 'sanitizer');
        const rows = await until(() => $$('.launch-text').length, 6000);
        const first = text('.launch-text').slice(0, 70);
        const tops = {};
        for (const q of ['email', 'light mode', 'homelab', 'compression', 'balckjack', 'xyzzy']) { input.value = q; fire(input, 'input'); await sleep(120); tops[q] = $('.launch-item .li-name')?.textContent ?? 'nothing'; }
        return { tops, rows, first };
      },
    },
    {
      name: 'home-terminal', path: '/?wall=sakura#home', width: 1440,
      run: async () => {
        await sleep(1600);
        const input = must('#term-input'), out = must('#term-out');
        const send = async (cmd, wait = 1000) => {
          input.focus(); input.value = cmd; key(input, 'Enter'); await sleep(wait);
          return out.innerText.split('\n').map((l) => l.trim()).filter(Boolean).slice(-2).map((l) => l.slice(0, 80));
        };
        return { grep: await send('grep -c Rust', 1600), sanitizer: await send('grep sanitizer'), whoami: await send('whoami'), log: await send('git log -2'), cal: await send('cal 2 2024'), notcal: await send('cal 13'), typo: await send('hlep') };
      },
    },
    {
      name: 'home-phone', path: '/?wall=sakura', width: 390, shot: true,
      run: async () => {
        await sleep(2600);
        must('a.prow');
        const root = document.documentElement;
        return {
          bigScreen: root.classList.contains('desk'),
          dust: root.classList.contains('dusted') || root.classList.contains('no-dust'),
          overflow: root.scrollWidth - innerWidth,
          rows: $$('a.prow').length,
          _screens: Math.round(root.scrollHeight / innerHeight),
        };
      },
    },
    {
      name: 'wallpapers-export', path: '/wallpapers/?wall=sakura', width: 1440, shot: true,
      run: async () => {
        const n = await until(() => $$('.wg-item').length >= 10 && $$('.wg-item').length);
        await sleep(900);
        $$('.wg-export')[3].click();
        const dlg = await until(() => $('dialog.wg-dialog[open]'), 5000);
        const code = () => $('.wgd-code', dlg).textContent.split('\n');
        const kitty = code().slice(3, 6);
        $('[data-fmt=hyprland]', dlg).click(); await sleep(200);
        const hypr = code().slice(3, 5);
        $('[data-fmt=json]', dlg).click(); await sleep(200);
        let json; try { json = JSON.parse($('.wgd-code', dlg).textContent).colors.color8; } catch { json = 'not json'; }
        $('[data-fmt=kitty]', dlg).click(); await sleep(200);
        const r = dlg.getBoundingClientRect();
        return {
          tiles: n, title: text('.wgd-title', dlg), kitty, hypr, json,
          centred: Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 4,
          fits: r.top >= 0 && r.bottom <= innerHeight + 1,
          thumbs: $$('.wg-item img').filter((i) => i.complete && i.naturalWidth > 0).length > 3,
        };
      },
    },
    {
      name: 'wallpapers-export-phone', path: '/wallpapers/?wall=sakura', width: 390, shot: true,
      run: async () => {
        await until(() => $$('.wg-item').length >= 10);
        await sleep(900);
        must('.wg-export').click();
        const dlg = await until(() => $('dialog.wg-dialog[open]'), 5000);
        const r = dlg.getBoundingClientRect();
        return { fitsWidth: r.left >= 0 && r.right <= innerWidth + 1, fitsHeight: r.top >= 0 && r.bottom <= innerHeight + 1, overflow: document.documentElement.scrollWidth - innerWidth };
      },
    },
    {
      name: 'glare', path: '/glare/?wall=sakura', width: 1440, shot: true,
      run: async () => {
        const host = must('#glare-demo'), canvas = must('canvas', host);
        await until(() => canvas.width > 300);
        canvas.scrollIntoView({ block: 'center' });
        await sleep(3200);
        const hud = text('[data-hud]', host);
        const save = must('[data-save="text"]', host);
        save.click(); await sleep(600);
        return {
          drawn: inked(canvas) > 0.01,
          status: text('[data-status]', host).slice(0, 50),
          hud: hud.replace(/[+-]?\d+(\.\d+)?/g, '#').slice(0, 80),
          _fps: (hud.match(/([\d.]+) fps/) || [])[1] || null,
          _grid: (hud.match(/\d+x\d+/) || [])[0] || null,
          _copyWithoutARealClick: flat(save.textContent),
        };
      },
    },
    {
      name: 'vibe', path: '/vibe/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(1400);
        const vb = must('#vibe-builder');
        const q = (k) => $(`[data-${k}]`, vb), cmd = () => q('out').textContent;
        const out = [cmd()];
        type(q('dur'), '1h30m'); pick(q('screen'), 'on'); type(q('battery'), '20'); type(q('warn'), '5m'); out.push(cmd());
        type(q('dur'), 'banana'); out.push(`${cmd()} / ${q('note').textContent}`);
        pick(q('mode'), 'clock'); out.push(cmd());
        pick(q('mode'), 'claude'); type(q('grace'), '2m'); out.push(cmd());
        const os = must('[data-os-pick]');
        return { out, timeInputType: q('time').type, timeValue: q('time').value, os: flat(os.innerText).slice(0, 60), osShown: !os.hidden };
      },
    },
    {
      name: 'vibe-phone', path: '/vibe/?wall=sakura', width: 390, shot: true,
      run: async () => {
        await sleep(1400);
        const vb = must('#vibe-builder');
        vb.scrollIntoView({ block: 'start' });
        await sleep(300);
        const r = vb.getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          builderFits: r.left >= 0 && r.right <= innerWidth + 1,
          fieldsInside: $$('.demo-input, .vb-out', vb).every((e) => e.getBoundingClientRect().right <= innerWidth + 1),
        };
      },
    },
    {
      name: 'stats', path: '/stats/?wall=sakura', width: 1440, shot: true,
      setup: () => { localStorage.setItem('last-visit', '2026-12-14 09:00'); },
      run: async () => {
        await until(() => text('#st-commits') && text('#st-commits') !== '—');
        await sleep(800);
        return {
          numbers: ['contribs', 'commits', 'repos', 'streak'].map((k) => text(`#st-${k}`)),
          deltas: $$('.st-delta').map((e) => e.textContent),
          charts: ['hour', 'dow', 'month', 'lang'].map((k) => $(`#${k}-chart`)?.children.length || 0),
          notes: ['hour', 'dow', 'month'].map((k) => text(`#${k}-note`)),
          repos: $$('#repo-rows tr').length,
          upstream: $$('#upstream-list li').length,
          offline: !must('#stats-offline').hidden,
          updated: digits(text('#st-updated')).slice(0, 40),
        };
      },
    },
    {
      name: 'shannon-model', path: '/research/shannon-entropy/?wall=sakura&text=the+quick+brown+fox+jumps+over+the+lazy+dog', width: 1440,
      run: async () => {
        await sleep(1400);
        const host = must('#model-demo');
        host.scrollIntoView({ block: 'center' });
        const q = (k) => $(`[data-${k}]`, host);
        const t0 = performance.now();
        q('run').click();
        await until(() => /bits out/.test(q('status').textContent), 120000);
        const e = must('#entropy-demo');
        return {
          text: $('textarea', host).value,
          status: q('status').textContent, raw: q('raw').textContent, out: q('out').textContent, bitsPerChar: q('bpc').textContent, _gzipByThisBrowser: q('gzip').textContent,
          hex: q('hex').textContent.slice(0, 70), note: flat(q('note').textContent).slice(0, 80),
          _seconds: ((performance.now() - t0) / 1000).toFixed(1),
          entropyDemo: [must('[data-bars]', e).children.length, text('[data-note]', e).slice(0, 70)],
        };
      },
    },
    {
      name: 'sat', path: '/research/p-vs-np/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(1400);
        const host = must('#sat-demo');
        host.scrollIntoView({ block: 'center' });
        const q = (k) => $(`[data-${k}]`, host), btn = q('run'), sel = q('n');
        const idle = () => /run it/.test(btn.textContent);
        await until(idle, 120000);
        const smallest = [...sel.options].map((o) => o.value).sort((a, b) => a - b)[0];
        sel.value = smallest;
        const t0 = performance.now();
        btn.click();
        await sleep(400);
        await until(idle, 180000);
        return {
          options: [...sel.options].map((o) => o.value).join(','),
          drawn: inked($('canvas', host)) > 0.001,
          count: digits(q('count').textContent), _peak: q('peak').textContent, _half: q('half').textContent,
          timed: /\d ms/.test(q('took').textContent), _took: q('took').textContent,
          _seconds: ((performance.now() - t0) / 1000).toFixed(1), share: !!$('.demo-share', host),
        };
      },
    },
    {
      name: 'nbody', path: '/research/nbody/?wall=sakura&bodies=400', width: 1440,
      run: async () => {
        await sleep(1200);
        const host = must('#nbody-demo');
        host.scrollIntoView({ block: 'center' });
        await sleep(3000);
        const q = (k) => $(`[data-${k}]`, host);
        return { bodies: q('n-out').textContent, pairs: q('pairs').textContent, drawn: inked($('canvas', host)) > 0.0005, measured: /\d/.test(q('ms').textContent), _step: q('ms').textContent, _fps: q('fps').textContent, share: !!$('.demo-share', host) };
      },
    },
    {
      name: 'nbody-stages', path: '/research/nbody/?wall=sakura&stage=4', width: 1440,
      run: async () => {
        await sleep(1200);
        const host = must('#nbody-demo'), figures = () => $$('[data-early] b', host).map((b) => b.textContent), out = {};
        host.scrollIntoView({ block: 'center' });
        await sleep(1500);
        out.fourth = figures()[0]; out.measured = figures().slice(1).every((f) => /\d/.test(f)); out._figures = figures().join(' | ');
        for (const k of [1, 2, 3, 5]) {
          must(`button[data-stage="${k}"]`, host).click();
          await sleep(300);
          out[k] = `${k < 5 ? figures()[0] : text('[data-pairs]', host)}${inked($('canvas', host)) > 0 ? '' : ', nothing drawn'}`.replace(/^\d\.\d, \d\.\d/, 'moving');
        }
        return out;
      },
    },
    {
      name: 'nbody-test', path: '/research/nbody/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(1200);
        const host = must('#nbody-demo');
        host.scrollIntoView({ block: 'center' });
        must('[data-test]', host).click();
        const said = () => host.textContent.match(/(All good|Something is wrong): \d+ of the test.s \d+ checks/)?.[0];
        return { said: await until(said, 20000) };
      },
    },
    {
      name: 'weights', path: '/research/scaling-laws/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(1000);
        const host = must('#weights-demo');
        const slider = $('[data-chars]', host), says = () => text('[data-says]', host), first = says();
        slider.value = slider.max; fire(slider, 'input');
        return { first, last: says(), bars: $$('.demo-bar', host).length };
      },
    },
    {
      name: 'adblock', path: '/pico-adblocker/?wall=sakura&domain=ads.criteo.com', width: 1440,
      run: async () => {
        await sleep(1200);
        const host = must('#ab-demo');
        const input = $('input', host), verdict = () => text('[data-verdict]', host);
        const shared = verdict();
        type(input, 'example.org'); key(input, 'Enter'); await sleep(400);
        const clean = verdict();
        const t = $('[data-try]', host); t.click(); await sleep(400);
        return { shared, clean, tried: `${t.dataset.try} → ${verdict()}`, why: text('[data-why]', host).slice(0, 80), share: !!$('.demo-share', host) };
      },
    },
    {
      name: 'danger', path: '/shellfish/?wall=sakura&cmd=sudo+rm+-rf+%2F', width: 1440,
      run: async () => {
        await sleep(1000);
        const host = must('#sf-demo');
        const input = $('textarea', host), said = () => `${text('[data-verdict]', host)} · ${$$('[data-why] li', host).map((li) => li.textContent).join(' · ')}`;
        const shared = said();
        type(input, "echo 'rm -rf /' && ls"); await sleep(100);
        const quoted = said(), seen = text('[data-seen]', host);
        $$('[data-try]', host)[1].click(); await sleep(100);
        return { shared, quoted, seen, tried: said() };
      },
    },
    {
      name: 'practice', path: '/resources/learn-linux/?wall=sakura', width: 1440,
      run: async () => {
        const host = must('#practice'), input = must('input', host), send = async (s) => { type(input, s); key(input, 'Enter'); await sleep(60); };
        input.focus();
        await until(() => window.practiceShell);
        for (const l of ['whoami', 'ls', 'mkdir -p sandbox/a/b/c', 'cd sandbox/a', 'touch 1 2 3', 'ls -F', "cut -d',' -f3 ~/people.txt | sort | uniq -c", 'find ~ -name "*.txt" | sort', 'cat nowhere', 'echo "$((6 * 7)) $(pwd)" | sed "s/4/forty-/"']) await send(l);
        const said = $$('.pr-out > div', host).map((d) => d.textContent.trimEnd()).join(' | '), prompt = $('.pr-line label', host).textContent;
        type(input, 'cat ~/peo'); key(input, 'Tab');
        const tab = input.value;
        type(input, '');
        const answer = async (s, wanted) => { await send(s); await until(() => wanted.test($('.pr-line label', host).textContent)); }; // on the other machine and back
        await answer('ssh pi', /\? $/); await answer('yes', /password: $/); await answer('raspberry', /pi:~\$ $/); await answer('hostname', /pi:~\$ $/); await answer('exit', /practice:/);
        const pi = $$('.pr-out > div', host).slice(-3).map((d) => d.textContent.trimEnd()).join(' | ');
        $$('.pr-chapters button', host)[5].click(); $$('.pr-numbers button', host)[1].click();
        // the tree in the dust is its disk, and a click on a branch types the way there
        let went = null;
        if (window.Dust?.ok) {
          await until(() => Dust.light(['/home/mark/sandbox/a/b/c']));
          const spots = Array.from({ length: 4000 }, (_, i) => [(i % 80) * 8, 60 + Math.floor(i / 80) * 14]), [clientX, clientY] = await until(() => spots.find((p) => Dust.under(...p) === 'etc'));
          for (const t of ['pointermove', 'pointerdown', 'click']) $('#dust').dispatchEvent(new PointerEvent(t, { bubbles: true, clientX, clientY, pointerType: 'mouse' }));
          await until(() => /etc\$ $/.test($('.pr-line label', host).textContent));
          went = $$('.pr-out > div', host).pop().textContent.trimEnd();
        }
        return { said, prompt, tab, pi, count: text('.pr-count', host), note: text('.pr-note', host), went };
      },
    },
    {
      name: 'blackjack', path: '/?wall=sakura#home', width: 1440,
      run: async () => {
        await sleep(1200);
        const input = $('.term-input'), send = async (s, ms) => { type(input, s); key(input, 'Enter'); await sleep(ms); };
        const before = window.Dust?.info?.()?.scene || 'none';
        await send('blackjack', 200); await send('1', 200); await send('10', 1200);
        const cards = (text('.term-out').match(/PLAYER CARDS/g) || []).length, during = window.Dust?.info?.()?.scene || 'none';
        for (let i = 0; i < 6 && !/keep playing/.test(input.placeholder); i++) await send('2', 200);
        await send('q', 1200);
        return { before, cards, during, after: window.Dust?.info?.()?.scene || 'none', left: /you leave with \d+ chips/.test(text('.term-out')) };
      },
    },
    {
      name: 'fingerprint', path: '/research/anti-fingerprinting/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(3000);
        const host = must('#fp-demo');
        const rows = $$('tr', host).map((tr) => flat(tr.innerText).slice(0, 110));
        return { rows: rows.length, odd: rows.filter((r) => /undefined|NaN|\[object|function /.test(r)), _values: rows.slice(0, 16) };
      },
    },
    ...[['mste', 1440], ['mste', 390], ['blackjack-rust', 1440], ['blackjack-rust', 390]].map(([page, width]) => ({
      name: `recording-${page}${width < 800 ? '-phone' : ''}`, path: `/${page}/?wall=sakura`, width, shot: true,
      run: async () => {
        await sleep(1600);
        const fig = must('figure.tp');
        fig.scrollIntoView({ block: 'center' });
        const screen = $('.tp-screen', fig);
        await until(() => $$(':scope > div', screen).length > 5, 6000);
        $('[data-play]', fig).click();
        await sleep(5000);
        const lines = $$(':scope > div', screen);
        const r = screen.getBoundingClientRect(), fr = fig.getBoundingClientRect();
        const os = must('[data-os-pick]');
        return {
          rows: lines.length,
          playing: lines.filter((d) => d.textContent.trim()).length > 2,
          button: flat($('[data-play]', fig).textContent),
          // the recording is a grid of fixed-width characters: it must not spill out of its box. On a phone it slides
          screenFits: screen.scrollWidth <= Math.ceil(r.width) + 1 || getComputedStyle(screen).overflowX === 'auto',
          figureFits: fr.left >= -1 && fr.right <= innerWidth + 1,
          _fontPx: getComputedStyle(screen).fontSize,
          _rowHeight: lines[0].getBoundingClientRect().height.toFixed(1),
          commits: $$('.clog li').filter((li) => !li.hidden).length,
          showAll: flat($('.clog-more')?.textContent),
          sizeChart: !!$('.clog-size svg'),
          stamp: digits((text('.doc-foot').match(/updated[^·©]*/) || [''])[0]).slice(0, 30),
          os: flat(os.innerText).slice(0, 26), osShown: !os.hidden,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      },
    })),
    {
      name: 'solutions', path: '/solutions/?wall=sakura', width: 1440,
      run: async () => {
        await until(() => $$('details.sol').length, 6000);
        const d = must('details.sol');
        d.open = true; d.dispatchEvent(new Event('toggle'));
        const code = await until(() => { const t = $('.sol-code', d)?.textContent || ''; return t !== 'loading…' && t.length > 20 && t; }, 6000);
        return { n: text('#sol-stats [data-n]'), lines: text('#sol-stats [data-lines]'), sets: text('#sol-stats [data-sets]'), items: $$('details.sol').length, codeLength: code.length };
      },
    },
    {
      name: 'homeserver', path: '/homeserver/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(1800);
        const host = must('#server-demo');
        return { hidden: host.hidden, stats: $$('.demo-stats li', host).map((li) => digits(flat(li.innerText)).slice(0, 46)), note: digits(text('[data-note]', host)).slice(0, 130) };
      },
    },
    {
      name: 'dice-bot', path: '/dice-bot/?wall=sakura', width: 1440,
      run: async () => {
        await sleep(1500);
        const chat = must('#dice-demo');
        const input = $('form input', chat), before = $$('.mc-live > *', chat).length;
        type(input, '!dicesides 1'); $('form', chat).requestSubmit(); await sleep(900);
        return { buttons: $$('button', chat).length, said: $$('.mc-live > *', chat).length > before, last: flat($('.mc-live', chat).innerText).replace(/\d\d:\d\d/g, 'hh:mm').slice(-60) }; // the browsers aren't checked in the same minute
      },
    },
  ];
})();
