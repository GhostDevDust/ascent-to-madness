// The detailed wizard for the HD-2D view (64x64, feet at row 61): shaded shapes + outline, three facings, a 4-frame walk,
// and a gnarled staff that swings with a green smear and flares when casting.
import { Px, RAMP, OUTLINE, hash } from "./painter.js";

const P = RAMP.robe, G = RAMP.grey, GR = RAMP.spell, SK = RAMP.skin;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const pick = Px.pick;

// a cone hat: base centre (bx, by), height h, half width w, tip leaning by `lean` and drooping at the end
function hat(px, bx, by, h, w, lean, oy, rune) {
  for (let y = by - h; y <= by; y++) {
    const k = (by - y) / h; // 0 at brim, 1 at tip
    let axis = bx + lean * Math.pow(k, 1.6);
    if (k > 0.78) axis += (k - 0.78) * lean * 2.2; // the tip flops over
    const hw = w * (1 - k) + 0.6;
    for (let x = Math.floor(axis - hw); x <= Math.ceil(axis + hw); x++) {
      const nx = (x + 0.5 - axis) / hw;
      if (Math.abs(nx) > 1) continue;
      const t = Px.light(nx, -0.35, Math.sqrt(1 - nx * nx));
      let col = pick("robe", 2, 6.5, t, x, y);
      if (y >= by - 3 && y <= by - 2) col = pick("spell", 1.5, 5, t, x, y); // band
      if (hash(x, y, 7) < 0.05) col = P[2];
      px.set(x, y + oy, col, 2 + Math.sqrt(1 - nx * nx));
    }
  }
  if (rune) for (const [x, y] of [[0, 0], [0, 1], [0, 2], [-1, 1], [1, 1]]) px.set(bx + lean * 0.25 + x, by - 8 + y + oy, GR[5], 5);
}

// robe: trapezoid with folds; front (cx), widths at top and hem
function robe(px, cx, y0, y1, wTop, wHem, sway, oy, opts = {}) {
  for (let y = y0; y <= y1; y++) {
    const k = (y - y0) / (y1 - y0), hw = wTop + (wHem - wTop) * k, c = cx + sway * k * k;
    for (let x = Math.floor(c - hw); x <= Math.ceil(c + hw); x++) {
      const nx = (x + 0.5 - c) / hw;
      if (Math.abs(nx) > 1) continue;
      let t = Px.light(nx * 0.9, 0.15, Math.sqrt(1 - nx * nx * 0.8));
      t += 0.16 * Math.sin((x - c) * 0.85 + k * 1.5) * k; // folds deepen toward the hem
      let col = pick("robe", 1, 6, clamp01(t), x, y);
      if (opts.trim && Math.abs(x + 0.5 - c) < 1.6 && y > y0 + 10) col = pick("robe", 5, 8, clamp01(t), x, y);
      if (opts.trim && Math.abs(x + 0.5 - c) < 0.6 && y > y0 + 10 && (y % 5) === 0) col = GR[5];
      if (y >= y1 - 2) col = pick("robe", 5, 8, clamp01(t), x, y);
      if (y === y1 - 3) col = P[2];
      px.set(x, y + oy, col, 1 + Math.sqrt(1 - nx * nx));
    }
  }
}

function beard(px, pts, oy) {
  px.poly(pts.map(([x, y]) => [x, y + oy]), (x, y) => {
    const strand = hash(x, 3, 11) < 0.3 ? -0.25 : 0;
    const cx = (pts[0][0] + pts[1][0]) / 2, nx = (x - cx) / 6;
    const t = clamp01(Px.light(nx, 0, 0.8) + strand + (hash(x, y, 2) - 0.5) * 0.1);
    return pick("grey", 4, 8, t, x, y);
  }, 4);
}

// black hair falling from under the hat brim to the shoulders: a lock either side of the face (side = -1 / 1), or one behind (side 0)
const HR = RAMP.hair;
function hairLock(px, pts, oy, z = 3.2) {
  px.poly(pts.map(([x, y]) => [x, y + oy]), (x, y) => {
    const strand = hash(x, 5, 13) < 0.28 ? 0.25 : 0; // bright strands catch the light
    return pick("hair", 1, 6.5, clamp01(0.35 + strand - (y - 18) * 0.02 + (hash(x, y, 3) - 0.5) * 0.08), x, y);
  }, z);
}

function boots(px, xs, y, oy) { for (const [x, dy] of xs) px.ellipse(x, y + dy + oy, 3.2, 1.7, "grey", 0, 3, 0.5); }

// ---- the three facings, without the staff ----
function drawDown(px, f) {
  const oy = [0, -1, 0, -1][f], sway = [0, 1, 0, -1][f];
  boots(px, [[28 + (f === 1 ? -1 : 0), f === 1 ? 1 : 0], [36 + (f === 3 ? 1 : 0), f === 3 ? 1 : 0]], 59, oy);
  robe(px, 32, 27, 58, 8, 12.5, sway, oy, { trim: true });
  // sleeves and hands
  for (const s of [-1, 1]) {
    px.poly([[32 + s * 7, 27 + oy], [32 + s * 11, 30 + oy], [32 + s * 13.5, 43 + oy], [32 + s * 8, 43 + oy], [32 + s * 7, 33 + oy]], (x, y) => pick("robe", 1.5, 6, clamp01(Px.light(s * 0.6, 0.1, 0.7) + (y - 30) * -0.01), x, y), 3);
    px.line(32 + s * 13.2, 42.5 + oy, 32 + s * 8.2, 42.5 + oy, 2, (x, y) => P[7], 3.2);
    px.ellipse(32 + s * 11, 45 + oy, 2.2, 2, "skin", 1, 5, 3.4);
  }
  // belt and buckle
  for (let x = 23; x <= 41; x++) for (const y of [36, 37]) if (px.get(x, y + oy)) px.set(x, y + oy, pick("spell", 1, 4, y === 36 ? 0.8 : 0.3, x, y), 2.5);
  px.ellipse(32, 36.5 + oy, 2, 1.8, "grey", 4, 8, 3);
  // mantle
  px.ellipse(32, 28 + oy, 11.5, 4.6, "robe", 2, 7, 2.6, (x, y, t, nx, ny) => (ny > 0.55 ? P[7] : null));
  // face, brows, eyes
  px.ellipse(32, 21.5 + oy, 5.4, 5, "skin", 1.5, 5, 3);
  for (let x = 27; x <= 37; x++) { px.set(x, 18 + oy, SK[1], 3.5); px.set(x, 19 + oy, SK[2], 3.5); } // shadow under the brim
  for (const s of [-1, 1]) {
    const ex = s < 0 ? 29 : 34; // eyes: dark with a bright green iris
    px.set(ex, 21 + oy, OUTLINE, 4); px.set(ex + 1, 21 + oy, GR[5], 4.1);
    for (let i = 0; i < 3; i++) px.set(ex - (s < 0 ? 1 : 0) + i, 20 + oy, HR[1], 4.2); // dark brows
  }
  px.set(32, 22 + oy, SK[3], 4); px.set(32, 23 + oy, SK[1], 4); px.set(31, 23 + oy, SK[2], 4);
  px.set(31, 25 + oy, SK[1], 4); px.set(32, 25 + oy, SK[1], 4); px.set(33, 25 + oy, SK[2], 4); // mouth
  hairLock(px, [[25.5, 17], [29, 17], [28.2, 21], [27.6, 27], [28.4, 31], [25, 30], [24.6, 24]], oy, 3.6);
  hairLock(px, [[35, 17], [38.5, 17], [39.4, 24], [39, 30], [35.6, 31], [36.4, 27], [35.8, 21]], oy, 3.6);
  for (let x = 28; x <= 36; x++) if ((x + 1) % 3) px.set(x, 19 + oy, HR[2 + (x % 2)], 3.7); // fringe under the brim
  // hat
  px.ellipse(32, 17 + oy, 13.5, 2.8, "robe", 1, 5, 2.2);
  hat(px, 32, 16, 14, 8.5, 6, oy, true);
}

function drawUp(px, f) {
  const oy = [0, -1, 0, -1][f], sway = [0, 1, 0, -1][f];
  boots(px, [[28, f === 1 ? 1 : 0], [36, f === 3 ? 1 : 0]], 59, oy);
  robe(px, 32, 27, 58, 8, 12.5, sway, oy);
  for (const s of [-1, 1]) {
    px.poly([[32 + s * 7, 27 + oy], [32 + s * 11, 30 + oy], [32 + s * 13, 42 + oy], [32 + s * 8.5, 42 + oy], [32 + s * 7, 33 + oy]], (x, y) => pick("robe", 1, 5, clamp01(Px.light(s * 0.6, 0.2, 0.6)), x, y), 3);
  }
  for (let x = 23; x <= 41; x++) for (const y of [36, 37]) if (px.get(x, y + oy)) px.set(x, y + oy, pick("spell", 1, 3, 0.5, x, y), 2.5);
  // hood folded on the back, then long grey hair over it
  px.ellipse(32, 29 + oy, 9, 5, "robe", 1, 6, 2.6);
  px.ellipse(32, 21 + oy, 5.6, 5, "hair", 1, 6, 3);
  hairLock(px, [[26.5, 22], [37.5, 22], [36.5, 30], [32, 32.5], [27.5, 30]], oy, 3.4);
  px.ellipse(32, 17 + oy, 13.5, 2.8, "robe", 1, 5, 2.2);
  hat(px, 32, 16, 14, 8.5, -6, oy, false);
}

function drawSide(px, f) {
  const oy = [0, -1, 0, -1][f], step = [0, 3, 0, -3][f];
  boots(px, [[33 + step, 0], [28 - step, 0]], 59, oy);
  robe(px, 31, 27, 58, 6.5, 10.5, [0, 1.5, 0, -1.5][f], oy);
  for (let x = 23; x <= 39; x++) for (const y of [36, 37]) if (px.get(x, y + oy)) px.set(x, y + oy, pick("spell", 1, 4, y === 36 ? 0.8 : 0.3, x, y), 2.5);
  // the arm reaching forward
  px.poly([[29, 28 + oy], [35, 29 + oy], [41, 38 + oy], [37, 41 + oy], [30, 34 + oy]], (x, y) => pick("robe", 2, 6.5, clamp01(0.75 - (x - 30) * 0.02), x, y), 3.5);
  px.line(40.5, 38 + oy, 37.5, 41 + oy, 2, P[7], 3.6);
  px.ellipse(41, 40.5 + oy, 2.2, 2, "skin", 1, 5, 3.8);
  px.ellipse(30, 28 + oy, 8, 4.4, "robe", 2, 7, 2.6, (x, y, t, nx, ny) => (ny > 0.55 ? P[7] : null));
  // hair behind, face in profile, nose, beard pointing forward
  hairLock(px, [[25.5, 18], [32, 18], [31.5, 26], [30.5, 31], [26.5, 31.5], [25, 25]], oy, 2.8); // black hair behind
  px.ellipse(33.5, 21.5 + oy, 4, 4.8, "skin", 1.5, 5, 3);
  for (let y = 18; y <= 19; y++) for (let x = 30; x <= 37; x++) px.set(x, y + oy, y === 18 ? SK[1] : SK[2], 3.4);
  px.set(38, 21 + oy, SK[4], 3.6); px.set(38, 22 + oy, SK[3], 3.6); px.set(37, 23 + oy, SK[2], 3.6); // nose
  px.set(35, 21 + oy, OUTLINE, 4); px.set(36, 21 + oy, GR[5], 4.1);
  for (let x = 34; x <= 37; x++) px.set(x, 20 + oy, HR[1], 4.2);
  px.set(36, 25 + oy, SK[1], 3.6); // mouth
  hairLock(px, [[31, 18], [34, 18], [33, 21], [32.4, 27], [30.8, 28]], oy, 3.5); // a lock in front of the ear
  px.ellipse(31, 17 + oy, 11.5, 2.6, "robe", 1, 5, 2.2);
  hat(px, 31, 16, 14, 7.5, -7, oy, false);
}

// ---- the staff: a crooked branch with a gnarled root ball on top (the runed upgrade adds green runes and a glowing stone) ----
export function rootBall(px, gx, gy, r, lv, bright, z, seed = 1) {
  // a knot of twisted roots: a few blobs, then curling tendrils
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + seed, d = r * 0.45;
    px.ellipse(gx + Math.cos(a) * d, gy + Math.sin(a) * d * 0.8, r * 0.55, r * 0.5, "wood", 1, 5.5, z + (Math.sin(a) < 0 ? 0 : 0.3));
  }
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + seed * 2, len = r * (1.1 + hash(i, seed, 3) * 0.6);
    px.line(gx + Math.cos(a) * r * 0.6, gy + Math.sin(a) * r * 0.6, gx + Math.cos(a + 0.5) * len, gy + Math.sin(a + 0.5) * len, 1, (x, y) => RAMP.wood[2 + (i % 3)], z + 0.4);
  }
  if (lv > 1 || bright) { // a stone glowing inside the roots
    px.ellipse(gx, gy, r * 0.42, r * 0.42, "spell", bright ? 4 : 3, 7, z + 0.6);
    px.set(gx - 1, gy - 1, RAMP.spell[7], z + 1);
  }
}
function staff(px, hx, hy, ang, len, lv, bright, z) {
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const tx = hx + dx * len, ty = hy + dy * len, bx = hx - dx * 12, by = hy - dy * 12;
  // a slightly crooked shaft: bends a pixel or two along its length
  px.line(bx, by, tx, ty, 2, (x, y, k) => {
    const knot = hash(Math.round(k * 24), 0, 3) < 0.22;
    if (lv > 1 && Math.round(k * 30) % 6 === 0) return RAMP.spell[5];
    return knot ? RAMP.wood[1] : Px.pick("wood", 2, 5, 0.75 - k * 0.25 + (hash(Math.round(x), Math.round(y), 4) - 0.5) * 0.2, Math.round(x), Math.round(y));
  }, z);
  for (const k of [0.3, 0.62]) { const sx = bx + (tx - bx) * k, sy = by + (ty - by) * k; px.set(sx + nx * 1.5, sy + ny * 1.5, RAMP.wood[3], z + 0.1); px.set(sx + nx * 2.5, sy + ny * 2.5 - 1, RAMP.wood[2], z + 0.1); } // little twig stubs
  const gx = tx + dx * 2.5, gy = ty + dy * 2.5;
  rootBall(px, gx, gy, lv > 1 ? 4 : 3.6, lv, bright, z + 0.2);
  return [gx, gy];
}

const bodyCache = new Map();
function body(dir, f, flip) {
  const key = `${dir}:${f}:${flip}:${RAMP.robe[4]}${RAMP.spell[5]}`; // redrawn when your colour changes
  if (bodyCache.has(key)) return bodyCache.get(key);
  const px = new Px(64, 64);
  if (dir === "down") drawDown(px, f); else if (dir === "up") drawUp(px, f); else drawSide(px, f);
  px.creases(OUTLINE, 1.2);
  bodyCache.set(key, px);
  return px;
}

let out = null;
let lastKey = "";
// p: dir ("up" | "down" | "left" | "right", already relative to the camera), moving, walk, melee, cast, aim (screen space), staffLv
export function wizardHD(p, MELEE = 0.3, CAST = 0.22) {
  const f = p.moving ? Math.floor(p.walk * 0.9) % 4 : 0;
  const side = p.dir === "left" || p.dir === "right", flip = p.dir === "left";
  const dir = side ? "side" : p.dir;
  const lv = p.staffLv || 1;
  const swinging = p.melee > 0, casting = p.cast > 0;
  const key = `${RAMP.robe[4]}${RAMP.spell[5]}:${dir}:${f}:${flip}:${lv}:${swinging ? p.melee.toFixed(2) : 0}:${casting ? p.cast.toFixed(2) : 0}:${p.aim.x.toFixed(1)},${p.aim.y.toFixed(1)}`;
  if (!out) { out = document.createElement("canvas"); out.width = out.height = 64; }
  if (key === lastKey) return out;
  lastKey = key;

  // copy the cached body into a fresh painter so the staff can sit in front or behind by depth
  const b = body(dir, f, false), px = new Px(64, 64);
  px.c = b.c.slice(); px.z = b.z.slice();
  const oy = [0, -1, 0, -1][f];
  // the staff's hand and idle angle, in unflipped (facing right) space for the side view
  let aimA = Math.atan2(p.aim.y, p.aim.x);
  if (flip) aimA = Math.PI - aimA;
  let smear = null;
  if (swinging) {
    const k = 1 - p.melee / MELEE, a0 = aimA - 1.9, a1 = aimA + 1.9;
    const a = a0 + (a1 - a0) * k;
    staff(px, 34, 38 + oy, a, 22, lv, false, 6);
    smear = { a0, a: a, cx: 34, cy: 38 + oy };
  } else if (casting) {
    staff(px, 34, 37 + oy, aimA, 20, lv, true, 6);
  } else if (dir === "down") staff(px, 43, 45 + oy, -Math.PI / 2 + 0.06, 30, lv, false, 3.5);
  else if (dir === "up") staff(px, 21, 44 + oy, -Math.PI / 2 - 0.06, 30, lv, false, 0.2);
  else staff(px, 41, 40 + oy, -Math.PI / 2 + 0.12, 30, lv, false, 4.2);
  px.outline();

  const g = out.getContext("2d");
  g.clearRect(0, 0, 64, 64);
  g.drawImage(px.canvas(flip), 0, 0);
  // motion smear and spell glow drawn softly on top
  if (smear) {
    g.save(); g.fillStyle = RAMP.spell[5];
    const span = smear.a - smear.a0;
    for (let a = Math.max(smear.a0, smear.a - 1.6); a < smear.a; a += 0.03) {
      g.globalAlpha = 0.55 * (1 - (smear.a - a) / Math.min(1.6, span || 1));
      for (let r = 18; r < 26; r++) {
        const x = smear.cx + Math.cos(a) * r, y = smear.cy + Math.sin(a) * r;
        g.fillRect(Math.round(flip ? 63 - x : x), Math.round(y), 1, 1);
      }
    }
    g.restore();
  }
  if (casting) {
    const k = p.cast / CAST, d = 20 + 4;
    let gx = 34 + Math.cos(aimA) * d, gy = 37 + oy + Math.sin(aimA) * d;
    if (flip) gx = 63 - gx;
    g.save(); g.globalAlpha = 0.5 * k; g.fillStyle = RAMP.spell[6];
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + k * 3; g.fillRect(Math.round(gx + Math.cos(a) * (6 - k * 3)), Math.round(gy + Math.sin(a) * (6 - k * 3)), 1, 1); }
    g.restore();
  }
  return out;
}
