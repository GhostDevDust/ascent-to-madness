// The painted floor: somewhere up the tower it turns on its side. A side-scrolling stage along a ruined battlement,
// drawn like an old ink print: a red-orange world (twin suns, cloud banks, a ruined castle far off, stone in reds) with
// heavy black linework, hatching and grain, and the dead in mint teal. You keep your colour, your hearts, mana, spells
// and perks. Walk east to the door in the far wall and the tower lets you go on up.
//
// createSide(canvas, s, hooks) -> { update(dt, input), draw(dt), respawn(), dispose() }
//   input: { mx, down, jump, jumpHeld, melee, slot (0-2 or -1), rite, drink }
//   hooks: { toast, hint, banner, narrate, onExit }
import { theme } from "./theme.js";
import { sfx } from "./art.js";
import { BUILDS, buildKey, SPELLS, perk, gainXp } from "./game.js";
import { loadDust, dustReady, drawDust, createTrail } from "./dust-sprite.js";
import { loadEnemyArt, enemyArt, drawEnemy, skeletonKey, wraithKey } from "./enemy-art.js";

export const VW = 960, VH = 540, T = 30, ROWS = 18;
const Q = 2; // drawing resolution (canvas pixels per stage pixel)
export const C = {
  ink: "#1b0609", deep: "#4a0b16", blood: "#7e1022", red: "#b5192b", red2: "#dc2b2c", orange: "#ef4f2a", org2: "#ff8433",
  yellow: "#ffc23c", pale: "#ffe7a0", mag: "#9b1747", mag2: "#c9285a",
  t0: "#0a3533", t1: "#137062", t2: "#27b897", t3: "#64eec4", t4: "#c9ffea", skin: "#ffd6a6", wood: "#5e1d12",
};
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const canvas2 = (w, h, q = Q) => { const c = document.createElement("canvas"); c.width = Math.ceil(w * q); c.height = Math.ceil(h * q); const g = c.getContext("2d"); g.scale(q, q); g.lineCap = g.lineJoin = "round"; return [c, g]; };

// ---------- the Stable Diffusion art (tools/sd_painted.py): a painted backdrop and a stone texture ----------
// Both optional: without them the floor uses the code-drawn layers.
let stoneImg = null, backImg = null, artLoading = null;
const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
export function loadPaintedArt(base = "art/painted/") {
  if (!artLoading) artLoading = Promise.all([loadImg(base + "stone.jpg"), loadImg(base + "backdrop.jpg")]).then(([s, b]) => { stoneImg = s; backImg = b; return { stone: !!s, backdrop: !!b }; });
  return artLoading;
}
function stoneFill(g, x, y, w, h, tint) { // the painted stone, scaled so its blocks are half a tile tall, then tinted by depth
  if (!stoneImg) return false;
  const pat = g.createPattern(stoneImg, "repeat"); pat.setTransform(new DOMMatrix().scale(30 / 64));
  g.fillStyle = pat; g.fillRect(x, y, w, h);
  if (tint) { g.fillStyle = tint; g.fillRect(x, y, w, h); }
  return true;
}

// ---------- ink helpers ----------
function inked(g, path, fill, lw = 2.5, ink = C.ink) { g.beginPath(); path(); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = ink; g.stroke(); } }
// parallel strokes inside the current path (call between save/clip/restore)
function hatch(g, x0, y0, x1, y1, gap, ang, color, lw = 1, r = Math.random) {
  g.strokeStyle = color; g.lineWidth = lw; g.beginPath();
  const dx = Math.cos(ang), dy = Math.sin(ang), L = Math.hypot(x1 - x0, y1 - y0) + 40;
  for (let k = -L; k < L; k += gap * (0.7 + r() * 0.6)) {
    const cx = (x0 + x1) / 2 - dy * k, cy = (y0 + y1) / 2 + dx * k, h = L * (0.4 + r() * 0.6);
    g.moveTo(cx - dx * h, cy - dy * h); g.lineTo(cx + dx * h, cy + dy * h);
  }
  g.stroke();
}
function clipHatch(g, path, ...args) { g.save(); g.beginPath(); path(); g.clip(); hatch(g, ...args); g.restore(); }
// a bone: an ink stroke with a teal one on top and a light edge
function bone(g, x1, y1, x2, y2, w = 4, col = C.t2) {
  g.lineCap = "round";
  g.strokeStyle = C.ink; g.lineWidth = w + 3.5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  g.strokeStyle = C.t4; g.lineWidth = 1; g.beginPath(); g.moveTo(x1 - 1, y1 - 1); g.lineTo(x2 - 1, y2 - 1); g.stroke();
}
// a ragged line (cracks, broken tops)
function jagPts(x0, y0, x1, y1, n, amp, r) { const pts = [[x0, y0]]; for (let i = 1; i < n; i++) { const k = i / n; pts.push([x0 + (x1 - x0) * k + (r() - 0.5) * amp, y0 + (y1 - y0) * k + (r() - 0.5) * amp]); } pts.push([x1, y1]); return pts; }
const poly = (g, pts) => { for (const [x, y] of pts) g.lineTo(x, y); };
function jag(g, x0, y0, x1, y1, n, amp, r) { poly(g, jagPts(x0, y0, x1, y1, n, amp, r)); }

// ---------- the stage ----------
// A strip of battlement, made in chunks that are always crossable (jump: ~3.7 tiles up, ~4 across).
//   "#" stone  "=" a ledge you can jump up through (↓ + jump drops through it)  "." air
export function genStage(seed, tier = 0) {
  const r = rng(seed);
  let W = 260;
  let g = Array.from({ length: ROWS }, () => Array(W).fill("."));
  const spawns = [], candles = [], braziers = [], deco = [];
  const fill = (x0, x1, top) => { for (let x = x0; x < Math.min(x1, W); x++) for (let y = top; y < ROWS; y++) g[y][x] = "#"; };
  const ledge = (x0, x1, y) => { for (let x = x0; x <= x1; x++) if (g[y][x] === ".") g[y][x] = "="; };
  const enemy = (type, tx, ty) => spawns.push({ type, x: tx * T + T / 2, y: ty * T });
  const candle = (tx, ty) => candles.push({ x: tx * T + T / 2, y: ty * T });
  let x = 0, gy = 14;
  fill(0, 14, gy); deco.push({ kind: "wall", x: 1, w: 9, gy }); x = 14;
  const END = 176, cps = [Math.floor(END * 0.36), Math.floor(END * 0.7)];
  while (x < END) {
    const k = r(); let w;
    if (cps.length && x >= cps[0]) { cps.shift(); w = 8; fill(x, x + w, gy); braziers.push({ x: (x + 4) * T, y: gy * T, lit: false }); deco.push({ kind: "wall", x, w, gy }); x += w; continue; }
    if (k < 0.2) { // a stretch of wall-walk and a skeleton on it
      w = 7 + (r() * 5 | 0); fill(x, x + w, gy); enemy("skel", x + (w >> 1) + 1, gy);
      if (r() < 0.6) candle(x + 2, gy); if (r() < 0.5) deco.push({ kind: "wall", x, w, gy });
      if (tier >= 2 && r() < 0.4) enemy("bat", x + w - 1, gy - 5);
    } else if (k < 0.36) { // steps up or down
      const d = (r() < 0.5 ? -1 : 1) * (1 + (r() * 2 | 0)); gy = clamp(gy + d, 10, 15);
      w = 5 + (r() * 4 | 0); fill(x, x + w, gy); if (r() < 0.45) enemy("skel", x + w - 2, gy); if (r() < 0.35) candle(x + 1, gy);
    } else if (k < 0.52) { // a gap in the wall-walk (falling costs a heart)
      x += 2 + (r() * 2 | 0); w = 5 + (r() * 3 | 0); fill(x, x + w, gy);
      if (r() < 0.6) enemy("bat", x - 1, gy - 4 - (r() * 2 | 0)); deco.push({ kind: "stub", x, w, gy });
    } else if (k < 0.66) { // a long drop with ledges across it
      const n = 2 + (r() * 2 | 0);
      for (let i = 0; i < n; i++) { x += 3; ledge(x, x + 2, gy - 1); if (r() < 0.45) candle(x + 1, gy - 1); x += 3; }
      x += 3; w = 6; fill(x, x + w, gy); enemy("bat", x - 5, gy - 5);
    } else if (k < 0.82) { // a climb: ledges up the inside of a broken wall, a candle (and a skeleton) at the top
      w = 11; fill(x, x + w, gy); deco.push({ kind: "tall", x, w, gy });
      ledge(x + 1, x + 3, gy - 3); ledge(x + 5, x + 9, gy - 6); candle(x + 8, gy - 6);
      if (r() < 0.5) enemy("skel", x + 6, gy - 6); else enemy("skel", x + w - 2, gy);
    } else { // a colonnade, where the hollows drift
      w = 12; fill(x, x + w, gy); deco.push({ kind: "colonnade", x, w, gy }); enemy("hollow", x + 9, gy - 3);
      if (r() < 0.5) candle(x + 5, gy);
    }
    x += w;
  }
  // the end: a great wall with a door in it, and the stair beyond
  const doorX = x + 10;
  W = doorX + 8; g = g.map((row) => row.slice(0, W));
  fill(x, W, gy); fill(doorX + 3, W, 0);
  for (let y = 0; y < gy - 5; y++) for (let xx = doorX - 1; xx < doorX + 3; xx++) g[y][xx] = "#";
  deco.push({ kind: "wall", x: x + 1, w: 6, gy });
  candle(doorX - 3, gy);
  return { W, g, gy0: 14, spawns, candles, braziers, deco, door: { x: doorX * T + T, y: gy * T, tx: doorX, gy } };
}

// ---------- painting the backdrop (once per stage) ----------
function paintSky() {
  const [c, g] = canvas2(VW, VH);
  const gr = g.createLinearGradient(0, 0, 0, VH);
  gr.addColorStop(0, C.blood); gr.addColorStop(0.28, C.red2); gr.addColorStop(0.52, C.orange); gr.addColorStop(0.7, C.org2); gr.addColorStop(1, C.mag2);
  g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
  // the horizontal streaks of an old print
  const r = rng(11);
  for (let y = 40; y < VH; y += 6 + r() * 10) { g.fillStyle = `rgba(255,200,90,${0.04 + r() * 0.06})`; g.fillRect(r() * VW * 0.6, y, 120 + r() * 400, 1.5 + r() * 2); }
  return c;
}
function cloudBank(g, x, y, w, r, light = C.yellow, shade = C.org2) {
  const puffs = []; let px = x;
  while (px < x + w) { const rad = 14 + r() * 26; puffs.push([px, y - r() * rad * 0.8, rad]); px += rad * (0.8 + r() * 0.5); }
  const path = () => { for (const [cx, cy, rr] of puffs) { g.moveTo(cx + rr, cy); g.arc(cx, cy, rr, 0, Math.PI * 2); } g.rect(x - 10, y - 4, w + 20, 18); };
  g.save(); g.beginPath(); path(); g.lineWidth = 4; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = light; g.fill();
  g.clip();
  g.fillStyle = shade; for (const [cx, cy, rr] of puffs) { g.beginPath(); g.arc(cx + rr * 0.15, cy + rr * 0.55, rr * 0.9, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = C.orange; g.fillRect(x - 10, y + 4, w + 20, 12);
  for (let yy = y - 40; yy < y + 16; yy += 5) { g.fillStyle = `rgba(27,6,9,${0.18 + r() * 0.2})`; g.fillRect(x + r() * w * 0.5, yy + r() * 3, 30 + r() * w * 0.5, 1.2); }
  g.fillStyle = C.pale; for (const [cx, cy, rr] of puffs) if (r() < 0.6) { g.beginPath(); g.arc(cx - rr * 0.35, cy - rr * 0.4, rr * 0.28, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
function paintClouds() {
  const w = VW * 2, [c, g] = canvas2(w, VH), r = rng(23);
  for (let i = 0; i < 9; i++) cloudBank(g, (i / 9) * w + r() * 80, 200 + r() * 70, 140 + r() * 220, r);
  for (let i = 0; i < 5; i++) cloudBank(g, r() * w, 290 + r() * 60, 200 + r() * 260, r, C.org2, C.orange);
  return c;
}
function ridge(g, w, base, amp, r, fill, shade) {
  const pts = []; let y = base - amp * 0.5;
  for (let x = -20; x <= w + 40; x += 18 + r() * 30) { y = clamp(y + (r() - 0.5) * amp * 0.7, base - amp, base - 10); pts.push([x, y]); }
  const path = () => { g.moveTo(-20, VH); for (const [x, yy] of pts) g.lineTo(x, yy); g.lineTo(w + 40, VH); g.closePath(); };
  inked(g, path, fill, 3);
  g.save(); g.beginPath(); path(); g.clip();
  // the shadow side of every peak, hatched down the slope
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[i + 1];
    if (ny > y) { g.fillStyle = shade; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.lineTo(nx - 4, ny + 26); g.lineTo(x + (nx - x) * 0.35, y + 60 + r() * 30); g.closePath(); g.fill();
      g.strokeStyle = "rgba(27,6,9,.45)"; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 6; k++) { const sx = x + (nx - x) * (k / 6), sy = y + (ny - y) * (k / 6); g.moveTo(sx, sy + 4); g.lineTo(sx + 6 + r() * 10, sy + 30 + r() * 50); } g.stroke(); }
  }
  g.restore();
}
function paintMountains(w) {
  const [c, g] = canvas2(w, VH), r = rng(31);
  ridge(g, w, 300, 120, r, C.mag2, C.mag);
  ridge(g, w, 360, 90, r, C.mag, C.blood);
  return c;
}
// the ruined castle far off: towers, arcades and broken walls in red, every stone lined and the shade hatched
function arch(g, x, y, w, h) { g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); }
function stones(g, x, y, w, h, r, a = 0.28) {
  g.strokeStyle = `rgba(27,6,9,${a})`; g.lineWidth = 1; g.beginPath();
  for (let yy = y + 9; yy < y + h; yy += 9) { g.moveTo(x, yy); g.lineTo(x + w, yy); for (let xx = x + ((yy / 9) % 2) * 8 + r() * 6; xx < x + w; xx += 14 + r() * 8) { g.moveTo(xx, yy); g.lineTo(xx, yy - 9); } }
  g.stroke();
}
function tower(g, x, base, tw, th, r) {
  const top = base - th, broken = r() < 0.4;
  const edge = broken ? jagPts(x + 3, top, x + tw - 3, top + 18, 7, 16, r) : [[x + 3, top], [x + tw - 3, top]];
  const body = () => { g.moveTo(x, base); poly(g, edge); g.lineTo(x + tw, base); g.closePath(); };
  inked(g, body, C.red, 0);
  g.save(); g.beginPath(); body(); g.clip();
  stones(g, x, top, tw, th, r);
  g.fillStyle = C.blood; g.fillRect(x + tw * 0.66, top - 20, tw, th + 20);
  hatch(g, x + tw * 0.66, top, x + tw, base, 4, 1.15, "rgba(27,6,9,.5)", 1, r);
  g.restore();
  g.beginPath(); body(); g.lineWidth = 2.5; g.strokeStyle = C.ink; g.stroke();
  // windows: narrow arches in rows
  for (let yy = top + 26; yy < base - 40; yy += 38 + r() * 20) {
    const n = tw > 60 ? 2 : 1;
    for (let i = 0; i < n; i++) { const wx = x + tw * (n === 1 ? 0.4 : 0.22 + i * 0.4); inked(g, () => arch(g, wx, yy, 9, 20), C.deep, 1.8); }
  }
  if (!broken) { // crenellations, and sometimes a pointed roof
    if (r() < 0.5) inked(g, () => { g.moveTo(x - 4, top); g.lineTo(x + tw / 2, top - tw * 1.1); g.lineTo(x + tw + 4, top); g.closePath(); }, C.blood, 2.5);
    else for (let cx = x - 2; cx < x + tw; cx += 12) inked(g, () => g.rect(cx, top - 9, 8, 9), C.red, 2);
  }
}
function hall(g, x, base, w, h, r) {
  const top = base - h;
  const edge = jagPts(x, top + 10, x + w, top + r() * 30, 9, 22, r);
  const body = () => { g.moveTo(x, base); poly(g, edge); g.lineTo(x + w, base); g.closePath(); };
  inked(g, body, C.red, 0);
  g.save(); g.beginPath(); body(); g.clip(); stones(g, x, top - 30, w, h + 30, r);
  g.fillStyle = "rgba(126,16,34,.55)"; g.fillRect(x, base - h * 0.35, w, h);
  g.restore();
  g.beginPath(); body(); g.lineWidth = 2.5; g.strokeStyle = C.ink; g.stroke();
  const aw = 22 + r() * 10, n = Math.max(2, Math.floor(w / (aw + 12)));
  for (let i = 0; i < n; i++) { const ax = x + 8 + i * (w - 16) / n; inked(g, () => arch(g, ax, base - 46, aw, 46), C.deep, 2); g.strokeStyle = "rgba(27,6,9,.6)"; g.lineWidth = 1; g.beginPath(); g.arc(ax + aw / 2, base - 46 + aw / 2, aw / 2 + 4, Math.PI, 0); g.stroke(); }
  for (let i = 0; i < n + 1; i++) { const ax = x + 12 + i * (w - 24) / (n + 1); if (top + 30 < base - 70) inked(g, () => arch(g, ax, top + 34 + r() * 10, 10, 18), C.deep, 1.6); }
}
function bushes(g, x, base, w, r, col = C.mag, shade = C.deep) {
  for (let i = 0; i < w / 12; i++) {
    const bx = x + r() * w, br = 6 + r() * 12;
    inked(g, () => { g.arc(bx, base - br * 0.5, br, 0, Math.PI * 2); }, col, 2);
    g.fillStyle = shade; g.beginPath(); g.arc(bx + br * 0.3, base - br * 0.2, br * 0.6, 0, Math.PI * 2); g.fill();
  }
}
function paintRuins(w) {
  const [c, g] = canvas2(w, VH), r = rng(47);
  let x = 30;
  while (x < w) {
    const k = r(), base = 392 + r() * 18;
    if (k < 0.4) { const tw = 40 + r() * 34; tower(g, x, base, tw, 150 + r() * 150, r); bushes(g, x - 10, base + 4, tw + 30, r); x += tw; }
    else if (k < 0.8) { const hw = 120 + r() * 140; hall(g, x, base, hw, 80 + r() * 80, r); bushes(g, x, base + 4, hw, r); x += hw; }
    else { bushes(g, x, base + 4, 80, r); x += 60; }
    x += 60 + r() * 220;
  }
  // the hillside under them
  inked(g, () => { g.moveTo(0, VH); g.lineTo(0, 402); for (let xx = 0; xx <= w; xx += 40) g.lineTo(xx, 398 + Math.sin(xx * 0.01) * 8 + r() * 6); g.lineTo(w, VH); g.closePath(); }, C.red, 2.5);
  return c;
}
// the battlement itself, and the broken walls behind it
function backWall(g, x0, w, gy, h, r, opts = {}) {
  const x = x0 * T, base = gy * T, top = base - h * T;
  const edge = jagPts(x, top + 12, x + w * T, top + r() * 40, Math.max(3, w), 26, r);
  const body = () => { g.moveTo(x, base); poly(g, edge); g.lineTo(x + w * T, base); g.closePath(); };
  g.save(); g.beginPath(); body(); g.fillStyle = C.blood; g.fill(); g.clip();
  if (!stoneFill(g, x, top - 60, w * T, h * T + 60, "rgba(74,11,22,.6)")) stones(g, x, top - 40, w * T, h * T + 40, r, 0.4);
  hatch(g, x, top, x + w * T, base, 7, 1.1, "rgba(27,6,9,.28)", 1, r);
  g.restore();
  g.beginPath(); body(); g.lineWidth = 3; g.strokeStyle = C.ink; g.stroke();
  // window holes show the sky through
  if (!opts.solid) for (let i = 0; i < Math.floor(w / 4); i++) {
    const ax = x + T + i * 4 * T + r() * T, ay = base - h * T * 0.62;
    if (ay < top + 30) continue;
    g.save(); g.globalCompositeOperation = "destination-out"; g.beginPath(); arch(g, ax, ay, 26, 52); g.fill(); g.restore();
    g.beginPath(); arch(g, ax, ay, 26, 52); g.lineWidth = 3; g.strokeStyle = C.ink; g.stroke();
    g.strokeStyle = C.deep; g.lineWidth = 2; g.beginPath(); g.arc(ax + 13, ay + 13, 19, Math.PI, 0); g.stroke();
  }
}
function column(g, x, base, h, r) {
  const top = base - h;
  inked(g, () => g.rect(x - 9, top, 18, h), C.red, 2.5);
  g.fillStyle = C.blood; g.fillRect(x + 2, top, 7, h);
  g.save(); g.beginPath(); g.rect(x - 9, top, 18, h); g.clip(); hatch(g, x, top, x + 9, base, 4, 1.3, "rgba(27,6,9,.5)", 1, r); g.restore();
  g.beginPath(); g.rect(x - 9, top, 18, h); g.lineWidth = 2.5; g.strokeStyle = C.ink; g.stroke();
  inked(g, () => g.rect(x - 14, top - 10, 28, 10), C.red2, 2.5);
  inked(g, () => g.rect(x - 13, base - 8, 26, 8), C.red2, 2.5);
}
function paintStage(st) {
  const { W, g: G } = st, [c, g] = canvas2(W * T, VH), r = rng(st.seed + 5);
  const at = (x, y) => (y < 0 ? "." : y >= ROWS ? "#" : x < 0 || x >= W ? "#" : G[y][x]);
  // behind: broken walls and colonnades
  for (const d of st.deco) {
    if (d.kind === "wall") backWall(g, d.x, d.w, d.gy, 3 + (r() * 4 | 0), r);
    if (d.kind === "tall") backWall(g, d.x, d.w, d.gy, 8, r, { solid: true });
    if (d.kind === "stub") backWall(g, d.x + 1, Math.max(2, d.w - 2), d.gy, 1 + r() * 2, r, { solid: true });
    if (d.kind === "colonnade") { for (let i = 0; i < 4; i++) column(g, (d.x + 1.5 + i * 3) * T, d.gy * T, 5.2 * T, r);
      inked(g, () => g.rect(d.x * T, (d.gy - 5.6) * T - 14, d.w * T, 18), C.red2, 2.5); }
  }
  // the door wall at the end: an arch with a stair going up into the dark
  const D = st.door, dx = D.tx * T - T, dw = 4 * T, dTop = (D.gy - 5) * T, base = D.gy * T;
  g.fillStyle = C.blood; g.fillRect(dx, dTop, dw, base - dTop); stones(g, dx, dTop, dw, base - dTop, r, 0.45);
  inked(g, () => arch(g, dx + 6, dTop + 4, dw - 12, base - dTop - 4), C.ink, 4);
  g.fillStyle = C.deep; for (let i = 0; i < 6; i++) g.fillRect(dx + 16 + i * 10, base - 10 - i * 18, dw - 32 - i * 20 + 40, 6);
  // the stone
  const depthOf = (x, y) => { let d = 0; while (d < 4 && at(x, y - d - 1) === "#") d++; return d; };
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < W; x++) {
    const ch = G[y][x], px = x * T, py = y * T;
    if (ch === "#") {
      const d = depthOf(x, y);
      if (stoneFill(g, px, py, T, T, ["rgba(220,40,44,.22)", "rgba(170,22,40,.32)", "rgba(74,11,22,.5)", "rgba(40,6,12,.7)", "rgba(40,6,12,.7)"][d])) {
        if (r() < 0.12) { g.strokeStyle = C.ink; g.lineWidth = 1.3; g.beginPath(); jag(g, px + r() * T, py + r() * 8, px + r() * T, py + T - r() * 8, 4, 10, r); g.stroke(); }
      } else {
      g.fillStyle = [C.red2, C.red, C.blood, C.deep, C.deep][d]; g.fillRect(px, py, T, T);
      // brick joints
      g.strokeStyle = "rgba(27,6,9,.75)"; g.lineWidth = 1.6; g.beginPath();
      if (at(x, y - 1) === "#") { g.moveTo(px, py); g.lineTo(px + T, py); }
      const jx = px + (y % 2 ? T / 2 : 0) + (r() - 0.5) * 4; g.moveTo(jx, py); g.lineTo(jx, py + T);
      g.stroke();
      // the shade under each brick, hatched, and a crack now and then
      g.save(); g.beginPath(); g.rect(px, py, T, T); g.clip();
      if (d < 3) hatch(g, px + T * 0.4, py + T * 0.55, px + T, py + T, 4, 2.2, "rgba(27,6,9,.35)", 0.9, r);
      if (r() < 0.16) { g.strokeStyle = C.ink; g.lineWidth = 1.3; g.beginPath(); jag(g, px + r() * T, py + r() * 8, px + r() * T, py + T - r() * 8, 4, 10, r); g.stroke(); }
      if (d === 0 && r() < 0.3) { g.fillStyle = "rgba(255,231,160,.35)"; g.fillRect(px + 3 + r() * 14, py + 6 + r() * 12, 4 + r() * 6, 2); }
      g.restore();
      }
      // ink where stone meets air
      g.strokeStyle = C.ink; g.lineWidth = 3.2; g.beginPath();
      if (at(x, y - 1) !== "#") { g.moveTo(px, py); g.lineTo(px + T, py); }
      if (at(x - 1, y) !== "#") { g.moveTo(px, py); g.lineTo(px, py + T); }
      if (at(x + 1, y) !== "#") { g.moveTo(px + T, py); g.lineTo(px + T, py + T); }
      g.stroke();
      if (at(x, y - 1) !== "#") { // a lit lip on top, chips, dead grass
        g.strokeStyle = C.org2; g.lineWidth = 2; g.beginPath(); g.moveTo(px + 2, py + 3); g.lineTo(px + T - 2, py + 3); g.stroke();
        if (r() < 0.35) { g.strokeStyle = C.ink; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 5; i++) { const gx = px + r() * T; g.moveTo(gx, py); g.lineTo(gx + (r() - 0.5) * 6, py - 4 - r() * 7); } g.stroke(); }
        if (r() < 0.2) { g.save(); g.globalCompositeOperation = "destination-out"; g.beginPath(); g.moveTo(px + T - 9, py); g.lineTo(px + T, py); g.lineTo(px + T, py + 7); g.fill(); g.restore();
          g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(px + T - 9, py); g.lineTo(px + T, py + 7); g.stroke(); }
      }
    } else if (ch === "=") { // a stone slab on corbels
      inked(g, () => g.rect(px - 1, py, T + 2, 10), C.red2, 2.5);
      g.strokeStyle = C.org2; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px + 1, py + 3); g.lineTo(px + T - 1, py + 3); g.stroke();
      if (x % 2 === 0) inked(g, () => { g.moveTo(px + 8, py + 10); g.lineTo(px + 22, py + 10); g.lineTo(px + 15, py + 24); g.closePath(); }, C.blood, 2);
    }
  }
  return c;
}
// near pillars that pass in front of you (parallax 1.35): dark, a red edge, a little hatching
function paintFore(w) {
  const [c, g] = canvas2(w, VH, 1), r = rng(61);
  for (let x = 900; x < w; x += 1100 + r() * 1300) {
    const pw = 46 + r() * 30, top = r() < 0.4 ? -40 : 90 + r() * 140;
    const edge = jagPts(x, top + 14, x + pw, top + r() * 20, 5, 12, r);
    inked(g, () => { g.moveTo(x, VH + 10); poly(g, edge); g.lineTo(x + pw, VH + 10); g.closePath(); }, C.ink, 0);
    g.strokeStyle = C.blood; g.lineWidth = 2; g.beginPath(); g.moveTo(x + pw - 3, top + 4); g.lineTo(x + pw - 3, VH); g.stroke();
    g.save(); g.beginPath(); g.rect(x, top, pw, VH); g.clip(); hatch(g, x + pw * 0.6, top, x + pw, VH, 5, 1.3, "rgba(181,25,43,.35)", 1, r); g.restore();
    // chains or vines hanging
    if (top < 0) { g.strokeStyle = C.ink; g.lineWidth = 2.5; const vx = x + pw + 14 + r() * 20, len = 60 + r() * 90; for (let y = -4; y < len; y += 11) { g.beginPath(); if ((y / 11 | 0) % 2) g.ellipse(vx, y, 2, 6, 0, 0, Math.PI * 2); else g.ellipse(vx, y, 4.5, 6, 0, 0, Math.PI * 2); g.stroke(); } }
  }
  return c;
}
function paintGrain() {
  const n = 256, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d"), im = g.createImageData(n, n), d = im.data;
  for (let i = 0; i < n * n; i++) {
    const v = Math.random();
    if (v < 0.14) { d[i * 4] = 27; d[i * 4 + 1] = 6; d[i * 4 + 2] = 9; d[i * 4 + 3] = 70 + Math.random() * 60; }
    else if (v > 0.93) { d[i * 4] = 255; d[i * 4 + 1] = 228; d[i * 4 + 2] = 170; d[i * 4 + 3] = 40 + Math.random() * 40; }
  }
  g.putImageData(im, 0, 0);
  return c;
}

// ---------- the figures (drawn live) ----------
function drawWizard(g, p, t) {
  const R = theme.robe, S = theme.spell;
  const walk = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.walk) : 0, air = !p.onGround;
  g.save(); g.translate(p.x, p.y); g.scale(p.face, 1);
  if (p.crouch) g.scale(1, 0.7);
  const sway = walk * 3 + (air ? -4 : 0);
  // feet
  for (const s of [-1, 1]) { const fx = 3 + s * 5 + (air ? s * 2 : walk * s * 6); inked(g, () => g.ellipse(fx, -2, 5, 3, 0, 0, Math.PI * 2), C.ink, 0); }
  // the staff (behind the body unless it's swinging)
  const swing = p.swing > 0 ? 1 - p.swing / 0.3 : -1;
  const staffA = swing >= 0 ? -2.2 + swing * 3.0 : p.cast > 0 ? 0.5 : 0.1 + walk * 0.06;
  const hx = 9, hy = -30;
  const drawStaff = () => {
    g.save(); g.translate(hx, hy); g.rotate(staffA);
    inked(g, () => { g.moveTo(-1.5, 26); g.lineTo(-2.5, -34); g.lineTo(2.5, -34); g.lineTo(1.5, 26); g.closePath(); }, C.wood, 2);
    // the root ball
    for (const [rx, ry, rr] of [[0, -40, 6], [-5, -37, 4], [5, -38, 4], [-2, -45, 3.5], [3, -44, 3]]) inked(g, () => g.arc(rx, ry, rr, 0, Math.PI * 2), C.wood, 1.8);
    if (p.cast > 0 || p.cloakT > 0 || swing >= 0) { g.fillStyle = S[6]; g.globalAlpha = 0.85; g.beginPath(); g.arc(0, -40, 4 + (p.cast > 0 ? 3 : 0), 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    g.restore();
  };
  // the robe: a bell with folds, shaded on the far side
  const robe = () => { g.moveTo(-8, -42); g.quadraticCurveTo(-11 - sway * 0.3, -20, -15 - sway, -3); g.lineTo(14 - sway * 0.6, -3); g.quadraticCurveTo(11, -22, 9, -42); g.closePath(); };
  inked(g, robe, R[4], 2.8);
  g.save(); g.beginPath(); robe(); g.clip();
  g.fillStyle = R[2]; g.beginPath(); g.moveTo(-20, -45); g.lineTo(-2, -45); g.lineTo(-6 - sway, 0); g.lineTo(-20, 0); g.fill();
  hatch(g, -18, -40, -4, 0, 3.5, 1.9, "rgba(27,6,9,.45)", 0.9);
  g.fillStyle = S[5]; g.fillRect(-20, -8, 40, 3); // a hem in your colour
  g.strokeStyle = C.ink; g.lineWidth = 1.3; g.beginPath(); g.moveTo(1, -36); g.quadraticCurveTo(0 - sway * 0.5, -18, -2 - sway, -4); g.moveTo(7, -30); g.quadraticCurveTo(7, -16, 8 - sway * 0.5, -4); g.stroke();
  g.restore();
  g.beginPath(); robe(); g.lineWidth = 2.8; g.strokeStyle = C.ink; g.stroke();
  if (swing < 0) drawStaff();
  // belt, arm and hand
  g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(-9, -27); g.lineTo(10, -27); g.stroke();
  inked(g, () => { g.moveTo(0, -40); g.quadraticCurveTo(hx - 2, -38, hx + 1, hy - 1); g.lineTo(hx - 3, hy + 3); g.quadraticCurveTo(-2, -32, -3, -38); g.closePath(); }, R[3], 2);
  inked(g, () => g.arc(hx, hy, 3.4, 0, Math.PI * 2), C.skin, 1.8);
  // head: black hair, a face in profile
  inked(g, () => g.arc(2, -48, 7.5, 0, Math.PI * 2), C.skin, 2.4);
  inked(g, () => { g.moveTo(-6, -52); g.quadraticCurveTo(-9, -44, -6, -40); g.lineTo(-1, -44); g.quadraticCurveTo(2, -50, 5, -52); g.closePath(); }, C.ink, 1);
  g.fillStyle = C.ink; g.fillRect(5, -49, 2, 2.4);
  g.strokeStyle = C.ink; g.lineWidth = 1.2; g.beginPath(); g.moveTo(9, -47); g.lineTo(10.5, -45); g.lineTo(8.5, -44.5); g.stroke();
  // the hat: a cone that leans back and flops, with a band in your colour
  const flop = air ? -5 : walk * 1.2;
  inked(g, () => g.ellipse(1, -54, 17, 4.2, -0.06, 0, Math.PI * 2), R[3], 2.4); // brim
  const hat = () => { g.moveTo(-9, -55); g.quadraticCurveTo(-6, -72, -9 + flop, -91); g.quadraticCurveTo(-11 + flop, -93, -16 + flop, -85); g.quadraticCurveTo(-6 + flop * 0.5, -84, -5 + flop * 0.3, -82); g.quadraticCurveTo(3, -70, 10, -55); g.closePath(); };
  inked(g, hat, R[4], 2.6);
  g.save(); g.beginPath(); hat(); g.clip(); g.fillStyle = R[2]; g.beginPath(); g.moveTo(-12, -54); g.lineTo(-3, -54); g.lineTo(-7 + flop, -95); g.lineTo(-20, -95); g.fill(); hatch(g, -16, -92, -4, -56, 3, 1.75, "rgba(27,6,9,.4)", 0.9);
  g.fillStyle = S[5]; g.fillRect(-14, -62, 28, 4); g.strokeStyle = C.ink; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-14, -62); g.lineTo(14, -62); g.moveTo(-14, -58); g.lineTo(14, -58); g.stroke(); g.restore();
  g.beginPath(); hat(); g.lineWidth = 2.6; g.strokeStyle = C.ink; g.stroke();
  if (swing >= 0) { // the strike: the staff sweeps over, trailing your colour
    g.save(); g.globalAlpha = 0.55 * (1 - swing * 0.5); g.strokeStyle = S[5]; g.lineWidth = 10; g.beginPath(); g.arc(hx, hy, 46 * p.reach, -2.2 + Math.PI / 2 * 0 - Math.PI / 2, -2.2 + swing * 3.0 - Math.PI / 2, false); g.stroke();
    g.strokeStyle = S[7]; g.lineWidth = 3; g.stroke(); g.restore();
    drawStaff();
  }
  g.restore();
}
export function drawSkeleton(g, e, t) {
  g.save(); g.translate(e.x, e.y); g.scale(e.face, 1);
  if (e.state === "bones") { // a heap that twitches before it gets up
    const tw = e.bonesT < 1.5 ? Math.sin(t * 40) * 1.5 : 0;
    bone(g, -16, -3, 6, -6 + tw, 4); bone(g, -4, -2, 16, -4, 4); bone(g, -10, -8, 4, -2, 3.5);
    inked(g, () => g.arc(10, -10 + tw, 8, 0, Math.PI * 2), C.t2, 2.2); g.fillStyle = C.ink; g.beginPath(); g.arc(12, -11 + tw, 2.6, 0, Math.PI * 2); g.fill();
    g.restore(); return;
  }
  const step = Math.sin(e.walk), lift = e.liftH || 0;
  g.translate(0, -lift);
  if (e.rise > 0) { const k = e.rise / 0.8; g.translate(0, 30 * k); g.scale(1, 1 - k * 0.6); }
  // legs
  bone(g, -2, -28, -6 + step * 7, -14, 4); bone(g, -6 + step * 7, -14, -4 + step * 9, -1, 3.5);
  bone(g, 3, -28, 6 - step * 7, -14, 4); bone(g, 6 - step * 7, -14, 7 - step * 9, -1, 3.5);
  // pelvis, spine and ribs
  inked(g, () => g.ellipse(1, -29, 8, 4, 0, 0, Math.PI * 2), C.t1, 2);
  bone(g, 0, -30, 2, -50, 3.5, C.t1);
  for (let i = 0; i < 4; i++) { const y = -48 + i * 4.5, w = 10 - i; g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.ellipse(3, y, w, 2.6, 0, 0, Math.PI); g.stroke(); g.strokeStyle = C.t2; g.lineWidth = 2; g.stroke(); }
  // arms: one back, one raised to throw
  const thr = e.throwAnim > 0 ? e.throwAnim / 0.35 : 0;
  bone(g, -3, -50, -8, -38, 3); bone(g, -8, -38, -5 + step * 2, -28, 3);
  bone(g, 6, -50, 12 - thr * 14, -41 - thr * 12, 3); bone(g, 12 - thr * 14, -41 - thr * 12, 18 - thr * 18, -34 - thr * 24, 3);
  // the skull: a light dome, dark sockets, the jaw hanging a little open
  // the skull: a long cranium, a deep socket, cheekbone, teeth and a loose jaw
  const open = e.throwAnim > 0 ? 3 : 1 + Math.sin(e.walk * 0.5) * 0.6;
  inked(g, () => { g.moveTo(3, -53 + open); g.lineTo(11, -52 + open); g.lineTo(10, -47 + open); g.quadraticCurveTo(6, -46 + open, 3, -48 + open); g.closePath(); }, C.t1, 2);
  const skull = () => { g.moveTo(-4, -60); g.bezierCurveTo(-6, -74, 13, -76, 14, -63); g.lineTo(13.5, -57); g.lineTo(11, -54); g.lineTo(3, -53.5); g.bezierCurveTo(-1, -54, -4, -56, -4, -60); g.closePath(); };
  inked(g, skull, C.t2, 2.4);
  g.save(); g.beginPath(); skull(); g.clip();
  g.fillStyle = C.t1; g.beginPath(); g.ellipse(-4, -60, 7, 10, 0, 0, Math.PI * 2); g.fill(); hatch(g, -6, -70, 1, -54, 2.6, 1.9, "rgba(10,53,51,.7)", 0.8);
  g.fillStyle = C.t4; g.beginPath(); g.ellipse(5, -68, 4, 2.2, -0.3, 0, Math.PI * 2); g.fill(); g.restore();
  g.fillStyle = C.ink; g.beginPath(); g.ellipse(7.5, -61, 3.3, 3.9, 0.15, 0, Math.PI * 2); g.fill();
  g.fillStyle = C.t3; g.beginPath(); g.arc(8.2, -61, 0.9, 0, Math.PI * 2); g.fill(); // a pinprick of light in the socket
  g.fillStyle = C.ink; g.beginPath(); g.moveTo(12, -58.5); g.lineTo(13.4, -56); g.lineTo(11.4, -56); g.fill();
  g.strokeStyle = C.ink; g.lineWidth = 1.1; g.beginPath(); g.moveTo(4, -56); g.quadraticCurveTo(7, -55, 9, -57.5); for (let i = 0; i < 4; i++) { g.moveTo(5 + i * 2, -53.8); g.lineTo(5 + i * 2, -51.8); } g.stroke();
  g.restore();
}
function drawBat(g, e, t) {
  g.save(); g.translate(e.x, e.y); g.scale(e.vx < 0 ? -1 : 1, 1);
  const f = e.state === "hang" ? -0.9 : Math.sin(t * 18 + e.seed);
  if (e.state === "hang") g.scale(1, -1);
  for (const s of [-1, 1]) inked(g, () => { g.moveTo(0, 0); g.lineTo(s * 8, -4 - f * 8); g.lineTo(s * 22, -10 - f * 16); g.lineTo(s * 18, 0 - f * 6); g.lineTo(s * 13, 4 - f * 3); g.lineTo(s * 7, 2); g.closePath(); }, s < 0 ? C.t1 : C.t2, 2);
  inked(g, () => g.ellipse(0, 0, 6, 8, 0, 0, Math.PI * 2), C.t2, 2.2);
  inked(g, () => { g.moveTo(-4, -6); g.lineTo(-3, -12); g.lineTo(-1, -7); g.moveTo(1, -7); g.lineTo(3, -12); g.lineTo(4, -6); }, null, 1.8);
  g.fillStyle = C.yellow; g.fillRect(1, -4, 2.2, 2.2);
  g.restore();
}
function drawHollow(g, e, t) {
  g.save(); g.translate(e.x, e.y + Math.sin(t * 2 + e.seed) * 5); g.scale(e.face, 1);
  g.globalAlpha = 0.72 + Math.sin(t * 7 + e.seed) * 0.15;
  const cloak = () => { g.moveTo(-6, -58); g.quadraticCurveTo(14, -62, 12, -40); g.quadraticCurveTo(14, -18, 18, 0); for (let i = 0; i < 4; i++) { const x = 18 - (i + 1) * 9; g.quadraticCurveTo(x + 6, -10 - Math.sin(t * 6 + i) * 5, x, -2 - ((i % 2) * 8)); } g.quadraticCurveTo(-14, -30, -6, -58); g.closePath(); };
  inked(g, cloak, C.t1, 2.4);
  g.save(); g.beginPath(); cloak(); g.clip(); hatch(g, -20, -60, 4, 0, 4, 1.4, "rgba(10,53,51,.7)", 1.2); g.restore();
  inked(g, () => g.ellipse(4, -46, 6, 8, 0, 0, Math.PI * 2), C.ink, 0);
  g.fillStyle = C.t4; g.fillRect(4, -48, 2.5, 2.5); g.fillRect(8, -48, 2.5, 2.5);
  g.restore();
}
function drawCandle(g, c, t) {
  if (c.broken) return;
  const x = c.x, y = c.y;
  inked(g, () => { g.moveTo(x - 7, y); g.lineTo(x, y - 6); g.lineTo(x + 7, y); }, null, 2.5);
  inked(g, () => g.rect(x - 1.5, y - 34, 3, 30), C.ink, 1);
  inked(g, () => { g.moveTo(x - 9, y - 34); g.quadraticCurveTo(x, y - 30, x + 9, y - 34); }, null, 2.5);
  inked(g, () => g.rect(x - 3.5, y - 46, 7, 12), C.pale, 2);
  const fl = Math.sin(t * 13 + x) * 1.5;
  inked(g, () => { g.moveTo(x, y - 60 + fl); g.quadraticCurveTo(x + 5, y - 50, x, y - 47); g.quadraticCurveTo(x - 5, y - 50, x, y - 60 + fl); }, C.yellow, 1.8);
}
function drawBrazier(g, b, t, S) {
  const x = b.x, y = b.y;
  inked(g, () => { g.moveTo(x - 6, y); g.lineTo(x - 3, y - 24); g.lineTo(x + 3, y - 24); g.lineTo(x + 6, y); }, C.ink, 2);
  inked(g, () => { g.moveTo(x - 16, y - 34); g.lineTo(x + 16, y - 34); g.lineTo(x + 9, y - 22); g.lineTo(x - 9, y - 22); g.closePath(); }, C.blood, 2.5);
  if (b.lit) for (let i = 0; i < 5; i++) { const fx = x - 10 + i * 5, h = 16 + Math.sin(t * 9 + i * 2) * 6 + (i % 2) * 6; inked(g, () => { g.moveTo(fx - 4, y - 34); g.quadraticCurveTo(fx, y - 34 - h, fx + 4, y - 34); }, i % 2 ? S[5] : S[6], 1.5); }
}

// ---------- the floor ----------
export function createSide(canvas, s, hooks = {}) {
  const tier = s.tier || 0, seed = ((s.mad?.seed ?? 1) + s.floor * 7919) >>> 0;
  const st = genStage(seed, tier); st.seed = seed;
  const g = canvas.getContext("2d");
  canvas.width = VW * Q; canvas.height = VH * Q;
  const L = { sky: paintSky(), clouds: paintClouds(), mtn: paintMountains(VW + st.W * T * 0.15), ruins: paintRuins(VW + st.W * T * 0.35), stage: paintStage(st), fore: paintFore(VW + st.W * T * 1.35), grain: paintGrain() };
  const grainPat = g.createPattern(L.grain, "repeat");
  const p = s.p;
  loadPaintedArt().then((a) => { if (a.stone && !disposed) { L.stage.width = 0; L.stage = paintStage(st); } });
  let disposed = false;
  const trail = createTrail();
  loadEnemyArt();
  loadDust(); // Dust from Kritikal Hit plays the hero here (the wizard until his sheet has loaded)
  const P = { x: 4 * T, y: st.gy0 * T, vx: 0, vy: 0, face: 1, onGround: true, coyote: 0, buf: 0, walk: 0, swing: 0, swingId: 0, cast: 0, inv: 0, stun: 0, crouch: false, drop: 0, hoverT: 0, reach: 1, safe: [4 * T, st.gy0 * T] };
  let checkpoint = [4 * T, st.gy0 * T];
  const enemies = st.spawns.map((sp, i) => mkEnemy(sp, i));
  function mkEnemy(sp, i) {
    const hp = { skel: 2, bat: 1, hollow: 3 }[sp.type] + Math.floor(tier * (sp.type === "bat" ? 0.5 : 1));
    return { ...sp, hx: sp.x, hy: sp.y, hp, maxHp: hp, vx: 0, vy: 0, face: -1, walk: 0, state: sp.type === "bat" ? "hang" : "walk", alive: true, seed: i * 1.7, throwT: 1.5 + i % 3, throwAnim: 0, frozen: 0, stun: 0, lift: 0, liftH: 0, hurt: 0, hitBy: -1, rise: 0, bonesT: 0 };
  }
  const shots = [], bones = [], drops = [], fx = [], bolts = [];
  let camX = 0, exitT = -1, time = 0, shake = 0, flash = 0;
  hooks.banner?.("The Painted Floor", "The tower turns on its side");
  setTimeout(() => hooks.toast?.("← → walk · Space / ↑ jump · J staff · K L ; spells · ↓ + jump drops through a ledge", 6), 2600);

  // tile tests
  const cell = (x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (ty < 0) return "."; if (tx < 0 || tx >= st.W) return "#"; if (ty >= ROWS) return "."; return st.g[ty][tx]; };
  const solid = (x, y) => cell(x, y) === "#";
  // move a box (x centre, y feet, w, h) with gravity and the stone; ledges hold you from above unless you're dropping
  function move(b, w, h, dt, dropping = false) {
    b.x += b.vx * dt;
    const top = b.y - h + 2, bot = b.y - 2;
    for (const side of [-1, 1]) {
      const ex = b.x + side * w / 2;
      if (Math.sign(b.vx) === side || b.vx === 0) for (let yy = top; yy <= bot; yy += T / 2) if (solid(ex, yy) || solid(ex, bot)) {
        const tx = Math.floor(ex / T); b.x = side > 0 ? tx * T - w / 2 - 0.01 : (tx + 1) * T + w / 2 + 0.01; if (b.vx * side > 0) b.vx = 0; break;
      }
    }
    const prevY = b.y; b.y += b.vy * dt; b.onGround = false;
    if (b.vy >= 0) {
      for (const xx of [b.x - w / 2 + 2, b.x + w / 2 - 2]) {
        const c = cell(xx, b.y), rowTop = Math.floor(b.y / T) * T;
        if (c === "#" || (c === "=" && !dropping && prevY <= rowTop + 1)) { b.y = rowTop; b.vy = 0; b.onGround = true; break; }
      }
    } else for (const xx of [b.x - w / 2 + 2, b.x + w / 2 - 2]) if (solid(xx, b.y - h)) { b.y = (Math.floor((b.y - h) / T) + 1) * T + h; b.vy = 0; break; }
  }
  const groundAhead = (e, dir) => { const c = cell(e.x + dir * 14, e.y + 4); return c === "#" || c === "=" ; };
  const wallAhead = (e, dir) => solid(e.x + dir * 14, e.y - 20);

  // ---------- damage ----------
  const mightK = () => 1 + 0.2 * perk(p, "might");
  function hurtEnemy(e, dmg, el = null, fromX = P.x) {
    if (!e.alive || e.state === "bones") {
      if (e.state === "bones" && (el === "fire" || el === "lightning")) { e.alive = false; e.state = "dead"; burst(e.x, e.y - 6, 20, [C.yellow, C.org2, C.t2, C.ink], 220); sfx("kill"); xp(e); hooks.hint?.("burned", "Burned. That one stays down."); }
      return;
    }
    if (e.frozen > 0 && !el) { dmg *= 2; e.frozen = 0; burst(e.x, e.y - 30, 14, [C.t4, C.pale, C.ink], 260); } // a frozen thing shatters
    if (el === "fire" && e.frozen > 0) e.frozen = 0;
    e.hp -= dmg * mightK(); e.hurt = 0.18; sfx("hit");
    if (e.type === "skel") { e.vx = Math.sign(e.x - fromX || 1) * 140; e.kbT = 0.2; }
    burst(e.x, e.y - 30, 6, [C.t3, C.ink], 160);
    if (e.hp <= 0) kill(e, el);
  }
  function kill(e, el) {
    if (e.type === "skel" && el !== "fire" && el !== "lightning") { // the bones lie twitching
      e.state = "bones"; e.bonesT = 5; e.hp = e.maxHp; sfx("bones");
      hooks.hint?.("bones", "It fell apart… the bones are twitching. Burn them (fire or lightning) before it gets up!", 4.5);
      return;
    }
    e.alive = false; e.state = "dead"; sfx("kill");
    burst(e.x, e.y - 24, 18, [C.t2, C.t4, C.ink, C.t1], 240);
    xp(e);
  }
  function xp(e) {
    s.stats.kills++;
    gainXp(s, ({ skel: 3, bat: 2, hollow: 4 }[e.type] || 2) * (1 + 0.25 * tier));
    if (perk(p, "leech") && Math.random() < 0.2 * perk(p, "leech") && p.hp < p.maxHp) { p.hp++; hooks.toast?.("Leech: +1 heart", 1.4); }
    if (Math.random() < 0.18 + 0.06 * perk(p, "fortune")) drops.push({ kind: Math.random() < 0.6 ? "heart" : "mana", x: e.x, y: e.y - 20, vy: -200, t: 0 });
  }
  function hurtPlayer(fromX, dmg = 1, attacker = null) {
    if (P.inv > 0 || s.dead || exitT >= 0 || globalThis.__dcStill) return; // __dcStill: screenshot tool, nothing hurts
    if (perk(p, "thorns") && attacker && attacker.alive) hurtEnemy(attacker, perk(p, "thorns"), null, P.x);
    if (p.ward > 0) { p.ward--; P.inv = 0.6; sfx("hit"); if (attacker) attacker.frozen = 1.5; hooks.toast?.(`Ice armor holds (${p.ward} left)`, 1.4); return; }
    if (p.hp - dmg <= 0) {
      if (perk(p, "secondwind") && !p.windUsed) { p.windUsed = true; p.hp = 1; P.inv = 2; sfx("power"); hooks.toast?.("Second wind!", 1.6); return; }
      const fi = p.bag.indexOf("feather");
      if (fi >= 0) { p.bag.splice(fi, 1); p.hp = p.maxHp; P.inv = 2.5; sfx("win"); hooks.toast?.("The phoenix feather burns, and you rise.", 2.2); return; }
    }
    p.hp -= dmg; P.inv = 1.2; P.stun = 0.3; flash = 1; shake = 0.4;
    P.vx = Math.sign(P.x - fromX || -P.face) * 230; P.vy = -360;
    s.events.push({ type: "hurt" }); sfx("hurt");
    if (p.hp <= 0) { s.dead = true; s.stats.deaths++; s.events.push({ type: "dead" }); }
  }
  function burst(x, y, n, cols, spd = 180) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = spd * (0.3 + Math.random()); fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, t: 0.4 + Math.random() * 0.5, c: cols[i % cols.length], sz: 2 + Math.random() * 3 }); } }
  const box = (e) => e.type === "bat" ? [e.x - 12, e.y - 10, e.x + 12, e.y + 8] : e.type === "hollow" ? [e.x - 12, e.y - 58, e.x + 12, e.y] : [e.x - 11, e.y - 66 - (e.liftH || 0), e.x + 11, e.y - (e.liftH || 0)];
  const pbox = () => [P.x - 10, P.y - (P.crouch ? 42 : dustReady() ? 66 : 58), P.x + 10, P.y];
  const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

  // ---------- spells ----------
  function cast(slot) {
    const b = p.loadout[slot]; if (!b) return;
    if (!p.elements.includes(b.el)) { hooks.toast?.("You haven't learned that element yet.", 1.6); return; }
    const B = BUILDS[buildKey(b)], free = perk(p, "echo") && Math.random() < 0.2;
    if (p.mana < B.cost && !free) { sfx("empty"); hooks.toast?.("Not enough mana", 1); return; }
    if (!free) { p.mana -= B.cost; p.manaT = 0; }
    P.cast = 0.25; sfx("cast");
    const fxX = P.x + P.face * 26, fxY = P.y - 40;
    if (b.shape === "projectile") {
      if (b.el === "lightning") { // instant: the first thing ahead, then one more nearby
        const ahead = enemies.filter((e) => e.alive && e.state !== "bones" && (e.x - P.x) * P.face > 0 && Math.abs(e.x - P.x) < 440 && Math.abs((box(e)[1] + box(e)[3]) / 2 - fxY) < 90).sort((a, c) => Math.abs(a.x - P.x) - Math.abs(c.x - P.x));
        const pts = [[fxX, fxY]];
        const first = ahead[0];
        if (first) { pts.push([first.x, (box(first)[1] + box(first)[3]) / 2]); hurtEnemy(first, 2, "lightning"); first.stun = 1;
          const next = enemies.find((e) => e !== first && e.alive && e.state !== "bones" && Math.hypot(e.x - first.x, e.y - first.y) < 180); if (next) { pts.push([next.x, (box(next)[1] + box(next)[3]) / 2]); hurtEnemy(next, 2, "lightning"); next.stun = 1; } }
        else pts.push([fxX + P.face * 420, fxY + (Math.random() - 0.5) * 40]);
        for (const bn of enemies) if (bn.state === "bones" && Math.abs(bn.x - P.x) < 440 && (bn.x - P.x) * P.face > 0 && Math.abs(bn.y - P.y) < 60) hurtEnemy(bn, 1, "lightning");
        bolts.push({ pts, t: 0.18 }); shake = Math.max(shake, 0.2);
      } else shots.push({ el: b.el, x: fxX, y: fxY, vx: P.face * (b.el === "levitate" ? 360 : 520), vy: 0, t: 1.6, big: b.el === "fire" && p.fireLv > 1 });
    } else if (b.shape === "aoe") {
      fx.push({ ring: true, x: P.x, y: P.y - 30, t: 0.45, max: 0.45, el: b.el });
      for (const e of enemies) if (e.alive && Math.hypot(e.x - P.x, (box(e)[1] + box(e)[3]) / 2 - (P.y - 30)) < 120) {
        if (b.el === "fire") hurtEnemy(e, 2, "fire"); else if (b.el === "ice") { e.frozen = 3; e.vx = 0; } else if (b.el === "lightning") { hurtEnemy(e, 3, "lightning"); e.stun = 1; } else { e.lift = 2.5; e.stun = 2.5; }
      }
      shake = Math.max(shake, 0.25);
    } else { // self
      if (b.el === "fire") { p.cloakT = 8; hooks.toast?.("Ember Cloak: whatever touches you burns", 1.6); }
      else if (b.el === "ice") { p.ward = 2; hooks.toast?.("Ice Armor: two hits blocked", 1.6); }
      else if (b.el === "lightning") { p.quickT = 6; hooks.toast?.("Quickening", 1.2); }
      else { P.hoverT = 4; hooks.toast?.("Levitate: hold jump to rise, and you fall like a leaf", 2); }
      burst(P.x, P.y - 30, 16, [theme.spell[5], theme.spell[6], C.ink], 160);
    }
  }

  // ---------- the step ----------
  function update(dt, inp) {
    time += dt; shake = Math.max(0, shake - dt * 1.5); flash = Math.max(0, flash - dt * 2);
    s.time = (s.time || 0) + dt;
    if (exitT >= 0) { exitT += dt; P.vx = 60; P.x += P.vx * dt; P.walk += dt * 10; if (exitT > 1.6 && !st.left) { st.left = true; hooks.onExit?.(); } return; }
    if (s.dead) return;
    P.inv = Math.max(0, P.inv - dt); P.stun = Math.max(0, P.stun - dt); P.swing = Math.max(0, P.swing - dt); P.cast = Math.max(0, P.cast - dt);
    p.cloakT = Math.max(0, (p.cloakT || 0) - dt); p.quickT = Math.max(0, (p.quickT || 0) - dt); P.hoverT = Math.max(0, P.hoverT - dt);
    if (p.mana < p.maxMana && (p.manaT = (p.manaT || 0) + dt) >= 1.1 * 1.6 / (1 + 0.25 * perk(p, "mind"))) { p.mana++; p.manaT = 0; }
    P.reach = 1 + 0.2 * perk(p, "reach");
    // walking and jumping (a little air control, coyote time, a buffered jump, a shorter hop if you let go)
    const speed = 205 * (1 + 0.08 * perk(p, "swift")) * (p.quickT > 0 ? 1.4 : 1);
    P.crouch = inp.down && P.onGround && !inp.jump;
    const want = P.stun > 0 ? P.vx : P.crouch ? 0 : clamp(inp.mx, -1, 1) * speed;
    const acc = P.onGround ? 2200 : 1300;
    P.vx += clamp(want - P.vx, -acc * dt, acc * dt);
    if (Math.abs(inp.mx) > 0.2 && P.stun <= 0 && P.swing <= 0) P.face = Math.sign(inp.mx);
    if (P.onGround) P.coyote = 0.09; else P.coyote -= dt;
    if (inp.jump) P.buf = 0.12; else P.buf -= dt;
    P.drop = Math.max(0, P.drop - dt);
    if (P.buf > 0 && P.coyote > 0 && P.stun <= 0) {
      if (inp.down && cell(P.x, P.y + 2) === "=") { P.drop = 0.25; P.y += 2; }
      else { P.vy = -655; sfx("swing"); }
      P.buf = 0; P.coyote = 0;
    }
    if (!inp.jumpHeld && P.vy < -260 && P.hoverT <= 0) P.vy = -260;
    const grav = P.hoverT > 0 ? (inp.jumpHeld ? -700 : 240) : 1900;
    P.vy = Math.min(P.hoverT > 0 ? 90 : 900, P.vy + grav * dt);
    if (P.hoverT > 0) P.vy = Math.max(P.vy, -220);
    const n = Math.ceil(dt / 0.012); for (let i = 0; i < n; i++) move(P, 20, P.crouch ? 40 : 58, dt / n, P.drop > 0);
    if (P.onGround && Math.abs(P.vx) > 20) P.walk += dt * 11;
    if (P.onGround && solid(P.x - 9, P.y + 4) && solid(P.x + 9, P.y + 4)) P.safe = [P.x, P.y];
    // off the edge of the tower: you're dragged back up, a heart lighter
    if (P.y > ROWS * T + 120) { const [sx, sy] = P.safe; P.x = sx - P.face * 20; P.y = sy; P.vx = P.vy = 0; hurtPlayer(P.x, 1); P.inv = Math.max(P.inv, 1.2); hooks.hint?.("fall", "The tower catches you by the collar and puts you back. It costs a heart."); }
    // the staff (it reaches like a whip, and knocks thrown bones away)
    if (inp.melee && P.swing <= 0 && P.stun <= 0) { P.swing = 0.3; P.swingId++; sfx("swing"); }
    if (P.swing > 0.06 && P.swing < 0.22) {
      const reach = 64 * P.reach, hb = P.face > 0 ? [P.x, P.y - 66, P.x + reach, P.y - (P.crouch ? 4 : 18)] : [P.x - reach, P.y - 66, P.x, P.y - (P.crouch ? 4 : 18)];
      const dmg = p.staffLv + perk(p, "heavy") + (p.quickT > 0 ? 1 : 0);
      for (const e of enemies) if (e.alive && e.state !== "bones" && e.hitBy !== P.swingId && overlap(hb, box(e))) {
        e.hitBy = P.swingId; hurtEnemy(e, dmg, p.cloakT > 0 ? "fire" : null);
        if (p.quickT > 0) e.stun = 0.8;
        if (perk(p, "spellblade") && Math.random() < 0.5 && p.mana < p.maxMana) p.mana++;
      }
      for (const e of enemies) if (e.state === "bones" && e.hitBy !== P.swingId && p.cloakT > 0 && overlap(hb, box(e))) { e.hitBy = P.swingId; hurtEnemy(e, 1, "fire"); }
      for (const c of st.candles) if (!c.broken && overlap(hb, [c.x - 8, c.y - 60, c.x + 8, c.y])) breakCandle(c);
      for (const bn of bones) if (!bn.dead && overlap(hb, [bn.x - 8, bn.y - 8, bn.x + 8, bn.y + 8])) { bn.dead = true; burst(bn.x, bn.y, 6, [C.t3, C.ink]); sfx("bones"); }
    }
    if (inp.slot >= 0 && P.stun <= 0) cast(inp.slot);
    if (inp.rite) {
      if (!p.spells.includes("heal")) hooks.toast?.("You don't know a rite to cast here.", 1.4);
      else { const c = SPELLS.heal.cost; if (p.hp >= p.maxHp) hooks.toast?.("Already whole", 1); else if (p.mana < c) sfx("empty"); else { p.mana -= c; p.hp++; sfx("potion"); burst(P.x, P.y - 30, 14, [theme.spell[5], C.pale]); hooks.toast?.("Heal: +1 heart", 1.4); } }
    }
    if (inp.drink) { if (p.potions > 0 && p.hp < p.maxHp) { p.potions--; p.hp = Math.min(p.maxHp, p.hp + 2 + perk(p, "herbalist")); s.stats.potions++; sfx("potion"); } else hooks.toast?.(p.potions > 0 ? "Already whole" : "No potions", 1); }
    // the braziers: light one and the tower starts you there after a fall
    for (const b of st.braziers) if (!b.lit && Math.abs(P.x - b.x) < 30 && Math.abs(P.y - b.y) < 40) { b.lit = true; checkpoint = [b.x, b.y]; sfx("power"); hooks.toast?.("The brazier takes your flame. You'll wake here if you fall.", 2.6); }
    // the door
    if (P.x > st.door.x - 10 && exitT < 0) { exitT = 0; sfx("door"); hooks.narrate?.("The stair beyond the door went up, and up, and I climbed it the right way round."); }
    // enemies
    for (const e of enemies) stepEnemy(e, dt);
    // spells in flight
    for (const sh of shots) {
      sh.t -= dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      if (solid(sh.x, sh.y)) sh.t = 0;
      for (const c of st.candles) if (!c.broken && sh.el === "fire" && Math.abs(sh.x - c.x) < 10 && sh.y > c.y - 60 && sh.y < c.y) breakCandle(c);
      for (const e of enemies) if (sh.t > 0 && e.alive && overlap([sh.x - 8, sh.y - 8, sh.x + 8, sh.y + 8], box(e))) {
        if (e.state === "bones") { if (sh.el === "fire") { hurtEnemy(e, 1, "fire"); sh.t = 0; } continue; }
        if (sh.el === "fire") hurtEnemy(e, sh.big ? 2 : 1, "fire");
        else if (sh.el === "ice") { hurtEnemy(e, 1, "ice"); if (e.alive) { e.frozen = 3; e.vx = 0; } }
        else if (sh.el === "levitate") { e.lift = 3; e.stun = 3; }
        sh.t = 0;
        if (sh.big) { fx.push({ ring: true, x: sh.x, y: sh.y, t: 0.3, max: 0.3, el: "fire" }); for (const o of enemies) if (o !== e && o.alive && Math.hypot(o.x - sh.x, o.y - 30 - sh.y) < 70) hurtEnemy(o, 1, "fire"); }
      }
      if (sh.t <= 0) burst(sh.x, sh.y, 8, [theme.spell[5], theme.spell[6], C.ink], 140);
      if (Math.random() < 0.6) fx.push({ x: sh.x, y: sh.y + (Math.random() - 0.5) * 6, vx: -sh.vx * 0.1, vy: (Math.random() - 0.5) * 30, t: 0.25, c: Math.random() < 0.5 ? theme.spell[5] : theme.spell[7], sz: 3 });
    }
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].t <= 0) shots.splice(i, 1);
    // thrown bones
    for (const bn of bones) {
      bn.vy += 1100 * dt; bn.x += bn.vx * dt; bn.y += bn.vy * dt; bn.rot += dt * 14 * Math.sign(bn.vx);
      if (solid(bn.x, bn.y) || bn.y > ROWS * T + 40) { bn.dead = true; burst(bn.x, bn.y, 4, [C.t2, C.ink], 90); }
      if (!bn.dead && overlap([bn.x - 7, bn.y - 7, bn.x + 7, bn.y + 7], pbox())) { bn.dead = true; hurtPlayer(bn.x, 1); }
    }
    for (let i = bones.length - 1; i >= 0; i--) if (bones[i].dead) bones.splice(i, 1);
    // drops fall to the stone, and you pick them up
    for (const d of drops) {
      d.t += dt; d.vy = Math.min(500, d.vy + 1300 * dt); d.y += d.vy * dt;
      if (solid(d.x, d.y) || cell(d.x, d.y) === "=") { d.y = Math.floor(d.y / T) * T; d.vy = 0; }
      if (Math.abs(d.x - P.x) < 20 && d.y > P.y - 62 && d.y < P.y + 10) {
        d.gone = true; sfx("pickup");
        if (d.kind === "heart") { if (p.hp < p.maxHp) p.hp++; else p.mana = Math.min(p.maxMana, p.mana + 1); }
        else if (d.kind === "mana") p.mana = Math.min(p.maxMana, p.mana + 2);
        else if (d.kind === "potion") { if (p.potions < 3) p.potions++; else p.hp = Math.min(p.maxHp, p.hp + 1); }
      }
      if (d.t > 12 || d.y > ROWS * T + 60) d.gone = true;
    }
    for (let i = drops.length - 1; i >= 0; i--) if (drops[i].gone) drops.splice(i, 1);
    for (const f of fx) { f.t -= dt; if (!f.ring) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 500 * dt; } }
    for (let i = fx.length - 1; i >= 0; i--) if (fx[i].t <= 0) fx.splice(i, 1);
    for (const b of bolts) b.t -= dt;
    for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].t <= 0) bolts.splice(i, 1);
    // the camera leads you a little
    const target = clamp(P.x - VW * 0.42 + P.face * 70, 0, st.W * T - VW);
    camX += (target - camX) * Math.min(1, dt * 4);
  }
  function breakCandle(c) {
    c.broken = true; sfx("urn"); burst(c.x, c.y - 50, 10, [C.yellow, C.pale, C.ink], 150);
    const k = Math.random(), f = 0.06 * perk(p, "fortune");
    const kind = k < 0.4 + f ? "heart" : k < 0.72 + f ? "mana" : k < 0.8 + f ? "potion" : null;
    if (kind) drops.push({ kind, x: c.x, y: c.y - 50, vy: -220, t: 0 });
  }
  function stepEnemy(e, dt) {
    if (!e.alive) return;
    e.hurt = Math.max(0, e.hurt - dt); e.throwAnim = Math.max(0, e.throwAnim - dt);
    if (e.state === "bones") { if ((e.bonesT -= dt) <= 0) { e.state = "walk"; e.rise = 0.8; e.hp = e.maxHp; sfx("rise"); hooks.hint?.("rose", "Skeletons get back up unless their bones are burned."); } return; }
    e.rise = Math.max(0, e.rise - dt);
    if (e.frozen > 0) { e.frozen -= dt; return; }
    if (e.lift > 0) { e.lift -= dt; e.liftH = Math.min(70, e.liftH + dt * 160); if (e.lift <= 0) { e.liftH = 0; if (e.type !== "bat") hurtEnemy(e, 1, null, e.x); } return; }
    if (e.stun > 0) { e.stun -= dt; e.vx *= 0.9; if (e.type === "skel") { e.vy += 1900 * dt; move(e, 20, 60, dt); } return; }
    const dx = P.x - e.x, dy = P.y - e.y, near = Math.abs(dx) < 400 && Math.abs(dy) < 200;
    if (e.type === "skel") {
      if (e.kbT > 0) { e.kbT -= dt; e.vx *= 0.9; } else {
        const spd = 55 + tier * 8;
        let dir = near ? Math.sign(dx) : e.face;
        if (near && Math.abs(dx) < 120) dir = 0; // close enough to throw
        if (!near && (Math.random() < dt * 0.3 || !groundAhead(e, e.face) || wallAhead(e, e.face))) e.face = -e.face, dir = e.face;
        if (dir && (!groundAhead(e, dir) || wallAhead(e, dir))) dir = 0;
        if (near) e.face = Math.sign(dx) || e.face;
        e.vx = dir * spd; if (dir) e.walk += dt * 7;
      }
      e.vy += 1900 * dt; move(e, 20, 60, dt);
      if (near && Math.abs(dx) < 440 && (e.throwT -= dt) <= 0) {
        e.throwT = Math.max(1.4, 3.2 - tier * 0.25) + Math.random() * 1.4; e.throwAnim = 0.35;
        bones.push({ x: e.x + e.face * 8, y: e.y - 62, vx: e.face * clamp(Math.abs(dx) * 0.9, 120, 300), vy: -480, rot: 0 });
      }
    } else if (e.type === "bat") {
      if (e.state === "hang") { if (Math.abs(dx) < 300 && Math.abs(dy) < 260) { e.state = "fly"; e.vx = Math.sign(dx) * 170; e.baseY = e.y; sfx("bat"); } return; }
      e.x += e.vx * dt; e.baseY += clamp(P.y - 36 - e.baseY, -60, 60) * dt; e.y = e.baseY + Math.sin(time * 3.4 + e.seed) * 45;
      if ((e.x - P.x) * Math.sign(e.vx) > 260) e.vx = -e.vx;
    } else if (e.type === "hollow") {
      e.face = Math.sign(dx) || e.face;
      if (near || Math.abs(dx) < 520) { const d = Math.hypot(dx, dy - 10) || 1, v = 48 + tier * 6; e.x += (dx / d) * v * dt; e.y += ((dy - 10) / d) * v * dt; }
    }
    if (overlap(box(e), pbox())) {
      if (p.cloakT > 0 && (e.burnT = (e.burnT || 0) - dt) <= 0) { e.burnT = 0.5; hurtEnemy(e, 1, "fire"); }
      if (e.alive && e.state !== "bones") hurtPlayer(e.x, tier >= 3 ? 2 : 1, e);
    }
  }

  // ---------- drawing ----------
  function layer(img, factor, y = 0, wrap = false) {
    const q = img.height / VH, w = img.width / q;
    let sx = camX * factor;
    if (wrap) sx = ((sx % w) + w) % w;
    const take = Math.min(VW, w - sx);
    g.drawImage(img, sx * q, 0, take * q, VH * q, 0, y, take, VH);
    if (wrap && take < VW) g.drawImage(img, 0, 0, (VW - take) * q, VH * q, take, y, VW - take, VH);
  }
  function drawSun(x, y, r, blink) {
    g.fillStyle = C.yellow; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.pale; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(239,79,42,.45)"; for (let i = 0; i < 4; i++) g.fillRect(x - r, y + r * (0.25 + i * 0.18), r * 2, 2 + i);
    if (blink > 0) { // the suns are eyes, sometimes
      g.save(); g.beginPath(); g.arc(x, y, r - 1.5, 0, Math.PI * 2); g.clip();
      g.fillStyle = C.red; g.fillRect(x - r, y - r, r * 2, r * 2 * blink);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x - r, y - r + r * 2 * blink); g.quadraticCurveTo(x, y - r + r * 2 * blink + 8, x + r, y - r + r * 2 * blink); g.stroke(); g.restore();
    }
  }
  function draw(dt) {
    g.setTransform(Q, 0, 0, Q, 0, 0);
    const t = time;
    const sx = (Math.random() - 0.5) * shake * shake * 14, sy = (Math.random() - 0.5) * shake * shake * 14;
    if (backImg) { const bw = backImg.width * VH / backImg.height, bx = (camX / Math.max(1, st.W * T - VW)) * (bw - VW); g.drawImage(backImg, bx * backImg.height / VH, 0, VW * backImg.height / VH, backImg.height, 0, 0, VW, VH); }
    else {
    g.drawImage(L.sky, 0, 0, VW, VH);
    const m = s.mad?.m || 0.5, bp = (t % 11) / 11, blink = m > 0.3 && bp > 0.93 ? Math.sin((bp - 0.93) / 0.07 * Math.PI) : 0;
    drawSun(690 - camX * 0.02, 118, 62, blink); drawSun(836 - camX * 0.02, 92, 44, blink);
    g.globalAlpha = 0.95; layer(L.clouds, 0.06, 0, true); g.globalAlpha = 1;
    g.fillStyle = "rgba(239,79,42,.18)"; g.fillRect(0, 240, VW, VH);
    layer(L.mtn, 0.15);
    g.fillStyle = "rgba(255,132,51,.16)"; g.fillRect(0, 300, VW, VH);
    layer(L.ruins, 0.35);
    g.fillStyle = "rgba(220,43,44,.12)"; g.fillRect(0, 0, VW, VH);
    }
    const drop = g.createLinearGradient(0, 420, 0, VH); drop.addColorStop(0, "rgba(74,11,22,0)"); drop.addColorStop(0.5, "rgba(74,11,22,.75)"); drop.addColorStop(1, C.ink); // the long fall off the tower
    g.fillStyle = drop; g.fillRect(0, 420, VW, VH - 420);
    g.save(); g.translate(sx, sy);
    layer(L.stage, 1);
    g.translate(-camX, 0);
    // candle and brazier glow, then the things themselves
    g.globalCompositeOperation = "lighter";
    for (const c of st.candles) if (!c.broken && Math.abs(c.x - camX - VW / 2) < VW) { const gr = g.createRadialGradient(c.x, c.y - 52, 2, c.x, c.y - 52, 60); gr.addColorStop(0, "rgba(255,194,60,.35)"); gr.addColorStop(1, "rgba(255,194,60,0)"); g.fillStyle = gr; g.fillRect(c.x - 60, c.y - 112, 120, 120); }
    g.globalCompositeOperation = "source-over";
    for (const c of st.candles) if (Math.abs(c.x - camX - VW / 2) < VW) drawCandle(g, c, t);
    for (const b of st.braziers) drawBrazier(g, b, t, theme.spell);
    for (const d of drops) {
      const bob = d.vy === 0 ? Math.sin(t * 4 + d.x) * 2 : 0, blinkOut = d.t > 9 && Math.sin(t * 20) > 0;
      if (blinkOut) continue;
      if (d.kind === "heart") inked(g, () => { const x = d.x, y = d.y - 10 + bob; g.moveTo(x, y + 7); g.bezierCurveTo(x - 12, y - 2, x - 6, y - 10, x, y - 4); g.bezierCurveTo(x + 6, y - 10, x + 12, y - 2, x, y + 7); }, C.red2, 2.2);
      else if (d.kind === "mana") { inked(g, () => { const x = d.x, y = d.y - 10 + bob; g.moveTo(x, y - 9); g.lineTo(x + 6, y); g.lineTo(x, y + 9); g.lineTo(x - 6, y); g.closePath(); }, theme.spell[5], 2.2); }
      else inked(g, () => { const x = d.x, y = d.y - 12 + bob; g.arc(x, y + 3, 7, 0, Math.PI * 2); g.rect(x - 3, y - 9, 6, 6); }, C.t3, 2.2);
    }
    for (const e of enemies) {
      if (!e.alive || Math.abs(e.x - camX - VW / 2) > VW) continue;
      g.save();
      if (e.hurt > 0) g.filter = "brightness(2.2)";
      const TEAL = "sepia(1) hue-rotate(118deg) saturate(1.7) brightness(1.05) contrast(1.1)" + (e.hurt > 0 ? " brightness(2.2)" : "");
      if (e.type === "skel" && enemyArt("skeleton")) { const lift = e.liftH || 0, rk = e.rise > 0 ? 1 - e.rise / 0.8 : 1; drawEnemy(g, "skeleton", skeletonKey({ ...e, state: e.state === "bones" || e.rise > 0.4 ? "bones" : e.state }, e.walk / (Math.PI * 2)), e.x, e.y - lift, 80 * (0.4 + 0.6 * rk), e.face, t, { filter: TEAL }); }
      else if (e.type === "hollow" && enemyArt("wraith")) drawEnemy(g, "wraith", "drift", e.x, e.y, 104, e.face, t, { seed: e.seed, filter: TEAL, rim: 0.4 });
      else if (e.type === "skel") drawSkeleton(g, e, t); else if (e.type === "bat") drawBat(g, e, t); else drawHollow(g, e, t);
      g.restore();
      if (e.frozen > 0) { const [x0, y0, x1, y1] = box(e); g.save(); g.globalAlpha = 0.55; inked(g, () => g.rect(x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6), C.t4, 2.5); g.restore(); g.strokeStyle = C.ink; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x0, y0 + 8); g.lineTo(x0 + 10, y0 + 20); g.moveTo(x1 - 4, y1 - 20); g.lineTo(x1 - 12, y1 - 6); g.stroke(); }
    }
    for (const bn of bones) { g.save(); g.translate(bn.x, bn.y); g.rotate(bn.rot); bone(g, -8, 0, 8, 0, 4); inked(g, () => { g.arc(-9, -2, 2.5, 0, Math.PI * 2); g.moveTo(-6.5, 2); g.arc(-9, 2, 2.5, 0, Math.PI * 2); g.moveTo(11.5, -2); g.arc(9, -2, 2.5, 0, Math.PI * 2); g.moveTo(11.5, 2); g.arc(9, 2, 2.5, 0, Math.PI * 2); }, C.t2, 1.5); g.restore(); }
    // you
    if (!(P.inv > 0 && Math.sin(t * 30) > 0.3) || exitT >= 0) {
      g.save();
      if (exitT >= 0) g.globalAlpha = clamp(1 - exitT / 1.2, 0, 1);
      if (p.cloakT > 0) { g.globalCompositeOperation = "lighter"; const gr = g.createRadialGradient(P.x, P.y - 30, 4, P.x, P.y - 30, 50); gr.addColorStop(0, theme.spell[5] + "88"); gr.addColorStop(1, theme.spell[5] + "00"); g.fillStyle = gr; g.fillRect(P.x - 50, P.y - 80, 100, 100); g.globalCompositeOperation = "source-over"; }
      P.dead = s.dead;
      trail.update(dt || 1 / 60, !P.onGround || P.hoverT > 0 || p.quickT > 0 && Math.abs(P.vx) > 150, P, t, P.x, P.y);
      trail.draw(g);
      if (dustReady()) drawDust(g, P, t); else drawWizard(g, P, t);
      if (p.ward > 0) { g.globalAlpha = 0.35 + 0.1 * Math.sin(t * 6); inked(g, () => g.ellipse(P.x, P.y - 32, 22, 36, 0, 0, Math.PI * 2), null, 0); g.strokeStyle = C.t4; g.lineWidth = 2.5; g.stroke(); }
      if (P.hoverT > 0) { g.globalAlpha = 0.6; g.strokeStyle = theme.spell[6]; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(P.x, P.y + 2 + i * 6, 16 - i * 3, 4, 0, 0, Math.PI * 2); g.stroke(); } }
      g.restore();
    }
    // spells
    for (const sh of shots) {
      const S = theme.spell;
      if (sh.el === "ice") inked(g, () => { g.moveTo(sh.x + Math.sign(sh.vx) * 14, sh.y); g.lineTo(sh.x, sh.y - 5); g.lineTo(sh.x - Math.sign(sh.vx) * 10, sh.y); g.lineTo(sh.x, sh.y + 5); g.closePath(); }, S[6], 2);
      else if (sh.el === "levitate") { inked(g, () => g.arc(sh.x, sh.y, 8, 0, Math.PI * 2), S[4], 2); g.strokeStyle = S[7]; g.lineWidth = 2; g.beginPath(); g.arc(sh.x, sh.y, 12 + Math.sin(t * 20) * 2, 0, Math.PI * 2); g.stroke(); }
      else { inked(g, () => { const r = sh.big ? 11 : 8; g.moveTo(sh.x + Math.sign(sh.vx) * r, sh.y); g.quadraticCurveTo(sh.x, sh.y - r * 1.2, sh.x - Math.sign(sh.vx) * r * 2.4, sh.y + Math.sin(t * 30) * 2); g.quadraticCurveTo(sh.x, sh.y + r * 1.2, sh.x + Math.sign(sh.vx) * r, sh.y); }, S[5], 2.4); g.fillStyle = S[7]; g.beginPath(); g.arc(sh.x + Math.sign(sh.vx) * 2, sh.y, 3.5, 0, Math.PI * 2); g.fill(); }
    }
    for (const b of bolts) for (const [w, col] of [[7, C.ink], [3.5, theme.spell[6]], [1.2, "#fff"]]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      b.pts.forEach(([x, y], i) => { if (!i) { g.moveTo(x, y); return; } const [px, py] = b.pts[i - 1]; for (let k = 1; k <= 6; k++) { const q = k / 6; g.lineTo(px + (x - px) * q + (k < 6 ? (Math.random() - 0.5) * 16 : 0), py + (y - py) * q + (k < 6 ? (Math.random() - 0.5) * 16 : 0)); } });
      g.stroke();
    }
    for (const f of fx) {
      if (f.ring) { const k = 1 - f.t / f.max, col = f.el === "ice" ? C.t4 : theme.spell[5]; g.globalAlpha = 1 - k; g.strokeStyle = C.ink; g.lineWidth = 7; g.beginPath(); g.arc(f.x, f.y, 20 + k * 110, 0, Math.PI * 2); g.stroke(); g.strokeStyle = col; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; continue; }
      g.fillStyle = f.c; g.fillRect(f.x - f.sz / 2, f.y - f.sz / 2, f.sz, f.sz);
    }
    g.restore();
    // near pillars
    layer(L.fore, 1.35);
    // grain, a vignette, and a red flash when you're hurt
    g.save(); g.globalAlpha = 0.9; g.fillStyle = grainPat; g.setTransform(1, 0, 0, 1, -(Math.random() * 256 | 0), -(Math.random() * 256 | 0)); g.fillRect(0, 0, VW * Q + 256, VH * Q + 256); g.restore();
    g.setTransform(Q, 0, 0, Q, 0, 0);
    const vg = g.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, VH * 0.95); vg.addColorStop(0, "rgba(27,6,9,0)"); vg.addColorStop(1, "rgba(27,6,9,.55)"); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
    if (flash > 0) { g.fillStyle = `rgba(27,6,9,${flash * 0.35})`; g.fillRect(0, 0, VW, VH); }
    if (exitT > 0.6) { g.fillStyle = `rgba(27,6,9,${clamp((exitT - 0.6) / 1, 0, 1)})`; g.fillRect(0, 0, VW, VH); }
  }
  function respawn() {
    [P.x, P.y] = checkpoint; P.vx = P.vy = 0; P.inv = 1.5; P.stun = 0; P.hoverT = 0; P.safe = [...checkpoint];
    p.hp = p.maxHp; p.mana = p.maxMana; p.cloakT = 0; p.quickT = 0; s.dead = false;
    shots.length = bones.length = 0;
    for (const e of enemies) { if (!e.alive && e.state === "dead") continue; Object.assign(e, mkEnemy({ type: e.type, x: e.hx, y: e.hy }, 0), { seed: e.seed }); }
    camX = clamp(P.x - VW * 0.42, 0, st.W * T - VW);
  }
  camX = 0;
  return { L, shots, bolts, update, draw, respawn, dispose() { disposed = true; for (const k in L) { L[k].width = L[k].height = 0; } }, st, P, enemies, get camX() { return camX; } };
}

// ---------- the backdrop as one wide picture (the source Stable Diffusion repaints: tools/sd_painted.py) ----------
export const PANO_W = 2560;
export function paintPanorama(w = PANO_W, q = 1) {
  const [c, g] = canvas2(w, VH, q);
  g.drawImage(paintSky(), 0, 0, w, VH);
  for (const [x, y, r] of [[w * 0.6, 118, 62], [w * 0.6 + 146, 92, 44]]) {
    g.fillStyle = C.yellow; g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.pale; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(239,79,42,.45)"; for (let i = 0; i < 4; i++) g.fillRect(x - r, y + r * (0.25 + i * 0.18), r * 2, 2 + i);
  }
  const cl = paintClouds(), cw = cl.width / (cl.height / VH);
  for (let x = 0; x < w; x += cw) g.drawImage(cl, x, 0, cw, VH);
  g.fillStyle = "rgba(239,79,42,.18)"; g.fillRect(0, 240, w, VH);
  g.drawImage(paintMountains(w), 0, 0, w, VH);
  g.fillStyle = "rgba(255,132,51,.16)"; g.fillRect(0, 300, w, VH);
  g.drawImage(paintRuins(w), 0, 0, w, VH);
  g.fillStyle = "rgba(220,43,44,.12)"; g.fillRect(0, 0, w, VH);
  return c;
}
