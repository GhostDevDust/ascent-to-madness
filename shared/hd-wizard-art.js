// The painted wizard for the explore view (tools/sd_wizard.py -> art/hero-sd/wizard.png + .json): Stable Diffusion's
// repaint of every pose of the pixel wizard (idle, a 4-step walk, the swing wound back and swung through, a cast), facing
// down, up and right (left is right, mirrored). Painted in the default purple robe and green glow; recoloured here to
// the player's colour (robe hues to theme.robe, green hues to theme.spell), once per colour.
//
//   loadWizardArt(); drawWizardArt(g, p, size) -> true if it drew (false until the art has loaded: draw the pixel one)
import { theme, onTheme } from "./theme.js";

let A = null, loading = null;
const sheets = new Map(); // theme id -> recoloured sheet canvas
export function loadWizardArt(base = "art/hero-sd/") {
  if (!loading) loading = (async () => {
    try {
      const r = await fetch(base + "wizard.json"); if (!r.ok) return;
      const data = await r.json(), img = new Image(); img.src = base + data.file; await img.decode();
      A = { data, img };
    } catch {}
  })();
  return loading;
}
onTheme(() => {}); // (sheets are keyed by theme id, so nothing to clear)

function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function rgb(h, s, l) { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0) * 255, f(8) * 255, f(4) * 255]; }
const hexHsl = (hex) => hsl(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));

// the painted purple robe and green glow, moved to the player's colour (lightness kept, so the shading survives)
function sheetFor() {
  if (sheets.has(theme.id)) return sheets.get(theme.id);
  const c = document.createElement("canvas"); c.width = A.img.width; c.height = A.img.height;
  const g = c.getContext("2d"); g.drawImage(A.img, 0, 0);
  if (theme.id !== "verdant") {
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    const [rh, rs] = hexHsl(theme.robe[4]), [sh, ss] = hexHsl(theme.spell[5]);
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue;
      const [h, s, l] = hsl(a[i], a[i + 1], a[i + 2]);
      let out = null;
      if (s > 0.12 && h > 230 && h < 310) out = rgb(rh, Math.min(1, s * (rs / 0.35)), l);      // robe purple
      else if (s > 0.25 && h > 85 && h < 175) out = rgb(sh, Math.min(1, s * Math.max(0.6, ss)), l); // the green glow and band
      if (out) { a[i] = out[0]; a[i + 1] = out[1]; a[i + 2] = out[2]; }
    }
    g.putImageData(d, 0, 0);
  }
  sheets.set(theme.id, c);
  return c;
}

// p: { dir: down|up|left|right, moving, walk, melee, cast }; draws the pose into g's (size x size) frame
export function drawWizardArt(g, p, size, MELEE = 0.3) {
  if (!A) return false;
  const D = A.data, cell = D.cell, flip = p.dir === "left";
  const dir = p.dir === "left" || p.dir === "right" ? "right" : p.dir;
  const pose = p.melee > 0 ? (p.melee > MELEE * 0.5 ? "swing0" : "swing1") : p.cast > 0 ? "cast" : p.moving ? "walk" + (Math.floor(p.walk * 0.9) % 4) : "idle";
  const col = D.poses.indexOf(pose), row = D.dirs.indexOf(dir);
  if (col < 0 || row < 0) return false;
  g.save(); g.clearRect(0, 0, size, size);
  if (flip) { g.translate(size, 0); g.scale(-1, 1); }
  g.imageSmoothingEnabled = true; g.drawImage(sheetFor(), col * cell, row * cell, cell, cell, 0, 0, size, size);
  g.restore();
  return true;
}
