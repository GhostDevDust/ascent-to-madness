// The castle's deeper floors, made fresh every time you go down: rooms of different kinds joined by corridors,
// dark rooms with torches to light, urns, chests, the odd secret behind a cracked wall, and the stairs down
// in the room furthest from where you arrive. The dead get stronger every 2-3 floors (see tierOf).
// Produces a level in the same shape as level1.js: { MAP, ROOMS, STRUCTURES, LIT_ROOMS, CHEST_CONTENTS, ITEMS, OX, floor, tier }.

// floor 1 is the handmade castle; tier goes up by one every 2 or 3 floors after that (3, 2, 3, 2…)
export const tierOf = (floor) => Math.floor((floor - 1) * 0.4);
// Morvane waits on this floor, in his throne room (the stairs down are behind him)
export const THRONE = 5;

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296);
}

const ADJ = ["Weeping", "Hollow", "Drowned", "Ashen", "Forgotten", "Bleak", "Mouldering", "Silent", "Bone", "Gloaming", "Rotting", "Starless", "Cinder", "Withered", "Sunken", "Grey"];
const NOUN = { hall: ["Hall", "Colonnade", "Nave"], library: ["Archive", "Scriptorium", "Stacks"], crypt: ["Crypt", "Ossuary", "Catacomb"], pit: ["Cistern", "Sump", "Mire"], chapel: ["Chapel", "Vestry", "Shrine"], plain: ["Cells", "Passage", "Chamber", "Vault", "Gallery"] };

export function generateFloor(floor, player, seed = (Math.random() * 1e9) | 0) {
  const r = rng(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = (arr) => arr[Math.floor(r() * arr.length)];
  const tier = tierOf(floor);
  const W = 48, H = 40;
  const g = Array.from({ length: H }, () => Array(W).fill("#"));
  const at = (x, y) => g[y]?.[x];
  const set = (x, y, c) => { if (y > 0 && y < H - 1 && x > 0 && x < W - 1) g[y][x] = c; };

  // ---- rooms: rectangles that don't touch
  const rooms = [];
  const throne = floor === THRONE; // Morvane's floor: room 1 is his throne room, big, and the stairs are in it
  for (let tries = 0; tries < 400 && rooms.length < 10; tries++) {
    const big = throne && rooms.length === 1;
    const w = big ? 15 : ri(5, 11), h = big ? 11 : ri(5, 8), x0 = ri(2, W - w - 2), y0 = ri(2, H - h - 2);
    const rm = { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 };
    if (rooms.some((o) => rm.x0 <= o.x1 + 3 && rm.x1 >= o.x0 - 3 && rm.y0 <= o.y1 + 3 && rm.y1 >= o.y0 - 3)) continue;
    rooms.push(rm);
  }
  for (const rm of rooms) { rm.cx = Math.floor((rm.x0 + rm.x1) / 2); rm.cy = Math.floor((rm.y0 + rm.y1) / 2); for (let y = rm.y0; y <= rm.y1; y++) for (let x = rm.x0; x <= rm.x1; x++) g[y][x] = "."; }

  // ---- which rooms join which: a spanning tree of nearest rooms, plus a couple of loops
  const edges = [], inTree = new Set([0]);
  while (inTree.size < rooms.length) {
    let best = null;
    for (const a of inTree) for (let b = 0; b < rooms.length; b++) {
      if (inTree.has(b)) continue;
      const d = Math.abs(rooms[a].cx - rooms[b].cx) + Math.abs(rooms[a].cy - rooms[b].cy);
      if (!best || d < best.d) best = { a, b, d };
    }
    edges.push([best.a, best.b]); inTree.add(best.b);
  }
  for (let k = 0; k < 2; k++) { const a = ri(0, rooms.length - 1), b = ri(0, rooms.length - 1); if (a !== b) edges.push([a, b]); }

  // ---- start and stairs: the stairs go in the room furthest (by the joins) from the start
  const start = 0, hops = rooms.map(() => Infinity); hops[start] = 0;
  for (let changed = true; changed;) { changed = false; for (const [a, b] of edges) { if (hops[a] + 1 < hops[b]) { hops[b] = hops[a] + 1; changed = true; } if (hops[b] + 1 < hops[a]) { hops[a] = hops[b] + 1; changed = true; } } }
  let stairs = 1; if (!throne) rooms.forEach((rm, i) => { if (i !== start && (hops[i] > hops[stairs] || (hops[i] === hops[stairs] && Math.abs(rm.cx - rooms[start].cx) > Math.abs(rooms[stairs].cx - rooms[start].cx)))) stairs = i; });

  // ---- what kind of room each one is, and what's in it
  const STRUCTURES = [], CHEST_CONTENTS = {}, ITEMS = [], names = new Set();
  const enemies = [];
  rooms.forEach((rm, i) => {
    const w = rm.x1 - rm.x0 + 1, h = rm.y1 - rm.y0 + 1;
    let kind = throne && i === stairs ? "throne" : i === start || i === stairs ? "plain" : pick(["hall", "library", "crypt", "pit", "chapel", "plain", "plain"]);
    if (kind === "hall" && (w < 7 || h < 6)) kind = "plain";
    if (kind === "pit" && (w < 7 || h < 6)) kind = "crypt";
    rm.kind = kind;
    let name; if (kind === "throne") name = "The Throne of Morvane"; else do { name = `The ${pick(ADJ)} ${pick(NOUN[kind])}`; } while (names.has(name)); names.add(name); rm.name = name;
    if (kind === "throne") { // two rows of pillars and a long carpet up to where he waits
      for (let y = rm.y0 + 2; y <= rm.y1 - 2; y += 3) { set(rm.x0 + 2, y, "|"); set(rm.x1 - 2, y, "|"); }
      for (let y = rm.y0; y <= rm.y1; y++) set(rm.cx, y, "r");
      enemies.push({ rm, type: "M", at: [rm.cx, rm.y0 + 2] });
      return;
    }
    if (kind === "hall") for (let y = rm.y0 + 1; y < rm.y1; y += 3) for (let x = rm.x0 + 1; x < rm.x1; x += 3) if (y > rm.y0 && x > rm.x0) set(x, y, "|");
    if (kind === "library") for (let y = rm.y0 + 1; y < rm.y1; y += 2) for (let x = rm.x0 + 1; x < rm.x1; x++) if ((x - rm.x0) % 4 !== 0) set(x, y, "b");
    if (kind === "chapel") for (let y = rm.y0; y <= rm.y1; y++) set(rm.cx, y, "r");
    if (kind === "pit") { // a slime pit with a walkway round it, sometimes a potion floating over it
      for (let y = rm.y0 + 2; y <= rm.y1 - 2; y++) for (let x = rm.x0 + 2; x <= rm.x1 - 2; x++) set(x, y, "~");
      if (r() < 0.6) set(rm.cx, rm.cy, "q");
    }
    if (kind === "crypt" || r() < 0.3) { // urns along the walls, one in three hiding a potion
      for (let k = ri(2, 4); k > 0; k--) { const side = ri(0, 3), x = side < 2 ? ri(rm.x0, rm.x1) : side === 2 ? rm.x0 : rm.x1, y = side >= 2 ? ri(rm.y0, rm.y1) : side === 0 ? rm.y0 : rm.y1; if (at(x, y) === ".") set(x, y, r() < 0.35 ? "U" : "u"); }
    }
    // gargoyles on perches, from tier 1, in rooms big enough to see them from
    if (tier >= 1 && i !== start && w >= 7 && h >= 6 && r() < 0.25 + tier * 0.1) {
      const x = r() < 0.5 ? rm.x0 : rm.x1, y = rm.y0;
      if (at(x, y) === ".") { set(x, y, "g"); STRUCTURES.push({ kind: "block", h: 2.2, cells: [[x, y]], name: "perch" }); }
    }
    // the dead: more of them, and tougher, the deeper you go
    if (i !== start) {
      const n = 1 + Math.floor(r() * (1.6 + tier * 0.35)) + (i === stairs ? 1 : 0);
      for (let k = 0; k < n; k++) {
        // hollows and skeletons everywhere; spiders lurk in libraries and crypts; slimes ooze out of the cisterns
        const roll = r();
        let type = roll < 0.3 ? "h" : roll < 0.58 ? "s" : roll < 0.8 ? "x" : "m";
        if (kind === "pit" && r() < 0.5) type = "m";
        if ((kind === "library" || kind === "crypt") && r() < 0.35) type = "x";
        enemies.push({ rm, type });
      }
    }
  });

  // ---- corridors, carved after the furniture so they always get through
  const walk = (c) => c === "." || c === "r";
  for (const [a, b] of edges) {
    const A = rooms[a], B = rooms[b];
    let x = A.cx, y = A.cy;
    const horizFirst = r() < 0.5;
    const step = (tx, ty) => { while (x !== tx || y !== ty) { if (x !== tx) x += Math.sign(tx - x); else y += Math.sign(ty - y); if (!walk(at(x, y))) set(x, y, "."); } };
    if (horizFirst) { step(B.cx, y); step(B.cx, B.cy); } else { step(x, B.cy); step(B.cx, B.cy); }
  }

  // ---- torches on the walls of every room (most rooms start dark)
  const LIT_ROOMS = [];
  rooms.forEach((rm, i) => {
    const spots = [];
    for (let x = rm.x0; x <= rm.x1; x++) { spots.push([x, rm.y0 - 1]); spots.push([x, rm.y1 + 1]); }
    for (let y = rm.y0; y <= rm.y1; y++) { spots.push([rm.x0 - 1, y]); spots.push([rm.x1 + 1, y]); }
    let n = ri(2, 4);
    for (let tries = 0; tries < 30 && n > 0; tries++) { const [x, y] = pick(spots); if (at(x, y) === "#") { set(x, y, "T"); n--; } }
    if (i === start || r() < 0.3) LIT_ROOMS.push(rm.name);
  });

  // ---- a secret: a cracked wall with an alcove behind it (Disenchant opens it)
  const freeCell = (rm) => { for (let t = 0; t < 60; t++) { const x = ri(rm.x0, rm.x1), y = ri(rm.y0, rm.y1); if (at(x, y) === "." && !(x === rm.cx && y === rm.cy)) return [x, y]; } return null; };
  const missing = ["lightning", "levitate"].filter((el) => !player?.elements?.includes(el)).concat(player?.spells?.includes("enchant") ? [] : ["enchant"]);
  let secretPrize = null;
  if (r() < 0.55) {
    for (let tries = 0; tries < 80; tries++) {
      const rm = rooms[ri(0, rooms.length - 1)], side = ri(0, 3);
      const [dx, dy] = [[0, -1], [0, 1], [-1, 0], [1, 0]][side];
      const x = side < 2 ? ri(rm.x0 + 1, rm.x1 - 1) : side === 2 ? rm.x0 - 1 : rm.x1 + 1, y = side >= 2 ? ri(rm.y0 + 1, rm.y1 - 1) : side === 0 ? rm.y0 - 1 : rm.y1 + 1;
      const behind = [1, 2, 3].map((k) => [x + dx * k, y + dy * k]);
      const clear = [[x, y], ...behind].every(([cx, cy]) => at(cx, cy) === "#" && [[-dy, dx], [dy, -dx]].every(([sx, sy]) => at(cx + sx, cy + sy) === "#")) && at(x + dx * 4, y + dy * 4) === "#";
      if (!clear || !walk(at(x - dx, y - dy))) continue;
      set(x, y, "S"); for (const [cx, cy] of behind) set(cx, cy, "H");
      const [px, py] = behind[2];
      secretPrize = missing.length ? { type: "scroll", spell: missing.shift() } : { type: r() < 0.4 ? "heart" : "potion" };
      ITEMS.push({ ...secretPrize, x: px + 0.5, y: py + 0.5 });
      break;
    }
  }
  // a scroll you still lack turns up somewhere in the open if the secret didn't hold it
  if (missing.length && r() < 0.6) { const rm = rooms[ri(1, rooms.length - 1)], c = freeCell(rm); if (c) ITEMS.push({ type: "scroll", spell: missing[0], x: c[0] + 0.5, y: c[1] + 0.5 }); }

  // ---- loot: a chest or two, and a potion lying about
  for (let k = r() < 0.5 ? 2 : 1; k > 0; k--) {
    const rm = rooms[ri(1, rooms.length - 1)], c = freeCell(rm);
    if (!c) continue;
    set(c[0], c[1], "C");
    CHEST_CONTENTS[`${c[0]},${c[1]}`] = player?.staffLv < 2 && r() < 0.5 ? "staff" : player?.fireLv < 2 && r() < 0.5 ? "tome" : r() < 0.25 ? "heart" : "potion";
  }
  if (r() < 0.7) { const rm = rooms[ri(1, rooms.length - 1)], c = freeCell(rm); if (c) set(c[0], c[1], "p"); }

  // ---- the dead take their places, the stairs go down, you arrive
  for (const e of enemies) { const c = e.at || freeCell(e.rm); if (c) set(c[0], c[1], e.type); }
  const S = rooms[stairs]; if (throne) set(S.cx, S.y1 - 1, "X"); else set(S.cx, S.cy, "X");
  const A = rooms[start]; set(A.cx, A.cy, "P");

  // a corridor that cut through a gargoyle's perch takes the perch too
  for (let i = STRUCTURES.length - 1; i >= 0; i--) { const [x, y] = STRUCTURES[i].cells[0]; if (at(x, y) !== "g") STRUCTURES.splice(i, 1); }
  const ROOMS = rooms.map((rm) => ({ name: rm.name, x0: rm.x0, y0: rm.y0, x1: rm.x1, y1: rm.y1, spawn: [rm.cx + 0.5, rm.cy + 0.5], ...(rm.kind === "throne" ? { boss: "throne" } : {}) }));
  if (throne) LIT_ROOMS.push("The Throne of Morvane");
  return { MAP: g.map((row) => row.join("")), ROOMS, STRUCTURES, LIT_ROOMS, CHEST_CONTENTS, ITEMS, OX: 0, WOOD: null, floor, tier, seed };
}
