// Dust, digitized: the real-video body sprite from Kritikal Hit (art/dust/body.png + body.json, cut out and
// pixelized there by tools/body.py). The painted floor draws him in place of the wizard. Frames face right; each is
// [x, y, w, h, ax, ay] with (ax, ay) the point between the feet. Clips: idle, walkF, walkB, crouch, jump, block,
// sLP sHP sLK sHK, cLP.., jP jK, fb (the fireball push), dp, sp, throw, hitHi, hitLo, fall, down, getup, win, win2.
// The wizard version (tools/dust_wizard.py: robe, hat, staff over every frame) is used when it's there; its robe and
// hat are marker colours, painted here in the player's colour (theme.js) and repainted when the colour changes.
import { theme, onTheme } from "./theme.js";
let sheet = null, loading = null, raw = null;
function paint() { // markers -> your colour: grey k*28 is robe shade k, (255, 0, k*28) is spell glow k
  if (!raw) return;
  const c = document.createElement("canvas"); c.width = raw.width; c.height = raw.height;
  const g = c.getContext("2d"); g.drawImage(raw, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const R = theme.robe.map(hex), S = theme.spell.map(hex);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    let col = null;
    if (r === gg && gg === b && r % 28 === 0 && r > 0) col = R[Math.min(8, r / 28)];
    else if (r === 255 && gg === 0 && b % 28 === 0 && b > 0) col = S[Math.min(7, b / 28 - 1)];
    if (col) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; }
  }
  g.putImageData(im, 0, 0);
  sheet.img = c;
}
onTheme(() => paint());
export function loadDust(base = "art/dust/") {
  if (!loading) loading = (async () => {
    let r = await fetch(base + "wizard.json"); if (!r.ok) r = await fetch(base + "body.json");
    const data = await r.json();
    const img = new Image(); img.src = base + data.file; await img.decode();
    sheet = { data, img };
    if (data.markers) { raw = img; paint(); }
    return sheet;
  })().catch((e) => { console.warn("Dust sprite didn't load", e); loading = null; return null; });
  return loading;
}
export const dustReady = () => !!sheet;

const VFPS = 15;
export const DUST_H = 74; // how tall he stands on the painted floor, in stage pixels (the video is ~116 px)

// which clip and frame for the platformer's state: P = { onGround, vx, vy, crouch, swing, cast, stun, dead }
export function dustFrame(P, t) {
  const C = sheet.data.clips, n = (c) => C[c].frames.length, key = (c) => C[c].key ?? Math.floor(n(c) / 2);
  const at = (c, i) => ({ clip: c, i: Math.max(0, Math.min(n(c) - 1, Math.round(i))) });
  const loop = (c, speed = 1) => at(c, Math.floor(t * VFPS * speed) % n(c));
  // a strike: wind up to the key frame, hold it while it's live, play out the rest
  const strike = (c, k01, live0, live1) => { const k = key(c), N = n(c); return k01 < live0 ? at(c, (k01 / live0) * k) : k01 < live1 ? at(c, k) : at(c, k + ((k01 - live1) / (1 - live1)) * (N - 1 - k)); };
  if (P.dead) return at("fall", n("fall") - 1);
  if (P.stun > 0) return at("hitHi", (1 - P.stun / 0.3) * (n("hitHi") - 1));
  if (P.swing > 0) return P.onGround ? strike("sHP", 1 - P.swing / 0.3, 0.2, 0.73) : at("jK", key("jK"));
  if (P.cast > 0) return strike("fb", 1 - P.cast / 0.25, 0.15, 0.5);
  if (!P.onGround) { const k = key("jump"), N = n("jump"); return P.vy < 0 ? at("jump", 1 + (1 - Math.min(1, -P.vy / 655)) * (k - 1)) : at("jump", k + Math.min(1, P.vy / 700) * (N - 2 - k)); }
  if (P.crouch) return at("crouch", n("crouch") - 1);
  if (Math.abs(P.vx) > 20) return loop("walkF", 1.5 * Math.min(1.4, Math.abs(P.vx) / 205));
  return loop("idle");
}

// draw him with his feet at (x, y), facing `face` (1 right, -1 left), with an ink outline so he sits in the print
export function drawDust(g, P, t, ink = "#1b0609") {
  const { clip, i } = dustFrame(P, t), F = sheet.data.frames[sheet.data.clips[clip].frames[i]];
  const [fx, fy, w, h, ax, ay] = F, k = DUST_H / sheet.data.height;
  g.save(); g.translate(P.x, P.y + 1); g.scale(P.face * k, k); g.imageSmoothingEnabled = false;
  const blit = () => g.drawImage(sheet.img, fx, fy, w, h, -ax, -ay, w, h);
  g.save(); g.filter = "brightness(0)"; g.globalAlpha = 0.9;
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { g.save(); g.translate(dx, dy); blit(); g.restore(); }
  g.restore();
  // keep his colours, but warm them into the red light of the floor
  g.filter = "sepia(.1) saturate(1.1) contrast(1.06)"; blit();
  g.restore();
}

// ---------- afterimages: when you jump (or dash, or float), coloured copies of your outline trail behind you ----------
// Like the old castle games: a ghost every few hundredths of a second, each a solid silhouette in a colour that
// cycles round the wheel (starting from your own spell colour), fading out over a third of a second.
const tmp = document.createElement("canvas"), tg = tmp.getContext("2d");
const ring = document.createElement("canvas"), rg = ring.getContext("2d");
export function createTrail({ every = 0.04, life = 0.42, max = 12 } = {}) {
  const list = []; let since = 0, age = 0;
  return {
    // active: should it leave ghosts now? x, y: where the hero's feet are (in whatever space the caller draws in)
    update(dt, active, P, t, x, y, k = 1) {
      age += dt; since += dt;
      for (const gh of list) gh.age += dt;
      while (list.length && list[0].age > life) list.shift();
      if (active && dustReady() && since >= every) {
        since = 0;
        const f = dustFrame(P, t); list.push({ ...f, face: P.face, x, y, k, age: 0, hue: (age * 900) % 360 });
        if (list.length > max) list.shift();
      }
    },
    draw(g, map = (gh) => [gh.x, gh.y]) {
      if (!sheet) return;
      const base = hueOf(theme.css), O = 2; // outline thickness, in sheet pixels
      for (const gh of list) {
        const [fx, fy, w, h, ax, ay] = sheet.data.frames[sheet.data.clips[gh.clip].frames[gh.i]];
        const W = w + O * 2, H = h + O * 2;
        if (tmp.width < W || tmp.height < H) { tmp.width = ring.width = Math.max(tmp.width, W); tmp.height = ring.height = Math.max(tmp.height, H); }
        const col = `hsl(${(base + gh.hue) % 360}, 100%, 60%)`;
        // the silhouette in this ghost's colour
        tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, tmp.width, tmp.height);
        tg.drawImage(sheet.img, fx, fy, w, h, O, O, w, h);
        tg.globalCompositeOperation = "source-in"; tg.fillStyle = col; tg.fillRect(0, 0, W, H);
        // its outline: the silhouette grown a little, minus the silhouette, plus a faint fill
        rg.globalCompositeOperation = "source-over"; rg.clearRect(0, 0, ring.width, ring.height);
        for (const [dx, dy] of [[-O, 0], [O, 0], [0, -O], [0, O], [-O, -O], [O, O], [-O, O], [O, -O]]) rg.drawImage(tmp, dx, dy);
        rg.globalCompositeOperation = "destination-out"; rg.drawImage(tmp, 0, 0);
        rg.globalCompositeOperation = "source-over"; rg.globalAlpha = 0.28; rg.drawImage(tmp, 0, 0); rg.globalAlpha = 1;
        const [x, y] = map(gh), sc = gh.k * DUST_H / sheet.data.height, fade = 1 - gh.age / life;
        g.save(); g.globalAlpha = 0.85 * fade; g.imageSmoothingEnabled = false;
        g.translate(x, y + 1); g.scale(gh.face * sc, sc); g.drawImage(ring, 0, 0, W, H, -ax - O, -ay - O, W, H);
        g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.35 * fade; g.drawImage(ring, 0, 0, W, H, -ax - O, -ay - O, W, H); // a little glow
        g.restore();
      }
    },
    clear() { list.length = 0; },
  };
}
function hueOf(hex) { // the hue of a #rrggbb colour, in degrees
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
