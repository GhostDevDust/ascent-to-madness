// Level 1: the castle's lower halls.
// #  wall          T  wall with a torch    |  pillar          b  bookshelf      ~  slime pit
// .  floor         r  carpet               D  locked iron door (needs the key)   G  portcullis (shuts for the boss)
// S  cracked wall (a rune shows on it in first person; break it)                 H  hidden alcove floor
// F  ember tome in the hidden alcove (fireball upgrade)       C  chest (runed staff: melee upgrade)
// P  start   h  hollow   s  skeleton   W  Vorthrax the Gloom Wyrm (dragon boss, drops the key)
// p  potion  u  urn      U  urn with a potion inside          X  stairs out
// B  iron bars, raised while the pressure plate (o) is held down     e  scroll of Enchant (in a hidden passage)
// g  gargoyle on a tall perch (only reachable by looking up in first person)
// v  scroll of Levitate   l  scroll of Lightning   q  potion floating over the slime (levitate to reach it)
export const MAP = [
  "######################################",
  "##################T###T######T####T###",
  "################l........###........##",
  "################.........###.....X..##",
  "###############T.bbb.bbb.SF#..rrr...##",
  "################....s....###..rrr...##",
  "################.........###..rrr...##",
  "###T####T###T###.bbb.bbb.T#####.######",
  "##v...........##.......h.####T#D#T####",
  "##......h................##U........##",
  "##..|..~~~.|..#############...rrr...##",
  "#T.....~~~....#############.|.rrr.|.##",
  "##.....~q~...hT############...rWr...##",
  "##..|..~~~.|..############T...rrr...T#",
  "##............#############...rrr...##",
  "##....h.......#############.|.rrr.|.##",
  "#####.######.#####T###T####...rrr...##",
  "#####.######.###u..BCB..U#T...rrr...T#",
  "###T#.#T####.###....B.s..T#...rrr...##",
  "##u......###.###..s......##.|.rrr.|.##",
  "##.......###......|...|..##...rrr...##",
  "##.......#######..........G...rrr...##",
  "#T.......T######.........##........p##",
  "##...P...######T.o..s....#############",
  "##u.....U#######u.......u#############",
  "#####S################################",
  "#####H################################",
  "#####H########T###T###T###############",
  "#####H######.C.....s.....#############",
  "####TH######.............#############",
  "#####H######.............#############",
  "#####e######.............#############",
  "#####H######.............#############",
  "#####HHHHHHH.............#############",
  "############.............T############",
  "############.............#############",
  "###########Tg..........g.#############",
  "############............U#############",
  "###############T#####T################",
  "######################################",
];

// Rooms: a name shown when you first walk in, and the spot you come back to if you fall there
export const ROOMS = [
  { name: "The Crypt Gate", x0: 2, y0: 19, x1: 8, y1: 24, spawn: [5.5, 22.5] },
  { name: "Hall of Pillars", x0: 2, y0: 8, x1: 13, y1: 15, spawn: [5.5, 14.5] },
  { name: "The Silent Library", x0: 16, y0: 2, x1: 24, y1: 9, spawn: [16.5, 8.5], hint: "Dust and old books. The east wall looks… newer. Look closer (3), then Disenchant (8)." },
  { name: "The Ossuary", x0: 16, y0: 17, x1: 24, y1: 24, spawn: [16.5, 20.5], hint: "A chest sits caged behind bars. In the far corner, a worn stone plate…" },
  { name: "Chapel of Bones", x0: 27, y0: 9, x1: 35, y1: 22, spawn: [24.5, 21.5], boss: true },
  { name: "The Folded Stair", x0: 12, y0: 28, x1: 24, y1: 37, spawn: [12.5, 33.5], hint: "Two stairways that never quite meet… Try each view (in HD-2D, swing the camera with Q / E), or lift the stones with Levitate." },
  { name: "The Stair Vault", x0: 28, y0: 2, x1: 35, y1: 6, spawn: [31.5, 6.5] },
];

// Raised things with heights (in tiles; the walls are 3.6 tall). Cells not listed are floor at height 0.
//   block:  solid from the floor up to h; you can walk on top (ledges, the balcony, the gargoyle perches)
//   stair:  rises from `from` to `to` toward `dir`; `edge` is the low edge (the y of its bottom side)
//   bridge: a walkway at height h that only exists in one view: "hd" (with the camera turned to `yaw`) or "top"
export const STRUCTURES = [
  { kind: "block", h: 2.4, cells: rect(12, 28, 24, 29), name: "balcony" },
  { kind: "stair", from: 0, to: 1.2, dir: "n", edge: 37, cells: [[16, 36], [16, 35], [16, 34]] },
  { kind: "block", h: 1.2, cells: [[16, 33]] },
  { kind: "bridge", h: 1.2, view: "hd", yaw: -Math.PI / 4, cells: [[17, 33], [18, 33], [19, 33]] },
  { kind: "block", h: 1.2, cells: rect(20, 32, 21, 33) },
  { kind: "bridge", h: 1.2, view: "top", cells: [[22, 32], [23, 32], [22, 33], [23, 33]] },
  { kind: "stair", from: 1.2, to: 2.4, dir: "n", edge: 33, cells: [[24, 32], [24, 31], [24, 30]] },
  { kind: "block", h: 2.2, cells: [[12, 36]], name: "perch" },
  { kind: "block", h: 2.2, cells: [[23, 36]], name: "perch" },
];
function rect(x0, y0, x1, y1) { const out = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]); return out; }

// What's inside each chest (others hold the runed staff)
export const CHEST_CONTENTS = { "13,28": "heart" };

// Torches already burning when you arrive (the rest are dark until you light them)
export const LIT_ROOMS = ["The Crypt Gate", "The Stair Vault"];
