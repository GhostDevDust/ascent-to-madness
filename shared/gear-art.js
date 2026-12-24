// Rings and amulets, drawn smooth in code (no pixels): a band of gold (or dark iron) with a cut gem in the ring's own
// colour, or a pendant on a fine chain. gearCanvas(id, size) is cached; it's the thing lying on the floor in the 3D
// views, and its icon in the HUD and the pause menu. (The old handheld views use the pixel ones in art.js.)
import { GEAR } from "./game.js";

const cache = new Map();
const METAL = { gold: ["#3a2408", "#8a6420", "#d4a63e", "#fff0b8"], iron: ["#16141c", "#3c3a48", "#7c7a8c", "#d8d8e8"] };
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

// a cut gem at (x, y), radius r: a crown of facets, dark on the far side, a white glint
function gem(g, x, y, r, col) {
  const glow = g.createRadialGradient(x, y, 0, x, y, r * 2.6);
  glow.addColorStop(0, shade(col, 1).replace("rgb", "rgba").replace(")", ",0.55)")); glow.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = glow; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  const pts = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86]; });
  g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath();
  g.fillStyle = shade(col, 0.55); g.fill();
  for (let i = 0; i < 8; i++) { // the facets: lighter toward the top left, where the light comes from
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 8], k = 0.6 + 0.6 * Math.max(0, Math.cos((i / 8) * Math.PI * 2 + 2.4));
    g.beginPath(); g.moveTo(x, y - r * 0.08); g.lineTo(ax, ay); g.lineTo(bx, by); g.closePath(); g.fillStyle = shade(col, k); g.fill();
  }
  g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, px = x + Math.cos(a) * r * 0.5, py = y + Math.sin(a) * r * 0.43; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath();
  g.fillStyle = shade(col, 1.25); g.fill(); // the table
  g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = 0.8; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.stroke();
  g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.32, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2); g.fill();
}
// an arc of band from angle a0 to a1 (an ellipse seen from a little above), shaded round its tube
function band(g, cx, cy, rx, ry, w, a0, a1, M, dim = 1) {
  for (const [lw, col] of [[w + 2, M[0]], [w, M[1]], [w * 0.62, M[2]], [w * 0.22, M[3]]]) {
    g.beginPath(); g.ellipse(cx, cy - (lw === w * 0.22 ? w * 0.18 : 0), rx, ry, 0, a0, a1); g.lineWidth = lw; g.strokeStyle = dim < 1 ? shade(col, dim) : col; g.stroke();
  }
}

export function gearCanvas(id, S = 64) {
  const key = id + "@" + S; if (cache.has(key)) return cache.get(key);
  const G = GEAR[id] || { kind: "ring", gem: "#39ff6a" }, M = METAL[G.band || "gold"];
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"); g.scale(S / 64, S / 64); g.lineCap = "round";
  if (G.kind === "ring") {
    band(g, 32, 40, 19, 10.5, 6, Math.PI, Math.PI * 2, M, 0.6); // the back of the band, in shadow
    // the setting: a little crown of claws holding the stone up
    g.fillStyle = M[1]; g.beginPath(); g.moveTo(24, 31); g.lineTo(40, 31); g.lineTo(37, 23); g.lineTo(27, 23); g.closePath(); g.fill();
    g.fillStyle = M[2]; g.fillRect(27, 28, 10, 2);
    gem(g, 32, 22, 8.5, G.gem);
    band(g, 32, 40, 19, 10.5, 6, 0, Math.PI, M); // the front of the band
  } else {
    // a fine chain, then the pendant: an oval of metal round a big stone, a little loop at the top
    g.strokeStyle = M[2]; g.lineWidth = 1.4; g.setLineDash([2.2, 1.6]);
    g.beginPath(); g.moveTo(10, 6); g.quadraticCurveTo(16, 30, 32, 26); g.quadraticCurveTo(48, 30, 54, 6); g.stroke(); g.setLineDash([]);
    band(g, 32, 28, 2.6, 2.6, 2, 0, Math.PI * 2, M);
    g.beginPath(); g.ellipse(32, 44, 12, 15, 0, 0, Math.PI * 2); g.fillStyle = M[0]; g.fill();
    g.beginPath(); g.ellipse(32, 44, 10.5, 13.5, 0, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = M[2]; g.stroke();
    g.beginPath(); g.ellipse(31.2, 43, 10.5, 13.5, 0, Math.PI * 1.1, Math.PI * 1.6); g.lineWidth = 1.2; g.strokeStyle = M[3]; g.stroke();
    gem(g, 32, 44, 8.5, G.gem);
  }
  cache.set(key, c);
  return c;
}
