// The cutscene toolkit shared by the films (villain-cut.js, hero-cut.js): deterministic noise, sprite drawing,
// anime effects (lightning, glows, rings, speed lines, staff smears, two-tone impact frames), pixel-crisp lettering,
// a frame player that turns a shot list into pictures, and a little synth for the soundtracks.
// Everything is a pure function of time, so films can be exported frame by frame (tools/export-film.mjs).
import { hash } from "./painter.js";

// violet is the default effect colour (Morvane's); films can set their own 9-step ramp (dark -> white)
export const VI = ["#12041f", "#2a0a4a", "#45127a", "#6419ad", "#8a2be2", "#a95bff", "#c992ff", "#e9d2ff", "#ffffff"];
let PAL = VI; // the ramp lightning, smears and lettering use right now
export function withPalette(ramp, fn) { const old = PAL; PAL = ramp; try { return fn(); } finally { PAL = old; } }

export const rnd = (i, k = 0) => hash(i | 0, k | 0, 77);
export const srnd = (i, k) => rnd(i, k) * 2 - 1;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (k) => k * k * (3 - 2 * k);
export const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smoothNoise = (t, k) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(srnd(i, k), srnd(i + 1, k), u); };
export const cache = new Map();
export const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
export const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

// a flat-colour silhouette of a sprite (for auras, rim light and impact frames)
let scratch = null;
export function silhouette(cv, col) {
  const fill = (c) => { const g = c.getContext("2d"); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, c.width, c.height);
    g.drawImage(cv, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = "source-over"; c.k = cv.k; c.pad = cv.pad; return c; };
  if (cv.live) { if (!scratch || scratch.width !== cv.width || scratch.height !== cv.height) scratch = canvas(cv.width, cv.height); return fill(scratch); } // (a canvas that's redrawn every frame: the painted hero)
  return memo(cv.width + "x" + cv.height + col + (cv.__id ||= Math.random()), () => fill(canvas(cv.width, cv.height)));
}

export function draw(g, cv, x, y, s, flip = false, ax = 0.5, ay = 1) { // anchored at (ax, ay) of the sprite, default bottom centre
  // (a canvas can say it was drawn at k px to the unit, and that pad units under its figure should hang below the anchor: the painted hero)
  const k = cv.k || 1, w = cv.width * s / k, h = cv.height * s / k;
  g.save(); g.translate(Math.round(x), Math.round(y + (cv.pad || 0) * s)); if (flip) g.scale(-1, 1);
  if (k !== 1) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; }
  g.drawImage(cv, Math.round(-w * ax), Math.round(-h * ay), Math.round(w), Math.round(h)); g.restore();
}

// ---------- effects ----------
export function bolt(g, x0, y0, x1, y1, seed, w = 1, alpha = 1) {
  let pts = [[x0, y0], [x1, y1]];
  for (let it = 0; it < 5; it++) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay), off = srnd(seed * 31 + it * 7 + i, 5) * len * 0.22;
      out.push([ax, ay], [(ax + bx) / 2 + (ay - by) / len * off, (ay + by) / 2 + (bx - ax) / len * off]);
    }
    out.push(pts[pts.length - 1]); pts = out;
  }
  g.save(); g.globalCompositeOperation = "lighter"; g.lineJoin = g.lineCap = "round";
  for (const [lw, col, a] of [[6 * w, PAL[3], 0.35], [3 * w, PAL[5], 0.8], [1.2 * w, "#ffffff", 1]]) {
    g.globalAlpha = a * alpha; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }
  g.restore();
}

export function glow(g, x, y, r, col, a = 1) {
  g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(a);
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}

export function ring(g, x, y, rx, ry, w, col, a) {
  if (a <= 0 || rx <= 0) return;
  g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(a); g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.stroke(); g.restore();
}

export function speedLines(g, W, H, cx, cy, t, n, a, col = "#ffffff") {
  g.save(); g.globalAlpha = a; g.fillStyle = col;
  const R = Math.hypot(W, H);
  for (let i = 0; i < n; i++) {
    const ang = rnd(i, 9) * Math.PI * 2 + Math.floor(t * 24) * 0.37 * (rnd(i, 10) < 0.5 ? 1 : -1) * 0.02, inner = R * (0.32 + rnd(i + Math.floor(t * 24), 11) * 0.25), wd = 0.006 + rnd(i, 12) * 0.012;
    g.beginPath(); g.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    g.lineTo(cx + Math.cos(ang - wd) * R, cy + Math.sin(ang - wd) * R); g.lineTo(cx + Math.cos(ang + wd) * R, cy + Math.sin(ang + wd) * R); g.fill();
  }
  g.restore();
}

export function sweep(g, x, y, r, a0, a1, w, alpha) { // the smear a fast staff leaves
  g.save(); g.globalCompositeOperation = "lighter";
  const n = 14;
  for (let i = 0; i < n; i++) {
    const k = i / n, a = lerp(a0, a1, k), b = lerp(a0, a1, (i + 1) / n);
    g.globalAlpha = alpha * k; g.fillStyle = k > 0.8 ? PAL[7] : PAL[5];
    g.beginPath(); g.arc(x, y, r, a, b, a1 < a0); g.arc(x, y, r - w * k, b, a, a1 >= a0); g.fill();
  }
  g.restore();
}

export function fog(g, W, H, t, y0, a, push = 0) {
  g.save();
  for (let i = 0; i < 22; i++) {
    const x = ((rnd(i, 30) * 1.4 - 0.2) * W + t * (6 + rnd(i, 31) * 10) + push * (40 + rnd(i, 32) * 80)) % (W * 1.4) - W * 0.2, y = y0 + rnd(i, 33) * (H - y0);
    g.globalAlpha = a * (0.25 + rnd(i, 34) * 0.3); g.fillStyle = i % 3 ? "#2a1f3d" : "#45454f";
    g.beginPath(); g.ellipse(x, y, 30 + rnd(i, 35) * 50, 6 + rnd(i, 36) * 8, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

export function grass(g, W, y, t, h = 14, col = "#07050c") {
  g.fillStyle = col;
  for (let x = -2; x < W + 2; x += 2) { const hh = h * (0.4 + rnd(x, 40) * 0.6), lean = Math.sin(t * 2 + x * 0.1) * 2; g.beginPath(); g.moveTo(x - 1.5, y); g.lineTo(x + lean, y - hh); g.lineTo(x + 1.5, y); g.fill(); }
  g.fillRect(0, y, W, 999);
}

export function dust(g, cx, cy, t, n, spread, col, a) {
  for (let i = 0; i < n; i++) {
    const ang = rnd(i, 60) * Math.PI * 2, d = spread * easeOut(t) * (0.4 + rnd(i, 61) * 0.6);
    const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d * 0.5 - t * 20 * rnd(i, 62);
    g.globalAlpha = clamp(a * (1 - t)); g.fillStyle = col[i % col.length]; g.fillRect(Math.round(x), Math.round(y), 1 + (i % 2), 1 + (i % 2));
  }
  g.globalAlpha = 1;
}

// pixel-crisp lettering: drawn big, alpha snapped, outlined
export function text(g, str, x, y, size, o = {}) {
  const key = `${str}|${size}|${o.col}|${o.font}|${o.spacing}`;
  const cv = memo(key, () => {
    const font = `${o.weight || "bold"} ${size}px ${o.font || "Georgia, 'Times New Roman', serif"}`;
    const m = canvas(4, 4).getContext("2d"); m.font = font;
    const sp = o.spacing || 0, w = Math.ceil(m.measureText(str).width + sp * str.length) + 8, h = Math.ceil(size * 1.4) + 8;
    const c = canvas(w, h), cg = c.getContext("2d"); cg.font = font; cg.textBaseline = "middle";
    let cx = 4; for (const ch of str) { cg.fillStyle = "#fff"; cg.fillText(ch, cx, h / 2); cx += cg.measureText(ch).width + sp; }
    const d = cg.getImageData(0, 0, w, h), a = d.data, out = cg.createImageData(w, h), b = out.data;
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 120;
    const top = o.col || [PAL[7], PAL[5]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let col = null;
      if (on(x, y)) col = Array.isArray(top) ? (y < h / 2 ? top[0] : top[1]) : top;
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x + 1, y + 1)) col = "#05030a";
      if (col) { b[i] = parseInt(col.slice(1, 3), 16); b[i + 1] = parseInt(col.slice(3, 5), 16); b[i + 2] = parseInt(col.slice(5, 7), 16); b[i + 3] = 255; }
    }
    cg.putImageData(out, 0, 0); return c;
  });
  const s = o.scale ?? 1, al = o.alpha ?? 1;
  if (al <= 0) return;
  if (o.glow) glow(g, x, y, cv.width * 0.6 * s, o.glow, 0.5 * al);
  g.save(); g.globalAlpha = clamp(al); g.imageSmoothingEnabled = false;
  g.drawImage(cv, Math.round(x - cv.width * s / 2), Math.round(y - cv.height * s / 2), Math.round(cv.width * s), Math.round(cv.height * s)); g.restore();
}

export function cover(g, img, W, H, fx, fy, zoom = 1, dx = 0, dy = 0) { // fill the frame with a backdrop, zoomed around focus (fx, fy) in 0..1
  if (!img) { g.fillStyle = "#0e0a16"; g.fillRect(0, 0, W, H); return [W / 2, H / 2, 1]; }
  const s = Math.max(W / img.width, H / img.height) * zoom, w = img.width * s, h = img.height * s;
  const x = clamp(W / 2 - fx * w + dx, W - w, 0), y = clamp(H / 2 - fy * h + dy, H - h, 0);
  g.drawImage(img, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  return [x, y, s];
}

export function impactize(g, W, H, invert) { // the two-tone impact frame
  const d = g.getImageData(0, 0, W, H), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const l = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2], on = (l > 105) !== invert;
    a[i] = on ? 0xf4 : 0x12; a[i + 1] = on ? 0xe8 : 0x04; a[i + 2] = on ? 0xff : 0x1f;
  }
  g.putImageData(d, 0, 0);
}

// ---------- the frame player ----------
// film = { duration, shots: [[t0, t1, draw(g, W, H, t, lt, k, A)]], hits: { t: [shake, flashColour, strength] },
//          impacts: [[t, dur]], shake(t)?: extra shake, palette?: effect ramp }
export function makeFilm(film, W, H, A) {
  const c = canvas(W, H), g = c.getContext("2d", { willReadFrequently: true });
  const hitT = Object.keys(film.hits).map(Number);
  const shakeAt = (t) => { let a = film.shake ? film.shake(t) : 0; for (const h of hitT) if (t >= h) a += film.hits[h][0] * Math.exp(-(t - h) * 7); return [smoothNoise(t * 38, 1) * a, smoothNoise(t * 38, 2) * a]; };
  const flashAt = (t) => { let best = null, s = 0; for (const h of hitT) { const [, col, k] = film.hits[h]; if (!col || t < h) continue; const v = k * Math.exp(-(t - h) * 9); if (v > s) { s = v; best = col; } } return [best, s]; };
  function frame(t) {
    t = clamp(t, 0, film.duration - 1e-4);
    const shot = film.shots.find(([a, b]) => t >= a && t < b) || film.shots[film.shots.length - 1];
    const [sx, sy] = shakeAt(t);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    g.translate(Math.round(sx), Math.round(sy)); g.imageSmoothingEnabled = false;
    withPalette(film.palette || VI, () => shot[2](g, W, H, t, t - shot[0], (t - shot[0]) / (shot[1] - shot[0]), A));
    g.restore();
    const imp = film.impacts.find(([a, d]) => t >= a && t < a + d);
    if (imp) impactize(g, W, H, Math.floor((t - imp[0]) * 30) % 2 === 1);
    else { const [fc, fs] = flashAt(t); if (fc && fs > 0.01) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(fs * 0.7); g.fillStyle = fc; g.fillRect(0, 0, W, H); g.restore(); } }
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return c;
  }
  return { canvas: c, frame, W, H, duration: film.duration };
}
export function loadArt(dir, names, vertical) {
  const load = (n) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `${dir}${n}${vertical ? "-v" : ""}.png`; });
  return Promise.all(names.map(load)).then((ims) => Object.fromEntries(names.map((n, i) => [n, ims[i]])));
}

// ---------- the synth: scheduled on an AudioContext (live) or OfflineAudioContext (export). at = context time of t = 0 ----------
export function synth(ac, out, at = 0, from = 0, gain = 0.58) {
  const T = (t) => at + t - from, live = (t) => t >= from - 0.01;
  const master = ac.createGain(); master.gain.value = gain; master.connect(out);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(master);
  const noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  { const d = noiseBuf.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } }
  const start = (t) => Math.max(ac.currentTime, T(t));
  const env = (node, t, a, peak, dur) => { const gn = ac.createGain(); gn.gain.setValueAtTime(0.0001, T(t)); gn.gain.exponentialRampToValueAtTime(peak, T(t) + a); gn.gain.exponentialRampToValueAtTime(0.0001, T(t) + a + dur); node.connect(gn); return gn; };
  const noise = (t, dur, type, f0, f1, peak, q = 1) => {
    if (!live(t + dur)) return;
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, T(t)); f.frequency.exponentialRampToValueAtTime(f1, T(t) + dur);
    src.connect(f); env(f, t, 0.005, peak, dur).connect(comp); src.start(start(t)); src.stop(T(t) + dur + 0.1);
  };
  const tone = (t, dur, type, f0, f1, peak, a = 0.005) => {
    if (!live(t + dur)) return;
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, T(t)); o.frequency.exponentialRampToValueAtTime(f1, T(t) + dur);
    env(o, t, a, peak, dur).connect(comp); o.start(start(t)); o.stop(T(t) + a + dur + 0.1);
  };
  const pad = (t, dur, freqs, peak = 0.03, cutoff = 1100, type = "sawtooth") => {
    if (!live(t + dur)) return;
    const a = Math.min(0.4, dur / 3);
    for (const f of freqs) for (const det of [-6, 6]) {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = f * Math.pow(2, det / 1200);
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = cutoff;
      env(o.connect(lp), t, a, peak, dur - a).connect(comp); o.start(start(t)); o.stop(T(t) + dur + 0.2);
    }
  };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const boom = (t, big = 1) => { tone(t, 1.2 * big, "sine", 110, 28, 0.9 * big); noise(t, 0.9 * big, "lowpass", 900, 60, 0.7 * big); noise(t, 0.08, "highpass", 3000, 3000, 0.3 * big); };
  const whoosh = (t, dur, up = true) => noise(t, dur, "bandpass", up ? 300 : 3000, up ? 4000 : 250, 0.45, 1.2);
  const zap = (t) => { tone(t, 0.35, "sawtooth", 1400, 90, 0.35); tone(t + 0.02, 0.3, "square", 900, 60, 0.2); noise(t, 0.4, "bandpass", 5000, 800, 0.5, 2); };
  const hit = (t) => { tone(t, 0.25, "sine", 160, 40, 0.9); noise(t, 0.15, "lowpass", 4000, 300, 0.6); };
  const crack = (t) => { noise(t, 0.06, "highpass", 2500, 1500, 0.6); tone(t, 0.08, "square", 300, 80, 0.2); };
  const pluck = (t, m, peak = 0.12, dur = 0.9) => { tone(t, dur, "triangle", hz(m), hz(m), peak, 0.004); tone(t, dur * 0.6, "sine", hz(m + 12), hz(m + 12), peak * 0.3, 0.004); };
  const chirp = (t, f = 3200) => { tone(t, 0.07, "sine", f, f * 1.4, 0.05, 0.004); tone(t + 0.09, 0.06, "sine", f * 1.1, f * 1.6, 0.04, 0.004); };
  return { T, live, comp, noise, tone, pad, hz, boom, whoosh, zap, hit, crack, pluck, chirp, ac };
}
