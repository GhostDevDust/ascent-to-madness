// The tower's stranger floors (see madness.js for when they happen). Each takes or makes a level in the same shape
// as level1.js / floorgen.js and adds a `plan` the rules read:
//   plan.loopStair: the stair without end   plan.portals: doorways that go somewhere bigger
//   plan.mobius: the one-sided corridor     plan.winter: snow (the views draw it)
//   plan.chasm: drops Levitate carries you over   plan.narrow: the maze that closes on you   plan.breathe: walls that breathe
import * as LEVEL1 from "./level1.js";
import { generateFloor, tierOf } from "./floorgen.js";
import { rollMadness, ladderStep } from "./madness.js";

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296); }
const grid = (MAP) => MAP.map((r) => [...r]);
const widen = (g, add) => { for (const row of g) row.push(...Array(add).fill("#")); return g; };
const walkable = (c) => c === "." || c === "r" || c === "X" || c === "P";
// can you walk from the start to the stairs? (walls, furniture and slime block; portals don't count)
export function reachable(MAP) {
  const H = MAP.length, W = MAP[0].length, seen = new Uint8Array(W * H);
  let sx = -1, sy = -1; for (let y = 0; y < H; y++) { const x = MAP[y].indexOf("P"); if (x >= 0) { sx = x; sy = y; } }
  if (sx < 0) return false;
  const q = [[sx, sy]]; seen[sy * W + sx] = 1;
  while (q.length) { const [x, y] = q.pop(); if (MAP[y][x] === "X") return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, c = MAP[ny]?.[nx]; if (c === undefined || seen[ny * W + nx] || "#T|bCuU~^tfOLk+jJK".includes(c)) continue; seen[ny * W + nx] = 1; q.push([nx, ny]); } }
  return false;
}
// carve an L-shaped passage of floor between two cells (only through walls, so rooms keep their furniture)
function carve(g, ax, ay, bx, by) {
  let x = ax, y = ay;
  const put = () => { if ("#T|bu~^".includes(g[y][x])) g[y][x] = "."; if (g[y][x] === "U") g[y][x] = "p"; }; // through anything but a chest (an urn with a potion leaves the potion)
  while (x !== bx) { x += Math.sign(bx - x); put(); }
  while (y !== by) { y += Math.sign(by - y); put(); }
}

// The tower's next floor: a madness roll decides whether it's an ordinary generated floor (with maybe a shed that's
// bigger on the inside), a floor whose stairs never end, the winter grounds, or the one-sided corridor.
// Each floor's plan and view come from the ladder (madness.js LADDER); demos force one effect on an ordinary floor.
// opts.fallen: you fell into it (through a chasm from the floor above): whatever the ladder says for this floor, it's a
// castle floor made fresh, new rooms and hallways every time, seen through your own eyes
export function makeFloor(n, player, demo = null, seed = (Math.random() * 1e9) | 0, opts = {}) {
  const step = demo ? null : opts.fallen ? { view: "fp", plan: "castle", effects: null } : ladderStep(n, seed);
  const mad = rollMadness(n, seed, demo, step);
  const plan = step?.plan;
  let level;
  if (plan === "shift") level = shiftFloor(n);
  else if (plan === "stair") level = stairFloor(n);
  else if (plan === "mirror") level = mirrorFloor(n, seed);
  else if (plan === "side" || mad.on.side) level = sideFloor(n, seed);
  else if (plan === "winter" || mad.on.winter) level = winterFloor(n);
  else if (plan === "memory") level = memoryFloor(n);
  else if (plan === "mobius" || mad.on.mobius) level = mobiusFloor(n, seed);
  else if (plan === "chasm" || mad.on.chasm) level = chasmFloor(n, player);
  else if (plan === "narrow" || mad.on.narrow) level = narrowFloor(n, seed);
  else {
    level = generateFloor(n, player, seed, { sunken: plan === "sunken" || !!mad.on.sunken });
    level.plan ||= {};
    if (mad.on.stairs) addEndlessStair(level, seed);
    if (plan === "shed" || mad.on.bigger) addShed(level, seed);
  }
  level.plan ||= {};
  if (plan === "breathe" || mad.on.breathe) level.plan.breathe = { period: 6.4, amp: 0.085, sag: 0.3 }; // (only how it looks and sounds)
  level.plan.view = step?.view || DEMO_VIEW[demo] || "hd";
  level.mad = mad;
  return level;
}
// the view a demo floor is shown in
const DEMO_VIEW = { side: "painted", winter: "top", mobius: "fp", ceiling: "fp", stairs: "fp", maplies: "top", doubles: "hd", chasm: "fp", narrow: "fp", breathe: "fp", sunken: "fp" };

// ---------- the stair without end ----------
// A long north-going staircase in its own shaft: five flights of three steps-cells and a landing each, rising 0.4 a flight.
// Climb past the third landing and the tower quietly moves you back one flight (and down 0.4), with the camera moved
// exactly the same, so the stairs ahead look the same and you never get any higher. In the scrying map it can't fool
// you: there it lets you climb to the top, where the real stairs out are. (After 13 loops it gives up and lets you by.)
export function addEndlessStair(level, seed) {
  const g = grid(level.MAP), H = g.length, W = g[0].length;
  widen(g, 8);
  const cx = W + 3, yb = H - 5, PER = 4, DH = 0.4, FLIGHTS = 5, top = yb - PER * FLIGHTS;
  for (let y = top - 1; y <= yb + 1; y++) for (let x = cx - 1; x <= cx + 2; x++) g[y][x] = x === cx - 1 || x === cx + 2 || y === top - 1 || y === yb + 1 ? "#" : ".";
  for (let y = top; y <= yb; y++) if ((yb - y) % PER === 2) { g[y][cx - 1] = "T"; g[y][cx + 2] = "T"; } // torches, in step with the flights
  // the old stairs out become the way into the shaft
  let ox = -1, oy = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === "X") { ox = x; oy = y; g[y][x] = "."; }
  g[yb][cx - 1] = "."; carve(g, cx - 1, yb, ox, oy);
  if (!reachable(g.map((r) => r.join("")))) carve(g, ox, oy, cx - 1, yb); // the other way round the corner
  g[top][cx] = "X";
  const STRUCT = [];
  for (let i = 0; i < FLIGHTS; i++) for (const x of [cx, cx + 1]) {
    const edge = yb - PER * i;
    STRUCT.push({ kind: "stair", from: DH * i, to: DH * (i + 1), dir: "n", edge, cells: [[x, edge - 1], [x, edge - 2], [x, edge - 3]] });
    STRUCT.push({ kind: "block", h: DH * (i + 1), cells: [[x, edge - PER]] });
  }
  level.MAP = g.map((r) => r.join(""));
  level.STRUCTURES = [...level.STRUCTURES, ...STRUCT];
  const name = "The Stair Without End";
  level.ROOMS = [...level.ROOMS, { name, x0: cx, y0: top, x1: cx + 1, y1: yb, spawn: [cx + 0.5, yb + 0.5], stairs: true }];
  level.LIT_ROOMS = [...level.LIT_ROOMS, name];
  level.plan = { ...level.plan, loopStair: { x0: cx, x1: cx + 2, trigY: yb - PER * 3 + 0.5, back: PER, dh: DH, max: 13, yb, top } };
  return level;
}

// ---------- the shed that is bigger on the inside ----------
// A 3x2 stone shed in the middle of a room, with a doorway on its south side. Step in and you're in the doorway of a
// great hall far off in the dark (the camera moves with you); step back out of the hall's door and you're outside the shed.
// In the middle of the hall there's another little shed. It opens onto the hall you're already in.
export function addShed(level, seed) {
  const r = rng(seed + 3), g = grid(level.MAP), H = g.length, W = g[0].length;
  // somewhere with a clear 3x3 of plain floor (never over the stairs or the start), and a free cell below the doorway
  const plain = (x, y) => g[y]?.[x] === "." || g[y]?.[x] === "r";
  const spots = [];
  level.ROOMS.forEach((rm, i) => { if (i === 0 || rm.boss || rm.stairs) return; for (let y = rm.y0 + 1; y <= rm.y1 - 2; y++) for (let x = rm.x0 + 1; x <= rm.x1 - 1; x++) {
    let ok = plain(x, y + 2) || plain(x, y + 1); for (let dx = -1; dx <= 1 && ok; dx++) for (let dy = -1; dy <= 1 && ok; dy++) if (!plain(x + dx, y + dy)) ok = false;
    if (ok) spots.push([x, y]);
  } });
  if (!spots.length) return level;
  const [sx, sy] = spots[Math.floor(r() * spots.length)];
  g[sy - 1][sx - 1] = g[sy - 1][sx] = g[sy - 1][sx + 1] = "#"; g[sy][sx - 1] = g[sy][sx + 1] = "#"; g[sy][sx] = "."; // the shed and its doorway
  if (!walkable(g[sy + 1][sx])) g[sy + 1][sx] = ".";
  // the hall, east of everything
  const HW = 17, HH = 13, hx0 = W + 2, hy0 = Math.max(2, Math.min(H - HH - 3, sy - HH + 2));
  widen(g, HW + 4);
  for (let y = hy0 - 1; y <= hy0 + HH; y++) for (let x = hx0 - 1; x <= hx0 + HW; x++) {
    const edge = x === hx0 - 1 || x === hx0 + HW || y === hy0 - 1 || y === hy0 + HH;
    g[y][x] = edge ? ((x + y) % 4 === 0 && y !== hy0 + HH ? "T" : "#") : (x - hx0) % 4 === 1 && (y - hy0) % 4 === 1 ? "|" : ".";
  }
  const hdx = hx0 + 8, hdy = hy0 + HH; g[hdy][hdx] = "."; // the hall's doorway (south wall)
  g[hdy - 1][hdx] = ".";
  // the shed inside the hall
  const ix = hx0 + 8, iy = hy0 + 5;
  for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0]]) g[iy + dy][ix + dx] = "#";
  g[iy][ix] = "."; g[iy + 1][ix] = ".";
  g[hy0 + 1][hx0 + 3] = "C"; level.CHEST_CONTENTS = { ...level.CHEST_CONTENTS, [`${hx0 + 3},${hy0 + 1}`]: "heart" };
  g[hy0 + 1][hx0 + HW - 2] = "U"; g[hy0 + HH - 2][hx0 + 1] = "u";
  const MAP = g.map((row) => row.join(""));
  if (!reachable(MAP)) return level; // the shed would have cut the way to the stairs: no shed this time
  level.MAP = MAP;
  const name = "The Inside of the Shed";
  level.ROOMS = [...level.ROOMS, { name, x0: hx0, y0: hy0, x1: hx0 + HW - 1, y1: hy0 + HH - 1, spawn: [hdx + 0.5, hdy - 0.5], bigger: true }];
  level.LIT_ROOMS = [...level.LIT_ROOMS, name];
  // doorways: enter this cell -> arrive at that spot (sub-tile offsets carry over, so nothing jumps)
  const portals = [
    { from: [sx, sy], to: [hdx, hdy - 1], kind: "in" },       // into the shed: the hall's doorway
    { from: [hdx, hdy], to: [sx, sy + 1], kind: "out" },      // out of the hall: outside the shed
    { from: [ix, iy], to: [hdx, hdy - 1], kind: "recurse" },  // into the shed in the hall: the same hall
  ];
  level.plan = { ...level.plan, portals: [...(level.plan?.portals || []), ...portals], shed: { x: sx, y: sy } };
  return level;
}

// ---------- the painted floor ----------
// The tower turns on its side: the floor is a side-scrolling stage (sidescroll.js), and game.html plays that instead of
// the three views. The little room here is only so the rest of the game has a floor to stand on (and a way out of it).
export function sideFloor(n, seed) {
  const MAP = ["#######", "#.....#", "#..P..#", "#.....#", "#..X..#", "#######"];
  const ROOMS = [{ name: "The Painted Floor", x0: 1, y0: 1, x1: 5, y1: 4, spawn: [3.5, 2.5] }];
  return { MAP, ROOMS, STRUCTURES: [], LIT_ROOMS: ROOMS.map((rm) => rm.name), CHEST_CONTENTS: {}, ITEMS: [], OX: 0, WOOD: null, floor: n, tier: tierOf(n), seed, plan: { side: true } };
}

// ---------- the one-sided corridor ----------
// A ring of corridor round a block of solid tower. Somewhere on the north side there's a seam (a line of rune-stones
// across the floor); cross it and you're on the other side, walking on the ceiling. The portcullis into the middle,
// where the stairs are, only exists from the other side.
export function mobiusFloor(n, seed) {
  const W = 40, H = 30, g = Array.from({ length: H }, () => Array(W).fill("#"));
  const r = rng(seed + 7);
  const ring = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x <= x0 + 1 || x >= x1 - 1 || y <= y0 + 1 || y >= y1 - 1) g[y][x] = "."; };
  ring(5, 5, 34, 24);
  for (let x = 6; x <= 33; x += 4) { g[4][x] = "T"; g[25][x] = "T"; }
  for (let y = 7; y <= 22; y += 4) { g[y][4] = "T"; g[y][35] = "T"; }
  const seamX = 20; g[5][seamX] = "r"; g[6][seamX] = "r"; // the seam
  // the inner room with the stairs, behind a portcullis in the ring's inner wall (east side)
  for (let y = 12; y <= 17; y++) for (let x = 20; x <= 28; x++) g[y][x] = ".";
  for (let x = 29; x <= 31; x++) g[14][x] = x === 32 ? "." : ".";
  g[14][32] = "G"; // inner wall of the east corridor is x = 32 (ring corridor is x 33-34)
  g[14][24] = "X";
  g[23][10] = "P";
  for (const [x, y] of [[30, 6], [6, 15], [15, 23], [26, 23], [33, 20]]) g[y][x] = r() < 0.5 ? "h" : "s";
  g[23][33] = "p";
  const MAP = g.map((row) => row.join(""));
  const ROOMS = [{ name: "The One-Sided Hall", x0: 5, y0: 5, x1: 34, y1: 24, spawn: [10.5, 23.5] }, { name: "The Inside of the Outside", x0: 20, y0: 12, x1: 31, y1: 17, spawn: [26.5, 14.5] }];
  return { MAP, ROOMS, STRUCTURES: [], LIT_ROOMS: ROOMS.map((rm) => rm.name), CHEST_CONTENTS: {}, ITEMS: [], OX: 0, WOOD: null, floor: n, tier: tierOf(n), seed,
    plan: { mobius: { seamX, y0: 5, y1: 6, gate: [32, 14] } } };
}

// ---------- winter ----------
// You climb the stairs and come out on the road in front of the castle. The first night, years later: snow on the graves,
// the lamps still burning green. The stairs on are just inside the gate this time, and the wyrm is long gone.
export function winterFloor(n) {
  const OX = LEVEL1.OX, OY = LEVEL1.OY;
  const g = grid(LEVEL1.MAP);
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (g[y][x] === "X") g[y][x] = ".";
    if (g[y][x] === "W") g[y][x] = "r";
  }
  g[OY + 20][OX + 5] = "X"; // in the Crypt Gate, a few steps inside
  return {
    MAP: g.map((r) => r.join("")),
    ROOMS: LEVEL1.ROOMS.map((rm) => ({ ...rm, name: rm.outdoor ? rm.name + ", in Winter" : rm.name, hint: undefined })),
    STRUCTURES: LEVEL1.STRUCTURES, LIT_ROOMS: [...LEVEL1.LIT_ROOMS, "The Crypt Gate"], CHEST_CONTENTS: LEVEL1.CHEST_CONTENTS, ITEMS: [],
    OX, WOOD: LEVEL1.WOOD, floor: n, tier: tierOf(n), plan: { winter: true },
  };
}

// ---------- the Lower Halls, remembered ----------
// The first floor again, a step removed: seen from outside yourself (the explore view), the colour gone out of it a
// little. You wake just inside the gate. Everything you had to win the first time is already done: the cracked walls are
// open, the bars are up, the wyrm is gone and the iron door stands open; the scrolls and the tome are gone (you have
// them). The dead are still where they were. The stairs are where they were.
export function memoryFloor(n) {
  const OX = LEVEL1.OX, OY = LEVEL1.OY, g = grid(LEVEL1.MAP);
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    const c = g[y][x];
    if (c === "P") g[y][x] = ",";
    else if (c === "W" || c === "D" || c === "B" || c === "o" || c === "J" || c === "K") g[y][x] = "."; // (what you opened, you opened)
    else if (c === "S") g[y][x] = ".";
    else if (c === "F" || c === "e") g[y][x] = "H";
    else if (c === "v" || c === "l") g[y][x] = ".";
  }
  g[OY + 22][OX + 5] = "P"; // just inside the gate
  return {
    MAP: g.map((r) => r.join("")),
    ROOMS: LEVEL1.ROOMS.map((rm) => ({ ...rm, hint: undefined, boss: undefined })),
    STRUCTURES: LEVEL1.STRUCTURES, LIT_ROOMS: LEVEL1.ROOMS.map((rm) => rm.name), CHEST_CONTENTS: Object.fromEntries(Object.keys(LEVEL1.CHEST_CONTENTS).map((k) => [k, "potion"])), ITEMS: [],
    OX, WOOD: LEVEL1.WOOD, floor: n, tier: tierOf(n), plan: { memory: 1 },
  };
}

// ---------- shared bits for the handmade floors below ----------
const blank = (W, H) => Array.from({ length: H }, () => Array(W).fill("#"));
// a room of floor ringed by wall, a torch set into the wall every third cell, pillars every `pillars` cells. The pattern
// only depends on the room's own corner, so two copies of a room built in different places look exactly the same.
function room(g, x0, y0, x1, y1, { pillars = 0 } = {}) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ".";
  for (let x = x0; x <= x1; x++) if ((x - x0) % 3 === 1) { g[y0 - 1][x] = "T"; g[y1 + 1][x] = "T"; }
  for (let y = y0; y <= y1; y++) if ((y - y0) % 3 === 1) { g[y][x0 - 1] = "T"; g[y][x1 + 1] = "T"; }
  if (pillars) for (let y = y0 + 2; y <= y1 - 2; y += pillars) for (let x = x0 + 2; x <= x1 - 2; x += pillars) g[y][x] = "|";
}
const finish = (g, n, ROOMS, plan, lit = ROOMS.map((r) => r.name), extra = {}) => ({ MAP: g.map((r) => r.join("")), ROOMS, STRUCTURES: [], LIT_ROOMS: lit, CHEST_CONTENTS: {}, ITEMS: [], OX: 0, WOOD: null, floor: n, tier: tierOf(n), plan, ...extra });

// ---------- the halls that change when you aren't looking ----------
// You wake in a small room. North of it, a gallery with no other way out. Walk into it, and while your back is to the
// door, the tower quietly swaps the gallery for an identical one built somewhere else (and moves you with it, the
// camera too, so nothing on screen changes): turn round and the door you came through opens onto a long hallway
// that was never there. At the end of it, rooms; one more dead end; and when you turn round in that one, the door
// behind you opens onto the room you woke in, and the stairs are where you woke.
//   plan.shifts: [{ x0, y0, x1, y1, watch: [x, y], away, dx, dy }] — while you're in the box, more than `away` tiles
//   from `watch` and facing away from it, you're moved by (dx, dy). Once each.
export function shiftFloor(n) {
  const g = blank(66, 80);
  const A = [4, 44, 12, 52], B = [3, 28, 13, 38], BX = 34, D = [54, 63, 62, 71], DY = -50, AX = 37, AY = -31;
  room(g, ...A); g[50][8] = "P";
  g[43][8] = "."; for (let y = 40; y <= 42; y++) g[y][8] = "."; // the short corridor north to the gallery
  for (const ox of [0, BX]) { // the gallery, and its twin
    room(g, B[0] + ox, B[1], B[2] + ox, B[3], { pillars: 3 });
    for (let x = 4; x <= 12; x++) if (x !== 8) g[28][x + ox] = "b"; // shelves along the north wall
    g[39][8 + ox] = ".";
  }
  for (let y = 40; y <= 60; y++) { g[y][42] = "."; if ((y - 40) % 4 === 2) { g[y][41] = "T"; g[y][43] = "T"; } } // the long hallway (only behind the twin)
  // the Crossing: no way on, and every torch burning. Put them all out (Disenchant unmakes his green fire) and the dark
  // takes you: when the lights come back you're in the quiet room, which was never joined to anything
  room(g, 36, 62, 48, 72); g[61][42] = ".";
  for (let y = 61; y <= 73; y++) for (let x = 35; x <= 49; x++) if (g[y][x] === "T") g[y][x] = "#";
  const crossT = [[38, 61], [46, 61], [35, 66], [49, 68], [39, 73], [45, 73]]; for (const [x, y] of crossT) g[y][x] = "T";
  g[66][39] = "s"; g[69][45] = "s"; g[71][42] = "h"; g[72][37] = "U"; g[63][47] = "p";
  for (const oy of [0, DY]) { room(g, D[0], D[1] + oy, D[2], D[3] + oy); for (let y = 63; y <= 71; y++) g[y + oy][58] = "r"; g[67 + oy][53] = "."; }
  // the room you woke in, again, east of everything else; the stairs where you woke
  room(g, A[0] + AX, A[1] + AY, A[2] + AX, A[3] + AY); g[50 + AY][8 + AX] = "X";
  g[17][50] = "."; g[17][51] = "."; g[17][52] = ".";
  const R = (name, x0, y0, x1, y1, sx, sy) => ({ name, x0, y0, x1, y1, spawn: [sx + 0.5, sy + 0.5] });
  const ROOMS = [R("The Room You Woke In", ...A, 8, 49), R("The Gallery", ...B, 8, 37), R("The Gallery", B[0] + BX, B[1], B[2] + BX, B[3], 42, 37),
    R("The Long Way Back", 42, 40, 42, 60, 42, 41), { ...R("The Crossing", 36, 62, 48, 72, 42, 63), hint: "No way on, and every torch burning. Green fire: his fire. Disenchant unmakes his magic (5, then F)." }, R("The Quiet Room", ...D, 55, 67), R("The Quiet Room", D[0], D[1] + DY, D[2], D[3] + DY, 55, 17),
    R("The Room You Woke In", A[0] + AX, A[1] + AY, A[2] + AX, A[3] + AY, 48, 17)];
  const plan = { shifts: [
    { x0: B[0], y0: B[1], x1: B[2], y1: B[3], watch: [8.5, 39.5], away: 3, dx: BX, dy: 0, kind: "gallery" },
    { x0: D[0], y0: D[1], x1: D[2], y1: D[3], watch: [53.5, 67.5], away: 3, dx: 0, dy: DY, kind: "quiet" },
  ], snuff: { x0: 36, y0: 62, x1: 48, y1: 72, torches: crossT.map(([x, y]) => `${x},${y}`), to: [58, 67], face: 0, kind: "crossing" } };
  return finish(g, n, ROOMS, plan);
}

// ---------- the stair that goes up forever ----------
// A two-wide stair climbs north out of a little room, between walls at first, then out over nothing: a black void on
// both sides. However long you climb, it's the same few flights (the tower moves you back one flight, and down, each
// time you cross the same step, the camera too). The only way on is off: step off the side into the dark, and you land,
// softly, on the floor of the void, where the stairs out are.
//   plan.loopStair (as in addEndlessStair, with no limit), plan.softFall, plan.wallH, plan.fogK
export function stairFloor(n) {
  // A real stair: 0.6 up for every tile along (four steps to a tile), a landing every fourth tile. Everything you can
  // see from it repeats exactly from one flight to the next (the steps are floating slabs with their own texture, a lamp
  // on a post at each landing, nothing lit far off), so when the tower moves you back a flight, and down, nothing
  // changes on screen. Under it, black, and the floor of the void far below.
  const W = 40, H = 80, g = blank(W, H), PER = 4, DH = 1.8, FL = 16, yb = 68, cx = 19;
  room(g, 14, 70, 25, 76); g[74][19] = "P";
  for (let y = 4; y <= 69; y++) { g[y][cx] = "."; g[y][cx + 1] = "."; } // the stair's own cells
  // the void, either side of the upper stair (its floor is drawn as nothing); no torches out there: nothing to see
  for (let y = 5; y <= 55; y++) for (let x = 6; x <= 33; x++) if (x !== cx && x !== cx + 1) g[y][x] = "Z";
  g[28][9] = "X"; g[29][10] = "Z"; // the stairs out, on the floor of the void
  g[36][11] = "h"; g[22][27] = "h"; g[44][28] = "h";
  const STRUCTURES = [], lamps = [];
  for (let i = 0; i < FL; i++) {
    const edge = yb - PER * i;
    for (const x of [cx, cx + 1]) {
      STRUCTURES.push({ kind: "stair", float: true, from: DH * i, to: DH * (i + 1), dir: "n", edge, cells: [[x, edge - 1], [x, edge - 2], [x, edge - 3]] });
      STRUCTURES.push({ kind: "block", float: true, h: DH * (i + 1), cells: [[x, edge - PER]] });
    }
    lamps.push([cx - 0.06, edge - PER + 0.5, DH * (i + 1)], [cx + 2.06, edge - PER + 0.5, DH * (i + 1)]); // a lamp each side of the landing
  }
  const ROOMS = [
    { name: "The Foot of the Stair", x0: 14, y0: 70, x1: 25, y1: 76, spawn: [19.5, 73.5] },
    { name: "The Stair", x0: cx, y0: 4, x1: cx + 1, y1: 69, spawn: [cx + 0.5, 68.5], stairs: true },
    { name: "Under the Stair", x0: 6, y0: 5, x1: 33, y1: 55, spawn: [cx - 2.5, 40.5] },
  ];
  // the loop: after the seventh flight (well out over the void, 12.6 up) back one flight and down 1.8
  const plan = { loopStair: { x0: cx, x1: cx + 2, trigY: yb - PER * 7 + 0.5, back: PER, dh: DH, max: Infinity, yb, top: 4 }, softFall: true, wallH: 32, fogK: 1.6, void: true, haze: 0x07040e, bright: 3.2, stairLamps: lamps, beacon: true };
  return { ...finish(g, n, ROOMS, plan), STRUCTURES };
}

// ---------- the hall of mirrors ----------
// A mirror maze, seen through your own eyes: narrow corridors walled with tall mirrors in dark iron frames, a few
// torches, and you in every one of them, the maze multiplied in the glass. No door, no stairs. One reflection is
// wrong: it's a beat late, and now and then it stops copying you and turns to look at you. That mirror was a doorway:
// strike it (the staff, or any spell) and it shatters, and the way on is behind it. Any other mirror only cracks.
// (mirrors3d.js draws the glass and the reflections; strikeMirror in game.js is the rule.)
//   plan.mirror: { panels, door, broken, cracks, candles }
//     panels: { "x,y,nx,ny": 1 } every mirror: the face of wall cell (x, y) that looks into the maze along (nx, ny)
//     door: [x, y, nx, ny] the wrong one, at the end of a dead end on the maze's edge. Its cell is "O" (solid, and not
//       drawn as a wall: mirrors3d draws the doorway), with a short passage behind it to the room with the stairs
//     cracks: { panel key: [[across, up], ...] } where each mirror has been struck
//     candles: [[x, y, nx, ny]] a few candles on the floor of cell (x, y), against the mirror along (nx, ny)
export function mirrorFloor(n, seed = 1) {
  const r = rng(seed + 11), CW = 8, CH = 7, M = 7; // maze cells across and down; the margin round it (room for the way on)
  const W = CW * 2 + 1 + M * 2, H = CH * 2 + 1 + M * 2, g = blank(W, H);
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const tile = (cx, cy) => [M + 1 + cx * 2, M + 1 + cy * 2];
  const inMaze = (cx, cy) => cx >= 0 && cy >= 0 && cx < CW && cy < CH;
  const exits = (cx, cy) => { const [x, y] = tile(cx, cy); return D4.filter(([dx, dy]) => g[y + dy][x + dx] === "."); };
  const pick = (a) => a[Math.floor(r() * a.length)];
  // a maze carved depth-first from the middle (corridors and walls one tile thick)...
  const start = [CW >> 1, CH >> 1], seen = new Set([start.join()]), stack = [start];
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) { const [x, y] = tile(cx, cy); g[y][x] = "."; }
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next = D4.filter(([dx, dy]) => inMaze(cx + dx, cy + dy) && !seen.has(`${cx + dx},${cy + dy}`));
    if (!next.length) { stack.pop(); continue; }
    const [dx, dy] = pick(next), [x, y] = tile(cx, cy);
    g[y + dy][x + dx] = "."; seen.add(`${cx + dx},${cy + dy}`); stack.push([cx + dx, cy + dy]);
  }
  // how far each cell is from where you wake
  const bfs = (() => { const d = new Map([[start.join(), 0]]), q = [start];
    while (q.length) { const [cx, cy] = q.shift(); for (const [dx, dy] of exits(cx, cy)) { const k = `${cx + dx},${cy + dy}`; if (!d.has(k)) { d.set(k, d.get(`${cx},${cy}`) + 1); q.push([cx + dx, cy + dy]); } } }
    return d; });
  let dist = bfs(), far = Math.max(...dist.values());
  const cells = [];
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) cells.push([cx, cy]);
  // the wrong mirror: the end of a dead end on the maze's edge, well away from where you wake (failing that, any far edge)
  const outs = (cx, cy) => D4.filter(([dx, dy]) => !inMaze(cx + dx, cy + dy));
  let cand = [];
  for (const k of [0.5, 0.3, 0.1]) {
    for (const [cx, cy] of cells) { const ex = exits(cx, cy); if (dist.get(`${cx},${cy}`) >= far * k && ex.length === 1) for (const [ox, oy] of outs(cx, cy)) if (ex[0][0] === -ox && ex[0][1] === -oy) cand.push([cx, cy, ox, oy]); }
    if (cand.length) break;
  }
  // none: make one, shutting a far edge cell off from all but the cell inside it (if the maze stays in one piece)
  if (!cand.length) find: for (const [cx, cy] of cells) if (dist.get(`${cx},${cy}`) >= far * 0.3) for (const [ox, oy] of outs(cx, cy)) {
    if (!inMaze(cx - ox, cy - oy)) continue;
    const [x, y] = tile(cx, cy), was = D4.map(([dx, dy]) => g[y + dy][x + dx]);
    for (const [dx, dy] of D4) if (inMaze(cx + dx, cy + dy)) g[y + dy][x + dx] = dx === -ox && dy === -oy ? "." : "#";
    if (bfs().size === CW * CH) { cand.push([cx, cy, ox, oy]); break find; }
    D4.forEach(([dx, dy], i) => { g[y + dy][x + dx] = was[i]; });
  }
  if (!cand.length) for (const [cx, cy] of cells) for (const [ox, oy] of outs(cx, cy)) cand.push([cx, cy, ox, oy]); // (never seen)
  const [dcx, dcy, ox, oy] = pick(cand), [tx, ty] = tile(dcx, dcy), isDoorEnd = (cx, cy) => cx === dcx && cy === dcy;
  // ...then about half the other dead ends knocked through, so it loops and you lose your way
  for (const [cx, cy] of cells) {
    const ex = exits(cx, cy); if (ex.length !== 1 || isDoorEnd(cx, cy) || r() < 0.45) continue;
    const shut = D4.filter(([dx, dy]) => inMaze(cx + dx, cy + dy) && !isDoorEnd(cx + dx, cy + dy) && !ex.some(([ax, ay]) => ax === dx && ay === dy));
    if (!shut.length) continue;
    const [dx, dy] = pick(shut), [x, y] = tile(cx, cy); g[y + dy][x + dx] = ".";
  }
  dist = bfs(); far = Math.max(...dist.values());
  // behind it: the doorway, two steps of passage, and a little room with the stairs (far enough back that the stairs'
  // glow doesn't reach the maze through the wall)
  const along = (k, side = 0) => [tx + ox * k + (oy ? side : 0), ty + oy * k + (ox ? side : 0)];
  { const [x, y] = along(1); g[y][x] = "O"; }
  for (const k of [2, 3]) { const [x, y] = along(k); g[y][x] = "."; }
  for (let k = 4; k <= 6; k++) for (const sd of [-1, 0, 1]) { const [x, y] = along(k, sd); g[y][x] = "."; }
  { const [x, y] = along(5); g[y][x] = "X"; }
  // a few torches, spread out, each on a wall with one face to the maze (its face is stone, not glass)
  const x0 = M, y0 = M, x1 = M + CW * 2, y1 = M + CH * 2;
  const inRect = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const openAt = (x, y) => inRect(x, y) && ".PhX".includes(g[y][x]);
  const walls = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y][x] === "#" && D4.filter(([dx, dy]) => openAt(x + dx, y + dy)).length === 1) walls.push([x, y]);
  const torches = [];
  for (let i = walls.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [walls[i], walls[j]] = [walls[j], walls[i]]; }
  for (const [x, y] of walls) if (torches.length < 8 && torches.every(([a, b]) => Math.hypot(a - x, b - y) >= 6)) torches.push([x, y]);
  for (const [x, y] of torches) g[y][x] = "T";
  // you wake in the middle; two hollows drift through the far parts
  { const [x, y] = tile(...start); g[y][x] = "P"; }
  const farCells = cells.filter(([cx, cy]) => dist.get(`${cx},${cy}`) >= far * 0.6 && !isDoorEnd(cx, cy));
  for (let i = 0; i < 2 && farCells.length; i++) { const [cx, cy] = farCells.splice(Math.floor(r() * farCells.length), 1)[0], [x, y] = tile(cx, cy); g[y][x] = "h"; }
  // candles at the ends of a few dead ends (any of them: the wrong one is no likelier to have them)
  const ends = cells.filter(([cx, cy]) => exits(cx, cy).length === 1 && !(cx === start[0] && cy === start[1]));
  const candles = [];
  for (let i = 0; i < 4 && ends.length; i++) { const [cx, cy] = ends.splice(Math.floor(r() * ends.length), 1)[0], [ex, ey] = exits(cx, cy)[0], [x, y] = tile(cx, cy); candles.push([x, y, -ex || 0, -ey || 0]); }
  // every face of a wall (or the doorway) that looks into the maze is a mirror, except where a torch hangs
  const panels = {};
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ("#O".includes(g[y][x])) for (const [dx, dy] of D4) if (openAt(x + dx, y + dy)) panels[`${x},${y},${dx},${dy}`] = 1;
  const [sx, sy] = tile(...start);
  const ROOMS = [{ name: "The Hall of Mirrors", x0: 1, y0: 1, x1: W - 2, y1: H - 2, spawn: [sx + 0.5, sy + 0.5] }];
  const [dx, dy] = along(1);
  return finish(g, n, ROOMS, { mirror: { panels, door: [dx, dy, -ox || 0, -oy || 0], broken: false, cracks: {}, candles }, fogK: 1.1 });
}

// ---------- the chasms ----------
// A floor for learning Levitate. Five halls going north, each cut across by a chasm too wide to jump and too deep to see
// the bottom of. The first is short. The second is long, and the stones of a walkway lie scattered far down in it:
// Levitate (cast near it) lifts them into place for a while, and you walk across. The third is dark, with a torch on a
// pillar standing up out of the middle of the drop: light it, then float over. The last is the long fall, too far for
// one Levitate, with an island halfway where you can land and let your mana come back (or cast again in the air). Run
// out of Levitate over the drop (or walk off the edge) and you fall a whole floor down, and climb back up from there.
//   "_" in the map is chasm. Nothing stops you walking off the edge (the dead won't follow), and if you go in (or your
//   Levitate runs out over it) you fall a whole floor, onto a castle floor made fresh, and climb back up from there
//   (game.js p.pit, makeFloor's opts.fallen). plan.chasm: { depth } for the views
export function chasmFloor(n, player) {
  const W = 44, H = 112, g = blank(W, H), cx = 21;
  const drop = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = "_"; };
  const halls = [], hall = (y0, y1) => halls.push([y0, y1]); // a short corridor north (carved last, so no room's torches land in it)
  const R = (name, x0, y0, x1, y1, sx, sy, extra = {}) => ({ name, x0, y0, x1, y1, spawn: [sx + 0.5, sy + 0.5], ...extra });
  const ROOMS = [], STRUCTURES = [], ITEMS = [], CHEST_CONTENTS = {};
  // the brink: where you arrive (and a Scroll of Levitate, if you came without it)
  room(g, 16, 100, 26, 106); g[104][cx] = "P";
  if (!player?.elements?.includes("levitate")) ITEMS.push({ type: "scroll", spell: "levitate", x: cx + 0.5, y: 101.5 });
  hall(96, 99);
  ROOMS.push(R("The Brink", 16, 100, 26, 106, cx, 103));
  // the first gap: three deep, wall to wall
  room(g, 14, 84, 28, 95); drop(14, 88, 28, 90);
  hall(80, 83);
  ROOMS.push(R("The First Gap", 14, 84, 28, 95, cx, 93, { hint: "Too far to jump, and too deep to see the bottom: fall in and you'll be climbing again from the floor below. Cast Levitate on yourself at the edge, and float over before it wears off." }));
  // the fallen bridge: fourteen deep; a walkway's stones lie far down in it, and Levitate lifts them (for seven seconds)
  room(g, 12, 60, 30, 79); drop(12, 63, 30, 76);
  const walk = []; for (let y = 63; y <= 76; y++) walk.push([cx, y], [cx + 1, y]);
  STRUCTURES.push({ kind: "bridge", view: "lev", h: 0, raise: 9, cells: walk }); // (held up nine seconds: time to walk it)
  g[61][14] = "h"; g[61][28] = "u";
  hall(56, 59);
  ROOMS.push(R("The Fallen Bridge", 12, 60, 30, 79, cx, 78, { hint: "Too far even to float. Far below, the stones of a walkway, scattered. Something could lift them." }));
  // the wide dark: no light but what you bring, and a torch on a pillar out over the drop
  room(g, 10, 38, 32, 55); drop(10, 42, 32, 51); g[46][cx] = "T";
  ITEMS.push({ type: "potion", x: cx + 6.5, y: 45.5 }); // floating out over the drop
  g[39][14] = "s"; g[39][29] = "U";
  hall(34, 37);
  ROOMS.push(R("The Wide Dark", 10, 38, 32, 55, cx, 54, { hint: "Out over the drop, a torch on a pillar, unlit. Light it, and see where you're going." }));
  // the long fall: twenty-one deep, an island halfway; the stairs on the far side
  room(g, 8, 3, 34, 33); drop(8, 9, 34, 29);
  for (let y = 18; y <= 20; y++) for (let x = cx - 1; x <= cx + 1; x++) g[y][x] = ".";
  g[19][cx - 1] = "h"; g[19][cx + 1] = "h";
  g[5][cx] = "X"; g[6][12] = "s"; g[4][30] = "C"; CHEST_CONTENTS[`30,4`] = "gear";
  ROOMS.push(R("The Long Fall", 8, 3, 34, 33, cx, 32, { hint: "Too far for one Levitate. The island halfway will hold you while your mana comes back." }));
  for (const [y0, y1] of halls) for (let y = y0; y <= y1; y++) g[y][cx] = ".";
  const lit = ["The Brink", "The First Gap", "The Fallen Bridge", "The Long Fall"];
  return finish(g, n, ROOMS, { chasm: { depth: 16 }, wallH: 5.2, haze: 0x0c0915, bright: 1.6 }, lit, { STRUCTURES, ITEMS, CHEST_CONTENTS });
}

// ---------- the narrowing ----------
// A maze in a block of solid tower. You come in from a quiet antechamber through a portcullis; a few steps inside, it
// drops behind you and the walls begin to close: the corridors narrow, the ceiling comes down, stone grinds and dust
// falls, slowly at first and then not slowly. Get through to the hall on the far side before they meet. A dead end
// costs you the time it takes to come back out of it. Torches burn at the turns, and every flame in the maze leans the
// same way: with the draught, toward the way out (the only air comes from there). Caught, you're crushed (a heart),
// and wake in the antechamber with the walls drawing back. It's the same maze next time.
//   plan.narrow: { x0, y0, x1, y1 (the maze), gateIn, gateOut, start, dur (seconds to get through), exitY }
//   plan.draft: { "x,y,dx,dy": [fx, fy] } the way the flame on the face (dx, dy) of the torch at (x, y) leans
export function narrowFloor(n, seed = 1) {
  const CW = 7, CH = 8, MW = CW * 2 + 1, MH = CH * 2 + 1, ox = 6, oy = 14;
  const W = ox * 2 + MW, H = oy + MH + 14;
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const inMaze = (cx, cy) => cx >= 0 && cy >= 0 && cx < CW && cy < CH;
  const tile = (cx, cy) => [ox + 1 + cx * 2, oy + 1 + cy * 2];
  const entry = [CW >> 1, CH - 1];
  // carve a maze (a growing tree: half newest, half random, so it branches often), and keep the one whose way through
  // is a good length with plenty of turnings on it
  let best = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const r = rng(seed * 31 + attempt * 977 + 5), g = blank(W, H);
    for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) { const [x, y] = tile(cx, cy); g[y][x] = "."; }
    const seen = new Set([entry.join()]), live = [entry];
    while (live.length) {
      const i = r() < 0.5 ? live.length - 1 : Math.floor(r() * live.length), [cx, cy] = live[i];
      const next = D4.filter(([dx, dy]) => inMaze(cx + dx, cy + dy) && !seen.has(`${cx + dx},${cy + dy}`));
      if (!next.length) { live.splice(i, 1); continue; }
      const [dx, dy] = next[Math.floor(r() * next.length)], [x, y] = tile(cx, cy);
      g[y + dy][x + dx] = "."; seen.add(`${cx + dx},${cy + dy}`); live.push([cx + dx, cy + dy]);
    }
    // the way out: the top-row cell furthest along the maze from the way in
    const dist = new Map([[entry.join(), 0]]), q = [entry], prev = new Map();
    while (q.length) { const [cx, cy] = q.shift(), [x, y] = tile(cx, cy);
      for (const [dx, dy] of D4) { const k = `${cx + dx},${cy + dy}`; if (!inMaze(cx + dx, cy + dy) || g[y + dy][x + dx] !== "." || dist.has(k)) continue; dist.set(k, dist.get(`${cx},${cy}`) + 1); prev.set(k, [cx, cy]); q.push([cx + dx, cy + dy]); } }
    let exit = null; for (let cx = 0; cx < CW; cx++) { const d = dist.get(`${cx},0`); if (exit === null || d > dist.get(`${exit},0`)) exit = cx; }
    const path = []; for (let c = [exit, 0]; c; c = prev.get(c.join())) path.push(c);
    const exits = (cx, cy) => { const [x, y] = tile(cx, cy); return D4.filter(([dx, dy]) => g[y + dy][x + dx] === "."); };
    const turnings = path.filter(([cx, cy]) => exits(cx, cy).length >= 3).length;
    const score = (path.length >= 14 && path.length <= 22 ? 0 : 50) + Math.abs(path.length - 18) - turnings * 2;
    if (!best || score < best.score) best = { g, path, exit, score };
    if (score <= -8) break;
  }
  const { g, path, exit } = best;
  const [ex, ey] = tile(...entry), [xx, xy] = tile(exit, 0);
  // the antechamber south of the maze, the hall with the stairs north of it, a portcullis at each end
  room(g, ex - 4, ey + 3, ex + 4, ey + 9); const start = [ex, ey + 5]; g[ey + 7][ex] = "P";
  room(g, xx - 5, xy - 10, xx + 5, xy - 3); g[xy - 7][xx] = "X";
  g[ey + 1][ex] = "G"; g[ey + 2][ex] = "."; g[xy - 1][xx] = "G"; g[xy - 2][xx] = "."; // (after the rooms, so their torches don't block the way)
  // the draught: how far every open tile of the maze is from the way out, so each flame can lean toward it
  const far = new Map(), fq = [[xx, xy - 1]]; far.set(`${xx},${xy - 1}`, 0);
  const openT = (x, y) => x > ox && x < ox + MW - 1 && y > oy && y < oy + MH - 1 && g[y][x] === ".";
  while (fq.length) { const [x, y] = fq.shift(); for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy, k = `${nx},${ny}`; if (far.has(k) || !(openT(nx, ny) || (nx === ex && ny === ey + 1))) continue; far.set(k, far.get(`${x},${y}`) + 1); fq.push([nx, ny]); } }
  const flow = (x, y) => { let bestD = null, d0 = far.get(`${x},${y}`); for (const [dx, dy] of D4) { const d = far.get(`${x + dx},${y + dy}`); if (d !== undefined && d < d0 && (!bestD || d < bestD[2])) bestD = [dx, dy, d]; } return bestD ? [bestD[0], bestD[1]] : [0, -1]; };
  // torches: a sconce at every turning (where you have to choose), on its one blank wall, facing into the turning (so
  // you see the flame lean across, toward the right way). Only that face burns: plan.torchFace
  const torches = new Map();
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
    const [x, y] = tile(cx, cy), open = D4.filter(([dx, dy]) => g[y + dy][x + dx] === ".");
    if (open.length < 3) continue;
    const shut = D4.filter(([dx, dy]) => g[y + dy][x + dx] === "#");
    if (!shut.length) continue;
    const [dx, dy] = shut[0], k = `${x + dx},${y + dy}`;
    if (!torches.has(k)) torches.set(k, [-dx, -dy]);
  }
  for (const k of torches.keys()) { const [x, y] = k.split(",").map(Number); g[y][x] = "T"; }
  const draft = {}, torchFace = {};
  for (const [k, [dx, dy]] of torches) { const [x, y] = k.split(",").map(Number); torchFace[k] = [dx, dy]; draft[`${x},${y},${dx},${dy}`] = flow(x + dx, y + dy); }
  const pathTiles = path.length * 2 + 2, dur = Math.max(42, Math.round(pathTiles / 2.56 * 2.6));
  const ante = [ex - 4, ey + 3, ex + 4, ey + 9], hallR = [xx - 5, xy - 10, xx + 5, xy - 3];
  const ROOMS = [
    { name: "The Antechamber", x0: ante[0], y0: ante[1], x1: ante[2], y1: ante[3], spawn: [start[0] + 0.5, start[1] + 0.5] },
    { name: "The Narrowing", x0: ox + 1, y0: oy + 1, x1: ox + MW - 2, y1: oy + MH - 2, spawn: [start[0] + 0.5, start[1] + 0.5] }, // (fall in here and you wake in the antechamber)
    { name: "The Far Hall", x0: hallR[0], y0: hallR[1], x1: hallR[2], y1: hallR[3], spawn: [xx + 0.5, xy - 4.5] },
  ];
  const plan = { narrow: { x0: ox + 1, y0: oy + 1, x1: ox + MW - 2, y1: oy + MH - 2, gateIn: [ex, ey + 1], gateOut: [xx, xy - 1], start, dur, exitY: xy - 1.5, path: path.length }, draft, torchFace, sconce: true, torchLight: 3.4 };
  return finish(g, n, ROOMS, plan);
}
