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
// createSideView(canvas) -> { draw(s, dt, T) }
import { PAL, sprite, staffItem } from "./art.js";
import { theme } from "./theme.js";
import { cellAt } from "./game.js";
import { hollowSprite, skeletonSprite, spiderSprite, slimeSprite, batSprite, archmageSprite } from "./creatures.js";
import { loadDust, dustReady, drawDust, createTrail } from "./dust-sprite.js";
import { loadEnemyArt, enemyArt, drawEnemy, skeletonKey, wraithKey, towardYou } from "./enemy-art.js";

const VW = 960, VH = 540, Q = 2;
export const U = 64;               // screen pixels per map cell, across
const FLOOR = 462, DY = 34;        // where your row's floor is on screen; how far up the screen each row north sits
const PX = 46;                     // screen pixels per world unit of height (the wizard is ~1.65 units)
const WALLS = "#TSDGB";            // what ends a room (pillars, urns, shelves and chests stand in it)
const INK = "#0e0a16";
const depthY = (d) => FLOOR - (DY * d) / (1 + 0.055 * Math.max(0, d)); // screen y of the floor d rows north of you
const depthK = (d) => Math.max(0.55, 1 - 0.035 * d);                    // how much smaller things are there
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h & 0xffff) / 0xffff; };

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
  const dark = document.createElement("canvas"); dark.width = VW; dark.height = VH;
  const dg = dark.getContext("2d");
  let camX = null, camRow = null, wallPat = null, floorPat = null, bolts = [];
  let hopH = 0, hopV = 0; // a hop (Space): only how you're drawn; the castle's own rules have no jumping
  const trail = createTrail();
  loadSideArt(); loadDust(); loadEnemyArt();

  const blocks = (s, x, y) => { const c = cellAt(s, x + 0.5, y + 0.5); return c === undefined || WALLS.includes(c) || c === "^" || c === "k"; };
  // the first wall north (or south) of row y in column x, within reach; null if the column opens onto a passage
  function scan(s, x, y, dir, max = 11) { for (let k = 1; k <= max; k++) if (blocks(s, x, y + dir * k)) return y + dir * k; return null; }

  function draw(s, dt, T) {
    const p = s.p, ry = Math.floor(p.y);
    if (hopH > 0 || hopV < 0) { hopV += 1900 * dt; hopH = Math.max(0, hopH - hopV * dt); if (hopH === 0) hopV = 0; }
    if (camX === null) { camX = p.x * U - VW / 2; camRow = p.y; }
    camX += (p.x * U - VW / 2 + Math.cos(p.face) * 60 - camX) * Math.min(1, dt * 5);
    camRow += (p.y - camRow) * Math.min(1, dt * 6);
    g.setTransform(Q, 0, 0, Q, 0, 0); g.imageSmoothingEnabled = true;
    // the dark above: a vault fading into black
    const sky = g.createLinearGradient(0, 0, 0, VH); sky.addColorStop(0, "#07050c"); sky.addColorStop(0.55, "#1d1430"); sky.addColorStop(1, "#0e0a16");
    g.fillStyle = sky; g.fillRect(0, 0, VW, VH);
    if (ART.wall && !wallPat) { wallPat = g.createPattern(ART.wall, "repeat"); floorPat = g.createPattern(ART.wall, "repeat"); }
    const x0 = Math.floor(camX / U) - 1, x1 = Math.ceil((camX + VW) / U) + 1;
    const sx = (wx) => wx * U - camX, depth = (wy) => camRow - wy;

    // ---------- the back wall, column by column ----------
    const cols = [];
    for (let x = x0; x <= x1; x++) {
      if (blocks(s, x, ry)) { cols.push({ x, side: true }); continue; }
      const n = scan(s, x, ry, -1), so = scan(s, x, ry, 1, 4);
      cols.push({ x, n, so, open: n === null, out: x < s.m.ox, cell: n === null ? null : cellAt(s, x + 0.5, n + 0.5) });
    }
    // the wall itself
    // outside, the night: a moon and the castle's dark bulk
    if (cols.some((c) => c.out)) { g.fillStyle = "#d8d8e0"; g.beginPath(); g.arc(VW * 0.72, 110, 42, 0, Math.PI * 2); g.fill(); g.fillStyle = "rgba(14,10,22,.25)"; g.beginPath(); g.arc(VW * 0.72 + 12, 102, 34, 0, Math.PI * 2); g.fill(); }
    for (const c of cols) {
      if (c.side) continue;
      if (c.out) { c.base = depthY(9); c.k = depthK(9); c.d = 9; continue; }
      const d = c.open ? 9 : depth(c.n + 1), base = depthY(d), k = depthK(d), top = base - 330 * k;
      g.save(); g.beginPath(); g.rect(sx(c.x) - 0.5, top, U + 1, base - top);
      // the courses start from the floor line, so every stretch of wall at the same depth lines up brick for brick
      if (wallPat) { wallPat.setTransform(new DOMMatrix().translate(-camX, base).scale(0.42 * k)); g.fillStyle = wallPat; } else g.fillStyle = PAL["5"];
      g.fill(); g.fillStyle = `rgba(14,10,22,${Math.min(0.75, 0.25 + d * 0.04)})`; g.fill();
      // the shadow where the vault meets the wall
      const vg = g.createLinearGradient(0, top, 0, top + 80); vg.addColorStop(0, "rgba(7,5,12,.95)"); vg.addColorStop(1, "rgba(7,5,12,0)"); g.fillStyle = vg; g.fill();
      g.restore();
      c.base = base; c.k = k; c.top = top; c.d = d;
    }
    // what's set into the wall: doorways where it opens, doors, torches, windows
    const runs = []; // consecutive open columns become one doorway
    for (const c of cols) { if (c.side || !c.open || c.out) continue; const last = runs[runs.length - 1]; if (last && last.x1 === c.x - 1) last.x1 = c.x; else runs.push({ x0: c.x, x1: c.x }); }
    for (const r of runs) {
      const d = 9, base = depthY(d), k = depthK(d), w = (r.x1 - r.x0 + 1) * U, h = Math.min(260 * k, w * 1.5);
      piece("doorway", sx(r.x0), base - h, w, h, () => { g.fillStyle = "#07050c"; g.fillRect(sx(r.x0), base - h, w, h); });
    }
    for (const c of cols) {
      if (c.side || c.open || c.out) continue;
      const k = c.k, x = sx(c.x), key = `${c.x},${c.n}`;
      if (c.cell === "D" || c.cell === "G" || c.cell === "B") {
        const door = s.doors[key], h = 210 * k, w = U * 1.1;
        if (c.cell === "D") piece(door?.open ? "doorway" : "door", x - (w - U) / 2, c.base - h, w, h);
        else { piece("doorway", x - (w - U) / 2, c.base - h, w, h); if (!door?.open) { g.strokeStyle = PAL["6"]; g.lineWidth = 4; g.beginPath(); for (let i = 1; i < 5; i++) { g.moveTo(x - (w - U) / 2 + (w * i) / 5, c.base - h + 20); g.lineTo(x - (w - U) / 2 + (w * i) / 5, c.base); } for (let j = 1; j < 4; j++) { g.moveTo(x - (w - U) / 2, c.base - h + (h * j) / 4); g.lineTo(x + U + (w - U) / 2, c.base - h + (h * j) / 4); } g.stroke(); } }
      } else if (c.cell === "T") {
        const lit = s.lit.has(key), tipY = c.base - 172 * k;
        torch(x + U / 2, tipY, k, lit);
        if (lit) flame(x + U / 2, tipY + 2 * k, k * 1.3, T, c.x);
        c.light = lit ? [x + U / 2, tipY - 8 * k] : null;
      } else if (c.cell === "S") {
        g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 14, c.base - 160 * k); g.lineTo(x + 30, c.base - 110 * k); g.lineTo(x + 22, c.base - 70 * k); g.lineTo(x + 40, c.base - 20 * k); g.stroke();
      } else if (hash(c.x, c.n) < 0.13 && !cols.some((o) => o.x === c.x + 1 && (o.open || o.side))) {
        const w = U * 0.95 * k * 1.3, h = w * 1.5; piece("window", x + U / 2 - w / 2, c.base - 280 * k, w, h);
      }
    }

    // ---------- the floor: from the walls to your feet and beyond ----------
    for (const c of cols) {
      if (c.side) continue;
      const fy0 = c.base, x = sx(c.x);
      g.save(); g.beginPath(); g.rect(x - 0.5, fy0, U + 1, VH - fy0);
      // one floor across every column (not restarted at each column's wall line), so its rows run straight through
      if (c.out) g.fillStyle = "#16141c"; else if (floorPat) { floorPat.setTransform(new DOMMatrix().translate(-camX, FLOOR).scale(0.36, 0.22)); g.fillStyle = floorPat; } else g.fillStyle = PAL["2"];
      g.fill();
      const fg = g.createLinearGradient(0, fy0, 0, VH); fg.addColorStop(0, "rgba(7,5,12,.75)"); fg.addColorStop(0.5, "rgba(14,10,22,.35)"); fg.addColorStop(1, "rgba(14,10,22,.55)");
      g.fillStyle = fg; g.fill();
      g.restore();
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x, fy0); g.lineTo(x + U, fy0); g.stroke(); // where the wall meets the floor
    }
    // the carpet and slime under the room's things
    for (const c of cols) {
      if (c.side) continue;
      for (let y = c.n === null ? ry - 8 : c.n + 1; y <= (c.so ?? ry + 3) - 1; y++) {
        const ch = cellAt(s, c.x + 0.5, y + 0.5);
        if (ch !== "r" && ch !== "~" && ch !== "X") continue;
        const a = depthY(depth(y + 1)), b = depthY(depth(y)); if (b < 0 || a > VH) continue;
        g.fillStyle = ch === "r" ? "rgba(97,28,60,.85)" : ch === "~" ? "rgba(31,174,69,.55)" : "rgba(7,5,12,.9)";
        g.fillRect(sx(c.x), a, U, b - a);
        if (ch === "~") { g.fillStyle = "rgba(141,255,170,.35)"; g.fillRect(sx(c.x) + (Math.sin(T * 2 + c.x) * 0.5 + 0.5) * U * 0.6, a + (b - a) * 0.4, 10, 3); }
      }
    }

    // ---------- everything standing in the room, back to front ----------
    const things = [];
    for (const c of cols) {
      if (c.side) continue;
      for (let y = c.n === null ? ry - 9 : c.n + 1; y < (c.so ?? ry + 4); y++) { const ch = cellAt(s, c.x + 0.5, y + 0.5); if (ch === "|" || ch === "b") things.push({ y: y + 0.5, draw: (d) => column(ch, sx(c.x), d) }); }
    }
    for (const pr of Object.values(s.props)) {
      const name = pr.kind === "urn" ? (pr.broken ? "urn_broken" : "urn") : (pr.open ? "chest_open" : "chest");
      things.push({ y: pr.y + 0.5, draw: (d) => pix(sprite(name), sx(pr.x + 0.5), depthY(d) - (pr.h || 0) * PX * depthK(d), 3 * depthK(d)) });
    }
    for (const it of s.items) if (!it.taken) things.push({ y: it.y, draw: (d) => pix(it.type === "staff" ? staffItem() : sprite(it.type), sx(it.x), depthY(d) - (24 + Math.sin(T * 3 + it.x) * 5 + (it.h || 0) * PX) * depthK(d), 2.6 * depthK(d)) });
    for (const e of s.enemies) if (e.alive && e.type !== "dragon" && e.type !== "mirror") things.push({ y: e.y, draw: (d) => creature(e, sx(e.x), d, T, p) });
    // other yous (madness): the same wizard, see-through, a little wrong
    for (const db of s.doubles || []) things.push({ y: db.y, draw: (d) => { g.save(); g.globalAlpha = db.kind === "echo" ? 0.5 : db.kind === "wander" ? 0.35 : 0.7; ghost(db, sx(db.x), depthY(d) - (db.h || 0) * PX, depthK(d), T); g.restore(); } });
    for (const bt of s.bats || []) if (bt.state !== "roost") things.push({ y: bt.y, draw: (d) => pix(batSprite(Math.floor(T * 14 + bt.x * 3), false), sx(bt.x), depthY(d) - Math.min(bt.h, 2.6) * PX * depthK(d), 1.1 * depthK(d)) });
    for (const sh of s.shots) things.push({ y: sh.y, draw: (d) => shot(sh, sx(sh.x), depthY(d) - (sh.h ?? 0.6) * PX * depthK(d), depthK(d)) });
    things.push({ y: p.y, draw: (d) => hero(s, sx(p.x), depthY(d) - (p.h || 0) * PX - Math.min(1, p.lev * 2) * 16 - hopH * depthK(d), depthK(d), T, dt) });
    things.sort((a, b) => a.y - b.y);
    for (const t of things) { const d = depth(t.y); if (d > -3 && d < 12) t.draw(d); }

    // ---------- your row's walls (the room's ends), in front of everything ----------
    for (const c of cols) {
      if (!c.side) continue;
      const x = sx(c.x);
      g.save(); g.beginPath(); g.rect(x - 0.5, 0, U + 1, VH);
      if (wallPat) { wallPat.setTransform(new DOMMatrix().translate(-camX, FLOOR).scale(0.5)); g.fillStyle = wallPat; } else g.fillStyle = PAL["5"];
      g.fill(); g.fillStyle = "rgba(14,10,22,.45)"; g.fill(); g.restore();
      const leftOpen = !cols.find((o) => o.x === c.x - 1)?.side, rightOpen = !cols.find((o) => o.x === c.x + 1)?.side;
      g.strokeStyle = INK; g.lineWidth = 5; g.beginPath();
      if (leftOpen) { g.moveTo(x, 0); g.lineTo(x, VH); } if (rightOpen) { g.moveTo(x + U, 0); g.lineTo(x + U, VH); } g.stroke();
      if (cellAt(s, c.x + 0.5, ry + 0.5) === "D" || cellAt(s, c.x + 0.5, ry + 0.5) === "G") piece(s.doors[`${c.x},${ry}`]?.open ? "doorway" : "door", x - 6, FLOOR - 220, U + 12, 220);
      if (cellAt(s, c.x + 0.5, ry + 0.5) === "T") { const lit = s.lit.has(`${c.x},${ry}`); torch(x + U / 2, FLOOR - 188, 1.2, lit); if (lit) { flame(x + U / 2, FLOOR - 186, 1.4, T, c.x); c.light = [x + U / 2, FLOOR - 196]; } }
    }
    // the wall to the south, close behind the camera: a low dark sill along the bottom
    for (const c of cols) if (!c.side && c.so !== null && c.so - camRow < 1.8) { g.fillStyle = "rgba(7,5,12,.85)"; g.fillRect(sx(c.x) - 0.5, VH - 46, U + 1, 46); g.fillStyle = "#3a2b55"; g.fillRect(sx(c.x) - 0.5, VH - 46, U + 1, 3); }

    // ---------- light: rooms are dark unless their torches burn; you carry a little light ----------
    const room = s.room, roomDark = room && !room.outdoor && !s.m.torches.some((t) => s.lit.has(`${t.x},${t.y}`) && t.x >= room.x0 - 1 && t.x <= room.x1 + 1 && t.y >= room.y0 - 1 && t.y <= room.y1 + 1);
    dg.globalCompositeOperation = "source-over"; dg.clearRect(0, 0, VW, VH);
    dg.fillStyle = roomDark ? "rgba(7,5,12,.8)" : "rgba(7,5,12,.34)"; dg.fillRect(0, 0, VW, VH);
    dg.globalCompositeOperation = "destination-out";
    const hole = (x, y, r, a = 1) => { const gr = dg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, "rgba(0,0,0,0)"); dg.fillStyle = gr; dg.fillRect(x - r, y - r, r * 2, r * 2); };
    const hx = sx(p.x), hy = depthY(depth(p.y)) - 40;
    hole(hx, hy, p.torch || p.cloakT > 0 ? 300 : 150, p.torch || p.cloakT > 0 ? 1 : 0.75);
    for (const c of cols) if (c.light) hole(c.light[0], c.light[1], 230, 0.95);
    for (const sh of s.shots) if (sh.mine) hole(sx(sh.x), depthY(depth(sh.y)) - 30, 90, 0.7);
    g.drawImage(dark, 0, 0, VW, VH);
    // green torchlight on top
    g.globalCompositeOperation = "lighter";
    for (const c of cols) if (c.light) { const gr = g.createRadialGradient(c.light[0], c.light[1], 0, c.light[0], c.light[1], 200); gr.addColorStop(0, "rgba(57,255,106,.16)"); gr.addColorStop(1, "rgba(57,255,106,0)"); g.fillStyle = gr; g.fillRect(c.light[0] - 200, c.light[1] - 200, 400, 400); }
    g.globalCompositeOperation = "source-over";
    // lightning, as it happened this frame
    for (const e of s.events) if (e.type === "bolt" && e.pts) bolts.push({ pts: e.pts.map(([x, y, h]) => [sx(x), depthY(depth(y)) - ((h ?? 0.7) * PX)]), t: 0.16 });
    for (const b of bolts) for (const [w, col] of [[6, INK], [3, theme.glow || PAL["9"]], [1, "#fff"]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); b.pts.forEach(([x, y], i) => (i ? g.lineTo(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 8) : g.moveTo(x, y))); g.stroke(); }
    bolts = bolts.filter((b) => (b.t -= dt) > 0);
    // a soft vignette
    const vg = g.createRadialGradient(VW / 2, VH / 2, VH * 0.4, VW / 2, VH / 2, VH * 0.95); vg.addColorStop(0, "rgba(7,5,12,0)"); vg.addColorStop(1, "rgba(7,5,12,.6)"); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  }

  // ---------- pieces ----------
  function piece(name, x, y, w, h, fallback) { if (ART[name]) g.drawImage(ART[name], x, y, w, h); else fallback?.(); }
  // a wall torch: a dark iron plate and bracket, and a black stick with a charred head (its tip at x, tipY)
  function torch(x, tipY, k, lit) {
    const len = 74 * k, by = tipY + len;
    g.fillStyle = INK; g.fillRect(x - 13 * k, by - 40 * k, 26 * k, 44 * k);                       // the plate
    g.fillStyle = "#2a2434"; g.fillRect(x - 10 * k, by - 37 * k, 20 * k, 2 * k);
    g.fillStyle = "#08060c"; g.beginPath(); g.moveTo(x - 4 * k, by); g.lineTo(x + 4 * k, by); g.lineTo(x + 6 * k, tipY + 10 * k); g.lineTo(x - 6 * k, tipY + 10 * k); g.closePath(); g.fill(); // the stick
    g.fillStyle = "#3a3346"; g.fillRect(x - 3 * k, tipY + 14 * k, 2 * k, len - 18 * k);            // a glint along it
    g.fillStyle = INK; g.fillRect(x - 11 * k, by - 26 * k, 22 * k, 7 * k);                       // the bracket ring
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
    if (ch === "|") { const h = 300 * k, w = U * 0.75 * k * 1.25; piece("pillar", x + U / 2 - w / 2, base - h, w, h, () => { g.fillStyle = PAL["6"]; g.fillRect(x + U / 2 - w / 4, base - h, w / 2, h); }); }
    else if (ART.bookcase) { const h = 150 * k, w = U * k; piece("bookcase", x + (U - w) / 2, base - h, w, h); } // the painted bookcase
    else { // a bookshelf against the wall
      const h = 130 * k, w = U * k; g.fillStyle = "#2f1e11"; g.fillRect(x + (U - w) / 2, base - h, w, h); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x + (U - w) / 2, base - h, w, h);
      for (let r = 0; r < 4; r++) for (let b = 0; b < 6; b++) { g.fillStyle = [PAL["3"], PAL["b"], PAL["6"], "#5a2a1a"][(r * 7 + b * 3) % 4]; g.fillRect(x + (U - w) / 2 + 4 + b * (w - 8) / 6, base - h + 6 + r * (h / 4), (w - 8) / 6 - 2, h / 4 - 10); }
    }
  }
  function pix(cv, x, footY, scale) { // a pixel sprite, standing with its feet at (x, footY)
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(cv, x - (cv.width * scale) / 2, footY - cv.height * scale, cv.width * scale, cv.height * scale); g.restore();
  }
  function creature(e, x, d, T, sp) {
    const k = depthK(d), foot = depthY(d) - ((e.h || 0) + (e.liftH || 0)) * PX * k;
    // the painted skeleton and wraith, when they've loaded
    // coming at you is coming south, out of the room toward the camera
    const front = (e.type === "skeleton" || e.type === "hollow") && towardYou(e, e.x, e.y + 40, sp.x, sp.y);
    const painted = e.type === "skeleton" && enemyArt("skeleton") ? ["skeleton", skeletonKey(e, e.state === "walk" ? e.t * 1.3 : 0, front), 1.75] : e.type === "hollow" && enemyArt("wraith") ? ["wraith", wraithKey(e, front), 2.2] : null;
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
    // a shadow on the floor under you
    g.fillStyle = "rgba(7,5,12,.55)"; g.beginPath(); g.ellipse(x, footY + (p.h || 0) * PX + Math.min(1, p.lev * 2) * 16, 22 * k, 6 * k, 0, 0, Math.PI * 2); g.fill();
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
