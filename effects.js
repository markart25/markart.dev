// effects.js — small things every page shares:
// copy-to-clipboard, the screenshot viewer, back to top, the contact form
// and the Konami easter egg. Loaded once; a page opened in place announces
// itself with a "page" event (desk.js) and gets the same treatment.

(() => {
  const dress = (el, signal) => {
    initCopyToClipboard(el);
    initLightbox(el);
    initBackToTop(el, signal);
    initMailForm(el);
  };
  dress(document.querySelector('main') || document.body, window.Desk?.page?.signal);
  document.addEventListener('page', (e) => dress(e.detail.el, e.detail.signal));
  initKonami();
})();

/* ---------- Copy-to-clipboard ---------- */
function initCopyToClipboard(root) {
  const items = root.querySelectorAll('.js-copy[data-copy]');
  if (!items.length || !navigator.clipboard) return;

  const copyFrom = async (el, e) => {
    const text = el.dataset.copy;
    if (!text) return;
    // Prevent the mailto: navigation when clicking the email row
    if (e) e.preventDefault();
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {}
    const act = ok && el.querySelector('.cr-act'); // said where you pressed as well
    if (act) { act.textContent = 'copied'; clearTimeout(act.t); act.t = setTimeout(() => { act.textContent = 'copy'; }, 2600); }
    window.Desk?.notify?.({ app: 'clipboard', title: ok ? 'copied to clipboard' : 'copy failed', body: ok ? text : '', timeout: 2600 });
  };

  items.forEach(el => {
    el.addEventListener('click', (e) => copyFrom(el, e));
    el.addEventListener('keydown', (e) => {
      if (el.tagName !== 'A' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        copyFrom(el, null);
      }
    });
  });
}

/* ---------- Image lightbox for screenshots ---------- */
let box = null, last = null, back = null, all = []; // the viewer is made once, for the first page that needs it. all: the open page's pictures
function initLightbox(root) {
  const imgs = root.querySelectorAll('.screenshot img, article figure img, .gallery-grid img');
  if (!imgs.length) return;

  const close = () => {
    if (!box?.classList.contains('visible')) return;
    box.classList.remove('visible');
    back?.destroy();
    last?.focus?.({ preventScroll: true });
    last?.scrollIntoView({ block: 'nearest' }); // it may be a few pictures on from the one you opened
  };
  const show = (img) => {
    last = img;
    box.classList.remove('real');
    const big = box.querySelector('img'), about = img.closest('figure')?.querySelector('figcaption')?.textContent.replace(/\s+/g, ' ').trim();
    big.src = img.currentSrc || img.src; // the page may only have its small copy (srcset): the whole one takes its place when it is here
    if (big.src !== img.src) { const whole = new Image(); whole.onload = () => { if (last === img) big.src = whole.src; }; whole.src = img.src; }
    big.alt = img.alt || '';
    box.querySelector('.lb-about').textContent = [all.length > 1 && `${all.indexOf(img) + 1} of ${all.length}`, about].filter(Boolean).join(' · ');
  };
  const step = (by) => show(all[(all.indexOf(last) + by + all.length) % all.length]);
  const open = (img) => {
    if (!box) {
      box = document.createElement('div');
      box.className = 'lightbox';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Image viewer');
      box.innerHTML = '<img alt=""><button class="lb-close" type="button" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="lb-foot"><button class="lb-step" type="button" data-by="-1" aria-label="Previous picture">←</button><p class="lb-about" aria-live="polite"></p><button class="lb-step" type="button" data-by="1" aria-label="Next picture">→</button></div>';
      document.body.appendChild(box);
      const pic = box.querySelector('img');
      // its real size, one of its dots to one of the screen's, if that is bigger than what fits
      const fit = () => { const w = pic.naturalWidth / devicePixelRatio; box.classList.toggle('more', w > pic.clientWidth * 1.15); pic.style.setProperty('--real', `${Math.round(w)}px`); pic.tabIndex = box.classList.contains('more') ? 0 : -1; };
      const look = (e) => { if (box.classList.contains('real')) box.scrollTo((box.scrollWidth - innerWidth) * e.clientX / innerWidth, (box.scrollHeight - innerHeight) * e.clientY / innerHeight); };
      pic.addEventListener('load', fit);
      window.addEventListener('resize', () => { box.classList.remove('real'); fit(); });
      box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') look(e); }); // a finger scrolls it
      let from = null; // a finger pulls the next one in from the side. Not at real size, or zoomed in with two: there it looks around
      box.addEventListener('touchstart', (e) => { from = e.touches.length === 1 && !box.classList.contains('real') && !(window.visualViewport?.scale > 1.05) ? e.touches[0] : null; }, { passive: true });
      box.addEventListener('touchend', (e) => {
        const to = e.changedTouches[0], x = from ? to.clientX - from.clientX : 0;
        if (all.length > 1 && Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(to.clientY - from.clientY)) step(x < 0 ? 1 : -1);
        from = null;
      });
      box.addEventListener('click', e => {
        const by = e.target.closest('.lb-step')?.dataset.by;
        if (by) { step(+by); return; }
        if (e.target !== pic || !box.classList.contains('more')) { close(); return; }
        box.classList.toggle('real');
        look(e);
      });
      pic.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pic.click(); } });
      document.addEventListener('keydown', e => {
        if (!box.classList.contains('visible')) return;
        if (e.key === 'Tab') { // stays among its own buttons, and the picture if it can be bigger
          e.preventDefault();
          const b = [...box.querySelectorAll('img[tabindex="0"], button')].filter((x) => x.getClientRects().length);
          b[(b.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
        }
        const by = { ArrowLeft: -1, ArrowRight: 1, h: -1, l: 1 }[e.key];
        if (by && all.length > 1 && !box.classList.contains('real') && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); step(by); } // at real size the arrows move around the picture
        if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); }
      }, true);
    }
    all = [...imgs];
    box.classList.toggle('lb-one', all.length < 2);
    show(img);
    void box.offsetWidth; // made just now, the first time: it needs somewhere to come from
    box.classList.add('visible');
    if (window.CloseWatcher) { back = new CloseWatcher(); back.onclose = close; } // Back on an Android phone, as in desk.js
    box.querySelector('.lb-close').focus({ preventScroll: true });
  };

  imgs.forEach(img => {
    img.style.cursor = 'zoom-in';
    img.tabIndex = 0;
    img.addEventListener('click', () => open(img));
    img.setAttribute('role', 'button');
    img.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); } }); // or the same Enter presses Close
  });
}

/* ---------- Back-to-top for long documents ---------- */
function initBackToTop(doc, signal) {
  if (!doc.matches('.win-doc')) return;
  const scroller = doc.querySelector('.win-scroll');
  const btn = document.createElement('button');
  btn.className = 'to-top';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.appendChild(btn);
  signal?.addEventListener('abort', () => btn.remove()); // the page was closed

  const inner = () => scroller && scroller.scrollHeight > scroller.clientHeight + 2 && getComputedStyle(scroller).overflowY !== 'visible';
  btn.addEventListener('click', () => {
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (inner()) scroller.scrollTo({ top: 0, behavior: smooth });
    else window.scrollTo({ top: 0, behavior: smooth });
    scroller?.focus({ preventScroll: true });
  });

  let ticking = false, was = 0, up = false;
  const update = () => {
    const y = inner() ? scroller.scrollTop : window.scrollY;
    // on a phone it would lie over the words: only once you turn back up
    if (Math.abs(y - was) > 6) { up = y < was; was = y; }
    btn.classList.toggle('visible', y > 600 && (up || innerWidth > 720));
    ticking = false;
  };
  const onScroll = () => { if (!ticking) { requestAnimationFrame(update); ticking = true; } };
  scroller?.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true, signal });
}

/* ---------- Konami code easter egg ---------- */
function initKonami() {
  const seq = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  let i = 0;
  document.addEventListener('keydown', (e) => {
    const k = e.key?.length === 1 ? e.key.toLowerCase() : e.key; // picking a filled-in address sends one without a key
    if (k === seq[i]) {
      i++;
      if (i === seq.length) { triggerKonami(); i = 0; }
    } else {
      i = (k === seq[0]) ? 1 : 0;
    }
  }, true);
}

function triggerKonami() {
  window.Desk?.notify?.({ app: 'achievement', title: '↑↑↓↓←→←→BA', body: 'konami code accepted. you are a person of culture.', timeout: 4000 });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colours = [
    'rgb(var(--accent-r), var(--accent-g), var(--accent-b))',
    'rgb(var(--accent-2-r), var(--accent-2-g), var(--accent-2-b))',
    'var(--pal-2, #fff)', 'var(--pal-4, #ffd166)', 'var(--pal-6, #06d6a0)',
  ];
  const overlay = document.createElement('div');
  overlay.className = 'konami-overlay';
  document.body.appendChild(overlay);

  for (let n = 0; n < 120; n++) {
    const p = document.createElement('span');
    p.className = 'konami-piece';
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colours[n % colours.length];
    p.style.animationDelay = (Math.random() * 0.3) + 's';
    p.style.animationDuration = (2 + Math.random() * 1.2) + 's';
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    overlay.appendChild(p);
  }

  setTimeout(() => overlay.remove(), 3500);
}

/* ---------- Contact form: hands a filled-in email to the visitor's mail app ---------- */
function initMailForm(root) {
  const form = root.querySelector('#mail-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const to = form.getAttribute('action').replace(/^mailto:/, '');
    const subject = form.elements.subject.value.trim() || 'hi mark';
    const body = form.elements.body.value.trim().replace(/\r?\n/g, '\r\n'); // how a mailto: link wants its line breaks
    const link = `mailto:${to}?subject=${encodeURIComponent(subject)}`;
    let href = body ? `${link}&body=${encodeURIComponent(body)}` : link, copied = false;
    // Browsers on Windows drop a link of over 2,048 characters without a word, and a Russian letter takes six
    if (href.length > 2000 && /Windows/.test(navigator.userAgent)) {
      try { await navigator.clipboard.writeText(body); copied = true; href = link; } catch {}
    }
    location.href = href;
    window.Desk?.notify?.({
      app: 'mail',
      title: 'opening your mail app',
      body: copied ? 'your message is too long to hand over, so it’s copied: paste it in.' : `nothing happened? email ${to} directly, it’s copyable on this page.`,
      timeout: copied ? 9000 : 5200,
    });
    if (!body || !navigator.clipboard) return;
    // no mail app: what was written can still go into webmail
    const copy = Object.assign(document.createElement('button'), { type: 'button', textContent: 'copy your message' });
    copy.addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(form.elements.body.value.trim()); ok = true; } catch {}
      copy.textContent = ok ? 'copied' : 'couldn’t copy';
      setTimeout(() => { copy.textContent = 'copy your message'; }, 2600);
    });
    form.querySelector('.mf-note').replaceChildren('nothing opened? ', copy);
  });
}
