// demos/labtest.js — `labscreen.py --test` as four kinds of panel would show it, on /labscreen/.
//
// The pattern is test_pattern() from labscreen.py: the same blocks in the same
// places, each row packed to 16 bits by to_pixels() with different flags. The
// panel then reads those bits in its own order, and that is what is drawn.

(() => {
  const host = document.getElementById('ls-test');
  if (!host) return;
  const c = host.querySelector('canvas').getContext('2d'), buttons = [...host.querySelectorAll('button')];
  const W = 480, H = 320, rh = H / 4, sw = (W - 60) / 4;
  const ROWS = [['A', false, false], ['B', true, false], ['C', false, true], ['D', true, true]]; // letter, FB_SWAP_BYTES, FB_BGR
  const SWATCHES = [['RED', [255, 0, 0]], ['GREEN', [0, 255, 0]], ['BLUE', [0, 0, 255]], ['WHITE', [255, 255, 255]]];
  const swapBytes = (px) => ((px & 255) << 8) | (px >> 8);
  // to_pixels(), for one pixel
  function pack([r, g, b], swap, bgr) {
    if (bgr) [r, b] = [b, r];
    const px = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
    return swap ? swapBytes(px) : px;
  }
  // the colour a panel makes of those 16 bits
  function seen(px, swap, bgr) {
    if (swap) px = swapBytes(px);
    const rgb = [(px >> 11) / 31, ((px >> 5) & 63) / 63, (px & 31) / 31].map((v) => Math.round(v * 255));
    return `rgb(${(bgr ? rgb.reverse() : rgb).join(' ')})`;
  }
  function draw(row) {
    const [, swap, bgr] = ROWS.find((r) => r[0] === row);
    const font = getComputedStyle(host).fontFamily;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ROWS.forEach(([letter, s, b], i) => {
      c.fillStyle = '#fff';
      c.font = `700 34px ${font}`;
      c.fillText(letter, 28, i * rh + rh / 2);
      c.font = `700 14px ${font}`;
      SWATCHES.forEach(([label, colour], j) => {
        c.fillStyle = seen(pack(colour, s, b), swap, bgr);
        c.fillRect(60 + j * sw + 3, i * rh + 6, sw - 6, rh - 12);
        c.fillStyle = '#000';
        c.fillText(label, 60 + j * sw + sw / 2, i * rh + rh / 2);
      });
    });
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.value === row)));
    host.querySelector('[data-says]').textContent = `Row ${row} is the one where every block matches its label.`;
  }
  buttons.forEach((b) => b.addEventListener('click', () => draw(b.value)));
  host.hidden = false;
  draw('A');
  document.fonts?.ready.then(() => draw(buttons.find((b) => b.getAttribute('aria-pressed') === 'true').value)); // once the site's font is here
})();
