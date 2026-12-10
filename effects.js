// Visual effects: mouse-tilt cards, scroll parallax, back-to-top FAB.
// All opt-in via class/data attributes, all disabled under prefers-reduced-motion.

(() => {
  // Image fade-in runs even under reduced motion (so images still appear)
  initImageFades();
  initScrolledClass();
  initCopyToClipboard();

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  initTiltCards();
  initParallax();
  initBackToTop();
  initCursorSpotlight();
  initKonami();
  initShortcuts();
  initLightbox();
  initHeroParticles();
  initCardSweep();
})();

/* ---------- Copy-to-clipboard micro-interaction with toast ---------- */

function initCopyToClipboard() {
  const items = document.querySelectorAll('.js-copy[data-copy]');
  if (!items.length || !navigator.clipboard) return;

  let toast = null;
  const showToast = (msg) => {
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'copy-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('visible'), 1600);
  };

  const copyFrom = async (el, e) => {
    const text = el.dataset.copy;
    if (!text) return;
    // Prevent the mailto: navigation when clicking the email chip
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
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        copyFrom(el, null);
      }
    });
  });
}

/* ---------- Light bar that sweeps across each card's top edge ---------- */

function initCardSweep() {
  document.querySelectorAll('.card').forEach(card => {
    if (card.querySelector('.card-sweep')) return;
    const sweep = document.createElement('span');
    sweep.className = 'card-sweep';
    card.insertBefore(sweep, card.firstChild);
  });
}

/* ---------- Floating hero particles ---------- */

function initHeroParticles() {
  const hero = document.querySelector('.intro');
  if (!hero) return;
  if (!window.matchMedia('(pointer: fine)').matches) return;

  const layer = document.createElement('div');
  layer.className = 'hero-particles';
  layer.setAttribute('aria-hidden', 'true');
  const count = 18;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'hp-dot';
    p.style.setProperty('--x',   Math.random() * 100 + '%');
    p.style.setProperty('--y',   Math.random() * 100 + '%');
    p.style.setProperty('--dx',  (Math.random() - 0.5) * 40 + 'px');
    p.style.setProperty('--dy',  -(20 + Math.random() * 40) + 'px');
    p.style.setProperty('--dur', (10 + Math.random() * 14) + 's');
    p.style.setProperty('--dly', (Math.random() * -14) + 's');
    p.style.setProperty('--sz',  (1 + Math.random() * 2) + 'px');
    p.style.setProperty('--o',   (0.2 + Math.random() * 0.4));
    layer.appendChild(p);
  }
  hero.insertBefore(layer, hero.firstChild);
}

/* ---------- Image lightbox for project screenshots ---------- */

function initLightbox() {
  const imgs = document.querySelectorAll('.screenshot img, article figure img');
  if (!imgs.length) return;

  let box = null;
  const open = (src, alt) => {
    if (!box) {
      box = document.createElement('div');
      box.className = 'lightbox';
      box.innerHTML = '<img alt="" /><button class="lb-close" aria-label="Close">✕</button>';
      document.body.appendChild(box);
      box.addEventListener('click', e => {
        if (e.target === box || e.target.classList.contains('lb-close')) close();
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') close();
      });
    }
    const img = box.querySelector('img');
    img.src = src;
    img.alt = alt;
    box.classList.add('visible');
    document.body.style.overflow = 'hidden';
  };
  const close = () => {
    box?.classList.remove('visible');
    document.body.style.overflow = '';
  };

  imgs.forEach(img => {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', () => open(img.currentSrc || img.src, img.alt || ''));
  });
}

/* ---------- Keyboard shortcuts overlay (press ?) ---------- */

function initShortcuts() {
  let overlay = null;

  const build = () => {
    overlay = document.createElement('div');
    overlay.className = 'kbd-overlay';
    overlay.innerHTML = `
      <div class="kbd-panel" role="dialog" aria-label="Keyboard shortcuts">
        <div class="kbd-head">
          <h3>Shortcuts</h3>
          <button class="kbd-close" aria-label="Close">✕</button>
        </div>
        <ul>
          <li><kbd>?</kbd><span>Toggle this panel</span></li>
          <li><kbd>g</kbd> <kbd>h</kbd><span>Go home</span></li>
          <li><kbd>g</kbd> <kbd>p</kbd><span>Projects</span></li>
          <li><kbd>g</kbd> <kbd>c</kbd><span>Contact</span></li>
          <li><kbd>Esc</kbd><span>Close</span></li>
        </ul>
        <p class="kbd-hint">also try ↑↑↓↓←→←→BA</p>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.classList.contains('kbd-close')) close();
    });
  };

  const open = () => {
    if (!overlay) build();
    overlay.classList.add('visible');
  };
  const close = () => overlay?.classList.remove('visible');

  let gMode = false, gTimer = null;
  document.addEventListener('keydown', e => {
    // Ignore when typing in inputs
    if (e.target.matches('input, textarea, [contenteditable]')) return;

    if (e.key === '?' && e.shiftKey) {
      e.preventDefault();
      overlay?.classList.contains('visible') ? close() : open();
      return;
    }
    if (e.key === 'Escape') { close(); return; }

    if (e.key === 'g' && !gMode) {
      gMode = true;
      clearTimeout(gTimer);
      gTimer = setTimeout(() => (gMode = false), 1000);
      return;
    }
    if (gMode) {
      gMode = false;
      clearTimeout(gTimer);
      const nav = { h: '/', p: '/#projects', c: '/#contact' };
      if (nav[e.key]) location.href = nav[e.key];
    }
  });
}

/* ---------- Toggle body.scrolled when user scrolls past the top ---------- */

function initScrolledClass() {
  let flag = false;
  const update = () => {
    const past = window.scrollY > 100;
    if (past !== flag) {
      flag = past;
      document.body.classList.toggle('scrolled', past);
    }
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
}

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

/* ---------- Subtle cursor spotlight ---------- */

function initCursorSpotlight() {
  // Skip on touch-only devices
  if (!window.matchMedia('(pointer: fine)').matches) return;

  const spot = document.createElement('div');
  spot.className = 'cursor-spot';
  document.body.appendChild(spot);

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  let tx = x, ty = y;
  let visible = false;

  document.addEventListener('mousemove', (e) => {
    tx = e.clientX;
    ty = e.clientY;
    if (!visible) {
      spot.classList.add('visible');
      visible = true;
    }
  });
  document.addEventListener('mouseleave', () => {
    spot.classList.remove('visible');
    visible = false;
  });

  const tick = () => {
    x += (tx - x) * 0.18;
    y += (ty - y) * 0.18;
    spot.style.transform = `translate(${x}px, ${y}px)`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---------- Mouse-tilt project cards ---------- */

function initTiltCards() {
  const cards = document.querySelectorAll('[data-tilt]');
  if (!cards.length) return;

  cards.forEach(card => {
    card.style.transformStyle = 'preserve-3d';
    card.style.willChange = 'transform';

    let rafId = null;

    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;  // 0..1
      const y = (e.clientY - rect.top) / rect.height;  // 0..1

      // Spotlight follows the cursor
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);

      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const rx = (y - 0.5) * -6; // rotateX in deg
        const ry = (x - 0.5) * 8;  // rotateY in deg
        card.style.transform =
          `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
      });
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
      card.style.setProperty('--mx', '50%');
      card.style.setProperty('--my', '50%');
    });
  });
}

/* ---------- Subtle wallpaper parallax ---------- */

function initParallax() {
  let ticking = false;
  const update = () => {
    const y = window.scrollY;
    // Move background up at 20% of scroll speed
    document.body.style.backgroundPosition =
      `top, top, top, center calc(50% + ${y * 0.15}px)`;
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(update); ticking = true; }
  }, { passive: true });
}

/* ---------- Floating back-to-top FAB ---------- */

function initBackToTop() {
  const btn = document.createElement('button');
  btn.className = 'to-top';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.body.appendChild(btn);

  let ticking = false;
  const update = () => {
    const show = window.scrollY > 500;
    btn.classList.toggle('visible', show);
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(update); ticking = true; }
  }, { passive: true });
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
  });
}

function triggerKonami() {
  // Confetti burst using existing accent colours
  const colours = [
    'rgb(var(--accent-r), var(--accent-g), var(--accent-b))',
    'rgb(var(--accent-2-r), var(--accent-2-g), var(--accent-2-b))',
    '#fff', '#ffd166', '#06d6a0',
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
