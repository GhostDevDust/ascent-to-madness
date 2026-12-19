// The tower's stranger floors (see madness.js for when they happen). Each takes or makes a level in the same shape
// as level1.js / floorgen.js and adds a `plan` the rules read:
//   plan.loopStair: the stair without end   plan.portals: doorways that go somewhere bigger
//   plan.mobius: the one-sided corridor     plan.winter: snow (the views draw it)
import * as LEVEL1 from "./level1.js";
import { generateFloor, tierOf } from "./floorgen.js";
import { rollMadness } from "./madness.js";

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
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, c = MAP[ny]?.[nx]; if (c === undefined || seen[ny * W + nx] || "#T|bCuU~^tfOLk+".includes(c)) continue; seen[ny * W + nx] = 1; q.push([nx, ny]); } }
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
export function makeFloor(n, player, demo = null, seed = (Math.random() * 1e9) | 0) {
  const mad = rollMadness(n, seed, demo);
  let level;
  if (mad.on.side) level = sideFloor(n, seed);
  else if (mad.on.winter) level = winterFloor(n);
  else if (mad.on.mobius) level = mobiusFloor(n, seed);
  else {
    level = generateFloor(n, player, seed);
    level.plan = {};
    if (mad.on.stairs) addEndlessStair(level, seed);
    if (mad.on.bigger) addShed(level, seed);
  }
  level.plan ||= {};
  level.mad = mad;
  return level;
}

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
