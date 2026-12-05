// Level 1: the castle's lower halls.
// #  wall          T  wall with a torch    |  pillar          b  bookshelf      ~  slime pit
// .  floor         r  carpet               D  locked iron door (needs the key)   G  portcullis (shuts for the boss)
// S  cracked wall (a rune shows on it in first person; break it)                 H  hidden alcove floor
// F  ember tome in the hidden alcove (fireball upgrade)       C  chest (runed staff: melee upgrade)
// P  start   h  hollow   s  skeleton   W  Vorthrax the Gloom Wyrm (dragon boss, drops the key)
// p  potion  u  urn      U  urn with a potion inside          X  stairs out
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
  "#####.######.###u...C...U#T...rrr...T#",
  "###T#.#T####.###......s..T#...rrr...##",
  "##u......###.###..s......##.|.rrr.|.##",
  "##.......###......|...|..##...rrr...##",
  "##.......#######..........G...rrr...##",
  "#T.......T######.........##........p##",
  "##...P...######T....s....#############",
  "##u.....U#######u.......u#############",
  "######################################",
  "######################################",
];

// Rooms: a name shown when you first walk in, and the spot you come back to if you fall there
export const ROOMS = [
  { name: "The Crypt Gate", x0: 2, y0: 19, x1: 8, y1: 24, spawn: [5.5, 22.5] },
  { name: "Hall of Pillars", x0: 2, y0: 8, x1: 13, y1: 15, spawn: [5.5, 14.5] },
  { name: "The Silent Library", x0: 16, y0: 2, x1: 24, y1: 9, spawn: [16.5, 8.5], hint: "Dust and old books. The east wall looks… newer. Look closer (3)." },
  { name: "The Ossuary", x0: 16, y0: 17, x1: 24, y1: 24, spawn: [16.5, 20.5] },
  { name: "Chapel of Bones", x0: 27, y0: 9, x1: 35, y1: 22, spawn: [24.5, 21.5], boss: true },
  { name: "The Stair Vault", x0: 28, y0: 2, x1: 35, y1: 6, spawn: [31.5, 6.5] },
];
