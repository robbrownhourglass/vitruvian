/*! Limewash 1.0 - procedural lime-plaster backgrounds. No dependencies. */
(function (root) {
  'use strict';
  var TW = 720, TH = 400;

  // lwRender(st, W, H, y0, y1): RGBA pixels for rows y0..y1-1 of a W x H render
  // (whole image when y0/y1 are omitted). Bands can be rendered in parallel and
  // stacked: each band also computes a 2-row halo on either side for the blur
  // and lighting, and runs every stroke in the same order, so the stacked result
  // is identical to a single full render.
  function lwRender(st, W, H, y0, y1) {
    var N = W * H;
    y0 = y0 || 0; y1 = y1 === undefined ? H : y1;
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var lat = new Float32Array(65536), latSeed = null;
  function buildLattice(s) {
    if (latSeed === s) return;
    var r = mulberry32(s * 9973 + 17);
    for (var i = 0; i < 65536; i++) lat[i] = r();
    latSeed = s;
  }
  function pnoise(x, y, px, py) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    // periods above 256 (large renders) fold onto the 256x256 lattice
    var X0 = ((xi % px) + px) % px, Y0 = ((yi % py) + py) % py;
    var x0 = X0 & 255, x1 = ((X0 + 1) % px) & 255;
    var y0 = Y0 & 255, y1 = ((Y0 + 1) % py) & 255;
    var a = lat[(y0 << 8) | x0], b = lat[(y0 << 8) | x1], c = lat[(y1 << 8) | x0], d = lat[(y1 << 8) | x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function pfbm(u, v, fx, fy, oct) {
    var s = 0, a = 0.5, n = 0;
    for (var o = 0; o < oct; o++) {
      var f = 1 << o;
      s += a * pnoise(u * fx * f, v * fy * f, fx * f, fy * f);
      n += a; a *= 0.5;
    }
    return s / n;
  }
  function vn1(x, row) {   // 1D value noise along a lattice row, used inside strokes
    var xi = Math.floor(x), xf = x - xi, t = xf * xf * (3 - 2 * xf);
    var base = (row & 255) << 8;
    var a = lat[base | (xi & 255)], b = lat[base | ((xi + 1) & 255)];
    return a + (b - a) * t;
  }
  function smooth(a, b, x) {
    var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }

    var R = 2, BH = (y1 - y0) + 2 * R, NB = W * BH, top = y0 - R;
    function grow(l) { return ((top + l) % H + H) % H; }   // band row -> image row (wrapped)
    var Mt = new Float32Array(NB), Mh = new Float32Array(NB), WX = new Float32Array(NB), WY = new Float32Array(NB), Hb = new Float32Array(NB), Tm = new Float32Array(NB), Hm = new Float32Array(NB), G = new Float32Array(N);
    var out = new Uint8ClampedArray(W * (y1 - y0) * 4);
    buildLattice(st.seed);
    var i, j, k, l;

    // Size independence: every feature is sized against a 720x400 reference tile
    // at st.res render pixels per CSS pixel. A larger canvas gets more cycles and
    // more strokes, not bigger ones. At 720x400 and res 1 this is the original tile.
    var res = st.res || 1, kx = W / (720 * res), ky = H / (400 * res);
    function fq(f, s) { return Math.max(1, Math.round(f * s)); }
    var x3 = fq(3, kx), x4 = fq(4, kx), x5 = fq(5, kx), x7 = fq(7, kx), x18 = fq(18, kx), x22 = fq(22, kx), x24 = fq(24, kx);
    var y2 = fq(2, ky), y3 = fq(3, ky), y4 = fq(4, ky), y10 = fq(10, ky), y12 = fq(12, ky), y24 = fq(24, ky);

    // base surface: broad cloudy mottling plus streaky mottling along the stroke direction
    var vertical = Math.abs(st.dir - 90) < 45;
    for (l = 0; l < BH; l++) {
      j = grow(l);
      for (i = 0; i < W; i++) {
        k = l * W + i;
        var u = i / W, v = j / H;
        var w1 = pfbm(u + 0.31, v + 0.17, x3, y2, 2) - 0.5;
        var m1 = pfbm(u + w1 * 0.3 / kx, v + w1 * 0.3 / ky, x5, y3, 4) - 0.5;
        var m2 = (vertical ? pfbm(u + w1 * 0.2 / kx, v, x24, y3, 3) : pfbm(u, v + w1 * 0.2 / ky, x3, y24, 3)) - 0.5;
        var wa = pfbm(u + 0.53, v + 0.29, x7, y4, 3) - 0.5, wb = pfbm(u + 0.91, v + 0.44, x7, y4, 3) - 0.5;
        WX[k] = (pfbm(u + 0.2, v + 0.6, x4, y3, 2) - 0.5) * 1.5 + (pfbm(u + 0.7, v + 0.1, x22, y12, 2) - 0.5) * 0.35;
        WY[k] = (pfbm(u + 0.8, v + 0.3, x4, y3, 2) - 0.5) * 1.5 + (pfbm(u + 0.4, v + 0.9, x22, y12, 2) - 0.5) * 0.35;
        var m3 = pfbm(u + wa * 0.2 / kx, v + wb * 0.2 / ky, x18, y10, 4) - 0.5;
        Tm[k] = 0.5; Hm[k] = 0.5;
        Mt[k] = st.mottle * (m1 * 0.35 + m2 * 0.7 + m3 * 1.15);
        Mh[k] = st.mottle * (m2 * 0.04 + m3 * 0.13);
      }
    }
    // grain comes from one sequential stream over the whole image, so every band draws the same values
    var gr = mulberry32(st.seed * 17 + 3);
    for (k = 0; k < N; k++) G[k] = gr() - 0.5;

    // strokes: every band runs every stroke in order, writing only to its own rows (and halo)
    var rng = mulberry32(st.seed * 131 + 7), ar = st.dir * Math.PI / 180, wamp = (6 + st.irr * 46) * res;
    var RW = 720 * res, ip = 1 / res;   // reference tile width and stroke-noise scale, in render pixels
    var strokes = Math.round(st.count * kx * ky);
    for (var n = 0; n < strokes; n++) {
      var ang = ar + (rng() - 0.5) * 2 * st.spread * 0.75;
      var ax = Math.cos(ang), ay = Math.sin(ang);
      var hl = st.len * RW * Math.exp((rng() - 0.5) * 0.9) / 2;
      var wd = st.wid * RW * Math.exp((rng() - 0.5) * 0.7) / 2;
      var bend = (rng() - 0.5) * 2 * st.curve * hl * 0.45;
      var tone = 0.5 + (rng() < 0.5 ? -1 : 1) * (0.1 + 0.9 * rng()) * st.contrast * 0.42;
      var a0 = st.opac * (0.45 + 0.55 * rng());
      var dry = st.dry * (0.45 + 0.55 * rng());
      var off1 = Math.floor(rng() * 256), off2 = Math.floor(rng() * 256), gs = rng() < 0.5 ? -1 : 1;
      var cx = rng() * W, cy = rng() * H;
      var ex = Math.abs(ax) * hl * 1.08 + Math.abs(ay) * (wd * 1.4 + Math.abs(bend)) + wamp * 0.6 + 3;
      var ey = Math.abs(ay) * hl * 1.08 + Math.abs(ax) * (wd * 1.4 + Math.abs(bend)) + wamp * 0.6 + 3;
      var j0 = Math.floor(cy - ey), j1 = Math.ceil(cy + ey), i0 = Math.floor(cx - ex), i1 = Math.ceil(cx + ex);
      for (j = j0; j <= j1; j++) {
        var jj = ((j % H) + H) % H;
        // this image row's place(s) in the band; a row can appear twice when the band wraps the whole image
        for (var d = ((jj - top) % H + H) % H; d < BH; d += H) {
          var rowk = d * W;
          for (i = i0; i <= i1; i++) {
            var ii = ((i % W) + W) % W, k0 = rowk + ii;
            var dx = i - cx + WX[k0] * wamp, dy = j - cy + WY[k0] * wamp;
            var a = dx * ax + dy * ay, b = -dx * ay + dy * ax;
            var s = a / hl;
            if (s < -1 || s > 1) continue;
            var s2 = s * s;
            b -= bend * (1 - s2);
            b += (vn1(a * 0.012 * ip, off2) - 0.5) * wd * 0.7 * st.irr;
            var head = s < 0 ? -s : 0;
            var wl = wd * Math.sqrt(1 - head * head * head) + 0.5;
            var t = b / wl, at = t < 0 ? -t : t;
            if (at > 1.1) continue;
            var p = (s + 1) * 0.5;
            var pr = 1 - dry * smooth(0.2, 1, p);
            var q = 0.6 * vn1(b * 0.14 * ip, off1) + 0.3 * vn1(b * 0.45 * ip, off1 + 3) + 0.1 * vn1(b * 1.3 * ip, off1 + 9) + (vn1(a * 0.011 * ip, off2 + 5) - 0.5) * 0.35;
            q = clamp((q - 0.5) * 1.9 + 0.5, 0, 1);
            var bq = 0.5 + (q - 0.5) * st.bristle;
            var th = 1 - pr;
            var cover = smooth(th - 0.2, th + 0.2, bq);
            cover *= 1 - smooth(0.74, 1.0, at + (0.5 - q) * 0.3 * st.bristle);
            cover *= smooth(-1, -0.86, s);
            var alpha = a0 * cover;
            if (alpha < 0.004) continue;
            var d2 = (at - 0.78) / 0.18;
            var rp = Math.exp(-d2 * d2) * pr * (0.35 + 0.65 * vn1(a * 0.018 * ip, off2 + 9));
            var hs = 0.5 + st.ridge * 0.5 * rp + (bq - 0.5) * 0.2 * st.bristle + (pr - 0.6) * 0.05;
            k = k0;
            Hm[k] += (hs - Hm[k]) * alpha;
            Tm[k] += (tone + gs * st.contrast * 0.2 * t + 0.1 * st.ridge * rp - Tm[k]) * alpha;
          }
        }
      }
    }

    for (k = 0; k < NB; k++) Hm[k] += Mh[k];
    // soften the height field a little so ridges read as plaster, not engraved lines
    // (the vertical pass skips the band's outermost halo rows, which nothing reads)
    for (l = 0; l < BH; l++) {
      var rowc = l * W;
      for (i = 0; i < W; i++) Hb[rowc + i] = (Hm[rowc + (i + W - 1) % W] + Hm[rowc + i] * 2 + Hm[rowc + (i + 1) % W]) * 0.25;
    }
    for (l = 1; l < BH - 1; l++) {
      var r0 = (l - 1) * W, r1 = l * W, r2 = (l + 1) * W;
      for (i = 0; i < W; i++) Hm[r1 + i] = (Hb[r0 + i] + Hb[r1 + i] * 2 + Hb[r2 + i]) * 0.25;
    }

    // light the height field and map tone through the pigment ramp (the band's own rows only)
    var dp = hex(st.deep), bp = hex(st.base), lp = hex(st.light_c);
    var lr = st.light * Math.PI / 180, lx = Math.cos(lr), ly = -Math.sin(lr);
    var K = 16 * st.relief * res, dk = st.dark * 0.75;
    for (l = R; l < R + (y1 - y0); l++) {
      j = y0 + l - R;
      var jm = (l - 1) * W, jp = (l + 1) * W, jc = l * W;
      var gj = j * W, gn = ((j + 1) % H) * W, gp = ((j + H - 1) % H) * W;
      for (i = 0; i < W; i++) {
        var im = (i + W - 1) % W, ipx = (i + 1) % W;
        var gx = (Hm[jc + ipx] - Hm[jc + im]) * 0.5, gy = (Hm[jp + i] - Hm[jm + i]) * 0.5;
        var sh = -(gx * lx + gy * ly);
        k = jc + i;
        var gsm = Math.fround((G[gj + i] * 2 + G[gj + ipx] + G[gj + im] + G[gn + i] + G[gp + i]) / 6 * 2.4);
        var tt = Tm[k] + Mt[k] + sh * K + gsm * st.grain * 0.1;
        tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
        var o = ((l - R) * W + i) * 4, f;
        if (tt < 0.5) { f = tt * 2; out[o] = dp[0] + (bp[0] - dp[0]) * f; out[o + 1] = dp[1] + (bp[1] - dp[1]) * f; out[o + 2] = dp[2] + (bp[2] - dp[2]) * f; }
        else { f = (tt - 0.5) * 2; out[o] = bp[0] + (lp[0] - bp[0]) * f; out[o + 1] = bp[1] + (lp[1] - bp[1]) * f; out[o + 2] = bp[2] + (lp[2] - bp[2]) * f; }
        if (dk > 0) { out[o] *= 1 - dk; out[o + 1] *= 1 - dk; out[o + 2] *= 1 - dk; }
        else if (dk < 0) { out[o] += (255 - out[o]) * -dk; out[o + 1] += (255 - out[o + 1]) * -dk; out[o + 2] += (255 - out[o + 2]) * -dk; }
        out[o + 3] = 255;
      }
    }
    return out;
  }

  var LOOKS = {
    subtle: { count: 60, len: 0.5, wid: 0.2, dir: 80, spread: 0.7, curve: 0.5, contrast: 0.25, opac: 0.35, dry: 0.5, bristle: 0.3, irr: 0.5, mottle: 0.45, ridge: 0.2, relief: 0.3, light: 135, grain: 0.45 },
    medium: { count: 48, len: 0.32, wid: 0.17, dir: 78, spread: 0.65, curve: 0.55, contrast: 0.75, opac: 0.7, dry: 0.65, bristle: 0.45, irr: 0.75, mottle: 0.65, ridge: 0.6, relief: 0.65, light: 135, grain: 0.3 },
    heavy:  { count: 36, len: 0.34, wid: 0.21, dir: 72, spread: 0.8, curve: 0.75, contrast: 1, opac: 0.85, dry: 0.7, bristle: 0.5, irr: 0.85, mottle: 0.4, ridge: 0.85, relief: 0.95, light: 135, grain: 0.35 }
  };
  var PIGMENTS = {
    deepBlue: { deep: '#254659', base: '#2c5068', light: '#436174' },
    refBlue:  { deep: '#3b6078', base: '#4b6e86', light: '#62839b' },
    chalk:    { deep: '#bfb8a6', base: '#e4e0d4', light: '#f6f3ea' },
    clay:     { deep: '#8a4f38', base: '#b97b5c', light: '#d6a283' },
    sage:     { deep: '#667559', base: '#8f9c80', light: '#b4bfa6' },
    ochre:    { deep: '#9c7330', base: '#c79d55', light: '#e0c386' },
    soot:     { deep: '#262523', base: '#4a4844', light: '#74716b' }
  };
  // fit: 'tile' repeats a 720x400 tile; 'element' renders one image the size of each target.
  // resolution: render pixels per CSS pixel in 'element' mode; maxPixels caps the render size.
  var DEFAULTS = { look: 'subtle', pigment: 'deepBlue', darkness: 0, seed: 'random', scale: 1, quality: 0.9, worker: true, cache: true,
    fit: 'tile', resolution: 0.35, maxPixels: 2000000, watch: true };

  function assign(t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k) && s[k] !== undefined) t[k] = s[k]; } return t; }
  function store(kind) { try { return root[kind]; } catch (e) { return null; } }

  function resolveSeed(seed) {
    if (typeof seed === 'number') return seed;
    if (seed === 'session') {
      var ss = store('sessionStorage');
      try { var v = ss && ss.getItem('limewash:seed'); if (v) return +v; } catch (e) {}
      var n = Math.floor(Math.random() * 99999) + 1;
      try { ss && ss.setItem('limewash:seed', String(n)); } catch (e) {}
      return n;
    }
    return Math.floor(Math.random() * 99999) + 1;
  }

  function params(opts) {
    var o = assign({}, DEFAULTS, opts), look = LOOKS[o.look] || LOOKS.subtle;
    var st = assign({}, look);
    for (var k in look) if (o[k] !== undefined) st[k] = o[k];
    var col = assign({}, PIGMENTS[o.pigment] || PIGMENTS.deepBlue, o.colors);
    st.deep = col.deep; st.base = col.base; st.light_c = col.light;
    st.dark = o.darkness; st.seed = resolveSeed(o.seed); st.res = o.res || 1;
    return { o: o, st: st };
  }

  function renderPixels(st, useWorker, W, H) {
    W = W || TW; H = H || TH;
    function inline() {
      return new Promise(function (res) { setTimeout(function () { res(lwRender(st, W, H)); }, 0); });
    }
    if (!useWorker || typeof Worker === 'undefined' || typeof Blob === 'undefined') return inline();
    // Split the image into horizontal bands, one worker per core (up to 8, and
    // no band thinner than 48 rows), render them in parallel and stack them.
    var cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
    var bands = Math.max(1, Math.min(cores, 8, Math.floor(H / 48)));
    return new Promise(function (res) {
      var url, workers = [], out = new Uint8ClampedArray(W * H * 4), left = bands, done = false;
      function finish(px) {
        if (done) return;
        done = true;
        workers.forEach(function (w) { w.terminate(); });
        URL.revokeObjectURL(url);
        res(px || inline());   // any worker failing falls back to one inline render
      }
      try {
        url = URL.createObjectURL(new Blob(['self.onmessage=function(e){var d=e.data,r=(' + lwRender.toString() + ')(d.st,d.w,d.h,d.y0,d.y1);self.postMessage({y0:d.y0,buf:r.buffer},[r.buffer])}'], { type: 'text/javascript' }));
        for (var b = 0; b < bands; b++) {
          var w = new Worker(url);
          workers.push(w);
          w.onmessage = function (e) {
            out.set(new Uint8ClampedArray(e.data.buf), e.data.y0 * W * 4);
            if (--left === 0) finish(out);
          };
          w.onerror = function () { finish(null); };
          w.postMessage({ st: st, w: W, h: H, y0: Math.floor(H * b / bands), y1: Math.floor(H * (b + 1) / bands) });
        }
      } catch (e) { finish(null); }
    });
  }

  function toCanvas(px, W, H) {
    W = W || TW; H = H || TH;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').putImageData(new ImageData(px, W, H), 0, 0);
    return c;
  }

  // generate(options) -> Promise<{ url, seed, canvas }>
  function generate(opts) {
    var p = params(opts), o = p.o, st = p.st;
    var fixed = o.seed !== 'random', ss = store('sessionStorage');
    var W = o.width || TW, H = o.height || TH;
    var key = 'limewash:img:' + JSON.stringify([st, o.quality, W, H]);
    if (o.cache && fixed && ss) { try { var hit = ss.getItem(key); if (hit) return Promise.resolve({ url: hit, seed: st.seed }); } catch (e) {} }
    return renderPixels(st, o.worker, W, H).then(function (px) {
      var c = toCanvas(px, W, H);
      if (o.cache && fixed && ss) {
        var d = c.toDataURL('image/jpeg', o.quality);
        try { ss.setItem(key, d); } catch (e) {}
        return { url: d, seed: st.seed, canvas: c };
      }
      return new Promise(function (res) {
        if (c.toBlob) c.toBlob(function (b) { res({ url: URL.createObjectURL(b), seed: st.seed, canvas: c }); }, 'image/jpeg', o.quality);
        else res({ url: c.toDataURL('image/jpeg', o.quality), seed: st.seed, canvas: c });
      });
    });
  }

  function flat(st) {
    var h = st.base, dk = st.dark * 0.75, out = [];
    for (var i = 0; i < 3; i++) {
      var v = parseInt(h.substr(1 + i * 2, 2), 16);
      v = dk > 0 ? v * (1 - dk) : v + (255 - v) * -dk;
      out.push(Math.round(v));
    }
    return 'rgb(' + out.join(',') + ')';
  }

  // CSS size of what a target's background has to cover. <body> covers the whole document.
  function measure(el) {
    if (el === document.body || el === document.documentElement) {
      var de = document.documentElement;
      return { w: de.clientWidth, h: Math.max(de.scrollHeight, document.body.scrollHeight) };
    }
    return { w: el.offsetWidth, h: el.offsetHeight };
  }

  // fit: 'element' — render one non-repeating image the size of el, then keep it
  // in step: re-render when the width changes or the height grows past (or
  // shrinks well below) what was rendered. The seed stays fixed per element.
  function fitElement(el, opts, o) {
    var state = el._limewash = el._limewash || {};
    state.opts = opts;

    function render() {
      var size = measure(el);
      if (!size.w || !size.h) return Promise.resolve(null);
      var r = o.resolution, area = size.w * size.h * r * r;
      if (area > o.maxPixels) r = Math.sqrt(o.maxPixels / (size.w * size.h));
      var W = Math.max(1, Math.round(size.w * r)), H = Math.max(1, Math.round(size.h * r));
      state.busy = true;
      return generate(assign({}, state.opts, { width: W, height: H, res: W / size.w })).then(function (res) {
        el.style.backgroundImage = 'url("' + res.url + '")';
        // width as 100% so a small width change (e.g. a scrollbar appearing) stretches
        // the image slightly until the re-render lands, instead of leaving a bare strip
        el.style.backgroundSize = '100% ' + size.h + 'px';
        el.style.backgroundRepeat = 'no-repeat';
        el.style.backgroundPosition = '0 0';
        if (state.url && state.url.indexOf('blob:') === 0) URL.revokeObjectURL(state.url);
        state.url = res.url; state.size = size; state.busy = false;
        if (state.dirty) { state.dirty = false; schedule(); }
        return res;
      });
    }

    function stale() {
      var s = measure(el), was = state.size;
      return !was || Math.abs(s.w - was.w) > 2 || s.h > was.h + 2 || s.h < was.h * 0.85;
    }

    function schedule() {
      clearTimeout(state.timer);
      state.timer = setTimeout(function () {
        if (!stale()) return;
        if (state.busy) state.dirty = true; else render();
      }, 250);
    }

    if (o.watch && !state.observer && typeof ResizeObserver !== 'undefined') {
      state.observer = new ResizeObserver(schedule);
      state.observer.observe(el === document.documentElement ? document.body : el);
    }
    return render();
  }

  // apply(target, options) -> Promise. target: selector, element or NodeList.
  function apply(target, opts) {
    var els = typeof target === 'string' ? document.querySelectorAll(target) : (target && target.nodeType ? [target] : target);
    els = Array.prototype.slice.call(els || []);
    var p = params(opts), o = p.o;
    var fixedOpts = assign({}, opts, { seed: p.st.seed, cache: o.seed === 'random' ? false : o.cache });   // one seed per call; random seeds are never cached
    els.forEach(function (el) { el.style.backgroundColor = flat(p.st); });
    if (o.fit === 'element') return Promise.all(els.map(function (el) { return fitElement(el, fixedOpts, o); }));
    return generate(fixedOpts).then(function (r) {
      els.forEach(function (el) {
        el.style.backgroundImage = 'url("' + r.url + '")';
        el.style.backgroundSize = (TW * o.scale) + 'px ' + (TH * o.scale) + 'px';
        el.style.backgroundRepeat = 'repeat';
        el.style.backgroundPosition = '0 0';
      });
      return r;
    });
  }

  // css(options) -> Promise<string>: a static CSS snippet with the image embedded.
  function css(opts) {
    var p = params(opts), o = p.o;
    return renderPixels(p.st, o.worker).then(function (px) {
      return 'background-color: ' + flat(p.st) + ';\nbackground-image: url("' + toCanvas(px).toDataURL('image/jpeg', o.quality) + '");\nbackground-size: ' + (TW * o.scale) + 'px ' + (TH * o.scale) + 'px;\nbackground-repeat: repeat;';
    });
  }

  root.Limewash = { apply: apply, generate: generate, css: css, looks: LOOKS, pigments: PIGMENTS, defaults: DEFAULTS, tile: { width: TW, height: TH } };
})(typeof window !== 'undefined' ? window : this);
