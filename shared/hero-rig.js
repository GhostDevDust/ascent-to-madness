// The hero: a tall wizard in a wide bent hat that shadows his eyes, steel pauldrons over a short mantle, runed robes, a
// long tattered cloak with the Order's tree on its back, and a staff taller than he is whose roots clutch a crystal.
//
// He's a painted paper doll (tools/sd_hero_rig.py -> art/hero-rig/): three bodies (front, back, side), the cloak, one
// sleeve and fist, and the staff, each painted once. This poses and animates them: the cloak sways and streams out when
// he moves, the arm and staff swing through a real arc with a smear of his colour, the staff thrusts to cast, he bobs as
// he walks, and his eyes and the crystal burn in the player's colour. One painting in every pose, so nothing flickers.
//
// Units: 1 u = 1/71 of his height (hat tip to heel); x to the right, h up from his feet. He's drawn in a FRAME x FRAME
// square with his feet at (CX, FEET).
//
//   loadHeroRig(); heroReady()
//   drawHero(g, p, { ppu, t, glow, kneel, MELEE, CAST }) -> { orb: [x, h], dir }   (p: dir, moving, walk, melee, cast, aim, staffLv)
import { theme } from "./theme.js";

export const FRAME = 120, CX = 60, FEET = 114;
export const UNIT = 2.0 / 71;                       // world units per rig unit: 2 tall to the tip of his hat
export const HERO_SIZE = FRAME * UNIT, HERO_LIFT = (FRAME - FEET) * UNIT;
export const OLD = 1.0927;                          // old sprite units (the 64 px wizard) per rig unit, for the films

let R = null, loading = null;
const themed = new Map();                           // theme id -> { layer name: canvas }
export function loadHeroRig(base = "art/hero-rig/") {
  if (!loading) loading = (async () => {
    try {
      const r = await fetch(base + "rig.json"); if (!r.ok) return;
      const data = await r.json(), imgs = {};
      await Promise.all(Object.entries(data.layers).map(async ([k, L]) => { const im = new Image(); im.src = base + L.file; await im.decode(); imgs[k] = im; }));
      R = { ...data, imgs };
    } catch {}
  })();
  return loading;
}
export const heroReady = () => !!R;
export const heroRig = () => R;

// ---------- the player's colour: the painted purple goes to their robe's hue, the painted green to their spell's ----------
function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)); const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function rgb(h, s, l) { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0) * 255, f(8) * 255, f(4) * 255]; }
const hexHsl = (hex) => hsl(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));
function layersFor() {
  let T = themed.get(theme.id); if (T) return T;
  T = {};
  const [rh, rs] = hexHsl(theme.robe[4]), [sh, ss] = hexHsl(theme.spell[5]), plain = theme.id === "verdant";
  for (const [k, im] of Object.entries(R.imgs)) {
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d", { willReadFrequently: !plain }); g.drawImage(im, 0, 0);
    if (!plain) {
      const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
      for (let i = 0; i < a.length; i += 4) {
        if (!a[i + 3]) continue;
        const [h, s, l] = hsl(a[i], a[i + 1], a[i + 2]); let o = null;
        if (s > 0.1 && h > 225 && h < 315) o = rgb(rh, Math.min(1, s * (rs / 0.3)), l);
        else if (s > 0.25 && h > 85 && h < 175) o = rgb(sh, Math.min(1, s * Math.max(0.6, ss)), l);
        if (o) { a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; }
      }
      g.putImageData(d, 0, 0);
    }
    T[k] = c;
  }
  themed.set(theme.id, T);
  return T;
}

const glowDot = (g, x, y, r, col, a) => { if (a <= 0 || r <= 0) return; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)"); g.save(); g.globalAlpha = Math.min(1, a); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };

export function drawHero(g, p, o = {}) {
  if (!R) return null;
  const ppu = o.ppu || 4, t = o.t || 0, MELEE = o.MELEE || 0.3, CAST = o.CAST || 0.22, RP = R.ppu, k = ppu / RP;
  const view = p.dir === "down" ? "front" : p.dir === "up" ? "back" : "side", flip = p.dir === "left", V = R[view], L = R.layers, IM = layersFor();
  const W = FRAME * ppu;
  if (o.clear !== false) g.clearRect(0, 0, W, W);
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.translate(CX * ppu, FEET * ppu); if (flip) g.scale(-1, 1);
  // a layer, with its corner dx, dh units from where it was painted
  const blit = (name, dx = 0, dh = 0) => { const l = L[name]; g.drawImage(IM[name], (l.x + dx) * ppu, -(l.top + dh) * ppu, l.w * k, l.h * k); };
  // a layer drawn in 1 u strips, each pushed sideways by shift(h): cloth
  const ripple = (name, shift, dh = 0) => {
    const l = L[name], im = IM[name], rows = Math.ceil(l.h / RP);
    for (let i = 0; i < rows; i++) { const h = l.top - i - 0.5, sy = i * RP, sh = Math.min(RP + 1, l.h - sy); g.drawImage(im, 0, sy, l.w, sh, (l.x + shift(h)) * ppu, -(l.top + dh - i) * ppu, l.w * k, sh * k); }
  };
  // ---- the pose ----
  const walking = !!p.moving, ph = (p.walk || 0) * 0.9 * (Math.PI / 2);
  const kneel = !!o.kneel, sink = kneel ? 17 : 0;
  const bob = walking ? Math.abs(Math.sin(ph)) * 0.9 : Math.sin(t * 1.6) * 0.18;
  let aimA = Math.atan2(p.aim?.y ?? 1, p.aim?.x ?? 0); if (flip) aimA = Math.PI - aimA;
  const S = [V.shoulder[0], V.shoulder[1] + bob - sink], AL = R.arm.len, ST = R.staff;
  let armA, staffA = -Math.PI / 2, grip, smear = null, flare = 0;
  if (p.melee > 0) {                                   // the swing: back, through and past where he's aiming
    const m = 1 - p.melee / MELEE, e = m < 0.5 ? 2 * m * m : 1 - Math.pow(-2 * m + 2, 2) / 2, a0 = aimA - 1.9, a1 = aimA + 1.9;
    armA = staffA = a0 + (a1 - a0) * e; grip = 36; smear = [a0, armA, m];
  } else if (p.cast > 0) {                             // the cast: the crystal flaring...
    const c = Math.sin(Math.min(1, p.cast / CAST) * Math.PI); flare = 0.4 + c * 0.6;
    if (view === "side") { armA = staffA = aimA; grip = 30; }                        // ...the staff thrust at what he's aiming at,
    else { const out = Math.sign(V.shoulder[0]) || 1; armA = -Math.PI / 2 + out * (0.75 - c * 0.2); staffA = -Math.PI / 2 + out * 0.12; grip = 27; }  // or (toward you, or away) raised high
  } else if (kneel) { const out = view === "side" ? 1 : Math.sign(V.shoulder[0]) || 1; armA = -Math.PI / 2 + out * 0.55; grip = null; }   // on his knees, holding himself up by the planted staff
  else {                                               // at rest and walking: the staff upright in his hand, lifted and tilted a little with each step
    const hx = V.hand[0], hh = V.hand[1] + bob + (walking ? Math.max(0, Math.sin(ph)) * 1.6 : 0);
    armA = Math.atan2(-(hh - S[1]), hx - S[0]); grip = null;
    if (walking) staffA += Math.sin(ph) * 0.05;
  }
  const hand = [S[0] + Math.cos(armA) * AL, S[1] - Math.sin(armA) * AL];
  if (grip === null) grip = Math.max(8, Math.min(40, hand[1]));       // standing on the ground
  const sd = [Math.cos(staffA), -Math.sin(staffA)];                    // the staff's direction (x, h)
  const orb = [hand[0] + sd[0] * (ST.orb - grip), hand[1] + sd[1] * (ST.orb - grip)];
  const sway = walking ? 1 : 0.35, wind = (h, top, amp, f = 1) => { const q = Math.max(0, (top - h) / top); return Math.pow(q, 1.5) * amp * sway * (Math.sin(t * 2.3 * f + h * 0.13 + ph) + 0.4 * Math.sin(t * 5.1 * f + h * 0.31)); };
  const drawArm = () => { g.save(); g.translate(S[0] * ppu, -S[1] * ppu); g.rotate(armA - Math.PI / 2); blit("sleeve"); g.restore(); };
  const drawFist = () => { g.save(); g.translate(S[0] * ppu, -S[1] * ppu); g.rotate(armA - Math.PI / 2); blit("fist"); g.restore(); };
  const drawStaff = () => { g.save(); g.translate(hand[0] * ppu, -hand[1] * ppu); g.rotate(staffA + Math.PI / 2); blit("staff", 0, -grip); g.restore(); };
  const glowLv = (o.glow ?? 1) * (0.55 + ((p.staffLv || 1) > 1 ? 0.3 : 0) + (p.torch || p.cloakT > 0 ? 0.4 : 0) + flare + 0.08 * Math.sin(t * 3.1));
  const spell = theme.spell, drawOrb = () => {
    const x = orb[0] * ppu, y = -orb[1] * ppu;
    glowDot(g, x, y, (7 + flare * 9) * ppu, spell[5], 0.42 * glowLv); glowDot(g, x, y, (3.2 + flare * 3) * ppu, spell[6], 0.8 * glowLv); glowDot(g, x, y, 1.3 * ppu, "#ffffff", 0.75 * glowLv);
  };
  const drawSmear = () => {
    if (!smear) return; const [a0, a, m] = smear, r = (AL + ST.orb - grip) * ppu, n = 14, from = Math.max(a0, a - 1.5);
    // a crescent that swells toward the staff: thin and faint where the swing began, wide and bright behind the crystal
    const fade = Math.sin(Math.min(1, m * 1.15) * Math.PI), N = 28, pt = (u, rr) => [Math.cos(u) * rr, Math.sin(u) * rr];
    g.save(); g.translate(S[0] * ppu, -S[1] * ppu);
    for (const [wid, col, al] of [[7.5, spell[4], 0.35], [5, spell[5], 0.6], [2.2, spell[7], 0.8]]) {
      g.beginPath();
      for (let i = 0; i <= N; i++) { const f = i / N, [x, y] = pt(from + (a - from) * f, r + f * f * wid * 0.5 * ppu); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      for (let i = N; i >= 0; i--) { const f = i / N, [x, y] = pt(from + (a - from) * f, r - f * f * wid * 0.5 * ppu); g.lineTo(x, y); }
      g.closePath(); const gr = g.createLinearGradient(...pt(from, r), ...pt(a, r)); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, col);
      g.globalAlpha = al * fade; g.fillStyle = gr; g.fill();
    }
    g.restore();
  };
  // ---- drawn back to front ----
  if (kneel) { g.save(); g.beginPath(); g.rect(-CX * ppu, -FEET * ppu, W, FEET * ppu + 0.5 * ppu); g.clip(); }
  if (view === "front") {
    ripple("front_cape", (h) => wind(h, 43, 1.5), bob - sink);
    blit("front", 0, bob - sink);
    drawArm(); blit("front_pauldron", 0, bob - sink);
  } else if (view === "back") {
    drawArm(); drawSmear(); drawStaff(); drawFist(); drawOrb();
    ripple("back", (h) => wind(h, 40, 1.1), bob - sink);
  } else {
    const lift = walking ? 0.2 + 0.05 * Math.sin(ph * 2) : 0.03 * Math.sin(t * 1.3), cp = V.capePivot;   // the cloak streams out behind him when he moves
    g.save(); g.translate(cp[0] * ppu, -(cp[1] + bob - sink) * ppu); g.rotate(lift); g.translate(-cp[0] * ppu, cp[1] * ppu);
    ripple("side_cape", (h) => wind(h, 43, 1.9, 1.2), 0); g.restore();
    blit("side", 0, bob - sink);
    drawArm(); blit("side_pauldron", 0, bob - sink);
  }
  if (kneel) {                                         // the pool of his robes on the ground
    g.restore();
    g.fillStyle = theme.robe[3]; g.beginPath(); g.ellipse(0, -0.6 * ppu, 15 * ppu, 3.4 * ppu, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = theme.robe[5]; g.beginPath(); g.ellipse(0, -1.5 * ppu, 13.4 * ppu, 2.1 * ppu, 0, Math.PI, Math.PI * 2); g.fill();
    g.fillStyle = theme.robe[2]; for (const x of [-9, -4, 2, 7.5]) g.fillRect(x * ppu, -1.6 * ppu, 0.5 * ppu, 2.6 * ppu);
  }
  if (view !== "back") { drawSmear(); drawStaff(); drawFist(); drawOrb(); }
  // his eyes, burning in the brim's shadow
  const eg = (o.eyes ?? o.glow ?? 1);
  if (eg > 0) for (const [ex, eh] of V.eyes) { const x = ex * ppu, y = -(eh + bob - sink) * ppu, pulse = 0.85 + 0.15 * Math.sin(t * 4.3 + ex);
    glowDot(g, x, y, 1.5 * ppu, spell[5], 0.4 * eg * pulse); glowDot(g, x, y, 0.62 * ppu, spell[6], 0.95 * eg); glowDot(g, x, y, 0.3 * ppu, "#ffffff", 0.95 * eg); }
  g.restore();
  const sx = flip ? -1 : 1;
  return { orb: [orb[0] * sx, orb[1]], hand: [hand[0] * sx, hand[1]], view, flip, bob: bob - sink, glow: glowLv };
}
