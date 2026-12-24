// The side view: a fourth way of looking at the castle, side-on, like an old brawler. It's only a camera: the game's
// own rules keep running (game.js update), you walk along the row you're standing in (← →) and into or out of the
// depth of the room (↑ ↓), and everything (enemies, spells, torches, doors) is the same as in the other views.
//
// What you see is built from the map around you, column by column: for each column of the castle, the first wall to
// the north is the back wall (a doorway where it opens onto a passage, the locked door, a portcullis, a torch sconce,
// now and then a window), pillars and the room's things stand at their depth on the floor, walls in your own row are
// the room's ends, and the castle's palette (purples, stone greys, green torchlight) is kept. The pieces are painted
// by the local Stable Diffusion (tools/sd_castle_side.py -> art/castle-side/); without them it draws plain stone.
//
// How it's lit: everything is first drawn at its own colour (the stone a little brighter than it will look), then
// multiplied by a light map: a dim violet ambient (much dimmer in a room whose torches are out), pale mint pools
// around lit torches (on the wall and spread on the floor in front of them), your own small light, your spells, a
// flash where lightning or a new flame happens. Then the hot parts glow on top (flames, spells), dust motes drift
// through the light, and a vignette closes it in. The stone, floor, moss and fog are made once (sideview-fx.js).
//
// createSideView(canvas) -> { draw(s, dt, T) }
import { PAL, sprite, staffItem } from "./art.js";
import { theme } from "./theme.js";
import { cellAt, GEAR } from "./game.js";
import { hollowSprite, skeletonSprite, spiderSprite, slimeSprite, batSprite, archmageSprite } from "./creatures.js";
import { loadDust, dustReady, drawDust, createTrail } from "./dust-sprite.js";
import { loadEnemyArt, enemyArt, drawEnemy, skeletonKey, wraithKey, knightKey, towardYou } from "./enemy-art.js";
import { makeWallTile, makeFloorTile, makeDecals, softShadow, lightSprite, makeFog, makeBeam, makeVignette, footPad, hex, rng } from "./sideview-fx.js";

const VW = 960, VH = 540, Q = 2;
export const U = 64;               // screen pixels per map cell, across
const FLOOR = 462, DY = 34;        // where your row's floor is on screen; how far up the screen each row north sits
const PX = 46;                     // screen pixels per world unit of height (the wizard is ~1.65 units)
const WALLS = "#TSDGB";            // what ends a room (pillars, urns, shelves and chests stand in it)
const INK = "#0e0a16";
const depthY = (d) => FLOOR - (DY * d) / (1 + 0.055 * Math.max(0, d)); // screen y of the floor d rows north of you
const depthK = (d) => Math.max(0.55, 1 - 0.035 * d);                    // how much smaller things are there
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h & 0xffff) / 0xffff; };

// the light: a violet dusk in a lit room, near-black in a dark one; torchlight a pale mint (the flame is #39ff6a,
// the light it throws is paler, so the stone keeps its own colour); moonlight a cold lilac
const AMB_LIT = [88, 78, 118], AMB_DARK = [30, 24, 46];
const MINT = [150, 255, 188], MOON = [170, 164, 232], WHITE = [255, 255, 255], FLAMEGLOW = [70, 255, 120];
const SHADOWW = { skeleton: 48, hollow: 44, spider: 60, slime: 54, archmage: 76, gargoyle: 56 };

// ---------- the painted pieces ----------
const ART = {}; let artLoading = null;
const NAMES = ["wall", "doorway", "door", "pillar", "window", "sconce", "bookcase"];
export function loadSideArt(base = "art/castle-side/") {
  if (!artLoading) artLoading = Promise.all(NAMES.map((n) => new Promise((res) => { const im = new Image(); im.onload = () => { ART[n] = im; res(); }; im.onerror = () => res(); im.src = base + n + ".png"; })));
  return artLoading;
}

export function createSideView(canvas) {
  canvas.width = VW * Q; canvas.height = VH * Q;
  const g = canvas.getContext("2d");
  // the light map, at half the view's size (light is soft; it's scaled up smoothly)
  const LW = VW / 2, LH = VH / 2, lc = document.createElement("canvas"); lc.width = LW; lc.height = LH;
  const lg = lc.getContext("2d");
  let camX = null, camRow = null, wallPat = null, bolts = [], flashes = [], amb = null;
  let hopH = 0, hopV = 0; // a hop (Space): only how you're drawn; the castle's own rules have no jumping
  const trail = createTrail();
  loadSideArt(); loadDust(); loadEnemyArt();
  // made once: the floor, moss and stains, the soft shadow, the fog, the vignette, and fades for shading edges
  const FLOORT = makeFloorTile(), DEC = makeDecals(), SHADOW = softShadow(), FOG = makeFog(), VIG = makeVignette(VW, VH), BEAM = makeBeam(MOON);
  const floorPat = g.createPattern(FLOORT, "repeat"), fogPat = g.createPattern(FOG, "repeat-x");
  const FADE = {}; // a strip of shadow fading out in one direction: down, up, right, left
  for (const dir of ["down", "up", "right", "left"]) {
    const c = document.createElement("canvas"), v = dir === "down" || dir === "up"; c.width = v ? 4 : 64; c.height = v ? 64 : 4;
    const x = c.getContext("2d"), gr = v ? x.createLinearGradient(0, dir === "down" ? 0 : 64, 0, dir === "down" ? 64 : 0) : x.createLinearGradient(dir === "right" ? 0 : 64, 0, dir === "right" ? 64 : 0, 0);
    gr.addColorStop(0, "rgba(7,5,12,1)"); gr.addColorStop(0.45, "rgba(7,5,12,.45)"); gr.addColorStop(1, "rgba(7,5,12,0)"); x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height); FADE[dir] = c;
  }
  const fade = (dir, x, y, w, h, a) => { if (w <= 0 || h <= 0) return; g.globalAlpha = a; g.drawImage(FADE[dir], x, y, w, h); g.globalAlpha = 1; };
  // dust in the air: each mote drifts at its own depth (z: how fast it moves with the camera)
  const MOTES = Array.from({ length: 110 }, (_, i) => { const r = rng(i * 7 + 3); return { u: r(), v: r(), z: 0.55 + r() * 0.8, ph: r() * 6.28, sp: 0.3 + r() * 0.7, s: 0.7 + r() * 1.3 }; });

  const blocks = (s, x, y) => { const c = cellAt(s, x + 0.5, y + 0.5); return c === undefined || WALLS.includes(c) || c === "^" || c === "k"; };
  // the first wall north (or south) of row y in column x, within reach; null if the column opens onto a passage
  function scan(s, x, y, dir, max = 11) { for (let k = 1; k <= max; k++) if (blocks(s, x, y + dir * k)) return y + dir * k; return null; }

  function draw(s, dt, T) {
    const p = s.p, ry = Math.floor(p.y);
    if (hopH > 0 || hopV < 0) { hopV += 1900 * dt; hopH = Math.max(0, hopH - hopV * dt); if (hopH === 0) hopV = 0; }
    if (camX === null) { camX = p.x * U - VW / 2; camRow = p.y; }
    camX += (p.x * U - VW / 2 + Math.cos(p.face) * 60 - camX) * Math.min(1, dt * 5);
    camRow += (p.y - camRow) * Math.min(1, dt * 6);
    g.setTransform(Q, 0, 0, Q, 0, 0); g.imageSmoothingEnabled = true; g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    if (ART.wall && !wallPat) wallPat = g.createPattern(makeWallTile(ART.wall), "repeat");
    const lights = [], glows = []; // lights go into the light map; glows are added on top after it
    const light = (x, y, r, rgb, a, sy = 1) => lights.push({ x, y, r, rgb, a, sy });
    const glow = (x, y, r, rgb, a, sy = 1) => glows.push({ x, y, r, rgb, a, sy });
    // the dark above: a vault fading into black
    const sky = g.createLinearGradient(0, 0, 0, VH); sky.addColorStop(0, "#07050c"); sky.addColorStop(0.55, "#1d1430"); sky.addColorStop(1, "#0e0a16");
    g.fillStyle = sky; g.fillRect(0, 0, VW, VH);
    const x0 = Math.floor(camX / U) - 1, x1 = Math.ceil((camX + VW) / U) + 1;
    const sx = (wx) => wx * U - camX, depth = (wy) => camRow - wy;

    // ---------- the back wall, column by column ----------
    const cols = [];
    for (let x = x0; x <= x1; x++) {
      if (blocks(s, x, ry)) { cols.push({ x, side: true }); continue; }
      const n = scan(s, x, ry, -1), so = scan(s, x, ry, 1, 4);
      cols.push({ x, n, so, open: n === null, out: x < s.m.ox, cell: n === null ? null : cellAt(s, x + 0.5, n + 0.5) });
    }
    const at = (x) => cols[x - x0];
    // what's set into each stretch of wall (decided before the stone, so the stone can leave room for it)
    for (const c of cols) {
      if (c.side || c.open || c.out) continue;
      c.feat = c.cell === "D" || c.cell === "G" || c.cell === "B" ? "door" : c.cell === "T" ? "torch" : c.cell === "S" ? "crack"
        : hash(c.x, c.n) < 0.13 && !(at(c.x + 1) && (at(c.x + 1).open || at(c.x + 1).side)) ? "window" : null;
    }
    // outside, the night: a moon and the castle's dark bulk
    if (cols.some((c) => c.out)) { g.fillStyle = "#d8d8e0"; g.beginPath(); g.arc(VW * 0.72, 110, 42, 0, Math.PI * 2); g.fill(); g.fillStyle = "rgba(14,10,22,.25)"; g.beginPath(); g.arc(VW * 0.72 + 12, 102, 34, 0, Math.PI * 2); g.fill(); }
    for (const c of cols) {
      if (c.side) continue;
      if (c.out) { c.base = depthY(9); c.k = depthK(9); c.d = 9; continue; }
      const d = c.open ? 9 : depth(c.n + 1), base = depthY(d), k = depthK(d);
      c.base = base; c.k = k; c.top = base - 330 * k; c.d = d;
    }
    // spans: neighbouring columns whose wall stands at the same depth are one stretch of wall, shaded in one go
    const spans = [];
    for (const c of cols) {
      if (c.side || c.out) continue;
      const last = spans[spans.length - 1];
      if (last && last.x1 === c.x - 1 && last.open === c.open && Math.abs(last.d - c.d) < 0.01) { last.x1 = c.x; last.cols.push(c); }
      else spans.push({ x0: c.x, x1: c.x, open: c.open, d: c.d, base: c.base, top: c.top, k: c.k, cols: [c] });
    }
    for (const sp of spans) {
      const { d, base, top, k } = sp, x = sx(sp.x0), w = (sp.x1 - sp.x0 + 1) * U;
      g.save(); g.beginPath(); g.rect(x - 0.5, top, w + 1, base - top); g.clip();
      // the courses start from the floor line, so every stretch of wall at the same depth lines up brick for brick
      if (wallPat) { wallPat.setTransform(new DOMMatrix().translate(-camX, base).scale(0.42 * k)); g.fillStyle = wallPat; } else g.fillStyle = "#6a6878";
      g.fillRect(x - 0.5, top, w + 1, base - top);
      if (!sp.open) {
        // damp: the lowest courses darker; stains running down from the dark above; now and then a hairline crack
        fade("up", x - 0.5, base - 100 * k, w + 1, 100 * k, 0.4);
        for (const c of sp.cols) {
          const cx = sx(c.x), h2 = hash(c.x * 5 + 2, c.n * 7 + 3), h3 = hash(c.x + 11, c.n * 3 + 5), h1 = hash(c.x * 3 + 1, c.n + 17);
          if (h2 < 0.45) { const im = DEC.stain[(h2 * 20) % 3 | 0], sw = U * 0.9; g.globalAlpha = 0.7; g.drawImage(im, cx + (U - sw) / 2, top, sw, 230 * k * (0.55 + h3 * 0.7)); g.globalAlpha = 1; }
          if (h3 < 0.16 && !c.feat) g.drawImage(DEC.crack[(h3 * 40) % 4 | 0], cx + 4, base - 250 * k + h1 * 80 * k, U - 8, 92 * k);
        }
        // the plinth: one course of big dressed blocks under a ledge
        const ph = 26 * k;
        if (wallPat) { wallPat.setTransform(new DOMMatrix().translate(-camX + 21, base).scale(0.42 * k * 1.9, 0.42 * k * 1.65)); g.fillStyle = wallPat; g.fillRect(x - 0.5, base - ph, w + 1, ph); }
        g.fillStyle = "rgba(14,10,22,.32)"; g.fillRect(x - 0.5, base - ph, w + 1, ph);
        g.fillStyle = "rgba(226,218,250,.26)"; g.fillRect(x - 0.5, base - ph - 4 * k, w + 1, 2.5 * k);   // the ledge's lit top
        g.fillStyle = "rgba(52,46,70,.9)"; g.fillRect(x - 0.5, base - ph - 1.5 * k, w + 1, 2 * k);
        fade("down", x - 0.5, base - ph, w + 1, 9 * k, 0.65);                                             // its shadow
        // a sill course at window height: a ledge of dressed stone along the wall, its shadow on the stone below
        const ly = base - 164 * k, lh = 9 * k;
        fade("down", x - 0.5, ly + lh, w + 1, 14 * k, 0.6);
        if (wallPat) { wallPat.setTransform(new DOMMatrix().translate(-camX + 9, ly).scale(0.42 * k * 2.2, 0.42 * k * 0.6)); g.fillStyle = wallPat; g.fillRect(x - 0.5, ly, w + 1, lh); }
        g.fillStyle = "rgba(118,110,144,.3)"; g.fillRect(x - 0.5, ly, w + 1, lh);
        g.fillStyle = "rgba(230,222,250,.3)"; g.fillRect(x - 0.5, ly, w + 1, 1.5 * k);
        g.fillStyle = "rgba(10,7,16,.6)"; g.fillRect(x - 0.5, ly + lh - 1, w + 1, 1.5 * k);
        // moss creeping up from the floor over the plinth
        for (const c of sp.cols) { const h1 = hash(c.x * 3 + 1, c.n + 17), h2 = hash(c.x * 5 + 2, c.n * 7 + 3); if (h1 < 0.5) { const hm = 64 * k * (0.55 + h2 * 0.7); g.globalAlpha = 1; g.drawImage(DEC.moss[(h1 * 30) % 4 | 0], sx(c.x) - 6, base - hm, U + 12, hm); g.globalAlpha = 1; } }
      }
      // further back is further into the dark
      g.fillStyle = `rgba(16,12,28,${Math.min(0.62, 0.04 + d * 0.055)})`; g.fillRect(x - 0.5, top, w + 1, base - top);
      // the shadow where the vault meets the wall
      fade("down", x - 0.5, top, w + 1, 100 * k, 0.95);
      g.restore();
    }
    // where the wall steps in or out (a doorway's reveal, a corner), the nearer wall's edge and its shadow on the far one
    for (let i = 0; i + 1 < cols.length; i++) {
      const a = cols[i], b = cols[i + 1];
      if (a.side || b.side || a.out || b.out || Math.abs(a.d - b.d) < 0.05) continue;
      const near = a.d < b.d ? a : b, far = near === a ? b : a, bx = sx(b.x), dir = far === b ? 1 : -1, w = 30 * far.k;
      fade(dir > 0 ? "right" : "left", dir > 0 ? bx : bx - w, far.top, w, far.base - far.top, 0.8);
      g.fillStyle = "rgba(210,200,240,.14)"; g.fillRect(dir > 0 ? bx - 3 : bx, near.top + 40 * near.k, 3, near.base - near.top - 40 * near.k);
      g.fillStyle = INK; g.fillRect(bx - 1, near.top, 2, near.base - near.top);
    }
    // pilasters on long plain stretches: every fourth column line, where neither side has anything set into it
    for (let i = 0; i + 1 < cols.length; i++) {
      const a = cols[i], b = cols[i + 1];
      if (a.side || b.side || a.out || b.out || a.open || b.open || a.feat || b.feat || Math.abs(a.d - b.d) > 0.05 || ((b.x % 4) + 4) % 4) continue;
      pilaster(sx(b.x), a.base, a.top, a.k, a.d);
    }
    // what's set into the wall: doorways where it opens, doors, torches, windows
    const runs = []; // consecutive open columns become one doorway
    for (const c of cols) { if (c.side || !c.open || c.out) continue; const last = runs[runs.length - 1]; if (last && last.x1 === c.x - 1) last.x1 = c.x; else runs.push({ x0: c.x, x1: c.x }); }
    for (const r of runs) {
      const d = 9, base = depthY(d), k = depthK(d), w = (r.x1 - r.x0 + 1) * U, h = Math.min(260 * k, w * 1.5);
      piece("doorway", sx(r.x0), base - h, w, h, () => { g.fillStyle = "#07050c"; g.fillRect(sx(r.x0), base - h, w, h); });
    }
    const windows = [];
    for (const c of cols) {
      if (!c.feat) continue;
      const k = c.k, x = sx(c.x), key = `${c.x},${c.n}`;
      if (c.feat === "door") {
        const door = s.doors[key], h = 210 * k, w = U * 1.1;
        if (c.cell === "D") piece(door?.open ? "doorway" : "door", x - (w - U) / 2, c.base - h, w, h);
        else { piece("doorway", x - (w - U) / 2, c.base - h, w, h); if (!door?.open) { g.strokeStyle = PAL["6"]; g.lineWidth = 4; g.beginPath(); for (let i = 1; i < 5; i++) { g.moveTo(x - (w - U) / 2 + (w * i) / 5, c.base - h + 20); g.lineTo(x - (w - U) / 2 + (w * i) / 5, c.base); } for (let j = 1; j < 4; j++) { g.moveTo(x - (w - U) / 2, c.base - h + (h * j) / 4); g.lineTo(x + U + (w - U) / 2, c.base - h + (h * j) / 4); } g.stroke(); } }
      } else if (c.feat === "torch") {
        const lit = s.lit.has(key), tipY = c.base - 172 * k;
        torch(x + U / 2, tipY, k, lit);
        if (lit) { flame(x + U / 2, tipY + 2 * k, k * 1.3, T, c.x); torchLight(x + U / 2, tipY - 8 * k, c.base, k, T, c.x); }
      } else if (c.feat === "crack") {
        g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 14, c.base - 160 * k); g.lineTo(x + 30, c.base - 110 * k); g.lineTo(x + 22, c.base - 70 * k); g.lineTo(x + 40, c.base - 20 * k); g.stroke();
        g.strokeStyle = "rgba(210,200,240,.18)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 16, c.base - 158 * k); g.lineTo(x + 32, c.base - 108 * k); g.lineTo(x + 24, c.base - 68 * k); g.lineTo(x + 42, c.base - 18 * k); g.stroke();
      } else if (c.feat === "window") {
        const w = U * 0.95 * k * 1.3, h = w * 1.5, wx = x + U / 2 - w / 2, wy = c.base - 280 * k;
        piece("window", wx, wy, w, h); windows.push({ wx, wy, w, h, base: c.base, k });
        light(wx + w / 2, wy + h * 0.45, 110 * k, MOON, 0.35);                              // the glass's own faint glow
        light(wx + w / 2 + 70 * k, c.base + 26 * k, 150 * k, MOON, 0.32, 0.32);              // where the moonlight lands
      }
    }

    // ---------- the floor: from the walls to your feet and beyond ----------
    g.save(); g.beginPath();
    for (const c of cols) if (!c.side) g.rect(sx(c.x) - 0.5, c.base, U + 1, VH - c.base);
    g.clip();
    // flagstones: one course per row of the map, each squashed into its strip of floor
    for (let y = Math.floor(camRow - 10); y <= Math.ceil(camRow + 4); y++) {
      const top = depthY(depth(y)), bot = depthY(depth(y + 1));
      if (bot < 0 || top > VH) continue;
      floorPat.setTransform(new DOMMatrix().translate(-camX, top).scale(1, (bot - top) / 64).translate(0, -((((y % 8) + 8) % 8) * 64)));
      g.fillStyle = floorPat; g.fillRect(0, top, VW, bot - top + 0.6);
    }
    // the floor sinks into the dark toward the back wall
    const fg = g.createLinearGradient(0, depthY(9), 0, VH); fg.addColorStop(0, "rgba(12,9,20,.78)"); fg.addColorStop(0.45, "rgba(12,9,20,.3)"); fg.addColorStop(0.8, "rgba(12,9,20,.05)"); fg.addColorStop(1, "rgba(12,9,20,.25)");
    g.fillStyle = fg; g.fillRect(0, depthY(9), VW, VH - depthY(9));
    for (const c of cols) if (c.out) { g.fillStyle = "#16141c"; g.fillRect(sx(c.x) - 0.5, c.base, U + 1, VH - c.base); }
    for (const sp of spans) {
      const x = sx(sp.x0), w = (sp.x1 - sp.x0 + 1) * U;
      // a passage running off into the dark
      if (sp.open) { const nb = [at(sp.x0 - 1), at(sp.x1 + 1)].filter((o) => o && !o.side && !o.open && !o.out).map((o) => o.base), until = nb.length ? Math.max(...nb) : sp.base + 60; fade("down", x, sp.base, w, until - sp.base + 30, 0.9); }
      // the contact shadow along the foot of the wall
      else fade("down", x, sp.base, w, 36 * sp.k, 0.85);
      g.fillStyle = INK; g.fillRect(x - 0.5, sp.base - 1, w + 1, 2);
    }
    // the floor in front of a wall that steps forward is in its shadow too
    for (let i = 0; i + 1 < cols.length; i++) {
      const a = cols[i], b = cols[i + 1];
      if (a.side || b.side || a.out || b.out || Math.abs(a.d - b.d) < 0.05) continue;
      const near = a.d < b.d ? a : b, far = near === a ? b : a, bx = sx(b.x), dir = far === b ? 1 : -1, w = 26 * far.k;
      fade(dir > 0 ? "right" : "left", dir > 0 ? bx : bx - w, far.base, w, near.base - far.base + 14, 0.6);
    }
    g.restore();
    // the carpet and slime under the room's things
    for (const c of cols) {
      if (c.side) continue;
      for (let y = c.n === null ? ry - 8 : c.n + 1; y <= (c.so ?? ry + 3) - 1; y++) {
        const ch = cellAt(s, c.x + 0.5, y + 0.5);
        if (ch !== "r" && ch !== "~" && ch !== "X") continue;
        const a = depthY(depth(y)), b = depthY(depth(y + 1)); if (b < 0 || a > VH) continue;
        const x = sx(c.x);
        if (ch === "r") { // a violet runner with a pale trim where it ends
          g.fillStyle = "rgba(66,40,104,.9)"; g.fillRect(x, a, U, b - a);
          g.fillStyle = "rgba(14,10,22,.25)"; for (let j = 1; j < 4; j++) g.fillRect(x, a + ((b - a) * j) / 4, U, 1);
          g.fillStyle = "rgba(190,176,224,.45)";
          if (cellAt(s, c.x - 0.5, y + 0.5) !== "r") g.fillRect(x + 3, a, 2, b - a);
          if (cellAt(s, c.x + 1.5, y + 0.5) !== "r") g.fillRect(x + U - 5, a, 2, b - a);
        } else if (ch === "~") { // a pool of slime: deep green, a bright lip where it meets the floor, rings spreading on it
          g.fillStyle = "rgba(14,84,40,.92)"; g.fillRect(x, a, U, b - a);
          if (cellAt(s, c.x + 0.5, y + 1.5) !== "~") { g.fillStyle = "rgba(6,40,22,.6)"; g.fillRect(x, b - 3, U, 3); }
          if (cellAt(s, c.x + 0.5, y - 0.5) !== "~") { g.fillStyle = "rgba(141,255,170,.5)"; g.fillRect(x, a, U, 1.5); }
          g.save(); g.beginPath(); g.rect(x, a, U, b - a); g.clip(); g.lineWidth = 1;
          for (let j = 0; j < 2; j++) { const ph = (T * 0.5 + hash(c.x * 3 + j, y * 5)) % 1; g.strokeStyle = `rgba(141,255,170,${0.4 * (1 - ph)})`; g.beginPath(); g.ellipse(x + U * (0.25 + 0.5 * hash(c.x + j * 9, y)), (a + b) / 2, 3 + ph * 26, (1 + ph * 9) * (b - a) / 34, 0, 0, Math.PI * 2); g.stroke(); }
          g.restore();
          g.fillStyle = "rgba(141,255,170,.35)"; g.fillRect(x + (Math.sin(T * 2 + c.x) * 0.5 + 0.5) * U * 0.6, a + (b - a) * 0.4, 10, 2);
          light(x + U / 2, (a + b) / 2, 70, [60, 200, 100], 0.25, 0.4);
        } else { g.fillStyle = "rgba(7,5,12,.9)"; g.fillRect(x, a, U, b - a); }
      }
    }
    // low fog along the foot of the back wall, drifting
    for (const sp of spans) {
      const h = 130 * sp.k, y = sp.base - h * 0.6;
      fogPat.setTransform(new DOMMatrix().translate(-camX * 0.9 + T * 9, y).scale(1.6, h / 160));
      g.globalAlpha = 0.5; g.fillStyle = fogPat; g.fillRect(sx(sp.x0), y, (sp.x1 - sp.x0 + 1) * U, h); g.globalAlpha = 1;
    }

    // ---------- everything standing in the room, back to front ----------
    const things = [];
    for (const c of cols) {
      if (c.side) continue;
      for (let y = c.n === null ? ry - 9 : c.n + 1; y < (c.so ?? ry + 4); y++) { const ch = cellAt(s, c.x + 0.5, y + 0.5); if (ch === "|" || ch === "b") things.push({ y: y + 0.5, draw: (d) => column(ch, sx(c.x), d) }); }
    }
    for (const pr of Object.values(s.props)) {
      const name = pr.kind === "urn" ? (pr.broken ? "urn_broken" : "urn") : (pr.open ? "chest_open" : "chest");
      things.push({ y: pr.y + 0.5, draw: (d) => { const k = depthK(d), fy = depthY(d) - (pr.h || 0) * PX * k; const cv = sprite(name); shadow(sx(pr.x + 0.5), fy, (pr.kind === "urn" ? 44 : 62) * k, 0.85); pix(cv, sx(pr.x + 0.5), fy + footPad(cv) * 3 * k, 3 * k); } });
    }
    for (const it of s.items) if (!it.taken) things.push({ y: it.y, draw: (d) => { const k = depthK(d), fy = depthY(d) - (it.h || 0) * PX * k, bob = 24 + Math.sin(T * 3 + it.x) * 5; shadow(sx(it.x), fy, (30 - bob * 0.25) * k, 0.5); pix(it.type === "staff" ? staffItem() : sprite(it.type === "gear" && GEAR[it.id]?.kind === "amulet" ? "amulet" : it.type), sx(it.x), fy - bob * k, 2.6 * k); } });
    for (const e of s.enemies) if (e.alive && e.type !== "dragon" && e.type !== "mirror") things.push({ y: e.y, draw: (d) => creature(e, sx(e.x), d, T, p) });
    // other yous (madness): the same wizard, see-through, a little wrong
    for (const db of s.doubles || []) things.push({ y: db.y, draw: (d) => { const a = db.kind === "echo" ? 0.5 : db.kind === "wander" ? 0.35 : 0.7; shadow(sx(db.x), depthY(d) - (db.h || 0) * PX, 54 * depthK(d), a * 0.6); g.save(); g.globalAlpha = a; ghost(db, sx(db.x), depthY(d) - (db.h || 0) * PX, depthK(d), T); g.restore(); } });
    for (const bt of s.bats || []) if (bt.state !== "roost") things.push({ y: bt.y, draw: (d) => { const k = depthK(d); shadow(sx(bt.x), depthY(d), 26 * k, 0.35); pix(batSprite(Math.floor(T * 14 + bt.x * 3), false), sx(bt.x), depthY(d) - Math.min(bt.h, 2.6) * PX * k, 1.1 * k); } });
    for (const sh of s.shots) things.push({ y: sh.y, draw: (d) => shot(sh, sx(sh.x), depthY(d) - (sh.h ?? 0.6) * PX * depthK(d), depthK(d)) });
    things.push({ y: p.y, draw: (d) => hero(s, sx(p.x), depthY(d) - (p.h || 0) * PX - Math.min(1, p.lev * 2) * 16 - hopH * depthK(d), depthK(d), T, dt) });
    things.sort((a, b) => a.y - b.y);
    for (const t of things) { const d = depth(t.y); if (d > -3 && d < 12) t.draw(d); }

    // ---------- your row's walls (the room's ends), in front of everything ----------
    for (const c of cols) {
      if (!c.side) continue;
      const x = sx(c.x);
      g.save(); g.beginPath(); g.rect(x - 0.5, 0, U + 1, VH);
      if (wallPat) { wallPat.setTransform(new DOMMatrix().translate(-camX, FLOOR).scale(0.5)); g.fillStyle = wallPat; } else g.fillStyle = "#6a6878";
      g.fill(); g.fillStyle = "rgba(14,10,22,.6)"; g.fill(); g.restore();
      const leftOpen = !at(c.x - 1)?.side, rightOpen = !at(c.x + 1)?.side;
      // their edges catch a little light; their shadow falls into the room
      if (leftOpen) { fade("left", x - 34, 0, 34, VH, 0.55); g.fillStyle = "rgba(210,200,240,.22)"; g.fillRect(x + 2, 0, 3, VH); }
      if (rightOpen) { fade("right", x + U, 0, 34, VH, 0.55); g.fillStyle = "rgba(210,200,240,.22)"; g.fillRect(x + U - 5, 0, 3, VH); }
      g.strokeStyle = INK; g.lineWidth = 5; g.beginPath();
      if (leftOpen) { g.moveTo(x, 0); g.lineTo(x, VH); } if (rightOpen) { g.moveTo(x + U, 0); g.lineTo(x + U, VH); } g.stroke();
      if (cellAt(s, c.x + 0.5, ry + 0.5) === "D" || cellAt(s, c.x + 0.5, ry + 0.5) === "G") piece(s.doors[`${c.x},${ry}`]?.open ? "doorway" : "door", x - 6, FLOOR - 220, U + 12, 220);
      if (cellAt(s, c.x + 0.5, ry + 0.5) === "T") { const lit = s.lit.has(`${c.x},${ry}`); torch(x + U / 2, FLOOR - 188, 1.2, lit); if (lit) { flame(x + U / 2, FLOOR - 186, 1.4, T, c.x); torchLight(x + U / 2, FLOOR - 196, FLOOR, 1.2, T, c.x); } }
    }
    // the wall to the south, close behind the camera: a low dark sill along the bottom
    for (const c of cols) if (!c.side && c.so !== null && c.so - camRow < 1.8) { g.fillStyle = "rgba(7,5,12,.9)"; g.fillRect(sx(c.x) - 0.5, VH - 46, U + 1, 46); g.fillStyle = "#3a2b55"; g.fillRect(sx(c.x) - 0.5, VH - 46, U + 1, 3); fade("down", sx(c.x) - 0.5, VH - 43, U + 1, 12, 0.5); }

    // ---------- light: rooms are dark unless their torches burn; you carry a little light ----------
    const room = s.room, roomDark = room && !room.outdoor && !s.m.torches.some((t) => s.lit.has(`${t.x},${t.y}`) && t.x >= room.x0 - 1 && t.x <= room.x1 + 1 && t.y >= room.y0 - 1 && t.y <= room.y1 + 1);
    const want = roomDark ? AMB_DARK : AMB_LIT;
    if (!amb) amb = want.slice(); else for (let i = 0; i < 3; i++) amb[i] += (want[i] - amb[i]) * Math.min(1, dt * 2.5);
    // you: a small pale light (a big one in your own colour when your staff burns or the Ember Cloak is on)
    const hx = sx(p.x), hy = depthY(depth(p.y)) - 40, big = p.torch || p.cloakT > 0;
    const mine = hex(theme.glow || "#8dffaa"), you = big ? mix(mine, WHITE, 0.45) : mix(mine, [232, 224, 255], 0.82);
    light(hx, hy, big ? 330 : 220, you, big ? 0.95 : roomDark ? 0.8 : 0.5);
    light(hx, depthY(depth(p.y)) + 4, big ? 260 : 160, you, big ? 0.55 : roomDark ? 0.4 : 0.25, 0.34);
    // torches on the wall behind you (to the south, off the bottom of the picture) still light the room from in front
    for (const c of cols) if (!c.side && c.so !== null && c.so - camRow < 4 && s.lit.has(`${c.x},${c.so}`) && cellAt(s, c.x + 0.5, c.so + 0.5) === "T") {
      const f = 0.94 + 0.06 * Math.sin(T * 8.1 + c.x * 1.3);
      light(sx(c.x) + U / 2, VH + 30, 460 * f, MINT, 0.55, 0.7); glow(sx(c.x) + U / 2, VH + 20, 220, FLAMEGLOW, 0.06 * f, 0.5);
    }
    for (const sh of s.shots) {
      const d = depth(sh.y), k = depthK(d), x = sx(sh.x), y = depthY(d) - (sh.h ?? 0.6) * PX * k, rgb = sh.mine ? hex(theme.css) : sh.kind === "flame" ? FLAMEGLOW : hex(PAL["4"]);
      light(x, y, (sh.mine ? 120 : 90) * k, mix(rgb, WHITE, 0.35), sh.mine ? 0.8 : 0.6); light(x, depthY(d), 90 * k, rgb, 0.35, 0.3);
      glow(x, y, 34 * k, rgb, 0.5);
    }
    for (const e of s.events) if (e.type === "torch" && e.x !== undefined) flashes.push({ x: e.x, y: e.y, t: 0.5 });
    for (const f of flashes) { const d = depth(f.y); light(sx(f.x), depthY(d) - 120 * depthK(d), 360 * depthK(d), MINT, f.t * 1.6); }
    flashes = flashes.filter((f) => (f.t -= dt) > 0);
    for (const b of bolts) for (const [x, y] of b.pts) light(x, y, 150, mix(hex(theme.glow || "#cfeeff"), WHITE, 0.5), b.t * 5);
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = "source-over"; lg.globalAlpha = 1;
    lg.fillStyle = `rgb(${amb[0] | 0},${amb[1] | 0},${amb[2] | 0})`; lg.fillRect(0, 0, LW, LH);
    lg.setTransform(LW / VW, 0, 0, LH / VH, 0, 0); lg.globalCompositeOperation = "lighter";
    for (const L of lights) { lg.globalAlpha = Math.min(1, L.a); lg.drawImage(lightSprite(L.rgb), L.x - L.r, L.y - L.r * L.sy, L.r * 2, L.r * 2 * L.sy); }
    lg.globalAlpha = 1;
    g.globalCompositeOperation = "multiply"; g.drawImage(lc, 0, 0, VW, VH);
    // the hot parts glow: flames, spells, the shine of torchlight on the stone
    g.globalCompositeOperation = "lighter";
    for (const G of glows) { g.globalAlpha = Math.min(1, G.a); g.drawImage(lightSprite(G.rgb), G.x - G.r, G.y - G.r * G.sy, G.r * 2, G.r * 2 * G.sy); }
    // moonlight slanting in through the windows
    for (const w of windows) {
      const by = w.wy + w.h * 0.3, drop = w.base + 40 * w.k - by;
      g.save(); g.translate(w.wx + w.w * 0.08, by); g.transform(1, 0, 0.42, 1, 0, 0);
      g.globalAlpha = 0.16; g.drawImage(BEAM, 0, 0, w.w * 0.85, drop); g.restore();
    }
    // dust in the air, seen where the light is
    const WR = VW * 1.4;
    for (const m of MOTES) {
      const x = ((((m.u * WR - camX * m.z + T * 7 * m.sp + Math.sin(T * 0.4 * m.sp + m.ph) * 26) % WR) + WR) % WR) - (WR - VW) / 2;
      const y = ((((m.v * 560 - T * 5 * m.sp + Math.sin(T * 0.7 + m.ph * 3) * 10) % 560) + 560) % 560) - 10;
      let b = 0.04;
      for (const L of lights) { if (L.sy < 0.9 || L.r < 120) continue; const q = 1 - Math.hypot(x - L.x, y - L.y) / L.r; if (q > 0) b += q * q * L.a; }
      if (b < 0.06) continue;
      g.globalAlpha = Math.min(0.85, b * 0.85) * (0.6 + 0.4 * Math.sin(T * 2 + m.ph * 5));
      g.fillStyle = "#d8ffe6"; const r = m.s * (0.5 + m.z * 0.5); g.fillRect(x - r / 2, y - r / 2, r, r);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    // lightning, as it happened this frame
    for (const e of s.events) if (e.type === "bolt" && e.pts) bolts.push({ pts: e.pts.map(([x, y, h]) => [sx(x), depthY(depth(y)) - ((h ?? 0.7) * PX)]), t: 0.16 });
    for (const b of bolts) for (const [w, col] of [[6, INK], [3, theme.glow || PAL["9"]], [1, "#fff"]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); b.pts.forEach(([x, y], i) => (i ? g.lineTo(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 8) : g.moveTo(x, y))); g.stroke(); }
    bolts = bolts.filter((b) => (b.t -= dt) > 0);
    // chains hanging out of the dark close to the camera: they slide past faster than the room (they're nearer)
    const PAR = 1.35, cx0 = Math.floor((camX * PAR) / 150) - 1, cx1 = Math.ceil((camX * PAR + VW) / 150) + 1;
    for (let i = cx0; i <= cx1; i++) {
      const h = hash(i * 7 + 3, 91); if (h > 0.3) continue;
      const x = i * 150 + hash(i, 5) * 100 - camX * PAR, len = 50 + hash(i, 9) * 110, sway = Math.sin(T * 0.8 + i) * 2;
      chain(x, len, sway, hash(i, 13) < 0.5);
    }
    // the vignette
    g.drawImage(VIG, 0, 0);

    // a lit torch's light: a pool on the wall around the flame, one spread on the floor in front, a faint fill of the
    // whole room, and a white-hot heart so the flame keeps its own colour; it flickers
    function torchLight(fx, fy, base, k, T, seed) {
      const f = 0.93 + 0.05 * Math.sin(T * 9.3 + seed * 1.7) + 0.03 * Math.sin(T * 23.1 + seed * 3.1);
      light(fx, fy, 270 * k * f, MINT, 0.85);
      light(fx, fy, 130 * k * f, MINT, 0.45);
      light(fx, base + 20 * k, 320 * k * f, MINT, 0.75, 0.3);
      light(fx, fy + 60 * k, 600 * k, MINT, 0.3, 0.75);
      light(fx, fy - 4 * k, 44 * k, WHITE, 1);
      glow(fx, fy - 6 * k, 70 * k * f, FLAMEGLOW, 0.28);
      glow(fx, fy, 220 * k, FLAMEGLOW, 0.08 * f);
      glow(fx, base + 10 * k, 70 * k, MINT, 0.16 * f, 0.3); // its shine on the floor
    }
  }

  // ---------- pieces ----------
  // a hanging chain, a silhouette against the dark (now and then with a hook or a broken shackle at its end)
  function chain(x, len, sway, hook) {
    g.save(); g.fillStyle = "#06040a"; g.strokeStyle = "#06040a"; g.lineWidth = 2.6;
    let y = -6, i = 0;
    for (; y < len; y += 9, i++) { const lx = x + sway * (y / len); if (i % 2) g.fillRect(lx - 1.3, y, 2.6, 11); else { g.beginPath(); g.ellipse(lx, y + 5, 3.6, 6, 0, 0, Math.PI * 2); g.stroke(); } }
    const ex = x + sway;
    if (hook) { g.lineWidth = 3; g.beginPath(); g.arc(ex - 5, y + 6, 6, -0.2, Math.PI * 0.95, false); g.stroke(); }
    else { g.beginPath(); g.ellipse(ex, y + 8, 9, 7, 0, 0, Math.PI * 2); g.lineWidth = 3.4; g.stroke(); }
    g.restore();
  }
  function mix(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
  function piece(name, x, y, w, h, fallback) { if (ART[name]) g.drawImage(ART[name], x, y, w, h); else fallback?.(); }
  // a soft shadow on the floor, centred under (x, y)
  function shadow(x, y, w, a = 1) { g.globalAlpha = a; g.drawImage(SHADOW, x - w / 2, y - w * 0.15, w, w * 0.3); g.globalAlpha = 1; }
  // a pilaster: dressed blocks standing proud of the wall from the plinth to the dark, with its shadows either side
  function pilaster(X, base, top, k, d) {
    const w = 22 * k, ph = 26 * k;
    fade("left", X - w / 2 - 16 * k, top, 16 * k, base - top, 0.5); fade("right", X + w / 2, top, 16 * k, base - top, 0.5);
    let y = base - ph - 4 * k, i = 0;
    while (y > top) {
      const bh = Math.min(y - top, (i % 2 ? 26 : 34) * k), bw = i % 2 ? w : w * 1.22, tone = 0.86 + hash(Math.round(X), i) * 0.22;
      if (wallPat) { wallPat.setTransform(new DOMMatrix().translate(-camX + i * 37, y).scale(0.42 * k * 1.4)); g.fillStyle = wallPat; g.fillRect(X - bw / 2, y - bh, bw, bh); }
      g.fillStyle = `rgba(${(150 * tone) | 0},${(144 * tone) | 0},${(172 * tone) | 0},.38)`; g.fillRect(X - bw / 2, y - bh, bw, bh);
      g.fillStyle = "rgba(230,222,250,.22)"; g.fillRect(X - bw / 2, y - bh, bw, 2 * k); g.fillRect(X - bw / 2, y - bh, 2 * k, bh);
      g.fillStyle = "rgba(10,7,16,.5)"; g.fillRect(X + bw / 2 - 3 * k, y - bh, 3 * k, bh);
      g.fillStyle = INK; g.fillRect(X - bw / 2, y - 1, bw, 1.5);
      y -= bh; i++;
    }
    g.fillStyle = `rgba(16,12,28,${Math.min(0.62, 0.04 + d * 0.055)})`; g.fillRect(X - w * 0.62, top, w * 1.24, base - ph - top);
    fade("down", X - w * 0.62, top, w * 1.24, 90 * k, 0.95);
  }
  // a wall torch: a dark iron plate and bracket, and a black stick with a charred head (its tip at x, tipY)
  function torch(x, tipY, k, lit) {
    const len = 74 * k, by = tipY + len;
    g.fillStyle = INK; g.fillRect(x - 13 * k, by - 40 * k, 26 * k, 44 * k);                       // the plate
    g.fillStyle = "#2a2434"; g.fillRect(x - 10 * k, by - 37 * k, 20 * k, 2 * k);
    g.fillStyle = "#4a4258"; g.fillRect(x - 13 * k, by - 40 * k, 2 * k, 44 * k);                  // its lit edge
    g.fillStyle = "#08060c"; g.beginPath(); g.moveTo(x - 4 * k, by); g.lineTo(x + 4 * k, by); g.lineTo(x + 6 * k, tipY + 10 * k); g.lineTo(x - 6 * k, tipY + 10 * k); g.closePath(); g.fill(); // the stick
    g.fillStyle = "#3a3346"; g.fillRect(x - 3 * k, tipY + 14 * k, 2 * k, len - 18 * k);            // a glint along it
    g.fillStyle = INK; g.fillRect(x - 11 * k, by - 26 * k, 22 * k, 7 * k);                       // the bracket ring
    g.fillStyle = "#3a3346"; g.fillRect(x - 11 * k, by - 26 * k, 22 * k, 1.5 * k);
    g.fillStyle = lit ? "#123a1c" : "#1c1410"; g.beginPath(); g.ellipse(x, tipY + 6 * k, 10 * k, 9 * k, 0, 0, Math.PI * 2); g.fill(); // the head
    g.strokeStyle = INK; g.lineWidth = 2 * k; g.stroke();
    if (lit) { g.fillStyle = "rgba(57,255,106,.55)"; g.fillRect(x - 6 * k, tipY + 3 * k, 12 * k, 2 * k); }
  }
  function flame(x, y, k, T, seed) {
    for (let i = 0; i < 4; i++) {
      const fl = Math.sin(T * 11 + i * 2 + seed) * 3 * k, hgt = (18 + i * 4 + Math.sin(T * 7 + i) * 4) * k, w = (9 - i * 1.5) * k;
      g.fillStyle = [PAL["b"], PAL["a"], PAL["9"], "#d8ffe2"][i];
      g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.6 + fl, y - hgt * 0.6, x + fl, y - hgt); g.quadraticCurveTo(x + w * 0.6 + fl, y - hgt * 0.6, x + w, y); g.closePath(); g.fill();
    }
  }
  function column(ch, x, d) {
    const k = depthK(d), base = depthY(d);
    if (ch === "|") { const h = 300 * k, w = U * 0.75 * k * 1.25; shadow(x + U / 2, base, w * 1.5, 0.9); piece("pillar", x + U / 2 - w / 2, base - h, w, h, () => { g.fillStyle = PAL["6"]; g.fillRect(x + U / 2 - w / 4, base - h, w / 2, h); }); }
    else if (ART.bookcase) { const h = 150 * k, w = U * k; shadow(x + U / 2, base, w * 1.3, 0.8); piece("bookcase", x + (U - w) / 2, base - h, w, h); } // the painted bookcase
    else { // a bookshelf against the wall
      const h = 130 * k, w = U * k; g.fillStyle = "#2f1e11"; g.fillRect(x + (U - w) / 2, base - h, w, h); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x + (U - w) / 2, base - h, w, h);
      for (let r = 0; r < 4; r++) for (let b = 0; b < 6; b++) { g.fillStyle = [PAL["3"], PAL["b"], PAL["6"], "#5a2a1a"][(r * 7 + b * 3) % 4]; g.fillRect(x + (U - w) / 2 + 4 + b * (w - 8) / 6, base - h + 6 + r * (h / 4), (w - 8) / 6 - 2, h / 4 - 10); }
    }
  }
  function pix(cv, x, footY, scale) { // a pixel sprite, standing with its feet at (x, footY)
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(cv, x - (cv.width * scale) / 2, footY - cv.height * scale, cv.width * scale, cv.height * scale); g.restore();
  }
  function creature(e, x, d, T, sp) {
    if (e.type === "kraken") return; // (it lives under the water: there's no side-on picture of it)
    const k = depthK(d), up = (e.h || 0) + (e.liftH || 0), foot = depthY(d) - up * PX * k;
    // its shadow on the floor (fainter and smaller the higher it is)
    const sw = (SHADOWW[e.type] || 50) * (e.type === "slime" && e.small ? 0.6 : 1) * k, lifted = (e.liftH || 0) + (e.type === "hollow" ? 0.3 : 0);
    shadow(x, depthY(d) - (e.h || 0) * PX * k, sw * Math.max(0.5, 1 - lifted * 0.3), Math.max(0.25, 0.9 - lifted * 0.4));
    // the painted skeleton and wraith, when they've loaded
    // coming at you is coming south, out of the room toward the camera
    const front = (e.type === "skeleton" || e.type === "hollow" || e.type === "knight") && towardYou(e, e.x, e.y + 40, sp.x, sp.y);
    const painted = e.type === "skeleton" && enemyArt("skeleton") ? ["skeleton", skeletonKey(e, e.state === "walk" ? e.t * 1.3 : 0, front), 1.75] : e.type === "hollow" && enemyArt("wraith") ? ["wraith", wraithKey(e, front), 2.2] : e.type === "knight" && enemyArt("knight") ? ["knight", knightKey(e, e.t * 1.1, front), 2.1] : null;
    if (painted) {
      g.save();
      if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) g.filter = "brightness(2.4)";
      if (e.frozen > 0) g.filter = "saturate(.2) brightness(1.6) hue-rotate(180deg)";
      drawEnemy(g, painted[0], painted[1], x, foot, painted[2] * PX * k, e.face < 0 ? -1 : 1, T + (e.id || 0), { seed: e.x * 0.7, filter: g.filter });
      g.restore(); return;
    }
    let cv, size = { hollow: 1.45, skeleton: 1.5, spider: 1.3, slime: e.small ? 0.75 : 1.2, archmage: 2.7 }[e.type] || 1.25, lift = 0;
    if (e.type === "hollow") { cv = hollowSprite(Math.floor(e.t * 5)); lift = 10 + Math.sin(e.t * 3) * 5; }
    else if (e.type === "skeleton") { const heap = e.state === "bones" || (e.state === "rise" && Math.floor(e.st * 14) % 2); cv = heap ? skeletonSprite(0, "bones") : skeletonSprite(Math.floor(e.t * 6), e.state === "wind" || e.state === "strike" ? "strike" : "walk"); }
    else if (e.type === "spider") cv = spiderSprite(Math.floor(e.t * 8), e.state === "wind" ? "wind" : e.state === "leap" ? "leap" : "walk");
    else if (e.type === "slime") cv = slimeSprite(-0.5 + Math.sin(e.t * 5) * 0.25, !!e.small);
    else if (e.type === "archmage") cv = archmageSprite(Math.floor(e.t * 4), e.state === "wind" ? "cast" : "idle");
    else cv = sprite(e.state === "wind" ? "gargoyle_atk" : "gargoyle", 0);
    const hpx = size * PX * k, sc = hpx / cv.height;
    g.save(); g.translate(x, foot - lift * k); if (e.face < 0) g.scale(-1, 1);
    g.imageSmoothingEnabled = false;
    if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) g.filter = "brightness(2.4)";
    if (e.frozen > 0) g.filter = "saturate(.2) brightness(1.6) hue-rotate(180deg)";
    g.drawImage(cv, -(cv.width * sc) / 2, -cv.height * sc, cv.width * sc, cv.height * sc);
    g.restore();
  }
  function shot(sh, x, y, k) {
    const col = sh.mine ? theme.css : sh.kind === "flame" ? PAL["9"] : PAL["4"], r = (sh.kind === "frost" ? 6 : 8) * k;
    g.fillStyle = INK; g.beginPath(); g.arc(x, y, r + 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.5; g.fillStyle = col; g.fillRect(x - Math.sign(sh.vx || 1) * 26 * k, y - 2, Math.sign(sh.vx || 1) * 20 * k, 4); g.globalAlpha = 1;
  }
  // another you (madness): drawn like you, without your shadow or your trail
  function ghost(db, x, footY, k, T) {
    const face = Math.cos(db.face) >= 0 ? 1 : -1, P = { x: 0, y: 0, face, onGround: true, vx: db.moving ? 150 : 0, vy: 0, crouch: false, swing: 0, cast: 0, stun: 0, dead: false };
    g.save(); g.translate(x, footY); g.scale(k, k);
    if (dustReady()) drawDust(g, P, T + (db.walk || 0) * 0.05); else pix(sprite("wizard_side", db.moving ? Math.floor(T * 6) : 0, face < 0), 0, 0, 4);
    g.restore();
  }
  function hero(s, x, footY, k, T, dt) {
    const p = s.p, face = Math.cos(p.face) >= 0 ? 1 : -1;
    if (p.inv > 0 && Math.floor(p.inv * 20) % 2) return;
    // a shadow on the floor under you (smaller and fainter as you hop)
    const up = hopH * k + Math.min(1, p.lev * 2) * 16, q = Math.max(0.35, 1 - up / 140);
    shadow(x, footY + up, 64 * k * q, 0.95 * q);
    const P = { x: 0, y: 0, face, onGround: !(p.lev > 0 || p.falling || hopH > 0), vx: p.moving ? 150 : 0, vy: hopH > 0 ? hopV : p.falling ? 300 : 0, crouch: false, swing: p.melee || 0, cast: p.cast || 0, stun: p.inv > 0.8 ? p.inv - 0.8 : 0, dead: s.dead };
    // the trail lives in map space, so the ghosts stay where you were as the camera follows you
    trail.update(dt, !P.onGround || p.quickT > 0 && p.moving, P, T, p.x, footY + camRow * DY, k);
    trail.draw(g, (gh) => [gh.x * U - camX, gh.y - camRow * DY]);
    g.save(); g.translate(x, footY); g.scale(k, k);
    if (dustReady()) drawDust(g, P, T);
    else pix(sprite("wizard_side", p.moving ? Math.floor(T * 6) : 0, face < 0), 0, 0, 4);
    g.restore();
  }
  return { draw, reset() { camX = null; trail.clear(); }, hop() { if (hopH <= 0) { hopV = -620; hopH = 0.01; } } };
}
