// Shared by all three demos: palette, the castle map, pixel-art sprites and tiles (drawn in code), and sound.

// ---------- palette: purples, greys, bright greens ----------
export const PAL = {
  "1": "#0e0a16", // near-black violet
  "2": "#2a1f3d", // deep purple
  "3": "#4b3a6b", // purple
  "4": "#7a64a3", // lilac
  "5": "#3a3a46", // dark stone
  "6": "#5e5e6e", // stone
  "7": "#9a9aa8", // light stone
  "8": "#d8d8e0", // steel
  "9": "#39ff6a", // bright green
  "a": "#1fae45", // green
  "b": "#0d5e2a", // dark green
};

// ---------- the level ----------
// # wall  T wall with a torch  | pillar  ~ green slime pit  D locked door  X stairs out
// S cracked wall (a rune shows on it in first person; break it with the sword)  H hidden alcove with a heart
// P start  E hollow (enemy)  K key  . floor
export const MAP = [
  "#########################",
  "#T...T###T.....T###T...T#",
  "#.....SH#...E...###..X..#",
  "#.|.|.###.~~~~~.###.....#",
  "#.........~~~~~...D.....#",
  "#.|.|.###.~~~~~.###.....#",
  "#..P..###.......###T...T#",
  "###.########.############",
  "#...#T.........T#T.....T#",
  "#...#...|...|...#...E...#",
  "#.......E...........K...#",
  "#...#...|...|...#.......#",
  "#########################",
];

export function parseMap() {
  const h = MAP.length, w = MAP[0].length;
  const out = { w, h, cells: [], player: null, enemies: [], key: null, door: null, exit: null, secret: null, heart: null };
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      let c = MAP[y][x];
      if (c === "P") { out.player = { x, y }; c = "."; }
      else if (c === "E") { out.enemies.push({ x, y }); c = "."; }
      else if (c === "K") { out.key = { x, y }; c = "."; }
      else if (c === "D") out.door = { x, y };
      else if (c === "X") out.exit = { x, y };
      else if (c === "S") out.secret = { x, y };
      else if (c === "H") out.heart = { x, y };
      row.push(c);
    }
    out.cells.push(row);
  }
  return out;
}

// What blocks walking (the door only while locked)
export function blocks(c, doorOpen, secretOpen) {
  return c === "#" || c === "T" || c === "|" || c === "~" || (c === "D" && !doorOpen) || (c === "S" && !secretOpen) || c === undefined;
}

// ---------- sprites ----------
// Rows of 16 chars from PAL ('.' = clear). Symmetric sprites are written as 8-char left halves and mirrored.
const mirror = (rows) => rows.map((r) => r + [...r].reverse().join(""));

const KNIGHT_DOWN = mirror([
  "........",
  ".......9",
  "......79",
  ".....777",
  "....7788",
  "....7666",
  "....7119",
  "....5666",
  "...35766",
  "..335777",
  "..345644",
  "..345644",
  "..3.5b99",
  "....566.",
  "....566.",
  "....111.",
]);
const KNIGHT_UP = mirror([
  "........",
  ".......9",
  "......79",
  ".....777",
  "....7777",
  "....7666",
  "....7666",
  "....5666",
  "...35233",
  "..332333",
  "..322333",
  "..323333",
  "..322333",
  "....566.",
  "....566.",
  "....111.",
]);
const KNIGHT_SIDE = [
  "................",
  ".....99.........",
  "....9977........",
  "....777777......",
  "...7778887......",
  "...76666666.....",
  "...76661199.....",
  "...56666666.....",
  "..33576666......",
  ".333577775......",
  ".333456447......",
  ".33345644.......",
  "..33b9995.......",
  "....5665........",
  "....56.56.......",
  "....11.11.......",
];
// walk frame: one leg lifted
function step(rows, side) {
  const r = rows.map((x) => x.split(""));
  if (side) { r[14] = "....5665........".split(""); r[15] = "....1111........".split(""); }
  else { for (let x = 0; x < 8; x++) { r[15][x] = "."; r[14][x] = r[14][x] === "." ? "." : "1"; } }
  return r.map((x) => x.join(""));
}

const HOLLOW_HALF = [
  "........",
  "........",
  ".....222",
  "....2333",
  "...23322",
  "...23111",
  "...23191",
  "...23111",
  "..233211",
  "..233321",
  "..233332",
  ".2333332",
  ".2323232",
  ".2.2.2.2",
  "........",
  "........",
];
const HOLLOW = mirror(HOLLOW_HALF);
const HOLLOW_B = mirror(HOLLOW_HALF.map((r, i) => (i === 12 ? ".3232323" : i === 13 ? "..2.2.2." : r)));

const KEY = [
  "................",
  "................",
  "................",
  "......999.......",
  ".....9aaa9......",
  ".....9a.a9......",
  ".....9aaa9......",
  "......999.......",
  ".......9........",
  ".......9........",
  ".......99.......",
  ".......9........",
  ".......999......",
  "................",
  "................",
  "................",
];
const HEART = [
  "........",
  ".99.99..",
  "9999a99.",
  "999aaa9.",
  ".9aaa9..",
  "..9a9...",
  "...9....",
  "........",
];
const HEART_EMPTY = HEART.map((r) => r.replace(/[9a]/g, (c) => (c === "9" ? "5" : "1")));
// the sword, pointing up, 7 wide x 16 tall
const SWORD = [
  "...8...",
  "..878..",
  "..878..",
  "..878..",
  "..878..",
  "..878..",
  "..878..",
  "..878..",
  "..878..",
  "..878..",
  ".66966.",
  "6669666",
  "...3...",
  "...4...",
  "...3...",
  "..393..",
];

export const SPRITES = {
  knight_down: [KNIGHT_DOWN, step(KNIGHT_DOWN)],
  knight_up: [KNIGHT_UP, step(KNIGHT_UP)],
  knight_side: [KNIGHT_SIDE, step(KNIGHT_SIDE, true)],
  hollow: [HOLLOW, HOLLOW_B],
  key: [KEY],
  heart: [HEART],
  heart_empty: [HEART_EMPTY],
  sword: [SWORD],
};

const cache = new Map();
export function sprite(name, frame = 0, flip = false) {
  const set = SPRITES[name];
  const rows = set[frame % set.length];
  const id = `${name}:${frame % set.length}:${flip}`;
  if (cache.has(id)) return cache.get(id);
  const c = document.createElement("canvas");
  c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext("2d");
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === "." || ch === " ") return;
    g.fillStyle = PAL[ch];
    g.fillRect(flip ? c.width - 1 - x : x, y, 1, 1);
  }));
  cache.set(id, c);
  return c;
}

// The knight with their sword, composed into one 32x32 canvas (knight centred, feet at row 25).
// p is the game's player: dir, moving, walk, swing (seconds left of a 0.28 s swing), aim.
let kc = null;
export function knightFrame(p) {
  if (!kc) { kc = document.createElement("canvas"); kc.width = kc.height = 32; }
  const g = kc.getContext("2d");
  g.clearRect(0, 0, 32, 32);
  const P = (ch, x, y) => { g.fillStyle = PAL[ch]; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const sword = () => {
    const k = 1 - p.swing / 0.28;
    const a0 = Math.atan2(p.aim.y, p.aim.x) - Math.PI / 2 + k * Math.PI;
    const a = Math.round(a0 / (Math.PI / 4)) * (Math.PI / 4);
    const dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a)), cx = 16, cy = 14;
    for (let i = 3; i < 15; i++) {
      const x = cx + dx * i, y = cy + dy * i;
      if (i < 5) P("9", x, y);
      else if (i === 5) { P("6", x - dy, y + dx); P("6", x + dy, y - dx); P("6", x, y); }
      else { P("8", x, y); if (i < 14) P("7", x + (dy ? 1 : 0), y + (dx ? 1 : 0)); }
    }
  };
  const name = p.dir === "up" ? "knight_up" : p.dir === "down" ? "knight_down" : "knight_side";
  if (p.swing > 0 && p.dir === "up") sword();
  g.drawImage(sprite(name, p.moving ? Math.floor(p.walk) % 2 : 0, p.dir === "left"), 8, 10);
  if (p.swing > 0 && p.dir !== "up") sword();
  return kc;
}

// ---------- tiles (16x16, drawn with a seeded random so every tile is a little different) ----------
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296);
}
function canvas16() { const c = document.createElement("canvas"); c.width = c.height = 16; return [c, c.getContext("2d")]; }
const px = (g, x, y, ch, w = 1, h = 1) => { g.fillStyle = PAL[ch]; g.fillRect(x, y, w, h); };

export function floorTile(seed) {
  const [c, g] = canvas16(); const r = rng(seed + 11);
  px(g, 0, 0, "2", 16, 16);
  // four flagstones, each its own shade
  for (const [ox, oy] of [[0, 0], [8, 0], [0, 8], [8, 8]]) {
    const base = r() < 0.35 ? "6" : "5";
    px(g, ox, oy, base, 7, 7);
    px(g, ox, oy, base === "6" ? "7" : "6", 7, 1); // lit top edge
    for (let i = 0; i < 4; i++) px(g, ox + 1 + Math.floor(r() * 5), oy + 1 + Math.floor(r() * 5), r() < 0.5 ? "2" : base === "6" ? "5" : "6");
  }
  if (r() < 0.25) { const mx = r() < 0.5 ? 7 : 15, my = Math.floor(r() * 14); px(g, mx, my, "b"); px(g, mx, my + 1, "a"); } // moss in the cracks
  return c;
}

export function wallFace(seed) {
  const [c, g] = canvas16(); const r = rng(seed + 3);
  px(g, 0, 0, "2", 16, 16);
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 4 : 0;
    for (let bx = -off; bx < 16; bx += 8) {
      const shade = r() < 0.3 ? "5" : "6";
      const x0 = Math.max(0, bx), x1 = Math.min(16, bx + 7);
      px(g, x0, row * 4, shade, x1 - x0, 3);
      px(g, x0, row * 4, shade === "6" ? "7" : "6", x1 - x0, 1);
      if (r() < 0.3) px(g, x0 + Math.floor(r() * (x1 - x0)), row * 4 + 1 + Math.floor(r() * 2), "3");
    }
  }
  px(g, 0, 15, "1", 16, 1);
  return c;
}

export function wallTop(seed) {
  const [c, g] = canvas16(); const r = rng(seed + 7);
  px(g, 0, 0, "2", 16, 16);
  px(g, 0, 0, "3", 16, 1); px(g, 0, 0, "3", 1, 16);
  px(g, 15, 0, "1", 1, 16); px(g, 0, 15, "1", 16, 1);
  for (let i = 0; i < 6; i++) px(g, 1 + Math.floor(r() * 14), 1 + Math.floor(r() * 14), r() < 0.5 ? "1" : "3");
  return c;
}

export function doorTile(open) {
  const [c, g] = canvas16();
  px(g, 0, 0, "1", 16, 16);
  if (open) { px(g, 0, 0, "5", 2, 16); px(g, 14, 0, "5", 2, 16); return c; }
  px(g, 0, 0, "6", 16, 16);
  px(g, 2, 2, "3", 12, 14);
  for (const x of [2, 6, 10]) px(g, x, 2, "2", 1, 14);
  px(g, 2, 5, "5", 12, 1); px(g, 2, 12, "5", 12, 1);
  for (const x of [3, 12]) for (const y of [5, 12]) px(g, x, y, "8");
  px(g, 7, 8, "9", 2, 2); px(g, 7, 10, "a", 2, 1); // green lock
  return c;
}

export function slimeTile(t, seed) {
  const [c, g] = canvas16(); const r = rng(seed + 5);
  px(g, 0, 0, "b", 16, 16);
  for (let i = 0; i < 7; i++) {
    const x = Math.floor(r() * 16), y = Math.floor(r() * 16), ph = r() * 6.28;
    const s = Math.sin(t * 2 + ph);
    px(g, x, y, s > 0.3 ? "9" : "a", s > 0.7 ? 2 : 1, 1);
  }
  return c;
}

export function exitTile(t) {
  const [c, g] = canvas16();
  px(g, 0, 0, "1", 16, 16);
  ["5", "2", "2", "1"].forEach((ch, i) => px(g, 1 + i, 2 + i * 3, ch, 14 - i * 2, 3));
  const glow = Math.sin(t * 3) > 0 ? "9" : "a";
  px(g, 0, 0, glow, 16, 1); px(g, 0, 0, glow, 1, 16); px(g, 15, 0, glow, 1, 16);
  return c;
}

export function pillarTile(seed) {
  const c = floorTile(seed); const g = c.getContext("2d");
  px(g, 3, 1, "1", 10, 14);
  ["5", "6", "7", "8", "7", "6", "6", "5"].forEach((ch, i) => px(g, 4 + i, 2, ch, 1, 12));
  px(g, 3, 1, "7", 10, 2); px(g, 3, 13, "3", 10, 2);
  return c;
}

// ---------- sound: tiny synth blips ----------
let ac = null;
export function sfx(kind) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime, o = ac.createOscillator(), v = ac.createGain();
    o.connect(v); v.connect(ac.destination);
    const set = {
      swing: ["sawtooth", 520, 140, 0.12, 0.08],
      hit: ["square", 220, 60, 0.15, 0.12],
      kill: ["triangle", 660, 90, 0.4, 0.15],
      hurt: ["square", 140, 50, 0.3, 0.15],
      key: ["triangle", 880, 1760, 0.35, 0.12],
      door: ["sawtooth", 90, 40, 0.5, 0.15],
      win: ["triangle", 440, 1320, 0.9, 0.15],
    }[kind];
    if (!set) return;
    const [type, f0, f1, dur, vol] = set;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    v.gain.setValueAtTime(vol, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur);
  } catch {}
}
