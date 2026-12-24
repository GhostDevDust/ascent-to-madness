// Shared by every view: palette, pixel-art sprites and tiles (all drawn in code), sound effects and music.

// ---------- palette: purples, greys, bright greens ----------
export const PAL = {
  "1": "#0e0a16", // near-black violet
  "2": "#2a1f3d", // deep purple
  "3": "#4b3a6b", // purple
  "4": "#7a64a3", // lilac
  "5": "#3a3a46", // dark stone
  "6": "#5e5e6e", // stone
  "7": "#9a9aa8", // light stone / bone
  "8": "#d8d8e0", // steel / highlight
  "9": "#39ff6a", // bright green
  "a": "#1fae45", // green
  "b": "#0d5e2a", // dark green
  "c": "#2f1e11", // dark wood
  "d": "#5e4226", // wood
  "e": "#9a7244", // light wood
  "f": "#e8c860", // gold
  "g": "#cfeeff", // pale lightning
  "h": "#ff7a3a", // ember orange
};

// ---------- sprite helpers ----------
// Rows of chars from PAL ('.' = clear). Symmetric sprites are written as 8-char left halves and mirrored.
const mirror = (rows) => rows.map((r) => r + [...r].reverse().join(""));
// move part of a sprite sideways (for walk frames)
const shift = (rows, from, to, dx) => rows.map((r, i) => (i < from || i > to ? r : dx > 0 ? ".".repeat(dx) + r.slice(0, r.length - dx) : r.slice(-dx) + ".".repeat(-dx)));
const swap = (rows, at) => rows.map((r, i) => (at[i] !== undefined ? at[i] : r));

// ---------- the wizard ----------
const WIZ_DOWN = mirror([
  ".......4",
  "......34",
  "......33",
  ".....334",
  ".....333",
  "....9999",
  "..333333",
  "...11888",
  "...11818",
  "...11888",
  "...31333",
  "..333433",
  "..32b999",
  "..333343",
  "..222233",
  "...4444.",
]);
const WIZ_UP = mirror([
  ".......4",
  "......34",
  "......33",
  ".....334",
  ".....333",
  "....9999",
  "..333333",
  "....1111",
  "....1111",
  "....3111",
  "...33333",
  "..333333",
  "..32b999",
  "..333333",
  "..222233",
  "...4444.",
]);
const WIZ_SIDE = [
  "...44...........",
  "....344.........",
  ".....333........",
  ".....3334.......",
  "....33333.......",
  "....99999.......",
  "..333333333.....",
  "....118888......",
  "....118818......",
  "....11888.......",
  "....31333.......",
  "...333433.......",
  "...3b99993......",
  "...3333343......",
  "...2222333......",
  "....4444........",
];
const walk = (rows) => shift(rows, 13, 15, 1);

// ---------- enemies ----------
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
const SKEL_HALF = [
  "........",
  "......88",
  ".....878",
  ".....898",
  ".....787",
  ".......7",
  "...77777",
  "..7.7.67",
  "..7.7.67",
  "..7..767",
  "..8.7777",
  ".....7..",
  ".....7..",
  ".....6..",
  ".....7..",
  "....88..",
];
const SKEL = mirror(SKEL_HALF);
const SKEL_B = swap(SKEL, { 11: "....7......7....", 12: "....7......7....", 13: "....6.......6...", 14: "...88.......7...", 15: "............88.." });
const SKEL_ATK = mirror(swap(SKEL_HALF, { 1: "..8...88", 2: "..7..878", 3: "..7..898", 4: "..7..787", 5: "..7....7", 6: "...77777", 7: "....7.67", 8: "....7.67", 9: ".....767", 10: "....7777" }));
// gargoyle: a crouched stone figure with folded purple wings and green eyes
const GARG_HALF = [
  "..3.....",
  "..33....",
  "..343...",
  "..343.66",
  "..34.666",
  ".334.696",
  ".334.666",
  ".33.6566",
  ".33.6666",
  "..3.6766",
  "...66766",
  "...67776",
  "...6.676",
  "..66.66.",
  "..77.77.",
  "........",
];
const GARG = mirror(GARG_HALF);
const GARG_ATK = mirror(swap(GARG_HALF, { 7: ".33.6596", 8: ".33.6696" }));
const BONES = [
  "................", "................", "................", "................", "................",
  "................", "................", "................", "................", "................",
  "......888.......",
  ".....89898......",
  "..7777.888..77..",
  ".7..7777..7777.7",
  "..77...7777..77.",
  "................",
];
const WARDEN_HALF = [
  "...4....",
  "...44.66",
  "....4666",
  "....6898",
  ".....787",
  "..333377",
  ".3367878",
  ".3367.67",
  ".3337.67",
  ".333.767",
  ".3337777",
  ".33..7..",
  ".32..7..",
  ".22..6..",
  ".2...7..",
  "....88..",
];
const WARDEN = mirror(WARDEN_HALF);
const WARDEN_ATK = mirror(swap(WARDEN_HALF, { 5: "8.333377", 6: "7367878.", 7: "7367.67.", 8: "7337.67." }));

// ---------- items ----------
const KEY = [
  "................", "................", "................",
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
  "................", "................", "................",
];
const HEART = ["........", ".99.99..", "9999a99.", "999aaa9.", ".9aaa9..", "..9a9...", "...9....", "........"];
const HEART_EMPTY = HEART.map((r) => r.replace(/[9a]/g, (c) => (c === "9" ? "5" : "1")));
const POTION = mirror([
  "........", "........",
  ".......4",
  ".......7",
  ".......7",
  "......78",
  ".....789",
  "....7a99",
  "....7a99",
  "....7aa9",
  "....7aaa",
  ".....7aa",
  "......77",
  "........", "........", "........",
]);
const TOME = [
  "................", "................", "................",
  "...2333333333...",
  "..23444444443...",
  "..23449994443...",
  "..23494449443...",
  "..23449994443...",
  "..23444944443...",
  "..23449994443...",
  "..23444444443...",
  "..28888888883...",
  "...2222222222...",
  "................", "................", "................",
];
const CHEST = [
  "................", "................", "................", "................",
  "...5666666665...",
  "..566333333665..",
  "..563444444365..",
  "..566666666665..",
  "..533339933335..",
  "..533339933335..",
  "..532222222235..",
  "..532222222235..",
  "..555555555555..",
  "................", "................", "................",
];
const CHEST_OPEN = [
  "................",
  "..566666666665..",
  "..563333333365..",
  "..566666666665..",
  "..511111111115..",
  "..51a9a9a9a915..",
  "..566666666665..",
  "..566666666665..",
  "..533333333335..",
  "..533333333335..",
  "..532222222235..",
  "..532222222235..",
  "..555555555555..",
  "................", "................", "................",
];
const URN = mirror([
  "........", "........", "........", "........",
  ".....666",
  "......76",
  ".....677",
  "....6777",
  "....3444",
  "....6777",
  "....6677",
  ".....666",
  ".....555",
  "........", "........", "........",
]);
const URN_BROKEN = [
  "................", "................", "................", "................", "................",
  "................", "................", "................", "................", "................",
  "................",
  "......6.........",
  "...67....76.....",
  "....5.3446...7..",
  "..6...5555..66..",
  "................",
];
const FIRE = [
  ["........", "...a....", "..a9a...", ".a989a..", ".a9889a.", "..a99a..", "...aa...", "........"],
  ["........", "....a...", "...a9a..", "..a989a.", ".a9889a.", ".a999a..", "..aaa...", "........"],
];
const BONE = [
  ["8.......", ".87.....", "..77....", "...77...", "....77..", ".....78.", "......8.", "........"],
  ["........", "........", "8......8", "87777778", "8......8", "........", "........", "........"],
];
const SCROLL = [
  "................", "................", "................",
  "....66666666....",
  "...6788888876...",
  "...6877777786...",
  "....78888887....",
  "....78999987....",
  "....78888887....",
  "....78999887....",
  "....78888887....",
  "...6877777786...",
  "...6788888876...",
  "....66666666....",
  "................", "................",
];
// spell icons for the spell bar (8x8)
const ICON = {
  fire: FIRE[0],
  lightning: ["...99...", "..99....", ".999999.", "....99..", "...99...", "..99....", ".9......", "........"],
  heal: ["..999...", "..989...", "9998999.", "9888889.", "9998999.", "..989...", "..999...", "........"],
  levitate: ["...9....", "..989...", ".98889..", "...8....", "...9....", "..989...", ".9...9..", "........"],
  disenchant: ["..444...", ".4...48.", "4...48.4", "4..48..4", "4.48...4", ".48...4.", "8.444...", "........"],
  enchant: ["...9....", ".66666..", ".67776.9", ".66666..", ".67776..", "966666..", "...9....", "........"],
  ice: ["...8....", ".4.8.4..", "..484...", "8884888.", "..484...", ".4.8.4..", "...8....", "........"],
};
// a frost shard and the lilac orb of Lift, in flight
const ICE_SHOT = [
  ["...8....", "..878...", ".87478..", "8744478.", ".87478..", "..878...", "...8....", "........"],
  ["........", "...8....", "..848...", ".84448..", "..848...", "...8....", "........", "........"],
];
const LIFT_ORB = [
  ["..4444..", ".488884.", "48899884", "48988884", "48888884", "48888884", ".488884.", "..4444.."],
  ["..3443..", ".488844.", "48888994", "48888984", "48888884", "44888884", ".448844.", "..3443.."],
];
const MANA = ["..44..", ".4884.", "448444", "444444", ".4334.", "..33.."];
const MANA_EMPTY = MANA.map((r) => r.replace(/[348]/g, (c) => ({ "4": "2", "8": "3", "3": "1" }[c])));
const DIGITS = {
  "0": ["888", "8.8", "8.8", "8.8", "888"], "1": [".8.", "88.", ".8.", ".8.", "888"], "2": ["888", "..8", "888", "8..", "888"],
  "3": ["888", "..8", ".88", "..8", "888"], "4": ["8.8", "8.8", "888", "..8", "..8"], "5": ["888", "8..", "888", "..8", "888"],
  "6": ["888", "8..", "888", "8.8", "888"], "7": ["888", "..8", ".8.", ".8.", ".8."], "8": ["888", "8.8", "888", "8.8", "888"],
  "9": ["888", "8.8", "888", "..8", "888"], "x": ["...", "8.8", ".8.", "8.8", "..."],
};

// ---------- satchel items (16x16) and the familiar ----------
const ETHER = mirror([
  "........", "........", "........",
  "......d7", "......c6", ".......7", "......76",
  ".....7s4", "....7s4s", "...7s44s", "...7s4s4", "...7ss44", "....7ss4", ".....777",
  "........", "........",
].map((r) => r.replace(/s/g, "3")));
const ELIXIR = mirror([
  "........", "........",
  "......ff", ".......8", ".......7", "......78",
  ".....7f9", "....7ff9", "...79f99", "...7f999", "...7ff9f", "....7ff9", ".....777",
  "........", "........", "........",
]);
const FLASK = mirror([
  "........", "........", "........",
  "......dd", ".......7", ".......7", "......76",
  ".....76g", "....76gg", "....7g8g", "....7gg8", ".....7gg", "......77",
  "........", "........", "........",
]);
const WAYSTONE = [
  "................", "................", "................",
  "......5666......", ".....566666.....", ".....56a6a6.....", "....5669996.....",
  "....566a6a66....", "....56669666....", "....56a9a966....", "....56666666....",
  "....55666666....", "...555555666....", "...1111111111...",
  "................", "................",
];
const EYE = mirror([
  "........", "........", "........", "........",
  ".....111", "...11777", "..1778ab", ".17788a9", ".1778ab9", "..1778ab", "...11777", ".....111",
  "........", "........", "........", "........",
]);
const FEATHER = [
  "................", "................",
  "...........hf...", "..........hhf...", ".........hhff...", "........hhff....",
  ".......hhff.....", "......hhff......", ".....hhff.......", "....hhff........",
  "....hff.........", "...ef...........", "..e.............", ".e..............",
  "................", "................",
];
const EGG = mirror([
  "........", "........", "........",
  "......77", ".....778", "....7788", "....7a88", "...77888", "...7888a", "...78888", "...7a888", "....7788", ".....777",
  "........", "........", "........",
]);
// a ring (gold band, a gem) and an amulet on its chain: the pixel ones, for the old handheld views (the 3D views draw
// them smooth, gear-art.js)
const GEAR_RING = mirror([
  "........", "........", "........", "........",
  ".......8", "......9a", "......ff", ".....f..", "....f...", "....f...", "....f...", ".....f..", "......ff",
  "........", "........", "........",
]);
const GEAR_AMULET = mirror([
  "........", "..7.....", "...7....", "....7...", ".....7..", "......7.", ".......f",
  "......ff", ".....f9a", ".....f9a", ".....fab", "......ff", ".......f",
  "........", "........", "........",
]);
// the familiar: a little winged imp in your colours (robe 2-4, magic 9-b)
const FAM_A = mirror([
  "........", "........", "........",
  "......4.", "......43", ".4...333", "434..399", "4334.333", ".433.233", "..433322", "...4.222",
  "......22", ".......2", "........", "........", "........",
]);
const FAM_B = mirror([
  "........", "........", "........",
  "......4.", "......43", ".....333", "4....399", "43...333", "433..233", ".43333222", "..4..222",
  "......22", "......2.", "........", "........", "........",
].map((r) => r.slice(0, 8)));

export const SPRITES = {
  ether: [ETHER], elixir: [ELIXIR], flask: [FLASK], waystone: [WAYSTONE], eye: [EYE], feather: [FEATHER], egg: [EGG],
  fam: [FAM_A, FAM_B],
  wizard_down: [WIZ_DOWN, walk(WIZ_DOWN)],
  wizard_up: [WIZ_UP, walk(WIZ_UP)],
  wizard_side: [WIZ_SIDE, walk(WIZ_SIDE)],
  hollow: [mirror(HOLLOW_HALF), mirror(HOLLOW_HALF.map((r, i) => (i === 12 ? ".3232323" : i === 13 ? "..2.2.2." : r)))],
  skeleton: [SKEL, SKEL_B], skeleton_atk: [SKEL_ATK], bones: [BONES],
  gargoyle: [GARG], gargoyle_atk: [GARG_ATK],
  warden: [WARDEN, shift(WARDEN, 11, 15, 1)], warden_atk: [WARDEN_ATK],
  key: [KEY], heart: [HEART], heart_empty: [HEART_EMPTY], potion: [POTION], tome: [TOME], gear: [GEAR_RING], amulet: [GEAR_AMULET],
  chest: [CHEST], chest_open: [CHEST_OPEN], urn: [URN], urn_broken: [URN_BROKEN],
  fire: FIRE, pfire: FIRE, bone: BONE, mana: [MANA], mana_empty: [MANA_EMPTY], scroll: [SCROLL],
  icon_fire: [ICON.fire], icon_lightning: [ICON.lightning], icon_heal: [ICON.heal], icon_levitate: [ICON.levitate], icon_disenchant: [ICON.disenchant], icon_enchant: [ICON.enchant],
  icon_ice: [ICON.ice], ice: ICE_SHOT, liftorb: LIFT_ORB,
};
for (const [d, rows] of Object.entries(DIGITS)) SPRITES["d" + d] = [rows];

const cache = new Map();
// sprites drawn in your colour: the wizard's robe (2 3 4) and magic (9 a b), your fireballs, and the spell icons
const ROBE_MAP = { "2": "J", "3": "K", "4": "N", "9": "S", a: "U", b: "V" }, SPELL_MAP = { "9": "S", a: "U", b: "V" };
const themeMap = (name) => (name.startsWith("wizard") || name === "fam" ? ROBE_MAP : name === "pfire" || name.startsWith("icon_") ? SPELL_MAP : null);
export function sprite(name, frame = 0, flip = false) {
  const set = SPRITES[name];
  const rows = set[frame % set.length];
  const tm = themeMap(name);
  const id = `${name}:${frame % set.length}:${flip}${tm ? ":" + PAL.S + PAL.K : ""}`;
  if (cache.has(id)) return cache.get(id);
  const c = document.createElement("canvas");
  c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext("2d");
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === "." || ch === " ") return;
    g.fillStyle = PAL[(tm && tm[ch]) || ch];
    g.fillRect(flip ? c.width - 1 - x : x, y, 1, 1);
  }));
  cache.set(id, c);
  return c;
}

// The staff as an item to pick up: a diagonal rod with a big gem
export function staffItem() {
  if (cache.has("staffitem")) return cache.get("staffitem");
  const c = document.createElement("canvas"); c.width = c.height = 16;
  const g = c.getContext("2d");
  const P = (ch, x, y) => { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); };
  for (let i = 0; i < 10; i++) { P(i % 4 === 1 ? "c" : "d", 3 + i, 14 - i); P("e", 4 + i, 14 - i); }
  P("9", 6, 11); P("9", 8, 9); P("9", 10, 7); // carved runes
  for (const [x, y, ch] of [[12, 2, "d"], [13, 2, "c"], [11, 3, "c"], [14, 3, "d"], [12, 4, "e"], [13, 4, "d"], [12, 1, "c"], [14, 1, "d"], [11, 1, "d"]]) P(ch, x, y);
  P("9", 12, 3); P("8", 13, 3); // the stone in the roots
  cache.set("staffitem", c);
  return c;
}

// ---------- the wizard with their staff, composed into one 32x32 canvas (wizard at 8,10; feet at row 25) ----------
// p: dir, moving, walk, melee (seconds left of a MELEE swing), cast (seconds left of the cast pose), aim, staffLv
export const MELEE = 0.3, CAST = 0.22;
let wc = null;
export function wizardFrame(p) {
  if (!wc) { wc = document.createElement("canvas"); wc.width = wc.height = 32; }
  const g = wc.getContext("2d");
  g.clearRect(0, 0, 32, 32);
  const P = (ch, x, y) => { g.fillStyle = PAL[ch]; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const lv = p.staffLv || 1;
  // the knot of roots at the top; the runed staff (and a cast) shows a green stone inside it
  const gem = (x, y, bright) => {
    for (const [dx, dy, c] of [[0, 0, "d"], [1, 0, "e"], [0, 1, "c"], [1, 1, "d"], [-1, 0, "c"], [2, 1, "c"], [0, -1, "d"], [1, 2, "c"], [-1, 1, "d"], [2, -1, "c"]]) P(c, x + dx, y + dy);
    if (lv > 1 || bright) { P(bright ? "8" : "S", x, y); P("S", x + 1, y + 1); }
  };
  // a staff drawn along an angle from a pivot, gem at the far end
  const rod = (cx, cy, ang, len, bright) => {
    const a = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
    const dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a));
    for (let i = -3; i < len; i++) { P(i % 5 === 2 ? "c" : "d", cx + dx * i, cy + dy * i); if (i % 4 === 0 && lv > 1) P("S", cx + dx * i, cy + dy * i); }
    gem(cx + dx * len - (dx < 0 ? 1 : 0), cy + dy * len - (dy < 0 ? 1 : 0), bright);
  };
  const aimA = Math.atan2(p.aim.y, p.aim.x);
  let staff;
  if (p.melee > 0) {
    const k = 1 - p.melee / MELEE;
    staff = () => rod(16, 19, aimA - Math.PI * 0.6 + k * Math.PI * 1.2, 12, false);
  } else if (p.cast > 0) {
    staff = () => rod(16, 19, aimA, 11, true);
  } else {
    const x = p.dir === "up" ? 9 : p.dir === "left" ? 10 : p.dir === "right" ? 21 : 22;
    staff = () => { for (let y = 13; y < 28; y++) P(y % 5 === 2 ? "c" : "d", x, y); if (lv > 1) { P("S", x, 18); P("S", x, 23); } gem(x - 0, 11, false); };
  }
  const name = p.dir === "up" ? "wizard_up" : p.dir === "down" ? "wizard_down" : "wizard_side";
  const behind = p.dir === "up" && !(p.melee > 0 || p.cast > 0);
  if (behind) staff();
  g.drawImage(sprite(name, p.moving ? Math.floor(p.walk) % 2 : 0, p.dir === "left"), 8, 10);
  if (!behind) staff();
  return wc;
}

// ---------- tiles (16x16, seeded so every tile is a little different) ----------
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296);
}
function canvas16() { const c = document.createElement("canvas"); c.width = c.height = 16; return [c, c.getContext("2d")]; }
const px = (g, x, y, ch, w = 1, h = 1) => { g.fillStyle = PAL[ch]; g.fillRect(x, y, w, h); };

export function floorTile(seed) {
  const [c, g] = canvas16(); const r = rng(seed + 11);
  px(g, 0, 0, "2", 16, 16);
  for (const [ox, oy] of [[0, 0], [8, 0], [0, 8], [8, 8]]) {
    const base = r() < 0.35 ? "6" : "5";
    px(g, ox, oy, base, 7, 7);
    px(g, ox, oy, base === "6" ? "7" : "6", 7, 1);
    for (let i = 0; i < 4; i++) px(g, ox + 1 + Math.floor(r() * 5), oy + 1 + Math.floor(r() * 5), r() < 0.5 ? "2" : base === "6" ? "5" : "6");
  }
  if (r() < 0.25) { const mx = r() < 0.5 ? 7 : 15, my = Math.floor(r() * 14); px(g, mx, my, "b"); px(g, mx, my + 1, "a"); }
  return c;
}

// purple carpet runner; edges = which sides border plain floor
export function rugTile(seed, edges) {
  const [c, g] = canvas16(); const r = rng(seed + 19);
  px(g, 0, 0, "3", 16, 16);
  for (let i = 0; i < 6; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), "2");
  // a diamond in the middle of each tile
  for (let i = 0; i < 4; i++) { px(g, 7 - i, 4 + i, "4"); px(g, 8 + i, 4 + i, "4"); px(g, 7 - i, 11 - i, "4"); px(g, 8 + i, 11 - i, "4"); }
  px(g, 7, 7, "a", 2, 2);
  if (edges.w) { px(g, 0, 0, "2", 1, 16); px(g, 1, 0, "4", 1, 16); px(g, 3, 0, "9", 1, 16); }
  if (edges.e) { px(g, 15, 0, "2", 1, 16); px(g, 14, 0, "4", 1, 16); px(g, 12, 0, "9", 1, 16); }
  if (edges.n) { px(g, 0, 0, "2", 16, 1); px(g, 0, 1, "4", 16, 1); }
  if (edges.s) { px(g, 0, 15, "2", 16, 1); px(g, 0, 14, "4", 16, 1); }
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
  if (r() < 0.2) { const x = Math.floor(r() * 14); px(g, x, 13, "b", 2, 2); px(g, x + 1, 12, "a"); } // moss at the foot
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

// bookshelf: three shelves of mismatched spines
export function shelfTile(seed) {
  const [c, g] = canvas16(); const r = rng(seed + 23);
  px(g, 0, 0, "5", 16, 16);
  for (let sh = 0; sh < 3; sh++) {
    const y0 = 1 + sh * 5;
    px(g, 1, y0, "1", 14, 4);
    let x = 1;
    while (x < 15) {
      const w = r() < 0.7 ? 1 : 2, h = 2 + Math.floor(r() * 3);
      if (r() < 0.12) { x += 1; continue; }
      const col = ["3", "4", "2", "b", "a", "6", "3", "4"][Math.floor(r() * 8)];
      px(g, x, y0 + 4 - h, col, Math.min(w, 15 - x), h);
      x += w;
    }
    px(g, 0, y0 + 4, "6", 16, 1);
  }
  px(g, 0, 0, "6", 16, 1); px(g, 0, 0, "6", 1, 16); px(g, 15, 0, "2", 1, 16);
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
  px(g, 7, 8, "9", 2, 2); px(g, 7, 10, "a", 2, 1);
  return c;
}

// portcullis
export function gateTile(open) {
  const [c, g] = canvas16();
  px(g, 0, 0, "1", 16, 16);
  if (open) { px(g, 0, 0, "5", 16, 2); for (let x = 1; x < 16; x += 3) px(g, x, 2, "6", 1, 1); return c; }
  for (let x = 1; x < 16; x += 3) { px(g, x, 0, "6", 1, 16); px(g, x, 15, "7", 1, 1); }
  for (const y of [3, 9]) px(g, 0, y, "5", 16, 1);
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

// ---------- outside the castle: night grass, the cobbled road, the dead wood, and things standing in it ----------
export function outdoorTile(kind, seed) {
  const [c, g] = canvas16(); const r = rng(seed + 29);
  if (kind === "path") {
    px(g, 0, 0, "2", 16, 16);
    for (const [ox, oy, w, h] of [[0, 0, 6, 5], [7, 0, 8, 4], [0, 6, 4, 5], [5, 5, 6, 6], [12, 5, 4, 5], [0, 12, 7, 4], [8, 12, 8, 4]]) {
      const base = r() < 0.4 ? "6" : "5";
      px(g, ox, oy, base, w, h); px(g, ox, oy, base === "6" ? "7" : "6", w, 1);
      if (r() < 0.4) px(g, ox + Math.floor(r() * w), oy + 1 + Math.floor(r() * (h - 1)), "2");
    }
    if (r() < 0.4) px(g, Math.floor(r() * 15), Math.floor(r() * 15), "b", 1, 2);
  } else if (kind === "forest") { // the floor of the dead wood: black earth, roots and dead leaves
    px(g, 0, 0, "1", 16, 16);
    for (let i = 0; i < 18; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), r() < 0.5 ? "2" : r() < 0.5 ? "c" : "5");
    for (let i = 0; i < 2; i++) { const y = Math.floor(r() * 15), x = Math.floor(r() * 8); px(g, x, y, "c", 6 + Math.floor(r() * 4), 1); }
  } else if (kind === "tower") {
    px(g, 0, 0, "5", 16, 16);
    for (let y = 0; y < 16; y += 4) for (let x = (y / 4) % 2 ? -4 : 0; x < 16; x += 8) { px(g, Math.max(0, x), y, "6", 7, 3); px(g, Math.max(0, x), y, "7", 7, 1); }
  } else { // grass: dark, tufted, the odd stone and a few pale flowers
    px(g, 0, 0, "2", 16, 16);
    for (let i = 0; i < 26; i++) { const x = Math.floor(r() * 16), y = Math.floor(r() * 15); px(g, x, y, r() < 0.55 ? "b" : r() < 0.6 ? "3" : "1", 1, 1 + (r() < 0.4)); }
    if (r() < 0.3) { const x = Math.floor(r() * 13), y = Math.floor(r() * 13); px(g, x, y, "5", 3, 2); px(g, x, y, "6", 3, 1); }
    if (r() < 0.25) px(g, Math.floor(r() * 16), Math.floor(r() * 16), "4");
  }
  return c;
}
// a gravestone seen from above (16x16): a slab or a cross, and the mound in front of it
export function graveTop(seed) {
  const [c, g] = canvas16(); const r = rng(seed + 31);
  px(g, 3, 9, "1", 10, 6); px(g, 4, 10, "c", 8, 4); // the mound
  if (r() < 0.35) { px(g, 7, 1, "6", 2, 9); px(g, 4, 3, "6", 8, 2); px(g, 7, 1, "7", 1, 9); px(g, 4, 3, "7", 8, 1); }
  else { px(g, 4, 2, "6", 8, 7); px(g, 5, 1, "6", 6, 1); px(g, 5, 1, "7", 6, 1); px(g, 4, 2, "7", 1, 7); px(g, 6, 4, "5", 4, 1); px(g, 6, 6, "5", 3, 1); }
  if (r() < 0.5) px(g, 4 + Math.floor(r() * 7), 8, "b", 2, 1);
  return c;
}
// a dead tree from above (32x32, trunk at 16,26): bare crooked branches
export function treeTop(seed) {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const g = c.getContext("2d"); const r = rng(seed + 37);
  g.fillStyle = "rgba(14,10,22,.55)"; g.beginPath(); g.ellipse(16, 27, 7, 3, 0, 0, 6.3); g.fill();
  const branch = (x, y, a, len, w, depth) => {
    for (let i = 0; i < len; i++) { x += Math.cos(a); y += Math.sin(a); a += (r() - 0.5) * 0.5; px(g, Math.round(x), Math.round(y), depth > 1 ? "5" : "3", w, w); if (w > 1 && depth > 1) px(g, Math.round(x), Math.round(y), "6", 1, 1); }
    if (depth > 0) for (let k = 0; k < 2 + (r() < 0.5); k++) branch(x, y, a + (r() - 0.5) * 1.8, len * (0.5 + r() * 0.2), Math.max(1, w - 1), depth - 1);
  };
  px(g, 15, 22, "5", 3, 5); px(g, 15, 22, "6", 1, 5);
  branch(16, 22, -Math.PI / 2 + (r() - 0.5) * 0.4, 7, 2, 3);
  return c;
}

export function pillarTile(seed) {
  const c = floorTile(seed); const g = c.getContext("2d");
  px(g, 3, 1, "1", 10, 14);
  ["5", "6", "7", "8", "7", "6", "6", "5"].forEach((ch, i) => px(g, 4 + i, 2, ch, 1, 12));
  px(g, 3, 1, "7", 10, 2); px(g, 3, 13, "3", 10, 2);
  return c;
}

// ---------- sound ----------
let ac = null, master = null, muted = false;
function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
  }
  if (ac.state === "suspended") ac.resume();
  return ac;
}
let noiseBuf = null;
function noise(dur, vol, f0, f1, type = "bandpass") {
  const a = audio(), t = a.currentTime;
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(); s.buffer = noiseBuf;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = 1.2;
  const v = a.createGain(); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(v); v.connect(master); s.start(t); s.stop(t + dur);
}
function tone(type, f0, f1, dur, vol, delay = 0) {
  const a = audio(), t = a.currentTime + delay, o = a.createOscillator(), v = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(v); v.connect(master); o.start(t); o.stop(t + dur);
}
export function sfx(kind) {
  try {
    switch (kind) {
      case "swing": noise(0.14, 0.25, 900, 300); break;
      case "cast": tone("sawtooth", 200, 900, 0.18, 0.06); noise(0.2, 0.15, 2000, 600); break;
      case "boom": noise(0.35, 0.4, 600, 60, "lowpass"); tone("sine", 120, 40, 0.3, 0.2); break;
      case "fizzle": noise(0.12, 0.12, 3000, 1200); break;
      case "fireburst": noise(0.3, 0.32, 1800, 200, "lowpass"); tone("sine", 160, 45, 0.22, 0.16); noise(0.45, 0.1, 4000, 1500); break;
      case "hit": tone("square", 220, 60, 0.12, 0.1); noise(0.08, 0.2, 1500, 400); break;
      case "bones": for (let i = 0; i < 6; i++) tone("square", 300 + Math.random() * 500, 200, 0.05, 0.05, i * 0.04); break;
      case "rise": for (let i = 0; i < 8; i++) tone("square", 200 + i * 60, 180 + i * 60, 0.05, 0.04, i * 0.05); break;
      case "kill": tone("triangle", 660, 90, 0.4, 0.15); break;
      case "shatter": noise(0.6, 0.35, 7000, 2500); for (let i = 0; i < 14; i++) tone("triangle", 1800 + Math.random() * 2600, 900 + Math.random() * 1200, 0.09, 0.05, i * 0.035); break;
      case "crack": noise(0.07, 0.3, 6000, 3000, "highpass"); tone("triangle", 2600, 2450, 0.5, 0.035); tone("sine", 3900, 3700, 0.35, 0.02, 0.01); for (let i = 0; i < 4; i++) tone("triangle", 1400 + Math.random() * 1800, 900, 0.04, 0.03, 0.02 + i * 0.03); break; // a mirror cracking: a snap, a thin ring, a little tinkle
      case "hurt": tone("square", 140, 50, 0.3, 0.15); break;
      case "potion": for (let i = 0; i < 3; i++) tone("sine", 300 + i * 120, 500 + i * 160, 0.12, 0.12, i * 0.1); break;
      case "pickup": tone("triangle", 660, 1320, 0.15, 0.1); tone("triangle", 990, 1980, 0.2, 0.08, 0.08); break;
      case "key": tone("triangle", 880, 1760, 0.35, 0.12); break;
      case "power": [0, 4, 7, 12].forEach((n, i) => tone("triangle", 440 * 2 ** (n / 12), 440 * 2 ** (n / 12) * 1.01, 0.5, 0.1, i * 0.09)); break;
      case "door": tone("sawtooth", 90, 40, 0.5, 0.15); noise(0.5, 0.15, 400, 100, "lowpass"); break;
      case "gate": tone("sawtooth", 70, 35, 0.6, 0.2); noise(0.4, 0.3, 300, 80, "lowpass"); break;
      case "urn": noise(0.25, 0.3, 4000, 1500); tone("triangle", 1200, 700, 0.1, 0.05); break;
      case "chest": tone("triangle", 330, 660, 0.25, 0.1); tone("triangle", 495, 990, 0.3, 0.08, 0.12); break;
      case "roar": tone("sawtooth", 160, 50, 0.9, 0.18); noise(0.9, 0.2, 500, 120, "lowpass"); break;
      case "empty": tone("square", 180, 160, 0.06, 0.05); break;
      case "bat": for (let i = 0; i < 5; i++) tone("square", 2200 + Math.random() * 900, 1800, 0.035, 0.03, i * 0.05 + Math.random() * 0.02); noise(0.25, 0.08, 3000, 1500); break;
      case "splat": noise(0.18, 0.2, 500, 150, "lowpass"); tone("sine", 180, 70, 0.15, 0.1); break;
      case "win": [0, 3, 7, 12, 15].forEach((n, i) => tone("triangle", 330 * 2 ** (n / 12), 330 * 2 ** (n / 12), 0.6, 0.1, i * 0.12)); break;
      // the walls meet: a deep crunch of stone, and something giving way in it
      case "crunch": noise(1.1, 0.55, 500, 40, "lowpass"); tone("sawtooth", 70, 25, 0.9, 0.3); tone("sine", 50, 22, 1.2, 0.35); for (let i = 0; i < 9; i++) tone("square", 200 + Math.random() * 700, 90, 0.05, 0.06, 0.05 + i * 0.045); break;
      // a great weight of stone slamming home (the maze shutting behind you)
      case "slam": noise(0.9, 0.5, 380, 40, "lowpass"); tone("sine", 65, 28, 0.9, 0.35); tone("sawtooth", 90, 40, 0.5, 0.12); break;
      // falling into the dark: air rushing up past you
      case "whoosh": noise(1.0, 0.3, 300, 2400, "bandpass"); noise(1.0, 0.18, 120, 600, "lowpass"); break;
      // steel on steel: a struck plate, ringing (a knight's shield turning a blow, its guard breaking)
      case "clang": noise(0.06, 0.32, 5200, 2400, "highpass"); [1, 2.76, 5.4].forEach((m, i) => tone("triangle", 520 * m, 516 * m, 0.55 - i * 0.12, 0.07 / (i + 1))); tone("square", 180, 90, 0.08, 0.06); break;
      // water: something heavy hitting it, and the slap of a step in the shallows
      case "splash": noise(0.55, 0.42, 2400, 300, "lowpass"); noise(0.35, 0.16, 5000, 1800, "highpass"); tone("sine", 140, 55, 0.3, 0.16); break;
      case "wade": noise(0.16, 0.07, 1800 + Math.random() * 800, 500, "bandpass"); break;
      case "ink": noise(0.25, 0.22, 900, 200, "lowpass"); tone("sine", 260, 90, 0.2, 0.08); break;
      // the mourner: her breath drawn in, rising (the wind-up), then the keen itself, a long wavering wail
      case "keenrise": { const a = audio(), t = a.currentTime, o = a.createOscillator(), v = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
        o.type = "triangle"; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(700, t + 1.35); lfo.frequency.value = 7; lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency);
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.06, t + 1.2); v.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
        o.connect(v); v.connect(master); o.start(t); lfo.start(t); o.stop(t + 1.5); lfo.stop(t + 1.5); noise(1.4, 0.05, 600, 2600); break; }
      case "keen": { const a = audio(), t = a.currentTime;
        for (const [f0, f1, d] of [[760, 520, 1.3], [1140, 780, 1.1], [380, 260, 1.4]]) { const o = a.createOscillator(), v = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
          o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); lfo.frequency.value = 6.5; lg.gain.value = f0 * 0.03; lfo.connect(lg); lg.connect(o.frequency);
          const fl = a.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.value = f0 * 1.2; fl.Q.value = 4;
          v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.12, t + 0.06); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
          o.connect(fl); fl.connect(v); v.connect(master); o.start(t); lfo.start(t); o.stop(t + d + 0.05); lfo.stop(t + d + 0.05); }
        noise(1.2, 0.18, 3000, 900); break; }
      // a cinder: water hissing on it; fire it eats with a gulp of flame
      case "hiss": noise(0.45, 0.16, 5200, 2600, "highpass"); break;
      case "flare": noise(0.4, 0.22, 900, 2600); tone("sine", 90, 160, 0.3, 0.08); break;
      // the kraken: a wet bellow from under the water
      case "kroar": tone("sawtooth", 95, 38, 1.3, 0.2); tone("sawtooth", 97, 37, 1.3, 0.16); noise(1.3, 0.24, 320, 90, "lowpass"); noise(0.7, 0.12, 1600, 300); break;
      // the breath of the place you're in: a long, low groan as the walls draw in
      case "groan": {
        const a = audio(), t = a.currentTime, o = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), v = a.createGain();
        o.type = "sawtooth"; o2.type = "sawtooth"; o.frequency.setValueAtTime(52, t); o.frequency.linearRampToValueAtTime(44, t + 2.6); o2.frequency.setValueAtTime(52 * 1.012, t); o2.frequency.linearRampToValueAtTime(43, t + 2.6);
        f.type = "bandpass"; f.Q.value = 3.5; f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(420, t + 1.1); f.frequency.linearRampToValueAtTime(180, t + 2.6); // a vowel opening and closing
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.11, t + 0.9); v.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
        o.connect(f); o2.connect(f); f.connect(v); v.connect(master); o.start(t); o2.start(t); o.stop(t + 2.9); o2.stop(t + 2.9);
        noise(2.4, 0.05, 260, 120, "lowpass"); // and the air of it
        break;
      }
    }
  } catch {}
}

// ---------- music: a low drone, distant bells, and a heartbeat for the boss ----------
let mus = null;
export function music(mode) {
  try {
    const a = audio();
    if (!mus) {
      const out = a.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(master);
      const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 260; lp.connect(out);
      for (const f of [55, 55.4, 82.4]) { const o = a.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; const v = a.createGain(); v.gain.value = f > 60 ? 0.012 : 0.03; o.connect(v); v.connect(lp); o.start(); }
      const lfo = a.createOscillator(); lfo.frequency.value = 0.07; const lg = a.createGain(); lg.gain.value = 120; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      const dl = a.createDelay(1.5); dl.delayTime.value = 0.55; const fb = a.createGain(); fb.gain.value = 0.45; dl.connect(fb); fb.connect(dl); dl.connect(out);
      mus = { out, dl, mode: "explore", next: a.currentTime + 2, beat: 0 };
      setInterval(() => {
        const t = a.currentTime;
        if (mus.mode === "boss" && t > mus.beat) { // heartbeat
          for (const d of [0, 0.18]) { const o = a.createOscillator(), v = a.createGain(); o.frequency.setValueAtTime(70, t + d); o.frequency.exponentialRampToValueAtTime(35, t + d + 0.2); v.gain.setValueAtTime(0.35, t + d); v.gain.exponentialRampToValueAtTime(0.001, t + d + 0.22); o.connect(v); v.connect(mus.out); o.start(t + d); o.stop(t + d + 0.25); }
          mus.beat = t + 0.85;
        }
        if (t > mus.next) { // a far-off bell from a minor scale
          const notes = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
          const f = notes[Math.floor(Math.random() * notes.length)] * (mus.mode === "boss" ? 0.5 : 1);
          const o = a.createOscillator(), v = a.createGain(); o.type = "triangle"; o.frequency.value = f;
          v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.05, t + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t + 3);
          o.connect(v); v.connect(mus.dl); v.connect(mus.out); o.start(t); o.stop(t + 3.1);
          mus.next = t + (mus.mode === "boss" ? 1.6 : 3 + Math.random() * 4);
        }
      }, 100);
    }
    if (mode) mus.mode = mode;
  } catch {}
}
// sounds that go on while something lasts: "grind" (stone grinding as walls close; set(k) 0..1 makes it louder and
// harder), "wind" (a draught up out of a chasm; set(k) is how close you are). loop(kind) -> { set(k), stop() }
export function loop(kind) {
  try {
    const a = audio(), t = a.currentTime, out = a.createGain(); out.gain.value = 0.0001; out.connect(master);
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = a.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const f = a.createBiquadFilter(); n.connect(f); f.connect(out); n.start(t);
    const nodes = [n];
    let lfo = null, hum = null;
    if (kind === "grind") {
      f.type = "lowpass"; f.frequency.value = 140; f.Q.value = 2;
      hum = a.createOscillator(); hum.type = "sawtooth"; hum.frequency.value = 38; const hg = a.createGain(); hg.gain.value = 0.25; hum.connect(hg); hg.connect(f); hum.start(t); nodes.push(hum);
      lfo = a.createOscillator(); lfo.frequency.value = 7; const lg = a.createGain(); lg.gain.value = 60; lfo.connect(lg); lg.connect(f.frequency); lfo.start(t); nodes.push(lfo); // the judder of stone on stone
    } else { f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 0.8; lfo = a.createOscillator(); lfo.frequency.value = 0.13; const lg = a.createGain(); lg.gain.value = 220; lfo.connect(lg); lg.connect(f.frequency); lfo.start(t); nodes.push(lfo); }
    return {
      set(k) { const now = a.currentTime; out.gain.setTargetAtTime(muted ? 0.0001 : (kind === "grind" ? 0.05 + 0.5 * k : 0.12 * k) + 0.0001, now, 0.15);
        if (kind === "grind") { f.frequency.setTargetAtTime(120 + 260 * k, now, 0.2); hum.frequency.setTargetAtTime(34 + 22 * k, now, 0.3); lfo.frequency.setTargetAtTime(6 + 10 * k, now, 0.3); } },
      stop() { const now = a.currentTime; out.gain.setTargetAtTime(0.0001, now, 0.12); setTimeout(() => { for (const x of nodes) try { x.stop(); } catch {} out.disconnect(); }, 900); },
    };
  } catch { return { set() {}, stop() {} }; }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.9; return muted; }
