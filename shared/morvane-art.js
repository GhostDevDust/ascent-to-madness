// Morvane, painted (tools/sd_morvane.py: Stable Diffusion, cut out with rembg). The cutscenes and the boss fight draw
// these instead of the little pixel sprite when they've loaded. Poses: cast (staff and orb raised overhead), idle
// (floating, staff at his side), swing (sweeping the staff round), kneel (at the willow), face (a close-up, not cut out).
// For each cut-out pose the loader finds the glowing orb (the brightest violet), so lightning has somewhere to land.
export const PAINTED = {};
export const ORB = {};
let loading = null;
export function loadMorvaneArt(base = "") {
  return (loading ||= Promise.all(["cast", "idle", "swing", "kneel", "face"].map((n) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { PAINTED[n] = im; if (n !== "face") ORB[n] = findOrb(im); res(); };
    im.onerror = () => res();
    im.src = `${base}art/morvane/${n}.png`;
  }))).then(() => PAINTED));
}
// where the orb is, as fractions of the picture
function findOrb(im) {
  const w = 64, h = Math.round(64 * im.height / im.width), c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.drawImage(im, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  let best = -1, bx = 0.5, by = 0.15;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (d[i + 3] < 128) continue;
    const v = d[i] * 0.6 + d[i + 2] - d[i + 1] * 1.2 + (d[i] + d[i + 1] + d[i + 2]) * 0.15; // bright and violet
    if (v > best) { best = v; bx = (x + 0.5) / w; by = (y + 0.5) / h; }
  }
  return [bx, by];
}
// a square, bottom-centred copy at a given size (for billboards and the top-down map), smoothed down from the painting
const squares = new Map();
export function paintedSquare(pose, size = 128) {
  const im = PAINTED[pose]; if (!im) return null;
  const key = pose + size;
  if (!squares.has(key)) {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"), k = Math.min(size / im.width, size / im.height);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(im, (size - im.width * k) / 2, size - im.height * k, im.width * k, im.height * k);
    squares.set(key, c);
  }
  return squares.get(key);
}
