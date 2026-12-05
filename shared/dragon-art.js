// The Gloom Wyrm, drawn with the pixel painter. The body is one sprite; the neck is a chain of separate segments and
// the head its own sprite, so the neck can weave like a snake while the body plods.
import { Px, RAMP, OUTLINE, hash } from "./painter.js";

const P = RAMP.purple, G = RAMP.grey, GR = RAMP.green, B = RAMP.bone;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const pick = Px.pick;
const cache = new Map();
const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

// scaly hide: shaded purple with little dark scale arcs
const scales = (x, y, t, s = 0) => {
  const sx = (x + (Math.floor(y / 3) % 2) * 2) % 4, sy = y % 3;
  const edge = sy === 2 && sx !== 0;
  const tt = clamp01(t + (edge ? -0.22 : 0) + (hash(x, y, s) - 0.5) * 0.08);
  return pick("purple", 1, 6.5, tt, x, y);
};
const belly = (x, y, t) => (y % 3 === 0 ? B[1] : pick("bone", 1.5, 4.5, t, x, y));

// ---------- body, side view facing right (96x72, feet on row 70). Neck socket at (72, 27). ----------
export const BODY_W = 96, BODY_H = 72, NECK_SOCKET = [72, 27];
export function dragonBody(frame = 0, hurt = false) {
  return memo(`body:${frame}:${hurt}`, () => {
    const px = new Px(BODY_W, BODY_H);
    const step = [0, 1, 0, -1][frame % 4];
    // tail: sweeps low behind the body, then lifts into a spade
    const tail = [];
    for (let i = 0; i <= 30; i++) {
      const k = i / 30;
      tail.push([27 - k * 25, 47 + Math.sin(k * Math.PI) * 9 - k * k * 16 + Math.sin(frame * 1.5 + k * 5) * 1.3 * k, 8.5 * (1 - k) + 1.5]);
    }
    tail.forEach(([x, y, r], i) => px.ellipse(x, y, r, r * 0.85, "purple", 1, 6, 1 + i * 0.01, (xx, yy, t, nx, ny) => (ny > 0.45 ? belly(xx, yy, t) : scales(xx, yy, t, 1))));
    tail.forEach(([x, y, r], i) => { if (i % 4 === 2 && i < 27) px.poly([[x - 1.6, y - r * 0.7], [x + 0.5, y - r * 0.7 - 3.5], [x + 1.8, y - r * 0.7]], (xx, yy) => (yy < y - r * 0.7 - 2 ? GR[4] : G[5]), 2); });
    const [tx, ty] = tail[tail.length - 1];
    px.poly([[tx + 1, ty - 1], [tx - 5, ty - 7], [tx - 4, ty], [tx - 7, ty + 5], [tx + 1, ty + 2]], (x, y) => pick("grey", 2, 6, 0.65, x, y), 2.2);
    // a leg: haunch blended into the body, angled shin, splayed foot with bone claws
    const leg = (hx, hy, d, dark, z, rear) => {
      const lo = dark ? 0 : 1, hi = dark ? 3.2 : 6;
      px.ellipse(hx, hy, rear ? 9 : 7, rear ? 10 : 8, "purple", lo, hi, z, (x, y, t) => (dark ? null : scales(x, y, t, 4)));
      const kx = hx + (rear ? -2 : 2), ky = hy + 8, fx = hx + d + (rear ? 1 : 0), fy = 66;
      px.line(hx, hy + 2, kx, ky, rear ? 8 : 6, (x, y) => pick("purple", lo, hi, dark ? 0.4 : 0.62, x, y), z + 0.2);
      px.line(kx, ky, fx, fy, rear ? 5 : 4.5, (x, y) => pick("purple", lo, hi, dark ? 0.3 : clamp01(0.7 - (y - ky) * 0.03), x, y), z + 0.4);
      px.ellipse(fx + 1, 67.5, 5, 2.2, "purple", lo, hi - 1, z + 0.6);
      for (let c = 0; c < 3; c++) px.line(fx - 2 + c * 3, 68, fx - 1 + c * 3 + 1.5, 70.5, 1.5, (x, y) => pick("bone", dark ? 1 : 2, dark ? 3 : 5, 0.7, x, y), z + 0.8);
    };
    leg(40, 50, -step, true, -2, true); leg(70, 50, step, true, -2, false);
    // torso with belly plates
    px.ellipse(50, 42, 27, 16, "purple", 1, 6.5, 0, (x, y, t, nx, ny) => (ny > 0.42 ? belly(x, y, t) : scales(x, y, t, 2)));
    // shoulder hump rising into the neck socket
    px.ellipse(69, 32, 11, 11, "purple", 1.5, 6.5, 1.5, (x, y, t, nx, ny) => (ny > 0.5 && nx > -0.2 ? belly(x, y, t) : scales(x, y, t, 3)));
    leg(32, 46, step, false, 3, true); leg(64, 47, -step, false, 3, false);
    // folded wing over the back: bony arm, dark ribbed membrane with a scalloped trailing edge
    const wingArm = [[66, 27], [53, 8], [41, 5], [21, 13]];
    const scallop = (x) => 30 + Math.abs(Math.sin((x - 20) * 0.22)) * -4 + (x - 20) * 0.12;
    px.poly([[64, 28], [53, 9], [41, 6], [21, 14], [22, 30], [60, 34]], (x, y) => {
      if (y > scallop(x) + (x > 50 ? (x - 50) * 0.3 : 0)) return null;
      const vein = [[53, 9, 34, 33], [41, 6, 27, 31], [53, 9, 50, 34]].some(([ax, ay, bx, by]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = ((x - ax) * dx + (y - ay) * dy) / l; if (k < 0 || k > 1) return false; return Math.hypot(ax + dx * k - x, ay + dy * k - y) < 0.8; });
      if (vein) return P[4];
      return pick("purple", 0.5, 3.8, clamp01(0.8 - (y - 6) * 0.025 + (hash(x, y, 9) - 0.5) * 0.12), x, y);
    }, 5);
    for (let i = 0; i < wingArm.length - 1; i++) { const [ax, ay] = wingArm[i], [bx, by] = wingArm[i + 1]; px.line(ax, ay, bx, by, 3, (x, y) => pick("grey", 2, 6.5, 0.7, x, y), 6); }
    px.line(53, 8, 55, 1, 2, (x, y) => pick("bone", 2, 5, 0.85, x, y), 6.5); // wing claw
    // spikes along the shoulder hump, green tipped
    for (let i = 0; i < 4; i++) {
      const sx = 61 + i * 4, sy = 23 - Math.sin((i + 1) / 5 * Math.PI) * 2.5;
      px.poly([[sx - 2.2, sy + 3], [sx + 0.8, sy - 4], [sx + 2.2, sy + 3]], (x, y) => (y < sy - 1.5 ? GR[4] : pick("grey", 2, 6, 0.6, x, y)), 7);
    }
    px.creases(OUTLINE, 1.6);
    px.outline();
    const cv = px.canvas();
    if (hurt) tint(cv);
    return cv;
  });
}

// ---------- body from the front (facing the camera) or from behind (96x72). Neck socket at (48, 22). ----------
export const SOCKET_FRONT = [48, 22];
export function dragonBodyFacing(view, frame = 0, hurt = false) {
  return memo(`bodyf:${view}:${frame}:${hurt}`, () => {
    const px = new Px(BODY_W, BODY_H), front = view === "front";
    const step = [0, 1, 0, -1][frame % 4];
    // folded wings rise behind the shoulders on both sides
    for (const sd of [-1, 1]) {
      const sx = 48 + sd * 12, tipX = 48 + sd * 30, elbowX = 48 + sd * 26;
      px.poly([[sx, 30], [elbowX, 5], [tipX + sd * 4, 18], [48 + sd * 34, 40], [48 + sd * 20, 44]], (x, y) => {
        const vein = Math.abs((x - sx) * (40 - 5) - (y - 30) * (48 + sd * 30 - elbowX)) < 30 && false;
        const rib = Math.abs(((x - elbowX) * sd) - (y - 5) * 0.55) < 0.7 || Math.abs(((x - elbowX) * sd) - (y - 5) * 1.25) < 0.7;
        return rib ? P[4] : pick("purple", 0.5, front ? 3.5 : 3, clamp01(0.8 - (y - 5) * 0.02 + (hash(x, y, 21) - 0.5) * 0.12), x, y);
      }, front ? -3 : 4);
      px.line(sx, 30, elbowX, 5, 3, (x, y) => pick("grey", 2, 6.5, 0.7, x, y), front ? -2 : 5);
      px.line(elbowX, 5, tipX + sd * 4, 18, 2.5, (x, y) => pick("grey", 2, 6, 0.6, x, y), front ? -2 : 5);
      px.line(elbowX, 5, elbowX + sd * 1, -1, 2, (x, y) => pick("bone", 2, 5, 0.85, x, y), front ? -1.8 : 5.2);
    }
    // the tail: behind and off to one side when facing you; coming toward you when seen from behind
    const tail = [];
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      tail.push(front ? [58 + k * 30, 58 - Math.sin(k * Math.PI) * 4 - k * k * 14 + Math.sin(frame * 1.5 + k * 5) * k, 6 * (1 - k) + 1.5]
                      : [48 + Math.sin(k * 2.2 + frame * 0.4) * 10 * k, 54 + k * 12, 8 * (1 - k * 0.5)]);
    }
    tail.forEach(([x, y, r], i) => px.ellipse(x, y, r, r * 0.85, "purple", 1, 6, front ? -1.5 : 3 + i * 0.05, (xx, yy, t, nx, ny) => (ny > 0.45 ? belly(xx, yy, t) : scales(xx, yy, t, 22))));
    if (front) { const [tx, ty] = tail[tail.length - 1]; px.poly([[tx - 1, ty + 1], [tx + 5, ty - 6], [tx + 3, ty + 1], [tx + 7, ty + 5], [tx - 1, ty + 3]], (x, y) => pick("grey", 2, 6, 0.65, x, y), -1); }
    // back legs (peeking out lower and wider)
    for (const sd of [-1, 1]) {
      px.ellipse(48 + sd * 17, 56, 7, 8, "purple", 0.5, 3.5, -1);
      px.ellipse(48 + sd * 18, 67, 5, 2.2, "purple", 0.5, 3, -0.8);
    }
    // torso: broad chest with belly plates down the middle (only from the front)
    px.ellipse(48, 44, 20, 18, "purple", 1, 6.5, 0, (x, y, t, nx, ny) => {
      const band = 0.42 * Math.sqrt(Math.max(0, 1 - ny * ny * 0.85));
      if (!front || Math.abs(nx) > band) return scales(x, y, t, 23);
      const edge = Math.abs(nx) > band - 0.08; // a dark rim where the plates meet the scales
      return edge ? P[2] : (y % 3 === 0 ? B[1] : pick("bone", 1, 4.5, clamp01(t - Math.abs(nx) * 0.6), x, y));
    });
    // shoulders / neck base
    px.ellipse(48, 27, 12, 9, "purple", 1.5, 6.5, 1, (x, y, t, nx) => (front && Math.abs(nx) < 0.45 && y > 26 ? belly(x, y, t) : scales(x, y, t, 24)));
    if (!front) for (let i = 0; i < 6; i++) { const sy = 22 + i * 6; px.poly([[45.5, sy + 3], [48, sy - 4], [50.5, sy + 3]], (x, y) => (y < sy - 1.5 ? GR[4] : pick("grey", 2, 6, 0.6, x, y)), 6); }
    // front legs splayed, claws toward you
    for (const sd of [-1, 1]) {
      const d = sd * step;
      px.ellipse(48 + sd * 15, 47, 7.5, 9, "purple", 1, 6, 2, (x, y, t) => scales(x, y, t, 25));
      px.line(48 + sd * 16, 52, 48 + sd * 17 + d, 64, 6, (x, y) => pick("purple", 1, 5.5, clamp01(0.7 - (y - 52) * 0.02 - sd * 0.08), x, y), 2.5);
      px.ellipse(48 + sd * 17 + d, 66.5, 5.5, 3, "purple", 1, 4.5, 2.8);
      for (let c = -1; c <= 1; c++) px.line(48 + sd * 17 + d + c * 3, 67.5, 48 + sd * 17 + d + c * 3.6, 70.5, 1.6, (x, y) => pick("bone", 2, 5, 0.75, x, y), 3);
    }
    px.creases(OUTLINE, 1.6);
    px.outline();
    const cv = px.canvas();
    if (hurt) tint(cv);
    return cv;
  });
}

// ---------- neck segment: a scaly ring with a spine spike (20x20) ----------
export function neckSegment(i, hurt = false) {
  return memo(`neck:${i % 3}:${hurt}`, () => {
    const px = new Px(20, 20);
    px.ellipse(10, 11, 8, 7.5, "purple", 1, 6.5, 0, (x, y, t, nx, ny) => (ny > 0.45 ? belly(x, y, t) : scales(x, y, t, 5 + i)));
    px.poly([[7, 5], [10, -1 + (i % 2)], [13, 5]], (x, y) => (y < 2 ? GR[4] : pick("grey", 2, 6, 0.6, x, y)), 2);
    px.outline();
    const cv = px.canvas();
    if (hurt) tint(cv);
    return cv;
  });
}

// ---------- head (48x36). view: "side" (facing right), "front", "back". open: jaws apart with a green glow. ----------
export function dragonHead(view, open = 0, hurt = false) {
  return memo(`head:${view}:${open}:${hurt}`, () => {
    const px = new Px(48, 36);
    if (view === "side") {
      // horns sweep back
      for (const [hy, len, z] of [[9, 1, 0], [12, 0.8, -1]]) {
        const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([16 - k * 15 * len, hy - Math.sin(k * 1.8) * 7 * len]); }
        for (let i = 0; i < pts.length - 1; i++) px.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 3.5 - i * 0.28, (x, y) => pick("bone", 1.5, 5, 0.75 - i * 0.03, x, y), z);
      }
      // frill spikes at the back of the jaw
      for (let i = 0; i < 3; i++) px.poly([[12, 16 + i * 4], [3 - i, 15 + i * 5], [12, 19 + i * 4]], (x, y) => pick("grey", 1, 4, 0.5, x, y), -0.5);
      const drop = open ? 6 : 0;
      // lower jaw
      px.poly([[13, 20], [38, 22 + drop * 0.6], [36, 26 + drop], [16, 27]], (x, y) => (y > 25 + drop * 0.5 ? belly(x, y, 0.6) : scales(x, y, 0.45, 7)), 1);
      if (open) {
        px.poly([[18, 20], [40, 19], [37, 23 + drop * 0.6], [18, 24]], (x, y) => (Math.abs(x - 28) < 7 && y > 20 ? GR[Math.max(1, 5 - Math.floor(Math.abs(x - 26) / 3))] : P[1]), 1.5);
        for (let x = 20; x < 39; x += 3) { px.set(x, 20, B[5], 3); px.set(x + 1, 21, B[4], 3); px.set(x + 1, 23 + drop * 0.5, B[4], 3); }
      }
      // skull and snout
      px.ellipse(18, 15, 10, 8.5, "purple", 1.5, 6.5, 2, (x, y, t) => scales(x, y, t, 8));
      px.poly([[16, 9], [36, 12], [44, 16], [43, 20], [16, 21]], (x, y) => scales(x, y, clamp01(0.85 - (y - 9) * 0.05), 9), 2.5);
      if (!open) for (let x = 22; x < 42; x += 3) px.set(x, 21, B[4], 3); // teeth peeking
      // brow ridge, glowing eye, nostril with a wisp of smoke
      px.line(19, 10, 29, 11, 2, (x, y) => pick("purple", 0.5, 2.5, 0.4, x, y), 4);
      px.ellipse(25, 13.5, 2.6, 1.8, "green", 3, 7, 5);
      px.set(26, 13, GR[7], 6); px.set(24, 14, OUTLINE, 6);
      px.set(41, 15, OUTLINE, 4); px.set(42, 15, OUTLINE, 4); px.set(43, 13, GR[3], 4);
    } else if (view === "front") {
      for (const s of [-1, 1]) {
        const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([24 + s * (8 + k * 14), 9 - Math.sin(k * 1.6) * 9]); }
        for (let i = 0; i < pts.length - 1; i++) px.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 3.5 - i * 0.28, (x, y) => pick("bone", 1.5, 5, 0.75 - i * 0.03, x, y), -1);
        px.poly([[24 + s * 10, 16], [24 + s * 20, 18], [24 + s * 11, 22]], (x, y) => pick("grey", 1, 4, 0.5, x, y), -0.5); // frills
      }
      px.ellipse(24, 15, 11, 9.5, "purple", 1.5, 6.5, 1, (x, y, t) => scales(x, y, t, 10));
      const drop = open ? 5 : 0;
      px.ellipse(24, 25 + drop * 0.4, 8, 6 + drop * 0.4, "purple", 1.5, 6, 2, (x, y, t, nx, ny) => (ny > 0.5 ? belly(x, y, t) : scales(x, y, t, 11)));
      if (open) {
        px.ellipse(24, 27 + drop * 0.3, 5.5, 2.5 + drop * 0.3, "green", 1, 6, 3);
        for (let x = 19; x <= 29; x += 2) { px.set(x, 25, B[5], 4); px.set(x, 29 + drop * 0.6, B[4], 4); }
      } else for (let x = 19; x <= 29; x += 2) px.set(x, 29, B[4], 3);
      for (const s of [-1, 1]) {
        px.ellipse(24 + s * 6, 13, 2.4, 1.7, "green", 3, 7, 4); px.set(24 + s * 6, 12, GR[7], 5);
        px.line(24 + s * 3, 10, 24 + s * 9, 11, 2, (x, y) => pick("purple", 0.5, 2.5, 0.4, x, y), 4.5);
        px.set(24 + s * 2, 22, OUTLINE, 3);
      }
    } else {
      for (const s of [-1, 1]) {
        const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([24 + s * (7 + k * 12), 12 - Math.sin(k * 1.6) * 9]); }
        for (let i = 0; i < pts.length - 1; i++) px.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 3.5 - i * 0.28, (x, y) => pick("bone", 1.5, 5, 0.65 - i * 0.03, x, y), 2);
      }
      px.ellipse(24, 18, 11, 10, "purple", 1, 5.5, 1, (x, y, t) => scales(x, y, t, 12));
      for (let i = 0; i < 3; i++) px.poly([[21, 10 + i * 6], [24, 5 + i * 6], [27, 10 + i * 6]], (x, y) => (y < 7 + i * 6 ? GR[4] : pick("grey", 2, 5, 0.6, x, y)), 3);
    }
    px.creases(OUTLINE, 1.6);
    px.outline();
    const cv = px.canvas();
    if (hurt) tint(cv);
    return cv;
  });
}

// ---------- top-down pieces (for the handheld view) ----------
// body from above, facing right (40x40): torso, folded wings, legs, spine, tail behind
export function dragonBodyTop(frame = 0) {
  return memo(`btop:${frame}`, () => {
    const px = new Px(40, 40);
    const step = [0, 1, 0, -1][frame % 4];
    for (let i = 0; i <= 12; i++) { const k = i / 12; px.ellipse(12 - k * 11, 20 + Math.sin(k * 3 + frame) * 2.5, 4.5 * (1 - k) + 1, 4.5 * (1 - k) + 1, "purple", 1, 5, 0, (x, y, t) => scales(x, y, t, 13)); }
    for (const [lx, ly, d] of [[13, 10, step], [13, 30, -step], [27, 10, -step], [27, 30, step]]) px.ellipse(lx + d, ly, 3, 2.6, "purple", 0.5, 4, 0.5);
    px.ellipse(20, 20, 11, 8.5, "purple", 1, 6.5, 1, (x, y, t) => scales(x, y, t, 14));
    for (const s of [-1, 1]) px.poly([[26, 20 + s * 5], [16, 20 + s * 12], [10, 20 + s * 9], [12, 20 + s * 4]], (x, y) => pick("purple", 0.5, 3, 0.55 + (hash(x, y, 3) - 0.5) * 0.1, x, y), 2);
    for (let x = 12; x <= 28; x += 3) px.set(x, 20, GR[4], 3);
    px.outline();
    return px.canvas();
  });
}
// head from above, facing right (24x24)
export function dragonHeadTop(open = 0) {
  return memo(`htop:${open}`, () => {
    const px = new Px(24, 24);
    for (const s of [-1, 1]) px.line(8, 12 + s * 3, 1, 12 + s * 8, 2, (x, y) => pick("bone", 2, 5, 0.7, x, y), 0);
    px.ellipse(10, 12, 5.5, 5, "purple", 1.5, 6.5, 1, (x, y, t) => scales(x, y, t, 15));
    px.poly([[10, 9], [21, 10.5 - open], [21, 13.5 + open], [10, 15]], (x, y) => scales(x, y, 0.6, 16), 1.5);
    if (open) px.line(13, 12, 21, 12, 1.5, GR[5], 2);
    for (const s of [-1, 1]) { px.set(12, 12 + s * 2, GR[6], 3); px.set(20, 12 + s * 1, OUTLINE, 3); }
    px.outline();
    return px.canvas();
  });
}
export function neckTop() {
  return memo("ntop", () => { const px = new Px(10, 10); px.ellipse(5, 5, 4, 4, "purple", 1, 6, 0, (x, y, t) => scales(x, y, t, 17)); px.set(5, 5, GR[4], 2); px.outline(); return px.canvas(); });
}

// flash a sprite green-white when hit
function tint(cv) {
  const g = cv.getContext("2d");
  g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(150,255,180,.55)"; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = "source-over";
}
