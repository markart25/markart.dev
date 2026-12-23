// What every listing gets: a copy button and, if it is source code (.src), colours.
// demos/solutions.js asks for it too, once a file is there
(() => {
  Desk.listing = (pre) => {
    const code = pre.querySelector('code') || pre, wrap = document.createElement('div'), btn = document.createElement('button');
    wrap.className = 'pre-wrap';
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = 'copy';
    btn.addEventListener('click', () => Desk.copy(code.textContent.trim(), btn));
    pre.before(wrap);
    wrap.append(pre, btn);
    if (pre.matches('.src')) colour(code);
  };

  // The colours are ranges the browser paints (::highlight() in style.css), so the text stays one
  // plain piece. A browser that can't do that shows it plain
  const KINDS = ['note', 'text', 'word', 'number'];
  const PYTHON = /(#.*)|("""[^]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(and|as|assert|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b|\b(\d[\w.]*|True|False|None)\b/g; // and TOML
  const RUST = /(\/\/.*)|("(?:\\.|[^"\\])*"|'(?:\\[^']+|[^'\\])')|\b(as|break|const|continue|crate|else|enum|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self|static|struct|trait|type|use|where|while)\b|\b(\d[\w.]*|true|false)\b/g;
  const paints = window.Highlight && window.CSS?.highlights;
  if (paints) for (const k of KINDS) paints.set(`code-${k}`, Object.assign(new Highlight(), { priority: -1 })); // under the words search found
  function colour(code) {
    const text = code.firstChild, s = code.textContent;
    if (!paints || text?.length !== s.length) return;
    for (const m of s.matchAll(/^\s*(\/\/|(pub )?fn )/m.test(s) ? RUST : PYTHON)) {
      const range = document.createRange();
      range.setStart(text, m.index);
      range.setEnd(text, m.index + m[0].length);
      paints.get(`code-${KINDS[m.slice(1).findIndex(Boolean)]}`).add(range);
    }
  }

  (Desk.page?.el || document).querySelectorAll('pre').forEach((pre) => {
    if (!pre.closest('[role="img"]')) Desk.listing(pre); // that is part of a drawing
  });
})();
