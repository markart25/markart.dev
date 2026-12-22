// demos/adblock.js — the checker on /pico-adblocker/.
//
// BLOCKLIST is DEFAULT_BLOCKLIST from the project's main.py, copied whole
// (its blocklist.txt adds nothing). isBlocked() and blockResponse() are
// is_blocked() and build_block_response() from the same file, line for
// line: same suffix walk, same bytes. No DNS lookup is made from this page.

(() => {
  const host = document.getElementById('ab-demo');
  if (!host) return;
  const BLOCKLIST = new Set(["doubleclick.net", "googlesyndication.com", "googleadservices.com", "google-analytics.com", "googletagmanager.com", "googletagservices.com", "adservice.google.com", "pagead2.googlesyndication.com", "adnxs.com", "adsrvr.org", "adsafeprotected.com", "scorecardresearch.com", "outbrain.com", "taboola.com", "criteo.com", "criteo.net", "amazon-adsystem.com", "media.net", "pubmatic.com", "rubiconproject.com", "openx.net", "smartadserver.com", "adform.net", "bidswitch.net", "casalemedia.com", "contextweb.com", "exelator.com", "mathtag.com", "quantserve.com", "flashtalking.com", "moatads.com", "serving-sys.com", "2mdn.net", "admob.com", "applovin.com", "chartboost.com", "inmobi.com", "mopub.com", "unityads.unity3d.com", "vungle.com", "adcolony.com", "startappservice.com", "adjust.com", "appsflyer.com", "branch.io", "hotjar.com", "crazyegg.com", "mouseflow.com", "yieldmo.com", "sharethrough.com", "tribalfusion.com", "zedo.com", "adtech.de", "advertising.com", "bluekai.com", "demdex.net", "krxd.net", "turn.com", "rlcdn.com", "tapad.com"]);
  const BLOCK_IP = '0.0.0.0', DNS_TTL = 60;

  // returns the list entry that matched, or null
  function isBlocked(domain) {
    domain = domain.toLowerCase().replace(/\.+$/, '');
    const parts = domain.split('.');
    for (let i = 0; i < parts.length; i++) {
      const suffix = parts.slice(i).join('.');
      if (BLOCKLIST.has(suffix)) return suffix;
    }
    return null;
  }
  // the question a device would send for an A record, then the board's reply
  function blockResponse(domain) {
    const question = [];
    for (const label of domain.split('.')) { question.push(label.length, ...[...label].map((c) => c.charCodeAt(0))); }
    question.push(0, 0, 1, 0, 1);                         // end of name, TYPE A, CLASS IN
    const txid = [Math.floor(Math.random() * 256), Math.floor(Math.random() * 256)];
    const header = [...txid, 0x81, 0x80, 0, 1, 0, 1, 0, 0, 0, 0];
    const answer = [0xc0, 0x0c, 0, 1, 0, 1, 0, 0, 0, DNS_TTL, 0, 4, ...BLOCK_IP.split('.').map(Number)];
    return { header, question, answer };
  }

  const $ = (k) => host.querySelector(`[data-${k}]`);
  const input = host.querySelector('input'), led = $('led');
  const hex = (bytes) => bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ');
  let typing = 0;
  function check(wait) { // wait: how long to go without typing before it falls onto the board beside the page
    clearTimeout(typing);
    const name = input.value.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/\.+$/, '');
    const ok = /^([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)*[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/.test(name);
    input.setAttribute('aria-invalid', String(!ok && name !== ''));
    $('hex').hidden = $('hexnote').hidden = true;
    if (!ok) { $('verdict').textContent = name ? 'that is not a domain name' : 'type a domain'; $('why').textContent = ''; return; }
    const hit = isBlocked(name);
    if (wait >= 0) typing = setTimeout(() => window.Dust?.drop?.(!!hit), wait);
    const v = $('verdict'); v.textContent = '';
    const b = document.createElement('b');
    if (hit) {
      b.className = 'blocked'; b.textContent = `BLOCKED: ${name}`;
      v.append(b, '  → answered with 0.0.0.0');
      $('why').textContent = hit === name ? `“${hit}” is on the list.` : `“${hit}” is on the list, and that covers every name under it.`;
      const r = blockResponse(name);
      const p = $('hex'); p.textContent = '';
      for (const [cls, bytes] of [['h', r.header], ['q', r.question], ['a', r.answer]]) { const s = document.createElement('span'); s.className = cls; s.textContent = hex(bytes); p.append(s, ' '); }
      p.hidden = $('hexnote').hidden = false;
      led.classList.remove('blip'); void led.offsetWidth; led.classList.add('blip');
    } else {
      b.className = 'forwarded'; b.textContent = `forwarded: ${name}`;
      v.append(b, '  → sent on to 1.1.1.1');
      const tried = name.split('.').map((_, i, a) => a.slice(i).join('.'));
      $('why').textContent = `Tried ${tried.map((t) => `“${t}”`).join(', ')}: none of them is on the list.`;
    }
  }
  input.addEventListener('input', () => check(600));
  host.querySelectorAll('[data-try]').forEach((btn) => btn.addEventListener('click', () => { input.value = btn.dataset.try; check(0); }));
  {
    const d = window.Share?.get('domain');
    if (d) input.value = d.slice(0, 253);
    window.Share?.button(host.querySelector('[data-try]').parentElement, () => ({ domain: input.value.trim() }), '#ab-demo');
  }
  check();
})();
