// a copy button on every block of code of the page that is open
(window.Desk?.page?.el || document).querySelectorAll('pre').forEach((pre) => {
  if (pre.closest('[role="img"]')) return; // part of a drawing
  const wrap = document.createElement('div');
  wrap.className = 'pre-wrap';
  pre.before(wrap);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'copy-btn';
  btn.textContent = 'copy';
  wrap.append(pre, btn);

  let back = 0;
  btn.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText((pre.querySelector('code') || pre).textContent.trim()); ok = true; } catch {}
    btn.textContent = ok ? 'copied!' : 'couldn’t copy';
    btn.classList.toggle('copied', ok);
    clearTimeout(back); // pressed twice
    back = setTimeout(() => { btn.textContent = 'copy'; btn.classList.remove('copied'); }, 2000);
  });
});
