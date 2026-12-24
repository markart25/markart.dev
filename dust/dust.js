// dust/dust.js — the dust. One WebGL canvas behind every page, and it stays
// there while you move around: only what it is forming changes.
//
// Every dot has a place it wants to be, a speed, and a colour it is turning
// into. The graphics card moves them all (transform feedback: a vertex shader
// writes the next positions into a buffer), so the page's own thread only has
// to work out a new shape now and then.
//
//   Dust.show('/mste/')     form this shape (see shapes.js)
//   Dust.visit(name)        another one, only for now: visit() brings back the one that belongs
//                           here, which is what show() was last asked for. Pointing at something
//                           with data-shape="name", or at a link to a page, does this by itself
//   Dust.room(fn)           fn gives the free part of the window, in px:
//                           { left, top, right, bottom }, or null for none
//   Dust.dim(fn)            fn gives the elements the dust should fade behind
//   Dust.settle()           something moved: ask both again
//   Dust.warm(name)         work a shape out ahead of time
//   Dust.light(names)       light up the parts with these names, dim the rest
//   Dust.hold(names)        the same, for as long as nothing else is pointed at
//   Dust.under(x, y)        the name of the part at this point of the window, '' for a
//                           part without one, null where there is no shape
//   Dust.remake(name, what) make it again from something new (see use in shapes.js)
//   Dust.bodies(x, y, z, k) a simulation's bodies, for the n-body page
//   Dust.more(fn)           takes in more shapes, with how they move (see things.js)
//   Dust.roll, .drop, .peek for the die, the ad blocker's board and /wallpapers/
//   Dust.thrown             what a coin or a die in dice.js lands on (demos/dice.js says so)
//
// Without WebGL 2 (or with a software renderer, which would crawl), or in a
// browser that keeps pages from reading a canvas, there is no dust: <html> gets
// the class no-dust and the wallpaper itself is shown.

(() => {
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const { N, make, has, use, ready, names, fileOf } = window.DustShapes;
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
    picture();
    document.addEventListener('wallpaper-change', picture);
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
  if (!gl || !readable()) {
    plain();
    window.Dust = { ok: false, has, names };
    for (const k of ['show', 'visit', 'light', 'hold', 'peek', 'remake', 'bodies', 'more', 'roll', 'drop', 'room', 'dim', 'settle', 'warm', 'swipe', 'near', 'under']) window.Dust[k] = () => {};
    return;
  }
  document.body.prepend(canvas);
  // The graphics card can take the canvas away (a driver restart, waking up, a phone
  // short of memory). The wallpaper stands in until it gives it back.
  let stopped = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // or it never comes back
    stopped = true;
    plain();
    canvas.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    canvas.hidden = false;
    root.classList.remove('no-dust');
    equip();
    stopped = false;
    if (scene) { upload(false); stir(); }
    if (asked) show(asked, true); // it may have been asked for something else in between
  });

  /* ------------------------------------------------------------------
     Shaders
     ------------------------------------------------------------------ */
  const MOVE = `#version 300 es
  layout(location=0) in vec3 aPlace; layout(location=1) in vec3 aSpeed; layout(location=2) in vec3 aColour;
  layout(location=3) in vec4 toPlace; layout(location=4) in vec4 toColour; layout(location=5) in vec4 seed; layout(location=7) in vec3 aAside;
  uniform float dt, T, age, size, calm, jump, loose, mend;
  uniform mat3 view, part1, part2, part3;
  uniform vec3 offset, pointer, weight, pen, puff;
  uniform vec4 line[8];
  uniform vec2 wind;
  uniform highp sampler2D bodies;
  out vec3 vPlace, vSpeed, vColour, vAside;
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
    else if (group == 8 || group == 5) q += texelFetch(bodies, ivec2((code / 10) % 256, code / 2560), 0).xyz; // 5: one that may be put somewhere else at once
    if (group == 9) q += curl(q * .7 + seed.xyz * 2.) * .16;
    else q = view * q * size + offset;
    q += normalize(seed.xyz - .5) * seed.w * loose; // shaken: a cloud round where it was

    // written in (see write): out of the finger's way, to the edge of its line. x and y are how far that is, z for how
    // long: from 1 on it lies there, below that it is on its way home
    vAside = age < .1 ? vec3(0.) : aAside;
    vAside.z = max(0., vAside.z - dt * (vAside.z < 1. ? max(mend, .7) : mend));
    float back = smoothstep(0., 1., vAside.z), k3 = 3.2 / (3.2 - q.z), edge = pen.x * (1. + .5 * seed.y * seed.y);
    vec2 aside = vAside.xy * back, was = (q.xy + aside) * k3, now = was, shove = vec2(0.);
    for (int i = 0; i < int(pen.y); i++) {
      vec2 a = line[i].xy, b = line[i].zw - a, d = now - a;
      d -= b * clamp(dot(d, b) / max(dot(b, b), 1e-8), 0., 1.);
      float far = length(d) + 1e-5;
      if (far < edge) now += d / far * (edge - far);
    }
    if (now != was) { shove = (now - was) / k3; aside += shove; shove *= .7; vAside = vec3(aside, 1. + seed.x * .6 + pen.z); back = 1.; }
    vec3 gust = vec3(0.);
    if (puff.z > 0.) { // a click: a little of it is blown away
      vec2 d = now - puff.xy;
      float n = exp(-dot(d, d) / (puff.z * puff.z));
      if (n > .04) { gust.xy = normalize(d + (seed.xw - .5) * .02) * n * puff.z * (.3 + 1.6 * seed.y); aside += gust.xy; vAside = vec3(aside, .99); gust = vec3(gust.xy * 9., n * seed.z * 1.4); }
    }
    q.xy += aside;
    if (back < 1.) q += curl(q * 2. + seed.xyz * 3.) * .16 * back * (1. - back);

    // a spring to where it belongs. Just after a change (age) it is weak and the air is rough
    float wait = seed.z * .4, k = smoothstep(wait, wait + .5, age), rough = exp(-age * 2.2);
    vec3 pull = (q - aPlace) * (4. + 30. * k) - aSpeed * (3.2 + 7. * k) + curl(aPlace * 1.25 + seed.xyz * .6) * (5.5 * rough + .05);
    // the pointer pushes it aside, and drags it along
    float z = 3.2 / (3.2 - aPlace.z);
    vec2 d = aPlace.xy * z - pointer.xy;
    float near = exp(-dot(d, d) * 22.) * pointer.z;
    pull.xy += (normalize(d + 1e-4) * 13. + wind * 5.) * near;
    pull.z += near * 6. * (seed.y - .3);
    pull += weight * (.7 + .6 * seed.x); // a phone that is moved leaves it behind
    vSpeed = aSpeed + pull * dt + gust;
    vPlace = aPlace + vSpeed * dt + vec3(shove, 0.);
    if (calm > .5 || (jump > .5 && (group == 1 || group == 2 || group == 7)) || ((group == 4 || group == 6) && age > 1.5 && distance(q, aPlace) > .7 * size) || (group == 5 && age > .7 && distance(q, aPlace) > .7 * size)) { vPlace = q; vSpeed = vec3(0); } // a drop starts again at the top, it doesn't fly back up
    vColour = calm > .5 ? toColour.rgb : mix(aColour, toColour.rgb, 1. - exp(-dt * (2. + seed.w * 3.)));
  }`;
  const NOTHING = `#version 300 es
  precision lowp float; out vec4 c; void main() { c = vec4(0); }`;
  const DOTS = `#version 300 es
  layout(location=0) in vec3 aPlace; layout(location=2) in vec3 aColour; layout(location=3) in vec4 toPlace; layout(location=4) in vec4 toColour; layout(location=5) in vec4 seed; layout(location=6) in vec2 parts;
  uniform float aspect, px, T, depth, solid, firm, glow, rest, most, least, over, grain;
  uniform mat3 view, part1;
  uniform vec4 quiet[5];
  out vec4 vColour;
  void main() {
    float z = 3.2 / max(.2, 3.2 - aPlace.z);
    vec2 p = aPlace.xy * z;
    p.x /= aspect;
    gl_Position = vec4(p, 0., 1.);
    float big = step(1.9, toColour.a), lit = mix(parts.x, parts.y, over);
    gl_PointSize = px * z * (.95 + toColour.a * 1.5 + big * 3.) * (1. + lit * glow * .3) * (toPlace.w < 8.5 ? grain : 1.);
    float a = mix(.8, .1, big) * (.82 + .18 * sin(T * (1. + seed.x * 2.) + seed.y * 6.3)) * clamp(.35 + z * .6, 0., 1.35);
    if (solid == 1.) a *= mix(.22, 1.12, smoothstep(-.3, .3, aPlace.z / depth));
    else if (solid > 1. && toPlace.w < 8.5) { // n: which way its side faces. If that is away from you it is hidden, unless it is lit up
      vec3 n = abs(toPlace.xyz);
      n = solid > 2. ? step(max(n.yzx, n.zxy), n) * sign(toPlace.xyz) : normalize(toPlace.xyz);
      if (toPlace.w > .5) n = part1 * n;
      a *= mix(1., 1.1 * max(smoothstep(-.03, .12, dot(view * n, vec3(0., 0., 3.2) - aPlace) / 3.2), lit * glow * .3), firm);
    }
    a *= mix(1., mix(rest, most, lit), glow); // one part lit up, the rest dimmed
    for (int i = 0; i < 5; i++) { // fainter behind the words
      vec2 e = abs(p - quiet[i].xy) - quiet[i].zw;
      a *= mix(.09, 1., smoothstep(-.03, .1, max(e.x, e.y)));
    }
    vColour = vec4(aColour * max(1., lit * glow * least / (max(aColour.r, max(aColour.g, aColour.b)) + .001)), a);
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
  precision highp float; in vec2 uv; uniform sampler2D image, blurred; uniform vec3 ground, c1, c2; uniform float light, T, aspect, haze; out vec4 c;
  float spot(vec2 p, vec2 at, float k) { vec2 d = p - at; return exp(-dot(d, d) * k); }
  void main() {
    vec4 s = texture(image, uv);
    vec2 p = (uv * 2. - 1.) * vec2(aspect, 1.);
    float a = spot(p, vec2(sin(T * .07) * aspect * .7, .55), .75), b = spot(p, vec2(cos(T * .05) * aspect * .8, -.8), .7);
    if (light > .5) {
      vec3 g = mix(mix(ground, c1, a * .04), c2, b * .04);
      c = vec4(g * (1. - min(s.a, 1.)) + s.rgb, 1.);
    } else {
      vec3 g = ground + (c1 * a + c2 * b) * .085, h = s.rgb * .9 + texture(blurred, uv).rgb * .95 * haze;
      float m = max(h.r, max(h.g, h.b)) + 1e-4, k = 1. - exp(-m * 1.35);
      h = mix(h / m, vec3(1.), smoothstep(1.6, 7., m) * .42) * k; // very bright dust goes white, but not all the way
      c = vec4(g * (1. - k * .8) + h, 1.);
    }
    c.rgb += (fract(sin(dot(uv, vec2(12.98, 78.23))) * 43758.5) - .5) / 255.;
  }`;
  const UNITS = { image: 0, blurred: 1, bodies: 2 }; // where the shaders find their textures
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
    let at = null;
    // the program to draw with from here on, and its uniforms: numbers, vectors and 3×3 matrices
    return (values) => {
      gl.useProgram(p);
      if (!at) { // asking how it went waits for the compiler, so that is left until the first frame
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s)));
        for (const name in UNITS) gl.uniform1i(gl.getUniformLocation(p, name), UNITS[name]);
        at = {};
      }
      for (const name in values) {
        const v = values[name], l = (at[name] ??= gl.getUniformLocation(p, name));
        if (typeof v === 'number') gl.uniform1f(l, v);
        else if (v.length === 2) gl.uniform2fv(l, v);
        else if (v.length === 3) gl.uniform3fv(l, v);
        else if (v.length === 9) gl.uniformMatrix3fv(l, false, v);
        else gl.uniform4fv(l, v);
      }
    };
  }
  let move, dots, blur, finish, state, arrays, read, toPlace, toColour, toLit, wide; // read: which of the two states is the latest
  const where = new Float32Array(256 * 64 * 4); // the places of up to 16,384 bodies of a simulation, or of a figure that moves
  function equip() { // everything that lives on the graphics card
    frames = [];
    read = 0;
    wide = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); // first of all: the answer waits for everything asked before it, compilers too
    move = program(MOVE, NOTHING, ['vPlace', 'vSpeed', 'vColour', 'vAside']); dots = program(DOTS, DOT); blur = program(SCREEN, BLUR); finish = program(SCREEN, FINISH);
    state = [buffer(begin, gl.DYNAMIC_COPY), buffer(begin.byteLength, gl.DYNAMIC_COPY)]; // the first frame fills the second
    const chance = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) chance[i] = Math.random();
    const seeds = buffer(chance, gl.STATIC_DRAW);
    toPlace = buffer(N * 16); toColour = buffer(N * 16); toLit = buffer(N * 2);
    arrays = state.map((b) => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      [0, 1, 2, 7].forEach((at, i) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 48, i * 12); });
      [toPlace, toColour, seeds].forEach((x, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 0, 0); });
      gl.bindBuffer(gl.ARRAY_BUFFER, toLit); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 2, gl.UNSIGNED_BYTE, true, 0, 0);
      return v;
    });
    gl.activeTexture(gl.TEXTURE2);
    texture(gl.NEAREST); // it stays bound there
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 256, 64, 0, gl.RGBA, gl.FLOAT, where);
    gl.activeTexture(gl.TEXTURE0);
  }

  /* ------------------------------------------------------------------
     Buffers: two copies of the dots, one read while the other is written
     ------------------------------------------------------------------ */
  const fill = (b, data, usage = gl.DYNAMIC_DRAW) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); };
  const buffer = (data, usage) => { const b = gl.createBuffer(); fill(b, data, usage); return b; };
  const texture = (filter) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const spread = (k) => (Math.random() * 2 - 1) * k, begin = new Float32Array(N * 12);
  for (let i = 0; i < N; i++) { begin[i * 12] = spread(3); begin[i * 12 + 1] = spread(2); begin[i * 12 + 2] = spread(1.7); }
  let frames = [], less = 1; // less: how many of the pixels pace() leaves
  equip();
  const target = (w, h) => {
    const t = texture(gl.LINEAR), f = gl.createFramebuffer();
    if (wide) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  function fit() {
    const ratio = Math.min(innerWidth < 900 ? 2 : 1.5, devicePixelRatio, Math.sqrt(5e6 / (innerWidth * innerHeight))) * less; // no more than five million pixels
    const w = Math.max(4, Math.floor(canvas.clientWidth * ratio)), h = Math.max(4, Math.floor(canvas.clientHeight * ratio));
    if (frames.length && w === canvas.width && h === canvas.height) return;
    canvas.width = w;
    canvas.height = h;
    frames.forEach((f) => { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); });
    frames = [target(w, h), target(w >> 2, h >> 2), target(w >> 2, h >> 2)];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); // the step that moves the dots draws nothing, but Firefox warns if these two don't go together
    gl.viewport(0, 0, w, h);
  }

  /* ------------------------------------------------------------------
     Colours, from theme.js
     ------------------------------------------------------------------ */
  const unit = (c) => c.map((v) => v / 255);
  let palette = Array(5).fill([0.6, 0.7, 1]), groundTo = [0.04, 0.05, 0.07];
  const isLight = () => root.dataset.theme === 'light';
  const readColours = () => { const c = window.__wall.colours(); if (c) { palette = c.pal.map(unit); groundTo = unit(c.bg); } };
  readColours();
  let ground = [...groundTo];
  function ramp(t, out) {
    t = Math.max(0, Math.min(0.9999, t)) * 4;
    const i = Math.floor(t), f = t - i, a = palette[i], b = palette[i + 1];
    for (let j = 0; j < 3; j++) out[j] = a[j] + (b[j] - a[j]) * f;
  }

  /* ------------------------------------------------------------------
     The shape: where it goes in the window, and how big
     ------------------------------------------------------------------ */
  const WORDS = new Set(['hello', 'contact', '/start/']); // drawn to fit the room, with the wallpaper across the whole window
  const SOLID = { surface: 1, '/handheld-gps/': 1, '/tennis/': 2, '/dice-bot/': 3, '/solutions/': 3 }; // 1: what is further back is fainter. A ball (2) and a cube (3) hide the sides that face away
  const GLOBES = new Set(['about', '/handheld-gps/', '/now/']); // drawn as things are now: day and night, and how much of today is left
  const PICTURE = '/wallpapers/', FROM_WALL = [...WORDS, PICTURE]; // drawn from the wallpaper itself
  const SIZE = { '/pico-adblocker/': 1.2, '/facial-sentiment/': 0.81, '/vibe/': 0.93, '/shellfish/': 0.84, '/research/p-vs-np/': 0.9, '/research/shannon-entropy/': 0.9, '/resources/prompt-expander/': 0.85, activity: 0.94, '/stats/': 0.94, '/handheld-gps/': 0.92, elsewhere: 0.9, '/unixporn-dots/': 0.9, '/shelf/': 0.95, '/devices/': 0.9, '/resources/learn-linux/': 0.95, '/resources/agent-debate/': 0.95 };
  const REACH = {}, NEEDS = {}; // for things.js: how far a shape goes to the sides, up and down, where that can't be measured (it may depend on the room it gets), and what it is made from
  // and how its dots are drawn at a size, for picture.js: { grain: how big, haze: how much they glow, lit, rest: how bright a lit part is, and the others then, least: a lit dot is never darker than this, ink: how strong a colour of its own is on paper }
  const LOOK = {}, looks = (name) => LOOK[name]?.(size) || {};
  const PUSH = { '/glare/': 0, elsewhere: 0.05, activity: 0.15, '/stats/': 0.15 }; // how hard the pointer pushes the dots, where it isn't 1: what you point at has to stay where it is
  const tall = () => canvas.clientHeight || innerHeight; // on phones more than innerHeight while the address bar shows (100lvh)
  const aspect = () => innerWidth / tall();
  const toDust = (x, y) => [(x / innerWidth * 2 - 1) * aspect(), 1 - y / tall() * 2];
  let scene = null, shape = null, askRoom, askQuiet = () => []; // scene: the shape on screen, by name; shape: its dots, as the graphics card has them
  let offset = [0, 0, 0], offsetTo = [0, 0, 0], size = 1, sizeTo = 1, seen = true;
  const quiet = new Float32Array(20).fill(-0.2), quietTo = quiet.slice(); // the boxes it is fainter in: middle and half their size, less than nothing for none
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
    r.y = Math.max(-1.5, Math.min(1.5, r.y)); // scrolled away on a phone it waits just outside the window: the next section needs it soon
    if (WORDS.has(scene)) {
      const now = wordRoom(r), stays = asked === scene; // or they are on their way out
      if (stays && now.w < shape.room.w * 0.9) { shapes.delete(scene); upload(true); } // a much smaller room: drawn again, or the picture round them would leave the edges empty
      const was = shape.room;
      if (stays) { sizeTo = now.w / was.w; offsetTo[0] = now.x - was.x * sizeTo; } // else they grow and shrink with it
      offsetTo = [offsetTo[0], r.y - was.y * sizeTo, 0];
    } else {
      const given = REACH[scene]?.(r), half = given && (given[1] + given[2]) / 2; // then it is drawn as big as fits, with its middle in the middle
      const { reach, up, down } = given ? { reach: given[0], up: half, down: half } : shape, phone = !root.classList.contains('desk'), end = r.h * 0.47;
      const more = phone ? Math.max(1, Math.min(1.25, 0.82 / Math.max(up, down))) : 1; // on phones a low one may be wider
      sizeTo = given?.[3] || Math.min(Math.min(0.86, r.w / 2.25, r.h / 2.05) * (given ? 1 / half : SIZE[scene] || 1) * more, (r.w - (more > 1 ? 0.11 : 0.16)) / 2 / reach);
      offsetTo = [r.x, r.y + (given ? (given[2] - given[1]) / 2 * sizeTo : 0) + (phone ? Math.max(0, Math.min(down * sizeTo - end, end - up * sizeTo)) : 0), 0]; // and one with a wide foot stands higher, clear of the buttons
    }
    if (jump) { offset = [...offsetTo]; size = sizeTo; }
    const boxes = askQuiet(scene).map((e) => e?.getBoundingClientRect()).filter((b) => b?.width && b.height);
    for (let i = 0; i < 5; i++) {
      const b = boxes[i], k = i * 4;
      if (b) quietTo.set([(b.left + b.right) / innerWidth - 1, 1 - (b.top + b.bottom) / tall(), b.width / innerWidth + 0.012, b.height / tall() + 0.014], k); else quietTo.fill(-0.2, k + 2, k + 4);
      if (jump || quiet[k + 2] < 0) quiet.set(quietTo.subarray(k, k + (jump ? 4 : 2)), k); // a new one opens from its middle
    }
    stir();
  }

  /* ------------------------------------------------------------------
     Changing shape
     ------------------------------------------------------------------ */
  const shapes = new Map();
  // how far out a shape goes to the sides when it is turned a little, and up and down as a phone
  // shows it (`low` in frame), without its loose dots and what PART puts in place (at z = 1)
  function reachOf(name, place) {
    if (REACH[name]) return {}; // see settle
    const far = [], high = [], view = mul(rx(0.16), (TURN[name] || SWAY)(0));
    for (let i = 0; i < N; i += 19) {
      const x = place[i * 4], y = place[i * 4 + 1], z = place[i * 4 + 2], group = place[i * 4 + 3] % 10;
      if (group === 8 || group === 5) return { reach: 1.05, up: 1.05, down: 1.05 }; // it is wherever the simulation puts it
      if (group === 9 || z === 1) continue;
      far.push(group === 3 ? Math.hypot(x, z) : Math.abs(x) * 0.95 + Math.abs(z) * 0.32);
      if (group === 1 || group === 2 || group === 7) { const r = Math.hypot(x, y, z); high.push(r, -r); } else high.push(view[1] * x + view[4] * y + view[7] * z); // PART may turn it any way
    }
    if (!far.length) return { reach: 1, up: 1, down: 1 }; // nothing but loose dots: no shape, or what it is made from didn't load
    const [wide, long] = [far, high].map((list) => new Float32Array(list).sort()), at = (list, k) => list[Math.floor(list.length * k)] * 1.05;
    return { reach: Math.max(0.3, at(wide, 0.995)), up: at(long, 0.995), down: -at(long, 0.005) };
  }
  const stale = (name, ms = 6e5) => GLOBES.has(name) && Date.now() - shapes.get(name)?.made > ms; // time has moved on
  const made = (name) => (name !== scene && stale(name) ? null : shapes.get(name));
  function start(name, slowly) {
    const room = WORDS.has(name) ? wordRoom(measure(name) || { x: 0, y: 0, w: 2, h: 1 }) : null;
    return Object.assign(make(name, room, slowly), { room });
  }
  function keep(name, s) {
    s.made = Date.now();
    if (!s.room) Object.assign(s, reachOf(name, s.place));
    shapes.set(name, s);
    if (shapes.size > 9) shapes.delete([...shapes.keys()].find((k) => k !== name && k !== scene && k !== base));
    return s;
  }
  // makes one a few milliseconds at a time: 160,000 dots at once would hold up two or three
  // frames. turn() waits for a good moment and says how long it is, or 0 to give up
  const growing = new Map();
  async function grow(name, turn) {
    let s = growing.get(name);
    if (!s) growing.set(name, (s = start(name, true)));
    while (s.more) {
      const ms = await turn();
      if (growing.get(name) !== s) return; // finished by the other one that asked, or out of date: whoever changes what it is made from takes it out
      if (!ms) { growing.delete(name); return; }
      s.more(performance.now() + ms);
    }
    growing.delete(name);
    keep(name, s);
  }
  const between = (wanted) => () => new Promise((go) => requestAnimationFrame(() => go(wanted() && Math.max(3, Math.min(16, every * 0.5)))));
  // the first one has no frames to fit between, but a tap on a slow phone shouldn't have to wait for all of it
  const inTurn = (wanted) => async () => { await (window.scheduler?.yield?.() ?? new Promise((go) => setTimeout(go))); return wanted() && 30; };
  let age = 0, count = N, shown = N, late = 0, redraw = 3;
  const stir = () => { redraw = 3; if (!loop && scene) { loop = requestAnimationFrame(frame); jolt = 0; listen(true); } }; // something changed: the loop may be asleep
  calm.addEventListener('change', stir);
  function upload(soft) {
    shape = made(scene) || keep(scene, start(scene));
    const { place, look } = shape, colours = new Float32Array(N * 4), paper = isLight(), c = [0, 0, 0], { ink = 0.8 } = looks(scene);
    for (let i = 0; i < N * 4; i += 4) {
      let bright = look[i + 1];
      const own = look[i + 3];
      if (own >= 0) { c[0] = (own >> 16) / 255; c[1] = ((own >> 8) & 255) / 255; c[2] = (own & 255) / 255; } else ramp(look[i], c);
      if (paper) { // on paper, brighter means darker ink
        const k = own < -1 ? -1 - own : own >= 0 ? Math.min(1, bright) : 0.45 + Math.min(1, bright) * 0.55, dark = own >= 0 ? ink : 1;
        for (let j = 0; j < 3; j++) c[j] = Math.max(0, 1 - (1 - c[j] * dark) * k);
        bright = 1;
      }
      colours[i] = c[0] * bright; colours[i + 1] = c[1] * bright; colours[i + 2] = c[2] * bright; colours[i + 3] = look[i + 2];
    }
    fill(toPlace, place);
    fill(toColour, colours);
    age = !soft ? 0 : shape.steady ? age : Math.min(age, 0.55); // in a steady one most dots are where they belong: no need to stir up all of them
    if (glowTo) light(lit, othersTo); // the dots may have been dealt out again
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
  const once = {}, load = (key, get) => (once[key] ||= get().catch((e) => { once[key] = null; throw e; })); // one that failed is tried again next time
  let ownWall = null, wallOf = '';
  const wallAt = (url) => load(url, () => pixels(window.__wall.thumb(url)).then((px) => ({ ...px, url })));
  async function getWall() {
    const url = (wallOf = window.__wall.current()), wall = await wallAt(url);
    if (wallOf !== url) return getWall(); // another one was picked meanwhile
    if (wall === ownWall) return;
    use({ wall: (ownWall = wall) });
    FROM_WALL.forEach((k) => growing.delete(k));
  }
  const fonts = () => load('fonts', () => Promise.all(['800 100px Onest', '700 30px Onest', '600 30px "JetBrains Mono"', '800 30px "JetBrains Mono"'].map((f) => document.fonts.load(f))).catch(() => {}));
  // the shapes drawn from what is written on their own page
  const text = (el, k) => (k ? el.querySelector(k) : el)?.textContent.trim() || '', words = (s) => s.split(/\s+/).filter(Boolean).length;
  const READS = {
    '/shelf/': (doc) => ({ shelf: [...doc.querySelectorAll('.shelf > li')].map((li) => ({ kind: text(li, '.sh-kind').toLowerCase(), title: text(li, '.sh-title') })).filter((t) => t.title) }),
    '/now/': (doc) => ({ doing: [...doc.querySelectorAll('.now-item')].map((el) => text(el, 'h2')) }),
    '/resources/agent-debate/': (doc) => ({ debate: [...doc.querySelectorAll('.db-transcript [data-dust]')].map((el) => {
      const [who, round] = el.dataset.dust.split('-'), paras = [...el.querySelectorAll('p:not(.db-who)')].map((p) => words(text(p)));
      return { who, round: Number(round), paras, words: paras.reduce((a, b) => a + b, 0) };
    }) }),
    '/resources/prompt-expander/': (doc) => ({ prompt: { idea: text(doc, '.px-idea'), text: text(doc, '.px-prompt') } }),
  };
  const number = document.currentScript?.src.match(/\?v=\d+/)?.[0] || ''; // of this file: those it loads have the same
  const moreOf = (file) => load(file, () => new Promise((done, fail) => { document.head.append(Object.assign(document.createElement('script'), { src: `/dust/${file}.js${number}`, onload: done, onerror: () => fail(new Error(file)) })); }));
  const needs = (name) => {
    const list = [WORDS.has(name) ? document.fonts.load('800 100px Onest').catch(() => {}) : fonts()]; // the first thing you see waits for nothing it doesn't use
    if (FROM_WALL.includes(name)) list.push(getWall());
    if (name === 'about' || name === '/handheld-gps/') list.push(load('land', () => pixels('/dust/land.png').then((land) => use({ land }))));
    if (name === 'activity' || name === '/stats/') list.push(load('days', () => (window.Desk?.file?.('/contributions.json') ?? fetch('/contributions.json').then((r) => r.json())).then((d) => use({ days: d.contributions }))));
    if (fileOf(name)) list.push(moreOf(fileOf(name)).then(() => NEEDS[name]?.()));
    if (name === '/unixporn-dots/') list.push(load('shot', () => pixels('/projects/thumbs/unixporn-dots.webp').then((shot) => use({ shot }))));
    // the page that is open is read as it stands; another one is fetched
    if (READS[name]) list.push(load(name, () => (document.querySelector('link[rel="canonical"]')?.href.endsWith(name) ? Promise.resolve(document) : fetch(name).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status)))).then((html) => new DOMParser().parseFromString(html, 'text/html'))).then((doc) => use(READS[name](doc)))));
    return Promise.all(list);
  };

  let asked = null, wanted = null, startedAt = 0, loop = 0; // asked: the shape it is on its way to; null if that one can't be made, so that asking again tries again
  let base = null, guest = null; // the shape that belongs here, and one that takes its place for as long as something is pointed at
  function belong(name) { // what Dust.show does
    clearTimeout(waiting);
    pointed = false;
    if (!subject?.isConnected || subject.closest('[inert]')) subject = null; // else it doesn't start again before you have left it: a button that showed something of its own
    if (name !== base) { held = swarm = null; if (tapped && !pointedAt?.href) pointedAt = null; } // what went with the old one
    base = name;
    guest = null;
    if (name !== asked) bring();
    return show(name);
  }
  function visit(name) {
    guest = has(name) ? name : null;
    if (guest || base) return show(guest || base);
  }
  const lacking = new Set(); // shapes made without what they are made from
  async function show(name, anew) { // anew: even if that is what it was asked for last
    if (peeked && ![name, base].includes(PICTURE)) { peeked = peeking = null; use({ picture: null }); shapes.delete(PICTURE); }
    if (name === asked && !anew) return;
    asked = wanted = name;
    const all = needs(name);
    try {
      await Promise.race([all, new Promise((_, no) => setTimeout(no, 3000, 'slow'))]);
      if (lacking.delete(name)) shapes.delete(name);
    } catch (e) { // then it goes on without. If it was only slow, it is made again when the rest is there
      lacking.add(name);
      if (e === 'slow') all.then(() => { if (wanted === name) show(name, true); }, () => {});
      else console.warn('dust:', e);
    }
    if (asked !== name || stopped) return;
    if (!innerWidth) { addEventListener('resize', () => { if (asked === name) show(name, true); }, { once: true }); return; } // a tab opened in the background may not have a size yet
    if (WORDS.has(name)) root.classList.toggle('no-words', !ready(name)); // then the heading is shown as text
    if (!ready(name)) asked = null;
    const want = asked, to = want || 'none', first = !scene, there = to === scene && made(to); // there: asked back before the other one was ready
    while (!made(to)) { // the old shape stays in motion until the new one is ready
      await grow(to, (first ? inTurn : between)(() => asked === want));
      if (asked !== want || stopped) return;
    }
    if (to !== scene) { // what went with the old one
      glowTo = 0;
      die.throws = [];
      die.rest = 0;
      drop = null;
      if (drag?.path) drag = null; // it isn't a word any more
    }
    scene = to;
    canvas.classList.toggle('words', WORDS.has(to));
    if (swarm && to === base) ride(...swarm); // the visitor had its own things there
    listen(!!loop); // the die is gone
    stood = null;
    if (calm.matches) yaw = pitch = spin = 0; // it doesn't turn back by itself there
    if (!there) { again(); upload(false); }
    relight(); // it may have been pointed at while the shape was on its way
    settle(first);
    if (first) { startedAt = performance.now(); if (trial) age = 9; }
  }
  // made from something new, between frames like any other. A page that closes puts its own back: that waits until it is shown again
  async function remake(name, what) {
    use(what);
    growing.delete(name); // half made from the old
    if ('masses' in what) { crowded = !!what.masses; stood = null; }
    if (scene !== name) { shapes.delete(name); return; }
    const was = shapes.get(name);
    lacking.add(name);
    while (asked === name && shapes.get(name) === was) await grow(name, between(() => asked === name));
    if (asked !== name || scene !== name || stopped) return;
    lacking.delete(name);
    upload(true);
    settle();
  }
  const later = window.requestIdleCallback || ((f) => setTimeout(f, 30));
  const spare = () => new Promise((go) => later((d) => go(Math.max(1, Math.min(8, d?.timeRemaining() ?? 4))), { timeout: 1200 }));
  async function warm(name) {
    if (shapes.has(name) || !has(name)) return;
    try {
      await needs(name);
      // the words are drawn to fit a room that is only known once their section is up
      if (!WORDS.has(name) && !made(name) && ready(name)) await grow(name, spare);
    } catch { /* it is tried again when it is shown */ }
  }

  let madeLight = isLight();
  document.addEventListener('colours', () => {
    readColours();
    if (madeLight !== isLight()) for (const k of ['/unixporn-dots/', PICTURE]) { shapes.delete(k); growing.delete(k); } // pictures: in light their dark parts are the ink
    madeLight = isLight();
    if (scene) { upload(true); stir(); }
  });
  document.addEventListener('theme-change', () => { ground = [...groundTo]; }); // with the words on it, not after them
  document.addEventListener('wallpaper-change', () => getWall().then(async () => {
    const at = scene;
    FROM_WALL.forEach((k) => { if (k !== at) shapes.delete(k); });
    if (FROM_WALL.includes(at)) { await grow(at, between(() => true)); if (scene === at) { upload(true); settle(); } }
    stir();
  }).catch(() => {}));
  // another wallpaper than this tab's in the picture: the one you point at on /wallpapers/ or in the menu, before you pick it.
  // It stays until peek() or another page. sorted: with its colours fallen out of it, into heaps. Gives the names of its parts once it is there
  let peeked = null, peeking = null;
  function peek(url = null, sorted = false) {
    const want = url && `${url} ${sorted}`, still = () => peeked === want; // or it has moved on
    if (!still()) { peeked = want; peeking = paint(url, sorted, still).catch(() => null); }
    return peeking;
  }
  async function paint(url, sorted, still) {
    const [picture] = url ? await Promise.all([wallAt(url), needs(PICTURE)]) : [null];
    if (!still()) return null;
    use({ picture: picture && { ...picture, sorted } });
    growing.delete(PICTURE);
    if (scene === PICTURE) await grow(PICTURE, between(still)); else shapes.delete(PICTURE);
    if (!still() || scene !== PICTURE) return null;
    upload(true);
    relight();
    return shape.names;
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
  let mouse = null, mouseWas = null, wind = [0, 0], push = 0, lean = [0, 0], yaw = 0, pitch = 0, spin = 0, stood = null, drag = null, onSwipe = null, awake = performance.now(); // stood: how the shape was turned, where and how big, in the last frame
  const BARE = '#dust, html, body, main, .ws'; // what the pointer is on when it is on the dust
  const wake = () => { awake = performance.now(); };
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove', 'scroll']) addEventListener(ev, wake, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    wake();
    if (!document.hidden && !stopped && stale(scene)) { shapes.delete(scene); upload(true); stir(); } // a tab that was left open
  });
  setInterval(() => { if (!document.hidden && !stopped && stale(scene, 36e5)) remake(scene, {}); }, 6e4); // and one that stayed in view, or the laptop slept
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary || !e.target.matches?.(BARE)) return;
    drag = { yaw, x: e.clientX, y: e.clientY, id: e.pointerId };
    if (!WORDS.has(scene) || asked !== scene) return;
    const at = toDust(e.clientX, e.clientY);
    pen[0] = 0.012; // the tip of it, for now
    Object.assign(drag, { path: [at, at], run: 0, was: wrote, more: performance.now() - wrote < 4000, sure: e.pointerType !== 'touch' || root.classList.contains('desk') }); // more: to what is written there already
    try { e.target.setPointerCapture(e.pointerId); } catch { /* it has let go already */ } // the words it may run over neither answer nor get selected
    stir();
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && !drag) return;
    if (drag && !e.buttons) drag = null; // let go where the page couldn't see it
    mouse = toDust(e.clientX, e.clientY);
    eye.moved = performance.now();
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.path) { trace(e); return; }
    yaw += (e.clientX - drag.x) * 0.0075;
    pitch = Math.max(-1.1, Math.min(1.1, pitch + (e.clientY - drag.y) * 0.0055));
    drag.x = e.clientX;
    drag.y = e.clientY;
    stir();
  });
  const letGo = (e) => {
    if (drag && finger && onSwipe && e.type === 'pointerup' && performance.now() - finger.t < 800) {
      const dx = e.clientX - finger.x, dy = e.clientY - finger.y, far = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      // in words it could be a line as well. That one comes to rest at its end, or bends, or there are lines already
      const swiped = !drag.path || (Math.hypot(...wind) > (drag.more ? 0.8 : 0.25) && drag.run < 1.15 * Math.hypot(dx, dy) * 2 / tall());
      if (Math.abs(far) > 60 && swiped) { yaw = 0; stood = null; onSwipe(-Math.sign(far)); }
    }
    if (drag?.path) {
      if (calm.matches) setTimeout(stir, 4600); // it is asleep by the time the dots may go back
      else if (!drag.far && e.type === 'pointerup') { puff = [...toDust(e.clientX, e.clientY), tip() * 1.9]; wrote = drag.was; }
      wind = [0, 0]; // the pointer blows again when it moves again
    }
    if (e.pointerType === 'touch') mouse = null;
    drag = null;
  };
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  addEventListener('pointerout', (e) => { if (!e.relatedTarget) mouse = null; }); // out of the window. Safari says it this way too

  /* ------------------------------------------------------------------
     Words don't turn. They can be written in, like the dust on a window: the dots go out of the
     finger's way and lie along its line, and a while after the last one they drift back. A click
     only blows a few away. On a phone a finger has to set out sideways, up and down it scrolls
     ------------------------------------------------------------------ */
  const line = new Float32Array(32), pen = [0, 0, 0]; // line: what this frame adds to it, eight pieces at most, each from x, y to x, y. pen: half its width, how many pieces, how much longer it stays than the first one
  let puff = [0, 0, 0], wrote = -9e9, began = 0; // puff: where, and how wide, in the frame in which it starts. wrote: when a finger was last in it
  const tip = () => 0.046 * Math.max(0.6, Math.min(1, aspect() * 1.3)); // of the finger: finer on a phone, where the words are small
  function trace(e) {
    const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y), all = e.getCoalescedEvents?.() || [];
    for (const p of all.length ? all : [e]) {
      const at = toDust(p.clientX, p.clientY), was = drag.path[drag.path.length - 1], step = Math.hypot(at[0] - was[0], at[1] - was[1]);
      if (step > 0.003) { drag.path.push(at); drag.run += step; }
    }
    drag.far ||= dx + dy > 5;
    drag.sure ||= dx > Math.max(8, dy);
    stir();
  }
  const gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  function curve(path, t) { // a smooth line through the points
    const i = Math.min(path.length - 2, Math.floor(t)), k = t - i, a = path[i - 1], b = path[i], c = path[i + 1], d = path[i + 2] || c, long = gap(b, c);
    return [0, 1].map((j) => b[j] + (c[j] - b[j]) * k * k * (3 - 2 * k) + long * k * (1 - k) * ((c[j] - a[j]) / gap(a, c) * (1 - k) - (d[j] - b[j]) / gap(b, d) * k));
  }
  function write(dt, now) {
    pen[1] = 0;
    if (!drag?.path || !drag.sure) return;
    const { path } = drag, n = path.length - 2;
    let from = path[1], long = 0;
    for (let i = 1; i <= n; i++) long += gap(path[i], path[i + 1]);
    if (now - wrote > 6000) began = now;
    wrote = now;
    pen[0] += (tip() * (1.06 - 0.4 * Math.min(1, long / dt / 6)) - pen[0]) * eased(dt, 14); // thinner when it is quick
    pen[1] = n ? Math.min(8, Math.ceil(long / 0.03)) : 1;
    pen[2] = Math.min(2, (now - began) / 4000);
    for (let i = 0; i < pen[1]; i++) {
      const to = n ? curve(path, 1 + (i + 1) / pen[1] * n) : from;
      line.set(from, i * 4);
      line.set(to, i * 4 + 2);
      from = to;
    }
    path.splice(0, n);
  }

  /* ------------------------------------------------------------------
     On a phone the dust has weight. Turn the phone and the shape stays behind for a moment, move
     it and the dots lag, tip it and they sag to the low side, shake it and the shape comes apart
     until you hold still. Android gives a page these numbers without asking. An iPhone wants a
     question answered first, which this site doesn't ask, so there nothing comes
     ------------------------------------------------------------------ */
  const NONE = [0, 0, 0], touched = matchMedia('(pointer: coarse)');
  let felt = null, usual = null, turning = NONE, moving = NONE, behind = NONE, feltAt = 0, jolt = 0, loose = 0, hits = 0, hitAt = 0, listening = false, sideways = 0; // felt: gravity, seen from the screen; usual: the same, over the last second; behind: how far the shape has stayed back, round x, y and z
  const upright = (x, y, z, c = Math.cos(sideways), s = Math.sin(sideways)) => [x * c - y * s, x * s + y * c, z]; // from the phone's own axes to the screen's
  function feel({ accelerationIncludingGravity: all, acceleration: own, rotationRate: turn, interval }) {
    if (typeof all?.x !== 'number') return; // no sensors: it says so once
    const angle = (screen.orientation?.angle || 0) * Math.PI / 180, now = upright(all.x, all.y, all.z), was = felt;
    if (angle !== sideways) { sideways = angle; felt = usual = null; behind = NONE; return; }
    felt = typeof own?.x === 'number' ? upright(all.x - own.x, all.y - own.y, all.z - own.z) : was ? was.map((v, i) => v + (now[i] - v) * 0.12) : now;
    usual ||= felt;
    moving = now.map((v, i) => v - felt[i]);
    const hard = Math.hypot(...moving), t = (feltAt = performance.now());
    jolt = Math.max(jolt, hard);
    if (typeof turn?.alpha === 'number') turning = upright(turn.alpha, turn.beta, turn.gamma).map((v) => v * Math.PI / 180);
    else if (was) turning = [0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3; return (was[k] * felt[j] - was[j] * felt[k]) / 96 * 1000 / (interval || 16); }); // no gyroscope: from how gravity has turned
    if (hard > 18 && t - hitAt > 80) { hits = t - hitAt < 400 ? hits + 1 : 1; hitAt = t; }
    else if (hits && t - hitAt > 400) { if (hits > 2) document.dispatchEvent(new Event('shaken')); hits = 0; } // to and fro and still again, not one bump: demos/dice.js rolls
    if (hard > 1.5 || Math.hypot(...turning) > 0.4) wake();
  }
  function listen(on) { // only while there is dust to be seen, as the sensors take power, or a die to be rolled
    if ((on = (on || asked === '/dice-bot/' || !!window.Dust.thrown) && touched.matches && !calm.matches) === listening) return;
    listening = on;
    window[on ? 'addEventListener' : 'removeEventListener']('devicemotion', feel);
    felt = usual = null;
    turning = moving = NONE;
  }
  Object.assign(window.DustShapes.kit, { turned: () => [yaw, pitch], felt: () => felt }); // for a shape that has weight in it (now.js): how far you have turned it, and which way is down for a phone

  /* ------------------------------------------------------------------
     Lighting up a part of the shape: point at anything with data-dust="name
     name …" on it and the parts with those names (dust/shapes.js) stand out
     ------------------------------------------------------------------ */
  let glow = 0, glowTo = 0, others = 0.3, othersTo = 0.3, lit = [], over = 1; // others: how bright the rest stays; lit: the names; over: how far the light has moved over to them
  const bright = new Uint8Array(N * 2); // for each dot, before and now
  function light(names, rest = looks(scene).rest ?? 0.3) { // and says whether this shape has any of them
    lit = names || [];
    const { pieces, names: known } = shape || {}, on = new Uint8Array((known?.size || 0) + 1);
    for (const p of lit.flatMap((n) => known?.get(n) ?? [])) on[p] = 255;
    glowTo = on.includes(255) ? 1 : 0;
    stir();
    if (!glowTo) return false;
    othersTo = rest;
    for (let i = 0, k = 0; i < N; i++, k += 2) {
      const now = on[pieces[i]];
      bright[k] = glow < 0.05 ? now : bright[k] + (bright[k + 1] - bright[k]) * over;
      bright[k + 1] = now;
    }
    over = 0;
    fill(toLit, bright);
    return true;
  }
  let pointedAt = null, pointedSince = 0, leaving = 0, held = null; // held: { names, rest }, for the shape that belongs here
  const namesOf = (el) => el.dataset.dust?.split(' ') || [el.querySelector('.sh-title, h2')?.textContent.trim()]; // things on the shelf and on /now/ go by their title
  const LINES = '[data-dust], .shelf > li, .now-item';
  const dusty = (e) => e?.target.closest?.(LINES) || null;
  const pointAt = (e) => {
    const el = dusty(e);
    if (el === pointedAt) return;
    pointedAt = el;
    pointedSince = performance.now();
    clearTimeout(leaving);
    if (el) relight(); else leaving = setTimeout(relight, 120); // or it would blink in the gaps between the lines of a list
  };
  // what is pointed at, or the line around it, or else what is held
  function relight() {
    for (let el = pointedAt?.isConnected && pointedAt; el; el = dusty({ target: el.parentElement })) if (light(namesOf(el))) return;
    light(held?.names, held?.rest);
  }
  // the other way round: what is at a point of the window. The name of the part (of those that stand still), '' for
  // the rest of the shape, null for none of it. `which` says what names count. One dot in forty is enough to tell
  let seenFrom = null; // how the shape is turned
  function under(x, y, which) {
    if (!seenFrom || !shape?.pieces) return null;
    const [mx, my] = toDust(x, y), view = seenFrom, { place, pieces, names: known } = shape;
    const out = which && new Set([...known].filter(([name]) => !which(name)).map(([, n]) => n));
    let near = 0.09 ** 2, hit = 0, any = false;
    for (let i = 0; i < N; i += 40) {
      const code = place[i * 4 + 3], rides = code % 10 === 8 || code % 10 === 5, on = Math.floor(code / 10) * 4; // on body n of a simulation: it is wherever that is
      if (pieces[i] ? out?.has(pieces[i]) : any || rides || code % 10 === 9) continue; // 9 is loose dust
      const [x, y, z] = [0, 1, 2].map((j) => place[i * 4 + j] + (rides ? where[on + j] : 0));
      const q = (k) => (view[k] * x + view[k + 3] * y + view[k + 6] * z) * size + offset[k], close = 3.2 / (3.2 - q(2));
      const far = (q(0) * close - mx) ** 2 + (q(1) * close - my) ** 2;
      if (far >= near) continue;
      if (pieces[i]) { near = far; hit = pieces[i]; } else any = true;
    }
    return hit ? [...known].find(([, n]) => n === hit)?.[0] : any ? '' : null;
  }
  // the line of sight through a point of the window, for a shape that knows what it looks like: two points of it, in the shape's own measure
  const sight = (x, y) => seenFrom && [[0, 0, 3.2], [...toDust(x, y), 0]].map((p) => { const [a, b, c] = p.map((v, i) => (v - offset[i]) / size), m = seenFrom; return [0, 3, 6].map((i) => m[i] * a + m[i + 1] * b + m[i + 2] * c); });
  Object.assign(window.DustShapes.kit, { sight, stir, letGo: () => { drag = null; } }); // letGo: a shape that is turned by hand in a way of its own takes the drag over (globe.js)
  document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') pointAt(e); });
  document.addEventListener('focusin', (e) => { if (e.target.matches?.(':focus-visible')) pointAt(e); });
  document.addEventListener('focusout', (e) => { if (!tapped || pointedAt?.contains(e.target)) pointAt(); });
  root.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') pointAt(); }); // out of the window: Firefox tells <html>, but not the document
  // a finger can't point, so it taps, as long as the shape is on screen to answer. The same tap again, or one anywhere else, lets go
  let finger = null, tapped = false;
  const inView = () => seen && offsetTo[1] < 0.88; // more than half of it is below the bar
  addEventListener('pointerdown', (e) => { finger = e.pointerType === 'touch' && e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now(), on: e.target } : null; }, true);
  addEventListener('pointerup', (e) => { // a finger that scrolls ends in pointercancel
    if (!finger || e.pointerType !== 'touch' || Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > 10) return;
    const el = dusty(e);
    if (linesAt(e)[0]?.matches('.tr-item')) return; // see the click below
    if (strip && e.target === canvas) hush = performance.now();
    if (told.length) tell();
    tapped = !!el && el !== pointedAt && !e.target.closest('.contrib-cell, .day-pop'); // a day opens its popup, which lights it
    const away = tapped && (!!strip || !inView()), was = strip, own = e.target.closest('a, button, input, select, textarea, label, summary, canvas, img, [tabindex="0"], .js-copy'); // own: that does something of its own
    if (away && own) tapped = false;
    pointAt(tapped ? e : null);
    if (was && own) setTimeout(() => { if (strip === was) bring(); }, 120); // unless its click wants the strip there again (near): it would blink
    else bring(away && tapped && (glowTo || (guest && namesOf(el).some(inBase))) ? e.clientY : 0); // the click that comes now sends the guest away
  });
  let hush = 0; // a tap on the strip sends it away, and its click would press what was under it
  addEventListener('click', (e) => { if (e.detail && performance.now() - hush < 400) { hush = 0; e.preventDefault(); e.stopPropagation(); goBack(0); } }, true);
  // Further down a page on a phone the shape has scrolled away: then a strip of it comes to the line you tapped,
  // under the bar or, for a line near the top, along the bottom. The next tap or a scroll sends it back.
  // near() does the same for a button that gave the dust something to show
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

  function near(el) {
    if (root.classList.contains('desk') || (!strip && seen && Math.abs(offsetTo[1]) < 0.64)) return; // it is there to be seen
    const r = el.getBoundingClientRect();
    tapped = true;
    bring((r.top + r.bottom) / 2);
  }

  /* ------------------------------------------------------------------
     Point at something and the dust turns into it, until you point elsewhere: into what its data-shape
     names (several take turns, and each word in a line can have its own), or into where a link goes.
     Tab does the same and a finger taps. It waits a moment first, so crossing a list changes nothing.
     data-shape="" keeps a link out of this, and so does data-dust with a part of the shape that is there
     ------------------------------------------------------------------ */
  let subject = null, waiting = 0, pointed = false, tappedAt = 0; // subject: what is pointed at. pointed: the guest is here because of that, not because a script asked for it
  const SHAPED = '[data-shape]:not(html, body, main), a[href]:not(.prow)'; // <main> names its page's own, and pointing at a row of projects chooses it (home.js)
  const ROWS = '[data-shape]:not(p :is(span, strong, a)), :is(.ew, .tl-list) a';
  const roomy = () => root.classList.contains('desk'), inBase = (part) => shapes.get(base)?.names.has(part), tidy = (path) => path.replace(/index\.html$/, '');
  function goal(link) { // a page; or on the home page what was made with a tool (stack.js), or a section that looks the same from anywhere
    const path = link.origin === location.origin ? tidy(link.pathname) : '', tool = path === '/' && link.search.match(/[?&]tool=(\w+)/)?.[1];
    if (tool) return `made-with-${tool}`;
    return path === tidy(location.pathname) ? '' : path !== '/' ? path : (link.closest('article') && link.hash.match(/about|activity|elsewhere/)?.[0]) || '';
  }
  function shapedAt(t) { // the element that says so, and the shapes it names
    for (let el = t?.closest?.(SHAPED); el; el = el.parentElement?.closest(SHAPED)) {
      const { shape } = el.dataset, lights = shape === undefined && t.closest('[data-dust]');
      if (shape === '' || (lights && el.contains(lights) && lights.dataset.dust.split(' ').some(inBase))) return null;
      const names = (shape ?? goal(el)).split(' ').filter(has);
      if (names.length) return { el, names };
    }
    return null;
  }
  // a hand on its way to somewhere else: what it only crosses isn't meant
  let way = { x: 0, y: 0, t: 0, v: 0 };
  addEventListener('pointermove', (e) => {
    const t = performance.now(), v = Math.hypot(e.clientX - way.x, e.clientY - way.y) / Math.max(4, t - way.t);
    way = { x: e.clientX, y: e.clientY, t, v: (way.v + v) / 2 };
  }, { passive: true, capture: true });
  const passing = () => way.v > 0.5 && performance.now() - way.t < 60; // pixels in a millisecond
  function become({ el, names }, wait) {
    clearTimeout(waiting);
    subject = el;
    let i = Math.max(0, names.indexOf(guest)); // from a word on to the rest of its line: it goes on from there
    const next = () => {
      if (!el.isConnected) { goBack(0); return; }
      pointed = true;
      visit(names[i]);
      if (names.length < 2 || calm.matches) return;
      i = (i + 1) % names.length;
      warm(names[i]);
      waiting = setTimeout(next, 3600);
    };
    if (!wait) { next(); return; }
    needs(names[i]).catch(() => {}); // what it is made from is fetched while you wait
    const arrive = () => { if (passing()) waiting = setTimeout(arrive, 40); else next(); };
    waiting = setTimeout(() => { warm(names[i]); waiting = setTimeout(arrive, wait - 60); }, 60);
  }
  function goBack(wait) {
    clearTimeout(waiting);
    subject = null;
    if (guest && pointed) waiting = setTimeout(visit, wait);
  }
  // It takes a move to begin: pointerover also comes when a page opens, or a list scrolls, under a pointer at rest
  for (const ev of ['pointerover', 'pointermove']) document.addEventListener(ev, (e) => {
    if (e.pointerType === 'touch' || !roomy()) return;
    const at = shapedAt(e.target);
    if ((at?.el || null) === subject) return;
    if (subject) goBack(subject.matches('[data-shape]') ? 240 : 420);
    if (at && ev === 'pointermove' && !e.buttons) become(at, guest || at.el.matches(ROWS) ? 110 : 260); // something among the words has to be meant
  }, { passive: true });
  root.addEventListener('pointerleave', (e) => { if (subject && e.pointerType !== 'touch') goBack(240); });
  document.addEventListener('keyup', (e) => { // not focusin: the row you come back to from its page would bring that page's shape along
    const at = e.key === 'Tab' && roomy() && e.target.matches?.(':focus-visible') && shapedAt(e.target);
    if (at && at.el !== subject) become(at, 110);
  });
  document.addEventListener('focusout', (e) => { if (subject?.contains(e.target)) goBack(500); });
  // A finger taps the line, and so does a mouse where everything is in one column. The same tap again, one anywhere else
  // or a scroll lets go. What does something of its own when it is pressed only does that
  addEventListener('click', (e) => {
    if (roomy() && (e.pointerType ? e.pointerType !== 'touch' : !matchMedia('(hover: none)').matches)) return;
    const on = finger?.on || e.target; // the line under a strip of dust gets the click of a tap on that
    const at = on.closest?.('a, button, input, select, textarea, label, summary, [role="button"], .js-copy') ? null : shapedAt(on);
    if (finger && at && at.el === subject && tapped && glowTo && subject.contains(pointedAt)) return; // another part of the same shape
    if (!finger) { tapped = false; bring(); }
    if (!at || at.el === subject) { goBack(0); return; }
    tappedAt = scrollY;
    become(at, 0);
    near(at.el); // the shape may be far up the page
  });

  /* ------------------------------------------------------------------
     A shape is a map of its page as well: point at a part of it and the lines
     about that part are marked, click it and the page goes to the first of them.
     On the pages in elsewhere, stats included, it goes there by itself once the
     pointer stays. In projects and research it marks the numbers beside it
     ------------------------------------------------------------------ */
  let told = [], aim, aiming = 0, going = 0, pressed = [0, 0];
  const folded = (el) => !el.closest('summary') && el.parentElement.closest('details:not([open])');
  function linesAt(e) {
    const desk = root.classList.contains('desk'), on = (desk || inView()) && !canvas.classList.contains('throws') && e.target.matches?.(BARE) && (document.querySelector('.win-doc') || (desk ? document.querySelector('.ws-about.is-active, .ws:is(.ws-projects, .ws-research).is-active .pv.is-shown:not(.pv-all)') : scene === window.Desk?.aboutShape && document.getElementById('tool-results')));
    const lines = [...(on ? on.querySelectorAll(LINES) : [])].filter((el) => el.getClientRects().length && !folded(el)).map((el) => ({ el, names: namesOf(el) }));
    const known = new Set(lines.flatMap((l) => l.names)), name = known.size ? under(e.clientX, e.clientY, (n) => known.has(n)) : null;
    const about = lines.filter((l) => l.names.includes(name)), least = Math.min(...about.map((l) => l.names.length)); // not the line about all of them
    if (/^\d{4}-/.test(name) && least > 1) return []; // a day is in a month, a weekday, a streak: only what is about that very day
    return about.filter((l) => l.names.length === least).map((l) => l.el);
  }
  function goTo(lines, always) { // to the middle of the page, unless they are in plain view already
    const behavior = calm.matches ? 'instant' : 'smooth', page = lines[0].closest('.win-scroll');
    if (!page) { lines[0].scrollIntoView({ block: 'center', behavior }); return; }
    const own = root.classList.contains('desk'), top = own ? page.getBoundingClientRect().top : document.getElementById('bar')?.offsetHeight || 0, height = own ? page.clientHeight : innerHeight - top, edge = height * 0.08;
    const spots = lines.map((el) => el.getBoundingClientRect()), from = spots[0].top - top, all = Math.max(...spots.map((r) => r.bottom)) - spots[0].top, tall = all > height * 0.8 ? spots[0].height : all;
    if (!always && from >= edge && from + tall <= height - edge) return;
    (own ? page : document.scrollingElement).scrollBy({ top: from - Math.max(edge, (height - tall) / 2), behavior });
  }
  const typing = () => document.activeElement?.matches('input:not([type="range"], [type="checkbox"], [type="radio"]), textarea, select');
  function tell(lines = []) {
    clearTimeout(aiming);
    clearTimeout(going);
    aim = lines[0];
    const { ws } = document.body.dataset; // stats is in elsewhere as well, but there is a tower for every day there, so it waits longer
    if (aim?.closest('.win-scroll') && /^(elsewhere|activity)$/.test(ws)) going = setTimeout(() => { if (!typing()) goTo(lines); }, ws === 'activity' ? 500 : 140);
    for (const [els, on] of [[told, false], [lines, true]]) els.forEach((el) => el.classList.toggle('is-told', on));
    told = lines;
    canvas.classList.toggle('answers', !!aim);
    pointAt(aim && { target: aim });
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || e.buttons) return;
    const lines = linesAt(e);
    if (lines[0] === aim) return;
    aim = lines[0];
    clearTimeout(aiming);
    aiming = setTimeout(tell, 60, lines); // not every part the pointer runs over
  }, { passive: true });
  for (const [on, by] of [[root, 'pointerleave'], [document, 'page']]) on.addEventListener(by, (e) => { if (e.pointerType !== 'touch' && (aim || told.length)) tell(); }); // a finger leaves after every tap
  addEventListener('wheel', () => clearTimeout(going), { passive: true });
  addEventListener('pointerdown', (e) => { pressed = [e.clientX, e.clientY]; });
  addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 5 || root.classList.contains('bare')) return; // the end of a drag
    const lines = linesAt(e);
    if (!lines.length || lines[0].closest('.pv')) return; // a click on a project's shape opens its page (home.js)
    if (lines[0].matches('.tr-item')) { // and so does one on something made with a tool, but a finger's first tap only says which it is
      if (finger && lines[0] !== told[0]) tell(lines); else if (finger) lines[0].click();
      return;
    }
    tell(lines);
    clearTimeout(going);
    goTo(lines, true);
  });

  /* ------------------------------------------------------------------
     Two pages talk to their shape: the die lands on what dice-bot rolled, and
     the domain you type falls onto the ad blocker's board
     ------------------------------------------------------------------ */
  const TAU = Math.PI * 2, HALF = Math.PI / 2, FACE = { 1: [0, 0], 2: [HALF, 0], 3: [0, -HALF], 4: [0, HALF], 5: [-HALF, 0], 6: [0, Math.PI] };
  const die = { at: [0.5, -0.62, 0], throws: [], now: null, rest: 0, square: 0, shows: 0 }; // rest: how long it still lies there; square: how much it is turned to show one face
  function tumble(dt, still) {
    const told = !die.now && !die.throws.length && glowTo && +lit.find((n) => n.startsWith('face-'))?.slice(5);
    if (told && told !== die.shows) { // the page is about this side: it comes to the front
      if (still) die.throws = [told]; else die.now = { from: die.at, to: [...FACE[told], 0].map((v, i) => v + TAU * Math.round((die.at[i] - v) / TAU)), t: 0, square: die.square, lit: true };
      die.shows = told;
    }
    if (still) {
      if (!die.throws.length) return;
      die.shows = die.throws.pop();
      die.throws = [];
      die.at = [...FACE[die.shows], 0];
      die.square = 1;
      light([`face-${die.shows}`]);
      return;
    }
    if (!die.now && die.throws.length && die.rest <= 0) {
      light(); // until it has landed
      die.shows = die.throws.shift();
      const to = [...FACE[die.shows], 0].map((v, i) => v + TAU * Math.ceil((die.at[i] - v) / TAU + [0.8, 0.7, 0.3][i])); // that face, after most of a turn
      die.now = { from: die.at, to, t: 0, square: die.square, lit: false };
    }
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
  let swarm = null; // the last of them, for when their shape comes back
  function bodies(x, y, z, scale) {
    swarm = [x, y, z, scale, x.length];
    if (scene === base) ride(...swarm);
    if (!stopped) stir();
  }
  function ride(x, y, z, scale, many) { // the same from within a frame, see things.js
    const n = Math.min(16384, many);
    for (let i = 0; i < n; i++) { where[i * 4] = x[i] * scale; where[i * 4 + 1] = y[i] * scale; where[i * 4 + 2] = z[i] * scale; }
    if (stopped) return;
    gl.activeTexture(gl.TEXTURE2);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, Math.ceil(n / 256), gl.RGBA, gl.FLOAT, where);
    gl.activeTexture(gl.TEXTURE0);
  }
  let drop = null, jump = 0;
  // the board's LED does what main.py makes it do: on, or as the line you point at says. That
  // the board stopped something shows for 0.1 s instead of its 0.03: two frames are easy to miss
  const LED = { connecting: (t) => t % 1000 < 500, failed: (t) => t % 200 < 100, blocked: (t) => t % 1800 > 100 };
  let ledWas = true;
  function ledOn() {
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
  const SWAY = sway(0, 0, 0.36, 0.3); // how a shape turns that isn't in TURN
  const terrain = sway(0.55, 0, 0.45, 0.13);
  let globe = 0; // the one on /handheld-gps/, see STEP
  const PATCH = [Math.PI / 4, Math.PI / 2], tumbled = [...PATCH]; // the tennis ball, turned so that the pull request's patch is in front
  let cube = 0.7; // the puzzle cube on /solutions/
  let crowded = false; // the n-body shape is the demo's own bodies now
  const TURN = {
    activity: terrain,
    '/stats/': terrain,
    elsewhere: sway(0.2, 0, 0.42, 0.18),
    curve: sway(0.05, -0.1, 0.3, 0.24),
    surface: (t) => mul(rx(0.55), ry(0.6 + Math.sin(t * 0.17) * 0.55)),
    '/dice-bot/': () => mul(mul(rx(0.3 * die.square), ry(-0.3 * die.square)), mul(rx(die.at[0]), mul(ry(die.at[1]), rz(die.at[2])))),
    '/tennis/': () => mul(rx(tumbled[0]), ry(tumbled[1])),
    '/unixporn-dots/': sway(0.08, -0.25, 0.3, 0.2),
    '/pico-adblocker/': sway(0.62, -0.4, 0.3, 0.2),
    '/handheld-gps/': () => mul(rx(0.25), ry(globe)),
    '/homeserver/': sway(0.22, -0.42, 0.32, 0.22),
    '/markfolio/': sway(0.08, -0.3, 0.14, 0.25),
    '/shellfish/': sway(-0.1, 0, 0.62, 0.28),
    '/glare/': () => STILL,
    '/research/nbody/': (t) => (crowded ? mul(rx(0.28), ry(t * 0.14)) : rx(0.72)),
    '/research/shannon-entropy/': () => rx(0.3),
    '/research/scaling-laws/': sway(0.2, -0.3, 0.26, 0.22),
    '/research/p-vs-np/': (t) => mul(rx(0.3), ry(t * 0.18)),
    '/research/tiny-lm/': sway(0, 0, 0.7, 0.25),
    '/devices/': sway(0.24, -0.3, 0.28, 0.2),
    '/shelf/': sway(0.16, -0.28, 0.34, 0.2),
    '/solutions/': () => mul(rx(0.52), ry(cube)),
    '/resources/': sway(0.38, 0, 0.35, 0.2),
    '/resources/agent-debate/': sway(0.18, 0, 0.42, 0.24),
  };
  // the eye behaves as the real one does (Brain in glare's main.rs): it follows the pointer, looks
  // around once that has been still for three seconds, and blinks, now and then twice
  const eye = { at: [0, 0], moved: -9e9, to: [0, 0], next: 0, blink: 2, since: null, open: 1 };
  function watch(dt, still) {
    const chance = (a, b) => a + Math.random() * (b - a);
    let to = eye.to;
    if (mouse && (still || performance.now() - eye.moved < 3000)) to = [(mouse[0] - offset[0]) / 1.2, mouse[1] - offset[1]];
    else if (!still && T >= eye.next) { to = eye.to = Math.random() < 0.3 ? [0, 0] : [chance(-0.89, 0.89), chance(-0.6, 0.6)]; eye.next = T + chance(0.5, 2.4); }
    for (let i = 0; i < 2; i++) eye.at[i] += (Math.max(-1, Math.min(1, to[i])) - eye.at[i]) * eased(dt, 16);
    eye.open = 1;
    if (still) return;
    if (eye.since === null && T >= eye.blink && age > 2) eye.since = T; // once it has come together
    if (eye.since === null) return;
    const k = (T - eye.since) / 0.24, up = (k - 0.35) / 0.65;
    if (k >= 1) { eye.since = null; eye.blink = T + (Math.random() < 0.15 ? 0.12 : chance(2.5, 6.5)); }
    else eye.open = Math.max(0.09, k < 0.35 ? 1 - k / 0.35 : up * up * (3 - 2 * up));
    jump = 1; // too quick for the dust to drift after it
  }
  // what goes on from frame to frame. What you point at comes round to the front, the shortest way
  const eased = (dt, speed) => 1 - Math.exp(-dt * speed);
  const shortest = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const STEP = {
    '/dice-bot/': tumble,
    '/glare/': watch,
    '/handheld-gps/'(dt, still) { // goes round and round. At -1 the summit is a little right of the middle, so the pin is seen from the side
      if (!still) globe += lit.includes('summit') ? shortest(globe, -1) * eased(dt, 2.5) : dt * 0.12;
    },
    '/solutions/'(dt, still) { // the piece of the solution you point at comes to the front
      const n = lit.length === 1 && lit[0].match(/^piece-(\d+)$/);
      if (n) cube += shortest(cube, n[1] / -8 * TAU - (n[1] > 15 ? quarter(T) : 0)) * (still ? 1 : eased(dt, 2.5)); // the top layer has turned meanwhile
      else if (!still) cube += dt * 0.14;
    },
    '/tennis/'(dt, still) {
      if (!still) for (let i = 0; i < 2; i++) tumbled[i] += lit.includes('flag') ? shortest(tumbled[i], PATCH[i]) * eased(dt, 2.5) : dt * [0.35, 0.5][i];
    },
  };
  const quarter = (t) => { const k = (t / 2.2) % 1, e = k < 0.45 ? 0 : Math.min(1, (k - 0.45) / 0.4); return (Math.floor(t / 2.2) + e * e * (3 - 2 * e)) * Math.PI / 2; };
  let smiles = true;
  const AWAY = [1, 0, 0, 0, 1, 0, 0, 26, 1]; // far above the window
  const PART = {
    '/vibe/': () => { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000; return [rz(-(d.getMinutes() + s / 60) / 60 * TAU), rz(-s / 60 * TAU), rz(-(d.getHours() % 12 + d.getMinutes() / 60) / 12 * TAU)]; }, // the clock's hands
    '/glare/': () => { const lid = [1, 0, 0, 0, eye.open, 0, 0, 0, 1]; return [mul(lid, mul(ry(eye.at[0] * 0.62), rx(-eye.at[1] * 0.5))), lid]; }, // it watches the pointer, and blinks
    '/facial-sentiment/': (t) => { const s = Math.max(-1, Math.min(1, Math.sin(t * 0.7 + 0.5) * 3)), up = s > 0; if (up !== smiles) { smiles = up; jump = 1; } return [[1, 0, 0, 0, s, 0, 0, -(1 - s) * 0.4, 1], up ? STILL : AWAY, up ? AWAY : STILL]; }, // happy, sad, and the word for it
    '/handheld-gps/': (t) => [mul(rx(0.9), ry(t * 0.45)), mul(rx(-0.7), mul(rz(0.5), ry(-t * 0.36)))],
    '/solutions/': (t) => [ry(quarter(t))],
    '/unixporn-dots/': () => (pointedAt?.dataset.merged === undefined ? [] : [[0.483, 0, 0, 0, 0.483, 0, 0, 0, -0.5]]), // the picture goes to its place in the gallery
    '/pico-adblocker/': () => [falling(true), falling(false), ledOn() ? [0.044, 0, 0, 0, 0.044, 0, 0.109, 0.16, 0.425] : [0, 0, 0, 0, 0, 0, 0, 0, 60]], // a light that is off waits behind you
  };

  // Things that move by themselves are made of many small clumps of dots. Where each clump is gets
  // worked out for every frame, and its dots ride along (group 5 and 8)
  const X = new Float32Array(16384), Y = new Float32Array(16384), Z = new Float32Array(16384);
  const at = (i, x, y, z) => { X[i] = x; Y[i] = y; Z[i] = z; }, send = (n) => ride(X, Y, Z, 1, n);
  // The dots hang on springs, so they would come late and cut every corner. This tells them to go to
  // where they will then be in the right place at the right time: it undoes the spring (its 34 and
  // 10.2). f gives a list of numbers for a time
  function ahead(f, t, still) {
    if (still) return f(t);
    const h = 1 / 60, a = f(t - h), b = f(t), c = f(t + h);
    return b.map((v, i) => v + (c[i] - a[i]) / (2 * h) * (10.2 / 34) + (c[i] - 2 * v + a[i]) / (h * h * 34));
  }

  // a logo's outline, from its file in /icons/
  const outlines = {}, outline = (file) => outlines[file] || fetch(`/icons/${file}.svg`).then((r) => r.text()).then((svg) => { outlines[file] = svg.match(/ d="([^"]+)"/)[1]; });

  // takes in the shapes of things.js and the like: each says how to make it and, where it isn't the usual, how it turns and moves.
  // `reach` is how far it goes to the sides, up and down, or a function that says so for the room it gets, and how big it is there
  function more(get) {
    const kit = { ...window.DustShapes.kit, mul, rx, ry, rz, sway, STILL, TURN, PART, needs, ride, X, Y, Z, at, send, ahead, outline, outlines, held: () => !!held?.names.some((n) => shape?.names.has(n)), lit: () => (glowTo ? lit : null), seen: () => stood && seenFrom, spot: () => ({ offset, size }), pointer: () => mouse && [(mouse[0] - offset[0]) / size, (mouse[1] - offset[1]) / size] };
    kit.level = () => { yaw = pitch = spin = 0; stood = null; }; // straight again, however it has been turned
    for (const [name, { make: put, ...how }] of Object.entries(get(kit))) {
      window.DustShapes.more({ [name]: put });
      if (Array.isArray(how.reach)) { const { reach } = how; how.reach = () => reach; }
      for (const [key, table] of Object.entries({ turn: TURN, step: STEP, part: PART, solid: SOLID, push: PUSH, reach: REACH, needs: NEEDS, look: LOOK })) if (key in how) table[name] = how[key];
    }
  }

  /* ------------------------------------------------------------------
     A frame
     ------------------------------------------------------------------ */
  let last = 0, T = 0, every = 16, drawn = [1, 1]; // drawn: how big the dots are and how much they glow, see LOOK
  // Too slow for this many dots? Draw fewer, then fewer pixels. If that didn't
  // help it wasn't the dust (a browser saving battery, say), so put it back.
  let watched = 0, times = [], before = null, left = ['dots', 'pixels'], bad = 0, good = 0, patience = 10, fewer = null;
  function pace(ms) {
    if (trial || calm.matches) return;
    times.push(ms);
    if ((watched += Math.min(ms, 400)) < 1800 || times.length < 9) return;
    times = times.sort((a, b) => a - b).slice(0, Math.floor(times.length * 0.9)); // a few long ones are the page's doing
    const slow = times.reduce((a, b) => a + b) / times.length;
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
    const ms = now - (last ||= now - 16), still = calm.matches;
    if (stopped || !seen || (still && redraw <= 0)) { loop = last = 0; listen(false); return; } // nothing to draw: asleep until stir()
    loop = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const idle = now - awake > 30000;
    if (idle && ms < 24) return; // nobody has touched anything for a while: 30 frames a second are enough
    last = now;
    redraw--;
    const dt = Math.min(0.055, ms / 1000 || 0.016);
    every += (Math.min(ms, 40) - every) * 0.1;
    if (now - startedAt > 3000 && !idle) pace(ms); // half the frames is not a slow graphics card
    late = count > shown ? late + dt : 0;
    if (count < shown || late > 1) shown = count; // dots that come back were left where they were, a ghost of the shape: first they go to their places, unseen
    if (!still) T += dt;
    age += dt;
    fit();
    const soon = (speed) => (still ? 1 : eased(dt, speed)), ease = soon(root.classList.contains('desk') ? 4.5 : 14);
    for (let i = 0; i < 3; i++) { offset[i] += (offsetTo[i] - offset[i]) * ease; ground[i] += (groundTo[i] - ground[i]) * soon(4.5); }
    size += (sizeTo - size) * ease;
    glow += (glowTo - glow) * soon(12);
    over += (1 - over) * soon(12);
    others += (othersTo - others) * soon(12);
    quietTo.forEach((v, i) => { quiet[i] += (v - quiet[i]) * soon(9); });
    STEP[scene]?.(dt, still, T);
    if (now - feltAt > 300) turning = moving = NONE; // nothing more came: the phone lies still, as far as anyone knows
    behind = behind.map((v, i) => Math.max(-0.8, Math.min(0.8, (v - turning[i] * dt) * (1 - dt * 0.85))));
    const weight = moving.map((v, i) => Math.max(-34, Math.min(34, -2 * v - 0.8 * (felt ? felt[i] - usual[i] : 0))));
    usual &&= usual.map((v, i) => v + (felt[i] - v) * eased(dt, 1.1));
    loose = Math.max(loose * (1 - dt * 2.4), Math.min(0.55, (jolt - 12) / 24)); // a hard shake: it comes together again within a second
    jolt = 0;
    const n = dt * 60, isWord = WORDS.has(scene); // speeds are per frame of a 60 Hz screen, and the same on a faster one
    if (drag) { spin = still ? 0 : yaw === drag.yaw ? spin * 0.6 ** n : (yaw - drag.yaw) / n; drag.yaw = yaw; } // held still, it has lost its speed when you let go
    else { yaw += spin * n; spin *= 0.94 ** n; if (!isWord) yaw = shortest(0, yaw); yaw *= 1 - dt * (isWord ? 2 : 0.35); pitch *= 1 - dt * (isWord ? 2 : 0.6); } // words have to be read again soon
    const moved = mouse && mouse !== mouseWas, stays = (moved ? 0.43 : 0.86) ** n;
    for (let i = 0; i < 2; i++) wind[i] = wind[i] * stays + (moved && mouseWas ? (mouse[i] - mouseWas[i]) / n * 18 * (1 - stays) : 0);
    mouseWas = mouse;
    const blows = mouse && !drag ? Math.max(0, Math.min(1, Math.hypot(...wind) * 15 - 0.4)) * (now - wrote < 5000 ? 0.12 : PUSH[scene] ?? (aim ? 0.2 : 1)) : 0; // little of it over what was just written
    push += (blows - push) * soon(drag || blows > push ? 10 : 3); // under a pointer that rests the shape is whole again
    const across = aspect(), paper = isLight() ? 1 : 0, leans = drag?.path ? lean : mouse && !still ? [mouse[0] / across, mouse[1]] : [0, 0]; // it holds still to be written in
    const [mx, my] = lean = lean.map((v, i) => v + (leans[i] - v) * soon(6)); // no jolt when the pointer leaves the window
    const low = root.classList.contains('desk') ? 0 : Math.atan(offset[1] / 3.2); // on phones it stands far above the eye, and would be seen from below
    const own = isWord ? mul(rx(pitch * 0.3 - my * 0.04), ry(Math.tanh(yaw) * 0.34 + mx * 0.05)) : mul(rx(pitch + low - my * 0.12), mul(ry(yaw + mx * 0.22), (TURN[scene] || SWAY)(T)));
    const back = (m, ahead) => { const [x, y, z] = behind.map((v, i) => (v - turning[i] * ahead) * (isWord ? 0.5 : 1)); return x || y || z ? mul(rx(x), mul(ry(y), mul(rz(z), m))) : m; }, turned = back(own, 0);
    const [part1 = STILL, part2 = STILL, part3 = STILL] = PART[scene]?.(T) || [];
    // The dust follows a third of a second behind. So it is told where its place will be 0.2 s from now: a shape turns with
    // the hand that drags it, and on a phone it scrolls with the page. Not while it forms or is on its way out: it would fly past
    const stands = [...own, ...offset, size], next = still || trial || jump || !stood || asked !== scene ? stands : stands.map((v, i) => v + (v - stood[i]) * 200 * Math.min(1, age) / (ms || 16));
    const view = back(next.slice(0, 9), 0.2), big = next[12];
    stood = stands;
    seenFrom = turned;
    const room = isWord && shape.room, mid = room ? [room.x, room.y, -Math.abs(view[2]) * room.w / 2] : [0, 0, 0];
    const at = next.slice(9, 12).map((v, i) => v + (mid[i] - view[i] * mid[0] - view[i + 3] * mid[1]) * big); // a word turns round its own middle, and steps back so that no letter leaves the window

    // every dot a step further, from one buffer into the other
    write(dt, now);
    move({ dt, T, age, size: big, jump, view, part1, part2, part3, offset: at, wind, weight, loose, calm: still || trial ? 1 : 0, pointer: [...(mouse || [9, 9]), push], line, pen, puff, mend: now - wrote < (still ? 4500 : 2500) ? 0 : still ? 1e3 : 0.7 });
    jump = puff[2] = 0;
    gl.bindVertexArray(arrays[read]);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, state[1 - read]);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.endTransformFeedback();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); // or it couldn't be read from
    gl.disable(gl.RASTERIZER_DISCARD);
    read = 1 - read;

    const { grain = 1, haze = 1, lit: most = 1.9, least = 0 } = looks(scene);
    drawn = [grain, haze].map((v, i) => drawn[i] + (v - drawn[i]) * (trial ? 1 : soon(7)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, frames[0].f);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, paper ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
    dots({
      aspect: across, T, glow, rest: others, most, least, over, light: paper, quiet, grain: drawn[0],
      px: canvas.height / 900 * (innerWidth < 900 ? 1.25 : 1.45 * Math.min(1.7, Math.sqrt(160000 / shown))), // fewer dots are bigger
      depth: size, solid: SOLID[scene] || 0, firm: still || trial ? 1 : Math.min(1, age * 2), view: turned, part1,
    });
    gl.bindVertexArray(arrays[read]);
    gl.drawArrays(gl.POINTS, 0, shown);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);

    if (!paper) { // the glow: blurred three times, wider each time
      const { w, h } = frames[1];
      gl.viewport(0, 0, w, h);
      for (const [from, to, x, y] of [[0, 1, 0.5, 0], [1, 2, 0, 0.5], [2, 1, 1.8, 0], [1, 2, 0, 1.8], [2, 1, 2.5, 0], [1, 2, 0, 2.5]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frames[to].f);
        gl.bindTexture(gl.TEXTURE_2D, frames[from].t);
        blur({ dir: [x / w, y / h] });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, frames[2].t);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, frames[0].t);
    finish({ ground, c1: palette[1], c2: palette[3], light: paper, T, aspect: across, haze: drawn[1] });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (++painted === 2) root.classList.add('dusted');
  }
  let painted = 0;
  addEventListener('scroll', () => { if (root.classList.contains('desk')) return; settle(); if (subject && Math.abs(scrollY - tappedAt) > 30) goBack(0); if (tapped && (strip ? Math.abs(scrollY - strip.y) > 30 : !inView())) { tapped = false; pointAt(); bring(); } }, { passive: true });

  window.Dust = {
    ok: true,
    has, names, show: belong, warm, settle, light, peek, near, under,
    visit: (name) => { clearTimeout(waiting); pointed = false; return visit(name); },
    bodies, more,
    remake,
    hold: (names, rest) => { held = names && { names, rest }; if (!names || !pointedAt?.isConnected) relight(); }, // stays lit while nothing is pointed at
    roll: (list) => { die.throws = [...list]; die.rest = Math.min(die.rest, 0); stir(); },
    drop: (blocked) => { if (calm.matches) return; drop = { blocked, t: performance.now() }; jump = 1; },
    room: (fn) => { askRoom = fn; },
    dim: (fn) => { askQuiet = fn; },
    swipe: (fn) => { onSwipe = fn; },
    info: () => ({ scene, asked, base, lit: glowTo ? lit : [], count: shown, idle: performance.now() - awake > 30000 }),
  };
})();
