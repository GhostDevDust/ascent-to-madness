// Level 1: the road up to the castle, then the castle's lower halls.
// The map is two blocks side by side: the moonlit grounds outside (OX columns on the west), then the castle.
//
// Outside:
// ,  grass / dirt   =  the old cobbled road   ^  dead wood (a thicket you can't get through)
// t  a dead tree    +  gravestone             f  iron graveyard fence     L  lamp post (green flame, always lit)
// O  tower base (the castle's gate towers)
// w  the lost wood (walkable)    k  a tree of the lost wood   (both generated: a pattern that repeats every 6 tiles
//    and looks the same turned a quarter turn, so the game can move you through it without you seeing a seam)
//
// Inside the castle:
// #  wall          T  wall with a torch    |  pillar          b  bookshelf      ~  slime pit (a bog outside)
// .  floor         r  carpet               D  locked iron door (needs the key)   G  portcullis (shuts for the boss)
// S  cracked wall (a rune shows on it in first person; break it)                 H  hidden alcove floor
// F  ember tome in the hidden alcove (fireball upgrade)       C  chest (runed staff: melee upgrade)
// P  start   h  hollow   s  skeleton   W  Vorthrax the Gloom Wyrm (dragon boss, drops the key)
// p  potion  u  urn      U  urn with a potion inside          X  stairs out
// B  iron bars, raised while the pressure plate (o) is held down     e  scroll of Enchant (in a hidden passage)
// g  gargoyle on a tall perch (only reachable by looking up in first person)
// x  spider (hangs from the ceiling)   m  slime (splits in two)
// v  scroll of Levitate   l  scroll of Lightning   q  potion floating over the slime (freeze it, or levitate)
// The map: the lost wood (LW columns), the clearing in front of the castle (24 columns), the castle, more wood (RW).
// OY rows of wood above and below everything: the wood surrounds the castle on every side, and the margin is wide
// enough that you always pass through the deep wood (where the loop takes over) long before the edge of the map.
export const LW = 36, OY = 23, RW = 23;
export const OX = LW + 24; // the castle's west wall is at this column; everything west of it is outdoors

// The lost wood: one 6x6 tile of trees, symmetric under quarter turns about its centre (3,3), repeated forever.
// Four trees per tile, leaving crooked two-tile lanes between them in both directions.
const WOOD_TILE = [
  "....A.",
  "A.....",
  "......",
  "......",
  ".....A",
  ".A....",
];
export const WOOD = { P: 6, C: 3, tile: WOOD_TILE, deep: 11, box: { x0: 12, x1: 24, y0: 30, y1: 56 } };
const wood = (x, y) => (WOOD_TILE[((y % 6) + 6) % 6][((x % 6) + 6) % 6] === "." ? "w" : "k");

const OUTSIDE = [
  ...Array(11).fill("^^^^^^^^^^^^^^^^^^^^^^^^"),
  "^^^^^^^^^^^^^^^^^^,,,^^^",
  "^^^^^^^^^^^^^,,,,t,,,,,^",
  "^^^^^^^^^,,,,,,,,,,,,,,^",
  "^^^^^^^,,fffffffff,,,t,^",
  "^^^^^^,,,f+,+,+,+f,,,,,^",
  "^^^^^,t,,f,,,s,,,f,,,,,,",
  "^^^^^,,,,f+,+,+,+f,,,,,,",
  "^^^^,,,,,f,,,,,,,f,,,OOO",
  "^^^^,,t,,fff,,,fff,L,OOO",
  "^^^,,,,,L,,,,,,,,,,,,,,,",
  "^^^,,===================",
  "^^^,P,,,,,,,,,,,L,,,,,,,",
  "^^,,,,,,,,,,,,,,,,,,,OOO",
  "^^,t,,,,,,,,,,,,,,,h,OOO",
  "^^^,,,,,,~~~~,,,,,,t,,,^",
  "^^^,,,,,~~q~~,,,,,,,,,^^",
  "^^^^,,t,,~~~~,,,h,,,,^^^",
  "^^^^^,,,,,,,,,,,,,,,^^^^",
  "^^^^^^,,,,,t,,,,,,^^^^^^",
  "^^^^^^^^,,,,,,,,^^^^^^^^",
  "^^^^^^^^^^^,,,^^^^^^^^^^",
  ...Array(8).fill("^^^^^^^^^^^^^^^^^^^^^^^^"),
];

const CASTLE = [
  "######################################",
  "############T#####T###T######T####T###",
  "##########.....#l........###........##",
  "##########.C...K......x..###.....X..##",
  "##########.....T.bbb.bbb.SF#..rrr...##",
  "##########...u.#....s....###..rrr...##",
  "################..x......###..rrr...##",
  "###T####T###T###.bbb.bbb.T#####.######",
  "##v...........##.......h.####T#D#T####",
  "##......h................##U........##",
  "##..|..~~~.|..#############...rrr...##",
  "#T.....~~~....#############.|.rrr.|.##",
  "##.....~q~...hT############...rWr...##",
  "##..|..~~~.|.m############T...rrr...T#",
  "##.......m....#############...rrr...##",
  "##....h.......#############.|.rrr.|.##",
  "#####.######.#####T###T####...rrr...##",
  "#####.######.###u..BCB..U#T...rrr...T#",
  "###T#.#T####.###....B.s..T#...rrr...##",
  "##u......###.###..s......j#.|.rrr.|.##",
  "##.......###......|...|..##...rrr...##",
  "..........######..........G...rrr...##", // the castle gate: the road runs in through the west wall here
  "#T.......T######.........##........p##",
  "##.......######T.o..s....#############",
  "##u.....U#######u.......u#############",
  "#####S################J###############",
  "#####H###############p.###############",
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

// the old thicket around the clearing opens into the lost wood; two corner towers stand at the ends of the castle's west face
const H = CASTLE.length + OY * 2, CW = CASTLE[0].length;
const cornerTower = (oy, ox) => (oy >= 3 && oy <= 5 || oy >= 34 && oy <= 36) && ox >= 22;
export const MAP = Array.from({ length: H }, (_, y) => {
  const oy = y - OY, inside = oy >= 0 && oy < CASTLE.length;
  let row = "";
  for (let x = 0; x < OX + CW + RW; x++) {
    if (x < LW || x >= OX + CW || !inside) { row += wood(x, y); continue; }
    if (x >= OX) { row += CASTLE[oy][x - OX]; continue; }
    const c = OUTSIDE[oy][x - LW];
    row += c !== "^" ? c : cornerTower(oy, x - LW) ? "O" : wood(x, y);
  }
  return row;
});

// Rooms: a name shown when you first walk in, and the spot you come back to if you fall there.
// Castle rooms are written in castle coordinates and shifted east by OX below.
const CASTLE_ROOMS = [
  { name: "The Crypt Gate", x0: 2, y0: 19, x1: 8, y1: 24, spawn: [5.5, 22.5] },
  { name: "Hall of Pillars", x0: 2, y0: 8, x1: 13, y1: 15, spawn: [5.5, 14.5] },
  { name: "The Reading Room", x0: 10, y0: 2, x1: 14, y1: 5, spawn: [12.5, 4.5], kind: "library" },
  { name: "The Silent Library", x0: 16, y0: 2, x1: 24, y1: 9, spawn: [16.5, 8.5], hint: "Dust and old books. The east wall looks… newer. A rune glows on it: cast Disenchant (pick it with 5, cast with F)." },
  { name: "The Ossuary", x0: 16, y0: 17, x1: 24, y1: 24, spawn: [16.5, 20.5], hint: "A chest sits caged behind bars. In the far corner, a worn stone plate…" },
  { name: "Chapel of Bones", x0: 27, y0: 9, x1: 35, y1: 22, spawn: [24.5, 21.5], boss: true },
  { name: "The Folded Stair", x0: 12, y0: 28, x1: 24, y1: 37, spawn: [12.5, 33.5], hint: "Two stairways that never quite meet. The stones of the walkways lie scattered below… something could lift them." },
  { name: "The Stair Vault", x0: 28, y0: 2, x1: 35, y1: 6, spawn: [31.5, 6.5] },
];
export const ROOMS = [
  { name: "The Graveyard Road", x0: 0, y0: 0, x1: OX - 1, y1: H - 1, spawn: [LW + 4.5, OY + 22.5], outdoor: true,
    hint: "The castle gate stands open to the east. Many have gone through it. The few who came back were never the same." },
  ...CASTLE_ROOMS.map((r) => ({ ...r, x0: r.x0 + OX, x1: r.x1 + OX, y0: r.y0 + OY, y1: r.y1 + OY, spawn: [r.spawn[0] + OX, r.spawn[1] + OY] })),
];

// Raised things with heights (in tiles; the walls are 3.6 tall). Cells not listed are floor at height 0.
//   block:  solid from the floor up to h; you can walk on top (ledges, the balcony, the gargoyle perches)
//   stair:  rises from `from` to `to` toward `dir`; `edge` is the low edge (the y of its bottom side)
//   bridge: a walkway at height h that only exists in one view: "hd" (with the camera turned to `yaw`) or "top"
const CASTLE_STRUCTURES = [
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
export const STRUCTURES = CASTLE_STRUCTURES.map((st) => ({ ...st, ...(st.edge !== undefined ? { edge: st.edge + OY } : {}), cells: st.cells.map(([x, y]) => [x + OX, y + OY]) }));
function rect(x0, y0, x1, y1) { const out = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]); return out; }

// What's inside each chest (others hold the runed staff)
export const CHEST_CONTENTS = { [`${13 + OX},${28 + OY}`]: "heart", [`${11 + OX},${3 + OY}`]: "heart" };

// Torches already burning when you arrive (the rest are dark until you light them)
export const LIT_ROOMS = ["The Crypt Gate", "The Stair Vault"];
