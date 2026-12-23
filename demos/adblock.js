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
  // the question a device would send for that type of record, then the board's reply
  function blockResponse(domain, qtype) {
    const question = [];
    for (const label of domain.split('.')) { question.push(label.length, ...[...label].map((c) => c.charCodeAt(0))); }
    question.push(0, 0, qtype, 0, 1);                     // end of name, TYPE, CLASS IN
    const txid = [Math.floor(Math.random() * 256), Math.floor(Math.random() * 256)];
    const a = qtype === 1;                                // only an A record gets an answer
    const header = [...txid, 0x81, 0x80, 0, 1, 0, a ? 1 : 0, 0, 0, 0, 0];
    const answer = a ? [0xc0, 0x0c, 0, 1, 0, 1, 0, 0, 0, DNS_TTL, 0, 4, ...BLOCK_IP.split('.').map(Number)] : [];
    return { header, question, answer };
  }

  const $ = (k) => host.querySelector(`[data-${k}]`);
  const input = host.querySelector('input'), type = host.querySelector('select'), led = $('led');
  const hex = (bytes) => bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ');
  let typing = 0;
  function check(wait) { // wait: how long to go without typing before it falls onto the board beside the page
    clearTimeout(typing);
    let name = input.value.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/\.+$/, '');
    if (/[^\0-\x7f]/.test(name)) try { name = new URL(`http://${name}`).hostname; } catch {} // пример.рф is looked up as xn--e1afmkfd.xn--p1ai
    const ok = name.length < 254 && /^([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)*[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/.test(name);
    input.setAttribute('aria-invalid', String(!ok && name !== ''));
    $('hex').hidden = $('hexnote').hidden = true;
    if (!ok) { $('verdict').textContent = name ? 'that is not a domain name' : 'type a domain'; $('why').textContent = ''; return; }
    if (/^((25[0-5]|2[0-4]\d|1?\d?\d)(\.(?!$)|$)){4}$/.test(name)) { $('verdict').textContent = 'that is an address already, so nothing would ask the board'; $('why').textContent = ''; return; }
    const hit = isBlocked(name), a = type.value === '1';
    if (wait >= 0) typing = setTimeout(() => window.Dust?.drop?.(!!hit), wait);
    const v = $('verdict'); v.textContent = '';
    const b = document.createElement('b');
    if (hit) {
      b.className = 'blocked'; b.textContent = `BLOCKED: ${name}`;
      v.append(b, a ? '  → answered with 0.0.0.0' : '  → answered “no error”, with no address');
      $('why').textContent = hit === name ? `“${hit}” is on the list.` : `“${hit}” is on the list, and that covers every name under it.`;
      const r = blockResponse(name, +type.value);
      const p = $('hex'); p.textContent = '';
      for (const [cls, bytes] of [['h', r.header], ['q', r.question], ['a', r.answer]]) if (bytes.length) { const s = document.createElement('span'); s.className = cls; s.textContent = hex(bytes); p.append(s, ' '); }
      p.hidden = $('hexnote').hidden = false; $('answer').hidden = !a;
      led.classList.remove('blip'); void led.offsetWidth; led.classList.add('blip');
    } else {
      b.className = 'forwarded'; b.textContent = `forwarded: ${name}`;
      v.append(b, '  → sent on to 1.1.1.1');
      const tried = name.split('.').map((_, i, a) => a.slice(i).join('.'));
      $('why').textContent = `Tried ${tried.map((t) => `“${t}”`).join(', ')}: none of them is on the list.`;
    }
  }
  window.Desk?.page?.signal.addEventListener('abort', () => clearTimeout(typing)); // the page was closed: nothing left to drop
  input.addEventListener('input', () => check(600));
  type.addEventListener('change', () => check(0));
  host.querySelectorAll('[data-try]').forEach((btn) => btn.addEventListener('click', () => { input.value = btn.dataset.try; check(0); }));
  {
    const d = window.Share?.get('domain');
    if (d) input.value = d.slice(0, 253);
    if (window.Share?.get('type') === 'AAAA') type.value = '28';
    window.Share?.button(host.querySelector('[data-try]').parentElement, () => ({ domain: input.value.trim(), type: type.value === '28' ? 'AAAA' : '' }), '#ab-demo');
  }
  check();
  window.Desk?.page?.signal.addEventListener('abort', () => clearTimeout(typing)); // the page was closed
})();
