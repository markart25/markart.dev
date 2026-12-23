// a copy button on every block of code of the page that is open
(window.Desk?.page?.el || document).querySelectorAll('pre').forEach(pre => {
  if (pre.closest('[role="img"]')) return; // part of a drawing
  const wrap = document.createElement('div');
  wrap.className = 'pre-wrap';
  pre.parentNode.insertBefore(wrap, pre);
  wrap.appendChild(pre);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'copy-btn';
  btn.textContent = 'copy';
  wrap.appendChild(btn);

  let back = 0;
  btn.addEventListener('click', async () => {
    const code = pre.querySelector('code');
    const say = (text, ok) => {
      btn.textContent = text;
      btn.classList.toggle('copied', ok);
      clearTimeout(back); // pressed twice
      back = setTimeout(() => {
        btn.textContent = 'copy';
        btn.classList.remove('copied');
      }, 2000);
    };
    let ok = false;
    try { await navigator.clipboard.writeText((code ?? pre).textContent.trim()); ok = true; } catch {}
    say(ok ? 'copied!' : 'couldn’t copy', ok);
  });
});
