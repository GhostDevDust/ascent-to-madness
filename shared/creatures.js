// The castle's creatures, drawn in the same shaded pixel style as the HD-2D wizard and the dragon (painter.js):
// hollows (hooded wraiths), skeletons, spiders, slimes and bats. Every sprite is cached by its arguments.
// For the 160x144 top-down view, `small()` gives a softened half-size copy.
import { Px, RAMP, OUTLINE, hash } from "./painter.js";

const P = RAMP.purple, GR = RAMP.green, B = RAMP.bone;
const cache = new Map();
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const pick = Px.pick;

// ---------- hollow: a hooded wraith with a tattered, drifting tail and reaching claws ----------
export function hollowSprite(frame = 0) {
  const f = frame % 4;
  return memo(`hollow:${f}`, () => {
    const px = new Px(32, 32), ph = f * Math.PI / 2;
    // the robe / body, narrowing into wisps that wave
    for (let y = 9; y <= 31; y++) {
      const k = (y - 9) / 22, hw = 7.6 * (1 - k * 0.5) + Math.sin(k * 6 + ph) * 0.6, cx = 16 + Math.sin(k * 3.2 + ph) * k * 2.6;
      for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
        const nx = (x + 0.5 - cx) / hw;
        if (Math.abs(nx) > 1) continue;
        if (k > 0.55 && hash(x, y + f * 3, 9) < (k - 0.55) * 2.1) continue; // tatters
        if (k > 0.8 && Math.abs(Math.sin((x - cx) * 1.3 + ph)) < 0.35) continue; // separate wisps
        const t = Px.light(nx, 0.15, Math.sqrt(1 - nx * nx));
        let col = pick("purple", 2.5, 7.5, t * (1 - k * 0.35), x, y);
        if (Math.sin((x - cx) * 1.6 + k * 4) > 0.82) col = P[3]; // folds
        px.set(x, y, col, Math.sqrt(1 - nx * nx));
      }
    }
    // the hood, and the dark hollow where a face should be
    px.ellipse(16, 10, 7, 7.6, "purple", 3, 8, 1);
    px.ellipse(16, 11.6, 4.3, 4.6, "purple", 0, 1.6, 2.5, (x, y, t) => (t > 0.75 ? P[1] : P[0]));
    // eyes: two cold green points, a little uneven
    for (const [x, y] of [[14, 11], [18, 11]]) { px.set(x, y, GR[5], 4); px.set(x + 1, y, GR[6], 4); px.set(x, y + 1, GR[3], 4); }
    px.set(16, 14, P[2], 4); // the hint of a mouth
    // arms reaching forward, bony claws
    const bob = Math.sin(ph) * 1.2;
    for (const s of [-1, 1]) {
      const sx = 16 + s * 6, hx = 16 + s * 11, hy = 19 + bob * s;
      px.line(sx, 15, hx, hy, 2.2, (x, y, k) => pick("purple", 3, 6, 1 - k * 0.6, x, y), 1.5);
      for (const d of [-1, 0, 1]) px.line(hx, hy, hx + s * 2, hy + 1.5 + d * 1.2, 1, B[3], 1.6);
    }
    px.outline(); px.creases(OUTLINE, 1.2);
    return px.canvas();
  });
}

// ---------- skeleton: a skull with green-lit sockets, ribs, a rusted blade; 4-frame walk, a strike, and a heap of bones ----------
function boneLine(px, x0, y0, x1, y1, w, z) {
  px.line(x0, y0, x1, y1, w, (x, y, k) => pick("bone", 2, 5.4, 0.55 + 0.4 * Math.sin(k * Math.PI), x, y), z);
  for (const [x, y] of [[x0, y0], [x1, y1]]) px.ellipse(x, y, w * 0.7, w * 0.7, "bone", 2, 5, z + 0.1); // knobbly joints
}
export function skeletonSprite(frame = 0, pose = "walk") {
  const f = frame % 4;
  return memo(`skel:${pose}:${f}`, () => {
    const px = new Px(32, 32);
    if (pose === "bones") { // collapsed: the skull on top of a scatter of bones
      boneLine(px, 6, 27, 14, 29, 1.6, 0); boneLine(px, 17, 29, 26, 26, 1.6, 0); boneLine(px, 10, 30, 22, 30, 1.4, 0.2);
      for (let i = 0; i < 4; i++) px.line(12 + i * 2.2, 26, 13 + i * 2.2, 29, 1, B[3], 0.3); // ribs
      px.ellipse(16, 25, 3.6, 3.2, "bone", 2, 5.5, 1);
      for (const x of [14, 17]) { px.set(x, 25, P[0], 2); px.set(x + 0.5, 25, GR[3], 2.1); }
      px.outline(); return px.canvas();
    }
    const swing = pose === "walk" ? [0, 1, 0, -1][f] : 0, bob = pose === "walk" ? Math.abs(swing) * 0.5 : 0;
    const hipY = 20 - bob, chestY = 13 - bob;
    // legs (behind) and pelvis
    for (const s of [-1, 1]) {
      const kx = 16 + s * 2.5 + swing * s * 2, fx = 16 + s * 3 + swing * s * 3.5;
      boneLine(px, 16 + s * 2, hipY + 1, kx, hipY + 5.5, 1.6, 0.5);
      boneLine(px, kx, hipY + 5.5, fx, 30, 1.4, 0.6);
      px.line(fx, 30, fx + s * 1.8, 30.5, 1.2, B[3], 0.7); // feet
    }
    px.ellipse(16, hipY, 3.4, 1.8, "bone", 1.5, 5, 1);
    // spine and ribcage
    for (let y = chestY; y <= hipY; y++) px.set(16, y, (y % 2) ? B[4] : B[2], 1.2);
    for (let i = 0; i < 4; i++) {
      const y = chestY + 1 + i * 1.6, w = 4.6 - i * 0.6;
      for (let x = -w; x <= w; x += 0.5) px.set(16 + x, y + Math.abs(x) * 0.35, pick("bone", 2, 5.5, 1 - Math.abs(x) / w * 0.6, Math.round(x), Math.round(y)), 1.5);
    }
    px.ellipse(16, chestY - 0.5, 4.2, 1.2, "bone", 2, 5, 1.6); // collarbones
    // arms: in the strike, the blade arm goes up over the head
    const strike = pose === "strike" || pose === "wind";
    for (const s of [-1, 1]) {
      const sx = 16 + s * 4.4, sy = chestY;
      if (strike && s === 1) {
        boneLine(px, sx, sy, sx + 2.5, sy - 5, 1.5, 2); boneLine(px, sx + 2.5, sy - 5, sx + 1, sy - 9, 1.3, 2.1);
        px.line(sx + 1, sy - 9, sx - 7, sy - 15, 2, (x, y, k) => pick("grey", 3, 7, 1 - k * 0.5, x, y), 2.4); // rusted blade
        px.line(sx, sy - 8, sx + 2.4, sy - 10, 1, RAMP.wood[3], 2.5);
      } else {
        const ex = sx + s * 1.8 - swing * s, ey = sy + 5.5;
        boneLine(px, sx, sy, ex, ey, 1.5, 2); boneLine(px, ex, ey, ex + s * 0.5 + swing * s * 0.8, ey + 5, 1.3, 2.1);
        if (s === 1) px.line(ex + 0.5 + swing * 0.8, ey + 5, ex + 2 + swing, ey + 13, 2, (x, y, k) => pick("grey", 3, 7, 1 - k * 0.5, x, y), 2.4); // blade held low
      }
    }
    // skull: cranium, cheekbones, sockets with a green glow, jaw that hangs open in the strike
    px.ellipse(16, 6.5 - bob, 4.6, 4.3, "bone", 2, 5.6, 3);
    px.ellipse(16, 9.6 - bob, 3, 1.6 + (strike ? 0.8 : 0), "bone", 1.5, 4.5, 2.9);
    for (const x of [14.2, 17.8]) { px.ellipse(x, 7 - bob, 1.3, 1.3, "purple", 0, 0.5, 3.5, () => P[0]); px.set(x, 7 - bob, GR[5], 3.7); }
    px.set(16, 8.6 - bob, P[0], 3.6);
    for (let x = 14; x <= 18; x++) px.set(x, 10.4 - bob + (strike ? 0.8 : 0), (x % 2) ? B[5] : P[1], 3.6); // teeth
    px.outline(); px.creases(OUTLINE, 1.1);
    return px.canvas();
  });
}

// ---------- spider: a fat abdomen marked with a pale skull, a cluster of green eyes, eight jointed legs ----------
export function spiderSprite(frame = 0, pose = "walk") {
  const f = frame % 4;
  return memo(`spider:${pose}:${f}`, () => {
    const px = new Px(32, 32), crouch = pose === "wind" ? 2 : 0, leap = pose === "leap";
    const by = 21 + crouch;
    // legs: four each side, fanned from front to back so each one reads; knees high, thin shins; pairs lift as it walks
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const lift = pose === "walk" ? ((i + f) % 2 ? -1.8 : 0.4) : leap ? -2 : 0;
      const fan = [-0.95, -0.35, 0.3, 0.9][i]; // front legs reach forward (down the sprite), back legs back
      const ax = 16 + s * 2.5, ay = by - 1 + fan * 2;
      const kx = 16 + s * (7.5 + Math.abs(fan) * 1.2), ky = by - 6.5 + fan * 3.2 + lift + crouch;
      const fx = 16 + s * (12 + (1 - Math.abs(fan)) * 2.6), fy = by + 2 + fan * 6.5 + (leap ? -2.5 : 0) + crouch * 0.5;
      px.line(ax, ay, kx, ky, 1, (x, y, k) => pick("purple", 1.5, 4, 1 - k * 0.5, x, y), 0.5 + i * 0.01);
      px.line(kx, ky, fx, fy, 1, (x, y, k) => pick("purple", 0.5, 3, 1 - k, x, y), 0.6);
      px.set(kx, ky, P[5], 0.8); px.set(fx, fy, P[1], 0.7);
    }
    // abdomen with markings, then the head
    px.ellipse(16, by - 4.5, 7, 6, "purple", 1, 5.5, 1, (x, y, t, nx, ny) => {
      const mx = Math.abs(x + 0.5 - 16), my = y + 0.5 - (by - 5.5);
      if ((mx < 1.6 && my > -3 && my < 1) || (mx > 1.2 && mx < 2.6 && my > -2.5 && my < -0.8)) return mx < 1.2 ? P[1] : RAMP.bone[3]; // a pale skull mark
      if (hash(x, y, 4) < 0.08) return P[6];
      return null;
    });
    px.ellipse(16, by + 2.5, 4, 3.2, "purple", 1, 5, 2);
    for (const [x, y, c] of [[14, by + 2, 5], [17, by + 2, 5], [15, by + 1, 6], [16, by + 1, 6], [13.5, by + 3, 3], [17.5, by + 3, 3]]) px.set(x, y, GR[c], 3);
    for (const s of [-1, 1]) px.line(16 + s * 1.2, by + 4.5, 16 + s * 1.8, by + 6.5, 1, RAMP.bone[4], 3); // fangs
    px.outline(); px.creases(OUTLINE, 1.2);
    return px.canvas();
  });
}

// ---------- slime: a glossy green blob with something dark suspended inside it; squashes and stretches as it hops ----------
export function slimeSprite(squash = 0, small = false) {
  const q = Math.round(squash * 4) / 4; // -1 flat .. 1 tall
  return memo(`slime:${q}:${small}`, () => {
    const S = small ? 20 : 32, px = new Px(S, S), k = small ? 0.6 : 1;
    const rx = (10 - q * 2.2) * k, ry = (7.5 + q * 3) * k, cx = S / 2, cy = S - 1.5 - ry;
    px.ellipse(cx, cy, rx, ry, "green", 0.6, 4.2, 0, (x, y, t, nx, ny) => {
      if (ny > 0.55 && hash(x, y, 2) < 0.4) return GR[1]; // heavier, darker at the bottom
      return null;
    });
    // a skull floating inside (the big ones only), two dark eyes, and a wet highlight
    if (!small) { px.ellipse(cx + 2, cy + 2, 2.4, 2.1, "bone", 1, 3, 0.4); px.set(cx + 1.4, cy + 2, GR[1], 0.6); px.set(cx + 2.8, cy + 2, GR[1], 0.6); }
    for (const s of [-1, 1]) px.ellipse(cx + s * 3 * k, cy - ry * 0.25, 1.1 * k + 0.3, 1.5 * k + 0.3, "purple", 0, 0.5, 1.5, () => P[0]);
    px.ellipse(cx - rx * 0.45, cy - ry * 0.5, rx * 0.22, ry * 0.18, "green", 6, 7, 1.6, () => GR[7]);
    px.outline("#04200f");
    return px.canvas();
  });
}

// ---------- bat: wings up, wings down, and hanging asleep ----------
export function batSprite(frame = 0, roost = false) {
  const f = roost ? 2 : frame % 2;
  return memo(`bat:${f}`, () => {
    const px = new Px(20, 14);
    if (f === 2) { // hanging upside down, wings wrapped
      px.ellipse(10, 6.5, 2.6, 4.2, "purple", 0.5, 3.5, 1);
      px.line(10, 1, 10, 2.6, 1, P[3], 1.2); px.set(9, 10, GR[4], 2); px.set(11, 10, GR[4], 2);
      px.outline(); return px.canvas();
    }
    const up = f === 0;
    for (const s of [-1, 1]) { // scalloped membrane wings between finger bones
      const pts = up ? [[10 + s * 1.5, 5.5], [10 + s * 5, 1.5], [10 + s * 9.5, 1], [10 + s * 8, 5], [10 + s * 6.5, 4.2], [10 + s * 5, 7], [10 + s * 3, 6.5]]
                     : [[10 + s * 1.5, 6], [10 + s * 5, 6.5], [10 + s * 9.5, 10.5], [10 + s * 7.5, 10], [10 + s * 6, 11.5], [10 + s * 4.5, 9.5], [10 + s * 2.5, 9]];
      px.poly(pts, (x, y) => pick("purple", 0.5, 3, hash(x, y, 1) * 0.5 + 0.3, x, y), 0.5);
      px.line(10 + s * 1.5, 6, pts[2][0], pts[2][1], 1, P[4], 0.6); // the wing's leading bone
    }
    px.ellipse(10, 7, 2.2, 2.6, "purple", 1, 4, 1);
    for (const s of [-1, 1]) px.set(10 + s * 1.5, 4.2, P[4], 1.2); // ears
    px.set(9, 6.5, GR[5], 2); px.set(11, 6.5, GR[5], 2);
    px.outline(); return px.canvas();
  });
}

// cobweb strung across a corner (a 16x16 canvas, anchored in the top-left corner)
export function cobweb() {
  return memo("web", () => {
    const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d");
    g.strokeStyle = "rgba(216,216,224,.75)"; g.lineWidth = 1;
    for (const a of [0, 0.35, 0.75, 1.15, 1.5707]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 32, Math.sin(a) * 32); g.stroke(); }
    for (const r of [7, 13, 19, 25]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * 1.5707, rr = r - Math.sin(i / 8 * Math.PI * 4) * 1.4; i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
    return c;
  });
}

// ---------- Morvane, the Mad Archmage: tall, hunched, a crown of black thorns, a grey beard to his belt, burning green eyes ----------
// pose: "idle" (staff planted), "cast" (staff raised, orb blazing). frame 0-3 sways the robe hem.
// opts.staff = false leaves the staff out (the cutscene draws and swings its own)
export function archmageSprite(frame = 0, pose = "idle", opts = {}) {
  const f = frame % 4, withStaff = opts.staff !== false;
  return memo(`archmage:${f}:${pose}:${withStaff}`, () => {
    const px = new Px(48, 64), ph = f * Math.PI / 2, cast = pose === "cast";
    const G = RAMP.grey;
    // robe: a long bell of deep purple with fur-trimmed shoulders
    for (let y = 22; y <= 61; y++) {
      const k = (y - 22) / 39, hw = 7 + k * 9 + Math.sin(k * 5 + ph) * (k * 0.8), cx = 24 + Math.sin(ph + k * 2) * k * 0.8;
      for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
        const nx = (x + 0.5 - cx) / hw; if (Math.abs(nx) > 1) continue;
        if (y > 58 && hash(x, y + f, 4) < 0.35) continue; // ragged hem
        const t = Px.light(nx, 0.1, Math.sqrt(1 - nx * nx));
        let col = pick("purple", 1, 5.5, t, x, y);
        if (Math.sin((x - cx) * 1.1 + k * 3) > 0.86) col = P[1]; // deep folds
        if (Math.abs(x - cx) < 1.2 && y > 30) col = P[0]; // the robe's parting
        px.set(x, y, col, Math.sqrt(1 - nx * nx));
      }
    }
    // a green-stitched sash and the sigil on his chest
    for (let x = 17; x <= 31; x++) px.set(x, 36, x % 3 ? GR[2] : GR[4], 2.2);
    for (const [x, y] of [[24, 29], [23, 30], [25, 30], [24, 31], [24, 28]]) px.set(x, y, GR[5], 2.5);
    // fur mantle over the shoulders
    px.ellipse(24, 22, 11, 5, "grey", 1.5, 5, 1.5, (x, y, t) => (hash(x, y, 7) < 0.3 ? G[Math.round(1 + t * 3)] : null));
    // head: a deep hood, a gaunt pale face
    px.ellipse(24, 13, 7.5, 8.5, "purple", 1, 5, 1);
    px.ellipse(24, 15, 4.6, 5.4, "skin", 1, 4.5, 2.5);
    // eyes: burning green, and the shadow of a frown above them
    for (const x of [22, 26]) { px.set(x, 14, GR[7], 4); px.set(x - 1, 14, GR[5], 4); px.set(x, 13, OUTLINE, 4); px.set(x - 1, 13, OUTLINE, 4); }
    if (cast) for (const x of [21, 27]) px.set(x, 14, GR[6], 4);
    // the beard, long and grey, down past the sash
    for (let y = 17; y <= 40; y++) {
      const k = (y - 17) / 23, hw = 4.2 * (1 - k * 0.75) + 0.6;
      for (let x = Math.floor(24 - hw); x <= Math.ceil(24 + hw); x++) {
        const nx = (x + 0.5 - 24) / hw; if (Math.abs(nx) > 1) continue;
        px.set(x, y, pick("bone", 2.5, 5.5, Px.light(nx, 0.2, Math.sqrt(1 - nx * nx)) - (x + y) % 3 * 0.08, x, y), 3);
      }
    }
    // crown of black thorns
    for (const [x, h] of [[18, 4], [20, 6], [22, 5], [24, 8], [26, 5], [28, 6], [30, 4]]) px.line(x, 7, x + (x - 24) * 0.12, 7 - h, 1, (xx, yy, k) => (k > 0.8 ? GR[4] : P[0]), 3);
    px.line(17, 7, 31, 7, 2, (x) => (x % 4 ? P[0] : GR[3]), 3);
    // arms and the staff: gnarled black wood topped by a caged green orb
    const sx = 36, top = cast ? 2 : 10, hand = cast ? 14 : 30;
    if (withStaff) px.line(sx, top + 6, sx + (cast ? -1 : 1), 63, 2.2, (x, y, k) => pick(RAMP.wood, 0, 3, 0.4 + 0.3 * Math.sin(y * 0.7), x, y), 2);
    px.line(31, 24, sx - 1, hand, 3.2, (x, y, k) => pick("purple", 2, 5, 0.6 - k * 0.3, x, y), 2.6);
    px.ellipse(sx, hand, 2, 2, "skin", 1, 4, 3);
    if (withStaff) px.ellipse(sx, top + 3, cast ? 4.4 : 3.4, cast ? 4.4 : 3.4, "green", cast ? 3 : 2, 7, 3.2);
    if (withStaff) for (const a of [0, 1, 2, 3]) { const an = a * Math.PI / 2 + 0.6; px.line(sx, top + 3, sx + Math.cos(an) * 4.6, top + 3 + Math.sin(an) * 4.6, 1, P[0], 3.4); }
    // the other hand, clawed and reaching (raised when he casts)
    px.line(17, 24, cast ? 10 : 13, cast ? 16 : 34, 3, (x, y, k) => pick("purple", 2, 5, 0.6 - k * 0.3, x, y), 2.6);
    for (const d of [-1, 0, 1]) px.line(cast ? 10 : 13, cast ? 16 : 34, (cast ? 8 : 12) + d, cast ? 12 : 37, 1, RAMP.skin[3], 2.8);
    px.outline(); px.creases(OUTLINE, 1.4);
    return px.canvas();
  });
}

// a softened half-size copy for the 160x144 top-down view
export function small(cv, size = 18) {
  return memo(cv, () => {
    const c = document.createElement("canvas"), k = size / Math.max(cv.width, cv.height);
    c.width = Math.round(cv.width * k); c.height = Math.round(cv.height * k);
    const g = c.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cv, 0, 0, c.width, c.height);
    // keep the pixel look: snap alpha to on/off
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0;
    g.putImageData(d, 0, 0);
    return c;
  });
}
