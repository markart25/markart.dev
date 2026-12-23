// dust/dust.js — the dust. One WebGL canvas behind every page, and it stays
// there while you move around: only what it is forming changes.
//
// Every dot has a place it wants to be, a speed, and a colour it is turning
// into. The graphics card moves them all (transform feedback: a vertex shader
// writes the next positions into a buffer), so the page's own thread only has
// to work out a new shape now and then.
//
//   Dust.show('/mste/')     form this shape (see shapes.js)
//   Dust.room(fn)           fn gives the free part of the window, in px:
//                           { left, top, right, bottom }, or null for none
//   Dust.dim(fn)            fn gives the elements the dust should fade behind
//   Dust.settle()           something moved: ask both again
//   Dust.warm(name)         work a shape out ahead of time
//   Dust.light(names)       light up the parts with these names, dim the rest
//   Dust.hold(names)        the same, for as long as nothing else is pointed at
//   Dust.remake(name, what) make it again from something new (see use in shapes.js)
//   Dust.bodies(x, y, z, k) a simulation's bodies, for the n-body page
//   Dust.roll, .drop, .peek for the die, the ad blocker's board and /wallpapers/
//
// Without WebGL 2 (or with a software renderer, which would crawl), or in a
// browser that keeps pages from reading a canvas, there is no dust: <html> gets
// the class no-dust and the wallpaper itself is shown.

(() => {
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const { N, make, has, use, ready, names } = window.DustShapes;
  const trial = new URLSearchParams(location.search).has('dots'); // the preview tool draws without a graphics card
  const canvas = document.createElement('canvas');
  canvas.id = 'dust';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !trial });

  const picture = () => {
    const u = window.__wall.current(), copy = u.startsWith('/wallpapers/') ? `/wallpapers/screen/${u.split('/').pop().replace(/\.[a-z]+$/i, '')}.webp` : u;
    document.body.style.setProperty('--picture', `url("${copy}")`);
  };
  function plain() { // no dust: the wallpaper, as a picture
    root.classList.add('no-dust');
    canvas.remove();
    picture();
    document.addEventListener('wallpaper-change', picture);
    const nothing = () => {};
    window.Dust = Object.assign(window.Dust || {}, { ok: false, has, names, show: nothing, light: nothing, hold: nothing, peek: nothing, remake: nothing, bodies: nothing, roll: nothing, drop: nothing, room: nothing, dim: nothing, settle: nothing, warm: nothing, swipe: nothing }); // the same object, if the context went away later: others hold on to it
  }
  // Words and pictures are turned into dots by reading a canvas. Tor Browser, and
  // Firefox with fingerprinting protection, answer that with made-up pixels
  function readable() {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = 'rgb(200,100,50)';
    g.fillRect(0, 0, 8, 16);
    const near = (x, want) => { const d = g.getImageData(x, 8, 1, 1).data; return want.every((v, i) => Math.abs(d[i] - v) < 40); };
    return near(3, [200, 100, 50, 255]) && near(12, [0, 0, 0, 0]);
  }
  if (!gl || !readable()) { plain(); return; }
  document.body.prepend(canvas);
  // The graphics card can take the canvas away (a driver restart, waking up, a phone
  // short of memory). The wallpaper stands in until it gives it back.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // or it never comes back
    stopped = true;
    picture();
    document.addEventListener('wallpaper-change', picture);
    root.classList.add('no-dust');
    canvas.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    canvas.hidden = false;
    root.classList.remove('no-dust');
    equip();
    W = H = read = 0;
    stopped = false;
    if (!first) { upload(false); cancelAnimationFrame(loop); loop = requestAnimationFrame(frame); }
    const name = asked; // it may have been asked for something else in between
    asked = null;
    if (name !== null) show(name);
  });
  let stopped = false;

  /* ------------------------------------------------------------------
     Shaders
     ------------------------------------------------------------------ */
  const MOVE = `#version 300 es
  layout(location=0) in vec3 aPlace; layout(location=1) in vec3 aSpeed; layout(location=2) in vec3 aColour;
  layout(location=3) in vec4 toPlace; layout(location=4) in vec4 toColour; layout(location=5) in vec4 seed;
  uniform float dt, T, age, size, calm, jump;
  uniform mat3 view, part1, part2, part3;
  uniform vec3 offset, pointer, wind;
  uniform highp sampler2D bodies;
  out vec3 vPlace, vSpeed, vColour;
  vec3 curl(vec3 p) {
    return vec3(sin(p.y * 1.7 + T * .31) + cos(p.z * 2.3 + p.x), sin(p.z * 1.9 - T * .27) + cos(p.x * 2.1), sin(p.x * 1.5 + T * .23) + cos(p.y * 2.6 + p.z));
  }
  void main() {
    vec3 q = toPlace.xyz;
    int code = int(toPlace.w + .5), group = code % 10;
    if (group == 1) q = part1 * q;
    else if (group == 2) q = part2 * q;
    else if (group == 7) q = part3 * q;
    else if (group == 3) { float a = T * .22, c = cos(a), s = sin(a); q.xz = mat2(c, s, -s, c) * q.xz; }
    else if (group == 4 || group == 6) { // what is in one drop falls as one
      float fall = T * (.22 + .16 * fract(sin(dot(floor(q.xz * 40.), vec2(12.9, 78.2))) * 437.6));
      q.y = group == 4 ? mod(q.y + 1.1 - fall, 2.2) - 1.1 : mod(q.y - .08 - fall, 1.02) + .08;
    }
    else if (group == 8) q += texelFetch(bodies, ivec2((code / 10) % 256, code / 2560), 0).xyz;
    if (group == 9) q += curl(q * .7 + seed.xyz * 2.) * .16;
    else q = view * q * size + offset;

    // a spring to where it belongs. Just after a change (age) it is weak and the air is rough
    float wait = seed.z * .5, k = smoothstep(wait, wait + .55, age), rough = exp(-age * 1.5);
    vec3 pull = (q - aPlace) * (4. + 30. * k) - aSpeed * (3.2 + 7. * k) + curl(aPlace * 1.25 + seed.xyz * .6) * (5.5 * rough + .05);
    // the pointer pushes it aside, and drags it along
    float z = 3.2 / (3.2 - aPlace.z);
    vec2 d = aPlace.xy * z - pointer.xy;
    float near = exp(-dot(d, d) * 22.) * pointer.z;
    pull.xy += (normalize(d + 1e-4) * 13. + wind.xy * 5.) * near;
    pull.z += near * 6. * (seed.y - .3);
    vSpeed = aSpeed + pull * dt;
    vPlace = aPlace + vSpeed * dt;
    if (calm > .5 || (jump > .5 && (group == 1 || group == 2 || group == 7)) || ((group == 4 || group == 6) && age > 1.5 && distance(q, aPlace) > .7 * size)) { vPlace = q; vSpeed = vec3(0); } // a drop starts again at the top, it doesn't fly back up
    vColour = calm > .5 ? toColour.rgb : mix(aColour, toColour.rgb, 1. - exp(-dt * (2. + seed.w * 3.)));
  }`;
  const NOTHING = `#version 300 es
  precision lowp float; out vec4 c; void main() { c = vec4(0); }`;
  const DOTS = `#version 300 es
  layout(location=0) in vec3 aPlace; layout(location=2) in vec3 aColour; layout(location=4) in vec4 toColour; layout(location=5) in vec4 seed; layout(location=6) in float lit;
  uniform float aspect, px, T, light, depth, glow, rest;
  uniform vec4 quiet[5];
  out vec4 vColour;
  void main() {
    float z = 3.2 / max(.2, 3.2 - aPlace.z);
    vec2 p = aPlace.xy * z;
    p.x /= aspect;
    gl_Position = vec4(p, 0., 1.);
    float big = step(1.9, toColour.a);
    gl_PointSize = px * z * (.95 + toColour.a * 1.5 + big * 3.) * (1. + lit * glow * .3);
    float a = mix(.8, .1, big) * (.82 + .18 * sin(T * (1. + seed.x * 2.) + seed.y * 6.3)) * clamp(.35 + z * .6, 0., 1.35);
    a *= depth > 0. ? mix(.22, 1.12, smoothstep(-.3, .3, aPlace.z / depth)) : 1.;
    a *= mix(1., mix(rest, 1.9, lit), glow); // one part lit up, the rest dimmed
    for (int i = 0; i < 5; i++) { // fainter behind the words
      vec2 e = abs(p - quiet[i].xy) - quiet[i].zw;
      a *= mix(.09, 1., smoothstep(-.03, .1, max(e.x, e.y)));
    }
    vColour = vec4(aColour, a);
  }`;
  const DOT = `#version 300 es
  precision highp float; in vec4 vColour; uniform float light; out vec4 c;
  void main() {
    float a = vColour.a * smoothstep(.5, .18, length(gl_PointCoord - .5));
    c = light > .5 ? vec4(vColour.rgb * min(a, 1.), min(a, 1.)) : vec4(vColour.rgb * a, a);
  }`;
  const SCREEN = `#version 300 es
  out vec2 uv; void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
  const BLUR = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D image; uniform vec2 dir; out vec4 c;
  void main() {
    c = texture(image, uv) * .2;
    for (int i = 1; i < 5; i++) { float w = .2 * exp(-float(i * i) * .13); c += (texture(image, uv + dir * float(i)) + texture(image, uv - dir * float(i))) * w; }
    c *= .813;
  }`;
  const FINISH = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D image, glow; uniform vec3 ground, c1, c2; uniform float light, T, aspect; out vec4 c;
  float spot(vec2 p, vec2 at, float k) { vec2 d = p - at; return exp(-dot(d, d) * k); }
  void main() {
    vec4 s = texture(image, uv);
    vec2 p = (uv * 2. - 1.) * vec2(aspect, 1.);
    float a = spot(p, vec2(sin(T * .07) * aspect * .7, .55), .75), b = spot(p, vec2(cos(T * .05) * aspect * .8, -.8), .7);
    if (light > .5) {
      vec3 g = mix(mix(ground, c1, a * .04), c2, b * .04);
      c = vec4(g * (1. - min(s.a, 1.)) + s.rgb, 1.);
    } else {
      vec3 g = ground + (c1 * a + c2 * b) * .085, h = s.rgb * .9 + texture(glow, uv).rgb * .95;
      float m = max(h.r, max(h.g, h.b)) + 1e-4, k = 1. - exp(-m * 1.35);
      h = mix(h / m, vec3(1.), smoothstep(1.6, 7., m) * .42) * k; // very bright dust goes white, but not all the way
      c = vec4(g * (1. - k * .8) + h, 1.);
    }
    c.rgb += (fract(sin(dot(uv, vec2(12.98, 78.23))) * 43758.5) - .5) / 255.;
  }`;
  function program(vertex, fragment, outputs) {
    const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    if (outputs) gl.transformFeedbackVaryings(p, outputs, gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);
    let at = null; // asking how it went waits for the compiler, so that is left until the first frame
    const check = () => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s))); return {}; };
    return { p, u: (name) => ((at ||= check())[name] ??= gl.getUniformLocation(p, name)) };
  }
  let move, dots, blur, finish, state, toPlace, toColour, seeds, toLit, crowd, arrays, empty, feedback, wide;
  const where = new Float32Array(256 * 16 * 4); // the places of up to 4,096 bodies of a simulation
  function equip() { // everything that lives on the graphics card
    frames = [];
    wide = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); // first of all: the answer waits for everything asked before it, compilers too
    move = program(MOVE, NOTHING, ['vPlace', 'vSpeed', 'vColour']); dots = program(DOTS, DOT); blur = program(SCREEN, BLUR); finish = program(SCREEN, FINISH);
    state = [buffer(begin, gl.DYNAMIC_COPY), buffer(begin.byteLength, gl.DYNAMIC_COPY)]; // the first frame fills the second
    const chance = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) chance[i] = Math.random();
    toPlace = buffer(N * 16); toColour = buffer(N * 16); seeds = buffer(chance, gl.STATIC_DRAW); toLit = buffer(N);
    arrays = state.map((b) => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
      [toPlace, toColour, seeds].forEach((x, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 0, 0); });
      gl.bindBuffer(gl.ARRAY_BUFFER, toLit); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 1, gl.UNSIGNED_BYTE, true, 0, 0);
      return v;
    });
    crowd = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, crowd);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 256, 16, 0, gl.RGBA, gl.FLOAT, where);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    empty = gl.createVertexArray(); feedback = gl.createTransformFeedback();
  }

  /* ------------------------------------------------------------------
     Buffers: two copies of the dots, one read while the other is written
     ------------------------------------------------------------------ */
  const buffer = (data, usage = gl.DYNAMIC_DRAW) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return b;
  };
  const spread = (k) => (Math.random() * 2 - 1) * k, begin = new Float32Array(N * 9);
  for (let i = 0; i < N; i++) { begin[i * 9] = spread(3); begin[i * 9 + 1] = spread(2); begin[i * 9 + 2] = spread(1.7); }
  let frames = [], W = 0, H = 0, ratio = 1, less = 1; // less: how many of the pixels pace() leaves
  equip();
  const target = (w, h) => {
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (wide) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  function fit() {
    ratio = Math.min(innerWidth < 900 ? 2 : 1.5, devicePixelRatio, Math.sqrt(5e6 / (innerWidth * innerHeight))) * less; // no more than five million pixels
    const w = Math.max(4, Math.floor(canvas.clientWidth * ratio)), h = Math.max(4, Math.floor(canvas.clientHeight * ratio));
    if (w === W && h === H) return;
    W = canvas.width = w;
    H = canvas.height = h;
    frames.forEach((f) => { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); });
    frames = [target(w, h), target(w >> 2, h >> 2), target(w >> 2, h >> 2)];
  }

  /* ------------------------------------------------------------------
     Colours, from theme.js
     ------------------------------------------------------------------ */
  const unit = (c) => c.map((v) => v / 255);
  let palette, groundTo, ground;
  const isLight = () => root.dataset.theme === 'light';
  const readColours = () => { const c = window.__wall.colours(); if (!c) return; palette = c.pal.map(unit); groundTo = unit(c.bg); ground ||= [...groundTo]; };
  palette = Array(5).fill([0.6, 0.7, 1]);
  groundTo = [0.04, 0.05, 0.07];
  readColours();
  ground ||= [...groundTo];
  function ramp(t, out) {
    t = Math.max(0, Math.min(0.9999, t)) * 4;
    const i = Math.floor(t), f = t - i, a = palette[i], b = palette[i + 1];
    for (let j = 0; j < 3; j++) out[j] = a[j] + (b[j] - a[j]) * f;
  }

  /* ------------------------------------------------------------------
     The shape: where it goes in the window, and how big
     ------------------------------------------------------------------ */
  const WORDS = new Set(['hello', 'contact']); // drawn to fit the room, with the wallpaper across the whole window
  const SOLID = new Set(['about', 'surface', '/dice-bot/', '/tennis/', '/handheld-gps/', '/solutions/']); // seen from the front: what is behind is fainter
  const GLOBES = new Set(['about', '/handheld-gps/', '/now/']); // drawn as things are now: day and night, and how much of today is left
  const FROM_WALL = ['hello', 'contact', '/wallpapers/'];
  const SIZE = { '/facial-sentiment/': 0.84, '/vibe/': 0.93, '/shellfish/': 0.84, '/research/p-vs-np/': 0.9, '/research/shannon-entropy/': 0.9, '/resources/prompt-expander/': 0.85, activity: 0.94, '/stats/': 0.94, '/handheld-gps/': 0.92, elsewhere: 0.9, '/unixporn-dots/': 0.9, '/shelf/': 0.95, '/devices/': 0.9, '/resources/learn-linux/': 0.95, '/resources/agent-debate/': 0.95 };
  const tall = () => canvas.clientHeight || innerHeight; // on phones more than innerHeight while the address bar shows (100lvh)
  const aspect = () => innerWidth / tall();
  const toDust = (x, y) => [(x / innerWidth * 2 - 1) * aspect(), 1 - y / tall() * 2];
  let scene = null, askRoom = () => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight }), askQuiet = () => [];
  let offset = [0, 0, 0], offsetTo = [0, 0, 0], size = 1, sizeTo = 1, seen = true, builtAt = 0;
  const quiet = new Float32Array(20);
  function measure(name) {
    const r = strip || askRoom(name);
    if (!r) return null;
    const [x0, y0] = toDust(r.left, r.top), [x1, y1] = toDust(r.right, r.bottom);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.max(0.2, x1 - x0), h: Math.max(0.2, y0 - y1) };
  }
  const wordRoom = (r) => { const w = Math.min(r.w, 3.1, r.h * 2.3); return { x: root.classList.contains('desk') && !root.classList.contains('bare') ? (r.x - r.w / 2) / 1.04 + w * 0.453 : r.x, y: r.y, w }; }; // its first letter starts where the words under it do
  function settle(jump) {
    const r = scene && measure(scene);
    seen = !!r;
    if (!r) return;
    if (WORDS.has(scene)) {
      const was = shapeOf(scene).room, now = wordRoom(r); // the room is another size now: draw them again, unless they are on their way out
      if (asked === scene && (Math.abs(was.w - now.w) > 0.04 || Math.abs(was.x - now.x) > 0.04)) { shapes.delete(scene); upload(true); }
      offsetTo = [0, r.y - builtAt, 0];
      sizeTo = 1;
    } else { offsetTo = [r.x, r.y, 0]; sizeTo = Math.min(Math.min(0.86, r.w / 2.25, r.h / 2.05) * (SIZE[scene] || 1), (r.w - 0.16) / 2 / shapeOf(scene).reach); }
    if (jump) { offset = [...offsetTo]; size = sizeTo; }
    quiet.fill(0);
    for (let i = 0; i < 5; i++) quiet[i * 4] = quiet[i * 4 + 1] = 99;
    let i = 0;
    for (const e of askQuiet(scene)) {
      const b = e?.getBoundingClientRect();
      if (!b || !b.width || !b.height || i === 5) continue;
      quiet.set([(b.left + b.right) / innerWidth - 1, 1 - (b.top + b.bottom) / tall(), b.width / innerWidth + 0.012, b.height / tall() + 0.014], i++ * 4);
    }
    stir();
  }

  /* ------------------------------------------------------------------
     Changing shape
     ------------------------------------------------------------------ */
  const shapes = new Map();
  // how far out a shape goes to the sides when it is turned a little, without its loose dots
  function reachOf(place) {
    const far = [];
    for (let i = 0; i < N; i += 19) { const x = place[i * 4], z = place[i * 4 + 2], group = place[i * 4 + 3] % 10; if (group === 8) return 1.05; // it is wherever the simulation puts it
      if (group !== 9) far.push(group === 3 ? Math.hypot(x, z) : Math.abs(x) * 0.95 + Math.abs(z) * 0.32); }
    if (!far.length) return 1; // nothing but loose dots: no shape, or what it is made from didn't load
    return Math.max(0.3, far.sort((a, b) => a - b)[Math.floor(far.length * 0.995)] * 1.05);
  }
  const made = (name) => { const s = shapes.get(name); return s && !(GLOBES.has(name) && name !== scene && Date.now() - s.made > 6e5) ? s : null; }; // time has moved on
  const roomFor = (name) => (WORDS.has(name) ? wordRoom(measure(name) || { x: 0, y: 0, w: 2, h: 1 }) : null);
  function keep(name, s, room) {
    s.made = Date.now();
    if (room) { s.at = room.y; s.room = room; } else s.reach = reachOf(s.place);
    shapes.set(name, s);
    if (shapes.size > 9) shapes.delete([...shapes.keys()].find((k) => k !== name && k !== scene));
    return s;
  }
  const shapeOf = (name) => { const s = made(name); if (s) return s; const room = roomFor(name); return keep(name, make(name, room), room); };
  // the same, a few milliseconds at a time: 160,000 dots at once would hold up two or three
  // frames. turn() waits for a good moment and says how long it is, or 0 to give up
  const growing = new Map();
  async function grow(name, turn) {
    let g = growing.get(name);
    if (!g) { const room = roomFor(name); growing.set(name, (g = { room, s: make(name, room, true) })); }
    while (g.s.more) {
      const ms = await turn();
      if (growing.get(name) !== g) return; // finished by the other one that asked, or out of date: whoever changes what it is made from takes it out
      if (!ms) { growing.delete(name); return; }
      g.s.more?.(performance.now() + ms);
    }
    growing.delete(name);
    keep(name, g.s, g.room);
  }
  const between = (wanted) => () => new Promise((go) => requestAnimationFrame(() => go(wanted() && Math.max(3, Math.min(16, every * 0.5)))));
  let age = 0, count = N, redraw = 3;
  const stir = () => { redraw = 3; if (!loop && !first) loop = requestAnimationFrame(frame); }; // something changed: the loop may be asleep
  calm.addEventListener?.('change', stir);
  function upload(soft) {
    const { place, look, at } = shapeOf(scene), colours = new Float32Array(N * 4), paper = isLight(), c = [0, 0, 0];
    if (at !== undefined) builtAt = at;
    for (let i = 0; i < N * 4; i += 4) {
      let bright = look[i + 1];
      const own = look[i + 3];
      if (own >= 0) { c[0] = (own >> 16) / 255; c[1] = ((own >> 8) & 255) / 255; c[2] = (own & 255) / 255; } else ramp(look[i], c);
      if (paper) { // on paper, brighter means darker ink
        const k = own >= 0 ? Math.min(1, bright) : 0.45 + Math.min(1, bright) * 0.55, dark = own >= 0 ? 0.8 : 1;
        for (let j = 0; j < 3; j++) c[j] = 1 - (1 - c[j] * dark) * k;
        bright = 1;
      }
      colours[i] = c[0] * bright; colours[i + 1] = c[1] * bright; colours[i + 2] = c[2] * bright; colours[i + 3] = look[i + 2];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, toPlace);
    gl.bufferData(gl.ARRAY_BUFFER, place, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, toColour);
    gl.bufferData(gl.ARRAY_BUFFER, colours, gl.DYNAMIC_DRAW);
    age = soft ? Math.min(age, 0.55) : 0;
    if (glowTo && lastLit) light(...lastLit); // the dots may have been dealt out again
  }

  // what some shapes are made from, fetched when one of them comes up
  const pixels = (src) => new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      g.drawImage(img, 0, 0);
      done({ d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height });
    };
    img.onerror = fail;
    img.src = src;
  });
  const once = {}, load = (key, get) => { // one that failed is tried again next time
    if (!once[key]) { const p = once[key] = get(); p.catch(() => { if (once[key] === p) once[key] = null; }); }
    return once[key];
  };
  let ownWall = null, peeked = null;
  const getWall = () => { const u = window.__wall.current(); if (once.wallOf !== u) { once.wallOf = u; once.wall = null; } return load('wall', () => pixels(window.__wall.thumb(u)).then((wall) => { if (once.wallOf === u) { use({ wall: (ownWall = wall) }); FROM_WALL.forEach((k) => growing.delete(k)); } })); };
  const fonts = () => (once.fonts ||= Promise.all(['800 100px Onest', '700 30px Onest', '600 30px "JetBrains Mono"', '800 30px "JetBrains Mono"'].map((f) => document.fonts.load(f))).catch(() => {}));
  // the shapes drawn from what is written on their own page
  const text = (el, k) => (k ? el.querySelector(k) : el)?.textContent.trim() || '', words = (s) => s.split(/\s+/).filter(Boolean).length;
  const READS = {
    '/shelf/': (doc) => ({ shelf: [...doc.querySelectorAll('.shelf > li')].map((li) => ({ kind: text(li, '.sh-kind').toLowerCase(), title: text(li, '.sh-title'), name: text(li, '.sh-title') })).filter((t) => t.title) }),
    '/resources/agent-debate/': (doc) => ({ debate: [...doc.querySelectorAll('.db-transcript [data-dust]')].map((el) => {
      const [who, round] = el.dataset.dust.split('-'), paras = [...el.querySelectorAll('p:not(.db-who)')].map((p) => words(text(p)));
      return { who, round: Number(round), paras, words: paras.reduce((a, b) => a + b, 0) };
    }) }),
    '/resources/prompt-expander/': (doc) => ({ prompt: { idea: text(doc, '.px-idea'), text: text(doc, '.px-prompt') } }),
  };
  const needs = (name) => {
    const list = [WORDS.has(name) ? document.fonts.load('800 100px Onest').catch(() => {}) : fonts()]; // the first thing you see waits for nothing it doesn't use
    if (FROM_WALL.includes(name)) list.push(getWall());
    if (name === 'about' || name === '/handheld-gps/') list.push(load('land', () => pixels('/dust/land.png').then((land) => use({ land }))));
    if (name === 'activity' || name === '/stats/') list.push(load('days', () => (window.Desk?.file?.('/contributions.json') ?? fetch('/contributions.json').then((r) => r.json())).then((d) => use({ days: d.contributions }))));
    if (name === '/unixporn-dots/') list.push(load('shot', () => pixels('/projects/thumbs/unixporn-dots.webp').then((shot) => use({ shot }))));
    // the page that is open is read as it stands; another one is fetched
    if (READS[name]) list.push(load(name, () => (document.querySelector('link[rel="canonical"]')?.href.endsWith(name) ? Promise.resolve(document) : fetch(name).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status)))).then((html) => new DOMParser().parseFromString(html, 'text/html'))).then((doc) => use(READS[name](doc)))));
    return Promise.all(list);
  };

  let first = true, asked = null, wanted = null, startedAt = 0, loop = 0;
  const lacking = new Set(); // shapes made without what they are made from
  async function show(name) {
    if (name === asked) return;
    asked = wanted = name;
    bring();
    const all = needs(name), mine = name; // three seconds, then it goes on without, and is made again when the rest is there
    try { await Promise.race([all, new Promise((_, no) => setTimeout(no, 3000, 'slow'))]); if (lacking.delete(name)) shapes.delete(name); }
    catch (e) { lacking.add(name); if (e === 'slow') all.then(() => { if (wanted === mine) { asked = null; show(mine); } }, () => {}); else console.warn('dust:', e); }
    if (asked !== name || stopped) return;
    if (!innerWidth) { addEventListener('resize', () => { if (asked === name) { asked = null; show(name); } }, { once: true }); return; } // a tab opened in the background may not have a size yet
    if (WORDS.has(name)) root.classList.toggle('no-words', !ready(name)); // then the heading is shown as text
    if (!ready(name)) { name = 'none'; asked = null; }
    const want = asked, there = name === scene && made(name); // there: asked back before the other one was ready
    while (!first && !made(name)) { // the old shape stays in motion until the new one is ready
      await grow(name, between(() => asked === want));
      if (asked !== want || stopped) return;
    }
    if (name !== scene) { if (peeked) { peeked = null; shapes.delete('/wallpapers/'); } if (heldFor !== name) held = null; if (tapped && !pointedAt?.href) pointedAt = null; glow = glowTo = 0; die.throws = []; die.rest = 0; drop = null; }
    scene = name;
    if (calm.matches) yaw = pitch = spin = 0; // it doesn't turn back by itself there
    const r = measure(name);
    seen = !!r;
    if (!there) { again(); upload(false); }
    relight(); // it may have been pointed at while the shape was on its way
    settle(first);
    if (first) { first = false; startedAt = performance.now(); if (trial) age = 9; loop = requestAnimationFrame(frame); }
  }
  // made from something new, between frames like any other. A page that closes puts its own back: that waits until it is shown again
  async function remake(name, what) {
    use(what);
    growing.delete(name); // half made from the old
    if ('masses' in what) crowded = !!what.masses;
    if (scene !== name) { shapes.delete(name); return; }
    const was = shapes.get(name);
    lacking.add(name);
    while (asked === name && shapes.get(name) === was) await grow(name, between(() => asked === name));
    if (asked !== name || scene !== name || stopped) return;
    lacking.delete(name);
    upload(true);
    settle(false);
  }
  const later = window.requestIdleCallback || ((f) => setTimeout(f, 30));
  // the words are drawn to fit a room that is only known once their section is up, so only their pictures are fetched early
  const warm = (name) => { if (WORDS.has(name)) { needs(name).catch(() => {}); return; } if (!shapes.has(name) && has(name)) needs(name).then(() => { if (!made(name) && ready(name)) return grow(name, () => new Promise((go) => later((d) => go(Math.max(1, Math.min(8, d?.timeRemaining() ?? 4))), { timeout: 1200 }))); }).catch(() => {}); };

  document.addEventListener('colours', () => { readColours(); for (const k of ['/unixporn-dots/', PICTURE]) { shapes.delete(k); growing.delete(k); } if (scene) upload(true); stir(); }); // pictures: in light their dark parts are the ink
  document.addEventListener('theme-change', () => { ground = [...groundTo]; }); // with the words on it, not after them
  document.addEventListener('wallpaper-change', () => getWall().then(async () => {
    const at = scene;
    FROM_WALL.forEach((k) => { if (k !== at) shapes.delete(k); });
    if (FROM_WALL.includes(at)) { await grow(at, between(() => true)); if (scene === at) { upload(true); settle(); } }
    stir();
  }).catch(() => {}));
  // the wallpapers page: point at one and the dust shows it, before you pick it
  const PICTURE = '/wallpapers/', peeks = {};
  async function peek(url) {
    if (scene !== PICTURE || (url || null) === peeked) return;
    peeked = url || null;
    try { if (url) await (peeks[url] ||= pixels(window.__wall.thumb(url))); } catch { delete peeks[url]; return; }
    if (peeked !== (url || null) || scene !== PICTURE) return; // the pointer has moved on
    const want = peeked; // what is growing keeps the picture it began with
    if (url) use({ wall: await peeks[url] });
    growing.delete(PICTURE);
    const grown = grow(PICTURE, between(() => peeked === want && scene === PICTURE));
    use({ wall: ownWall });
    await grown;
    if (peeked === want && scene === PICTURE) { upload(true); stir(); }
  }
  let resizing = 0;
  addEventListener('resize', () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
      // phones: the address bar sliding away is not a new window size
      if (Math.abs(innerWidth - lastWidth) > 1 || Math.abs(innerHeight - lastHeight) > 120) {
        lastWidth = innerWidth;
        lastHeight = innerHeight;
        bring();
        WORDS.forEach((k) => shapes.delete(k));
        if (WORDS.has(scene)) upload(true);
      }
      settle();
    }, 140);
  });
  let lastWidth = innerWidth, lastHeight = innerHeight;

  /* ------------------------------------------------------------------
     The pointer pushes the dust; dragging turns the shape
     ------------------------------------------------------------------ */
  let mouse = null, mouseWas = null, wind = [0, 0], yaw = 0, pitch = 0, spin = 0, drag = null, gaze = [0, 0], onSwipe = null, awake = performance.now();
  const wake = () => { awake = performance.now(); };
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove', 'scroll']) addEventListener(ev, wake, { passive: true, capture: true });
  document.addEventListener('visibilitychange', wake);
  // back at a tab that was left open: the sun has moved on
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !stopped && GLOBES.has(scene) && Date.now() - shapeOf(scene).made > 6e5) { shapes.delete(scene); upload(true); stir(); } });
  addEventListener('pointerdown', (e) => { if (e.button === 0 && e.isPrimary && e.target.matches?.('#dust, html, body, main, .ws')) drag = { yaw, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), id: e.pointerId }; });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && !drag) return;
    if (drag && !e.buttons) drag = null; // let go where the page couldn't see it
    mouse = toDust(e.clientX, e.clientY);
    eye.moved = performance.now();
    if (!drag || e.pointerId !== drag.id) return;
    yaw += (e.clientX - drag.x) * 0.0075;
    pitch = Math.max(-1.1, Math.min(1.1, pitch + (e.clientY - drag.y) * 0.0055));
    drag.x = e.clientX;
    drag.y = e.clientY;
    stir();
  });
  const letGo = (e) => {
    if (drag && e.type === 'pointerup' && e.pointerType === 'touch') {
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (onSwipe && Math.max(Math.abs(dx), Math.abs(dy)) > 60 && performance.now() - drag.t < 800) { yaw = 0; onSwipe(Math.abs(dx) > Math.abs(dy) ? -Math.sign(dx) : -Math.sign(dy), Math.abs(dx) > Math.abs(dy)); }
    }
    if (e.pointerType === 'touch') mouse = null;
    drag = null;
  };
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  document.addEventListener('pointerleave', () => { mouse = null; });
  addEventListener('pointerout', (e) => { if (!e.relatedTarget) mouse = null; }); // Safari says it this way

  /* ------------------------------------------------------------------
     Lighting up a part of the shape: point at anything with data-dust="name
     name …" on it and the parts with those names (dust/shapes.js) stand out
     ------------------------------------------------------------------ */
  let glow = 0, glowTo = 0, others = 0.3, lastLit = null; // others: how bright the rest stays
  function light(names, rest = 0.3) {
    lastLit = names?.length ? [names, rest] : null;
    const { pieces, names: known } = (scene && names?.length && shapeOf(scene)) || {}, on = new Set((known?.size ? names : []).flatMap((n) => known.get(n)).filter(Boolean));
    glowTo = on.size ? 1 : 0;
    stir();
    if (!on.size) return;
    others = rest;
    const lit = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (on.has(pieces[i])) lit[i] = 255;
    gl.bindBuffer(gl.ARRAY_BUFFER, toLit);
    gl.bufferData(gl.ARRAY_BUFFER, lit, gl.DYNAMIC_DRAW);
  }
  let pointedAt = null, pointedSince = 0, held = null, heldFor = null, crowded = false; // crowded: the n-body shape is the demo's own bodies now
  const namesOf = (el) => el.dataset.dust?.split(' ') || [el.querySelector('.sh-title')?.textContent.trim()]; // things on the shelf go by their title
  const dusty = (e) => e?.target.closest?.('[data-dust], .shelf > li') || null;
  const pointAt = (e) => {
    const el = dusty(e);
    if (el === pointedAt) return;
    pointedAt = el;
    pointedSince = performance.now();
    relight();
  };
  // what is pointed at, or else what is held
  function relight() {
    glowTo = 0;
    if (pointedAt?.isConnected) light(namesOf(pointedAt));
    if (!glowTo) light(...(held || []));
  }
  document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') pointAt(e); });
  document.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') pointAt(); });
  document.addEventListener('focusin', (e) => { if (e.target.matches?.(':focus-visible')) pointAt(e); });
  document.addEventListener('focusout', (e) => { if (!tapped || pointedAt?.contains(e.target)) pointAt(); });
  // a finger can't point, so it taps, as long as the shape is on screen to answer. The same tap again, or one anywhere else, lets go
  let finger = null, tapped = false;
  const inView = () => seen && offsetTo[1] < 0.88; // more than half of it is below the bar
  addEventListener('pointerdown', (e) => { finger = e.pointerType === 'touch' && e.isPrimary ? [e.clientX, e.clientY] : null; }, true);
  addEventListener('pointerup', (e) => { // a finger that scrolls ends in pointercancel
    if (!finger || e.pointerType !== 'touch' || Math.hypot(e.clientX - finger[0], e.clientY - finger[1]) > 10) return;
    tapped = !!dusty(e) && dusty(e) !== pointedAt && !e.target.closest('.contrib-cell, .day-pop'); // a day opens its popup, which lights it
    const away = tapped && (!!strip || !inView());
    if (away && e.target.closest('a, button, input, select, textarea, label, summary, canvas, img, [tabindex="0"], .js-copy')) tapped = false; // that does something of its own
    pointAt(tapped ? e : null);
    bring(away && tapped && glowTo ? e.clientY : 0);
  });
  // Further down a page on a phone the shape has scrolled away: then a strip of it comes to the line you tapped,
  // under the bar or, for a line near the top, along the bottom. The next tap or a scroll sends it back
  let strip = null;
  function bring(y) {
    if (!y && !strip) return;
    const bar = document.getElementById('bar')?.offsetHeight || 0, tall = bar + Math.max(150, innerHeight * 0.3), low = y < tall + 60;
    strip = y ? { left: 0, right: innerWidth, top: low ? innerHeight - tall + bar : bar, bottom: (low ? innerHeight : tall) - 16, y: scrollY } : null;
    root.classList.toggle('brought', !!strip);
    if (strip) { root.style.setProperty('--from', `${low ? strip.top - 16 : 0}px`); root.style.setProperty('--to', `${low ? innerHeight + 32 : tall}px`); }
    settle(true);
    if (!seen) offset = [0, 1.6, 0]; // back above the window, to come in from there
  }

  /* ------------------------------------------------------------------
     Two pages talk to their shape: the die lands on what dice-bot rolled, and
     the domain you type falls onto the ad blocker's board
     ------------------------------------------------------------------ */
  const HALF = Math.PI / 2, FACE = { 1: [0, 0], 2: [HALF, 0], 3: [0, -HALF], 4: [0, HALF], 5: [-HALF, 0], 6: [0, Math.PI] };
  const die = { at: [0.5, 0, 0], throws: [], now: null, rest: 0, square: 0, shows: 0 }; // square: how much it is turned to show one face
  function tumble(dt, still) {
    const land = (n, turns) => (die.shows = n, [...FACE[n], 0].map((v, i) => v + Math.PI * 2 * Math.ceil((die.at[i] + turns[i] * Math.PI * 2 - v) / (Math.PI * 2))));
    if (still) { if (die.throws.length) { die.at = land(die.throws.pop(), [0, 0, 0]); die.throws = []; die.square = 1; light([`face-${die.shows}`]); } return; }
    if (!die.now && die.throws.length && die.rest <= (die.square > 0.99 ? 0 : 9)) die.now = { from: [...die.at], to: land(die.throws.shift(), [0.8, 0.7, 0.3]), t: 0, square: die.square, lit: light() };
    if (die.now) {
      const n = die.now, e = 1 - (1 - (n.t = Math.min(1, n.t + dt / 1.5))) ** 3;
      die.at = n.from.map((v, i) => v + (n.to[i] - v) * e);
      die.square = n.square + (1 - n.square) * e;
      if (n.t > 0.8 && !n.lit) { n.lit = true; light([`face-${die.shows}`]); }
      if (n.t === 1) { die.now = null; die.rest = die.throws.length ? 1.1 : 6; }
    } else if ((die.rest -= dt) <= 0) {
      if (die.shows) { die.shows = 0; relight(); }
      const go = Math.min(1, -die.rest / 2);
      die.square *= 1 - Math.min(1, dt * go * 1.5);
      [0.42, 0.55, 0.2].forEach((v, i) => { die.at[i] += v * dt * go; });
    }
  }
  // a simulation on the page, in dust: x, y and z of every body, `scale` dust units to one of its own
  function bodies(x, y, z, scale) {
    const n = Math.min(4096, x.length);
    for (let i = 0; i < n; i++) { where[i * 4] = x[i] * scale; where[i * 4 + 1] = y[i] * scale; where[i * 4 + 2] = z[i] * scale; }
    if (stopped) return;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, crowd);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, Math.ceil(n / 256), gl.RGBA, gl.FLOAT, where);
    gl.activeTexture(gl.TEXTURE0);
    stir();
  }
  let drop = null, jump = 0;
  // the board's LED does what main.py makes it do: on, or as the line you point at says. That
  // the board stopped something shows for 0.1 s instead of its 0.03: two frames are easy to miss
  const LED = { connecting: (t) => t % 1000 < 500, failed: (t) => t % 200 < 100, blocked: (t) => t % 1800 > 100 };
  let ledWas = true;
  function lit() {
    const now = performance.now(), on = calm.matches || (LED[pointedAt?.dataset.led]?.(now - pointedSince) ?? !(drop?.hit && now - drop.hit < 100));
    if (on !== ledWas) { ledWas = on; jump = 1; }
    return on;
  }
  function falling(blocked) { // where that drop is: falling, then spread over the board, or through it and out below
    const chip = [0.12, 0, 0, 0, 0, 0.12, 0.02, 0.1, 0];
    if (!drop || drop.blocked !== blocked) return chip;
    const s = (performance.now() - drop.t) / 1000, y = 1.15 - 1.5 * s * s - 0.3 * s;
    if (y > (blocked ? 0.1 : -1.3)) return [0.035, 0, 0, 0, 0.085, 0, 0.02, y, 0.04];
    if (!blocked) { drop = null; jump = 1; return chip; }
    if (!drop.hit) { drop.hit = performance.now(); light(['board']); } // stopped: the whole board lights up for a moment
    const k = (performance.now() - drop.hit) / 1000, wide = 0.12 + 0.62 * Math.min(1, k / 0.3) * Math.max(0, 1 - Math.max(0, k - 0.5) / 0.9);
    if (k > 0.7 && !drop.off) { drop.off = true; relight(); }
    if (k > 1.4) drop = null;
    return [wide, 0, 0, 0, 0, Math.min(0.3, wide), 0.02, 0.1, 0];
  }

  /* ------------------------------------------------------------------
     How each shape turns, and what its moving parts do
     ------------------------------------------------------------------ */
  const mul = (a, b) => { const r = []; for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) r.push(a[i] * b[c * 3] + a[3 + i] * b[c * 3 + 1] + a[6 + i] * b[c * 3 + 2]); return r; };
  const rx = (a) => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
  const ry = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
  const rz = (a) => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
  const STILL = [1, 0, 0, 0, 1, 0, 0, 0, 1], sway = (tip, mid, by, speed) => (t) => mul(rx(tip), ry(mid + Math.sin(t * speed) * by));
  const terrain = sway(0.55, 0, 0.45, 0.13);
  const FRONT = { uk: 0.03, russia: -1.6 }; // the globe sways like the rest, and brings the country you point at round to the front
  const PATCH = [Math.PI / 4, Math.PI / 2], tumbled = [...PATCH]; // the tennis ball, turned so that the pull request's patch is in front
  let facing = -0.85, globe = 0; // and the other globe goes round and round, until the summit is lit: that comes to the front
  const TURN = {
    about: () => mul(rx(0.62), ry(facing)),
    activity: terrain,
    '/stats/': terrain,
    elsewhere: sway(0.2, 0, 0.42, 0.18),
    curve: sway(0.05, -0.1, 0.3, 0.24),
    surface: (t) => mul(rx(0.55), ry(0.6 + Math.sin(t * 0.17) * 0.55)),
    '/dice-bot/': () => mul(mul(rx(0.3 * die.square), ry(-0.3 * die.square)), mul(rx(die.at[0]), mul(ry(die.at[1]), rz(die.at[2])))),
    '/tennis/': () => mul(rx(tumbled[0]), ry(tumbled[1])),
    '/unixporn-dots/': sway(0.08, -0.25, 0.3, 0.2),
    '/pico-adblocker/': sway(0.42, -0.4, 0.3, 0.2),
    '/handheld-gps/': () => mul(rx(0.25), ry(globe)),
    '/homeserver/': sway(0.22, -0.42, 0.32, 0.22),
    '/markart-dev/': sway(0.12, 0, 0.7, 0.35),
    '/markfolio/': sway(0.08, -0.5, 0.14, 0.25),
    '/shellfish/': sway(-0.1, 0, 0.62, 0.28),
    '/glare/': () => STILL,
    '/research/nbody/': (t) => (crowded ? mul(rx(0.28), ry(t * 0.14)) : rx(0.72)),
    '/research/shannon-entropy/': () => rx(0.3),
    '/research/scaling-laws/': sway(0.2, -0.3, 0.26, 0.22),
    '/research/p-vs-np/': (t) => mul(rx(0.3), ry(t * 0.18)),
    '/research/tiny-lm/': sway(0, 0, 0.7, 0.25),
    '/now/': (t) => mul(rx(0.16), ry(t * 0.2)),
    '/devices/': sway(0.24, -0.3, 0.28, 0.2),
    '/shelf/': sway(0.16, -0.28, 0.34, 0.2),
    '/solutions/': (t) => mul(rx(0.52), ry(0.7 + t * 0.14)),
    '/wallpapers/': sway(0.04, 0, 0.3, 0.25),
    '/resources/': sway(0.78, 0, 0.4, 0.2),
    '/resources/agent-debate/': sway(0.18, 0, 0.42, 0.24),
  };
  // the eye behaves as the real one does (Brain in glare's main.rs): it follows the pointer, looks
  // around once that has been still for three seconds, and blinks, now and then twice
  const eye = { moved: -9e9, to: [0, 0], next: 0, blink: 2, since: null, open: 1 };
  function watch(dt, still) {
    const chance = (a, b) => a + Math.random() * (b - a);
    let to = eye.to;
    if (mouse && (still || performance.now() - eye.moved < 3000)) to = [(mouse[0] - offset[0]) / 1.2, mouse[1] - offset[1]];
    else if (!still && T >= eye.next) { to = eye.to = Math.random() < 0.3 ? [0, 0] : [chance(-0.89, 0.89), chance(-0.6, 0.6)]; eye.next = T + chance(0.5, 2.4); }
    for (let i = 0; i < 2; i++) gaze[i] += (Math.max(-1, Math.min(1, to[i])) - gaze[i]) * (1 - Math.exp(-dt * 12));
    eye.open = 1;
    if (still) return;
    if (eye.since === null && T >= eye.blink && age > 2) eye.since = T; // once it has come together
    if (eye.since === null) return;
    const k = (T - eye.since) / 0.24, up = (k - 0.35) / 0.65;
    if (k >= 1) { eye.since = null; eye.blink = T + (Math.random() < 0.15 ? 0.12 : chance(2.5, 6.5)); }
    else eye.open = Math.max(0.09, k < 0.35 ? 1 - k / 0.35 : up * up * (3 - 2 * up));
    jump = 1; // too quick for the dust to drift after it
  }
  const quarter = (t) => { const k = (t / 2.2) % 1, e = k < 0.45 ? 0 : Math.min(1, (k - 0.45) / 0.4); return (Math.floor(t / 2.2) + e * e * (3 - 2 * e)) * Math.PI / 2; };
  let smiles = true;
  const AWAY = [1, 0, 0, 0, 1, 0, 0, 26, 1]; // far above the window
  const PART = {
    '/vibe/': () => { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000; return [rz(-(d.getMinutes() + s / 60) / 60 * Math.PI * 2), rz(-s / 60 * Math.PI * 2), rz(-(d.getHours() % 12 + d.getMinutes() / 60) / 12 * Math.PI * 2)]; }, // the clock's hands
    '/glare/': () => { const lid = [1, 0, 0, 0, eye.open, 0, 0, 0, 1]; return [mul(lid, mul(ry(gaze[0] * 0.62), rx(-gaze[1] * 0.5))), lid]; }, // it watches the pointer, and blinks
    '/facial-sentiment/': (t) => { const s = Math.max(-1, Math.min(1, Math.sin(t * 0.7 + 0.5) * 3)), up = s > 0; if (up !== smiles) { smiles = up; jump = 1; } return [[1, 0, 0, 0, s, 0, 0, -(1 - s) * 0.4, 1], up ? STILL : AWAY, up ? AWAY : STILL]; }, // happy, sad, and the word for it
    '/handheld-gps/': (t) => [mul(rx(0.9), ry(t * 0.45)), mul(rx(-0.7), mul(rz(0.5), ry(-t * 0.36)))],
    '/solutions/': (t) => [ry(quarter(t)), STILL],
    '/markart-dev/': (t) => [mul(rx(0.22), ry(t * 0.22)), STILL], // the ring of beads
    '/unixporn-dots/': () => (pointedAt?.dataset.merged === undefined ? [STILL, STILL] : [[0.35, 0, 0, 0, 0.35, 0, 0, 0, -0.5], STILL]), // the picture goes to its place in the gallery
    '/pico-adblocker/': () => [falling(true), falling(false), lit() ? [0.044, 0, 0, 0, 0.044, 0, 0.109, 0.16, 0.425] : [0, 0, 0, 0, 0, 0, 0, 0, 60]], // a light that is off waits behind you
  };

  /* ------------------------------------------------------------------
     A frame
     ------------------------------------------------------------------ */
  let read = 0, last = 0, T = 0, every = 16;
  // Too slow for this many dots? Draw fewer, then fewer pixels. If that didn't
  // help it wasn't the dust (a browser saving battery, say), so put it back.
  let slow = 16, watched = 0, times = [], before = null, left = ['dots', 'pixels'], bad = 0, good = 0, patience = 10, fewer = null;
  function pace(ms) {
    if (trial || calm.matches) return;
    times.push(ms);
    if ((watched += Math.min(ms, 400)) < 1800 || times.length < 9) return;
    times = times.sort((a, b) => a - b).slice(0, Math.floor(times.length * 0.9)); // a few long ones are the page's doing
    slow = times.reduce((a, b) => a + b) / times.length;
    watched = 0; // every step is judged once
    times = [];
    if (before && slow > before.slow * 0.88) { ({ count, less } = before); left.shift(); before = null; return; } // no help: put it back, try the next thing
    const helped = before;
    before = null;
    if (slow < 25) { good++; bad = 0; return; }
    good = 0;
    if (fewer && whole()) { ({ count, less } = fewer); return; }
    if (!left.length || (!helped && ++bad < 2)) return; // once may be the page's doing
    if (left[0] === 'dots' && count <= 30000) left.shift();
    if (left[0] === 'pixels' && less < 0.5) { left = []; return; }
    before = { slow, count, less };
    if (left[0] === 'dots') count = Math.floor(count * 0.55); else less *= 0.7;
  }

  // Smooth for some time now? Then something else was busy, perhaps: the next shape gets all
  // the dots again. If that is too much, it goes straight back, and waits longer the next time
  const whole = () => count === N && less === 1;
  function again() {
    if (good < patience || whole()) return;
    fewer = { count, less };
    count = N; less = 1; good = 0; patience *= 6;
  }

  function frame(now) {
    if (stopped) return;
    loop = requestAnimationFrame(frame);
    const ms = now - (last ||= now - 16), still = calm.matches;
    if (document.hidden) { last = now; return; }
    if (!seen || (still && redraw <= 0)) { cancelAnimationFrame(loop); loop = last = 0; return; } // nothing to draw: asleep until stir()
    const idle = now - awake > 30000;
    if (idle && ms < 24) return; // nobody has touched anything for a while: 30 frames a second are enough
    last = now;
    redraw--;
    const dt = Math.min(0.055, ms / 1000 || 0.016);
    every += (Math.min(ms, 40) - every) * 0.1;
    if (now - startedAt > 3000 && !idle) pace(ms); // half the frames is not a slow graphics card
    if (!still) T += dt;
    age += dt;
    fit();
    const ease = still ? 1 : 1 - Math.exp(-dt * (root.classList.contains('desk') ? 4.5 : 14));
    for (let i = 0; i < 3; i++) { offset[i] += (offsetTo[i] - offset[i]) * ease; ground[i] += (groundTo[i] - ground[i]) * (still ? 1 : 1 - Math.exp(-dt * 4.5)); }
    size += (sizeTo - size) * ease;
    glow += (glowTo - glow) * (still ? 1 : 1 - Math.exp(-dt * 12));
    if (scene === '/dice-bot/') tumble(dt, still);
    const n = dt * 60, isWord = WORDS.has(scene); // speeds are per frame of a 60 Hz screen, and the same on a faster one
    if (drag) { spin = still ? 0 : yaw === drag.yaw ? spin * 0.6 ** n : (yaw - drag.yaw) / n; drag.yaw = yaw; } // held still, it has lost its speed when you let go
    else { yaw += spin * n; spin *= 0.94 ** n; yaw *= 1 - dt * (isWord ? 2 : 0.35); pitch *= 1 - dt * (isWord ? 2 : 0.6); } // words have to be read again soon
    const moved = mouse && mouse !== mouseWas, stays = (moved ? 0.43 : 0.86) ** n;
    for (let i = 0; i < 2; i++) wind[i] = wind[i] * stays + (moved && mouseWas ? (mouse[i] - mouseWas[i]) / n * 18 * (1 - stays) : 0);
    mouseWas = mouse;
    if (scene === '/glare/') watch(dt, still);
    if (scene === 'about') facing += (((glowTo && !still && FRONT[lastLit?.[0][0]]) || -0.85 + Math.sin(T * 0.16) * 0.5) - facing) * (1 - Math.exp(-dt * 2.5));
    if (scene === '/handheld-gps/' && !still) globe += lastLit?.[0].includes('summit') ? Math.atan2(Math.sin(-1 - globe), Math.cos(-1 - globe)) * (1 - Math.exp(-dt * 2.5)) : dt * 0.12; // turned by -1 it is a little right of the middle, so the pin is seen from the side
    if (scene === '/tennis/' && !still) for (let i = 0; i < 2; i++) tumbled[i] += lastLit?.[0].includes('flag') ? Math.atan2(Math.sin(PATCH[i] - tumbled[i]), Math.cos(PATCH[i] - tumbled[i])) * (1 - Math.exp(-dt * 2.5)) : dt * [0.35, 0.5][i];
    const mx = mouse && !still ? mouse[0] / aspect() : 0, my = mouse && !still ? mouse[1] : 0;
    const view = isWord ? mul(rx(pitch * 0.3 - my * 0.04), ry(Math.tanh(yaw) * 0.34 + mx * 0.05)) : mul(rx(pitch - my * 0.12), mul(ry(yaw + mx * 0.22), (TURN[scene] || sway(0, 0, 0.36, 0.3))(T)));
    const { room } = isWord ? shapeOf(scene) : {}, mid = room ? [room.x, builtAt, -Math.abs(view[2]) * room.w / 2] : [0, 0, 0];
    const at = offset.map((v, i) => v + (mid[i] - view[i] * mid[0] - view[i + 3] * mid[1]) * size); // a word turns round its own middle, and steps back so that no letter leaves the window
    const [part1, part2, part3 = STILL] = PART[scene]?.(T) || [STILL, STILL], paper = isLight() ? 1 : 0;

    gl.useProgram(move.p);
    gl.uniform1f(move.u('dt'), dt);
    gl.uniform1f(move.u('T'), T);
    gl.uniform1f(move.u('age'), age);
    gl.uniform1f(move.u('size'), size);
    gl.uniform1f(move.u('calm'), still || trial ? 1 : 0);
    gl.uniform1f(move.u('jump'), jump);
    gl.uniform1i(move.u('bodies'), 2);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, crowd);
    gl.activeTexture(gl.TEXTURE0);
    jump = 0;
    gl.uniformMatrix3fv(move.u('view'), false, view);
    gl.uniformMatrix3fv(move.u('part1'), false, part1);
    gl.uniformMatrix3fv(move.u('part2'), false, part2);
    gl.uniformMatrix3fv(move.u('part3'), false, part3);
    gl.uniform3f(move.u('offset'), ...at);
    gl.uniform3f(move.u('pointer'), mouse?.[0] ?? 9, mouse?.[1] ?? 9, mouse && !drag && scene !== '/glare/' ? 1 : 0);
    gl.uniform3f(move.u('wind'), wind[0], wind[1], 0);
    gl.bindVertexArray(arrays[read]);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, state[1 - read]);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.endTransformFeedback();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.disable(gl.RASTERIZER_DISCARD);
    read = 1 - read;

    gl.bindFramebuffer(gl.FRAMEBUFFER, frames[0].f);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    if (paper) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(dots.p);
    gl.uniform1f(dots.u('aspect'), aspect());
    gl.uniform1f(dots.u('px'), H / 900 * (innerWidth < 900 ? 1.25 : 1.45) * Math.min(1.7, Math.sqrt(160000 / Math.max(count, innerWidth < 900 ? 160000 : 0))));
    gl.uniform1f(dots.u('T'), T);
    gl.uniform1f(dots.u('depth'), SOLID.has(scene) ? size : 0);
    gl.uniform1f(dots.u('light'), paper);
    gl.uniform1f(dots.u('glow'), glow);
    gl.uniform1f(dots.u('rest'), others);
    gl.uniform4fv(dots.u('quiet'), quiet);
    gl.bindVertexArray(arrays[read]);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);

    if (!paper) { // the glow: blurred twice, wider the second time
      gl.useProgram(blur.p);
      gl.uniform1i(blur.u('image'), 0);
      gl.viewport(0, 0, frames[1].w, frames[1].h);
      for (const [from, to, x, y] of [[0, 1, 0.5, 0], [1, 2, 0, 0.5], [2, 1, 1.8, 0], [1, 2, 0, 1.8], [2, 1, 2.5, 0], [1, 2, 0, 2.5]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frames[to].f);
        gl.bindTexture(gl.TEXTURE_2D, frames[from].t);
        gl.uniform2f(blur.u('dir'), x / frames[1].w, y / frames[1].h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(finish.p);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, frames[2].t);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, frames[0].t);
    gl.uniform1i(finish.u('image'), 0);
    gl.uniform1i(finish.u('glow'), 1);
    gl.uniform3f(finish.u('ground'), ...ground);
    gl.uniform3f(finish.u('c1'), ...palette[1]);
    gl.uniform3f(finish.u('c2'), ...palette[3]);
    gl.uniform1f(finish.u('light'), paper);
    gl.uniform1f(finish.u('T'), T);
    gl.uniform1f(finish.u('aspect'), aspect());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!drawn && ++painted === 2) { drawn = true; root.classList.add('dusted'); }
  }
  let drawn = false, painted = 0;
  addEventListener('scroll', () => { if (root.classList.contains('desk')) return; settle(); if (tapped && (strip ? Math.abs(scrollY - strip.y) > 30 : !inView())) { tapped = false; pointAt(); bring(); } }, { passive: true });

  window.Dust = {
    ok: true,
    has, names, show, warm, settle, light, peek,
    bodies,
    remake,
    hold: (list, rest) => { held = list && [list, rest]; heldFor = asked; if (!list || !pointedAt?.isConnected) relight(); }, // stays lit while nothing is pointed at
    roll: (list) => { die.throws = [...list]; if (die.rest > 0 && !die.now) die.rest = 0; stir(); },
    drop: (blocked) => { if (calm.matches) return; drop = { blocked, t: performance.now() }; jump = 1; },
    room: (fn) => { askRoom = fn; },
    dim: (fn) => { askQuiet = fn; },
    swipe: (fn) => { onSwipe = fn; },
    info: () => ({ scene, count, ratio, slow, age, size, open: eye.open, reach: shapes.get(scene)?.reach }),
  };
})();
