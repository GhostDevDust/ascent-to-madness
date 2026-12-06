// The staff held in first person: a long crooked branch with bark, knots and a gnarled root ball on top,
// gripped by your hand. Runed (level 2) adds green carvings and a stone glowing inside the roots.
import { Px, RAMP, OUTLINE, hash } from "./painter.js";

export const FP_W = 60, FP_H = 160;
const cache = new Map();
export function fpStaff(lv = 1, glow = 0) {
  const key = `${lv}:${glow > 0.6 ? 1 : 0}:${RAMP.robe[4]}${RAMP.spell[5]}`;
  if (cache.has(key)) return cache.get(key);
  const px = new Px(FP_W, FP_H), W = RAMP.wood;
  // the shaft: a gentle S-bend, thicker at the bottom
  const xAt = (y) => 30 + Math.sin(y * 0.035) * 2.5 + (y - 80) * -0.02;
  for (let y = 30; y < FP_H; y++) {
    const c = xAt(y), hw = 3.2 + (y / FP_H) * 1.6;
    for (let x = Math.floor(c - hw); x <= Math.ceil(c + hw); x++) {
      const nx = (x + 0.5 - c) / hw; if (Math.abs(nx) > 1) continue;
      let t = Px.light(nx, 0, Math.sqrt(1 - nx * nx));
      const grain = Math.sin(x * 1.7 + Math.sin(y * 0.11) * 3) > 0.6 ? -0.18 : 0; // bark grain
      const knot = Math.hypot(x - xAt(62), y - 62) < 2.2 || Math.hypot(x - xAt(118) - 1, y - 118) < 1.8;
      let col = knot ? W[1] : Px.pick("wood", 1.5, 6, Math.max(0, Math.min(1, t + grain + (hash(x, y, 5) - 0.5) * 0.12)), x, y);
      if (lv > 1 && (y % 14 === 0 || y % 14 === 1) && Math.abs(nx) < 0.5 && y > 40 && y < 100) col = RAMP.spell[5];
      px.set(x, y, col, 1 + Math.sqrt(1 - nx * nx));
    }
  }
  // twig stubs
  px.line(xAt(78) + 3, 78, xAt(78) + 8, 72, 2, (x, y) => W[3], 2.5); px.set(xAt(78) + 9, 71, W[4], 2.6);
  px.line(xAt(48) - 3, 48, xAt(48) - 7, 44, 1.5, (x, y) => W[2], 2.5);
  // the root ball: twisting roots climb out of the shaft, bow outward and knot together at the top, leaving dark gaps
  const roots = [[-1, 21, 0.0], [1, 20, 0.4], [-1, 12, 1.1], [1, 13, 1.6], [0, 2, 3.5]];
  roots.forEach(([side, out, ph], i) => {
    const x0 = xAt(36) + side * 2, y0 = 36, x2 = 30 + Math.sin(ph * 3) * 3, y2 = 4 + (i % 3);
    const cx = 30 + side * out + (side === 0 ? 6 : 0), cy = 16 + (i % 2) * 4;
    let lx = x0, ly = y0;
    for (let k = 1; k <= 20; k++) {
      const t = k / 20, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x2, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y2;
      const wob = Math.sin(t * 9 + ph) * 0.8;
      px.line(lx, ly, x + wob, y, 2.8 - t * 1.6, (xx, yy) => Px.pick("wood", 1.5, 5.5, Math.max(0, Math.min(1, 0.7 - side * 0.15 - t * 0.2 + (hash(Math.round(xx), Math.round(yy), i) - 0.5) * 0.2)), Math.round(xx), Math.round(yy)), 3 + (side < 0 ? 0 : 0.3) + i * 0.01);
      lx = x + wob; ly = y;
    }
  });
  for (const [x, y, r] of [[30, 5, 2.6], [30, 33, 2.6], [19, 20, 1.6], [41, 18, 1.6]]) px.ellipse(x, y, r, r * 0.85, "wood", 1, 5, 3.5); // knots where roots meet
  if (lv > 1 || glow > 0.6) { px.ellipse(30, 20, 4.2, 4.2, "spell", glow > 0.6 ? 4 : 3, 7, 2.9); px.set(29, 18, RAMP.spell[7], 3); }
  // the hand: four fingers curled around the staff, thumb over them
  for (let f = 0; f < 4; f++) {
    const fy = 106 + f * 5.2, c = xAt(fy);
    px.ellipse(c - 2.5, fy, 7.2, 2.9, "skin", 0.8, 3.6, 4.5 + f * 0.05, (x, y, t, nx) => (nx < -0.75 ? RAMP.skin[1] : null));
    px.set(c - 9, fy, RAMP.skin[1], 4.6);
  }
  px.ellipse(xAt(104) + 4, 103, 3.4, 5.5, "skin", 1, 4, 4.9); // thumb
  px.set(xAt(104) + 5, 99, RAMP.skin[4], 5);
  px.poly([[12, 126], [48, 124], [56, 160], [6, 160]], (x, y) => Px.pick("robe", 1, 6, Math.max(0, Math.min(1, 0.75 - (x - 12) * 0.012 + Math.sin(x * 0.6) * 0.08)), x, y), 5);
  px.line(12, 126, 48, 124, 3, (x, y) => RAMP.robe[7], 5.2); // sleeve trim
  px.creases(OUTLINE, 1.4);
  px.outline();
  const cv = px.canvas();
  cache.set(key, cv);
  return cv;
}
