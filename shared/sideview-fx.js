// The side view's static pieces, made once and reused every frame: the back wall's stone (the painted wall, each
// stone toned on its own), the flagstone floor, moss, hairline cracks and damp stains, the soft shadow, the light
// sprites the light map is drawn with, the low fog and the vignette. Nothing here draws per frame (sideview.js does).
const cv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

// ---------- the back wall ----------
// The painted wall is a grid of 64x32 bricks (every other course offset by half). Tile it 4x2 so it repeats less
// often, then give every brick its own tone (a little lighter or darker, some cooler, some violet, a few sooty or
// damp-green), a soft top-lit bevel, deeper mortar, and lift it all: the light map darkens it again, so what you see
// in torchlight is the stone's own colour and what you see in the dark is darkness.
export function makeWallTile(img, nx = 4, ny = 2) {
  const W = img.width * nx, H = img.height * ny, c = cv(W, H), x = c.getContext("2d", { willReadFrequently: true });
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) x.drawImage(img, i * img.width, j * img.height);
  const d = x.getImageData(0, 0, W, H), p = d.data, R = rng(31337);
  const BW = 64, BH = 32, nC = W / BW, nR = H / BH, tone = [];
  for (let i = 0; i < nC * nR; i++) {
    const v = (R() + R() + R()) / 3, m = 0.8 + v * 0.38, t = R();
    const tint = t < 0.14 ? [1.0, 0.95, 1.06] : t < 0.26 ? [0.95, 0.98, 1.03] : t < 0.33 ? [0.88, 0.95, 0.87] : t < 0.38 ? [0.7, 0.68, 0.72] : [1, 1, 1];
    tone.push([m * tint[0], m * tint[1], m * tint[2]]);
  }
  const L = [1.5, 1.46, 1.58]; // the lift, leaning violet like the castle's stone
  for (let y = 0; y < H; y++) {
    const r = (y / BH) | 0, fy = (y % BH) / BH, off = r & 1 ? BW / 2 : 0, bev = 1.1 - 0.2 * fy;
    for (let xx = 0; xx < W; xx++) {
      const col = (((xx + off) / BW) | 0) % nC, tn = tone[r * nC + col], i = (y * W + xx) * 4;
      const lum = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11, mortar = lum < 30 ? 0.55 : 1;
      const n = 1 + (((xx * 13 + y * 7) ^ (xx * y)) & 15) / 160 - 0.05;
      for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, p[i + k] * L[k] * tn[k] * bev * mortar * n);
    }
  }
  x.putImageData(d, 0, 0);
  // hand back a plain (GPU-backed) copy: a willReadFrequently canvas lives on the CPU and is re-uploaded every time
  // it's drawn from, which makes every fill with its pattern slow
  const o = cv(W, H); o.getContext("2d").drawImage(c, 0, 0);
  return o;
}

// ---------- the floor ----------
// Flagstones seen from above (64 px to a map cell), slabs of uneven size; the side view squashes each row of the map
// into its strip of floor, so they shrink row by row into the room.
export function makeFloorTile(N = 8, S = 64) {
  const C = S / 2; // the grid the slabs are laid on
  const W = N * S, c = cv(W, W), g = c.getContext("2d"), R = rng(77);
  g.fillStyle = "#16121f"; g.fillRect(0, 0, W, W); // the grout
  const COL = ["#4f4a60", "#454057", "#565066", "#4b465c", "#403c50", "#534c62", "#4a465c", "#5a5468"];
  const stone = (x, y, w, h, col, seed) => {
    const r2 = rng(seed);
    for (const ox of [0, -W, W]) {
      const X = x + ox; if (X + w < 0 || X > W) continue;
      g.save(); g.beginPath(); g.roundRect(X + 2, y + 3, w - 4, h - 6, 5); g.clip();
      g.fillStyle = col; g.fillRect(X, y, w, h);
      const gr = g.createLinearGradient(X, y, X + w * 0.4, y + h); gr.addColorStop(0, "rgba(255,255,255,.07)"); gr.addColorStop(1, "rgba(0,0,0,.12)"); g.fillStyle = gr; g.fillRect(X, y, w, h);
      for (let i = 0; i < 3; i++) { const gx = X + r2() * w, gy = y + r2() * h, gr2 = g.createRadialGradient(gx, gy, 0, gx, gy, 10 + r2() * 18); gr2.addColorStop(0, `rgba(12,9,20,${0.12 + r2() * 0.18})`); gr2.addColorStop(1, "rgba(12,9,20,0)"); g.fillStyle = gr2; g.fillRect(X, y, w, h); } // grime
      for (let i = 0; i < 40; i++) { const a = r2(); g.fillStyle = a < 0.5 ? `rgba(14,10,22,${0.06 + r2() * 0.1})` : `rgba(220,214,240,${0.03 + r2() * 0.05})`; const s = 1 + r2() * 4; g.fillRect(X + r2() * w, y + r2() * h, s * 1.6, s); }
      g.fillStyle = "rgba(222,216,240,.1)"; g.fillRect(X, y + 3, w, 3);        // the far edge catches the light
      g.fillStyle = "rgba(10,7,16,.28)"; g.fillRect(X, y + h - 7, w, 4);         // the near edge, worn and dark
      if (r2() < 0.18) { g.strokeStyle = "rgba(14,10,22,.55)"; g.lineWidth = 1.5; g.beginPath(); let px = X + w * (0.2 + r2() * 0.6), py = y + 3; g.moveTo(px, py); while (py < y + h - 3) { px += (r2() - 0.5) * 10; py += 3 + r2() * 5; g.lineTo(px, py); } g.stroke(); }
      if (r2() < 0.25) { g.fillStyle = "rgba(10,7,16,.45)"; g.beginPath(); const cx = r2() < 0.5 ? X + 2 : X + w - 2; g.moveTo(cx, y + 3); g.lineTo(cx + (cx === X + 2 ? 8 : -8), y + 3); g.lineTo(cx, y + 11); g.fill(); }
      g.restore();
    }
  };
  // irregular slabs on a 32 px grid: each takes the first free spot and is 2-4 units long and 2-3 deep (smaller where
  // there's no room), so no joint runs straight across the floor the way a brick course would
  const n = (W / C) | 0, used = new Uint8Array(n * n), free = (x, y) => !used[y * n + (x % n)]; let seed = 1;
  for (let j = 0; j < n; j++) {
    const off = (R() * n) | 0; // each row starts somewhere else, so slabs can run across the tile's edge (it wraps)
    for (let q = 0; q < n; q++) {
      const i = (q + off) % n;
      if (!free(i, j)) continue;
      let w = 2 + ((R() * 3) | 0), h = 2 + (R() < 0.45 ? 1 : 0);
      if (R() < 0.12) { w = 1 + (R() < 0.5 ? 1 : 0); h = 1 + (R() < 0.5 ? 1 : 0); }
      let hh = Math.min(h, n - j); while (hh > 1 && ![...Array(hh).keys()].every((y) => free(i, j + y))) hh--;
      let ww = 1; while (ww < w && ww < n && [...Array(hh).keys()].every((y) => free(i + ww, j + y))) ww++;
      for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) used[(j + y) * n + ((i + x) % n)] = 1;
      stone(i * C, j * C, ww * C, hh * C, COL[(R() * COL.length) | 0], seed++);
    }
  }
  return c;
}

// ---------- decals ----------
// moss creeping up from the floor, damp stains running down from the dark, hairline cracks
export function makeDecals() {
  const moss = [], stain = [], crack = [];
  for (let v = 0; v < 4; v++) {
    // a soft dark-green bloom low on the stone, then a few sharper tufts in it
    const R = rng(100 + v), c = cv(192, 96), g = c.getContext("2d");
    const at = () => { const x = 8 + R() * 176, t = R(); return [x, 96 - Math.pow(t, 1.6) * 92 * (0.3 + 0.7 * Math.sin((x / 192) * Math.PI)), t]; };
    g.filter = "blur(3px)";
    for (let i = 0; i < 46; i++) { const [x, y, t] = at(), s = 6 + R() * 12 * (1 - t * 0.5); g.fillStyle = `rgba(${24 + R() * 10 | 0},${48 + R() * 16 | 0},${32 + R() * 8 | 0},${0.3 + R() * 0.3})`; g.beginPath(); g.ellipse(x, y, s * 1.4, s, 0, 0, Math.PI * 2); g.fill(); }
    g.filter = "blur(0.6px)";
    for (let i = 0; i < 160; i++) { const [x, y, t] = at(), s = 1 + R() * 2.4 * (1 - t * 0.5); g.fillStyle = `rgba(${34 + R() * 24 | 0},${66 + R() * 36 | 0},${40 + R() * 18 | 0},${0.4 + R() * 0.4})`; g.beginPath(); g.ellipse(x, y, s * 1.5, s, 0, 0, Math.PI * 2); g.fill(); }
    g.filter = "none";
    moss.push(c);
  }
  for (let v = 0; v < 3; v++) {
    const R = rng(200 + v), c = cv(80, 320), g = c.getContext("2d");
    for (let i = 0; i < 7; i++) {
      const x = 10 + R() * 60, w = 3 + R() * 12, len = 80 + R() * 230;
      const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, "rgba(8,6,14,.5)"); gr.addColorStop(0.7, "rgba(12,16,18,.22)"); gr.addColorStop(1, "rgba(12,16,18,0)");
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w / 2, 0); g.lineTo(x + w / 2, 0); g.quadraticCurveTo(x + w * 0.3 + (R() - 0.5) * 8, len * 0.6, x + (R() - 0.5) * 4, len); g.quadraticCurveTo(x - w * 0.3, len * 0.6, x - w / 2, 0); g.fill();
    }
    stain.push(c);
  }
  for (let v = 0; v < 4; v++) {
    const R = rng(300 + v), c = cv(120, 160), g = c.getContext("2d");
    const walk = (x, y, n, w) => { const pts = [[x, y]]; for (let i = 0; i < n; i++) { x += (R() - 0.5) * 16; y += 6 + R() * 10; pts.push([x, y]); } for (const [col, dx, dy, lw] of [["rgba(200,192,226,.13)", 1, 1.5, w], ["rgba(10,7,16,.6)", 0, 0, w]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a + dx, b + dy) : g.moveTo(a + dx, b + dy))); g.stroke(); } return pts; };
    const main = walk(40 + R() * 40, 4, 8 + ((R() * 6) | 0), 1.6);
    for (let b = 0; b < 2; b++) { const [x, y] = main[2 + ((R() * (main.length - 3)) | 0)]; walk(x, y, 3, 1); }
    crack.push(c);
  }
  return { moss, stain, crack };
}

// ---------- light and shadow sprites ----------
// a soft round shadow (drawn squashed under things on the floor)
export function softShadow() {
  const c = cv(128, 128), g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(5,3,10,.82)"); gr.addColorStop(0.35, "rgba(5,3,10,.6)"); gr.addColorStop(0.7, "rgba(5,3,10,.2)"); gr.addColorStop(1, "rgba(5,3,10,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
}
// a pool of light of one colour, falling off smoothly to nothing at its edge (drawn additively)
const lights = new Map();
export function lightSprite(rgb) {
  const key = rgb.join(","); if (lights.has(key)) return lights.get(key);
  const c = cv(128, 128), g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [[0, 1], [0.15, 0.86], [0.3, 0.62], [0.45, 0.4], [0.6, 0.22], [0.75, 0.1], [0.9, 0.03], [1, 0]]) gr.addColorStop(t, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); lights.set(key, c); return c;
}
// low fog: soft blobs on a strip that wraps left to right
export function makeFog() {
  const W = 1024, H = 160, c = cv(W, H), g = c.getContext("2d"), R = rng(9);
  // wisps: long flat blobs, thicker in some places than others
  for (let i = 0; i < 60; i++) {
    const x = R() * W, y = H * (0.42 + R() * 0.42), r = 50 + R() * 110, a = 0.04 + R() * 0.1, sy = 0.38 + R() * 0.2;
    for (const ox of [-W, 0, W]) {
      g.save(); g.translate(x + ox, y); g.scale(1, sy);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, `rgba(190,180,222,${a})`); gr.addColorStop(1, "rgba(190,180,222,0)"); g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
  }
  // fade it out at the top and bottom of the strip
  g.globalCompositeOperation = "destination-in";
  const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(0.4, "rgba(0,0,0,1)"); f.addColorStop(0.85, "rgba(0,0,0,1)"); f.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = f; g.fillRect(0, 0, W, H);
  return c;
}
// a shaft of light: soft across, strongest where it comes in (the top) and gone by the time it reaches the floor
export function makeBeam(rgb) {
  const W = 64, H = 256, c = cv(W, H), g = c.getContext("2d");
  const across = g.createLinearGradient(0, 0, W, 0);
  for (const [t, a] of [[0, 0], [0.2, 0.55], [0.5, 1], [0.8, 0.55], [1, 0]]) across.addColorStop(t, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`);
  g.fillStyle = across; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "destination-in";
  const down = g.createLinearGradient(0, 0, 0, H); down.addColorStop(0, "rgba(0,0,0,0)"); down.addColorStop(0.08, "rgba(0,0,0,1)"); down.addColorStop(0.55, "rgba(0,0,0,.45)"); down.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = down; g.fillRect(0, 0, W, H);
  return c;
}
// how many empty rows a sprite has under its feet (so it can stand on the floor, not hover over it)
const pads = new WeakMap();
export function footPad(c) {
  if (pads.has(c)) return pads.get(c);
  let n = 0;
  try { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; outer: for (let y = c.height - 1; y >= 0; y--) { for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 0) break outer; n++; } } catch { n = 0; }
  if (n >= c.height) n = 0;
  pads.set(c, n); return n;
}
export function makeVignette(W, H) {
  const c = cv(W, H), g = c.getContext("2d");
  const v = g.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.55, H * 1.02);
  v.addColorStop(0, "rgba(7,5,12,0)"); v.addColorStop(0.55, "rgba(7,5,12,.22)"); v.addColorStop(1, "rgba(7,5,12,.78)");
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  const t = g.createLinearGradient(0, 0, 0, H * 0.3); t.addColorStop(0, "rgba(7,5,12,.55)"); t.addColorStop(1, "rgba(7,5,12,0)"); g.fillStyle = t; g.fillRect(0, 0, W, H * 0.3);
  return c;
}
