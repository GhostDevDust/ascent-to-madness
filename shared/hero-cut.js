// The hero's story: a humble tree wizard in a warm storybook wood, tending his garden by the old oak he lives in.
// Then Morvane's pulse rolls over the hills. Under the willow there's a grave with no name on it, the flowers he keeps
// on it wilting; the violet gets into the ground and something climbs out: a skeleton, with violet light in its eyes.
// It's a battle, health bars and all, and it looks like a hard one... and it comes apart at the first real blow.
// He kneels in the rain over the bones. Then he gets up and goes to the castle. (Who it was, the tower tells him later.)
//
// Same rules as villain-cut.js: every frame is a pure function of t, drawn with the shared toolkit (cine.js),
// so it plays live in the game and exports as a Short or a 16:9 video (tools/export-film.mjs).
import { Px, RAMP, OUTLINE, hash } from "./painter.js";
import { rnd, srnd, clamp, ease, easeOut, lerp, memo, canvas, silhouette, draw, bolt, glow, ring, speedLines, sweep, fog, grass, dust, text, cover, makeFilm, loadArt, synth, VI } from "./cine.js";
import { wizardHD } from "./hd-wizard.js";
import { loadHeroRig, drawHero, heroReady, heroRig, FRAME, FEET, OLD } from "./hero-rig.js";
import { theme } from "./theme.js";

export const DURATION = 36.5;
const BONE = RAMP.bone, WOOD = RAMP.wood;
const HAIR = ["#140b09", "#2a1712", "#43261b", "#633926", "#85512f"]; // Elowen's auburn hair
const SPIRIT = "#fff3d6"; // what they are once they're free: warm light, not violet
const GOLD = "#ffd27a";
// his colour, as a 9-step effect ramp (dark -> white): whatever colour the player picked (green by default)
export const mine = () => [...theme.spell, "#ffffff"];

// ---------- the hero ----------
// The painted rig (hero-rig.js), drawn fresh into one canvas each call (use it at once): before his rage his eyes are
// dark and the crystal dim. Until the paintings have loaded (or without them), the old pixel wizard, a copy per pose.
const HP = 8;                                  // film pixels per rig unit he's rendered at
let heroCv = null, NOW = 0;                    // NOW: the film's time (his cloak moves)
export function hero(o = {}) {
  const p = { dir: o.dir || "down", moving: !!o.walk, walk: o.walk || 0, melee: o.melee || 0, cast: o.cast || 0, aim: o.aim || { x: 1, y: 0 }, staffLv: 1 };
  if (heroReady()) {
    heroCv ||= canvas(FRAME * HP, FRAME * HP);
    drawHero(heroCv.getContext("2d"), p, { ppu: HP, t: o.t ?? NOW, eyes: o.eyes ?? 0, glow: o.glow ?? 0.45, kneel: !!o.kneel });
    heroCv.live = true; heroCv.k = HP / OLD; heroCv.pad = (FRAME - FEET) * OLD - 3;   // sized and stood where the 64 px wizard stood
    if (o.kneel) { heroCv.k *= 1.15; heroCv.pad = (heroCv.pad - 6) / 1.15; }          // (the old kneeling sprite was drawn 6 lower and 1.15 bigger)
    return heroCv;
  }
  const key = `hero:${theme.id}:${p.dir}:${p.moving ? Math.floor(p.walk * 0.9) % 4 : 0}:${p.melee.toFixed(2)}:${p.cast.toFixed(2)}:${p.aim.x.toFixed(1)},${p.aim.y.toFixed(1)}`;
  return memo(key, () => { const src = wizardHD(p), c = canvas(64, 64); c.getContext("2d").drawImage(src, 0, 0); return c; });
}
// eye positions on the 64x64 hero (facing down), for tears and the glow when he gets angry
const HERO_EYES = [[29.5, 21], [34.5, 21]];
// where his face is on screen when he's drawn facing you at (x, y), scale s: each eye, the mouth, the size of a feature,
// and how far above the anchor his eyes are (for framing a close-up)
function face(x, y, s) {
  const R = heroRig();
  if (!R) return { eyes: HERO_EYES.map(([ex, ey]) => [x + (ex - 32) * s, y - (64 - ey) * s]), mouth: [x, y - 39 * s], f: s };
  const u = OLD * s, fy = y - 3 * s;
  return { eyes: R.front.eyes.map(([ex, eh]) => [x + ex * u, fy - eh * u]), mouth: [x + R.front.mouth[0] * u, fy - R.front.mouth[1] * u], f: u * 0.42 };
}
const EYE_UP = () => (heroReady() ? 3 + heroRig().front.eyes[0][1] * OLD : 43), ZOOM = () => (heroReady() ? 1.7 : 1);   // (his face is smaller on the taller figure: close-ups go in closer)
// kneeling: on his knees in the pool of his robes, holding himself up by his staff
export function kneel() {
  if (heroReady()) return hero({ dir: "down", kneel: true });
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
// ---------- the risen one: a skeleton climbed out of the grave, violet light in its sockets. A scrap of pale cloth
//            still on it, and, if you look, a little pink wildflower caught behind the skull ----------
export function risen(pose = "walk", frame = 0) {
  const f = frame % 2;
  return memo(`risen:${pose}:${f}`, () => {
    const px = new Px(36, 58);
    const bone = (x0, y0, x1, y1, w = 1.4, z = 1) => px.line(x0, y0, x1, y1, w, (x, y, k) => Px.pick("bone", 2, 5.2, 0.5 + 0.4 * Math.sin(k * Math.PI), x, y), z);
    const lunge = pose === "lunge", wind = pose === "wind";
    // legs
    const st = pose === "walk" ? (f ? 1.5 : -1.5) : lunge ? 2.5 : 0;
    bone(15, 37, 14 - st * 0.5, 46, 1.6); bone(14 - st * 0.5, 46, 13 - st, 56, 1.4); bone(21, 37, 22 + st * 0.5, 46, 1.6); bone(22 + st * 0.5, 46, 23 + st, 56, 1.4);
    px.line(11 - st, 56.5, 15 - st, 56.5, 1.2, BONE[3], 1); px.line(21 + st, 56.5, 25 + st, 56.5, 1.2, BONE[3], 1);
    // spine, ribs, pelvis
    bone(18, 18, 18, 36, 1.6, 1.5);
    for (let i = 0; i < 5; i++) { const y = 21 + i * 2.6, w = 6 - Math.abs(i - 1.5) * 0.8; bone(18, y, 18 - w, y + 1.6, 1, 2); bone(18, y, 18 + w, y + 1.6, 1, 2); }
    px.ellipse(18, 36.5, 5.5, 2.6, "bone", 2, 5, 2);
    // the rag of a pale dress, torn, earth-stained
    px.poly([[13, 34], [23, 34], [24, 40], [21, 43], [18, 40], [15, 44], [12, 39]], (x, y) => (hash(x, y, 31) < 0.25 ? "#3a2c22" : Px.pick("bone", 1.2, 3.4, 0.4, x, y)), 1.2);
    // arms: hanging and swinging; both reaching out to grab; or one raised high, claws out, for the big blow
    const sw = pose === "walk" ? (f ? 2 : -2) : 0;
    const L = lunge ? [[12, 22], [7, 24], [3, 22]] : wind ? [[12, 22], [9, 29], [8, 35]] : [[12, 22], [10 + sw, 29], [10 + sw, 35]];
    const R = lunge ? [[24, 22], [29, 24], [33, 22]] : wind ? [[24, 22], [29, 14], [30, 4]] : [[24, 22], [26 - sw, 29], [26 - sw, 35]];
    for (const [a, b, c] of [L, R]) { bone(a[0], a[1], b[0], b[1], 1.3, 3); bone(b[0], b[1], c[0], c[1], 1.2, 3); for (const d of [-1, 0, 1]) px.line(c[0], c[1], c[0] + d * 1.2 + (c[0] - b[0]) * 0.3, c[1] + (c[1] - b[1]) * 0.3 + 1.5, 0.8, BONE[4], 3.2); }
    // skull: sockets lit violet, jaw hanging (wide open when it lunges)
    px.ellipse(18, 10, 5.2, 6, "bone", 2, 5.6, 4);
    px.poly([[14, 15], [22, 15], [21, lunge ? 20 : 18], [15, lunge ? 20 : 18]], (x, y) => Px.pick("bone", 2, 5, 0.5, x, y), 4);
    for (const x of [15, 16, 20, 21]) { px.set(x, 9, OUTLINE, 4.5); px.set(x, 10, OUTLINE, 4.5); }
    px.set(16, 10, VI[6], 4.6); px.set(20, 10, VI[6], 4.6); px.set(18, 13, OUTLINE, 4.5);
    for (let x = 15; x <= 21; x += 2) px.set(x, 16, OUTLINE, 4.6); // teeth
    // the wildflower, caught behind where an ear would be
    px.set(23, 6, "#f0a0c8", 4.8); px.set(24, 6, "#f8c8dc", 4.8); px.set(23, 5, "#f0a0c8", 4.8); px.set(24, 7, "#ffe08a", 4.9);
    px.outline(); px.creases(OUTLINE, 1.4);
    return px.canvas();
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
export function graves(g, cx, gy, s, t, corrupt, open = [0, 0], named = true) { // her wooden cross (her name on it only when the story's ready to say it), with flowers round it
  const ex = cx;
  // the mound (it cracks and heaves as it opens)
  { const x = ex, w = 20, o = open[0];
    g.fillStyle = "#2c2118"; g.beginPath(); g.ellipse(x, gy, w * s, 4 * s, 0, Math.PI, 0); g.fill();
    if (corrupt > 0) for (let i = 0; i < 5; i++) { g.strokeStyle = VI[5]; g.globalAlpha = corrupt * (0.5 + 0.5 * Math.sin(t * 6 + i)); g.lineWidth = 1; g.beginPath(); g.moveTo(x + srnd(i, 200 + w) * w * s * 0.8, gy); g.lineTo(x + srnd(i, 201 + w) * w * s * 0.5, gy - 3 * s * rnd(i, 202)); g.stroke(); }
    g.globalAlpha = 1;
    if (o > 0) { glow(g, x, gy - 2 * s, w * s * 1.4, VI[4], o); g.fillStyle = "#0d0812"; g.beginPath(); g.ellipse(x, gy - s, w * s * 0.6 * o, 2.5 * s * o, 0, 0, Math.PI * 2); g.fill(); } }
  // the cross
  const cw = WOOD[3], cd = WOOD[1], cxx = ex - 14 * s;
  g.fillStyle = cd; g.fillRect(cxx - 2.5 * s, gy - 30 * s, 5 * s, 30 * s); g.fillRect(cxx - 12 * s, gy - 24 * s, 24 * s, 5 * s);
  g.fillStyle = cw; g.fillRect(cxx - 2 * s, gy - 30 * s, 4 * s, 29 * s); g.fillRect(cxx - 11.5 * s, gy - 23.5 * s, 23 * s, 4 * s);
  if (named) text(g, "ELOWEN", cxx, gy - 21.5 * s, Math.max(7, Math.round(3.4 * s)), { col: [WOOD[0], WOOD[0]], weight: "bold" });
  // wildflowers, wilting as the violet gets in
  for (let i = 0; i < 18; i++) { const fx = cx + srnd(i, 210) * 40 * s, fy = gy + rnd(i, 211) * 6 * s; flower(g, fx, fy, Math.max(1, s * 0.7), clamp(corrupt * 1.3 - rnd(i, 212) * 0.3), i); }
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
    const s = S(V, 10, 8) * ZOOM(), x = W / 2, y = H * 0.42 + (EYE_UP() + 1) * s;
    draw(g, hero({ dir: "down" }), x, y, s);
    const F = face(x, y, s), f = F.f, [mx, my] = F.mouth;
    if (boom < 0) { const h = heroReady() ? f * 0.55 : f; g.fillStyle = heroReady() ? "#8a6672" : RAMP.skin[1]; g.fillRect(mx - 2 * f, my, 4 * f, h); g.fillRect(mx - 3 * f, my - h, f, h); g.fillRect(mx + 2 * f, my - h, f, h); } // a small smile
    else for (const [ex, ey] of F.eyes) { g.fillStyle = "#ffffff"; g.fillRect(Math.round(ex - f * 0.5), Math.round(ey - f * 0.5), Math.ceil(f), Math.ceil(f)); } // eyes wide, in the shadow of his hat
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
  // 4. under the willow: a grave with no name, the flowers he keeps on it. The violet seeps in; the flowers wilt
  [7.6, 10.4, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.graves, W, H, 0.5, 0.55, 1.15 + k * 0.1);
    tint(g, W, H, 0.6 + k * 0.25);
    const s = S(V, 3.4, 2.4), cx = W / 2, gy = H * S(V, 0.62, 0.9);
    graves(g, cx, gy, s, t, clamp(lt / 2.4), [0, 0], false);
    for (let i = 0; i < 26; i++) { const life = clamp((lt - rnd(i, 280) * 1.2) / 0.9); if (life <= 0 || life >= 1) continue; glow(g, lerp(rnd(i, 281) * W, cx + srnd(i, 282) * 30 * s, life), lerp(-10, gy, easeOut(life)), 4, VI[5], 1 - life * 0.5); } // tendrils pouring into the ground
  }],
  // 5. the earth breaks. A hand of bones; then the whole of it climbs out, and its sockets light violet
  [10.4, 13.6, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.graves, W, H, 0.5, 0.55, 1.25); tint(g, W, H, 0.9);
    const s = S(V, 3.4, 2.4), cx = W / 2, gy = H * S(V, 0.62, 0.9), rx = cx + 2 * s;
    const o1 = clamp((lt - 0.4) * 2);
    graves(g, cx, gy, s, t, 1, [o1, 0], false);
    const rise = easeOut(clamp((lt - 0.4) / 1.8));
    g.save(); g.beginPath(); g.rect(0, 0, W, gy - 1); g.clip();
    draw(g, risen(rise > 0.97 ? "lunge" : "walk", Math.floor(lt * 3)), rx, gy + (1 - rise) * 60 * s, s * 0.95);
    g.restore();
    if (lt > 2.0) for (const dx of [-2, 2]) eyesGlowV(g, rx + dx * s * 0.95, gy - 48 * s * 0.95, s, clamp((lt - 2.0) * 4), clamp(2.7 - lt));
    dust(g, cx, gy, clamp((lt - 0.4) * 1.2), 40, 30 * s, ["#3a2c22", "#5a4433", VI[4]], 0.9);
    // him, at the edge of the frame: a step back, then the staff comes up
    draw(g, hero({ dir: "left", melee: lt > 2.4 ? 0.24 : 0, aim: { x: -1, y: -0.3 } }), W * S(V, 0.9, 0.88) + Math.min(lt, 1.5) * 4, H * S(V, 0.84, 1.02), S(V, 2.6, 1.8));
  }],
  // 6. BATTLE. The bars come up: his, short and bright; its, long and violet and four deep. It lunges and he blocks;
  //    it winds back and lunges again, and this time it gets through
  [13.6, 16.6, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.graves, W, H, 0.3, 0.6, 1.4); tint(g, W, H, 0.95);
    const s = S(V, 3, 2.2), gy = H * S(V, 0.66, 0.95), hx = W * S(V, 0.7, 0.68) + (lt > 1.8 && lt < 2.3 ? (lt - 1.8) * 40 : lt >= 2.3 ? 20 : 0);
    const block = lt > 0.25 && lt < 0.7, hurt = lt > 1.8 && lt < 2.1;
    draw(g, hero({ dir: "left", melee: block ? 0.24 : 0, aim: { x: -1, y: -0.3 } }), hx, gy, s);
    if (hurt && Math.floor(lt * 20) % 2) { g.save(); g.globalAlpha = 0.55; draw(g, silhouette(hero({ dir: "left" }), "#ff6a6a"), hx, gy, s); g.restore(); }
    const near = hx - 24 * s, back = W * S(V, 0.26, 0.3);
    let sx, pose = "walk";
    if (lt < 0.35) { sx = lerp(back, near, easeOut(lt / 0.35)); pose = "lunge"; }
    else if (lt < 0.9) sx = lerp(near, back, easeOut((lt - 0.35) / 0.55));
    else if (lt < 1.5) { sx = back; pose = "wind"; }
    else if (lt < 1.8) { sx = lerp(back, near + 6 * s, easeOut((lt - 1.5) / 0.3)); pose = "lunge"; }
    else { sx = lerp(near + 6 * s, back + 20 * s, easeOut(clamp((lt - 1.8) / 0.8))); pose = lt < 2.2 ? "lunge" : "walk"; }
    draw(g, risen(pose, Math.floor(t * 6)), sx, gy, s * 0.95);
    for (const dx of [-2, 2]) eyesGlowV(g, sx + dx * s * 0.95, gy - 48 * s * 0.95, s * 0.8, 1, pose === "lunge" ? 0.4 : 0);
    if (lt < 0.35 || (lt > 1.5 && lt < 1.8)) speedLines(g, W, H, hx, gy - 30 * s, t, 40, 0.35);
    if (lt > 0.33 && lt < 0.5) { ring(g, hx - 16 * s, gy - 34 * s, (lt - 0.33) * 300, (lt - 0.33) * 300, 3, mine()[6], 1); dmg(g, hx, gy - S(V, 56, 70) * s, "BLOCK", lt - 0.35, mine()[6]); }
    else if (lt > 0.5 && lt < 1.3) dmg(g, hx, gy - S(V, 56, 70) * s, "BLOCK", lt - 0.35, mine()[6]);
    if (lt > 1.8) dmg(g, hx, gy - S(V, 56, 70) * s, "-3", lt - 1.8, "#ff6a6a");
    battleHud(g, W, H, t, clamp(lt * 3));
    if (lt < 1.1) { const a = clamp(lt * 5) * clamp((1.1 - lt) * 4), o = { col: [VI[7], VI[5]], glow: VI[4], spacing: 2, alpha: a, scale: 1 + Math.max(0, 0.15 - lt) * 3 };
      if (V) { text(g, "A RISEN ONE", W / 2, H * 0.16, 14, o); text(g, "BLOCKS YOUR WAY", W / 2, H * 0.16 + 18, 12, o); } else text(g, "A RISEN ONE BLOCKS YOUR WAY", W / 2, H * 0.21, 16, o); }
  }],
  // 7. it rears up, both arms high, the violet gathering in its claws; the big blow lands and he goes down on one
  //    knee, the bar nearly gone. Then his own colour comes up around him
  [16.6, 19.2, (g, W, H, t, lt, k, A) => {
    const V = H > W, M = mine();
    cover(g, A.graves, W, H, 0.35, 0.6, 1.5 + k * 0.1); tint(g, W, H, 0.95);
    const s = S(V, 3.4, 2.6), gy = H * S(V, 0.68, 0.97), hx = W * S(V, 0.68, 0.64), sx = W * S(V, 0.3, 0.34);
    const charge = clamp(lt / 0.8), struck = lt > 0.8 && lt < 1.15;
    if (lt < 0.8) { glow(g, sx + 10 * s, gy - 56 * s, (8 + charge * 18) * s, VI[5], 0.4 + charge * 0.5); for (let i = 0; i < 12; i++) { const a = rnd(i, 330) * 6.28 + t * 3, r = (1 - ((t * 2 + rnd(i, 331)) % 1)) * 40 * s; glow(g, sx + 10 * s + Math.cos(a) * r, gy - 56 * s + Math.sin(a) * r, 2 * s, VI[6], 0.8); } }
    draw(g, risen(lt < 0.8 ? "wind" : lt < 1.3 ? "lunge" : "walk", Math.floor(t * 4)), lt > 0.8 && lt < 1.3 ? lerp(sx, hx - 26 * s, easeOut(clamp((lt - 0.8) / 0.15))) : sx, gy, s * 0.95);
    for (const dx of [-2, 2]) eyesGlowV(g, sx + dx * s * 0.95, gy - 48 * s * 0.95, s * 0.8, 1, 0.3);
    if (struck) { ring(g, hx - 10 * s, gy - 30 * s, (lt - 0.8) * 500, (lt - 0.8) * 400, 6, VI[6], 1.2 - (lt - 0.8) * 3); g.fillStyle = "#ff3a3a"; g.globalAlpha = 0.25 * (1.15 - lt) * 3; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    const down = lt > 0.85 && lt < 1.9;
    const power = clamp((lt - 1.6) / 0.9);
    if (power > 0) heroAura(g, hx, gy, s, t, power * 1.2);
    draw(g, down ? kneel() : hero({ dir: "left", melee: power > 0.6 ? 0.3 : 0, aim: { x: -1, y: -0.2 } }), hx, gy + (down ? 6 * s : 0), down ? s * 1.15 : s);
    if (lt > 0.82) dmg(g, hx, gy - S(V, 56, 70) * s, "-4", lt - 0.82, "#ff6a6a");
    battleHud(g, W, H, t, 1);
  }],
  // 8. ONE BLOW. The staff comes round in his colour; the bar, all four of them, empties at once. It stands a moment,
  //    white, and then it simply comes apart: bones in the air, bones on the ground. The bars go away. Quiet.
  [19.2, 23.0, (g, W, H, t, lt, k, A) => {
    const V = H > W, M = mine();
    cover(g, A.graves, W, H, 0.5, 0.6, 1.2); tint(g, W, H, 0.9);
    const s = S(V, 3, 2.2), gy = H * S(V, 0.66, 0.95), hx = W * S(V, 0.62, 0.6), sx = W * S(V, 0.36, 0.38);
    heroAura(g, hx, gy, s, t, clamp(1.2 - lt * 0.5));
    draw(g, hero({ dir: "left", melee: lt < 0.4 ? 0.3 - lt * 0.7 : 0, aim: { x: -1, y: -0.1 } }), hx, gy, s);
    if (lt < 0.35) sweep(g, hx, gy - 36 * s, 34 * s, -0.4, -Math.PI + 0.3 - lt * 4, 8 * s, 1);
    if (lt < 0.2) { g.fillStyle = "#ffffff"; g.globalAlpha = (0.2 - lt) * 4; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    if (lt < 0.55) { // it stands a moment, struck white
      draw(g, lt > 0.1 && Math.floor(lt * 30) % 2 ? silhouette(risen("lunge", 0), "#ffffff") : risen("lunge", 0), sx + (Math.random() - 0.5) * 3 * s * clamp(lt * 4), gy, s * 0.95);
    } else shatter(g, sx, gy, s, lt - 0.55);
    if (lt > 0.05 && lt < 1.4) { const a = clamp((lt - 0.05) * 8) * clamp((1.4 - lt) * 3); text(g, "CRITICAL", sx, gy - 78 * s, S(V, 22, 26), { col: ["#ffffff", M[6]], glow: M[5], spacing: 3, alpha: a, scale: 1 + Math.max(0, 0.15 - lt) * 4 }); }
    battleHud(g, W, H, t, clamp((2.6 - lt) * 1.5));
    if (lt > 1.0 && lt < 2.6) text(g, "DEFEATED", W * (V ? 0.75 : 0.78), H * (V ? 0.125 : 0.135), S(V, 9, 11), { col: [VI[7], VI[5]], spacing: 3, alpha: clamp((lt - 1.0) * 4) * clamp((2.6 - lt) * 3) });
  }],
  // 9. rain. He kneels by the open grave among the bones. In the bones, a little pink wildflower, like the one he grew
  [23.0, 27.0, (g, W, H, t, lt, k, A) => {
    const V = H > W;
    cover(g, A.graves, W, H, 0.5, 0.55, 1.2 + k * 0.08); tint(g, W, H, 0.85);
    const s = S(V, 3.4, 2.4), cx = W / 2, gy = H * S(V, 0.62, 0.9);
    graves(g, cx, gy, s, t, 0.6, [1, 0], false);
    shatter(g, cx - 4 * s, gy, s, 9);
    const fx = cx - 10 * s, fy = gy + 1.5 * s;
    glow(g, fx, fy - 2 * s, 5 * s, "#f0a0c8", 0.25 + 0.1 * Math.sin(t * 2));
    g.fillStyle = "#3f7a35"; g.fillRect(Math.round(fx - 5 * s), Math.round(fy - 0.5 * s), Math.round(5 * s), Math.max(1, Math.round(0.6 * s)));
    g.fillStyle = "#f0a0c8"; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.fillRect(Math.round(fx + dx * 1.4 * s - s * 0.7), Math.round(fy - 1.5 * s + dy * 1.4 * s - s * 0.7), Math.round(1.4 * s), Math.round(1.4 * s));
    g.fillStyle = GOLD; g.fillRect(Math.round(fx - s * 0.6), Math.round(fy - 1.5 * s - s * 0.6), Math.round(1.2 * s), Math.round(1.2 * s));
    draw(g, kneel(), cx + 16 * s, gy + 6 * s, s * 1.15);
    rain(g, W, H, t, 0.45);
  }],
  // 10. his hand tightens on the staff. His eyes open, burning. The ground answers. "Morvane."
  [27.0, 31.0, (g, W, H, t, lt, k, A) => {
    const V = H > W, M = mine();
    cover(g, A.graves, W, H, 0.5, 0.5, 1.5); tint(g, W, H, 0.95);
    g.fillStyle = "rgba(5,3,10,.45)"; g.fillRect(0, 0, W, H);
    const power = clamp((lt - 1.0) / 1.5), s = (S(V, 9, 7) - power * 3) * ZOOM(), x = W / 2, y = H * 0.44 + (EYE_UP() + 1) * s;
    for (let i = 0; i < 9; i++) if (power > 0) { g.strokeStyle = M[5]; g.globalAlpha = power; g.lineWidth = 1.5; g.beginPath(); let px0 = x, py0 = H * 0.98; g.moveTo(px0, py0); for (let j = 0; j < 6; j++) { px0 += srnd(i * 7 + j, 290) * 14 + (i - 4) * 6; py0 -= rnd(i * 7 + j, 291) * 5; g.lineTo(px0, py0); } g.stroke(); } // the ground cracking with his light
    g.globalAlpha = 1;
    heroAura(g, x, y, s, t, power * 1.4);
    for (let i = 0; i < 20; i++) if (power > 0) { const life = (t * 0.6 + rnd(i, 292)) % 1; g.fillStyle = "#2a2230"; const rx = x + srnd(i, 293) * W * 0.45, ry = H - life * H * 0.9; g.fillRect(Math.round(rx), Math.round(ry), 3, 2); } // stones lifting
    draw(g, hero({ dir: "down", glow: 0.45 + power }), x, y, s);
    const F = face(x, y, s), f = F.f;
    if (lt > 0.9) for (const [X, ey] of F.eyes) { const k2 = clamp((lt - 0.9) * 5); glow(g, X, ey, 5 * f * k2, M[5], k2); g.fillStyle = "#ffffff"; g.fillRect(Math.round(X - f * 0.5), Math.round(ey - f * 0.5), Math.ceil(f), Math.ceil(f)); }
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
    draw(g, hero({ dir: "up", walk: t * 9, glow: 1 }), x, y, s);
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
// ---------- the battle: health bars, damage numbers, the bones coming apart ----------
const heroHP = (t) => (t < 15.4 ? 1 : t < 17.42 ? 0.7 : 0.15);
const foeHP = (t) => (t < 19.25 ? 1 : clamp(1 - (t - 19.25) / 0.35));
function bar(g, x, y, w, h, k, chip, col, hi, align = 1) {
  g.fillStyle = "#05030a"; g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle = "#2a1f3d"; g.fillRect(x, y, w, h);
  const fw = Math.round(w * clamp(k)), cw = Math.round(w * clamp(chip));
  if (cw > fw) { g.fillStyle = "#ffffff"; g.fillRect(align > 0 ? x + fw : x + w - cw, y, cw - fw, h); }
  g.fillStyle = col; g.fillRect(align > 0 ? x : x + w - fw, y, fw, h);
  g.fillStyle = hi; g.fillRect(align > 0 ? x : x + w - fw, y, fw, Math.max(1, Math.round(h * 0.3)));
}
function battleHud(g, W, H, t, a) {
  if (a <= 0) return;
  const V = H > W, M = mine(), bw = Math.round(W * (V ? 0.4 : 0.34)), bh = Math.max(5, Math.round(H * (V ? 0.012 : 0.024))), y = Math.round(H * (V ? 0.09 : 0.08)), pad = Math.round(W * 0.05), fs = V ? 9 : 11;
  g.save(); g.globalAlpha = clamp(a);
  // yours, top left (the white is the bit you've just lost)
  const hk = heroHP(t), chip = Math.max(hk, heroHP(t - 0.5));
  bar(g, pad, y, bw, bh, hk, chip, hk < 0.3 && Math.floor(t * 6) % 2 ? "#ff6a6a" : M[5], M[7]);
  text(g, "YOU", pad + 14, y - bh - 4, fs, { col: [M[7], M[5]], spacing: 2 });
  // its, top right: four bars deep, and the number says so
  const fk = foeHP(t) * 4, layers = Math.ceil(fk - 0.001), top = fk - Math.floor(fk - 0.001);
  const fx = W - pad - bw;
  if (layers > 1) bar(g, fx, y, bw, bh, 1, 1, VI[3], VI[4], -1);
  bar(g, fx, y, bw, bh, layers > 0 ? top : 0, layers > 0 ? top : 0, VI[5], VI[7], -1);
  text(g, "THE RISEN ONE", fx + bw - 40, y - bh - 4, fs, { col: [VI[7], VI[5]], spacing: 2 });
  if (layers > 0) text(g, "x" + layers, fx - 14, y + bh / 2, fs, { col: ["#ffffff", VI[6]] });
  g.restore();
}
function dmg(g, x, y, str, dt, col) { // a number (or a word) that pops up and floats away
  if (dt < 0 || dt > 0.9) return;
  text(g, str, x, y - dt * 14, 14, { col: ["#ffffff", col], glow: col, alpha: clamp((0.9 - dt) * 3), scale: 1 + Math.max(0, 0.12 - dt) * 4 });
}
function shatter(g, x, gy, s, dt) { // the risen one coming apart: bones flung up, then lying where they fell
  for (let i = 0; i < 16; i++) {
    const vx = srnd(i, 340) * 70 * s / 2.2, vy = -(30 + rnd(i, 341) * 60) * s / 2.2, T = Math.min(dt, 1.6);
    const sx = x + srnd(i, 342) * 6 * s, sy = gy - (10 + rnd(i, 343) * 40) * s;
    let px = sx + vx * T, py = sy + vy * T + 220 * s / 2.2 * T * T;
    const rest = py >= gy - 1.2 * s; if (rest) py = gy - 1.2 * s - rnd(i, 345) * 2 * s;
    const len = (2.5 + rnd(i, 344) * 4) * s, ang = rest ? srnd(i, 346) * 0.5 : T * 12 * srnd(i, 347);
    g.save(); g.translate(px, py); g.rotate(ang); g.fillStyle = BONE[3]; g.fillRect(-len / 2, -0.8 * s, len, 1.6 * s); g.fillStyle = BONE[5]; g.fillRect(-len / 2, -0.8 * s, len, 0.6 * s);
    g.fillStyle = BONE[3]; g.fillRect(-len / 2 - 0.6 * s, -1.2 * s, 1.2 * s, 2.4 * s); g.fillRect(len / 2 - 0.6 * s, -1.2 * s, 1.2 * s, 2.4 * s); g.restore();
  }
  // the skull, last, rolling to a stop
  const T = Math.min(dt, 1.2), kx = x + 10 * s * Math.min(1, T * 1.4), ky = Math.min(gy - 3 * s, gy - 40 * s + 180 * s / 2.2 * T * T);
  g.fillStyle = BONE[4]; g.beginPath(); g.ellipse(kx, ky, 3.4 * s, 3 * s, T * 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = OUTLINE; g.fillRect(kx - 1.6 * s, ky - 0.8 * s, 1 * s, 1 * s); g.fillRect(kx + 0.6 * s, ky - 0.8 * s, 1 * s, 1 * s);
}
function eyesGlowV(g, x, y, r, a, streak = 0) { // violet eyes on the risen
  glow(g, x, y, r * 3, VI[4], a * 0.6); glow(g, x, y, r * 1.4, VI[6], a);
  if (streak > 0) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = streak; g.fillStyle = VI[6]; g.fillRect(x - r * 8 * streak, y - 0.5, r * 16 * streak, 1); g.restore(); }
}

for (const sh of SHOTS) { const fn = sh[2]; sh[2] = (g, W, H, t, ...rest) => { NOW = t; return fn(g, W, H, t, ...rest); }; }   // the hero's cloak moves with the film's clock
const FILM = {
  duration: DURATION, shots: SHOTS,
  hits: { 4.9: [4, VI[6], 0.5], 5.6: [3, VI[5], 0.3], 10.8: [4, null, 0], 11.5: [3, null, 0], 12.3: [2, VI[6], 0.3], 13.95: [7, "#ffffff", 0.8], 15.4: [6, "#ff3a3a", 0.5],
    17.42: [9, "#ff3a3a", 0.7], 19.2: [12, "#ffffff", 1], 19.75: [5, null, 0], 28.0: [3, null, 0], 29.6: [8, "#ffffff", 0.7], 33.4: [6, null, 0] },
  impacts: [[13.95, 0.07], [15.4, 0.08], [17.42, 0.12], [19.2, 0.16]],
  shake: (t) => (t > 28 && t < 29.6 ? (t - 28) * 2 : 0),
};
export function createHeroCut(W, H, assets) { FILM.palette = mine(); return makeFilm(FILM, W, H, assets); }
export const loadHeroAssets = async (base = "", vertical = false) => { await loadHeroRig(`${base}art/hero-rig/`); return loadArt(`${base}art/hero/`, ["home", "graves", "memory", "road"], vertical); };

// ---------- the sound: a music box and birdsong; the boom; dread; a fight; a piano in the rain; drums; the road ----------
export function scheduleHeroAudio(ac, out, at = 0, from = 0) {
  const x = synth(ac, out, at, from), { tone, noise, pad, hz, boom, whoosh, hit, crack, pluck, chirp } = x;
  // 1-2: a little music-box tune in C, under birdsong, cut dead by the boom
  const tune = [72, 76, 79, 76, 77, 74, 71, 74, 72, 76, 79, 84, 83, 79, 77, 74];
  tune.forEach((m, i) => { const t = 0.2 + i * 0.3; if (t < 4.85) pluck(t, m, 0.09, 1.1); });
  [48, 55, 52, 53].forEach((m, i) => { const t = 0.2 + i * 1.2; if (t < 4.85) pad(t, Math.min(1.3, 4.85 - t), [hz(m), hz(m + 7)], 0.02, 900, "triangle"); });
  for (let i = 0; i < 12; i++) chirp(0.3 + i * 0.37 + (i % 3) * 0.05, 2800 + (i % 4) * 400);
  boom(4.9, 1.2); whoosh(4.85, 1.4, false); for (let i = 0; i < 16; i++) noise(4.95 + i * 0.04, 0.05, "bandpass", 1800, 1600, 0.05, 3); // wings
  // 3-4: dread: a low drone, wind, a sad little chime at the grave
  tone(5.6, 4.8, "sawtooth", 55, 52, 0.08, 1.2); noise(5.6, 4.5, "bandpass", 400, 900, 0.12, 0.7);
  for (const [t, m] of [[8.95, 76], [9.25, 79], [9.55, 84]]) pluck(t, m, 0.08, 1.4);
  // 5: the earth breaks
  crack(10.8); noise(10.8, 0.6, "lowpass", 1400, 200, 0.5); crack(11.5); noise(11.5, 0.4, "lowpass", 1400, 200, 0.4); tone(12.3, 0.8, "sine", 600, 1400, 0.1, 0.3);
  for (let i = 0; i < 10; i++) noise(12.3 + i * 0.07 + (i % 3) * 0.02, 0.04, "bandpass", 2200 + (i % 4) * 500, 1800, 0.18, 4); // its bones rattling as it stands
  // 6-8: the fight, 132 bpm, D minor, with a choir that turns from dread to grief
  const B = 60 / 132;
  for (let b = 0; 13.6 + b * B < 23.0; b++) {
    const t = 13.6 + b * B, calm = t > 16.6 && t < 19.2;
    if (!calm || b % 2 === 0) tone(t, 0.25, "sine", 140, 42, calm ? 0.5 : 0.85);
    if (!calm && b % 2) noise(t, 0.16, "bandpass", 1800, 900, 0.45, 0.8);
    if (!calm) noise(t + B / 2, 0.03, "highpass", 8000, 8000, 0.07);
  }
  [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]].forEach((c, i) => { for (let k = 0; k < 2; k++) pad(13.6 + (i + k * 4) * B * 4, B * 4, c.map(hz), 0.028); });
  hit(13.95); whoosh(13.7, 0.3); whoosh(15.1, 0.3); hit(15.4); tone(15.4, 0.7, "sawtooth", 900, 1400, 0.1, 0.05); noise(15.4, 0.7, "bandpass", 3000, 1500, 0.2, 2); // its screech
  tone(16.6, 0.8, "sawtooth", 80, 400, 0.12, 0.3); noise(16.6, 0.8, "bandpass", 300, 2500, 0.2, 1.2); boom(17.42, 1.0); hit(17.42); tone(17.42, 0.9, "square", 180, 50, 0.12, 0.1); // the wind-up and the big blow
  tone(18.2, 1.0, "sawtooth", 60, 500, 0.1, 0.8); noise(18.2, 1.0, "bandpass", 200, 3000, 0.18, 1.2); // his colour rising
  boom(19.2, 1.6); hit(19.2); whoosh(19.15, 0.25); for (let i = 0; i < 18; i++) noise(19.75 + i * 0.06 + (i % 4) * 0.03, 0.05, "bandpass", 2000 + (i % 5) * 600, 1500, 0.22 - i * 0.008, 4); // it comes apart
  tone(20.6, 2.2, "sine", hz(38), hz(37), 0.06, 0.8); // and then nothing much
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
