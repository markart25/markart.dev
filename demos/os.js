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
    const has = (os) => options.some((o) => o.dataset.os === os);
    const switcher = document.createElement('p');
    switcher.className = 'os-switch';
    const show = (os, guessed) => {
      options.forEach((o) => { o.hidden = o.dataset.os !== os; });
      const lead = block.querySelector('[data-os-lead]');
      lead.textContent = guessed ? `We detected ${NAMES[os]}.` : `Showing ${NAMES[os]}.`;
      switcher.textContent = guessed ? 'Not right? Show: ' : 'Show: ';
      options.filter((o) => o.dataset.os !== os).forEach((o, i, list) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = NAMES[o.dataset.os];
        b.addEventListener('click', () => { show(o.dataset.os, false); switcher.querySelector('button')?.focus(); }); // the pressed one is gone
        switcher.append(b, i < list.length - 1 ? ' · ' : '');
      });
    };
    block.appendChild(switcher);
    block.querySelector('[data-os-lead]').setAttribute('role', 'status'); // the keys go on to another button, so the change is said
    if (detected && has(detected)) show(detected, true);
    else { show(options[0].dataset.os, false); block.querySelector('[data-os-lead]').textContent = 'We couldn’t tell what system you’re on.'; }
    block.hidden = false;
  });
})();
