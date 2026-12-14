// Small effects shared by every page: image fade-in, copy-to-clipboard
// toasts, the screenshot lightbox, back-to-top on documents, and the
// Konami easter egg. Window / workspace motion lives in desk.js and
// workspaces.js; keyboard shortcuts live in desk.js.

(() => {
  initImageFades();
  initCopyToClipboard();
  initLightbox();
  initBackToTop();
  initKonami();
})();

/* ---------- Image fade-in once loaded ---------- */
function initImageFades() {
  document.querySelectorAll('img').forEach(img => {
    if (img.complete && img.naturalWidth) {
      img.classList.add('loaded');
    } else {
      img.addEventListener('load', () => img.classList.add('loaded'), { once: true });
      img.addEventListener('error', () => img.classList.add('loaded'), { once: true });
    }
  });
}

/* ---------- Copy-to-clipboard with a toast ---------- */
function initCopyToClipboard() {
  const items = document.querySelectorAll('.js-copy[data-copy]');
  if (!items.length || !navigator.clipboard) return;

  let toast = null;
  const showToast = (msg) => {
    // the desktop has mako-style notifications; use them when they're there
    if (window.Desk?.notify) {
      const ok = msg.startsWith('copied');
      window.Desk.notify({ app: 'clipboard', title: ok ? 'copied to clipboard' : 'copy failed', body: ok ? msg.replace(/^copied · /, '') : '', timeout: 2600 });
      return;
    }
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'copy-toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('visible'), 1800);
  };

  const copyFrom = async (el, e) => {
    const text = el.dataset.copy;
    if (!text) return;
    // Prevent the mailto: navigation when clicking the email row
    if (e) e.preventDefault();
    try {
      await navigator.clipboard.writeText(text);
      showToast('copied · ' + text);
    } catch {
      showToast('copy failed');
    }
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
function initLightbox() {
  const imgs = document.querySelectorAll('.screenshot img, article figure img, .gallery-grid img');
  if (!imgs.length) return;

  let box = null, last = null;
  const close = () => {
    if (!box?.classList.contains('visible')) return;
    box.classList.remove('visible');
    last?.focus?.({ preventScroll: true });
  };
  const open = (img) => {
    if (!box) {
      box = document.createElement('div');
      box.className = 'lightbox';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Image viewer');
      box.innerHTML = '<img alt=""><button class="lb-close" type="button" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
      document.body.appendChild(box);
      box.addEventListener('click', e => {
        if (e.target === box || e.target.closest('.lb-close')) close();
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && box.classList.contains('visible')) { e.stopImmediatePropagation(); close(); }
      }, true);
    }
    last = img;
    const big = box.querySelector('img');
    big.src = img.currentSrc || img.src;
    big.alt = img.alt || '';
    box.classList.add('visible');
    box.querySelector('.lb-close').focus({ preventScroll: true });
  };

  imgs.forEach(img => {
    img.style.cursor = 'zoom-in';
    img.tabIndex = 0;
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', e => { if (e.key === 'Enter') open(img); });
  });
}

/* ---------- Back-to-top for long documents ---------- */
function initBackToTop() {
  const doc = document.querySelector('.win-doc');
  if (!doc) return;
  const scroller = doc.querySelector('.win-scroll');
  const btn = document.createElement('button');
  btn.className = 'to-top';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.appendChild(btn);

  const inner = () => scroller && scroller.scrollHeight > scroller.clientHeight + 2 && getComputedStyle(scroller).overflowY !== 'visible';
  btn.addEventListener('click', () => {
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (inner()) scroller.scrollTo({ top: 0, behavior: smooth });
    else window.scrollTo({ top: 0, behavior: smooth });
  });

  let ticking = false;
  const update = () => {
    const y = inner() ? scroller.scrollTop : window.scrollY;
    btn.classList.toggle('visible', y > 600);
    ticking = false;
  };
  const onScroll = () => { if (!ticking) { requestAnimationFrame(update); ticking = true; } };
  scroller?.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
}

/* ---------- Konami code easter egg ---------- */
function initKonami() {
  const seq = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  let i = 0;
  document.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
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
(() => {
  const form = document.getElementById('mail-form');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const to = form.getAttribute('action').replace(/^mailto:/, '');
    const subject = form.elements.subject.value.trim() || 'hi mark';
    const body = form.elements.body.value.trim();
    let href = `mailto:${to}?subject=${encodeURIComponent(subject)}`;
    if (body) href += `&body=${encodeURIComponent(body)}`;
    location.href = href;
    window.Desk?.notify?.({
      app: 'mail',
      title: 'opening your mail app',
      body: `nothing happened? email ${to} directly, it's copyable below.`,
      timeout: 5200,
    });
  });
})();
