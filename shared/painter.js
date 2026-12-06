// A tiny pixel painter for the detailed (HD-2D) sprites: shaded shapes on a pixel grid, then an outline pass.
// Colours come from ramps (dark -> light) in the game's purple / grey / green families.

export const RAMP = {
  purple: ["#0e0a16", "#1d1430", "#2a1f3d", "#3a2b55", "#4b3a6b", "#614c8a", "#7a64a3", "#9a86c4", "#beb0e0"],
  grey: ["#121218", "#22222a", "#33333e", "#45454f", "#5e5e6e", "#7c7c8c", "#9a9aa8", "#bcbcc8", "#e4e4ec"],
  green: ["#04200f", "#0d5e2a", "#168a3a", "#1fae45", "#2ed65a", "#39ff6a", "#8dffaa", "#d8ffe2"],
  skin: ["#2a2133", "#4f4260", "#7a6b88", "#a597b0", "#c9bdd0", "#e6dcea"],
  wood: ["#1e130b", "#2f1e11", "#45301b", "#5e4226", "#7a5832", "#9a7244", "#bb915e"],
  robe: [], spell: [], // your colour: filled in by theme.js
  hair: ["#060509", "#100e17", "#1a1724", "#252134", "#332e46", "#443e5c", "#5a5478", "#787096"], // black, with a cold violet sheen
  bone: ["#2b2a26", "#4e4c45", "#7b786c", "#a8a495", "#cfcbbb", "#ecead9"],
};
export const OUTLINE = "#0e0a16";

// Light comes from the top left (and a little toward the viewer).
const LX = -0.55, LY = -0.75, LZ = 0.4;

export class Px {
  constructor(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(null); this.z = new Float32Array(w * h).fill(-1e9); }
  set(x, y, col, z = 0) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !col) return;
    const i = y * this.w + x;
    if (z < this.z[i]) return;
    this.z[i] = z; this.c[i] = col;
  }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.c[y * this.w + x]; }

  // shade index from a surface normal: 0..1
  static light(nx, ny, nz) { const l = nx * LX + ny * LY + nz * LZ; return Math.max(0, Math.min(1, 0.5 + l * 0.65)); }
  // pick a colour from a ramp: base index +- shading, with ordered dithering between steps
  static pick(ramp, lo, hi, t, x, y) {
    const r = RAMP[ramp] || ramp, f = lo + (hi - lo) * t;
    const bayer = [[0, 0.5], [0.75, 0.25]][y & 1][x & 1];
    return r[Math.max(0, Math.min(r.length - 1, Math.floor(f + bayer * 0.6 - 0.1)))];
  }

  // filled ellipse, shaded like a lit blob; fn(x, y, t, nx, ny) may return a colour to override
  ellipse(cx, cy, rx, ry, ramp, lo, hi, z = 0, fn) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d), t = Px.light(nx, ny, nz);
      this.set(x, y, (fn && fn(x, y, t, nx, ny)) || Px.pick(ramp, lo, hi, t, x, y), z + nz);
    }
  }
  // filled polygon; shading by an explicit function fn(x, y) -> colour, or flat ramp step
  poly(pts, fn, z = 0) {
    const ys = pts.map((p) => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + (y + 0.5 - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, typeof fn === "string" ? fn : fn(x, y), z);
    }
  }
  // thick line
  line(x0, y0, x1, y1, w, fn, z = 0) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
      for (let dy = -w / 2; dy < w / 2; dy++) for (let dx = -w / 2; dx < w / 2; dx++) this.set(x + dx, y + dy, typeof fn === "string" ? fn : fn(x + dx, y + dy, k), z);
    }
  }
  // dark outline around everything drawn (Octopath-style chunky silhouette)
  outline(col = OUTLINE) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
    }
    for (const [x, y] of add) { this.c[y * this.w + x] = col; this.z[y * this.w + x] = -1e8; }
  }
  // inner lines where depth jumps a lot (separates arm from body, beard from robe)
  creases(col = OUTLINE, jump = 0.9) {
    const add = [];
    for (let y = 1; y < this.h; y++) for (let x = 1; x < this.w; x++) {
      const i = y * this.w + x;
      if (!this.c[i]) continue;
      for (const j of [i - 1, i - this.w]) if (this.c[j] && this.z[j] - this.z[i] > jump) add.push(i);
    }
    for (const i of add) this.c[i] = col;
  }
  canvas(flip = false) {
    const cv = document.createElement("canvas"); cv.width = this.w; cv.height = this.h;
    const g = cv.getContext("2d");
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const col = this.c[y * this.w + x];
      if (!col) continue;
      g.fillStyle = col; g.fillRect(flip ? this.w - 1 - x : x, y, 1, 1);
    }
    return cv;
  }
}

// little deterministic noise for scales and texture
export function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
