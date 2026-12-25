// demos/shannon-model.js — the Shannon project's trained model, in the browser.
//
// The weights are the ones in the project's model.pt (3 transformer blocks,
// width 128, 636,288 numbers), exported as 16-bit floats by
// tools/research/export.py. This file is the same forward pass as the
// PyTorch model in loopback_demo.py, written out by hand, plus the same
// arithmetic coder. Checked against PyTorch: the per-character costs agree
// to four decimal places.
//
// Like the Python, the model sees the last 128 characters. For the first 128
// characters each new one reuses the work already done; past that the window
// slides, every position changes, and each character costs a full pass.

(() => {
  const erf = (x) => { // Abramowitz & Stegun 7.1.26, error under 1.5e-7
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  };
  const half = (h) => { // one IEEE 754 half → number
    const e = (h >> 10) & 31, f = h & 1023, s = h >> 15 ? -1 : 1;
    return s * (e === 0 ? f * 2 ** -24 : e === 31 ? (f ? NaN : Infinity) : (1 + f / 1024) * 2 ** (e - 15));
  };

  async function load(base) {
    const get = (file) => fetch(base + file).then((r) => (r.ok ? r : Promise.reject(new Error(`${file}: ${r.status}`)))); // an error page would be read as weights
    const [meta, buf] = await Promise.all([
      get('model.json').then((r) => r.json()),
      get('model.bin').then((r) => r.arrayBuffer()),
    ]);
    const u16 = new Uint16Array(buf), all = new Float32Array(u16.length);
    for (let i = 0; i < u16.length; i++) all[i] = half(u16[i]);
    const W = {};
    for (const [name, shape, off] of meta.layout) W[name] = all.subarray(off, off + shape.reduce((a, b) => a * b, 1));
    return Object.assign(make(meta, W), { bytes: buf.byteLength });
  }

  function make(meta, W) {
    const { embd: E, head: H, layer: L, block: B } = meta.dims;
    const V = meta.chars.length, D = E / H, scale = 1 / Math.sqrt(D);
    const stoi = new Map(meta.chars.map((c, i) => [c, i]));

    const norm = (x, w, b, out) => { // LayerNorm, eps 1e-5
      let m = 0; for (let i = 0; i < E; i++) m += x[i]; m /= E;
      let v = 0; for (let i = 0; i < E; i++) v += (x[i] - m) ** 2; v = 1 / Math.sqrt(v / E + 1e-5);
      for (let i = 0; i < E; i++) out[i] = (x[i] - m) * v * w[i] + b[i];
    };
    const lin = (x, w, b, n, m, out, row0 = 0) => { // out[n] = w[row0.., m] · x + b
      for (let r = 0; r < n; r++) {
        let s = b ? b[row0 + r] : 0; const o = (row0 + r) * m;
        for (let c = 0; c < m; c++) s += w[o + c] * x[c];
        out[r] = s;
      }
    };

    // One position through all blocks, given the keys and values of the
    // positions before it. cache[l] = { k, v } hold B rows of E each.
    const h = new Float32Array(E), q = new Float32Array(E), a = new Float32Array(E), o = new Float32Array(E), mid = new Float32Array(4 * E), att = new Float32Array(B), logits = new Float32Array(V);
    function step(id, pos, cache, last = true, seen) { // last = false: only the positions after it need this one; seen: gets what is inside after the embedding and each block, and what the block's heads took from each position so far, one head after the other
      const x = new Float32Array(E);
      for (let i = 0; i < E; i++) x[i] = W['tok.weight'][id * E + i] + W['pos.weight'][pos * E + i];
      seen?.(x, 0);
      for (let l = 0; l < L; l++) {
        const p = `blocks.${l}.`, iw = W[p + 'attn.in_proj_weight'], ib = W[p + 'attn.in_proj_bias'];
        const { k, v } = cache[l];
        norm(x, W[p + 'ln1.weight'], W[p + 'ln1.bias'], h);
        lin(h, iw, ib, E, E, q, 0);
        lin(h, iw, ib, E, E, k.subarray(pos * E, pos * E + E), E);
        lin(h, iw, ib, E, E, v.subarray(pos * E, pos * E + E), 2 * E);
        if (!last && l === L - 1) return; // they have its keys and values now
        const heads = seen && new Float32Array(H * (pos + 1));
        for (let hd = 0; hd < H; hd++) {
          const d0 = hd * D; let mx = -Infinity;
          for (let t = 0; t <= pos; t++) {
            let s = 0; const kt = t * E + d0;
            for (let i = 0; i < D; i++) s += q[d0 + i] * k[kt + i];
            att[t] = s * scale; if (att[t] > mx) mx = att[t];
          }
          let z = 0; for (let t = 0; t <= pos; t++) { att[t] = Math.exp(att[t] - mx); z += att[t]; }
          if (heads) for (let t = 0; t <= pos; t++) heads[hd * (pos + 1) + t] = att[t] / z;
          for (let i = 0; i < D; i++) {
            let s = 0; for (let t = 0; t <= pos; t++) s += att[t] * v[t * E + d0 + i];
            a[d0 + i] = s / z;
          }
        }
        lin(a, W[p + 'attn.out_proj.weight'], W[p + 'attn.out_proj.bias'], E, E, o);
        for (let i = 0; i < E; i++) x[i] += o[i];
        norm(x, W[p + 'ln2.weight'], W[p + 'ln2.bias'], h);
        lin(h, W[p + 'mlp.0.weight'], W[p + 'mlp.0.bias'], 4 * E, E, mid);
        for (let i = 0; i < 4 * E; i++) mid[i] = 0.5 * mid[i] * (1 + erf(mid[i] * Math.SQRT1_2)); // GELU
        lin(mid, W[p + 'mlp.2.weight'], W[p + 'mlp.2.bias'], E, 4 * E, o);
        for (let i = 0; i < E; i++) x[i] += o[i];
        seen?.(x, l + 1, heads);
      }
      return x;
    }
    function dist(x) { // final norm, head, softmax
      norm(x, W['lnf.weight'], W['lnf.bias'], h);
      lin(h, W['head.weight'], null, V, E, logits);
      let mx = -Infinity; for (let i = 0; i < V; i++) if (logits[i] > mx) mx = logits[i];
      const p = new Float64Array(V); let z = 0;
      for (let i = 0; i < V; i++) { p[i] = Math.exp(logits[i] - mx); z += p[i]; }
      for (let i = 0; i < V; i++) p[i] /= z;
      return p;
    }
    const fresh = () => Array.from({ length: L }, () => ({ k: new Float32Array(B * E), v: new Float32Array(B * E) }));

    // A reader: feed it ids one at a time, it answers with the distribution
    // over the next character, exactly as next_dist(ctx[-block:]) would.
    function reader() {
      let ids = [], cache = fresh();
      return {
        push(id, seen) {
          ids.push(id);
          if (ids.length <= B) return dist(step(id, ids.length - 1, cache, true, seen));
          const win = ids.slice(-B); cache = fresh(); let x;
          for (let t = 0; t < B; t++) x = step(win[t], t, cache, t === B - 1, t === B - 1 ? seen : null);
          return dist(x);
        },
      };
    }

    // ---- the arithmetic coder from loopback_demo.py (32-bit range, 16-bit total) ----
    const TOTAL = 65536, FULL = 2 ** 32, HALF = FULL / 2, QTR = FULL / 4;
    function freqs(p) {
      const f = new Array(V); let sum = 0, best = 0;
      for (let i = 0; i < V; i++) { f[i] = Math.max(Math.floor(Math.fround(p[i]) * (TOTAL - V)), 0) + 1; sum += f[i]; if (f[i] > f[best]) best = i; }
      f[best] += TOTAL - sum;
      const cum = new Array(V + 1); cum[0] = 0;
      for (let i = 0; i < V; i++) cum[i + 1] = cum[i] + f[i];
      return cum;
    }
    function encoder() {
      let low = 0, high = FULL - 1, pending = 0; const bits = [];
      const emit = (b) => { bits.push(b); for (; pending > 0; pending--) bits.push(b ^ 1); };
      return {
        encode(cl, ch) {
          const rng = high - low + 1;
          high = low + Math.floor(rng * ch / TOTAL) - 1;
          low = low + Math.floor(rng * cl / TOTAL);
          for (;;) {
            if (high < HALF) emit(0);
            else if (low >= HALF) { emit(1); low -= HALF; high -= HALF; }
            else if (low >= QTR && high < 3 * QTR) { pending++; low -= QTR; high -= QTR; }
            else break;
            low = low * 2; high = high * 2 + 1;
          }
        },
        finish() { pending++; emit(low < QTR ? 0 : 1); return bits; },
      };
    }
    function decoder(bits) { // the other end: from the bits and the same distributions, the same ids
      let low = 0, high = FULL - 1, at = 0, code = 0;
      const more = () => { code = code * 2 + (bits[at++] || 0); };
      while (at < 32) more();
      return {
        decode(cum) {
          const rng = high - low + 1, t = Math.floor(((code - low + 1) * TOTAL - 1) / rng);
          let id = 0; while (cum[id + 1] <= t) id++;
          high = low + Math.floor(rng * cum[id + 1] / TOTAL) - 1;
          low = low + Math.floor(rng * cum[id] / TOTAL);
          for (;;) {
            const off = high < HALF ? 0 : low >= HALF ? HALF : low >= QTR && high < 3 * QTR ? QTR : -1;
            if (off < 0) return id;
            low = (low - off) * 2; high = (high - off) * 2 + 1; code -= off; more();
          }
        },
      };
    }

    return { meta, stoi, B, reader, freqs, encoder, decoder };
  }

  window.ShannonModel = { load };
})();
