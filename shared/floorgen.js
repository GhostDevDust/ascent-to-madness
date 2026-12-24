// The castle's deeper floors, made fresh every time you go down: rooms of different kinds joined by corridors,
// dark rooms with torches to light, urns, chests, the odd secret behind a cracked wall, and the stairs down
// in the room furthest from where you arrive. The dead get stronger every 2-3 floors (see tierOf).
// Produces a level in the same shape as level1.js: { MAP, ROOMS, STRUCTURES, LIT_ROOMS, CHEST_CONTENTS, ITEMS, OX, floor, tier }.
// opts.sunken: the drowned floor. Room 1 is the cistern, a great pool with a walkway round it and the kraken under the
// water (the stairs on are across the walkway, sealed while it lives), as far from where you arrive as the rooms allow;
// halls and rooms stand in shallow water (y) that slows you, and deeper pools (~, drawn as water: plan.water).
// From floor 3 the armoured knights (E) walk the halls, more of them deeper down. Shades (d, your own outline, solid only
// in light) wait in rooms that start dark from floor 2; cinders (a, burning dead that only cold hurts) from floor 3;
// a mourner (V, whose keening only Ice Armor stops) from floor 4, and always one on the drowned floor.

// floor 1 is the handmade castle; tier goes up by one every 2 or 3 floors after that (3, 2, 3, 2…)
export const tierOf = (floor) => Math.floor((floor - 1) * 0.4);
// Morvane waits on his floor (madness.js LADDER says which), in his throne room (the stairs on are behind him)
import { THRONE } from "./madness.js";
export { THRONE };

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296);
}

const ADJ = ["Weeping", "Hollow", "Drowned", "Ashen", "Forgotten", "Bleak", "Mouldering", "Silent", "Bone", "Gloaming", "Rotting", "Starless", "Cinder", "Withered", "Sunken", "Grey"];
const NOUN = { hall: ["Hall", "Colonnade", "Nave"], library: ["Archive", "Scriptorium", "Stacks"], crypt: ["Crypt", "Ossuary", "Catacomb"], pit: ["Cistern", "Sump", "Mire"], chapel: ["Chapel", "Vestry", "Shrine"], plain: ["Cells", "Passage", "Chamber", "Vault", "Gallery"] };

export function generateFloor(floor, player, seed = (Math.random() * 1e9) | 0, opts = {}) {
  const r = rng(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = (arr) => arr[Math.floor(r() * arr.length)];
  const tier = tierOf(floor);
  const W = 48, H = 40;
  const g = Array.from({ length: H }, () => Array(W).fill("#"));
  const at = (x, y) => g[y]?.[x];
  const set = (x, y, c) => { if (y > 0 && y < H - 1 && x > 0 && x < W - 1) g[y][x] = c; };

  // ---- rooms: rectangles that don't touch
  const rooms = [];
  const throne = floor === THRONE && !opts.sunken; // Morvane's floor: room 1 is his throne room, big, and the stairs are in it
  const sunken = !!opts.sunken;
  for (let tries = 0; tries < 400 && rooms.length < 10; tries++) {
    const big = (throne && rooms.length === 1) || (sunken && rooms.length === 0); // (the cistern goes down first, so there's always room for it)
    const w = big ? (sunken ? 17 : 15) : ri(5, 11), h = big ? (sunken ? 13 : 11) : ri(5, 8), x0 = ri(2, W - w - 2), y0 = ri(2, H - h - 2);
    const rm = { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 };
    if (rooms.some((o) => rm.x0 <= o.x1 + 3 && rm.x1 >= o.x0 - 3 && rm.y0 <= o.y1 + 3 && rm.y1 >= o.y0 - 3)) continue;
    rooms.push(rm);
  }
  for (const rm of rooms) { rm.cx = Math.floor((rm.x0 + rm.x1) / 2); rm.cy = Math.floor((rm.y0 + rm.y1) / 2); for (let y = rm.y0; y <= rm.y1; y++) for (let x = rm.x0; x <= rm.x1; x++) g[y][x] = "."; }
  if (sunken) { // the cistern is room 1, and you arrive in the room furthest from it
    rooms.splice(1, 0, rooms.shift());
    const dist = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy);
    let far = 0; rooms.forEach((rm, i) => { if (i !== 1 && dist(rm, rooms[1]) > dist(rooms[far], rooms[1])) far = i; });
    [rooms[0], rooms[far]] = [rooms[far], rooms[0]];
  }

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
  let stairs = 1; if (!throne && !sunken) rooms.forEach((rm, i) => { if (i !== start && (hops[i] > hops[stairs] || (hops[i] === hops[stairs] && Math.abs(rm.cx - rooms[start].cx) > Math.abs(rooms[stairs].cx - rooms[start].cx)))) stairs = i; });

  // ---- what kind of room each one is, and what's in it
  const STRUCTURES = [], CHEST_CONTENTS = {}, ITEMS = [], names = new Set();
  const enemies = []; let knights = 0; const special = { d: 0, a: 0, V: 0 };
  rooms.forEach((rm, i) => {
    const w = rm.x1 - rm.x0 + 1, h = rm.y1 - rm.y0 + 1;
    let kind = throne && i === stairs ? "throne" : sunken && i === stairs ? "cistern" : i === start || i === stairs ? "plain" : pick(["hall", "library", "crypt", "pit", "chapel", "plain", "plain"]);
    if (kind === "hall" && (w < 7 || h < 6)) kind = "plain";
    if (kind === "pit" && (w < 7 || h < 6)) kind = "crypt";
    rm.kind = kind;
    let name; if (kind === "throne") name = "The Throne of Morvane"; else if (kind === "cistern") name = "The Drowned Cistern"; else do { name = `The ${pick(ADJ)} ${pick(NOUN[kind])}`; } while (names.has(name)); names.add(name); rm.name = name;
    if (kind === "throne") { // two rows of pillars and a long carpet up to where he waits
      for (let y = rm.y0 + 2; y <= rm.y1 - 2; y += 3) { set(rm.x0 + 2, y, "|"); set(rm.x1 - 2, y, "|"); }
      for (let y = rm.y0; y <= rm.y1; y++) set(rm.cx, y, "r");
      enemies.push({ rm, type: "M", at: [rm.cx, rm.y0 + 2] });
      return;
    }
    if (kind === "cistern") { enemies.push({ rm, type: "Q", at: [rm.cx, rm.cy] }); return; } // (the pool is let in after the corridors, below)
    // the shape of the room: big rooms often lose their corners (they read as rooms, not boxes)
    if (w >= 6 && h >= 5 && r() < 0.55) for (const [x, y] of [[rm.x0, rm.y0], [rm.x1, rm.y0], [rm.x0, rm.y1], [rm.x1, rm.y1]]) set(x, y, "#");
    // plain rooms get something to walk around (never on the room's edge, so every way in stays joined; the
    // corridors are carved after this, through anything in their way)
    if (kind === "plain" && w >= 6 && h >= 5) {
      const f = r();
      if (f < 0.3 && w >= 7 && h >= 6) for (const [x, y] of [[rm.x0 + 1, rm.y0 + 1], [rm.x1 - 1, rm.y0 + 1], [rm.x0 + 1, rm.y1 - 1], [rm.x1 - 1, rm.y1 - 1]]) set(x, y, "|"); // a ring of four columns
      else if (f < 0.55) for (let y = rm.cy - 1; y <= rm.cy + 1; y++) for (let x = rm.cx - 1; x <= rm.cx + 1; x++) set(x, y, "r");           // a square of carpet, a dais
      else if (f < 0.75 && i !== start) for (let k = ri(2, 3); k > 0; k--) { const x = ri(rm.x0 + 1, rm.x1 - 1), y = ri(rm.y0 + 1, rm.y1 - 1); if (!(x === rm.cx && y === rm.cy)) set(x, y, "|"); } // fallen columns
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
        if (sunken && type === "m" && r() < 0.6) type = r() < 0.5 ? "h" : "s"; // (fewer slimes in the flood: the drowned instead)
        // an armoured knight now and then from floor 3: one or two a floor at first, more further down
        if (floor >= 3 && knights < 1 + Math.floor(tier / 2) + (sunken ? 1 : 0) && k === 0 && r() < 0.22 + tier * 0.08 + (kind === "hall" || kind === "chapel" ? 0.15 : 0)) { type = "E"; knights++; }
        else if (floor >= 2 && special.d < (tier >= 2 ? 2 : 1) && k === 1 && r() < 0.35) { type = "d"; special.d++; }
        else if (floor >= 3 && special.a < 1 + Math.floor(tier / 2) && r() < 0.13) { type = "a"; special.a++; }
        else if (floor >= 4 && special.V < (floor >= 13 ? 2 : 1) && k === 0 && (sunken || kind === "crypt" || kind === "chapel" || kind === "hall") && r() < 0.4) { type = "V"; special.V++; }
        enemies.push({ rm, type });
      }
    }
  });

  // ---- corridors, carved after the furniture so they always get through
  const walk = (c) => c === "." || c === "r" || c === "y";
  for (const [a, b] of edges) {
    const A = rooms[a], B = rooms[b];
    let x = A.cx, y = A.cy;
    const horizFirst = r() < 0.5;
    const step = (tx, ty) => { while (x !== tx || y !== ty) { if (x !== tx) x += Math.sign(tx - x); else y += Math.sign(ty - y); if (!walk(at(x, y))) set(x, y, "."); } };
    if (horizFirst) { step(B.cx, y); step(B.cx, B.cy); } else { step(x, B.cy); step(B.cx, B.cy); }
  }

  // ---- the sunken floor: the cistern's pool (a walkway two wide round it, the inner side awash), then the flood
  let kraken = null;
  if (sunken) {
    const C = rooms[1], px0 = C.x0 + 2, py0 = C.y0 + 2, px1 = C.x1 - 2, py1 = C.y1 - 2;
    for (let y = C.y0; y <= C.y1; y++) for (let x = C.x0; x <= C.x1; x++) set(x, y, x >= px0 && x <= px1 && y >= py0 && y <= py1 ? "~" : (x === px0 - 1 || x === px1 + 1) && y >= py0 - 1 && y <= py1 + 1 || (y === py0 - 1 || y === py1 + 1) && x >= px0 - 1 && x <= px1 + 1 ? "y" : ".");
    // its arms come up along the pool's edges: two on each long side, one on each end
    const arms = [[px0 + 3, py0], [px1 - 3, py0], [px0 + 3, py1], [px1 - 3, py1], [px0, C.cy], [px1, C.cy]];
    // the stairs on: across the walkway on the far side from where you came in; what it leaves goes by them
    const A0 = rooms[0], dx = A0.cx - C.cx, dy = A0.cy - C.cy;
    const ex = Math.abs(dx) > Math.abs(dy) ? [dx < 0 ? C.x1 : C.x0, C.cy] : [C.cx, dy < 0 ? C.y1 : C.y0];
    C.exit = ex; C.entry = Math.abs(dx) > Math.abs(dy) ? [dx < 0 ? C.x0 : C.x1, C.cy] : [C.cx, dy < 0 ? C.y0 : C.y1]; // (where you wake if it drowns you: the near side)
    const sx = ex[0] + 0.5 + (ex[0] === C.x0 ? 1 : ex[0] === C.x1 ? -1 : 0), sy = ex[1] + 0.5 + (ex[1] === C.y0 ? 1 : ex[1] === C.y1 ? -1 : 0), along = ex[0] === C.x0 || ex[0] === C.x1 ? [0, 0.7] : [0.7, 0];
    kraken = { pool: [px0, py0, px1, py1], arms, shore: [sx, sy], drops: [[sx - along[0], sy - along[1]], [sx + along[0], sy + along[1]]] };
    // the flood: some rooms stand in water, and the halls around a few low places
    const inRoom = (x, y) => rooms.some((rm) => x >= rm.x0 && x <= rm.x1 && y >= rm.y0 && y <= rm.y1);
    rooms.forEach((rm, i) => { if (i === 0 || i === 1) return; if (r() < 0.5) for (let y = rm.y0; y <= rm.y1; y++) for (let x = rm.x0; x <= rm.x1; x++) if (at(x, y) === "." || at(x, y) === "r") set(x, y, "y"); });
    const lows = Array.from({ length: ri(5, 8) }, () => [ri(3, W - 4), ri(3, H - 4), 2.5 + r() * 3.5]);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (at(x, y) !== "." || (inRoom(x, y) && (rooms[0].x0 <= x && x <= rooms[0].x1 && rooms[0].y0 <= y && y <= rooms[0].y1))) continue;
      if (rooms[1].x0 <= x && x <= rooms[1].x1 && rooms[1].y0 <= y && y <= rooms[1].y1) continue;
      if (lows.some(([lx, ly, lr]) => Math.hypot(x - lx, y - ly) < lr)) set(x, y, "y");
    }
  }

  // ---- torches on the walls of every room (most rooms start dark)
  const LIT_ROOMS = [];
  rooms.forEach((rm, i) => {
    const spots = [];
    for (let x = rm.x0; x <= rm.x1; x++) { spots.push([x, rm.y0 - 1]); spots.push([x, rm.y1 + 1]); }
    for (let y = rm.y0; y <= rm.y1; y++) { spots.push([rm.x0 - 1, y]); spots.push([rm.x1 + 1, y]); }
    let n = rm.kind === "cistern" ? 10 : ri(2, 4);
    for (let tries = 0; tries < (rm.kind === "cistern" ? 120 : 30) && n > 0; tries++) { const [x, y] = pick(spots); if (at(x, y) === "#" && !(rm.kind === "cistern" && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => at(x + ox, y + oy) === "T"))) { set(x, y, "T"); n--; } }
    if (i === start || r() < 0.3) LIT_ROOMS.push(rm.name);
  });

  // ---- a secret: a cracked wall with an alcove behind it (Disenchant opens it)
  const freeCell = (rm) => { for (let t = 0; t < 60; t++) { const x = ri(rm.x0, rm.x1), y = ri(rm.y0, rm.y1); if ((at(x, y) === "." || at(x, y) === "y") && !(x === rm.cx && y === rm.cy)) return [x, y]; } return null; };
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
      secretPrize = missing.length ? { type: "scroll", spell: missing.shift() } : { type: r() < 0.4 ? "gear" : r() < 0.4 ? "heart" : "potion" }; // (a ring or an amulet: which one is decided when you pick it up)
      ITEMS.push({ ...secretPrize, x: px + 0.5, y: py + 0.5 });
      break;
    }
  }
  // ---- puzzles: a gated nook whose button is in a neighbouring room, and a bookcase that Levitate slides aside to show
  // a doorway (the early castle floors always get both, later ones sometimes). Both lead to a little treasure, never to
  // the way on, so they can't block the floor.
  const LINKS = {};
  const nook = (rm, depth) => { // a wall cell on the room's side with solid rock behind it, `depth` deep
    for (let tries = 0; tries < 60; tries++) {
      const side = ri(0, 3), [dx, dy] = [[0, -1], [0, 1], [-1, 0], [1, 0]][side];
      const x = side < 2 ? ri(rm.x0 + 1, rm.x1 - 1) : side === 2 ? rm.x0 - 1 : rm.x1 + 1, y = side >= 2 ? ri(rm.y0 + 1, rm.y1 - 1) : side === 0 ? rm.y0 - 1 : rm.y1 + 1;
      const cells = Array.from({ length: depth + 1 }, (_, k) => [x + dx * k, y + dy * k]);
      const ok = cells.every(([cx, cy]) => at(cx, cy) === "#" && [[-dy, dx], [dy, -dx]].every(([sx, sy]) => at(cx + sx, cy + sy) === "#")) && at(x + dx * (depth + 1), y + dy * (depth + 1)) === "#" && walk(at(x - dx, y - dy));
      if (ok) return { x, y, dx, dy, cells };
    }
    return null;
  };
  const prize = () => (missing.length && r() < 0.5 ? { scroll: missing.shift() } : { chest: r() < 0.5 ? "gear" : r() < 0.35 ? "heart" : "potion" }); // puzzles pay in rings, mostly
  const place = (n, [px, py]) => { const pz = prize(); if (pz.scroll) ITEMS.push({ type: "scroll", spell: pz.scroll, x: px + 0.5, y: py + 0.5 }); else { set(px, py, "C"); CHEST_CONTENTS[`${px},${py}`] = pz.chest; } };
  const early = floor <= 4;
  if (!throne && (early || r() < 0.5)) {
    const pool = rooms.map((rm, i) => i).filter((i) => i !== start && i !== stairs);
    for (let tries = 0; tries < 20 && pool.length; tries++) {
      const gi = pool[ri(0, pool.length - 1)], n = nook(rooms[gi], 2);
      if (!n) continue;
      // the button: on a plain wall of a room joined to this one (or this one), facing into it
      const near = edges.filter(([a, b]) => a === gi || b === gi).map(([a, b]) => (a === gi ? b : a)).filter((i) => i !== start || early);
      const bi = near.length ? near[ri(0, near.length - 1)] : gi, B = rooms[bi], spots = [];
      for (let x = B.x0; x <= B.x1; x++) for (const [y, oy] of [[B.y0 - 1, -1], [B.y1 + 1, 1]]) if (at(x, y) === "#" && at(x, y + oy) === "#" && at(x - 1, y) !== "." && at(x + 1, y) !== "." && walk(at(x, y - oy))) spots.push([x, y]);
      for (let y = B.y0; y <= B.y1; y++) for (const [x, ox] of [[B.x0 - 1, -1], [B.x1 + 1, 1]]) if (at(x, y) === "#" && at(x + ox, y) === "#" && at(x, y - 1) !== "." && at(x, y + 1) !== "." && walk(at(x - ox, y))) spots.push([x, y]);
      const free = spots.filter(([x, y]) => !n.cells.some(([cx, cy]) => Math.abs(cx - x) + Math.abs(cy - y) < 2));
      if (!free.length) continue;
      const [bx, by] = free[ri(0, free.length - 1)];
      set(n.x, n.y, "J"); for (const [cx, cy] of n.cells.slice(1)) set(cx, cy, ".");
      place(1, n.cells[n.cells.length - 1]);
      set(bx, by, "j"); LINKS[`${bx},${by}`] = [[n.x, n.y]];
      break;
    }
  }
  if (!throne && (early || r() < 0.4)) {
    const order = rooms.map((rm, i) => i).filter((i) => i !== start && i !== stairs).sort((a, b) => (rooms[b].kind === "library") - (rooms[a].kind === "library"));
    for (const i of order) {
      const n = nook(rooms[i], 2); if (!n) continue;
      set(n.x, n.y, "K"); for (const [cx, cy] of n.cells.slice(1)) set(cx, cy, ".");
      place(2, n.cells[n.cells.length - 1]);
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
    CHEST_CONTENTS[`${c[0]},${c[1]}`] = player?.staffLv < 2 && r() < 0.5 ? "staff" : player?.fireLv < 2 && r() < 0.5 ? "tome" : r() < 0.35 ? "gear" : r() < 0.3 ? "heart" : "potion";
  }
  if (r() < 0.7) { const rm = rooms[ri(1, rooms.length - 1)], c = freeCell(rm); if (c) set(c[0], c[1], "p"); }

  // ---- the dead take their places, the stairs go down, you arrive. A shade only waits where it's dark (in a room that
  // starts lit it's a hollow instead), and the drowned floor always has its mourner.
  for (const e of enemies) if (e.type === "d" && LIT_ROOMS.includes(e.rm.name)) e.type = "h";
  if (sunken && !enemies.some((e) => e.type === "V")) { const c = enemies.filter((e) => (e.type === "h" || e.type === "s") && e.rm !== rooms[0]); if (c.length) c[Math.floor(r() * c.length)].type = "V"; }
  for (const e of enemies) { const c = e.at || freeCell(e.rm); if (c) set(c[0], c[1], e.type); }
  const S = rooms[stairs]; if (throne) set(S.cx, S.y1 - 1, "X"); else if (sunken) set(S.exit[0], S.exit[1], "X"); else set(S.cx, S.cy, "X");
  const A = rooms[start]; set(A.cx, A.cy, "P");

  // a chest is solid: if one has landed in a gap that cuts you off from the stairs, move it (urns count as open
  // here, since the staff breaks them)
  const joined = () => {
    const seen = new Set(), q = [[A.cx, A.cy]]; seen.add(A.cx + "," + A.cy);
    while (q.length) { const [x, y] = q.pop(); if (at(x, y) === "X") return true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, c = at(nx, ny), k = nx + "," + ny; if (c === undefined || seen.has(k) || "#T|b~^CjJK".includes(c)) continue; seen.add(k); q.push([nx, ny]); } }
    return false;
  };
  if (!joined()) {
    // lift every chest, then put each back where it was if that leaves the way open, or somewhere that does
    const lifted = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === "C") { const k = `${x},${y}`; lifted.push([x, y, CHEST_CONTENTS[k]]); delete CHEST_CONTENTS[k]; set(x, y, "."); }
    for (const [x, y, content] of lifted) {
      let spot = [x, y]; set(x, y, "C");
      if (!joined()) { set(x, y, "."); spot = null;
        for (let t = 0; t < 60 && !spot; t++) { const c = freeCell(rooms[ri(1, rooms.length - 1)]); if (!c) continue; set(c[0], c[1], "C"); if (joined()) spot = c; else set(c[0], c[1], "."); } }
      if (spot) CHEST_CONTENTS[`${spot[0]},${spot[1]}`] = content;
    }
  }
  // a corridor that cut through a gargoyle's perch takes the perch too
  for (let i = STRUCTURES.length - 1; i >= 0; i--) { const [x, y] = STRUCTURES[i].cells[0]; if (at(x, y) !== "g") STRUCTURES.splice(i, 1); }
  const ROOMS = rooms.map((rm) => ({ name: rm.name, kind: rm.kind, x0: rm.x0, y0: rm.y0, x1: rm.x1, y1: rm.y1, spawn: rm.kind === "cistern" ? [rm.entry[0] + 0.5, rm.entry[1] + 0.5] : [rm.cx + 0.5, rm.cy + 0.5], ...(rm.kind === "throne" ? { boss: "throne" } : rm.kind === "cistern" ? { boss: "kraken", hint: "Something is under the water. The torches have all gone out." } : {}) }));
  if (throne) LIT_ROOMS.push("The Throne of Morvane");
  const out = { MAP: g.map((row) => row.join("")), ROOMS, STRUCTURES, LIT_ROOMS, CHEST_CONTENTS, ITEMS, LINKS, OX: 0, WOOD: null, floor, tier, seed };
  if (sunken) out.plan = { water: true, kraken, haze: 0x0e2a2a };
  return out;
}
