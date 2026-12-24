// Stone for the 3D walls: irregular hand-laid blocks with deep mortar gaps, bevelled edges, cracks, chips and moss.
// Returns a colour canvas and a matching height canvas (stone faces high, mortar low) used as a bump map,
// so torchlight rakes across the stones and the gaps sit in shadow. 64 px to a wall unit; the tile is w x h px (64x64 by
// default) and wraps seamlessly both ways: each row of stones wraps around the tile's width, and the rows add up to its height.
import { RAMP, hash } from "./painter.js";

const GAP = 2;

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296);
}
const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const cache = new Map();
export function stoneWall(seed = 1, { mossy = 0.12, w = 64, h = 64, rowMin = 10, rowVar = 7, wMin = 13, wVar = 14, base = 3.2, spread = 2.2, purple: pk = 0.35, gap = GAP, bevel = 3 } = {}) {
  const W = w, H = h, N = W * H;
  const key = `${seed}:${mossy}:${W}x${H}:${rowMin},${rowVar},${wMin},${wVar},${base},${spread},${pk},${gap},${bevel}`;
  if (cache.has(key)) return cache.get(key);
  const r = rng(seed * 7 + 3);
  const col = new Float32Array(N * 3), hgt = new Float32Array(N);
  const stoneId = new Int32Array(N).fill(-1);
  // rows of stones that add up to the tile height; each row is cut into stones of varied width with a random offset
  const rows = [];
  let y = 0;
  while (y < H) { let hRow = rowMin + Math.floor(r() * rowVar); if (H - y - hRow < rowMin - 1) hRow = H - y; rows.push([y, hRow]); y += hRow; }
  let id = 0;
  const stones = [];
  for (const [ry, rh] of rows) {
    const off = Math.floor(r() * W);
    let x = 0;
    while (x < W) {
      let sw = wMin + Math.floor(r() * wVar); if (W - x - sw < wMin - 3) sw = W - x;
      stones.push({ id, x0: x + off, y0: ry, w: sw, h: rh, shade: r(), tint: r(), dome: 0.5 + r() * 0.5, crack: r() < 0.22, chip: r() < 0.35, moss: r() < mossy && (H > 64 || ry + rh > H * 0.55) });
      x += sw; id++;
    }
  }
  const grey = RAMP.grey.map(hexToRgb), purple = RAMP.purple.map(hexToRgb), green = RAMP.green.map(hexToRgb);
  for (const st of stones) {
    for (let yy = 0; yy < st.h; yy++) for (let xx = 0; xx < st.w; xx++) {
      const px = (st.x0 + xx) % W, py = st.y0 + yy;
      // mortar: a gap along the right and bottom of each stone (so every stone is ringed by gaps across tiles)
      if (xx >= st.w - gap || yy >= st.h - gap) continue;
      // rounded corners
      const cw = st.w - gap, ch = st.h - gap;
      const corner = (xx < 1 || xx >= cw - 1) && (yy < 1 || yy >= ch - 1);
      if (corner) continue;
      const i = py * W + px;
      stoneId[i] = st.id;
      // height: domed face, falling off toward the edges, with grit
      const ex = Math.min(xx, cw - 1 - xx) / bevel, ey = Math.min(yy, ch - 1 - yy) / bevel;
      const edge = Math.min(1, Math.min(ex, ey));
      let h = 0.55 + 0.45 * Math.sqrt(edge) * st.dome + (hash(px, py, seed) - 0.5) * 0.12;
      // a chipped corner
      if (st.chip && xx + yy < 5) h -= 0.35;
      // a crack running across the stone
      if (st.crack) { const cx = cw * 0.3 + (yy * 0.6) + Math.sin(yy * 0.9 + st.id) * 1.5; if (Math.abs(xx - cx) < 0.7 && yy > 1 && yy < ch - 2) h = 0.15; }
      hgt[i] = Math.max(0, h);
      // colour: each stone its own grey, some leaning purple; bevel light on top/left, shadow on bottom/right
      const b0 = base + st.shade * spread;
      let shadeT = b0 + (yy < 2 || xx < 2 ? 0.9 : 0) - (yy >= ch - 2 || xx >= cw - 2 ? 1.1 : 0) + (hash(px, py, seed + 1) - 0.5) * 0.8;
      if (hgt[i] < 0.3) shadeT -= 1.5;
      const ramp = st.tint < pk ? purple : grey;
      const k = Math.max(0, Math.min(ramp.length - 1.001, shadeT * (ramp === purple ? 0.95 : 1)));
      const a = ramp[Math.floor(k)], b = ramp[Math.ceil(k)], f = k - Math.floor(k);
      let c = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      // moss creeping along the lower edge of a few stones
      if (st.moss && yy > ch - 5 && hash(px, py, seed + 2) < 0.55) c = green[1 + Math.floor(hash(px, 0, seed) * 2.5)];
      col.set(c, i * 3);
    }
  }
  // mortar: very dark, a touch of purple, with a little grit
  for (let i = 0; i < N; i++) if (stoneId[i] < 0) {
    const g = hash(i % W, Math.floor(i / W), seed + 3) * 8;
    col.set([14 + g, 10 + g, 22 + g], i * 3);
    hgt[i] = 0.02;
  }
  const mk = (fill) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); const img = g.createImageData(W, H); fill(img.data); g.putImageData(img, 0, 0); return c; };
  const color = mk((d) => { for (let i = 0; i < N; i++) { d[i * 4] = col[i * 3]; d[i * 4 + 1] = col[i * 3 + 1]; d[i * 4 + 2] = col[i * 3 + 2]; d[i * 4 + 3] = 255; } });
  const height = mk((d) => { for (let i = 0; i < N; i++) { const v = Math.round(hgt[i] * 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } });
  const out = { color, height, stones, gap }; // (stones: each block's place in the tile, for things built to match it)
  cache.set(key, out);
  return out;
}

// a soft vertical shadow gradient for where walls meet the floor (or ceiling)
export function contactShadow() {
  if (cache.has("contact")) return cache.get("contact");
  const c = document.createElement("canvas"); c.width = 4; c.height = 64;
  const g = c.getContext("2d"), gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, "rgba(6,4,10,.78)"); gr.addColorStop(0.35, "rgba(6,4,10,.35)"); gr.addColorStop(1, "rgba(6,4,10,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  cache.set("contact", c);
  return c;
}
