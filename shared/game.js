// The game rules, shared by all three views. Everything is in tile units: x across, y down the map.
// Each view feeds input in, calls update(), draws the state, and reacts to state.events (sounds, effects, messages).
import { sfx, music, MELEE, CAST } from "./art.js";
import { MAP, ROOMS, STRUCTURES, LIT_ROOMS, CHEST_CONTENTS } from "./level1.js";

export const R = 0.3; // player radius
const SPEED = 3.2, FIRE_CD = 0.32, MANA_REGEN = 1.1, POTION_HEAL = 2, MAX_POTIONS = 3;
// spells: cast the selected one with the cast button; scrolls in the castle teach new ones
export const SPELLS = {
  fire: { name: "Fireball", cost: 1 },
  lightning: { name: "Lightning", cost: 2 },
  heal: { name: "Heal", cost: 3 },
  levitate: { name: "Levitate", cost: 2 },
  disenchant: { name: "Disenchant", cost: 2 },
  enchant: { name: "Enchant", cost: 3 },
};
export const SPELL_ORDER = ["fire", "lightning", "heal", "levitate", "disenchant", "enchant"];
const CONJURE_TIME = 10, FLAMEWALL_TIME = 6, DISPEL_RANGE = 4.5;
// Weaving: two spells cast together make something new (costs one less than both)
export const COMBOS = {
  "fire+lightning": { name: "Storm Orb", cost: 2, desc: "a fireball that bursts into chain lightning" },
  "fire+levitate": { name: "Wisp", cost: 2, desc: "a floating flame that lights the room and burns what comes close" },
  "fire+heal": { name: "Purging Flame", cost: 3, desc: "a ring of fire that sears the undead and heals you" },
  "heal+lightning": { name: "Quickening", cost: 4, desc: "+1 heart and a burst of speed" },
  "heal+levitate": { name: "Ward", cost: 4, desc: "a bubble that blocks the next two hits" },
  "levitate+lightning": { name: "Skybolt", cost: 3, desc: "lightning that arcs up to anything perched above you" },
  "enchant+fire": { name: "Flame Wall", cost: 3, desc: "a line of fire on the floor that burns anything crossing it" },
};
export const comboKey = (a, b) => [a, b].sort().join("+");
const MAP_SLOW = 0.2, MAP_DRAIN = 1.5; // the scrying map slows the world and draws on your mana
const RAISE_TIME = 7, RAISE_RANGE = 7.5; // Levitate near a broken walkway lifts its stones into place for a while
const LEVITATE_TIME = 4, BOLT_RANGE = 6, BOLT_CHAIN = 2.8, BOLT_DMG = 2;
const STEP = 0.4, GRAV = 14, WALL_H = 3.6, TORCH_DRAIN = 2.5, HOLD = 0.3;
const STAFF = { 1: { reach: 1.15, dmg: 1, cone: 0.25, knock: 7 }, 2: { reach: 1.5, dmg: 2, cone: -0.1, knock: 10 } };
const FIRE = { 1: { speed: 7.5, r: 0.17, dmg: 1, blast: 0 }, 2: { speed: 8.5, r: 0.24, dmg: 2, blast: 1.15 } };
const ENEMY = {
  hollow: { hp: 2, r: 0.28, speed: 1.4 },
  skeleton: { hp: 3, r: 0.3, speed: 1.75 },
  dragon: { hp: 44, r: 0.85, speed: 0.55 },
  gargoyle: { hp: 3, r: 0.32, speed: 0 },
};

const DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
export function dirOf(a) {
  const k = Math.round(a / (Math.PI / 2));
  return ["right", "down", "left", "up"][((k % 4) + 4) % 4];
}

// ---------- building a new game from the map ----------
export function newGame() {
  const h = MAP.length, w = MAP[0].length;
  const s = {
    m: { w, h, cells: [], exit: null, torches: [] },
    rooms: ROOMS, enemies: [], items: [], props: {}, shots: [], doors: {},
    secrets: {}, hidden: {}, struct: {}, lit: new Set(), view: 1, camYaw: 0, boss: "idle", wisps: [], weavesFound: new Set(), seen: new Uint8Array(w * h), conjured: [], plates: [], bossRef: null, room: null, seenRooms: new Set(), hints: new Set(),
    checkpoint: null, time: 0, events: [], won: false, dead: false,
    stats: { kills: 0, secrets: 0, potions: 0, upgrades: 0, deaths: 0 },
  };
  const key = (x, y) => `${x},${y}`;
  for (const st of STRUCTURES) { st.raisedT = 0; st.warned = false; for (const [x, y] of st.cells) s.struct[key(x, y)] = st; }
  s.bridgeList = STRUCTURES.filter((st) => st.kind === "bridge");
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      let c = MAP[y][x];
      const at = { x: x + 0.5, y: y + 0.5 };
      if (c === "P") { s.p = newPlayer(at.x, at.y); s.checkpoint = [at.x, at.y]; c = "."; }
      else if (c === "h" || c === "s" || c === "W" || c === "g") {
        const type = { h: "hollow", s: "skeleton", W: "dragon", g: "gargoyle" }[c];
        const e = newEnemy(type, at.x, at.y, s.enemies.length);
        e.h = e.hh = topAt(s, at.x, at.y);
        s.enemies.push(e);
        c = MAP[y][x - 1] === "r" || MAP[y][x + 1] === "r" ? "r" : ".";
      }
      else if (c === "p") { s.items.push({ type: "potion", ...at }); c = "."; }
      else if (c === "q") { s.items.push({ type: "potion", ...at }); c = "~"; } // floating over a slime pit
      else if (c === "v") { s.items.push({ type: "scroll", spell: "levitate", ...at }); c = "."; }
      else if (c === "l") { s.items.push({ type: "scroll", spell: "lightning", ...at }); c = "."; }
      else if (c === "F") { s.items.push({ type: "tome", ...at }); c = "H"; }
      else if (c === "u" || c === "U") { s.props[key(x, y)] = { kind: "urn", x, y, broken: false, potion: c === "U" }; c = "u"; }
      else if (c === "C") { s.props[key(x, y)] = { kind: "chest", x, y, h: topAt(s, at.x, at.y), open: false, content: CHEST_CONTENTS[key(x, y)] || "staff" }; }
      else if (c === "D" || c === "G" || c === "B") s.doors[key(x, y)] = { kind: c, x, y, open: c === "G", t: c === "G" ? 1 : 0 };
      else if (c === "o") { s.plates.push({ x, y, down: false }); c = "."; }
      else if (c === "e") { s.items.push({ type: "scroll", spell: "enchant", ...at }); c = "H"; }
      else if (c === "S") s.secrets[key(x, y)] = { x, y, open: false };
      else if (c === "X") s.m.exit = { x, y };
      if (c === "T") s.m.torches.push({ x, y });
      row.push(c);
    }
    s.m.cells.push(row);
  }
  s.bossRef = s.enemies.find((e) => e.type === "dragon");
  // hidden cells (H) belong to the cracked wall that hides them
  for (const [k, sec] of Object.entries(s.secrets)) {
    const todo = [[sec.x, sec.y]];
    while (todo.length) {
      const [x, y] = todo.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, nk = key(nx, ny);
        if (s.m.cells[ny]?.[nx] === "H" && !s.hidden[nk]) { s.hidden[nk] = k; todo.push([nx, ny]); }
      }
    }
  }
  // torches in the rooms that start lit
  for (const r of ROOMS) if (LIT_ROOMS.includes(r.name)) for (const t of s.m.torches) if (t.x >= r.x0 - 1 && t.x <= r.x1 + 1 && t.y >= r.y0 - 1 && t.y <= r.y1 + 1) s.lit.add(key(t.x, t.y));
  for (const it of s.items) it.h = topAt(s, it.x, it.y);
  return s;
}

function newPlayer(x, y) {
  return { h: 0, vh: 0, falling: false, fallFrom: 0, torch: false, charging: -1, torchT: 0, weave: null, ward: 0, wardT: 0, quickT: 0, mapT: 0, x, y, face: -Math.PI / 2, dir: "up", hp: 3, maxHp: 3, mana: 6, maxMana: 6, manaT: 0, spells: ["fire", "heal", "disenchant"], spell: "fire", lev: 0, safeX: x, safeY: y, inv: 0, melee: 0, cast: 0, fireCd: 0,
    walk: 0, moving: false, kx: 0, ky: 0, aim: { x: 0, y: -1 }, hasKey: false, potions: 0, staffLv: 1, fireLv: 1, meleeId: 0 };
}
function newEnemy(type, x, y, i) {
  const e = { type, x, y, hx: x, hy: y, hp: ENEMY[type].hp, maxHp: ENEMY[type].hp, r: ENEMY[type].r, alive: true, state: type === "dragon" ? "idle" : "walk",
    st: 0, hurt: 0, kx: 0, ky: 0, t: i * 1.7, hit: -1, aggro: false, cd: 0, face: 1 };
  if (type === "dragon") resetDragon(e);
  return e;
}

// ---------- the dragon: a slow body, and a neck of segments that follows its head like a rope ----------
const NECK = 10, SEG = 0.36, REACH = NECK * SEG;
function resetDragon(e) {
  e.bodyAng = Math.PI / 2; // facing down the chapel, toward the door
  const ax = e.x + Math.cos(e.bodyAng) * 0.7, ay = e.y + Math.sin(e.bodyAng) * 0.7;
  e.neck = Array.from({ length: NECK + 1 }, (_, i) => ({ x: ax, y: ay + i * SEG * 0.25 }));
  e.head = e.neck[NECK]; e.headAng = e.bodyAng; e.headH = 0.8; e.mouth = 0; e.cd = 1.5; e.aimX = e.x; e.aimY = e.y + 2; e.breathAng = e.bodyAng; e.flameT = 0;
}
const turn = (a, b, max) => { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + Math.max(-max, Math.min(max, d)); };
function solveNeck(e) {
  const n = e.neck, ax = e.x + Math.cos(e.bodyAng) * 0.7, ay = e.y + Math.sin(e.bodyAng) * 0.7;
  // keep the head within reach of the shoulder
  const hx = e.head.x - ax, hy = e.head.y - ay, hd = Math.hypot(hx, hy);
  if (hd > REACH * 0.97) { e.head.x = ax + hx / hd * REACH * 0.97; e.head.y = ay + hy / hd * REACH * 0.97; }
  n[NECK] = e.head;
  for (let i = NECK - 1; i >= 0; i--) { const a = n[i], b = n[i + 1], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1; a.x = b.x + dx / d * SEG; a.y = b.y + dy / d * SEG; }
  n[0].x = ax; n[0].y = ay;
  for (let i = 1; i <= NECK; i++) { const a = n[i], b = n[i - 1], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1; a.x = b.x + dx / d * SEG; a.y = b.y + dy / d * SEG; }
  e.head = n[NECK];
}
// everything you can hit on an enemy: one circle for most, body + neck + head for the dragon
export function hitCircles(e) {
  if (e.type !== "dragon") return [{ x: e.x, y: e.y, r: e.r, mul: 1 }];
  const out = [{ x: e.x, y: e.y, r: 0.85, mul: 1 }];
  for (let i = 3; i < NECK; i += 2) out.push({ x: e.neck[i].x, y: e.neck[i].y, r: 0.3, mul: 1 });
  out.push({ x: e.head.x, y: e.head.y, r: 0.45, mul: 1.5, head: true });
  return out;
}
function updateDragon(s, e, dt, d, dx, dy) {
  const p = s.p, angry = e.hp <= e.maxHp / 2;
  e.st -= dt;
  const toP = Math.atan2(dy, dx);
  let speedH = 4, wantH = 1.35 + Math.sin(e.t * 1.7) * 0.15, tx, ty;
  const ax = e.x + Math.cos(e.bodyAng) * 0.7, ay = e.y + Math.sin(e.bodyAng) * 0.7;
  const fwd = (k) => [ax + Math.cos(toP) * k, ay + Math.sin(toP) * k];
  let vx = 0, vy = 0;
  if (e.state === "idle") { [tx, ty] = [ax + Math.cos(e.bodyAng) * 1.2 + Math.sin(e.t * 0.8) * 0.3, ay + Math.sin(e.bodyAng) * 1.2]; wantH = 0.6; speedH = 1.5; }
  else {
    e.bodyAng = turn(e.bodyAng, toP, (angry ? 0.9 : 0.6) * dt);
    if (e.state === "walk") {
      // the head sways side to side as it hunts you, like a snake
      const [bx, by] = fwd(Math.min(Math.max(d - 1.0, 1.2), 2.6)), sway = Math.sin(e.t * (angry ? 3 : 2.2)) * 0.95;
      tx = bx - Math.sin(toP) * sway; ty = by + Math.cos(toP) * sway;
      if (d > 3.0) { vx = Math.cos(e.bodyAng) * ENEMY.dragon.speed * (angry ? 1.3 : 1); vy = Math.sin(e.bodyAng) * ENEMY.dragon.speed * (angry ? 1.3 : 1); }
      if (e.cd <= 0) {
        if (d < REACH + 0.4 && (Math.random() < 0.6 || d < 2.2)) { e.state = "coil"; e.st = angry ? 0.45 : 0.6; e.aimX = p.x; e.aimY = p.y; ev(s, "coil", { x: e.head.x, y: e.head.y }); sfx("roar"); }
        else if (d < 8) { e.state = "rear"; e.st = 0.65; ev(s, "rear", { x: e.head.x, y: e.head.y }); sfx("roar"); }
      }
    } else if (e.state === "coil") {
      [tx, ty] = fwd(0.55); wantH = 1.7; speedH = 6; e.mouth = Math.min(1, e.mouth + dt * 4);
      if (e.st <= 0) { e.state = "bite"; e.st = 0.28; }
    } else if (e.state === "bite") {
      tx = e.aimX; ty = e.aimY; wantH = 0.6; speedH = 18;
      if (Math.hypot(e.head.x - p.x, e.head.y - p.y) < 0.65) hurtPlayer(s, e.head.x, e.head.y);
      if (e.st <= 0) { e.state = "recover"; e.st = angry ? 0.5 : 0.8; e.mouth = 0; ev(s, "bite", { x: e.head.x, y: e.head.y }); sfx("hit"); }
    } else if (e.state === "recover") {
      tx = e.head.x; ty = e.head.y; wantH = 0.55; speedH = 1; // head lingers low: the moment to strike it
      if (e.st <= 0) { e.state = "walk"; e.cd = angry ? 0.9 : 1.4; }
    } else if (e.state === "rear") {
      [tx, ty] = fwd(0.4); wantH = 2.1; speedH = 5; e.mouth = Math.min(1, e.mouth + dt * 3); e.breathAng = toP;
      if (e.st <= 0) { e.state = "breath"; e.st = angry ? 2.0 : 1.6; e.flameT = 0; }
    } else if (e.state === "breath") {
      // a stream of green fire that sweeps after you
      e.breathAng = turn(e.breathAng, toP, (angry ? 1.4 : 1.0) * dt);
      [tx, ty] = fwd(1.6); wantH = 1.5; speedH = 3;
      if ((e.flameT -= dt) <= 0) {
        e.flameT = 0.055;
        const a = e.breathAng + (Math.random() - 0.5) * (angry ? 0.45 : 0.25), sp = 5.2 + Math.random();
        s.shots.push({ kind: "flame", x: e.head.x + Math.cos(a) * 0.3, y: e.head.y + Math.sin(a) * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 0.2, life: 0.8, t: 0 });
      }
      if (e.st <= 0) { e.state = "walk"; e.cd = angry ? 1.4 : 2.0; e.mouth = 0; }
    }
  }
  // move the head toward its target, then let the neck follow
  const k = Math.min(1, dt * speedH);
  e.head.x += (tx - e.head.x) * k; e.head.y += (ty - e.head.y) * k;
  e.headH += (wantH - e.headH) * Math.min(1, dt * (speedH > 10 ? 14 : 4));
  const hx = e.head.x - e.neck[NECK - 1].x, hy = e.head.y - e.neck[NECK - 1].y;
  if (Math.hypot(hx, hy) > 0.01) e.headAng = Math.atan2(hy, hx);
  solveNeck(e);
  // the body is solid and hurts to touch
  if (d < 0.85 + R) { hurtPlayer(s, e.x, e.y); const push = 0.85 + R - d; move(s, p, (-dx / d) * push, (-dy / d) * push); }
  return [vx, vy];
}

// ---------- the grid ----------
export const cellAt = (s, x, y) => s.m.cells[Math.floor(y)]?.[Math.floor(x)];
export const structAt = (s, x, y) => s.struct[`${Math.floor(x)},${Math.floor(y)}`];
const secretAt = (s, x, y) => s.secrets[`${Math.floor(x)},${Math.floor(y)}`];
const angDiff = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
// an illusory bridge exists only in its view (HD-2D ones also need the camera turned to the right angle)
export function bridgeActive(s, st) {
  if (st.raisedT > 0) return true; // floated into place by Levitate
  if (st.view === "hd") return s.view === 1 && angDiff(s.camYaw, st.yaw) < 0.12;
  if (st.view === "top") return s.view === 0;
  return true;
}
// the heights you could stand at here: floor 0, a ledge top, a point on a stair, a bridge deck
export function surfaces(s, x, y) {
  const st = structAt(s, x, y);
  if (!st) return [0];
  if (st.kind === "block") return [st.h];
  if (st.kind === "stair") { const k = Math.max(0, Math.min(1, (st.edge - y) / st.cells.length)); return [st.from + (st.to - st.from) * k]; }
  if (st.kind === "bridge") return bridgeActive(s, st) ? [0, st.h] : [0];
  return [0];
}
export const topAt = (s, x, y) => Math.max(...surfaces(s, x, y));
// where something at height h ends up: a surface within a step, else the highest one below it (it falls), else null (blocked)
export function groundAt(s, x, y, h) {
  let best = null, below = null;
  for (const v of surfaces(s, x, y)) {
    if (Math.abs(v - h) <= STEP && (best === null || Math.abs(v - h) < Math.abs(best - h))) best = v;
    if (v < h && (below === null || v > below)) below = v;
  }
  return best ?? below;
}
const propAt = (s, x, y) => s.props[`${Math.floor(x)},${Math.floor(y)}`];
const doorAt = (s, x, y) => s.doors[`${Math.floor(x)},${Math.floor(y)}`];
// what stops a walker
// h: the walker's height; drop: may it step off a ledge (the player can, monsters can't)
export const conjuredAt = (s, x, y) => s.conjured.find((cj) => cj.x === Math.floor(x) && cj.y === Math.floor(y));
export function solidAt(s, x, y, fly = false, h = 0, drop = false) {
  const cj = conjuredAt(s, x, y);
  if (cj?.kind === "wall") return true;
  const c = cellAt(s, x, y);
  if (c === "~") return !fly && cj?.kind !== "slab"; // levitating (or a conjured slab) carries you over slime
  if (c === undefined || c === "#" || c === "T" || c === "|" || c === "b") return true;
  if (c === "S") return !secretAt(s, x, y).open;
  if (c === "D" || c === "G" || c === "B") return !doorAt(s, x, y).open;
  if (c === "u") return !propAt(s, x, y).broken;
  if (c === "C") return true;
  const ss = surfaces(s, x, y);
  if (ss.some((v) => Math.abs(v - h) <= STEP)) return false;
  return !(drop && ss.some((v) => v < h));
}
// what stops a shot at height h (it flies over slime, and over ledges lower than it)
function shotSolid(s, x, y, h = 0.6) {
  if (conjuredAt(s, x, y)?.kind === "wall" && h < 2.2) return true;
  const c = cellAt(s, x, y);
  if (c === "~" || c === "u" && propAt(s, x, y).broken) return false;
  if (c === undefined || c === "#" || c === "T" || c === "|" || c === "b" || c === "u" || c === "C") return h < WALL_H || c === undefined;
  if (c === "S") return !secretAt(s, x, y).open;
  if (c === "D" || c === "G" || c === "B") return !doorAt(s, x, y).open;
  const st = structAt(s, x, y);
  if (st && st.kind !== "bridge") return h < topAt(s, x, y) - 0.3; // shots skim over a ledge's lip
  return false;
}
// can a see b? (from height ah to height bh; walls, shelves, pillars and ledges block sight)
function sight(s, ax, ay, bx, by, ah = 0.6, bh = 0.6) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.25);
  for (let i = 1; i < n; i++) { const k = i / n, x = ax + (bx - ax) * k, y = ay + (by - ay) * k; if (shotSolid(s, x, y, ah + (bh - ah) * k) && cellAt(s, x, y) !== "u") return false; }
  return true;
}
function move(s, o, dx, dy, r = R, fly = false, drop = false) {
  const h = o.h || 0;
  const hit = (x, y) => solidAt(s, x - r, y - r, fly, h, drop) || solidAt(s, x + r, y - r, fly, h, drop) || solidAt(s, x - r, y + r, fly, h, drop) || solidAt(s, x + r, y + r, fly, h, drop);
  if (!hit(o.x + dx, o.y)) o.x += dx;
  if (!hit(o.x, o.y + dy)) o.y += dy;
}
// light a wall torch
function lightTorch(s, x, y) {
  const k = `${x},${y}`;
  if (cellAt(s, x + 0.5, y + 0.5) !== "T" || s.lit.has(k)) return false;
  s.lit.add(k); ev(s, "torch", { x: x + 0.5, y: y + 0.5 }); sfx("cast");
  return true;
}
const ev = (s, type, extra) => s.events.push({ type, ...extra });

// ---------- damage ----------
function damageEnemy(s, e, dmg, fromX, fromY, byFire, knock, part) {
  if (!e.alive || e.state === "bones" || e.state === "rise") return;
  e.hp -= dmg; e.hurt = 0.22; e.aggro = true;
  if (part?.head) ev(s, "headhit", { x: part.x, y: part.y });
  const dx = e.x - fromX, dy = e.y - fromY, d = Math.hypot(dx, dy) || 1;
  const k = e.type === "dragon" ? 0 : knock;
  e.kx = (dx / d) * k; e.ky = (dy / d) * k;
  if (e.hp > 0) { ev(s, "hit", { x: part ? part.x : e.x, y: part ? part.y : e.y, fire: byFire }); sfx("hit"); return; }
  if (e.type === "skeleton" && !byFire) {
    // knocked apart, not destroyed: it gets back up unless you burn the bones
    e.state = "bones"; e.st = 5; ev(s, "collapse", { x: e.x, y: e.y }); sfx("bones");
    return;
  }
  kill(s, e, byFire);
}
function kill(s, e, byFire) {
  e.alive = false; e.state = "dead"; s.stats.kills++;
  ev(s, "kill", { x: e.x, y: e.y, kind: e.type, fire: byFire }); sfx(e.type === "skeleton" ? "bones" : "kill");
  if (e.type === "dragon") {
    s.boss = "done";
    s.items.push({ type: "key", x: e.x, y: e.y, pop: 0 });
    for (const d of Object.values(s.doors)) if (d.kind === "G") d.open = true;
    ev(s, "bossdown", { x: e.x, y: e.y }); sfx("gate"); music("explore");
  }
}
function hurtPlayer(s, fromX, fromY, dmg = 1) {
  const p = s.p;
  if (p.inv > 0 || s.dead) return;
  if (p.ward > 0) { p.ward--; p.inv = 0.6; ev(s, "wardblock", { left: p.ward }); sfx("hit"); return; } // the ward takes it
  p.hp -= dmg; p.inv = 1.1;
  const dx = p.x - fromX, dy = p.y - fromY, d = Math.hypot(dx, dy) || 1;
  p.kx = (dx / d) * 9; p.ky = (dy / d) * 9;
  ev(s, "hurt"); sfx("hurt");
  if (p.hp <= 0) { s.dead = true; s.stats.deaths++; ev(s, "dead"); }
}
function breakProp(s, pr) {
  if (pr.kind !== "urn" || pr.broken) return;
  pr.broken = true; ev(s, "urn", { x: pr.x + 0.5, y: pr.y + 0.5 }); sfx("urn");
  if (pr.potion) s.items.push({ type: "potion", x: pr.x + 0.5, y: pr.y + 0.5, pop: 0 });
}
function openSecret(s, sec) {
  if (!sec || sec.open) return;
  sec.open = true; s.stats.secrets++;
  ev(s, "secret", { x: sec.x + 0.5, y: sec.y + 0.5, n: s.stats.secrets }); sfx("door");
}

// ---------- one step of the game ----------
// input: { mx, my } move vector in map space; melee / fire / drink: true on the frame pressed;
//        aim: optional { x, y } unit vector (first person); otherwise the facing direction
export function update(s, dt, input) {
  s.events.length = 0;
  s.time += dt;
  const p = s.p;
  if (s.won || s.dead) return;
  if (input.view !== undefined) s.view = input.view;
  if (input.camYaw !== undefined) s.camYaw = input.camYaw;
  // the scrying map: you move as normal while the world crawls, and it draws on your mana
  const mapping = !!input.map, wdt = mapping ? dt * MAP_SLOW : dt;
  if (mapping) {
    p.manaT = 0;
    if ((p.mapT += dt) >= MAP_DRAIN) { p.mapT = 0; p.mana = Math.max(0, p.mana - 1); if (p.mana === 0) ev(s, "mapfade"); }
  }
  p.quickT = Math.max(0, p.quickT - dt);
  if (p.wardT > 0 && (p.wardT -= dt) <= 0) { p.ward = 0; ev(s, "wardend"); }
  for (const sec of Object.values(s.secrets)) if (!sec.open && !sec.noticed && Math.hypot(sec.x + 0.5 - p.x, sec.y + 0.5 - p.y) < 2.6) sec.noticed = true;
  // remember what you've seen, for the map
  { const cx = Math.floor(p.x), cy = Math.floor(p.y), W = s.m.w;
    for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) if (x >= 0 && y >= 0 && x < W && y < s.m.h) s.seen[y * W + x] = 1; }

  // walking and facing
  let { mx = 0, my = 0 } = input;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  p.moving = len > 0.05;
  if (input.aim) p.face = Math.atan2(input.aim.y, input.aim.x);
  else if (p.moving && p.melee <= 0) p.face = Math.atan2(my, mx);
  p.dir = dirOf(p.face);
  if (p.moving) p.walk += dt * 7;
  const slow = (p.melee > 0 ? 0.45 : 1) * (p.lev > 0 ? 1.2 : 1) * (p.quickT > 0 ? 1.4 : 1);
  move(s, p, mx * SPEED * slow * dt + p.kx * dt, my * SPEED * slow * dt + p.ky * dt, R, p.lev > 0, true);
  // standing, climbing a stair, or falling (off a ledge, or when an illusory bridge vanishes under you)
  const under = structAt(s, p.x, p.y);
  if (under?.kind === "bridge" && !bridgeActive(s, under) && p.h > 0.6 && !p.falling) ev(s, "illusion", { x: p.x, y: p.y });
  const g = groundAt(s, p.x, p.y, p.h) ?? 0;
  if (p.falling || p.h - g > STEP) {
    if (!p.falling) { p.falling = true; p.vh = 0; p.fallFrom = p.h; }
    p.vh -= GRAV * dt; p.h += p.vh * dt;
    if (p.h <= g) { const f = p.fallFrom - g; p.h = g; p.falling = false; p.vh = 0; ev(s, "land", { fall: f }); if (f > 1.8) { p.inv = 0; hurtPlayer(s, p.x, p.y); } }
  } else p.h = g;
  // levitation: remember the last solid ground; if it runs out over slime you drop in
  if (p.lev > 0) {
    p.lev -= dt;
    if (p.lev <= 0) {
      p.lev = 0; ev(s, "levend");
      if (cellAt(s, p.x, p.y) === "~") { p.x = p.safeX; p.y = p.safeY; p.h = p.safeH || 0; ev(s, "fall"); p.inv = 0; hurtPlayer(s, p.x, p.y); }
    }
  }
  if (!p.falling && under?.kind !== "bridge" && !solidAt(s, p.x - R, p.y - R, false, p.h) && !solidAt(s, p.x + R, p.y + R, false, p.h) && !solidAt(s, p.x + R, p.y - R, false, p.h) && !solidAt(s, p.x - R, p.y + R, false, p.h)) { p.safeX = p.x; p.safeY = p.y; p.safeH = p.h; }
  p.kx *= Math.pow(0.001, dt); p.ky *= Math.pow(0.001, dt);
  p.inv = Math.max(0, p.inv - dt);
  p.cast = Math.max(0, p.cast - dt);
  p.fireCd = Math.max(0, p.fireCd - dt);
  if (p.mana < p.maxMana && (p.manaT += dt) >= MANA_REGEN) { p.mana++; p.manaT = 0; }

  const meleeAim = input.aim || DIRV[p.dir];
  const fireAim = input.aim || { x: Math.cos(p.face), y: Math.sin(p.face) };
  p.aim = p.cast > 0 ? fireAim : meleeAim;

  if (mapping) { input = { ...input, melee: false, cast: false, fire: false, castDown: false }; }
  // staff strike
  if (input.melee && p.melee <= 0 && p.cast <= 0) {
    p.melee = MELEE; p.meleeId++; ev(s, "swing"); sfx("swing");
    const st = STAFF[p.staffLv];
    for (const r of [0.6, 1.0]) {
      const x = p.x + meleeAim.x * r, y = p.y + meleeAim.y * r;
      if (cellAt(s, x, y) === "S" && !secretAt(s, x, y).open) ev(s, "thud", { x, y }); // too strong to smash: it needs unmaking
      const pr = propAt(s, x, y); if (pr && Math.abs((pr.h || 0) - p.h) < 0.8) breakProp(s, pr);
    }
  }
  if (p.melee > 0) {
    p.melee -= dt;
    const st = STAFF[p.staffLv];
    for (const e of s.enemies) {
      if (!e.alive || e.hit === p.meleeId) continue;
      if (e.type !== "dragon" && Math.abs((e.h || 0) - p.h) > 0.8) continue; // can't reach things on another level
      for (const c of hitCircles(e)) {
        const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy);
        if (d < st.reach + c.r * 0.6 && (dx * meleeAim.x + dy * meleeAim.y) / (d || 1) > st.cone) {
          e.hit = p.meleeId;
          damageEnemy(s, e, st.dmg * c.mul, p.x, p.y, false, st.knock, c);
          break;
        }
      }
    }
  }

  // spells: choose, then cast the chosen one
  // choosing a spell on its own clears any weave
  if (input.nextSpell) { const i = p.spells.indexOf(p.spell); p.spell = p.spells[(i + 1) % p.spells.length]; p.weave = null; ev(s, "spell", { spell: p.spell }); sfx("empty"); }
  if (input.pickSpell && p.spells.includes(input.pickSpell) && (p.spell !== input.pickSpell || p.weave)) { p.spell = input.pickSpell; p.weave = null; ev(s, "spell", { spell: p.spell }); sfx("empty"); }
  // weave a second spell into the chosen one
  if (input.weaveSpell && p.spells.includes(input.weaveSpell) && input.weaveSpell !== p.spell && p.weave !== input.weaveSpell) {
    p.weave = input.weaveSpell; ev(s, "spell", { spell: p.spell, weave: p.weave }); sfx("empty");
  }
  if (input.nextWeave) {
    const others = p.spells.filter((x) => x !== p.spell);
    const i = others.indexOf(p.weave);
    p.weave = i + 1 < others.length ? others[i + 1] : null; ev(s, "spell", { spell: p.spell, weave: p.weave }); sfx("empty");
  }
  // Fireball: a tap throws it; holding the button raises a flame on the staff instead (a torch that slowly uses mana)
  const holdable = input.castDown !== undefined && p.spell === "fire" && !p.weave;
  if (holdable && input.cast && p.fireCd <= 0 && p.melee <= 0) p.charging = 0;
  let release = false;
  if (p.charging >= 0) {
    if (input.castDown) {
      p.charging += dt;
      if (p.charging > HOLD && !p.torch && p.mana > 0) { p.torch = true; p.torchT = 0; ev(s, "torchon"); sfx("cast"); }
    } else { release = !p.torch; p.charging = -1; if (p.torch) { p.torch = false; ev(s, "torchoff"); } }
  }
  if (p.torch) {
    if ((p.torchT += dt) >= TORCH_DRAIN) { p.torchT = 0; p.mana--; p.manaT = 0; }
    if (p.mana <= 0) { p.torch = false; ev(s, "torchoff"); }
    else {
      p.manaT = 0; // no refilling while you burn it
      const tx = p.x + fireAim.x * 0.6, ty = p.y + fireAim.y * 0.6;
      for (const t of s.m.torches) if (Math.hypot(t.x + 0.5 - tx, t.y + 0.5 - ty) < 1.25) lightTorch(s, t.x, t.y);
    }
  }
  const wantCast = (input.cast && !holdable) || input.fire || release;
  if (wantCast && p.weave && !input.fire && p.fireCd <= 0 && p.melee <= 0) castWeave(s, input, fireAim);
  else if (wantCast && p.fireCd <= 0 && p.melee <= 0) {
    const spell = input.fire && !input.cast ? "fire" : p.spell, cost = SPELLS[spell].cost;
    if (spell === "heal" && p.hp >= p.maxHp) { ev(s, "fullhp"); p.fireCd = 0.25; }
    else if (p.mana < cost) { p.fireCd = 0.25; ev(s, "nomana"); sfx("empty"); }
    else {
      p.mana -= cost; p.fireCd = FIRE_CD; p.cast = CAST; p.aim = fireAim;
      if (spell === "fire") {
        // in first person the fireball follows where you look, up or down
        const f = FIRE[p.fireLv], pitch = input.pitch || 0, cp = Math.cos(pitch);
        s.shots.push({ kind: "fire", x: p.x + fireAim.x * 0.35, y: p.y + fireAim.y * 0.35, h: p.h + (input.pitch !== undefined ? 0.95 : 0.6), vh: Math.sin(pitch) * f.speed,
          vx: fireAim.x * f.speed * cp, vy: fireAim.y * f.speed * cp, r: f.r, dmg: f.dmg, blast: f.blast, life: 1.5, lv: p.fireLv, t: 0 });
        ev(s, "cast"); sfx("cast");
      } else if (spell === "lightning") castLightning(s, fireAim, input.pitch);
      else if (spell === "heal") { p.hp = Math.min(p.maxHp, p.hp + 1); ev(s, "heal"); sfx("potion"); }
      else if (spell === "disenchant") castDisenchant(s, fireAim);
      else if (spell === "enchant") castEnchant(s, fireAim, "wall");
      else if (spell === "levitate") {
        p.lev = LEVITATE_TIME; ev(s, "levitate"); sfx("power");
        // any broken walkway close by: its stones float up and lock together
        for (const st of s.bridgeList) if (st.cells.some(([x, y]) => Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < RAISE_RANGE)) { st.raisedT = RAISE_TIME; st.warned = false; ev(s, "raise", { x: st.cells[0][0] + 0.5, y: st.cells[0][1] + 0.5 }); }
      }
    }
  }

  // potion
  if (input.drink) {
    if (p.potions > 0 && p.hp < p.maxHp) { p.potions--; p.hp = Math.min(p.maxHp, p.hp + POTION_HEAL); s.stats.potions++; ev(s, "drink"); sfx("potion"); }
    else ev(s, p.potions > 0 ? "fullhp" : "nopotion");
  }

  updateWisps(s, wdt);
  updateConjured(s, wdt);
  for (const st of s.bridgeList) if (st.raisedT > 0) {
    st.raisedT -= wdt;
    if (st.raisedT < 1.5 && !st.warned) { st.warned = true; ev(s, "raisewarn"); }
    if (st.raisedT <= 0) { st.raisedT = 0; ev(s, "raiseend"); }
  }
  updateShots(s, wdt);
  updateEnemies(s, wdt);
  updateWorld(s, dt);
}

// ---------- weaves: two spells at once ----------
function castWeave(s, input, aim) {
  const p = s.p, key = comboKey(p.spell, p.weave), c = COMBOS[key];
  if (!c) return;
  if (p.mana < c.cost) { p.fireCd = 0.25; ev(s, "nomana"); sfx("empty"); return; }
  if ((key === "heal+lightning") && p.hp >= p.maxHp && false) return;
  p.mana -= c.cost; p.fireCd = FIRE_CD + 0.1; p.cast = CAST; p.aim = aim;
  if (!s.weavesFound.has(key)) { s.weavesFound.add(key); ev(s, "newweave", { key, name: c.name, desc: c.desc }); }
  ev(s, "weave", { key, name: c.name }); sfx("power");
  const pitch = input.pitch || 0, eye = p.h + (input.pitch !== undefined ? 0.95 : 0.6);
  if (key === "fire+lightning") { // Storm Orb
    const f = FIRE[p.fireLv], cp = Math.cos(pitch);
    s.shots.push({ kind: "fire", storm: true, x: p.x + aim.x * 0.35, y: p.y + aim.y * 0.35, h: eye, vh: Math.sin(pitch) * 7, vx: aim.x * 7 * cp, vy: aim.y * 7 * cp, r: 0.24, dmg: f.dmg + 1, blast: 1.2, life: 1.6, lv: 2, t: 0 });
    sfx("cast");
  } else if (key === "fire+levitate") { // Wisp
    s.wisps.push({ x: p.x + aim.x * 0.9, y: p.y + aim.y * 0.9, h: p.h + 1.5, life: 20, t: 0 });
  } else if (key === "fire+heal") { // Purging Flame
    for (const e of s.enemies) {
      if (!e.alive || (e.type !== "dragon" && Math.abs((e.h || 0) - p.h) > 1)) continue;
      const near = hitCircles(e).some((cc) => Math.hypot(cc.x - p.x, cc.y - p.y) < 2.3 + cc.r);
      if (!near) continue;
      if (e.state === "bones") burnBones(s, e);
      else damageEnemy(s, e, e.type === "dragon" ? 1 : 2, p.x, p.y, true, 6);
    }
    p.hp = Math.min(p.maxHp, p.hp + 1);
    ev(s, "purge", { x: p.x, y: p.y }); sfx("boom");
  } else if (key === "heal+lightning") { // Quickening
    p.hp = Math.min(p.maxHp, p.hp + 1); p.quickT = 6; ev(s, "quick");
  } else if (key === "heal+levitate") { // Ward
    p.ward = 2; p.wardT = 12; ev(s, "ward");
  } else if (key === "enchant+fire") { // Flame Wall
    castEnchant(s, aim, "fire");
  } else if (key === "levitate+lightning") { // Skybolt: everything above you, any view
    const pts = [[p.x, p.y, eye]], hit = [];
    for (const e of s.enemies) {
      if (!e.alive || (e.h || 0) < p.h + 0.8) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > 8 || !sight(s, p.x, p.y, e.x, e.y, eye, (e.h || 0) + 0.55)) continue;
      hit.push([d, e]);
    }
    hit.sort((a, b) => a[0] - b[0]);
    for (const [, e] of hit.slice(0, 3)) {
      pts.push([e.x, e.y, (e.h || 0) + 0.55]);
      if (e.state === "bones") burnBones(s, e); else { damageEnemy(s, e, 3, p.x, p.y, true, 2); if (e.alive) e.stun = 1.5; }
    }
    if (hit.length === 0) pts.push([p.x + aim.x * 0.5, p.y + aim.y * 0.5, WALL_H - 0.1]);
    ev(s, "bolt", { pts, hits: hit.length }); sfx("boom");
  }
}

// Disenchant: a wave that unmakes magic in front of you
function castDisenchant(s, aim) {
  const p = s.p, inFront = (x, y, r = DISPEL_RANGE) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); return d < 1.3 || (d < r && (dx * aim.x + dy * aim.y) / d > 0.55); };
  let found = 0;
  for (const sec of Object.values(s.secrets)) if (!sec.open && inFront(sec.x + 0.5, sec.y + 0.5)) { openSecret(s, sec); found++; }
  for (const cj of s.conjured) if (inFront(cj.x + 0.5, cj.y + 0.5)) cj.life = Math.min(cj.life, 0.01);
  for (const e of s.enemies) {
    if (!e.alive || !inFront(e.x, e.y) || Math.abs((e.h || 0) - p.h) > 2.5) continue;
    if (e.type === "hollow") { damageEnemy(s, e, 2, p.x, p.y, true, 8); if (e.alive) e.stun = 1.2; } // spirits come apart
    else if (e.type === "gargoyle") damageEnemy(s, e, 1, p.x, p.y, true, 0); // the magic holding the stone together cracks
  }
  ev(s, "dispel", { x: p.x + aim.x * 1.5, y: p.y + aim.y * 1.5, aimX: aim.x, aimY: aim.y, found }); sfx("cast");
}
// Enchant: stone (or fire) conjured in a short line across your path, 1.6 tiles ahead
function castEnchant(s, aim, kind) {
  const p = s.p;
  let tx = Math.floor(p.x + aim.x * 1.6), ty = Math.floor(p.y + aim.y * 1.6);
  // a pressure plate roughly in front of you pulls the stone onto it
  const plate = kind !== "fire" && s.plates.find((pl) => { const dx = pl.x + 0.5 - p.x, dy = pl.y + 0.5 - p.y, d = Math.hypot(dx, dy); return d > 0.6 && d < 3.2 && (dx * aim.x + dy * aim.y) / d > 0.6; });
  if (plate) { tx = plate.x; ty = plate.y; }
  const sideX = Math.abs(aim.x) > Math.abs(aim.y) ? 0 : 1, sideY = 1 - sideX;
  const onPlate = s.plates.some((pl) => pl.x === tx && pl.y === ty);
  // over slime it lays a path of slabs ahead of you; on a plate, a single block; otherwise a wall across your path
  const ax = Math.abs(aim.x) > Math.abs(aim.y) ? Math.sign(aim.x) : 0, ay = ax ? 0 : Math.sign(aim.y);
  const first = [Math.floor(p.x + ax * 0.9), Math.floor(p.y + ay * 0.9)];
  const overSlime = kind !== "fire" && (s.m.cells[first[1]]?.[first[0]] === "~" || s.m.cells[ty]?.[tx] === "~");
  const start = s.m.cells[first[1]]?.[first[0]] === "~" ? first : [tx, ty];
  const cells = onPlate ? [[tx, ty]] : overSlime ? [0, 1, 2, 3].map((k) => [start[0] + ax * k, start[1] + ay * k]).filter(([x, y]) => s.m.cells[y]?.[x] === "~")
    : [[tx, ty], [tx + sideX, ty + sideY], [tx - sideX, ty - sideY]];
  let made = 0;
  for (const [x, y] of cells) {
    const c = s.m.cells[y]?.[x];
    if (c === undefined || "#TSb|uCDGB".includes(c) || s.struct[`${x},${y}`] || conjuredAt(s, x + 0.5, y + 0.5)) continue;
    if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < 0.9) continue; // never inside you
    const k = kind === "fire" ? "fire" : c === "~" ? "slab" : "wall";
    if (k === "wall" && s.enemies.some((e) => e.alive && e.type !== "dragon" && Math.hypot(e.x - x - 0.5, e.y - y - 0.5) < 0.55)) continue;
    s.conjured.push({ x, y, kind: k, life: k === "fire" ? FLAMEWALL_TIME : CONJURE_TIME, t: 0, warned: false });
    made++;
  }
  ev(s, made ? "conjure" : "conjurefail", { kind, x: tx + 0.5, y: ty + 0.5, plate: onPlate }); sfx(made ? "door" : "empty");
}
function updateConjured(s, dt) {
  for (const cj of s.conjured) {
    cj.life -= dt; cj.t += dt;
    if (cj.kind === "fire") { // the flame wall burns what crosses it and lights nearby torches
      for (const t of s.m.torches) if (Math.hypot(t.x + 0.5 - cj.x - 0.5, t.y + 0.5 - cj.y - 0.5) < 1.6) lightTorch(s, t.x, t.y);
      for (const e of s.enemies) {
        if (!e.alive || (e.h || 0) > 0.8 || !hitCircles(e).some((c) => Math.abs(c.x - cj.x - 0.5) < 0.5 + c.r * 0.5 && Math.abs(c.y - cj.y - 0.5) < 0.5 + c.r * 0.5)) continue;
        if (e.state === "bones") { burnBones(s, e); continue; }
        if ((e.flameT = (e.flameT || 0) - dt) <= 0) { e.flameT = 0.5; damageEnemy(s, e, 1, cj.x + 0.5, cj.y + 0.5, true, 3); }
      }
    }
    if (cj.life < 2 && !cj.warned && cj.kind !== "fire") { cj.warned = true; ev(s, "conjurewarn"); }
  }
  const gone = s.conjured.filter((cj) => cj.life <= 0);
  if (gone.length) { s.conjured = s.conjured.filter((cj) => cj.life > 0); for (const g of gone) ev(s, "unconjure", { x: g.x + 0.5, y: g.y + 0.5, kind: g.kind }); }
  // pressure plates: held down by you, or by a conjured block sitting on them; the bars rise while any plate is down
  let anyDown = false;
  for (const pl of s.plates) {
    const was = pl.down;
    pl.down = s.conjured.some((cj) => cj.x === pl.x && cj.y === pl.y && cj.kind === "wall") || (Math.floor(s.p.x) === pl.x && Math.floor(s.p.y) === pl.y && s.p.h < 0.3);
    if (pl.down !== was) { ev(s, pl.down ? "platedown" : "plateup", { x: pl.x + 0.5, y: pl.y + 0.5 }); sfx(pl.down ? "gate" : "door"); }
    anyDown ||= pl.down;
  }
  for (const d of Object.values(s.doors)) if (d.kind === "B") {
    // bars don't drop on you: they stay up while you're standing in the doorway
    const standing = Math.floor(s.p.x) === d.x && Math.floor(s.p.y) === d.y;
    d.open = anyDown || (d.open && standing);
  }
}

// chain lightning from a point (the Storm Orb's burst)
function chainFrom(s, x, y, h) {
  const pts = [[x, y, h]], hit = new Set();
  let cx = x, cy = y, ch = h;
  for (let n = 0; n < 3; n++) {
    let best = null, bd = 3.6;
    for (const e of s.enemies) {
      if (!e.alive || hit.has(e)) continue;
      const eh = (e.h || 0) + 0.55, d = Math.hypot(e.x - cx, e.y - cy);
      if (d < bd && (e.type === "dragon" || Math.abs(eh - ch) < 1.2)) { best = e; bd = d; }
    }
    if (!best) break;
    hit.add(best); const bh = best.type === "dragon" ? 1.2 : (best.h || 0) + 0.55;
    pts.push([best.x, best.y, bh]);
    if (best.state === "bones") burnBones(s, best); else { damageEnemy(s, best, 2, cx, cy, true, 3); if (best.alive) best.stun = 1.0; }
    cx = best.x; cy = best.y; ch = bh;
  }
  if (pts.length > 1) ev(s, "bolt", { pts, hits: hit.size });
}

// wisps: floating flames that light the room and burn whatever comes close
function updateWisps(s, dt) {
  for (const w of s.wisps) {
    w.life -= dt; w.t += dt;
    for (const t of s.m.torches) if (Math.hypot(t.x + 0.5 - w.x, t.y + 0.5 - w.y) < 1.6) lightTorch(s, t.x, t.y);
    for (const e of s.enemies) {
      if (!e.alive || Math.abs((e.h || 0) + 0.55 - w.h) > 1.6) continue;
      if (!hitCircles(e).some((c) => Math.hypot(c.x - w.x, c.y - w.y) < 0.9 + c.r)) continue;
      if (e.state === "bones") { burnBones(s, e); continue; }
      if ((e.wispT = (e.wispT || 0) - dt) <= 0) { e.wispT = 0.8; damageEnemy(s, e, 1, w.x, w.y, true, 4); }
    }
    if (w.life <= 0) ev(s, "wispout", { x: w.x, y: w.y });
  }
  s.wisps = s.wisps.filter((w) => w.life > 0);
}

// lightning: the nearest enemy in front of you that you can see, then it jumps to up to two more nearby
function castLightning(s, aim, pitch) {
  const p = s.p, hit = new Set(), eye = p.h + (pitch !== undefined ? 0.95 : 0.6), pts = [[p.x + aim.x * 0.4, p.y + aim.y * 0.4, eye]];
  // it strikes what you aim at: in first person, looking up or down picks targets on other levels
  const nearest = (fx, fy, fh, range, cone) => {
    let best = null, bd = range;
    for (const e of s.enemies) {
      if (!e.alive || hit.has(e)) continue;
      const eh = (e.h || 0) + 0.55;
      for (const c of hitCircles(e)) {
        const dx = c.x - fx, dy = c.y - fy, d = Math.hypot(dx, dy);
        if (d > bd || (cone && (dx * aim.x + dy * aim.y) / (d || 1) < 0.45)) continue;
        if (e.type !== "dragon") {
          if (cone) { if (Math.abs(Math.atan2(eh - fh, d) - (pitch || 0)) > 0.35) continue; }
          else if (Math.abs(eh - fh) > 1.0) continue;
        }
        if (!sight(s, fx, fy, c.x, c.y, fh, e.type === "dragon" ? fh : eh)) continue;
        best = { e, c, h: e.type === "dragon" ? null : eh }; bd = d;
      }
    }
    return best;
  };
  let cur = nearest(p.x, p.y, eye, BOLT_RANGE, true);
  for (let n = 0; cur && n < 3; n++) {
    hit.add(cur.e); pts.push([cur.c.x, cur.c.y, cur.h]);
    const e = cur.e;
    if (e.state === "bones") burnBones(s, e);
    else { damageEnemy(s, e, BOLT_DMG * cur.c.mul, p.x, p.y, true, 3, cur.c); if (e.alive) e.stun = e.type === "dragon" ? 1.2 : 1.0; }
    cur = nearest(cur.c.x, cur.c.y, cur.h ?? eye, BOLT_CHAIN, false);
  }
  if (pts.length === 1) { // nothing to hit: the bolt cracks into the dark ahead
    const sp = Math.sin(pitch || 0), cp = Math.cos(pitch || 0);
    let d = 0; while (d < BOLT_RANGE && !shotSolid(s, p.x + aim.x * cp * (d + 0.25), p.y + aim.y * cp * (d + 0.25), eye + sp * (d + 0.25)) && eye + sp * d > 0 && eye + sp * d < WALL_H) d += 0.25;
    pts.push([p.x + aim.x * cp * d, p.y + aim.y * cp * d, eye + sp * d]);
  }
  ev(s, "bolt", { pts, hits: hit.size }); sfx("boom"); sfx("cast");
}

function explode(s, sh) {
  ev(s, "boom", { x: sh.x, y: sh.y, big: sh.blast > 0 }); sfx(sh.blast > 0 ? "boom" : "fizzle");
  if (sh.storm) chainFrom(s, sh.x, sh.y, sh.h ?? 0.6);
  if (sh.blast > 0) {
    for (const e of s.enemies) {
      if (!e.alive) continue;
      const c = hitCircles(e).find((c) => Math.hypot(c.x - sh.x, c.y - sh.y) < sh.blast + c.r);
      if (c) { if (e.state === "bones") burnBones(s, e); else if (e !== sh.hitEnemy) damageEnemy(s, e, 1, sh.x, sh.y, true, 6, c); }
    }
    for (const pr of Object.values(s.props)) if (Math.hypot(pr.x + 0.5 - sh.x, pr.y + 0.5 - sh.y) < sh.blast) breakProp(s, pr);
  }
}
function burnBones(s, e) {
  if (e.state !== "bones") return;
  kill(s, e, true);
  ev(s, "burn", { x: e.x, y: e.y });
}

function updateShots(s, dt) {
  const p = s.p;
  for (const sh of s.shots) {
    sh.t += dt; sh.life -= dt;
    const steps = 3;
    if (sh.h === undefined) sh.h = 0.6;
    for (let k = 0; k < steps && sh.life > 0; k++) {
      sh.x += sh.vx * dt / steps; sh.y += sh.vy * dt / steps; sh.h += (sh.vh || 0) * dt / steps;
      if (sh.h < 0.04 || sh.h > WALL_H - 0.05) { sh.life = 0; if (sh.kind === "fire") explode(s, sh); break; } // hit the floor or the ceiling
      if (shotSolid(s, sh.x, sh.y, sh.h)) {
        // fire smashes urns and cracked walls and lights torches; everything else just stops it
        const pr = propAt(s, sh.x, sh.y);
        if (sh.kind === "fire") {
          if (pr && Math.abs((pr.h || 0) + 0.4 - sh.h) < 0.8) breakProp(s, pr);
          if (cellAt(s, sh.x, sh.y) === "T" && sh.h < 2.6) lightTorch(s, Math.floor(sh.x), Math.floor(sh.y));
        }
        sh.x -= sh.vx * dt / steps; sh.y -= sh.vy * dt / steps;
        sh.life = 0;
        if (sh.kind === "fire") explode(s, sh); else if (sh.kind === "flame") ev(s, "flamewall", { x: sh.x, y: sh.y }); else ev(s, "clatter", { x: sh.x, y: sh.y });
        break;
      }
      if (sh.kind === "fire") {
        for (const e of s.enemies) {
          if (!e.alive) continue;
          if (e.type !== "dragon" && Math.abs((e.h || 0) + 0.55 - sh.h) > (e.type === "gargoyle" ? 0.8 : 0.65)) continue; // flew over or under it
          const c = hitCircles(e).find((c) => Math.hypot(c.x - sh.x, c.y - sh.y) < c.r + sh.r);
          if (c) {
            if (e.state === "bones") burnBones(s, e);
            else damageEnemy(s, e, sh.dmg * c.mul, sh.x - sh.vx, sh.y - sh.vy, true, 5, c);
            sh.hitEnemy = e; sh.life = 0; explode(s, sh); break;
          }
        }
      } else if (Math.hypot(p.x - sh.x, p.y - sh.y) < R + sh.r && Math.abs(p.h + 0.6 - sh.h) < 0.9) {
        hurtPlayer(s, sh.x - sh.vx, sh.y - sh.vy); sh.life = 0;
      }
    }
  }
  s.shots = s.shots.filter((sh) => sh.life > 0);
}

function updateEnemies(s, dt) {
  const p = s.p;
  for (const e of s.enemies) {
    if (!e.alive) continue;
    e.t += dt; e.hurt = Math.max(0, e.hurt - dt); e.cd = Math.max(0, e.cd - dt);
    // stunned by lightning: frozen in place (the dragon drops whatever it was doing and its head sags)
    if (e.stun > 0) {
      if (e.type === "dragon") { if (e.state !== "idle") { e.state = "recover"; e.st = Math.max(e.st, e.stun); e.mouth = 0; } e.stun = 0; }
      else { e.stun -= dt; if (e.state === "wind" || e.state === "strike") e.state = "walk"; continue; }
    }
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 0.001;
    if (Math.abs(dx) > 0.05) e.face = dx > 0 ? 1 : -1;
    const eh = e.h || 0, level = Math.abs(eh - p.h) < 0.8; // on the same level as you?
    const sees = d < 9 && sight(s, e.x, e.y, p.x, p.y, eh + 0.6, p.h + 0.6);
    if (sees && d < (e.type === "hollow" ? 6 : 8) && !e.aggro) { e.aggro = true; ev(s, "spot", { kind: e.type }); }
    if (d > 13) e.aggro = false;
    let vx = 0, vy = 0;
    const def = ENEMY[e.type];

    if (e.type === "hollow") {
      if (e.aggro) { vx = dx / d; vy = dy / d; }
      else { vx = e.hx + Math.cos(e.t * 0.7) * 1.2 - e.x; vy = e.hy + Math.sin(e.t * 0.9) * 0.8 - e.y; }
      if (d < e.r + R + 0.05 && level) hurtPlayer(s, e.x, e.y);
      const sp = e.hurt > 0 ? 0 : def.speed;
      vx *= sp; vy *= sp;
    } else if (e.type === "skeleton") {
      e.st -= dt;
      if (e.state === "bones") {
        if (e.st <= 0) { e.state = "rise"; e.st = 0.7; ev(s, "rise", { x: e.x, y: e.y }); sfx("rise"); }
      } else if (e.state === "rise") {
        if (e.st <= 0) { e.state = "walk"; e.hp = e.maxHp; }
      } else if (e.state === "wind") {
        if (e.st <= 0) { e.state = "strike"; e.st = 0.25; if (d < 1.3 && level) hurtPlayer(s, e.x, e.y); ev(s, "strike", { x: e.x, y: e.y }); }
      } else if (e.state === "strike") {
        if (e.st <= 0) { e.state = "walk"; e.cd = 0.6; }
      } else {
        if (e.aggro) {
          if (d < 1.0 && e.cd <= 0) { e.state = "wind"; e.st = 0.45; }
          else if (d > 0.7) { vx = dx / d * def.speed; vy = dy / d * def.speed; }
        }
        if (e.hurt > 0) { vx = vy = 0; }
      }
    } else if (e.type === "dragon") {
      [vx, vy] = updateDragon(s, e, dt, d, dx, dy);
    } else if (e.type === "gargoyle") {
      // perched high: spits green fire down at you whenever it can see you
      e.st -= dt;
      if (e.state === "wind") {
        if (e.st <= 0) {
          const sh0 = eh + 0.55, th = p.h + 0.6, sp = 5, tt = d / sp;
          s.shots.push({ kind: "spit", x: e.x + dx / d * 0.3, y: e.y + dy / d * 0.3, h: sh0, vh: (th - sh0) / tt, vx: dx / d * sp, vy: dy / d * sp, r: 0.18, life: 3, t: 0 });
          ev(s, "spit", { x: e.x, y: e.y }); sfx("cast");
          e.state = "walk"; e.cd = 2.2 + Math.random() * 0.8;
        }
      } else if (sees && d < 9 && e.cd <= 0) { e.state = "wind"; e.st = 0.55; }
      e.kx = e.ky = 0;
    }

    move(s, e, vx * dt + e.kx * dt, vy * dt + e.ky * dt, e.r);
    if (e.type !== "dragon" && e.type !== "gargoyle") e.h = groundAt(s, e.x, e.y, e.h || 0) ?? e.h;
    e.kx *= Math.pow(0.0005, dt); e.ky *= Math.pow(0.0005, dt);
  }
  // keep enemies from stacking on each other
  const live = s.enemies.filter((e) => e.alive && e.state !== "bones" && e.type !== "dragon");
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
    if (d > 0 && d < min) { const push = (min - d) / 2; move(s, a, -dx / d * push, -dy / d * push, a.r); move(s, b, dx / d * push, dy / d * push, b.r); }
  }
}

function updateWorld(s, dt) {
  const p = s.p;
  // which room are we in?
  const room = s.rooms.find((r) => p.x >= r.x0 && p.x < r.x1 + 1 && p.y >= r.y0 && p.y < r.y1 + 1) || null;
  if (room && room !== s.room) {
    s.checkpoint = room.spawn;
    for (let y = room.y0 - 1; y <= room.y1 + 1; y++) for (let x = room.x0 - 1; x <= room.x1 + 1; x++) s.seen[y * s.m.w + x] = 1;
    if (!s.seenRooms.has(room.name)) {
      s.seenRooms.add(room.name);
      const dark = !s.m.torches.some((t) => s.lit.has(`${t.x},${t.y}`) && t.x >= room.x0 - 1 && t.x <= room.x1 + 1 && t.y >= room.y0 - 1 && t.y <= room.y1 + 1);
      ev(s, "room", { name: room.name, hint: room.hint, dark });
    }
  }
  s.room = room || s.room;
  // the boss fight starts when you step past the pillars, and the portcullis drops behind you
  if (room?.boss && s.boss === "idle" && p.x > room.x0 + 1.2 && s.bossRef?.alive) {
    s.boss = "fight"; s.bossRef.state = "walk"; s.bossRef.aggro = true; s.bossRef.cd = 1.8;
    for (const d of Object.values(s.doors)) if (d.kind === "G") d.open = false;
    for (const t of s.m.torches) if (t.x >= room.x0 - 1 && t.x <= room.x1 + 1 && t.y >= room.y0 - 1 && t.y <= room.y1 + 1) lightTorch(s, t.x, t.y); // the chapel flares up
    ev(s, "boss"); sfx("gate"); sfx("roar"); music("boss");
  }
  for (const d of Object.values(s.doors)) d.t += ((d.open ? 1 : 0) - d.t) * Math.min(1, dt * 5);

  // pickups
  for (const it of s.items) {
    if (it.taken) continue;
    if (it.pop !== undefined) it.pop = Math.min(1, it.pop + dt * 3);
    if ((it.pop ?? 1) < 1 || Math.hypot(p.x - it.x, p.y - it.y) > 0.6 || Math.abs((it.h || 0) - p.h) > 0.7) continue;
    if (it.type === "potion") {
      if (p.potions < MAX_POTIONS) { p.potions++; it.taken = true; ev(s, "potion"); sfx("pickup"); }
      else if (p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + POTION_HEAL); it.taken = true; ev(s, "drink"); sfx("potion"); }
    } else if (it.type === "key") { p.hasKey = true; it.taken = true; ev(s, "key"); sfx("key"); }
    else if (it.type === "tome") { p.fireLv = 2; it.taken = true; s.stats.upgrades++; ev(s, "tome"); sfx("power"); }
    else if (it.type === "heart") { p.maxHp++; p.hp = p.maxHp; it.taken = true; s.stats.upgrades++; ev(s, "heartup"); sfx("power"); }
    else if (it.type === "staff") { p.staffLv = 2; it.taken = true; s.stats.upgrades++; ev(s, "staff"); sfx("power"); }
    else if (it.type === "scroll") { if (!p.spells.includes(it.spell)) p.spells.push(it.spell); p.spells.sort((a, b) => SPELL_ORDER.indexOf(a) - SPELL_ORDER.indexOf(b)); p.spell = it.spell; it.taken = true; s.stats.upgrades++; ev(s, "learn", { spell: it.spell }); sfx("power"); }
  }
  // chests open when you walk up to them
  for (const pr of Object.values(s.props)) {
    if (pr.kind !== "chest" || pr.open) continue;
    if (Math.hypot(p.x - pr.x - 0.5, p.y - pr.y - 0.5) < 1.0 && Math.abs((pr.h || 0) - p.h) < 0.6) {
      pr.open = true; ev(s, "chest", { x: pr.x + 0.5, y: pr.y + 0.5, h: pr.h || 0 }); sfx("chest");
      s.items.push({ type: pr.content, x: pr.x + 0.5, y: pr.y + 1.35, h: pr.h || 0, pop: 0 });
    }
  }
  // the locked door
  for (const d of Object.values(s.doors)) {
    if (d.kind === "D" && !d.open && p.hasKey && Math.hypot(p.x - d.x - 0.5, p.y - d.y - 0.5) < 1.0) { d.open = true; ev(s, "door"); sfx("door"); }
    if (d.kind === "D" && !d.open && !p.hasKey && Math.hypot(p.x - d.x - 0.5, p.y - d.y - 0.5) < 1.0 && s.time > (s.lockedT || 0)) { s.lockedT = s.time + 4; ev(s, "locked"); }
  }
  const ex = s.m.exit;
  if (Math.hypot(p.x - ex.x - 0.5, p.y - ex.y - 0.5) < 0.5) { s.won = true; ev(s, "win"); sfx("win"); music("explore"); }
}

// Back on your feet at the last room you entered. Living enemies go home; a boss fight starts over.
export function respawn(s) {
  const p = s.p;
  [p.x, p.y] = s.checkpoint;
  p.hp = p.maxHp; p.mana = p.maxMana; p.inv = 1.5; p.kx = p.ky = 0; p.melee = p.cast = 0; p.lev = 0; p.safeX = p.x; p.safeY = p.y;
  p.h = topAt(s, p.x, p.y); p.falling = false; p.vh = 0; p.torch = false; p.charging = -1; p.quickT = 0;
  s.shots = [];
  for (const e of s.enemies) {
    if (!e.alive) continue;
    e.x = e.hx; e.y = e.hy; e.h = e.hh || 0; e.hp = e.maxHp; e.aggro = false; e.kx = e.ky = 0;
    e.state = e.type === "dragon" ? "idle" : "walk";
    if (e.type === "dragon") resetDragon(e);
  }
  if (s.boss === "fight") { s.boss = "idle"; for (const d of Object.values(s.doors)) if (d.kind === "G") d.open = true; music("explore"); }
  s.dead = false;
}

// Keyboard state shared by the views
export function keyboard() {
  const down = new Set(); let pressed = new Set(), shifted = new Set();
  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) e.preventDefault();
    if (!down.has(e.code)) { pressed.add(e.code); if (e.shiftKey) shifted.add(e.code); } // remember if Shift was down at that moment
    down.add(e.code);
  });
  addEventListener("keyup", (e) => down.delete(e.code));
  addEventListener("blur", () => down.clear());
  return {
    held: (...c) => c.some((k) => down.has(k)),
    hit: (...c) => c.some((k) => pressed.has(k)),
    shiftHit: (...c) => c.some((k) => shifted.has(k)),
    endFrame() { pressed = new Set(); shifted = new Set(); },
  };
}
