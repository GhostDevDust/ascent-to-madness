// The hero's story: a humble tree wizard in a warm storybook wood, tending his garden by the old oak he lives in.
// Then Morvane's pulse rolls over the hills. Under the willow lie his wife, Elowen, and their dog, Pip. The violet
// gets into the ground, and they climb out of it and come for him. He won't fight... until he has to. He sets them
// free in his own colour, kneels in the rain, and then gets up, and goes to the castle.
//
// Same rules as villain-cut.js: every frame is a pure function of t, drawn with the shared toolkit (cine.js),
// so it plays live in the game and exports as a Short or a 16:9 video (tools/export-film.mjs).
import { Px, RAMP, OUTLINE, hash } from "./painter.js";
import { rnd, srnd, clamp, ease, easeOut, lerp, memo, canvas, silhouette, draw, bolt, glow, ring, speedLines, sweep, fog, grass, dust, text, cover, makeFilm, loadArt, synth, VI } from "./cine.js";
import { wizardHD } from "./hd-wizard.js";
import { theme } from "./theme.js";

export const DURATION = 36.5;
const BONE = RAMP.bone, WOOD = RAMP.wood;
const HAIR = ["#140b09", "#2a1712", "#43261b", "#633926", "#85512f"]; // Elowen's auburn hair
const SPIRIT = "#fff3d6"; // what they are once they're free: warm light, not violet
const GOLD = "#ffd27a";
// his colour, as a 9-step effect ramp (dark -> white): whatever colour the player picked (green by default)
export const mine = () => [...theme.spell, "#ffffff"];

// ---------- the hero: a copy of each pose (wizardHD redraws one shared canvas) ----------
export function hero(o = {}) {
  const p = { dir: o.dir || "down", moving: !!o.walk, walk: o.walk || 0, melee: o.melee || 0, cast: o.cast || 0, aim: o.aim || { x: 1, y: 0 }, staffLv: 1 };
  const key = `hero:${theme.id}:${p.dir}:${p.moving ? Math.floor(p.walk * 0.9) % 4 : 0}:${p.melee.toFixed(2)}:${p.cast.toFixed(2)}:${p.aim.x.toFixed(1)},${p.aim.y.toFixed(1)}`;
  return memo(key, () => { const src = wizardHD(p), c = canvas(64, 64); c.getContext("2d").drawImage(src, 0, 0); return c; });
}
// eye positions on the 64x64 hero (facing down), for tears and the glow when he gets angry
const HERO_EYES = [[29.5, 21], [34.5, 21]];
// kneeling: the top of him, sunk into a pool of robe
export function kneel() {
  return memo(`kneel:${theme.id}`, () => {
    const src = hero({ dir: "down" }), c = canvas(64, 64), g = c.getContext("2d");
    g.fillStyle = RAMP.robe[3]; g.beginPath(); g.ellipse(32, 60, 17, 4.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = RAMP.robe[1]; g.fillRect(15, 60, 34, 1);
    g.drawImage(src, 0, 0, 64, 46, 0, 15, 64, 46); // head bowed a little lower: everything above the knees, shifted down
    return c;
  });
}

// ---------- Elowen, risen: long auburn hair, a torn pale dress, a wildflower still in her hair, violet eyes ----------
export function elowen(pose = "walk", frame = 0, freed = false) {
  const f = frame % 2;
  return memo(`elowen:${pose}:${f}:${freed}`, () => {
    const px = new Px(36, 56), reach = pose === "lunge" || pose === "grab";
    // hair behind, long and wind-tossed
    px.poly([[10, 8], [26, 8], [29, 34 + f], [24, 38], [12, 38], [7, 33 - f]], (x, y) => HAIR[1 + (hash(x, 2, 5) < 0.3 ? 1 : 0) + (y < 14 ? 1 : 0)], 0.5);
    // dress: pale, torn at the hem, earth-stained
    for (let y = 20; y <= 53; y++) {
      const k = (y - 20) / 33, hw = 5 + k * 7;
      for (let x = Math.floor(18 - hw); x <= Math.ceil(18 + hw); x++) {
        const nx = (x + 0.5 - 18) / hw; if (Math.abs(nx) > 1) continue;
        if (y > 47 && hash(x, y, 8) < 0.45) continue; // torn hem
        let col = Px.pick("bone", 1.5, 4.6, Px.light(nx, 0.1, Math.sqrt(1 - nx * nx)), x, y);
        if (hash(x >> 1, y >> 1, 9) < 0.12 + k * 0.2) col = "#3a2c22"; // grave dirt
        px.set(x, y, col, 1 + Math.sqrt(1 - nx * nx));
      }
    }
    // arms: hanging, or reaching out with clawed fingers
    for (const s of [-1, 1]) {
      const sx = 18 + s * 5, hx = reach ? 18 + s * 8 : 18 + s * 8, hy = reach ? 22 : 38;
      px.line(sx, 22, hx, hy, 2, (x, y) => (freed ? "#e8d8c8" : "#8a8098"), 2);
      if (reach) for (const d of [-1, 0, 1]) px.line(hx, hy, hx + s * 1.5 + d, hy - 3, 1, "#b8aec8", 2.2);
    }
    // face: grey-violet skin, sunken (or calm, once she's free)
    px.ellipse(18, 13, 5, 6, freed ? "skin" : "grey", freed ? 2 : 3, freed ? 5 : 6, 2);
    if (freed) { for (const x of [16, 20]) px.set(x, 13, RAMP.skin[1], 3); px.set(17, 16, RAMP.skin[1], 3); px.set(18, 16, RAMP.skin[1], 3); } // eyes closed, at peace
    else {
      for (const x of [15, 16, 20, 21]) px.set(x, 12, OUTLINE, 3); // hollow sockets (the glow is drawn on top)
      px.set(16, 13, VI[6], 3.2); px.set(20, 13, VI[6], 3.2);
      if (pose === "lunge") px.ellipse(18, 17, 1.6, 2.2, "grey", 0, 0.5, 3); // a shriek
      else px.set(18, 17, OUTLINE, 3);
    }
    // hair over the brow and down the sides of the face
    px.poly([[12, 6], [24, 6], [25, 11], [21, 9], [15, 9], [11, 12]], (x) => HAIR[2 + (x % 3 === 0 ? 1 : 0)], 3);
    px.poly([[11, 10], [13.5, 10], [13, 26], [10, 24]], HAIR[2], 3); px.poly([[22.5, 10], [25, 10], [26, 24], [23, 26]], HAIR[2], 3);
    // the wildflower he once put in her hair
    px.set(24, 8, "#f0a0c8", 3.5); px.set(25, 8, "#f8c8dc", 3.5); px.set(24, 7, "#f0a0c8", 3.5); px.set(25, 9, "#ffe08a", 3.6);
    px.outline(); px.creases(OUTLINE, 1.4);
    return px.canvas();
  });
}
// ---------- Pip, risen: a little dog's bones, the old red collar still on, violet eyes. Side view, facing right ----------
export function pip(pose = "run", frame = 0) {
  const f = frame % 4;
  return memo(`pip:${pose}:${f}`, () => {
    const px = new Px(34, 24), ph = f * Math.PI / 2, leap = pose === "lunge";
    const bone = (x0, y0, x1, y1, w = 1.4) => px.line(x0, y0, x1, y1, w, (x, y, k) => Px.pick("bone", 2, 5.2, 0.5 + 0.4 * Math.sin(k * Math.PI), x, y), 1);
    bone(7, 11, 22, 10 + (leap ? -1 : 0), 1.6); // spine
    for (let i = 0; i < 5; i++) bone(12 + i * 2, 10.5, 11.5 + i * 2, 15 - Math.abs(i - 2) * 0.4, 1); // ribs
    bone(7, 11, 2, leap ? 9 : 7 + Math.sin(ph) * 1.5, 1); // tail
    const legs = leap ? [[9, 17, 4, 13], [11, 17, 6, 15], [20, 15, 27, 12], [22, 15, 29, 14]] : [[9, 19, 9 + Math.sin(ph) * 3, 22], [11, 19, 11 - Math.sin(ph) * 3, 22], [20, 19, 20 - Math.sin(ph) * 3, 22], [22, 19, 22 + Math.sin(ph) * 3, 22]];
    for (const [x0, , x1, y1] of legs) bone(x0, 12, x1, y1, 1.2);
    // skull: snout forward, ears gone
    px.ellipse(25, 8 + (leap ? -1 : 0), 4, 3.4, "bone", 2, 5.4, 2); px.poly([[27, 7], [33, 8.5], [33, 10.5], [27, 11]], (x, y) => Px.pick("bone", 2, 5, 0.6, x, y), 2.1);
    px.set(26, 7 + (leap ? -1 : 0), OUTLINE, 3); px.set(27, 7 + (leap ? -1 : 0), VI[6], 3.1); // the socket, lit
    if (leap || pose === "growl") for (let x = 28; x <= 32; x += 2) px.set(x, 11, BONE[5], 3); // teeth bared
    // the collar
    px.line(21, 9, 22, 13, 1.6, "#b8332e", 3); px.set(22, 14, GOLD, 3.2);
    px.outline();
    return px.canvas();
  });
}

// Pip as he was: a scruffy little terrier sitting between them, seen from behind against the sunset
function pipAlive() {
  return memo("pipAlive", () => {
    const px = new Px(16, 16), dark = "#1c130d";
    px.ellipse(8, 11, 4.5, 4, "wood", 0, 0.5, 1, () => dark); px.ellipse(8, 5.5, 3, 3, "wood", 0, 0.5, 2, () => dark);
    px.poly([[5, 4], [6.5, 0.5], [7.5, 4]], dark, 3); px.poly([[8.5, 4], [9.5, 0.5], [11, 4]], dark, 3); // ears up
    px.line(12, 13, 15, 9, 1.2, dark, 1); // tail
    const cv = px.canvas(), g = cv.getContext("2d"), d = g.getImageData(0, 0, 16, 16), a = d.data;
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) { const i = (y * 16 + x) * 4; if (a[i + 3]) { a[i] = 0xff; a[i + 1] = 0xcf; a[i + 2] = 0x8a; break; } } // sun on the top edge
    g.putImageData(d, 0, 0); return cv;
  });
}

// ---------- the garden, the graves ----------
function flower(g, x, y, s, wilt, hue) { // a stem and a bloom; wilt 0..1 bends it over and drains the colour
  const a = -Math.PI / 2 + wilt * 1.9, len = 6 * s, tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len;
  g.strokeStyle = wilt > 0.5 ? "#3d3a2a" : "#3f7a35"; g.lineWidth = Math.max(1, s * 0.6); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - len * 0.6, tx, ty); g.stroke();
  const live = ["#f0a0c8", "#ffe08a", "#f8f4ff", "#a8c8ff"][hue % 4];
  g.fillStyle = wilt > 0.6 ? "#4a3f55" : live; g.fillRect(Math.round(tx - s), Math.round(ty - s), Math.round(2 * s), Math.round(2 * s));
  if (wilt < 0.6) { g.fillStyle = "#ffffff"; g.globalAlpha = 0.6; g.fillRect(Math.round(tx - s * 0.5), Math.round(ty - s * 0.5), Math.max(1, Math.round(s * 0.6)), Math.max(1, Math.round(s * 0.6))); g.globalAlpha = 1; }
}
export function graves(g, cx, gy, s, t, corrupt, open = [0, 0]) { // Elowen's wooden cross and Pip's little stone, with flowers round them
  const ex = cx - 26 * s, px0 = cx + 24 * s;
  // the mounds (they crack and heave as they open)
  for (const [x, w, o] of [[ex, 20, open[0]], [px0, 12, open[1]]]) {
    g.fillStyle = "#2c2118"; g.beginPath(); g.ellipse(x, gy, w * s, 4 * s, 0, Math.PI, 0); g.fill();
    if (corrupt > 0) for (let i = 0; i < 5; i++) { g.strokeStyle = VI[5]; g.globalAlpha = corrupt * (0.5 + 0.5 * Math.sin(t * 6 + i)); g.lineWidth = 1; g.beginPath(); g.moveTo(x + srnd(i, 200 + w) * w * s * 0.8, gy); g.lineTo(x + srnd(i, 201 + w) * w * s * 0.5, gy - 3 * s * rnd(i, 202)); g.stroke(); }
    g.globalAlpha = 1;
    if (o > 0) { glow(g, x, gy - 2 * s, w * s * 1.4, VI[4], o); g.fillStyle = "#0d0812"; g.beginPath(); g.ellipse(x, gy - s, w * s * 0.6 * o, 2.5 * s * o, 0, 0, Math.PI * 2); g.fill(); }
  }
  // Elowen's cross
  const cw = WOOD[3], cd = WOOD[1];
  g.fillStyle = cd; g.fillRect(ex - 2.5 * s, gy - 30 * s, 5 * s, 30 * s); g.fillRect(ex - 12 * s, gy - 24 * s, 24 * s, 5 * s);
  g.fillStyle = cw; g.fillRect(ex - 2 * s, gy - 30 * s, 4 * s, 29 * s); g.fillRect(ex - 11.5 * s, gy - 23.5 * s, 23 * s, 4 * s);
  text(g, "ELOWEN", ex, gy - 21.5 * s, Math.max(7, Math.round(3.4 * s)), { col: [WOOD[0], WOOD[0]], weight: "bold" });
  // Pip's stone, with his old collar hung on it... until he needs it again
  g.fillStyle = "#5e5e6e"; g.beginPath(); g.ellipse(px0, gy - 6 * s, 7 * s, 8 * s, 0, Math.PI, 0); g.fill(); g.fillRect(px0 - 7 * s, gy - 6 * s, 14 * s, 6 * s);
  g.fillStyle = "#7c7c8c"; g.fillRect(px0 - 6 * s, gy - 11 * s, 2 * s, 9 * s);
  text(g, "PIP", px0, gy - 7 * s, Math.max(7, Math.round(3.2 * s)), { col: ["#22222a", "#22222a"] });
  if (open[1] <= 0) { g.strokeStyle = "#b8332e"; g.lineWidth = Math.max(1, 1.2 * s); g.beginPath(); g.arc(px0, gy - 13 * s, 4 * s, 0.2, Math.PI - 0.2); g.stroke(); g.fillStyle = GOLD; g.fillRect(px0 - s, gy - 10 * s, 2 * s, 2 * s); }
  // wildflowers, wilting as the violet gets in
  for (let i = 0; i < 18; i++) { const fx = cx + srnd(i, 210) * 50 * s, fy = gy + rnd(i, 211) * 6 * s; flower(g, fx, fy, Math.max(1, s * 0.7), clamp(corrupt * 1.3 - rnd(i, 212) * 0.3), i); }
}
export function tint(g, W, H, k, col = "#2a0a4a") { // the warm wood going cold and violet
  if (k <= 0) return;
  g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = clamp(k); g.fillStyle = "#5b4a8a"; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over"; g.globalAlpha = clamp(k * 0.45); g.fillStyle = col; g.fillRect(0, 0, W, H); g.restore();
}
function fireflies(g, W, H, t, n, a) { for (let i = 0; i < n; i++) { const x = (rnd(i, 220) * W + Math.sin(t * 0.7 + i) * 14) % W, y = H * (0.35 + rnd(i, 221) * 0.55) + Math.cos(t * 0.9 + i * 2) * 8, on = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7); glow(g, x, y, 4, GOLD, a * on); } }
function rain(g, W, H, t, a) { g.save(); g.globalAlpha = a; g.strokeStyle = "#9a9ab8"; g.lineWidth = 1; for (let i = 0; i < 120; i++) { const x = (rnd(i, 230) * W * 1.2 + t * 60) % (W * 1.2) - W * 0.1, y = (rnd(i, 231) * H + t * 420) % H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 9); g.stroke(); } g.restore(); }
function sub(g, W, H, str, a, size = 12, col = ["#f4ecd8", "#d8ccb4"]) { // spoken lines, on a dark band
  if (a <= 0) return;
  const y = H * (H > W ? 0.3 : 0.86); // Shorts: up in the clear band, above the action
  g.save(); g.globalAlpha = 0.6 * clamp(a); g.fillStyle = "#05030a"; g.fillRect(0, Math.round(y - size), W, Math.round(size * 2)); g.restore();
  text(g, str, W / 2, y, size, { col, alpha: a, weight: "italic", spacing: 1 });
}
function heroAura(g, x, y, s, t, a) { // his power answering him: flames and a flickering rim in his colour
  const M = mine();
  for (let i = 0; i < 30; i++) { const life = (t * 1.8 + rnd(i, 240)) % 1; glow(g, x + srnd(i, 241) * 14 * s, y - life * 60 * s, (1 - life) * 9 * s, M[4], a * 0.55 * (1 - life)); }
}

// ---------- the shots ----------
const S = (V, a, b) => (V ? a : b);
const SHOTS = [
  // 1. Brackenhollow: evening in the storybook wood. He coaxes a flower out of the soil
  [0, 4.0, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.home, W, H, 0.5, 0.5, 1.12 - k * 0.08, (0.5 - k) * 10);
    fireflies(g, W, H, t, 26, 0.8);
    const s = S(V, 3, 2), x = W * S(V, 0.36, 0.3), gy = H * S(V, 0.66, 0.95);
    draw(g, hero({ dir: "right", cast: 0.2, aim: { x: 0.6, y: 0.8 } }), x, gy, s);
    const fx = x + 22 * s, grow = easeOut(clamp((lt - 1.0) / 1.6));
    g.strokeStyle = "#3f7a35"; g.lineWidth = Math.max(1, s * 0.7); g.beginPath(); g.moveTo(fx, gy - 2); g.lineTo(fx, gy - 2 - grow * 9 * s); g.stroke();
    if (grow > 0.7) { const b = (grow - 0.7) / 0.3; g.fillStyle = "#f0a0c8"; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.fillRect(Math.round(fx + dx * b * 1.6 * s - s * 0.8), Math.round(gy - 2 - 9 * s + dy * b * 1.6 * s - s * 0.8), Math.round(1.6 * s), Math.round(1.6 * s)); g.fillStyle = GOLD; g.fillRect(Math.round(fx - s * 0.7), Math.round(gy - 2 - 9 * s - s * 0.7), Math.round(1.4 * s), Math.round(1.4 * s)); }
    for (let i = 0; i < 10; i++) { const life = (lt * 1.5 + rnd(i, 250)) % 1; if (lt > 0.6 && lt < 2.8) glow(g, fx + srnd(i, 251) * 6 * s, gy - life * 14 * s, 3, mine()[5], 1 - life); }
    text(g, "BRACKENHOLLOW", W / 2, H * S(V, 0.18, 0.12), 12, { spacing: 3, col: ["#fff3d6", "#e8c890"], alpha: clamp((lt - 0.4) * 2) * clamp((3.7 - lt) * 3) });
    text(g, "at the edge of the vale", W / 2, H * S(V, 0.18, 0.12) + 15, 9, { col: ["#e8dcc0", "#c8b898"], alpha: clamp((lt - 0.9) * 2) * clamp((3.7 - lt) * 3), weight: "italic" });
  }],
  // 2. close: he smiles at it... and the horizon flashes violet. The birds go up. The music stops
  [4.0, 5.6, (g, W, H, t, lt, k, A) => {
    const V = H > W, boom = lt - 0.9;
    cover(g, A.home, W, H, 0.5, 0.35, 1.6);
    if (boom > -0.1) { glow(g, W * 0.8, H * 0.1, W * (0.4 + Math.max(0, boom)), VI[6], boom < 0 ? (boom + 0.1) * 8 : Math.exp(-boom * 1.5)); tint(g, W, H, clamp(boom * 0.8) * 0.4); }
    for (let i = 0; i < 24; i++) if (boom > 0) { const bx = W * (0.1 + rnd(i, 260) * 0.8) + boom * 60 * srnd(i, 261), by = H * (0.3 + rnd(i, 262) * 0.2) - boom * (90 + rnd(i, 263) * 80); g.fillStyle = "#0d0a14"; const wing = Math.sin(t * 30 + i) > 0 ? 1 : 0; g.fillRect(Math.round(bx - 2), Math.round(by), 5, 1); g.fillRect(Math.round(bx - 2 + wing * 3), Math.round(by - 1), 1, 1); }
    const s = S(V, 10, 8), x = W / 2, y = H * 0.42 + 44 * s;
    draw(g, hero({ dir: "down" }), x, y, s);
    const ey = y - (64 - 21) * s;
    if (boom < 0) { g.fillStyle = RAMP.skin[1]; g.fillRect(x - 2 * s, ey + 4 * s, 4 * s, s); g.fillRect(x - 3 * s, ey + 3 * s, s, s); g.fillRect(x + 2 * s, ey + 3 * s, s, s); } // a small smile
    else for (const [ex] of HERO_EYES) { g.fillStyle = "#ffffff"; g.fillRect(Math.round(x + (ex - 32.5) * s), Math.round(ey - s * 0.5), s, s); } // eyes wide
  }],
  // 3. the pulse rolls through the wood: leaves torn loose, the lanterns gutter, the gold drains away
  [5.6, 7.6, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.home, W, H, 0.5, 0.5, 1.05);
    tint(g, W, H, 0.35 + k * 0.5);
    ring(g, W * 0.9, H * 0.2, lt * W * 1.4, lt * W * 0.5, 4, VI[6], 1 - lt * 0.45); ring(g, W * 0.9, H * 0.2, lt * W * 1.1, lt * W * 0.4, 2, VI[7], 0.8 - lt * 0.4);
    for (let i = 0; i < 70; i++) { const x = ((rnd(i, 270) * W) - lt * (200 + rnd(i, 271) * 200) + W * 2) % W, y = rnd(i, 272) * H + Math.sin(t * 6 + i) * 6; g.fillStyle = ["#c8762e", "#e8a040", "#7a5a20", "#9a3a1e"][i % 4]; g.fillRect(Math.round(x), Math.round(y), 2, 1 + (i % 2)); }
    const s = S(V, 3, 2), x = W * S(V, 0.5, 0.42), gy = H * S(V, 0.66, 0.95);
    draw(g, hero({ dir: lt < 0.9 ? "down" : "left" }), x, gy, s);
    fog(g, W, H, t, H * 0.6, 0.5, lt);
  }],
  // 4. under the willow: Elowen and Pip. The violet seeps into their graves; the flowers wilt.
  //    For a heartbeat he's somewhere else: a golden evening, the two of them in the long grass
  [7.6, 10.4, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    if (lt > 1.35 && lt < 2.25) { // the memory
      const mk = (lt - 1.35) / 0.9;
      g.save(); g.filter = "sepia(.45) brightness(1.08) saturate(1.2)"; cover(g, A.memory, W, H, 0.5, 0.5, 1.05 + mk * 0.05); g.restore();
      draw(g, pipAlive(), W * S(V, 0.6, 0.41), H * S(V, 0.93, 0.92), S(V, 2, 1.5));
      glow(g, W * 0.5, H * 0.4, Math.max(W, H) * 0.6, GOLD, 0.25);
      g.fillStyle = "#fff8e8"; g.globalAlpha = clamp(1 - mk * 5) * 0.8 + clamp((mk - 0.85) * 6) * 0.9; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      return;
    }
    cover(g, A.graves, W, H, 0.5, 0.55, 1.15 + k * 0.1);
    tint(g, W, H, 0.6 + k * 0.25);
    const s = S(V, 3.4, 2.4), cx = W / 2, gy = H * S(V, 0.62, 0.9);
    graves(g, cx, gy, s, t, clamp(lt / 2.4), [0, 0]);
    for (let i = 0; i < 26; i++) { const life = clamp((lt - rnd(i, 280) * 1.2) / 0.9); if (life <= 0 || life >= 1) continue; glow(g, lerp(rnd(i, 281) * W, cx + srnd(i, 282) * 40 * s, life), lerp(-10, gy, easeOut(life)), 4, VI[5], 1 - life * 0.5); } // tendrils pouring into the ground
  }],
  // 5. the earth breaks. A hand. Then the little dog digs its way out, and she stands up
  [10.4, 13.6, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.graves, W, H, 0.5, 0.55, 1.25); tint(g, W, H, 0.9);
    const s = S(V, 3.4, 2.4), cx = W / 2, gy = H * S(V, 0.62, 0.9), ex = cx - 26 * s, px0 = cx + 24 * s;
    const o1 = clamp((lt - 0.4) * 2), o2 = clamp((lt - 1.1) * 2);
    graves(g, cx, gy, s, t, 1, [o1, o2]);
    const rise = easeOut(clamp((lt - 0.4) / 1.6)), dogUp = easeOut(clamp((lt - 1.1) / 0.6));
    g.save(); g.beginPath(); g.rect(0, 0, W, gy - 1); g.clip();
    draw(g, elowen(rise > 0.95 ? "lunge" : "walk", 0), ex + 8 * s, gy + (1 - rise) * 58 * s, s * 0.95);
    draw(g, pip(dogUp > 0.95 ? "growl" : "run", 0), px0, gy + (1 - dogUp) * 26 * s, s * 0.95, true);
    g.restore();
    if (lt > 1.9) { eyesGlowV(g, ex + 8 * s - 2 * s, gy - 43 * s * 0.95, s, clamp((lt - 1.9) * 4), clamp(2.6 - lt)); eyesGlowV(g, ex + 8 * s + 2 * s, gy - 43 * s * 0.95, s, clamp((lt - 1.9) * 4), clamp(2.6 - lt)); }
    if (lt > 1.6) eyesGlowV(g, px0 - 9.5 * s * 0.95, gy - 17 * s * 0.95, s * 0.8, clamp((lt - 1.6) * 4), clamp(2.2 - lt));
    dust(g, ex, gy, clamp((lt - 0.4) * 1.2), 40, 30 * s, ["#3a2c22", "#5a4433", VI[4]], 0.9);
    dust(g, px0, gy, clamp((lt - 1.1) * 1.4), 30, 20 * s, ["#3a2c22", "#5a4433", VI[4]], 0.9);
    // him, at the edge of the frame, stepping back
    draw(g, hero({ dir: "left" }), W * S(V, 0.9, 0.88) + lt * 4, H * S(V, 0.84, 1.02), S(V, 2.6, 1.8));
    sub(g, W, H, "...Elowen?", clamp((lt - 2.3) * 3) * clamp((3.2 - lt) * 4));
  }],
  // 6. they come for him. Pip first: a leap, the staff up to block. Then her, shrieking. He won't strike back
  [13.6, 16.6, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.graves, W, H, 0.3, 0.6, 1.4); tint(g, W, H, 0.95);
    const s = S(V, 3, 2.2), gy = H * S(V, 0.66, 0.95), hx = W * S(V, 0.62, 0.62) + Math.min(lt, 0.5) * 30 * (lt > 0.35 ? 1 : 0) + Math.max(0, lt - 1.4) * 12;
    const block = lt > 0.3 && lt < 0.9;
    draw(g, hero({ dir: "left", melee: block ? 0.24 : 0, aim: { x: -1, y: -0.3 } }), hx, gy, s);
    if (lt < 0.95) { // Pip's leap
      const jk = clamp(lt / 0.35), dx = lerp(W * 0.05, hx - 22 * s, jk), dy = gy - Math.sin(jk * Math.PI * 0.7) * 30 * s - (lt > 0.35 ? -((lt - 0.35) * 200) : 0);
      draw(g, pip("lunge", 0), lt > 0.35 ? dx - (lt - 0.35) * 260 : dx, Math.min(gy, dy), s * 0.9);
      if (lt < 0.35) speedLines(g, W, H, hx, gy - 30 * s, t, 40, 0.35);
    }
    if (lt > 0.33 && lt < 0.45) ring(g, hx - 16 * s, gy - 34 * s, (lt - 0.33) * 300, (lt - 0.33) * 300, 3, mine()[6], 1);
    // Elowen: closing in, then the shriek and the lunge
    const ek = clamp((lt - 1.0) / 1.6), ex = lerp(W * S(V, 0.0, 0.1), hx - 26 * s, easeOut(ek));
    draw(g, elowen(lt > 1.8 ? "lunge" : "walk", Math.floor(t * 6)), ex, gy, s * 0.95);
    if (lt > 1.8 && lt < 2.4) { for (let i = 0; i < 4; i++) ring(g, ex, gy - 40 * s, (lt - 1.8 + i * 0.08) * 160, (lt - 1.8 + i * 0.08) * 160, 1, VI[6], 0.6 - (lt - 1.8)); }
    sub(g, W, H, "Pip — no!", clamp((lt - 0.5) * 4) * clamp((1.5 - lt) * 4));
  }],
  // 7. her hands on his staff, her face an inch from his. Violet eyes where hers used to be. "Forgive me."
  [16.6, 19.2, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    g.fillStyle = "#0b0712"; g.fillRect(0, 0, W, H); glow(g, W / 2, H / 2, Math.max(W, H) * 0.6, VI[2], 0.6);
    const s = S(V, 6, 5), y = H * S(V, 0.95, 1.5);
    draw(g, elowen("grab", 0), W * 0.3 - lt * 2, y + 10 * s, s * 1.05);
    eyesGlowV(g, W * 0.3 - lt * 2 - 2 * s * 1.05, y + 10 * s - 43 * s * 1.05, s * 0.6, 1, 0.2); eyesGlowV(g, W * 0.3 - lt * 2 + 2 * s * 1.05, y + 10 * s - 43 * s * 1.05, s * 0.6, 1, 0.2);
    const hx = W * 0.74 + lt * 2, h = hero({ dir: "left" });
    draw(g, h, hx, y, s);
    if (lt > 0.9) { g.fillStyle = "#a8d0ff"; const tx = hx + (29 - 32) * s, ty = y - (64 - 22) * s + (lt - 0.9) * 10 * s; g.fillRect(Math.round(tx), Math.round(ty), Math.max(1, s * 0.6), Math.max(1, s)); } // a tear
    if (lt > 2.0) { const M = mine(); glow(g, hx - 20 * s, y - 30 * s, (lt - 2.0) * 160, M[5], (lt - 2.0) * 1.4); }
    sub(g, W, H, "Forgive me.", clamp((lt - 1.1) * 3) * clamp((2.4 - lt) * 5));
  }],
  // 8. he lets go of holding back. A burst of his own light throws her clear; Pip leaps once more and the staff
  //    sweeps him into light; a beam finds her, the violet goes out of her eyes, and she's at peace, and gone
  [19.2, 23.0, (g, W, H, t, lt, k, A) => {
    const V = H > W, M = mine();
    cover(g, A.graves, W, H, 0.5, 0.6, 1.2); tint(g, W, H, 0.9 - clamp(lt - 2.5) * 0.4);
    const s = S(V, 3, 2.2), gy = H * S(V, 0.66, 0.95), hx = W * S(V, 0.68, 0.64);
    heroAura(g, hx, gy, s, t, 1);
    const beam = lt > 1.5 && lt < 2.6;
    draw(g, hero({ dir: "left", melee: lt > 0.7 && lt < 1.1 ? 0.3 - (lt - 0.7) * 0.7 : 0, cast: beam ? 0.2 : 0, aim: { x: -1, y: -0.1 } }), hx, gy, s);
    if (lt < 0.5) { ring(g, hx - 10 * s, gy - 30 * s, lt * 400, lt * 300, 5, M[6], 1 - lt * 2); ring(g, hx - 10 * s, gy - 30 * s, lt * 300, lt * 220, 2, "#ffffff", 1 - lt * 2); }
    // Pip: one more leap, and the staff
    if (lt > 0.4 && lt < 1.6) {
      const jk = clamp((lt - 0.4) / 0.4), dx = lerp(W * 0.1, hx - 20 * s, jk), dy = gy - Math.sin(jk * Math.PI * 0.7) * 34 * s;
      if (lt < 0.85) draw(g, pip("lunge", 0), dx, dy, s * 0.9);
      if (lt > 0.7 && lt < 1.0) sweep(g, hx, gy - 36 * s, 26 * s, -0.4, -Math.PI + 0.3 - (lt - 0.7) * 2, 6 * s, 0.9);
      if (lt > 0.85) { const e = lt - 0.85; dust(g, hx - 20 * s, gy - 34 * s, clamp(e * 1.4), 70, 50 * s, [SPIRIT, GOLD, M[6]], 1); glow(g, hx - 20 * s, gy - 34 * s - e * 40, 10 * s, SPIRIT, 1 - e); }
    }
    // Elowen: thrown back, then the beam; the violet leaves her, she's herself, and she goes to light
    const ex = W * S(V, 0.18, 0.24), freeK = clamp((lt - 2.2) / 0.5), gone = clamp((lt - 2.8) / 0.9);
    if (gone < 1) {
      g.save(); g.globalAlpha = 1 - gone;
      if (freeK > 0.3) glow(g, ex, gy - 30 * s, 40 * s, SPIRIT, 0.6 * (1 - gone));
      draw(g, freeK > 0.3 ? elowen("walk", 0, true) : elowen("lunge", 0), ex, gy - gone * 20, s * 0.95);
      if (freeK > 0.3 && freeK < 0.55) { g.globalAlpha = (1 - gone) * (0.55 - freeK) * 4; draw(g, silhouette(elowen("walk", 0, true), "#ffffff"), ex, gy, s * 0.95); g.globalAlpha = 1 - gone; }
      g.restore();
      if (freeK < 0.3) { eyesGlowV(g, ex - 2 * s, gy - 43 * s * 0.95, s * 0.8, 1, 0); eyesGlowV(g, ex + 2 * s, gy - 43 * s * 0.95, s * 0.8, 1, 0); }
    }
    if (gone > 0) dust(g, ex, gy - 30 * s, gone, 90, 40 * s, [SPIRIT, GOLD, "#ffffff"], 1);
    if (beam) { g.save(); g.globalCompositeOperation = "lighter"; const by = gy - 34 * s, bw = (6 + Math.sin(t * 40) * 1.5) * s; g.fillStyle = M[5]; g.globalAlpha = 0.6; g.fillRect(ex, by - bw, hx - 12 * s - ex, bw * 2); g.fillStyle = "#ffffff"; g.globalAlpha = 0.9; g.fillRect(ex, by - bw * 0.35, hx - 12 * s - ex, bw * 0.7); g.restore(); glow(g, ex, by, 26 * s, M[6], 1); }
  }],
  // 9. rain. He kneels between the two graves. Two little lights circle him once, and rise
  [23.0, 27.0, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.graves, W, H, 0.5, 0.55, 1.2 + k * 0.08); tint(g, W, H, 0.85);
    const s = S(V, 3.4, 2.4), cx = W / 2, gy = H * S(V, 0.62, 0.9);
    graves(g, cx, gy, s, t, 0.6, [1, 1]);
    draw(g, kneel(), cx, gy + 6 * s, s * 1.15);
    for (const [i, r, sz] of [[0, 22, 7], [1, 14, 4]]) { // her light, and his
      const a = lt * 2.2 + i * Math.PI, rise = clamp((lt - 1.6) / 2.2), wx = cx + Math.cos(a) * r * s * (1 - rise * 0.5), wy = gy - 26 * s + Math.sin(a) * 6 * s - rise * H * 0.7;
      glow(g, wx, wy, sz * s * 1.6, SPIRIT, 0.8); glow(g, wx, wy, sz * s * 0.5, "#ffffff", 1);
    }
    rain(g, W, H, t, 0.45);
  }],
  // 10. his hand tightens on the staff. His eyes open, burning. The ground answers. "Morvane."
  [27.0, 31.0, (g, W, H, t, lt, k, A) => {
    const V = H > W, M = mine();
    cover(g, A.graves, W, H, 0.5, 0.5, 1.5); tint(g, W, H, 0.95);
    g.fillStyle = "rgba(5,3,10,.45)"; g.fillRect(0, 0, W, H);
    const power = clamp((lt - 1.0) / 1.5), s = S(V, 9, 7) - power * 3, x = W / 2, y = H * 0.44 + 44 * s;
    for (let i = 0; i < 9; i++) if (power > 0) { g.strokeStyle = M[5]; g.globalAlpha = power; g.lineWidth = 1.5; g.beginPath(); let px0 = x, py0 = H * 0.98; g.moveTo(px0, py0); for (let j = 0; j < 6; j++) { px0 += srnd(i * 7 + j, 290) * 14 + (i - 4) * 6; py0 -= rnd(i * 7 + j, 291) * 5; g.lineTo(px0, py0); } g.stroke(); } // the ground cracking with his light
    g.globalAlpha = 1;
    heroAura(g, x, y, s, t, power * 1.4);
    for (let i = 0; i < 20; i++) if (power > 0) { const life = (t * 0.6 + rnd(i, 292)) % 1; g.fillStyle = "#2a2230"; const rx = x + srnd(i, 293) * W * 0.45, ry = H - life * H * 0.9; g.fillRect(Math.round(rx), Math.round(ry), 3, 2); } // stones lifting
    draw(g, hero({ dir: "down" }), x, y, s);
    const ey = y - (64 - 21) * s;
    if (lt > 0.9) for (const [ex] of HERO_EYES) { const X = x + (ex - 32) * s, k2 = clamp((lt - 0.9) * 5); glow(g, X, ey, 5 * s * k2, M[5], k2); g.fillStyle = "#ffffff"; g.fillRect(Math.round(X - s * 0.5), Math.round(ey - s * 0.5), Math.round(s), Math.round(s)); }
    if (lt > 1.2) for (let i = 0; i < 3; i++) if (Math.floor(t * 8 + i) % 5 === 0) bolt(g, x + srnd(i + Math.floor(t * 8), 294) * W * 0.4, -10, x + srnd(i, 295) * 30, y - 30 * s, i + Math.floor(t * 20), 1, 0.8);
    if (lt > 2.6) { const sc = 1 + Math.max(0, 0.12 - (lt - 2.6)) * 10; text(g, "MORVANE.", W / 2, H * S(V, 0.22, 0.2), S(V, 24, 32), { scale: sc, glow: M[4], col: [M[7], M[5]], spacing: 3, alpha: clamp((4.0 - lt) * 4) }); }
  }],
  // 11. the road out of the wood. He walks toward the castle under the violet storm, burning with his own colour
  [31.0, DURATION, (g, W, H, t, lt, k, A) => {
    const V = H > W, M = mine();
    cover(g, A.road, W, H, 0.5, 0.5, 1.15 - k * 0.1);
    for (const ts of [31.7, 33.1, 34.6]) if (t > ts && t < ts + 0.12) { g.fillStyle = VI[5]; g.globalAlpha = 0.25; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    const s = S(V, 3.4, 2.6) - k * 0.8, x = W / 2, y = H * S(V, 0.7, 1.0) - k * 14;
    heroAura(g, x, y, s, t, 0.6);
    draw(g, hero({ dir: "up", walk: t * 9 }), x, y, s);
    for (let i = 0; i < 40; i++) { g.fillStyle = "#9a9aa8"; g.globalAlpha = 0.4; g.fillRect((rnd(i, 300) * W + t * 140) % W, (rnd(i, 301) * H + t * 20) % H, 2, 1); }
    g.globalAlpha = 1;
    const tl = t - 33.4;
    if (tl > 0) {
      const sc = 1 + Math.max(0, 0.1 - tl) * 12, al = clamp((DURATION - t) * 2);
      text(g, "ASCENT", W / 2, H * S(V, 0.25, 0.3) - S(V, 20, 16), S(V, 36, 34), { scale: sc, glow: M[4], col: [M[7], M[5]], spacing: S(V, 4, 6), alpha: al });
      text(g, "TO MADNESS", W / 2, H * S(V, 0.25, 0.3) + S(V, 15, 15), S(V, 23, 28), { scale: sc, glow: M[4], col: [M[7], M[5]], spacing: S(V, 3, 5), alpha: al });
      text(g, "the last wizard of the Order", W / 2, H * S(V, 0.25, 0.3) + S(V, 50, 44), 10, { col: ["#e4e4ec", "#9a9aa8"], alpha: clamp((tl - 0.7) * 2) * al, weight: "italic" });
    }
  }],
];
function eyesGlowV(g, x, y, r, a, streak = 0) { // violet eyes on the risen
  glow(g, x, y, r * 3, VI[4], a * 0.6); glow(g, x, y, r * 1.4, VI[6], a);
  if (streak > 0) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = streak; g.fillStyle = VI[6]; g.fillRect(x - r * 8 * streak, y - 0.5, r * 16 * streak, 1); g.restore(); }
}

const FILM = {
  duration: DURATION, shots: SHOTS,
  hits: { 4.9: [4, VI[6], 0.5], 5.6: [3, VI[5], 0.3], 10.8: [4, null, 0], 11.5: [3, null, 0], 12.3: [2, VI[6], 0.3], 13.95: [7, "#ffffff", 0.8], 15.4: [5, VI[6], 0.4],
    19.2: [9, "#ffffff", 0.9], 19.9: [6, "#ffffff", 0.7], 20.7: [7, "#ffffff", 0.6], 21.4: [4, "#fff3d6", 0.5], 28.0: [3, null, 0], 29.6: [8, "#ffffff", 0.7], 33.4: [6, null, 0] },
  impacts: [[13.95, 0.07], [19.2, 0.1], [19.95, 0.06], [20.7, 0.08]],
  shake: (t) => (t > 28 && t < 29.6 ? (t - 28) * 2 : 0),
};
export function createHeroCut(W, H, assets) { FILM.palette = mine(); return makeFilm(FILM, W, H, assets); }
export const loadHeroAssets = (base = "", vertical = false) => loadArt(`${base}art/hero/`, ["home", "graves", "memory", "road"], vertical);

// ---------- the sound: a music box and birdsong; the boom; dread; a fight; a piano in the rain; drums; the road ----------
export function scheduleHeroAudio(ac, out, at = 0, from = 0) {
  const x = synth(ac, out, at, from), { tone, noise, pad, hz, boom, whoosh, hit, crack, pluck, chirp } = x;
  // 1-2: a little music-box tune in C, under birdsong, cut dead by the boom
  const tune = [72, 76, 79, 76, 77, 74, 71, 74, 72, 76, 79, 84, 83, 79, 77, 74];
  tune.forEach((m, i) => { const t = 0.2 + i * 0.3; if (t < 4.85) pluck(t, m, 0.09, 1.1); });
  [48, 55, 52, 53].forEach((m, i) => { const t = 0.2 + i * 1.2; if (t < 4.85) pad(t, Math.min(1.3, 4.85 - t), [hz(m), hz(m + 7)], 0.02, 900, "triangle"); });
  for (let i = 0; i < 12; i++) chirp(0.3 + i * 0.37 + (i % 3) * 0.05, 2800 + (i % 4) * 400);
  boom(4.9, 1.2); whoosh(4.85, 1.4, false); for (let i = 0; i < 16; i++) noise(4.95 + i * 0.04, 0.05, "bandpass", 1800, 1600, 0.05, 3); // wings
  // 3-4: dread: a low drone, wind, a sad little chime for the memory
  tone(5.6, 4.8, "sawtooth", 55, 52, 0.08, 1.2); noise(5.6, 4.5, "bandpass", 400, 900, 0.12, 0.7);
  for (const [t, m] of [[8.95, 76], [9.25, 79], [9.55, 84]]) pluck(t, m, 0.08, 1.4);
  // 5: the earth breaks
  crack(10.8); noise(10.8, 0.6, "lowpass", 1400, 200, 0.5); crack(11.5); noise(11.5, 0.4, "lowpass", 1400, 200, 0.4); tone(12.3, 0.8, "sine", 600, 1400, 0.1, 0.3);
  tone(12.4, 1.2, "sawtooth", 70, 60, 0.12, 0.1); noise(12.4, 1.2, "lowpass", 300, 200, 0.2); // Pip's growl
  // 6-8: the fight, 132 bpm, D minor, with a choir that turns from dread to grief
  const B = 60 / 132;
  for (let b = 0; 13.6 + b * B < 23.0; b++) {
    const t = 13.6 + b * B, calm = t > 16.6 && t < 19.2;
    if (!calm || b % 2 === 0) tone(t, 0.25, "sine", 140, 42, calm ? 0.5 : 0.85);
    if (!calm && b % 2) noise(t, 0.16, "bandpass", 1800, 900, 0.45, 0.8);
    if (!calm) noise(t + B / 2, 0.03, "highpass", 8000, 8000, 0.07);
  }
  [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]].forEach((c, i) => { for (let k = 0; k < 2; k++) pad(13.6 + (i + k * 4) * B * 4, B * 4, c.map(hz), 0.028); });
  hit(13.95); whoosh(13.7, 0.3); tone(15.4, 0.7, "sawtooth", 900, 1400, 0.1, 0.05); noise(15.4, 0.7, "bandpass", 3000, 1500, 0.2, 2); // her shriek
  for (const [t, m] of [[17.0, 62], [17.6, 65], [18.2, 69], [18.8, 74]]) pluck(t, m, 0.08, 1.4);
  boom(19.2, 1.2); hit(19.2); whoosh(19.8, 0.25); hit(19.95); tone(20.7, 1.2, "sawtooth", 300, 1200, 0.18, 0.05); hit(20.7);
  pad(21.4, 1.6, [hz(62), hz(66), hz(69)], 0.04, 2000, "triangle"); for (let i = 0; i < 6; i++) tone(21.4 + i * 0.12, 0.6, "sine", hz(74 + i * 2), hz(74 + i * 2), 0.05, 0.01); // freed: a bright chord
  // 9: rain and a piano
  noise(23.0, 4.0, "highpass", 3000, 2500, 0.1, 0.5);
  for (const [t, m] of [[23.2, 57], [23.8, 60], [24.4, 64], [25.2, 62], [25.8, 57], [26.4, 55]]) pluck(t, m, 0.1, 1.8);
  pad(23.0, 4.0, [hz(45), hz(52)], 0.02, 600, "triangle");
  // 10: the power rising, then his word
  tone(27.6, 2.0, "sawtooth", 60, 600, 0.14, 1.9); noise(27.6, 2.0, "bandpass", 200, 3000, 0.25, 1.4); boom(29.6, 1.4);
  for (const m of [38, 50, 57]) tone(29.6, 1.3, "sawtooth", hz(m), hz(m), 0.1, 0.01);
  // 11: the road: drums and a marching bass, the music-box tune again, now in minor and huge
  const B2 = 60 / 120;
  for (let b = 0; 31.0 + b * B2 < DURATION - 0.6; b++) {
    const t = 31.0 + b * B2; tone(t, 0.3, "sine", 120, 40, 0.8); if (b % 2) noise(t, 0.2, "bandpass", 1500, 700, 0.4, 0.8);
    const m = [38, 38, 41, 36][Math.floor(b / 2) % 4]; tone(t, B2 * 0.8, "sawtooth", hz(m), hz(m), 0.14);
  }
  [72, 75, 79, 75, 77, 74, 70, 74].forEach((m, i) => tone(31.0 + i * 0.5, 0.48, "sawtooth", hz(m - 12), hz(m - 12), 0.06, 0.02));
  boom(33.4, 1.4); for (const m of [38, 50, 57, 62, 65]) tone(33.4, 2.6, "sawtooth", hz(m), hz(m), 0.07, 0.01);
}
