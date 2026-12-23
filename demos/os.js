// demos/os.js — "We detected Linux…" on the install sections.
//
// A block marked data-os-pick holds one paragraph per system (data-os=
// "linux" | "mac" | "windows" | "mobile"). This shows the one that matches
// the visitor's browser and offers the others. The guess comes from what
// the browser reports about itself; nothing is sent anywhere. A browser
// can't tell us which Linux distro it runs on, so the Linux text never
// assumes one.

(() => {
  const blocks = document.querySelectorAll('[data-os-pick]');
  if (!blocks.length) return;
  const ua = navigator.userAgent, plat = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
  const detected = /android|iphone|ipad|ipod/i.test(ua) || (plat.includes('mac') && navigator.maxTouchPoints > 1) ? 'mobile'
    : plat.includes('win') || /windows/i.test(ua) ? 'windows'
    : plat.includes('mac') || /mac os x/i.test(ua) ? 'mac'
    : plat.includes('linux') || /linux|x11|cros/i.test(ua) ? 'linux' : null;
  const NAMES = { linux: 'Linux', mac: 'macOS', windows: 'Windows', mobile: 'a phone or tablet' };
  blocks.forEach((block) => {
    const options = [...block.querySelectorAll('[data-os]')];
    const lead = block.querySelector('[data-os-lead]');
    const switcher = document.createElement('p');
    switcher.className = 'os-switch';
    const show = (os, says, others = 'Show: ') => {
      options.forEach((o) => { o.hidden = o.dataset.os !== os; });
      lead.textContent = says;
      switcher.textContent = others;
      options.filter((o) => o.dataset.os !== os).forEach((o, i, list) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = NAMES[o.dataset.os];
        b.addEventListener('click', () => { show(o.dataset.os, `Showing ${NAMES[o.dataset.os]}.`); switcher.querySelector('button')?.focus(); }); // the pressed one is gone
        switcher.append(b, i < list.length - 1 ? ' · ' : '');
      });
    };
    block.appendChild(switcher);
    if (options.some((o) => o.dataset.os === detected)) show(detected, `We detected ${NAMES[detected]}.`, 'Not right? Show: ');
    else show(options[0].dataset.os, 'We couldn’t tell what system you’re on.');
    block.hidden = false;
    setTimeout(() => lead.setAttribute('role', 'status'), 2500); // the keys go on to another button, so the change is said. Not this first line, as the page opens
  });
})();
