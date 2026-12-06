// Morvane's entrance: a fast, loud, DBZ-style cutscene, drawn frame by frame in pixel art.
// A graveyard, a skull, a violet pulse on the horizon; the skull's eyes catch fire, the dead rise, and the camera
// rushes to the source: Morvane, floating over a ring of stones, calling down lightning. Villagers charge him and he
// swats them away with his staff. Then he turns his power on you... and the last wizard of the Order looks up at the castle.
//
// Everything is a pure function of time t (seconds): no state, no Math.random, so the same frame always comes out
// the same. That's what lets tools/export-villain.mjs render it frame by frame into a Short (270x480 -> 1080x1920)
// or a 16:9 video (480x270 -> 1920x1080), and lets the game play it live. The sound is scheduled on the same clock.
import { Px, RAMP, OUTLINE, hash } from "./painter.js";
import { archmageSprite, skeletonSprite } from "./creatures.js";
import { wizardHD } from "./hd-wizard.js";

export const DURATION = 28.5;
// Morvane's colour: violet, where the hero's magic is their own
const VI = ["#12041f", "#2a0a4a", "#45127a", "#6419ad", "#8a2be2", "#a95bff", "#c992ff", "#e9d2ff", "#ffffff"];
const BONE = RAMP.bone;
const TORCH = "#ff9a4a";

// ---------- deterministic noise ----------
const rnd = (i, k = 0) => hash(i | 0, k | 0, 77);
const srnd = (i, k) => rnd(i, k) * 2 - 1;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k) => k * k * (3 - 2 * k);
const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
const lerp = (a, b, k) => a + (b - a) * k;
const smoothNoise = (t, k) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(srnd(i, k), srnd(i + 1, k), u); };

// ---------- the beat sheet: every hit, flash and shake lives here, so picture and sound stay locked ----------
const HITS = { // time: [shake, flash colour or null, flash strength]
  0.9: [3, VI[5], 0.35], 2.1: [2, VI[5], 0.25],
  4.0: [5, "#ffffff", 0.9], 4.62: [4, null, 0], 5.4: [3, VI[6], 0.4], 6.02: [3, VI[6], 0.5],
  8.48: [0, "#ffffff", 1], 8.75: [6, VI[7], 0.6], 9.6: [3, VI[7], 0.4], 10.0: [7, "#ffffff", 0.8], 11.2: [3, VI[7], 0.35], 12.1: [3, VI[7], 0.35],
  14.5: [2, VI[6], 0.3], 15.3: [7, "#ffffff", 0.85], 16.8: [8, "#ffffff", 0.9], 18.2: [10, "#ffffff", 0.9],
  20.2: [2, VI[6], 0.35], 23.35: [12, "#ffffff", 1], 26.0: [8, VI[7], 0.8],
};
const HIT_TIMES = Object.keys(HITS).map(Number);
// two-tone "impact frames" (the anime trick: for a few frames the world goes to pure light and shadow)
const IMPACTS = [[4.0, 0.08], [15.3, 0.1], [15.42, 0.05], [16.8, 0.25], [18.2, 0.09], [23.35, 0.06]];

function shakeAt(t) {
  let a = 0;
  for (const h of HIT_TIMES) if (t >= h) a += HITS[h][0] * Math.exp(-(t - h) * 7);
  if (t > 21.6 && t < 23.35) a += (t - 21.6) * 1.6; // the charge builds
  return [smoothNoise(t * 38, 1) * a, smoothNoise(t * 38, 2) * a];
}
function flashAt(t) {
  let best = null, s = 0;
  for (const h of HIT_TIMES) { const [, c, k] = HITS[h]; if (!c || t < h) continue; const v = k * Math.exp(-(t - h) * 9); if (v > s) { s = v; best = c; } }
  return [best, s];
}

// ---------- sprite helpers ----------
const cache = new Map();
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
// the castle's green magic, turned Morvane's violet
function violet(cv) {
  return memo(cv, () => {
    const c = canvas(cv.width, cv.height), g = c.getContext("2d"); g.drawImage(cv, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const r = a[i], gg = a[i + 1], b = a[i + 2];
      if (a[i + 3] && gg > r * 1.25 && gg > b * 1.15) {
        const l = clamp((0.3 * r + 0.59 * gg + 0.11 * b) / 230), col = VI[Math.min(8, Math.round(1 + l * 7))];
        a[i] = parseInt(col.slice(1, 3), 16); a[i + 1] = parseInt(col.slice(3, 5), 16); a[i + 2] = parseInt(col.slice(5, 7), 16);
      }
    }
    g.putImageData(d, 0, 0); return c;
  });
}
// a flat-colour silhouette of a sprite (for auras, rim light and impact frames)
function silhouette(cv, col) {
  return memo(cv.width + "x" + cv.height + col + (cv.__id ||= Math.random()), () => {
    const c = canvas(cv.width, cv.height), g = c.getContext("2d");
    g.drawImage(cv, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return c;
  });
}
function draw(g, cv, x, y, s, flip = false, ax = 0.5, ay = 1) { // anchored at (ax, ay) of the sprite, default bottom centre
  const w = cv.width * s, h = cv.height * s;
  g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1);
  g.drawImage(cv, Math.round(-w * ax), Math.round(-h * ay), Math.round(w), Math.round(h)); g.restore();
}

// a big skull, lying in the grass. Eye sockets at (21, 27) and (43, 27) on its 64x58 grid.
const SOCKETS = [[21, 27], [43, 27]];
function skullSprite() {
  return memo("skull", () => {
    const px = new Px(64, 58);
    px.ellipse(32, 24, 22, 21, "bone", 1.5, 5.6, 1); // cranium
    px.ellipse(32, 38, 15, 11, "bone", 1.5, 5, 1.2); // cheeks and upper jaw
    for (const s of [-1, 1]) px.ellipse(32 + s * 15, 35, 6, 5, "bone", 2, 5.4, 1.6); // cheekbones
    px.ellipse(32, 49, 11, 6, "bone", 1, 4.5, 0.8); // the jaw, sunk into the earth
    for (const [x, y] of SOCKETS) { px.ellipse(x, y, 7.5, 6.8, "bone", 0, 1, 3, (xx, yy, t) => (t > 0.8 ? BONE[1] : OUTLINE)); }
    px.poly([[32, 31], [28.5, 39], [35.5, 39]], OUTLINE, 3); // the nose
    for (let i = 0; i < 7; i++) { const x = 24 + i * 2.4; px.line(x, 42, x, 46, 1.6, BONE[4 - (i % 2)], 3); px.set(x + 1, 44, BONE[1], 3.1); } // teeth
    for (let i = 0; i < 9; i++) { const x = 18 + i * 3.4, y = 10 + (i % 3) * 3; if (rnd(i, 3) < 0.5) px.line(x, y, x + srnd(i, 4) * 4, y + 5, 1, BONE[2], 2); } // cracks
    px.outline(); px.creases(OUTLINE, 1.6);
    return px.canvas();
  });
}
// the villagers and knights who come for him: dark shapes with torchlight on one edge. kind 0 spear, 1 torch, 2 sword+shield
function fighterSprite(kind, frame) {
  return memo(`fighter:${kind}:${frame}`, () => {
    const px = new Px(28, 36), dark = "#0d0a14", ph = frame * Math.PI / 2, st = Math.sin(ph) * 4;
    px.line(13, 22, 11 + st, 34, 3, dark); px.line(15, 22, 17 - st, 34, 3, dark); // running legs
    px.poly([[10, 11], [18, 11], [19, 23], [9, 23]], dark); // body
    px.ellipse(14, 7.5, 3.4, 3.6, "grey", 0, 0.5, 1); // head
    if (kind === 2) px.poly([[10, 4], [18, 4], [18, 8], [10, 8]], dark); // helmet
    px.line(17, 13, 23, 16 - st * 0.3, 2.4, dark); px.line(11, 13, 6, 17 + st * 0.3, 2.4, dark); // arms
    if (kind === 0) px.line(4, 26, 27, 4, 1.4, "#2a2230"); // spear
    if (kind === 1) { px.line(23, 16, 25, 6, 1.6, "#2f1e11"); px.ellipse(25, 4, 2, 2.6, "wood", 4, 6, 3, () => TORCH); }
    if (kind === 2) { px.line(23, 16, 27, 4, 1.4, "#7c7c8c"); px.ellipse(7, 18, 3, 4, "grey", 1, 3, 2); }
    px.outline("#05040a");
    const cv = px.canvas(), g = cv.getContext("2d"), d = g.getImageData(0, 0, 28, 36), a = d.data;
    for (let y = 0; y < 36; y++) for (let x = 27; x > 0; x--) { // rim light on the right edge of every row
      const i = (y * 28 + x) * 4;
      if (a[i + 3] && !a[i + 7]) { a[i] = 0xc9; a[i + 1] = 0x7a; a[i + 2] = 0x48; break; }
    }
    g.putImageData(d, 0, 0); return cv;
  });
}

// ---------- effects ----------
function bolt(g, x0, y0, x1, y1, seed, w = 1, alpha = 1) {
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
  for (const [lw, col, a] of [[6 * w, VI[3], 0.35], [3 * w, VI[5], 0.8], [1.2 * w, "#ffffff", 1]]) {
    g.globalAlpha = a * alpha; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }
  g.restore();
}
function glow(g, x, y, r, col, a = 1) {
  g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(a);
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}
function ring(g, x, y, rx, ry, w, col, a) {
  if (a <= 0 || rx <= 0) return;
  g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(a); g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.stroke(); g.restore();
}
function speedLines(g, W, H, cx, cy, t, n, a, col = "#ffffff") {
  g.save(); g.globalAlpha = a; g.fillStyle = col;
  const R = Math.hypot(W, H);
  for (let i = 0; i < n; i++) {
    const ang = rnd(i, 9) * Math.PI * 2 + Math.floor(t * 24) * 0.37 * (rnd(i, 10) < 0.5 ? 1 : -1) * 0.02, inner = R * (0.32 + rnd(i + Math.floor(t * 24), 11) * 0.25), wd = 0.006 + rnd(i, 12) * 0.012;
    g.beginPath(); g.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    g.lineTo(cx + Math.cos(ang - wd) * R, cy + Math.sin(ang - wd) * R); g.lineTo(cx + Math.cos(ang + wd) * R, cy + Math.sin(ang + wd) * R); g.fill();
  }
  g.restore();
}
function sweep(g, x, y, r, a0, a1, w, alpha) { // the smear a fast staff leaves
  g.save(); g.globalCompositeOperation = "lighter";
  const n = 14;
  for (let i = 0; i < n; i++) {
    const k = i / n, a = lerp(a0, a1, k), b = lerp(a0, a1, (i + 1) / n);
    g.globalAlpha = alpha * k; g.fillStyle = k > 0.8 ? VI[7] : VI[5];
    g.beginPath(); g.arc(x, y, r, a, b, a1 < a0); g.arc(x, y, r - w * k, b, a, a1 >= a0); g.fill();
  }
  g.restore();
}
function staff(g, hx, hy, ang, s, bright) { // gnarled black wood with a caged violet orb, held at (hx, hy)
  const len = 34 * s, ox = hx + Math.cos(ang) * len * 0.72, oy = hy + Math.sin(ang) * len * 0.72;
  const bx = hx - Math.cos(ang) * len * 0.28, by = hy - Math.sin(ang) * len * 0.28;
  g.save(); g.lineCap = "round";
  g.strokeStyle = "#05040a"; g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(bx, by); g.lineTo(ox, oy); g.stroke();
  g.strokeStyle = "#2f1e11"; g.lineWidth = 1.4 * s; g.beginPath(); g.moveTo(bx, by);
  for (let i = 1; i <= 6; i++) { const k = i / 6; g.lineTo(lerp(bx, ox, k) + Math.sin(i * 2.3) * 0.5 * s, lerp(by, oy, k) + Math.cos(i * 1.7) * 0.5 * s); }
  g.stroke(); g.restore();
  glow(g, ox, oy, (10 + bright * 18) * s, VI[5], 0.55 + bright * 0.4);
  g.fillStyle = VI[3]; g.beginPath(); g.arc(ox, oy, 3.6 * s, 0, Math.PI * 2); g.fill();
  g.fillStyle = bright > 0.5 ? VI[8] : VI[6]; g.beginPath(); g.arc(ox - s, oy - s, 1.8 * s, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#05040a"; g.lineWidth = Math.max(1, 0.8 * s);
  for (let i = 0; i < 4; i++) { const a = ang + i * Math.PI / 2 + 0.5; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(a) * 4.4 * s, oy + Math.sin(a) * 4.4 * s); g.stroke(); }
  return [ox, oy];
}
// Morvane, floating: a violet aura around his outline, flames licking up, staff at `ang`. Returns where the orb is.
function morvane(g, x, y, s, t, o = {}) {
  const pose = o.pose || "cast", cv = violet(archmageSprite(Math.floor(t * 9), pose, { staff: false }));
  const aura = o.aura ?? 1;
  if (aura > 0) {
    for (let i = 0; i < 26; i++) { // flames rising off him
      const life = (t * 1.6 + rnd(i, 20)) % 1, px0 = x + srnd(i, 21) * 17 * s, py = y - life * 66 * s, sz = (1 - life) * 5 * s;
      glow(g, px0 + Math.sin(t * 7 + i) * 2 * s, py, sz * 2.2, VI[4], aura * 0.5 * (1 - life));
    }
    const sil = silhouette(cv, VI[5]);
    g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = (0.16 + 0.08 * Math.sin(t * 31)) * aura;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1]]) draw(g, sil, x + dx * Math.max(1, s * 0.6), y + dy * Math.max(1, s * 0.8) - (Math.sin(t * 13 + dx) > 0.6 ? s : 0), s);
    g.restore();
  }
  draw(g, cv, x, y, s);
  const handY = pose === "cast" ? 14 : 30, hx = x + 12 * s, hy = y - (64 - handY) * s;
  const orb = staff(g, hx, hy, o.ang ?? -Math.PI / 2, s, o.bright ?? 0.5);
  if (o.eyes) for (const ex of [22, 26]) { const X = x + (ex - 24) * s, Y = y - 50 * s; glow(g, X, Y, 2.2 * s * o.eyes, VI[6], 0.8 * o.eyes); g.fillStyle = "#fff"; g.globalAlpha = clamp(o.eyes); g.fillRect(X - s * 0.5, Y - s * 0.5, s, s); g.globalAlpha = 1; }
  return { orb, hand: [hx, hy] };
}
function eyesGlow(g, x, y, r, a, streak = 0) {
  glow(g, x, y, r * 3, VI[4], a * 0.6); glow(g, x, y, r * 1.4, VI[6], a); g.fillStyle = "#fff"; g.globalAlpha = clamp(a); g.fillRect(Math.round(x - r * 0.3), Math.round(y - r * 0.3), Math.max(1, Math.round(r * 0.6)), Math.max(1, Math.round(r * 0.6))); g.globalAlpha = 1;
  if (streak > 0) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = streak; g.fillStyle = VI[6]; g.fillRect(x - r * 9 * streak, y - 0.5, r * 18 * streak, 1); g.fillStyle = "#fff"; g.fillRect(x - r * 4 * streak, y - 0.5, r * 8 * streak, 1); g.restore(); }
}
function fog(g, W, H, t, y0, a, push = 0) {
  g.save();
  for (let i = 0; i < 22; i++) {
    const x = ((rnd(i, 30) * 1.4 - 0.2) * W + t * (6 + rnd(i, 31) * 10) + push * (40 + rnd(i, 32) * 80)) % (W * 1.4) - W * 0.2, y = y0 + rnd(i, 33) * (H - y0);
    g.globalAlpha = a * (0.25 + rnd(i, 34) * 0.3); g.fillStyle = i % 3 ? "#2a1f3d" : "#45454f";
    g.beginPath(); g.ellipse(x, y, 30 + rnd(i, 35) * 50, 6 + rnd(i, 36) * 8, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
function grass(g, W, y, t, h = 14, col = "#07050c") {
  g.fillStyle = col;
  for (let x = -2; x < W + 2; x += 2) { const hh = h * (0.4 + rnd(x, 40) * 0.6), lean = Math.sin(t * 2 + x * 0.1) * 2; g.beginPath(); g.moveTo(x - 1.5, y); g.lineTo(x + lean, y - hh); g.lineTo(x + 1.5, y); g.fill(); }
  g.fillRect(0, y, W, 999);
}
function rocks(g, cx, groundY, t, n, s, spread) { // stones tearing loose and rising around him
  for (let i = 0; i < n; i++) {
    const life = (t * 0.35 + rnd(i, 50)) % 1, x = cx + srnd(i, 51) * spread, y = groundY - life * 160 * s - rnd(i, 52) * 10, r = (1.5 + rnd(i, 53) * 3) * s, a = t * (rnd(i, 54) - 0.5) * 4;
    g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = clamp(1 - life * 1.1);
    g.fillStyle = "#22222a"; g.beginPath(); g.moveTo(-r, -r * 0.6); g.lineTo(r * 0.8, -r); g.lineTo(r, r * 0.5); g.lineTo(-r * 0.4, r); g.fill();
    g.fillStyle = VI[4]; g.fillRect(-r * 0.6, r * 0.5, r * 1.2, Math.max(1, r * 0.3)); g.restore();
  }
}
function dust(g, cx, cy, t, n, spread, col, a) {
  for (let i = 0; i < n; i++) {
    const ang = rnd(i, 60) * Math.PI * 2, d = spread * easeOut(t) * (0.4 + rnd(i, 61) * 0.6);
    const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d * 0.5 - t * 20 * rnd(i, 62);
    g.globalAlpha = clamp(a * (1 - t)); g.fillStyle = col[i % col.length]; g.fillRect(Math.round(x), Math.round(y), 1 + (i % 2), 1 + (i % 2));
  }
  g.globalAlpha = 1;
}
// pixel-crisp lettering: drawn big, alpha snapped, outlined
function text(g, str, x, y, size, o = {}) {
  const key = `${str}|${size}|${o.col}|${o.font}|${o.spacing}`;
  const cv = memo(key, () => {
    const font = `${o.weight || "bold"} ${size}px ${o.font || "Georgia, 'Times New Roman', serif"}`;
    const m = canvas(4, 4).getContext("2d"); m.font = font;
    const sp = o.spacing || 0, w = Math.ceil(m.measureText(str).width + sp * str.length) + 8, h = Math.ceil(size * 1.4) + 8;
    const c = canvas(w, h), cg = c.getContext("2d"); cg.font = font; cg.textBaseline = "middle";
    let cx = 4; for (const ch of str) { cg.fillStyle = "#fff"; cg.fillText(ch, cx, h / 2); cx += cg.measureText(ch).width + sp; }
    const d = cg.getImageData(0, 0, w, h), a = d.data, out = cg.createImageData(w, h), b = out.data;
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 120;
    const top = o.col || [VI[7], VI[5]];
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
function cover(g, img, W, H, fx, fy, zoom = 1, dx = 0, dy = 0) { // fill the frame with a backdrop, zoomed around focus (fx, fy) in 0..1
  if (!img) { g.fillStyle = "#0e0a16"; g.fillRect(0, 0, W, H); return [W / 2, H / 2, 1]; }
  const s = Math.max(W / img.width, H / img.height) * zoom, w = img.width * s, h = img.height * s;
  const x = clamp(W / 2 - fx * w + dx, W - w, 0), y = clamp(H / 2 - fy * h + dy, H - h, 0);
  g.drawImage(img, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  return [x, y, s];
}
function impactize(g, W, H, invert) { // the two-tone impact frame
  const d = g.getImageData(0, 0, W, H), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const l = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2], on = (l > 105) !== invert;
    a[i] = on ? 0xf4 : 0x12; a[i + 1] = on ? 0xe8 : 0x04; a[i + 2] = on ? 0xff : 0x1f;
  }
  g.putImageData(d, 0, 0);
}

// ---------- the shots ----------
// each: [start, end, draw(g, W, H, t, lt, k, A)] with lt = time into the shot and k = 0..1 through it
const SHOTS = [
  // 1. the graveyard. A skull in the grass. Far off, a violet pulse rolls over the land
  [0, 3.0, (g, W, H, t, lt, k, A) => {
    const [bx, by, bs] = cover(g, A.graveyard, W, H, A.pulse[0], 0.5, 1 + k * 0.06);
    const hx = bx + A.pulse[0] * A.graveyard.width * bs, hy = by + A.pulse[1] * A.graveyard.height * bs;
    for (const tp of [0.9, 2.1]) if (lt > tp - 0.15) {
      const e = lt - tp;
      glow(g, hx, hy, 40 + Math.max(0, e) * 60, VI[6], e < 0 ? (e + 0.15) * 4 : Math.exp(-e * 2));
      if (e > 0) { ring(g, hx, hy, e * W * 1.4, e * W * 0.32, 3, VI[6], 1 - e * 0.7); ring(g, hx, hy, e * W * 1.1, e * W * 0.26, 1.5, VI[7], 0.8 - e * 0.7); }
    }
    g.fillStyle = VI[3]; g.globalAlpha = 0.25 * Math.exp(-Math.max(0, lt - 0.9) * 1.5) * (lt > 0.9); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    fog(g, W, H, t, H * 0.55, 0.9, clamp((lt - 0.9) * 0.8));
    const V = H > W, sk = skullSprite(), s = Math.round(Math.min(W, H) / 120), sx = W * 0.4, sy = H * (V ? 0.62 : 0.9); // Shorts: up out of the caption zone
    draw(g, sk, sx, sy, s);
    grass(g, W, sy + H * 0.02, t, 16);
    text(g, "THE VALE OF ASHMERE", W / 2, H * (V ? 0.18 : 0.1), V ? 9 : 11, { spacing: V ? 2 : 3, col: ["#bcbcc8", "#7c7c8c"], alpha: clamp((lt - 0.3) * 2) * clamp((2.8 - lt) * 3) });
  }],
  // 2. close on the skull: violet wisps slither into the sockets, and the eyes catch fire
  [3.0, 4.6, (g, W, H, t, lt, k) => {
    g.fillStyle = "#07040c"; g.fillRect(0, 0, W, H);
    fog(g, W, H, t, 0, 0.5);
    const s = (Math.min(W, H) / 64) * (0.95 + k * 0.12), sk = skullSprite(), x = W / 2, y = H / 2 + 29 * s;
    draw(g, sk, x, y, s);
    const ign = lt - 1.0;
    SOCKETS.forEach(([sx, sy], j) => {
      const ex = x + (sx - 32) * s, ey = y - (58 - sy) * s;
      for (let i = 0; i < 40; i++) { // wisps trailing in from the dark
        const life = clamp((lt - rnd(i, 70 + j) * 0.7) / 0.5); if (life <= 0 || life >= 1 || ign > 0.1) continue;
        const sx0 = W * (j ? 1.2 : -0.2), sy0 = -H * 0.1 + rnd(i, 72) * H * 0.4, cxp = lerp(sx0, ex, 0.5) + srnd(i, 73) * 60, cyp = lerp(sy0, ey, 0.5) + 60;
        const u = easeOut(life), px0 = (1 - u) * (1 - u) * sx0 + 2 * (1 - u) * u * cxp + u * u * ex, py0 = (1 - u) * (1 - u) * sy0 + 2 * (1 - u) * u * cyp + u * u * ey;
        glow(g, px0, py0, 5, VI[5], 0.7 * (1 - life * 0.3));
      }
      if (ign > -0.3) glow(g, ex, ey, 12 * s * 0.4, VI[4], ign < 0 ? (ign + 0.3) * 2 : 1);
      if (ign > 0) eyesGlow(g, ex, ey, 4 * s * 0.5, 1, clamp(1 - ign * 1.2) + 0.3);
    });
  }],
  // 3a. a hand bursts out of the earth
  [4.6, 5.2, (g, W, H, t, lt, k) => {
    g.fillStyle = "#0b0812"; g.fillRect(0, 0, W, H);
    const gy = H * 0.7, s = Math.min(W, H) / 34;
    for (let i = 0; i < 6; i++) { glow(g, W * (0.2 + rnd(i, 80) * 0.6), gy + 4, 20, VI[4], 0.4); } // glow up through the cracks
    const rise = easeOut(k * 1.6), hx = W * 0.5 + (1 - rise) * 4, hy = gy - rise * 15 * s;
    g.save(); g.beginPath(); g.rect(0, 0, W, gy); g.clip();
    g.strokeStyle = BONE[4]; g.lineCap = "round"; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(hx - 2 * s, gy + 6 * s); g.lineTo(hx, hy); g.stroke(); g.lineWidth = 0.8 * s; g.strokeStyle = BONE[2]; g.beginPath(); g.moveTo(hx - 1.2 * s, gy + 6 * s); g.lineTo(hx + 0.6 * s, hy); g.stroke(); // two forearm bones
    for (let f = 0; f < 5; f++) { const a = -Math.PI / 2 + (f - 2) * 0.32 - (1 - rise) * 0.4, l = (f === 0 || f === 4 ? 6 : 9) * s; g.lineWidth = 1.2 * s; g.strokeStyle = BONE[3 + (f % 2)]; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + Math.cos(a) * l * 0.6, hy + Math.sin(a) * l * 0.6); g.lineTo(hx + Math.cos(a - 0.3 * rise) * l, hy + Math.sin(a - 0.3 * rise) * l); g.stroke(); }
    g.restore();
    g.fillStyle = "#120d1a"; g.fillRect(0, gy, W, H - gy);
    for (let i = 0; i < 50; i++) { const life = clamp(lt / 0.5), ang = -Math.PI / 2 + srnd(i, 81) * 1.2, v = (40 + rnd(i, 82) * 90) * s * 0.2; g.fillStyle = i % 4 ? "#2f1e11" : "#45301b"; g.fillRect(hx + Math.cos(ang) * v * life * 2, gy + Math.sin(ang) * v * life * 2 + life * life * 60, 2, 2); }
    grass(g, W, gy + 2, t, 10);
  }],
  // 3b. a skeleton heaves itself out of its grave; its eyes light
  [5.2, 5.8, (g, W, H, t, lt, k, A) => {
    cover(g, A.graveyard, W, H, 0.3, 0.6, 1.5); g.fillStyle = "rgba(7,4,12,.55)"; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W / 2, H / 2); g.rotate(-0.12); g.translate(-W / 2, -H / 2);
    const s = Math.round(Math.min(W, H) / 40), gy = H * 0.7, rise = easeOut(clamp(k * 1.5));
    g.fillStyle = "#1d1430"; g.fillRect(W * 0.2, gy - 50 * s * 0.3, W * 0.6, 3); // the grave's edge
    g.save(); g.beginPath(); g.rect(0, 0, W, gy); g.clip();
    draw(g, violet(skeletonSprite(0, "walk")), W / 2, gy + (1 - rise) * 30 * s, s);
    g.restore();
    if (lt > 0.2) for (const dx of [-2, 1]) eyesGlow(g, W / 2 + dx * s, gy + (1 - rise) * 30 * s - 24 * s, s * 0.9, 1, clamp(1 - (lt - 0.2) * 2));
    grass(g, W, gy, t, 12);
    g.restore();
  }],
  // 3c. low angle: one turns its skull toward us
  [5.8, 6.4, (g, W, H, t, lt, k) => {
    g.fillStyle = "#0e0a16"; g.fillRect(0, 0, W, H); glow(g, W * 0.5, H * 0.3, H * 0.6, VI[2], 0.8);
    const s = Math.round(Math.min(W, H) / 22), x = W / 2 + (1 - easeOut(k * 2)) * 10, y = H * 1.15;
    draw(g, violet(skeletonSprite(1, "walk")), x, y, s, k < 0.35);
    if (lt > 0.22) for (const dx of [-2, 1]) eyesGlow(g, x + dx * s, y - 24 * s, s * 0.9, 1, clamp(1.2 - (lt - 0.22) * 2.5));
    speedLines(g, W, H, W / 2, H * 0.35, t, 30, clamp(0.35 - k * 0.4));
  }],
  // 3d. across the whole graveyard, pair after pair of violet eyes open in the dark
  [6.4, 7.4, (g, W, H, t, lt, k, A) => {
    cover(g, A.graveyard, W, H, A.pulse[0], 0.55, 1.04 - k * 0.04); g.fillStyle = "rgba(7,4,12,.6)"; g.fillRect(0, 0, W, H);
    const pairs = [];
    for (let i = 0; i < 46; i++) pairs.push([rnd(i, 90), H * (0.55 + rnd(i, 91) * 0.4), rnd(i, 92)]);
    pairs.sort((a, b) => a[1] - b[1]);
    for (const [fx, y, d] of pairs) {
      const x = fx * W, on = lt - fx * 0.55 - d * 0.1, sz = (y / H - 0.45) * 5;
      if (on < 0) continue;
      const sil = silhouette(skeletonSprite(Math.floor(fx * 4), "walk"), "#06040b");
      draw(g, sil, x, y + sz * 10, Math.max(1, Math.round(sz)));
      for (const dx of [-1.4, 1.4]) eyesGlow(g, x + dx * sz * 0.9, y + sz * 10 - 24 * Math.max(1, Math.round(sz)), Math.max(1, sz * 0.5), clamp(on * 4), clamp(0.6 - on));
    }
    fog(g, W, H, t, H * 0.6, 0.7);
  }],
  // 4. the rush: the camera tears across the land toward the source of the pulse
  [7.4, 8.6, (g, W, H, t, lt, k, A) => {
    const z = Math.pow(9, ease(clamp(k / 0.95)));
    for (let i = 3; i >= 0; i--) { g.globalAlpha = i ? 0.25 : 1; cover(g, A.graveyard, W, H, A.pulse[0], A.pulse[1], z * (1 - i * 0.04)); }
    g.globalAlpha = 1;
    glow(g, W / 2, H / 2, 30 + k * k * W, VI[6], 0.4 + k * 0.6);
    speedLines(g, W, H, W / 2, H / 2, t, 90, 0.55 + k * 0.45, VI[7]);
    speedLines(g, W, H, W / 2, H / 2, t + 0.5, 40, 0.5 * k, "#ffffff");
  }],
  // 5. MORVANE. Floating over the ring of stones, calling down the storm
  [8.6, 13.0, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.hill, W, H, 0.5, V ? 0.45 : 0.5, 1.06 + k * 0.08);
    g.fillStyle = "rgba(14,4,30,.25)"; g.fillRect(0, 0, W, H);
    const s = V ? 3 : 2, gy = H * 0.9, x = V ? W / 2 : W * 0.64, y = H * (V ? 0.66 : 0.78) + Math.sin(t * 2.4) * 3;
    for (let i = 0; i < 9; i++) { g.strokeStyle = VI[5]; g.globalAlpha = 0.7; g.lineWidth = 1; g.beginPath(); g.moveTo(x, gy); let px0 = x, py0 = gy; for (let j = 1; j < 6; j++) { px0 += srnd(i * 9 + j, 100) * 12 + (i - 4) * 5; py0 += rnd(i * 9 + j, 101) * 4 - 0.5; g.lineTo(px0, py0); } g.stroke(); } // the ground cracking under him
    g.globalAlpha = 1;
    glow(g, x, gy, 60, VI[4], 0.5); g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.ellipse(x, gy, 22 * s / 3 * 2, 5, 0, 0, Math.PI * 2); g.fill();
    rocks(g, x, gy, t, 22, s / 2, W * 0.45);
    const m = morvane(g, x, y, s, t, { pose: "cast", ang: -Math.PI / 2 - 0.15, bright: 0.6 + 0.4 * Math.sin(t * 9), eyes: lt > 1.3 ? 1 : 0 });
    for (const [i, ts] of [8.75, 9.6, 10.0, 11.2, 12.1].entries()) if (t >= ts && t < ts + 0.22) { bolt(g, m.orb[0] + srnd(i, 110) * W * 0.4, -10, m.orb[0], m.orb[1], i + Math.floor(t * 30), 1.4); glow(g, m.orb[0], m.orb[1], 60, VI[7], 1); }
    dust(g, x, gy, (lt % 1.5) / 1.5, 40, W * 0.5, [VI[4], "#45454f"], 0.6);
    // the name slams in
    const tl = t - 10.0;
    if (tl > 0) {
      const sc = 1 + Math.max(0, 0.12 - tl) * 10, al = clamp((12.7 - t) * 3);
      text(g, "MORVANE", V ? W / 2 : W * 0.3, V ? H * 0.17 : H * 0.36, V ? 27 : 34, { scale: sc, alpha: al, glow: VI[4], col: [VI[7], VI[5]], spacing: 2 });
      text(g, "THE MAD ARCHMAGE", V ? W / 2 : W * 0.3, V ? H * 0.17 + 30 : H * 0.36 + 28, 11, { alpha: clamp((tl - 0.3) * 3) * al, col: ["#bcbcc8", "#9a9aa8"], spacing: 3 });
    }
  }],
  // 6a. they come for him: villagers and knights charging in with torches and spears
  [13.0, 14.4, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.hill, W, H, 0.5, 0.6, 1.0); g.fillStyle = "rgba(10,4,20,.35)"; g.fillRect(0, 0, W, H);
    const gy = H * 0.86, x = W / 2;
    morvane(g, x, H * 0.58 + Math.sin(t * 2.4) * 2, V ? 2 : 1.5, t, { pose: "idle", ang: -Math.PI / 2 + 0.25, bright: 0.4, aura: 0.6 });
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1, depth = rnd(i, 120), sc = 1 + Math.round(depth * 1.2), run = lt * (50 + depth * 40), sx = x + side * (W * (V ? 0.42 : 0.5) - run * 0.6 + rnd(i, 121) * 30);
      const fy = gy - (1 - depth) * H * 0.06, kind = Math.floor(rnd(i, 122) * 3);
      if (kind === 1) glow(g, sx + (side > 0 ? -9 : 9) * sc, fy - 32 * sc, 24 * sc, TORCH, 0.4);
      draw(g, fighterSprite(kind, Math.floor(t * 10 + i) % 4), sx, fy + Math.abs(Math.sin(t * 14 + i)) * -2, sc, side > 0);
    }
    grass(g, W, gy + 6, t, 6);
  }],
  // 6b. close: his eyes flare and the staff whips round
  [14.4, 15.2, (g, W, H, t, lt, k, A) => {
    cover(g, A.sky, W, H, 0.5, 0.5, 1.2); g.fillStyle = "rgba(10,4,20,.3)"; g.fillRect(0, 0, W, H);
    const V = H > W, s = V ? 5 : 4, x = W * 0.42, y = H * (V ? 0.95 : 1.25);
    const sw = clamp((lt - 0.38) / 0.18), ang = lerp(-Math.PI / 2 - 0.2, 0.15, ease(sw));
    if (sw > 0 && sw < 1.6) sweep(g, x + 12 * s, y - 50 * s, 30 * s, -Math.PI / 2 - 0.2, ang, 14 * s / 3, 0.8);
    morvane(g, x, y, s, t, { pose: "cast", ang, bright: 0.7, eyes: lt > 0.1 ? 1 : 0 });
    if (lt > 0.1) speedLines(g, W, H, x, y - 50 * s, t, 40, clamp(0.5 - (lt - 0.1)));
  }],
  // 6c. lightning: it leaps from the orb through three of them; they're flung away and burn to violet ash
  [15.2, 16.4, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.hill, W, H, 0.65, 0.6, 1.25); g.fillStyle = "rgba(10,4,20,.4)"; g.fillRect(0, 0, W, H);
    const gy = H * 0.84, mx = V ? W * 0.28 : W * 0.25;
    const m = morvane(g, mx, H * (V ? 0.62 : 0.8), V ? 2 : 1.6, t, { pose: "cast", ang: -0.15, bright: 1, aura: 0.9 });
    const targets = [0, 1, 2].map((i) => [W * (V ? 0.62 + i * 0.13 : 0.55 + i * 0.13), gy - i * 6]);
    const hit = lt - 0.1;
    targets.forEach(([tx, ty], i) => {
      const hi = hit - i * 0.05, sc = V ? 2 : 1;
      if (hi < 0) { draw(g, fighterSprite(i, Math.floor(t * 10) % 4), tx - lt * 30, ty, sc, true); return; }
      const fly = hi, fx = tx + fly * (90 + i * 30), fy = ty - (fly * 160 - fly * fly * 200);
      if (fly < 0.35) draw(g, silhouette(fighterSprite(i, 1), fly < 0.12 ? "#ffffff" : VI[6]), fx, fy, sc, true);
      dust(g, fx, fy - 15 * sc, clamp(fly * 1.4), 60, 50, [VI[5], VI[6], VI[3]], 1);
      if (hi < 0.3) bolt(g, i ? targets[i - 1][0] : m.orb[0], i ? targets[i - 1][1] - 18 * sc : m.orb[1], tx, ty - 18 * sc, i * 5 + Math.floor(t * 40), 1.2);
    });
    grass(g, W, gy + 4, t, 6);
  }],
  // 6d. one leaps at him from behind; he spins and the world stops... then it doesn't
  [16.4, 17.4, (g, W, H, t, lt, k, A) => {
    cover(g, A.sky, W, H, 0.4, 0.55, 1.1); g.fillStyle = "rgba(10,4,20,.25)"; g.fillRect(0, 0, W, H);
    const V = H > W, s = V ? 3 : 2.4, x = W * 0.58, y = H * (V ? 0.75 : 0.95);
    const frozen = t >= 16.8 && t < 17.05, tt = frozen ? 16.8 : t, l2 = tt - 16.4;
    const jumpK = clamp(l2 / 0.4), kx = lerp(-W * 0.1, x - 22 * s, jumpK), ky = lerp(y, y - 55 * s, Math.sin(jumpK * Math.PI * 0.5));
    const sw = clamp((l2 - 0.25) / 0.16), ang = lerp(0.2, -Math.PI - 0.4, ease(sw));
    if (sw > 0) sweep(g, x + 12 * s, y - 50 * s, 32 * s, 0.2, ang, 6 * s, 0.9);
    const m = morvane(g, x, y + Math.sin(tt * 2.4) * 2, s, tt, { pose: "cast", ang, bright: 1, eyes: 1 });
    if (t < 16.8) draw(g, fighterSprite(2, 2), kx, ky, s * 0.8, false);
    else {
      const e = t - 17.05;
      if (frozen) { draw(g, silhouette(fighterSprite(2, 2), "#ffffff"), kx, ky, s * 0.8); speedLines(g, W, H, kx, ky - 20 * s, 16.8, 80, 0.8, "#ffffff"); }
      else { const fx = kx - e * W * 3, fy = ky - e * 200; draw(g, silhouette(fighterSprite(2, 2), VI[6]), fx, fy, s * 0.8); ring(g, kx, ky - 15 * s, e * 220, e * 220, 4, VI[7], 1 - e * 2); dust(g, kx, ky - 15 * s, clamp(e * 2), 80, 120, [VI[5], VI[7], "#fff"], 1); }
    }
  }],
  // 6e. the staff spins overhead, comes down, and a shockwave throws everyone off the hill
  [17.4, 19.0, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.hill, W, H, 0.5, 0.6, 1.0); g.fillStyle = "rgba(10,4,20,.35)"; g.fillRect(0, 0, W, H);
    const gy = H * 0.86, x = W / 2, s = V ? 2 : 1.6, y = H * 0.62;
    const slam = t - 18.2, spin = slam < 0 ? -Math.PI / 2 + lt * lt * 18 : Math.PI / 2;
    if (slam < 0) sweep(g, x + 12 * s, y - 50 * s, 30 * s, spin - 2.4, spin, 7 * s, 0.7);
    morvane(g, x, y - (slam < 0 ? lt * 6 : 8 - Math.min(8, slam * 60)), s, t, { pose: "cast", ang: spin, bright: 1, eyes: 1, aura: 1.2 });
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1, d0 = W * (0.22 + rnd(i, 130) * 0.25), sc = V ? 2 : 1, kind = i % 3;
      if (slam < 0) { draw(g, fighterSprite(kind, Math.floor(t * 10 + i) % 4), x + side * (d0 - lt * 20), gy, sc, side > 0); continue; }
      const fx = x + side * (d0 + slam * (300 + rnd(i, 131) * 200)), fy = gy - slam * (150 + rnd(i, 132) * 100) + slam * slam * 250;
      draw(g, silhouette(fighterSprite(kind, 1), slam < 0.08 ? "#ffffff" : "#120a1c"), fx, fy, sc, side > 0);
    }
    if (slam > 0) {
      ring(g, x, gy, slam * W * 2.2, slam * W * 0.5, 6, VI[6], 1.2 - slam); ring(g, x, gy, slam * W * 1.6, slam * W * 0.36, 3, "#ffffff", 1 - slam);
      dust(g, x, gy, clamp(slam * 1.2), 120, W * 0.8, ["#45454f", "#5e5e6e", VI[4]], 0.9);
    }
    grass(g, W, gy + 4, t, 6);
  }],
  // 6f. silence. The dust settles. He looks at us
  [19.0, 20.5, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.hill, W, H, 0.5, 0.55, 1.15 + k * 0.15); g.fillStyle = "rgba(10,4,20,.45)"; g.fillRect(0, 0, W, H);
    const s = V ? 3 : 2.2, x = W / 2, y = H * (V ? 0.72 : 0.92);
    morvane(g, x, y + Math.sin(t * 2) * 2, s, t, { pose: "idle", ang: -Math.PI / 2 + 0.22, bright: 0.3, aura: 0.4, eyes: t > 20.2 ? 1 : 0.25 });
    for (let i = 0; i < 60; i++) { g.globalAlpha = 0.35; g.fillStyle = "#7c7c8c"; g.fillRect((rnd(i, 140) * W + t * 6) % W, (rnd(i, 141) * H + t * 4) % H, 1, 1); }
    g.globalAlpha = 1;
    if (t > 20.2) for (const ex of [22, 26]) eyesGlow(g, x + (ex - 24) * s, y + Math.sin(t * 2) * 2 - 50 * s, s, 1, clamp(1 - (t - 20.2) * 3));
  }],
  // 7. his face, then his power, turned on us
  [20.5, 23.6, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    g.fillStyle = "#07040c"; g.fillRect(0, 0, W, H);
    if (lt < 1.1) { // eyes, very close
      const s = V ? 9 : 8, x = W / 2, y = H / 2 + (50 - 7) * s + 14 * s;
      glow(g, W / 2, H / 2, H, VI[2], 0.7);
      draw(g, violet(archmageSprite(0, "cast", { staff: false })), x, y + lt * 6, s);
      for (const ex of [22, 26]) eyesGlow(g, x + (ex - 24) * s, y + lt * 6 - 50 * s, s * 0.45, 1, 0.6 + 0.3 * Math.sin(lt * 20));
      return;
    }
    // the orb, pointed straight at us, swelling with everything he has
    const c = clamp((t - 21.6) / 1.75), x = W / 2, y = H * 0.5;
    cover(g, A.sky, W, H, 0.5, 0.5, 1.3 + c * 0.3); g.fillStyle = `rgba(7,4,12,${0.5 + c * 0.3})`; g.fillRect(0, 0, W, H);
    const s = V ? 3 : 2.4;
    morvane(g, x - 12 * s, y + 44 * s, s, t, { pose: "cast", ang: -Math.PI / 2, bright: 1, eyes: 1, aura: 1.5 });
    const r = 6 + c * c * Math.min(W, H) * 0.35;
    for (let i = 0; i < 70; i++) { // power pulled in from everywhere
      const life = (t * 1.3 + rnd(i, 150)) % 1, ang = rnd(i, 151) * Math.PI * 2, d = (1 - life) * Math.max(W, H) * 0.7;
      glow(g, x + Math.cos(ang) * d, y - 20 * s + Math.sin(ang) * d, 3, VI[6], life);
    }
    const ox = x, oy = y - 20 * s;
    glow(g, ox, oy, r * 2.5, VI[4], 0.8); glow(g, ox, oy, r * 1.2, VI[6], 1); glow(g, ox, oy, r * 0.6, "#ffffff", 1);
    for (let i = 0; i < 4; i++) bolt(g, ox, oy, ox + srnd(i + Math.floor(t * 20), 152) * r * 2.5, oy + srnd(i + Math.floor(t * 20), 153) * r * 2.5, i + Math.floor(t * 25), 0.8, 0.8);
    if (t > 23.35) { const e = (t - 23.35) / 0.25; glow(g, ox, oy, Math.max(W, H) * (0.5 + e * 2), "#ffffff", 1); g.fillStyle = VI[7]; g.globalAlpha = clamp(e); g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }],
  // 8. the last wizard of the Order, on the ridge, looking at the castle
  [23.6, 26.0, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.ridge, W, H, 0.55, 0.5, 1.12 - k * 0.06);
    for (const ts of [24.2, 25.1]) if (t > ts && t < ts + 0.15) { g.fillStyle = VI[5]; g.globalAlpha = 0.25; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    const hero = A.hero(), s = V ? 4 : 3, x = W * (V ? 0.42 : 0.3), y = H * (V ? 0.8 : 1.0);
    glow(g, x, y - 30 * s, 30 * s, "#000000", 0);
    draw(g, hero, x, y + 3 * s, s);
    for (let i = 0; i < 40; i++) { g.fillStyle = "#9a9aa8"; g.globalAlpha = 0.5; g.fillRect((rnd(i, 160) * W + t * 120) % W, (rnd(i, 161) * H + t * 15) % H, 2, 1); } // wind
    g.globalAlpha = 1;
    const ta = clamp((lt - 0.5) * 2) * clamp((2.3 - lt) * 4), tc = { spacing: 2, col: ["#e4e4ec", "#9a9aa8"], alpha: ta };
    // Shorts: two lines, inside the apps' safe area (y 67-312, x 16-235 of 480x270)
    if (V) { text(g, "THE LAST WIZARD", W / 2, H * 0.18, 11, tc); text(g, "OF THE ORDER", W / 2, H * 0.18 + 16, 11, tc); }
    else text(g, "THE LAST WIZARD OF THE ORDER", W / 2, H * 0.1, 10, tc);
    if (lt < 0.25) { g.fillStyle = "#fff"; g.globalAlpha = 1 - lt * 4; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }],
  // 9. DARK CASTLE
  [26.0, DURATION, (g, W, H, t, lt, k) => {
    const V = H > W;
    g.fillStyle = "#07040c"; g.fillRect(0, 0, W, H);
    glow(g, W / 2, H / 2, Math.max(W, H) * 0.6, VI[2], 0.7);
    for (let i = 0; i < 30; i++) { const life = (t * 0.4 + rnd(i, 170)) % 1; glow(g, rnd(i, 171) * W, H - life * H, 3, VI[5], 0.6 * (1 - life)); }
    const sc = 1 + Math.max(0, 0.1 - lt) * 12, al = clamp((DURATION - t) * 2);
    text(g, "DARK", W / 2, H * (V ? 0.36 : 0.5) - (V ? 22 : 18), V ? 38 : 40, { scale: sc, glow: VI[4], col: [VI[7], VI[5]], spacing: V ? 4 : 6, alpha: al });
    text(g, "CASTLE", W / 2, H * (V ? 0.36 : 0.5) + (V ? 18 : 18), V ? 38 : 40, { scale: sc, glow: VI[4], col: [VI[7], VI[5]], spacing: V ? 4 : 6, alpha: al });
    text(g, "Morvane awaits.", W / 2, H * (V ? 0.36 : 0.5) + (V ? 56 : 52), 12, { col: ["#bcbcc8", "#9a9aa8"], alpha: clamp((lt - 0.8) * 2) * al, weight: "italic" });
  }],
];

// ---------- the player ----------
// assets: { graveyard, hill, sky, ridge: Image, hill: [x, y] where the pulse comes from (0..1 of the graveyard picture) }
export function createVillainCut(W, H, assets) {
  const A = { ...assets, pulse: assets.hillAt || [0.52, 0.4], hero: () => wizardHD({ dir: "up", moving: false, walk: 0, melee: 0, cast: 0, aim: { x: 0, y: -1 }, staffLv: 1 }) };
  const c = canvas(W, H), g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  function frame(t) {
    t = clamp(t, 0, DURATION - 1e-4);
    const shot = SHOTS.find(([a, b]) => t >= a && t < b) || SHOTS[SHOTS.length - 1];
    const [sx, sy] = shakeAt(t);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    g.translate(Math.round(sx), Math.round(sy)); g.imageSmoothingEnabled = false;
    shot[2](g, W, H, t, t - shot[0], (t - shot[0]) / (shot[1] - shot[0]), A);
    g.restore();
    const imp = IMPACTS.find(([a, d]) => t >= a && t < a + d);
    if (imp) impactize(g, W, H, Math.floor((t - imp[0]) * 30) % 2 === 1);
    else { const [fc, fs] = flashAt(t); if (fc && fs > 0.01) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(fs * 0.7); g.fillStyle = fc; g.fillRect(0, 0, W, H); g.restore(); } }
    // letterbox vignette
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return c;
  }
  return { canvas: c, frame, W, H, duration: DURATION };
}

export async function loadVillainAssets(base = "", vertical = false) {
  const load = (n) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `${base}art/villain/${n}${vertical ? "-v" : ""}.png`; });
  const [graveyard, hill, sky, ridge] = await Promise.all(["graveyard", "hill", "sky", "ridge"].map(load));
  let hillAt = [0.52, 0.4];
  try { hillAt = (await (await fetch(`${base}art/villain/focus.json`)).json())[vertical ? "v" : "h"] || hillAt; } catch {}
  return { graveyard, hill, sky, ridge, hillAt };
}

// ---------- the sound: drones, booms, bone cracks, zaps, and a pounding beat from the reveal on ----------
// Scheduled on any AudioContext (live) or OfflineAudioContext (for the video). `at` = context time of t = 0.
export function scheduleVillainAudio(ac, out, at = 0, from = 0) {
  const T = (t) => at + t - from, live = (t) => t >= from - 0.01;
  const master = ac.createGain(); master.gain.value = 0.58; master.connect(out);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(master);
  const noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  { const d = noiseBuf.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } }
  const env = (node, t, a, peak, dur, curve = 3) => { const gn = ac.createGain(); gn.gain.setValueAtTime(0.0001, T(t)); gn.gain.exponentialRampToValueAtTime(peak, T(t) + a); gn.gain.exponentialRampToValueAtTime(0.0001, T(t) + a + dur); node.connect(gn); return gn; };
  const noise = (t, dur, type, f0, f1, peak, q = 1) => {
    if (!live(t + dur)) return;
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, T(t)); f.frequency.exponentialRampToValueAtTime(f1, T(t) + dur);
    src.connect(f); env(f, t, 0.005, peak, dur).connect(comp); src.start(Math.max(ac.currentTime, T(t))); src.stop(T(t) + dur + 0.1);
  };
  const tone = (t, dur, type, f0, f1, peak, a = 0.005) => {
    if (!live(t + dur)) return;
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, T(t)); o.frequency.exponentialRampToValueAtTime(f1, T(t) + dur);
    env(o, t, a, peak, dur).connect(comp); o.start(Math.max(ac.currentTime, T(t))); o.stop(T(t) + a + dur + 0.1);
  };
  const boom = (t, big = 1) => { tone(t, 1.2 * big, "sine", 110, 28, 0.9 * big); noise(t, 0.9 * big, "lowpass", 900, 60, 0.7 * big); noise(t, 0.08, "highpass", 3000, 3000, 0.3 * big); };
  const whoosh = (t, dur, up = true) => noise(t, dur, "bandpass", up ? 300 : 3000, up ? 4000 : 250, 0.45, 1.2);
  const zing = (t) => { tone(t, 0.9, "sawtooth", 220, 1800, 0.12, 0.6); tone(t, 0.9, "sine", 440, 3600, 0.15, 0.6); };
  const crack = (t) => { noise(t, 0.06, "highpass", 2500, 1500, 0.6); tone(t, 0.08, "square", 300, 80, 0.2); };
  const zap = (t) => { tone(t, 0.35, "sawtooth", 1400, 90, 0.35); tone(t + 0.02, 0.3, "square", 900, 60, 0.2); noise(t, 0.4, "bandpass", 5000, 800, 0.5, 2); };
  const hitSfx = (t) => { tone(t, 0.25, "sine", 160, 40, 0.9); noise(t, 0.15, "lowpass", 4000, 300, 0.6); };
  // the drone under the first act
  if (live(8.6)) for (const [f, d] of [[55, 0], [55.4, 0], [82.4, 0.5]]) {
    const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f;
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 220;
    const gn = ac.createGain(); gn.gain.setValueAtTime(0.0001, T(Math.max(from, d))); gn.gain.exponentialRampToValueAtTime(0.09, T(Math.max(from, d) + 1.2)); gn.gain.setValueAtTime(0.09, T(8.3)); gn.gain.exponentialRampToValueAtTime(0.0001, T(8.6));
    o.connect(lp).connect(gn).connect(comp); o.start(Math.max(ac.currentTime, T(Math.max(from, d)))); o.stop(T(8.7));
  }
  boom(0.9); whoosh(0.85, 1.6, false); boom(2.1, 0.6);
  for (let i = 0; i < 6; i++) noise(3.1 + i * 0.13, 0.5, "bandpass", 600 + i * 300, 2500, 0.08, 4); // wisps hissing in
  zing(3.2); hitSfx(4.0); boom(4.0, 0.8); noise(4.0, 1.2, "highpass", 6000, 2000, 0.15);
  crack(4.62); noise(4.62, 0.5, "lowpass", 1200, 200, 0.5); crack(5.2); crack(5.25); crack(5.8); hitSfx(5.4); hitSfx(6.02);
  for (let i = 0; i < 10; i++) tone(6.45 + i * 0.09, 0.25, "sine", 900 + i * 60, 1600 + i * 80, 0.05); // eyes opening everywhere
  whoosh(7.35, 1.2); tone(7.4, 1.1, "sawtooth", 80, 900, 0.12, 0.9);
  // the beat: 140 bpm in D minor from the reveal
  const B = 60 / 140, start = 8.6, end = 19.0;
  const bass = [38, 38, 41, 38, 36, 36, 38, 33]; // D2 D2 F2 D2 C2 C2 D2 A1 (midi)
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  for (let b = 0; start + b * B < end; b++) {
    const t = start + b * B;
    tone(t, 0.28, "sine", 140, 42, 0.95); noise(t, 0.05, "highpass", 4000, 4000, 0.12); // kick
    if (b % 2 === 1) noise(t, 0.18, "bandpass", 1800, 900, 0.55, 0.8); // snare
    for (const h of [0, 0.5]) noise(t + h * B, 0.03, "highpass", 8000, 8000, 0.08); // hats
    for (const h of [0, 0.5]) { const m = bass[(b * 2 + h * 2) % bass.length]; tone(t + h * B, B * 0.45, "sawtooth", hz(m), hz(m) * 0.99, 0.16); tone(t + h * B, B * 0.45, "square", hz(m + 12), hz(m + 12), 0.04); }
  }
  // choir-ish pad: Dm Bb C A
  const chords = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]];
  for (let c = 0; start + c * B * 4 < end; c++) for (const m of chords[c % 4]) for (const det of [-6, 6]) {
    const t = start + c * B * 4; if (!live(t + B * 4)) continue;
    const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(m) * Math.pow(2, det / 1200);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100;
    env(o.connect(lp), t, 0.3, 0.03, B * 4 - 0.3).connect(comp); o.start(Math.max(ac.currentTime, T(t))); o.stop(T(t) + B * 4 + 0.2);
  }
  boom(8.6, 1.2); for (const t of [8.75, 9.6, 11.2, 12.1]) zap(t);
  boom(10.0, 1.3); for (const m of [50, 57, 62]) tone(10.0, 1.4, "sawtooth", hz(m), hz(m), 0.12, 0.01); // the name: a brass stab
  for (let i = 0; i < 8; i++) noise(13.0 + i * 0.17, 0.12, "bandpass", 500, 400, 0.12, 2); // feet pounding
  tone(14.5, 0.5, "sine", 600, 2400, 0.12, 0.2); whoosh(14.78, 0.25); zap(15.3); hitSfx(15.3); zap(15.36); zap(15.42);
  whoosh(16.62, 0.2); hitSfx(16.8); boom(17.05, 0.9);
  for (let i = 0; i < 6; i++) whoosh(17.4 + i * 0.12 * (1 - i * 0.08), 0.12);
  boom(18.2, 1.5); hitSfx(18.2);
  // the silence, then his eyes, then the charge
  noise(19.0, 1.4, "lowpass", 600, 100, 0.12); tone(20.2, 0.6, "sine", 1200, 2400, 0.15, 0.05);
  tone(20.5, 1.0, "sine", 55, 50, 0.3, 0.3);
  tone(21.6, 1.75, "sawtooth", 70, 1400, 0.18, 1.7); tone(21.6, 1.75, "square", 140, 2800, 0.06, 1.7); noise(21.6, 1.75, "bandpass", 300, 6000, 0.3, 1.5);
  boom(23.35, 1.8); noise(23.35, 1.5, "highpass", 3000, 400, 0.4);
  // the hero: wind and a single low note
  noise(23.6, 2.4, "bandpass", 500, 800, 0.12, 0.7); tone(23.8, 2.0, "triangle", hz(50), hz(50), 0.12, 0.4); tone(24.6, 1.4, "triangle", hz(57), hz(57), 0.1, 0.3);
  // the title
  boom(26.0, 1.4); for (const m of [38, 50, 57, 62, 65]) tone(26.0, 2.3, "sawtooth", hz(m), hz(m), 0.08, 0.01);
}
