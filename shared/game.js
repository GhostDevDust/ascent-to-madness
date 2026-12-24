// The game rules, shared by all three views. Everything is in tile units: x across, y down the map.
// Each view feeds input in, calls update(), draws the state, and reacts to state.events (sounds, effects, messages).
import { sfx, music, MELEE, CAST } from "./art.js";
import * as LEVEL1 from "./level1.js";
export { generateFloor, tierOf } from "./floorgen.js";
let WOOD = LEVEL1.WOOD;

export const R = 0.3; // player radius
const SPEED = 3.2, FIRE_CD = 0.32, MANA_REGEN = 1.1, POTION_HEAL = 2, MAX_POTIONS = 3;
// Rites: the utility spells. Pick one (4-6, G, mouse wheel) and cast it with F. Scrolls teach new ones.
export const SPELLS = {
  heal: { name: "Heal", cost: 3 },
  disenchant: { name: "Disenchant", cost: 2 },
  enchant: { name: "Enchant", cost: 3 },
};
export const SPELL_ORDER = ["heal", "disenchant", "enchant"];
// Spell builds: an element plus a shape. Each of the three spell buttons holds one build; change them in the pause menu.
export const ELEMENTS = { fire: { name: "Fire" }, ice: { name: "Ice" }, lightning: { name: "Lightning" }, levitate: { name: "Levitate" } };
export const ELEMENT_ORDER = ["fire", "ice", "lightning", "levitate"];
export const SHAPES = { projectile: { name: "Projectile", short: "Bolt" }, aoe: { name: "Area", short: "Area" }, self: { name: "Self", short: "Self" }, blade: { name: "Blade", short: "Blade" } };
export const SHAPE_ORDER = ["projectile", "aoe", "self", "blade"];
export const BUILDS = {
  "fire:projectile": { name: "Fireball", cost: 1, desc: "flies straight and lights torches; hold the button to raise a flame on your staff" },
  "fire:aoe": { name: "Fire Ring", cost: 3, desc: "a ring of fire around you; burns everything close, bones included" },
  "fire:self": { name: "Ember Cloak", cost: 2, desc: "8 s wreathed in flame: you light the way, catch torches, and burn whatever touches you" },
  "ice:projectile": { name: "Frost Shard", cost: 1, desc: "freezes what it hits, and turns slime it flies over into ice you can walk on" },
  "ice:aoe": { name: "Frost Nova", cost: 3, desc: "freezes everything around you, and the slime at your feet" },
  "ice:self": { name: "Ice Armor", cost: 3, desc: "blocks the next two hits and freezes whoever struck you" },
  "lightning:projectile": { name: "Chain Lightning", cost: 2, desc: "instant; leaps between enemies, stuns them, burns bones" },
  "lightning:aoe": { name: "Thunderclap", cost: 3, desc: "strikes up to four enemies around you, high or low" },
  "lightning:self": { name: "Quickening", cost: 2, desc: "6 s of speed, and your staff strikes shock and stun" },
  "levitate:projectile": { name: "Lift", cost: 2, desc: "an orb that leaves its target floating helpless, then drops it; plucks gargoyles off their perches" },
  "levitate:aoe": { name: "Updraft", cost: 3, desc: "lifts every enemy around you, and floats broken walkways into place" },
  "levitate:self": { name: "Levitate", cost: 2, desc: "float for 4 s over slime; lifts broken walkways nearby" },
  // Blade: the staff is enchanted into a sword for a while: heavier, longer strikes (the armoured dead can't shrug
  // them off), each with its element's bite
  "fire:blade": { name: "Flame Sword", cost: 3, desc: "your staff burns into a sword for 9 s: heavy strikes that set things alight, burn bones and light torches" },
  "ice:blade": { name: "Frost Blade", cost: 3, desc: "a sword of ice for 9 s: heavy strikes that freeze what they hit" },
  "lightning:blade": { name: "Storm Sword", cost: 3, desc: "a sword of lightning for 9 s: heavy strikes that stun, and leap to the next enemy" },
  "levitate:blade": { name: "Gale Blade", cost: 3, desc: "a sword of wind for 9 s: heavy strikes that throw what they hit up into the air" },
};
export const buildKey = (b) => `${b.el}:${b.shape}`;
export const DEFAULT_LOADOUT = [{ el: "fire", shape: "projectile" }, { el: "ice", shape: "projectile" }, { el: "fire", shape: "aoe" }];
export const PRESETS = [
  { name: "Pyromancer", slots: [["fire", "projectile"], ["fire", "aoe"], ["fire", "self"]] },
  { name: "Frost Warden", slots: [["ice", "projectile"], ["ice", "aoe"], ["ice", "self"]] },
  { name: "Spellblade", slots: [["fire", "projectile"], ["ice", "projectile"], ["lightning", "self"]] },
  { name: "Stormcaller", slots: [["lightning", "projectile"], ["lightning", "aoe"], ["ice", "self"]] },
  { name: "Skywalker", slots: [["levitate", "projectile"], ["levitate", "aoe"], ["levitate", "self"]] },
  { name: "Knight-Breaker", slots: [["levitate", "projectile"], ["lightning", "blade"], ["ice", "self"]] }, // lift it, cut it, armour up
];
const CONJURE_TIME = 10, FLAMEWALL_TIME = 6, DISPEL_RANGE = 4.5;
const ICE_TIME = 10, CLOAK_TIME = 8, AOE_R = 2.5, FREEZE_TIME = 2.5, LIFT_TIME = 3;
const MAP_SLOW = 0.2, MAP_DRAIN = 1.5; // the scrying map slows the world and draws on your mana
const RAISE_TIME = 7, RAISE_RANGE = 7.5; // Levitate near a broken walkway lifts its stones into place for a while
const LEVITATE_TIME = 4, BOLT_RANGE = 6, BOLT_CHAIN = 2.8, BOLT_DMG = 2;
const STEP = 0.4, GRAV = 14, WALL_H = 3.6, TORCH_DRAIN = 2.5, HOLD = 0.3;
export const FLOAT_CLEAR = 2.6, FLOAT_THICK = 0.5; // a floating stair: its slabs' thickness, and how high one must be to walk under it
const STAFF = { 1: { reach: 1.15, dmg: 1, cone: 0.25, knock: 7 }, 2: { reach: 1.5, dmg: 2, cone: -0.1, knock: 10 } };
const FIRE = { 1: { speed: 7.5, r: 0.17, dmg: 1, blast: 0 }, 2: { speed: 8.5, r: 0.24, dmg: 2, blast: 1.15 } };
const ENEMY = {
  hollow: { hp: 2, r: 0.28, speed: 1.4 },
  skeleton: { hp: 3, r: 0.3, speed: 1.75 },
  dragon: { hp: 44, r: 0.85, speed: 0.55 },
  gargoyle: { hp: 3, r: 0.32, speed: 0 },
  spider: { hp: 2, r: 0.3, speed: 2.3 },   // hangs from the ceiling, drops when you come close, skitters and pounces
  slime: { hp: 3, r: 0.34, speed: 2.0 },   // hops at you; splits into two little ones when it dies
  archmage: { hp: 90, r: 0.42, speed: 0 }, // Morvane: blinks about his throne room, throws green fire, raises the dead
  mirror: { hp: 1, r: 0.3, speed: 2.1 },   // the reflection in the hall of mirrors that isn't you: copies you, then wanders off; harmless
  knight: { hp: 13, r: 0.34, speed: 2.3 }, // an empty suit of plate: quicker than the dead, and spells glance off it
  kraken: { hp: 64, r: 1.3, speed: 0 },     // the drowned kraken: arms out of the cistern's pool, a head that surfaces
  cinder: { hp: 5, r: 0.3, speed: 1.6 },    // a dead thing walking in green fire: fire feeds it, staff and storm go through it, only cold puts it out
  mourner: { hp: 4, r: 0.3, speed: 1.15 },  // a veiled widow: her keening goes through stone and can't be outrun; Ice Armor takes it and freezes her
  shade: { hp: 4, r: 0.3, speed: 2.0 },     // your own outline: in the dark your blows pass through it; in light it's solid
};
const BIG = (e) => e.type === "dragon" || e.type === "archmage" || e.type === "kraken"; // too big (or too proud) to freeze, lift or knock back
const BLADE_TIME = 9;


// ---------- what you wear: enchanted rings and an amulet (Azure Dreams-style; there are no levels) ----------
// You grow by what you find. Rings and amulets turn up in chests (most floors have one), now and then where something
// died or an urn broke, and the wyrm and Morvane each leave one. You wear two rings (one on each hand) and one amulet;
// everything you've found stays with you (p.gear), and the pause menu puts things on and takes them off. Two of the same
// ring stack. `b` is what it gives; bonus(p, key) adds up what you're wearing. `from`: the first floor it can turn up on.
export const GEAR = {
  oak: { kind: "ring", name: "Ring of the Oak", desc: "+1 heart", b: { vigor: 1 }, gem: "#5fbf4a", from: 1 },
  well: { kind: "ring", name: "Ring of the Deep Well", desc: "+2 mana", b: { well: 1 }, gem: "#5a6aff", from: 1 },
  quickmind: { kind: "ring", name: "Quickmind Ring", desc: "your mana refills half again as fast", b: { mind: 2 }, gem: "#8ad0ff", from: 1 },
  iron: { kind: "ring", name: "Iron Knuckle", desc: "your staff strikes 1 harder", b: { heavy: 1 }, gem: "#b8b8c8", band: "iron", from: 1 },
  hare: { kind: "ring", name: "Hare's Ring", desc: "you move a sixth faster", b: { swift: 2 }, gem: "#e8e4f0", from: 1 },
  herbal: { kind: "ring", name: "Herbalist's Ring", desc: "potions heal one more heart", b: { herbalist: 1 }, gem: "#a8e070", from: 1 },
  magpie: { kind: "ring", name: "Magpie Ring", desc: "the dead and the urns leave more behind", b: { fortune: 2 }, gem: "#e8c85a", from: 1 },
  reach: { kind: "ring", name: "Ring of Long Reach", desc: "your staff reaches a third further", b: { reach: 1.6 }, gem: "#c8a878", from: 2 },
  spellblade: { kind: "ring", name: "Spellblade Ring", desc: "staff hits give back mana, half the time", b: { spellblade: 1 }, gem: "#39c8ff", from: 2 },
  blood: { kind: "ring", name: "Bloodstone", desc: "a kill heals a heart, one time in four", b: { leech: 1.25 }, gem: "#c0303a", from: 2 },
  thorn: { kind: "ring", name: "Thorn Ring", desc: "whatever hurts you up close is hurt back", b: { thorns: 1 }, gem: "#4a8a3a", band: "iron", from: 2 },
  ember: { kind: "ring", name: "Ember Ring", desc: "your fire spells burn 1 harder", b: { ember: 1 }, gem: "#ff6a2a", from: 2 },
  frost: { kind: "ring", name: "Frost Ring", desc: "what you freeze stays frozen half again as long", b: { frost: 1 }, gem: "#a8e8ff", from: 2 },
  feather: { kind: "ring", name: "Feather Ring", desc: "Levitate lasts two seconds longer", b: { feather: 1 }, gem: "#f4ecff", from: 2 },
  storm: { kind: "ring", name: "Storm Ring", desc: "your lightning strikes 1 harder and leaps further", b: { storm: 1 }, gem: "#f0f080", from: 3 },
  echo: { kind: "ring", name: "Echo Ring", desc: "a spell costs nothing, one time in five", b: { echo: 1 }, gem: "#beb0e0", from: 3 },
  kindred: { kind: "ring", name: "Kindred Ring", desc: "your familiar hits harder and spits faster", b: { bond: 2 }, gem: "#ff9ad0", from: 3 },
  heartwood: { kind: "amulet", name: "Heartwood Amulet", desc: "+2 hearts", b: { vigor: 2 }, gem: "#5fbf4a", from: 2 },
  lantern: { kind: "amulet", name: "Lantern Amulet", desc: "you carry a bright light of your own", b: { lantern: 1 }, gem: "#fff0a8", from: 1 },
  warden: { kind: "amulet", name: "Warden's Amulet", desc: "every floor, you arrive in Ice Armor", b: { warden: 1 }, gem: "#8ad0ff", from: 3 },
  might: { kind: "amulet", name: "Amulet of Might", desc: "all your damage +30%", b: { might: 1.5 }, gem: "#ff4a6a", from: 3 },
  wind: { kind: "amulet", name: "Amulet of Second Wind", desc: "once a floor, a blow that would kill you doesn't", b: { secondwind: 1 }, gem: "#d8ffe2", from: 3 },
};
export const GEAR_MAX = 12; // how much you can carry (worn or not)
export const RING_SLOTS = 2;
const capOf = (kind) => (kind === "ring" ? RING_SLOTS : 1);
// what you're wearing gives: the sum of `key` over everything worn
export function bonus(p, key) { let n = 0; for (const g of p.gear || []) if (g.on) n += GEAR[g.id]?.b[key] || 0; return n; }
export const worn = (p, kind) => (p.gear || []).filter((g) => g.on && (!kind || GEAR[g.id].kind === kind));
// hearts and mana follow what you wear (putting a heart ring on gives you an empty heart to fill; taking it off takes one)
export function applyGear(p) {
  const hp = Math.round(bonus(p, "vigor")), mana = Math.round(bonus(p, "well") * 2);
  p.maxHp += hp - (p.gearHp || 0); p.gearHp = hp;
  p.maxMana += mana - (p.gearMana || 0); p.gearMana = mana;
  p.hp = Math.min(p.hp, p.maxHp); p.mana = Math.min(p.mana, p.maxMana);
}
// put on (or take off) the i-th thing you carry; a full hand gives up the ring that went on first
export function toggleGear(s, i) {
  const p = s.p, g = p.gear[i]; if (!g) return;
  if (g.on) g.on = false;
  else {
    const kind = GEAR[g.id].kind, on = worn(p, kind).sort((a, b) => a.t - b.t);
    if (on.length >= capOf(kind)) on[0].on = false;
    g.on = true; g.t = p.gearT = (p.gearT || 0) + 1;
  }
  applyGear(p);
  ev(s, "wear", { id: g.id, on: g.on });
}
// something to find: mostly things you don't have yet, and only what can turn up this high
export function rollGear(s, r = Math.random) {
  const fl = Math.max(1, s.floor || 1), have = new Set((s.p.gear || []).map((g) => g.id));
  const pool = Object.keys(GEAR).filter((k) => GEAR[k].from <= fl), fresh = pool.filter((k) => !have.has(k));
  const from = fresh.length && r() < 0.85 ? fresh : pool;
  return from[Math.floor(r() * from.length)];
}

// ---------- the satchel: things you carry and use (keys 7 8 9 0) ----------
export const ITEMS = {
  ether: { name: "Ether", desc: "refills your mana" },
  elixir: { name: "Elixir", desc: "refills hearts and mana" },
  flask: { name: "Thunder Flask", desc: "shatters into lightning around you" },
  waystone: { name: "Waystone", desc: "carries you to this floor's stairs" },
  eye: { name: "Seer's Eye", desc: "shows the whole floor on your map" },
  feather: { name: "Phoenix Feather", desc: "if you fall, you rise again where you stand (works by itself)" },
  egg: { name: "Monster Egg", desc: "something stirs inside: hatch a familiar to fight beside you" },
};
export const SATCHEL = 4;
// what a monster (or an urn) might leave behind; deeper floors drop the better things
function rollDrop(s, chance) {
  if (Math.random() > chance * (1 + 0.5 * bonus(s.p, "fortune"))) return null;
  const deep = s.floor || 1, r = Math.random();
  const table = [["potion", 34], ["ether", 24], ["flask", 12], ["elixir", deep >= 3 ? 7 : 2], ["waystone", 8], ["eye", 6], ["feather", deep >= 3 ? 4 : 1], ["egg", !s.p.familiar && deep >= 2 ? 5 : 0]];
  let t = r * table.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of table) if ((t -= w) <= 0) return k;
  return "potion";
}
function dropItem(s, type, x, y, h = 0) { s.items.push({ type, x, y, h, pop: 0 }); }
export function useItem(s, i) {
  const p = s.p, id = p.bag[i];
  if (!id) { ev(s, "emptybag"); return; }
  const used = () => { p.bag.splice(i, 1); ev(s, "useitem", { id, name: ITEMS[id].name }); };
  if (id === "ether") { if (p.mana >= p.maxMana) return ev(s, "fullmana"); p.mana = p.maxMana; used(); sfx("potion"); }
  else if (id === "elixir") { if (p.hp >= p.maxHp && p.mana >= p.maxMana) return ev(s, "fullhp"); p.hp = p.maxHp; p.mana = p.maxMana; used(); sfx("potion"); }
  else if (id === "flask") {
    used(); sfx("boom");
    const pts = [];
    for (const e of s.enemies) {
      if (!e.alive || !hitCircles(e).some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 3.5 + c.r)) continue;
      pts.push([e.x, e.y, (e.h || 0) + 0.6]);
      if (e.state === "bones") burnBones(s, e); else { s.dmgEl = "lightning"; damageEnemy(s, e, 3, p.x, p.y, true, 5); s.dmgEl = null; if (e.alive) e.stun = 1.2; }
    }
    for (const q of pts) ev(s, "bolt", { pts: [[p.x, p.y, p.h + 1], q], hits: 1, quiet: true });
    ev(s, "flask", { x: p.x, y: p.y });
  }
  else if (id === "waystone") {
    const ex = s.m.exit; if (!ex) return;
    if (s.plan.mirror && !s.plan.mirror.broken) { ev(s, "nowarp"); return; } // the stairs aren't anywhere yet
    used(); ev(s, "warp", { x: p.x, y: p.y });
    // land on open floor next to the stairs
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]]) if (!solidAt(s, ex.x + dx + 0.5, ex.y + dy + 0.5)) { p.x = ex.x + dx + 0.5; p.y = ex.y + dy + 0.5; break; }
    p.h = topAt(s, p.x, p.y); p.safeX = p.x; p.safeY = p.y; p.inv = 1;
  }
  else if (id === "eye") { used(); s.seen.fill(1); for (const sec of Object.values(s.secrets)) sec.noticed = true; ev(s, "reveal"); sfx("power"); }
  else if (id === "feather") ev(s, "featherpassive");
  else if (id === "egg") {
    if (p.familiar) return ev(s, "hasfamiliar");
    used(); p.familiar = { lvl: 1, xp: 0, kind: "imp" }; s.fam = null; spawnFamiliar(s); ev(s, "hatch"); sfx("power");
  }
}

// ---------- the familiar: hatched from an egg, it follows you, spits bolts at what you fight, and grows ----------
export const FAM_XP = (lvl) => 6 + lvl * 6;
function spawnFamiliar(s) {
  const p = s.p;
  if (!p.familiar) return;
  s.fam = { isFam: true, x: p.x - 0.6, y: p.y + 0.4, h: p.h + 1.1, t: 0, cd: 1, face: 1 };
}
function updateFamiliar(s, dt) {
  const p = s.p, f = s.fam;
  if (!p.familiar) return;
  if (!f) return spawnFamiliar(s);
  f.t += dt; f.cd -= dt;
  // hover just behind your shoulder
  const hx = p.heading ? p.heading[0] : Math.cos(p.face), hy = p.heading ? p.heading[1] : Math.sin(p.face);
  const tx = p.x - hx * 0.8 + -hy * 0.45, ty = p.y - hy * 0.8 + hx * 0.45;
  const d0 = Math.hypot(tx - f.x, ty - f.y);
  if (d0 > 6) { f.x = tx; f.y = ty; } // left behind: it catches up in a blink
  f.x += (tx - f.x) * Math.min(1, dt * 4); f.y += (ty - f.y) * Math.min(1, dt * 4);
  f.h += (p.h + 1.15 + Math.sin(f.t * 3) * 0.12 - f.h) * Math.min(1, dt * 5);
  if (f.cd > 0) return;
  // the nearest enemy it can see, within reach
  let best = null, bd = 5.5;
  for (const e of s.enemies) {
    if (!e.alive || e.state === "bones" || e.state === "hang") continue;
    const d = Math.hypot(e.x - f.x, e.y - f.y);
    if (d < bd && sight(s, f.x, f.y, e.x, e.y, f.h, (e.h || 0) + 0.55)) { best = e; bd = d; }
  }
  if (!best) { f.cd = 0.3; return; }
  const bond = bonus(p, "bond"), lvl = p.familiar.lvl;
  const eh = best.type === "dragon" ? 1.2 : (best.h || 0) + 0.55, sp = 7, dx = best.x - f.x, dy = best.y - f.y, d = Math.hypot(dx, dy) || 1;
  s.shots.push({ kind: "fam", mine: true, fam: true, x: f.x, y: f.y, h: f.h, vh: (eh - f.h) / (d / sp), vx: dx / d * sp, vy: dy / d * sp, r: 0.16, dmg: 1 + Math.floor(lvl / 2) + bond, life: 1.5, t: 0 });
  f.cd = Math.max(0.55, 1.5 - lvl * 0.12 - bond * 0.15);
  f.face = dx > 0 ? 1 : -1;
  ev(s, "famshot");
}
function familiarKill(s) {
  const fam = s.p.familiar;
  if (!fam || fam.lvl >= 6) return;
  if (++fam.xp >= FAM_XP(fam.lvl)) { fam.xp = 0; fam.lvl++; ev(s, "famlevel", { lvl: fam.lvl }); sfx("pickup"); }
}

// ---------- the tower's tricks (madfloors.js): doorways bigger inside, the stair without end, the one-sided corridor, other yous ----------
// moving the player by whole tiles (and maybe up or down): the familiar comes along, and an event tells the views to
// move the camera by exactly the same amount, so nothing on screen jumps
function shiftPlayer(s, dx, dy, dh, kind) {
  const p = s.p;
  p.x += dx; p.y += dy; p.h = Math.max(0, p.h + dh); p.safeX = p.x; p.safeY = p.y;
  if (s.fam) { s.fam.x += dx; s.fam.y += dy; s.fam.h += dh; }
  for (const sh of s.shots) if (sh.mine) { sh.x += dx; sh.y += dy; sh.h += dh; }
  ev(s, "shift", { dx, dy, dh, kind });
}
function updatePlan(s, dt) {
  const p = s.p, pl = s.plan;
  const cx = Math.floor(p.x), cy = Math.floor(p.y);
  if (pl.portals && (cx !== p.pcx || cy !== p.pcy)) {
    const po = pl.portals.find((q) => q.from[0] === cx && q.from[1] === cy);
    if (po) shiftPlayer(s, po.to[0] - po.from[0], po.to[1] - po.from[1], 0, po.kind);
  }
  p.pcx = Math.floor(p.x); p.pcy = Math.floor(p.y);
  // rooms that change behind your back: in the box, far enough from the door, and not facing it
  if (pl.shifts) for (const sh of pl.shifts) {
    if (sh.done || p.x < sh.x0 || p.x >= sh.x1 + 1 || p.y < sh.y0 || p.y >= sh.y1 + 1 || p.falling) continue;
    const wx = sh.watch[0] - p.x, wy = sh.watch[1] - p.y;
    if (Math.hypot(wx, wy) < sh.away) continue;
    const look = s.view === 2 ? p.face : s.view === 1 ? -Math.PI / 2 + (s.camYaw || 0) : null; // which way your eyes point (first person: where you face; explore: up the screen)
    if (look === null) continue;
    let off = Math.abs(Math.atan2(wy, wx) - look) % (Math.PI * 2); if (off > Math.PI) off = Math.PI * 2 - off;
    if (off < 1.75) continue; // you could still see it
    sh.done = true;
    for (const e of s.enemies) if (e.alive && e.x >= sh.x0 && e.x < sh.x1 + 1 && e.y >= sh.y0 && e.y < sh.y1 + 1) { e.x += sh.dx; e.y += sh.dy; e.hx += sh.dx; e.hy += sh.dy; }
    shiftPlayer(s, sh.dx, sh.dy, 0, "rooms");
  }
  // a room that takes you elsewhere when you put out all its lights: the dark falls, holds, and lifts somewhere new
  const sn = pl.snuff;
  if (sn && !sn.done) {
    const inside = p.x >= sn.x0 && p.x < sn.x1 + 1 && p.y >= sn.y0 && p.y < sn.y1 + 1 && !p.falling;
    if (sn.dark == null && inside && sn.torches.every((k) => !s.lit.has(k))) { sn.dark = 0; p.torch = false; p.cloakT = 0; ev(s, "blackout", { kind: sn.kind }); sfx("gate"); }
    if (sn.dark != null && (sn.dark += dt) >= 1.6) {
      sn.done = true;
      for (const e of s.enemies) if (e.alive && e.x >= sn.x0 && e.x < sn.x1 + 1 && e.y >= sn.y0 && e.y < sn.y1 + 1) e.aggro = false; // what was in the dark with you stays there
      shiftPlayer(s, sn.to[0] + 0.5 - p.x, sn.to[1] + 0.5 - p.y, -p.h, "dark");
      p.face = sn.face ?? p.face; p.kx = p.ky = 0;
      ev(s, "lightsup", { kind: sn.kind });
    }
  }
  // the narrowing: a few steps into the maze the gate drops behind you and the walls begin to close (how far: k, 0..1,
  // which the views draw and the rules slow you with). Out of the far side before they meet, or crushed: a heart, and
  // you wake in the antechamber while they draw back
  const nw = pl.narrow;
  if (nw) {
    const st = (s.narrow ||= { state: "idle", t: 0, k: 0, crushes: 0 });
    const gate = ([x, y]) => s.doors[`${x},${y}`];
    const inMaze = p.x >= nw.x0 && p.x < nw.x1 + 1 && p.y >= nw.y0 && p.y < nw.y1 + 1;
    if (st.state === "idle" && inMaze && p.y < nw.y1 - 0.2 && !p.falling) { st.state = "closing"; st.t = 0; if (gate(nw.gateIn)) gate(nw.gateIn).open = false; ev(s, "closing", { n: st.crushes }); sfx("gate"); }
    else if (st.state === "closing") {
      st.t += dt; st.k = Math.min(1, Math.pow(st.t / nw.dur, 1.5));
      if (p.y < nw.exitY) { st.state = "escaped"; st.t = 0; if (gate(nw.gateOut)) gate(nw.gateOut).open = false; ev(s, "escaped", { left: nw.dur - st.t }); sfx("gate"); }
      else if (st.k >= 1) { st.state = "crushed"; st.t = 0; st.crushes++; p.torch = false; ev(s, "crush", { n: st.crushes }); }
    } else if (st.state === "crushed") {
      if ((st.t += dt) > 1.3) {
        shiftPlayer(s, nw.start[0] + 0.5 - p.x, nw.start[1] + 0.5 - p.y, -p.h, "crush");
        p.face = -Math.PI / 2; p.kx = p.ky = 0; st.state = "reset"; st.t = 0;
        if (gate(nw.gateIn)) gate(nw.gateIn).open = true;
        ev(s, "uncrush", { n: st.crushes }); p.inv = 0; hurtPlayer(s, p.x, p.y);
      }
    } else if (st.state === "reset") { st.k = Math.max(0, st.k - dt * 0.6); if (st.k <= 0) st.state = "idle"; }
    else if (st.state === "escaped") st.t += dt;
  }
  // close to a bookcase that hides a doorway, or a button: a word about it, once
  for (const sh of Object.values(s.shelves)) if (!sh.moved && !s.hints.has("shelf") && Math.hypot(sh.x + 0.5 - p.x, sh.y + 0.5 - p.y) < 2.4) { s.hints.add("shelf"); ev(s, "nearshelf", { x: sh.x + 0.5, y: sh.y + 0.5 }); }
  for (const b of Object.values(s.buttons)) if (!b.pressed && !s.hints.has("button") && Math.hypot(b.x + 0.5 - p.x, b.y + 0.5 - p.y) < 3.5) { s.hints.add("button"); ev(s, "nearbutton", { x: b.x + 0.5, y: b.y + 0.5 }); }
  const ls = pl.loopStair;
  if (ls && p.x >= ls.x0 && p.x < ls.x1 && s.view !== 0 && s.loops < ls.max && p.y < ls.trigY && (p.prevY ?? p.y) >= ls.trigY) {
    s.loops++; shiftPlayer(s, 0, ls.back, -ls.dh, "stair");
  }
  p.prevY = p.y;
  const mb = pl.mobius;
  if (mb) {
    const side = p.x >= mb.seamX + 0.5;
    if (p.mbSide !== undefined && side !== p.mbSide && cy >= mb.y0 && cy <= mb.y1) { s.inverted = !s.inverted; ev(s, "mobius", { inverted: s.inverted }); sfx("power"); }
    p.mbSide = side;
    const gate = s.doors[`${mb.gate[0]},${mb.gate[1]}`]; if (gate) gate.open = s.inverted;
  }
  // other yous: a reflection across the room, an echo a second and a half behind, and one walking your path from long ago
  if (s.mad?.on?.doubles) {
    s.histT = (s.histT || 0) + dt;
    if (s.histT > 0.05) { s.histT = 0; s.hist.push({ x: p.x, y: p.y, h: p.h, face: p.face, moving: p.moving, walk: p.walk }); if (s.hist.length > 400) s.hist.shift(); }
    const room = s.room, out = [];
    if (room && !room.outdoor) { const mx = room.x0 + room.x1 + 1 - p.x; if (!solidAt(s, mx, p.y)) out.push({ kind: "mirror", x: mx, y: p.y, h: topAt(s, mx, p.y), face: Math.PI - p.face, moving: p.moving, walk: p.walk }); }
    const echo = s.hist[s.hist.length - 30]; if (echo) out.push({ kind: "echo", ...echo });
    if (s.hist.length > 120) { const k = Math.floor(s.time * 20) % (s.hist.length - 60); out.push({ kind: "wander", ...s.hist[k] }); }
    s.doubles = out;
  }
}

// ---------- the hall of mirrors (madfloors.js mirrorFloor; mirrors3d.js draws it) ----------
// Something struck the mirror on the face of wall cell (x, y) that looks along (nx, ny), at u across the glass (from
// its middle, to the right as you face it) and h up. The wrong one shatters: it was a doorway, and the way on is behind
// it. Any other only cracks there. Disenchant finds only the wrong one (the rest are just glass). A swing strikes once.
function strikeMirror(s, x, y, nx, ny, u, h, how) {
  const mr = s.plan.mirror, k = `${x},${y},${nx},${ny}`;
  if (!mr?.panels[k]) return false;
  if (how === "staff") { if (mr.swing === s.p.meleeId) return true; mr.swing = s.p.meleeId; }
  const [dx, dy, dnx, dny] = mr.door, door = x === dx && y === dy && nx === dnx && ny === dny;
  if (door && !mr.broken) {
    mr.broken = true; s.m.cells[y][x] = ".";
    ev(s, "mirrorbreak", { x: x + 0.5 + nx * 0.55, y: y + 0.5 + ny * 0.55, nx, ny }); sfx("shatter");
    return true;
  }
  if (door || how === "dispel") return false;
  const c = (mr.cracks[k] ||= []);
  if (c.length < 5) c.push([Math.max(-0.3, Math.min(0.3, u)), Math.max(0.35, Math.min(2.4, h))]);
  ev(s, "mirrorcrack", { x: x + 0.5 + nx * 0.55, y: y + 0.5 + ny * 0.55, h }); sfx("crack");
  return true;
}
// a strike that reached (x, y) coming from (fx, fy): if that's inside a wall, it hit the mirror on the face it came through
function strikeMirrorAt(s, x, y, fx, fy, h, how) {
  if (!s.plan.mirror) return false;
  const cx = Math.floor(x), cy = Math.floor(y), ox = fx - cx - 0.5, oy = fy - cy - 0.5;
  for (const [nx, ny] of Math.abs(ox) > Math.abs(oy) ? [[Math.sign(ox), 0], [0, Math.sign(oy)]] : [[0, Math.sign(oy)], [Math.sign(ox), 0]]) {
    const along = (x - fx) * nx + (y - fy) * ny; if (along > -1e-6) continue; // (it has to be coming at that face)
    const t = (0.5 - ox * nx - oy * ny) / along, hx = fx + (x - fx) * t - cx - 0.5, hy = fy + (y - fy) * t - cy - 0.5;
    if (strikeMirror(s, cx, cy, nx, ny, hx * ny - hy * nx, h, how)) return true;
  }
  return false;
}
// an area spell: every mirror close in front of you
function strikeMirrorsNear(s, r) {
  const p = s.p, mr = s.plan.mirror; if (!mr) return;
  for (let cy = Math.floor(p.y) - 2; cy <= Math.floor(p.y) + 2; cy++) for (let cx = Math.floor(p.x) - 2; cx <= Math.floor(p.x) + 2; cx++) for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!mr.panels[`${cx},${cy},${nx},${ny}`]) continue;
    const ox = p.x - cx - 0.5 - nx * 0.5, oy = p.y - cy - 0.5 - ny * 0.5, d = ox * nx + oy * ny, u = ox * ny - oy * nx;
    if (d > 0 && d < r && Math.abs(u) < 0.6) strikeMirror(s, cx, cy, nx, ny, u, p.h + 1 + (Math.random() - 0.5) * 0.4, "aoe");
  }
}
// Disenchant: the wrong mirror is a spell, so the wave in front of you unmakes it (if it can reach it)
function dispelMirror(s, aim) {
  const p = s.p, mr = s.plan.mirror; if (!mr || mr.broken) return;
  const [x, y, nx, ny] = mr.door, fx = x + 0.5 + nx * 0.6, fy = y + 0.5 + ny * 0.6, dx = fx - p.x, dy = fy - p.y, d = Math.hypot(dx, dy);
  if ((p.x - fx) * nx + (p.y - fy) * ny < 0 || !(d < 1.3 || (d < DISPEL_RANGE && (dx * aim.x + dy * aim.y) / d > 0.55)) || !sight(s, p.x, p.y, fx, fy, 1, 1)) return;
  strikeMirror(s, x, y, nx, ny, 0, 1.2, "dispel");
}

const DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
export function dirOf(a) {
  const k = Math.round(a / (Math.PI / 2));
  return ["right", "down", "left", "up"][((k % 4) + 4) % 4];
}

// ---------- building a new game from the map ----------
// level: the handmade castle (level1.js) or a generated floor (floorgen.js); carry: { p, stats } from the floor above
export function newGame(level = { ...LEVEL1, floor: 1, tier: 0 }, carry = null) {
  const { MAP, ROOMS, STRUCTURES, LIT_ROOMS, CHEST_CONTENTS, OX } = level;
  WOOD = level.WOOD;
  const h = MAP.length, w = MAP[0].length;
  const s = {
    m: { w, h, cells: [], exit: null, torches: [] },
    rooms: ROOMS, enemies: [], items: [], props: {}, shots: [], doors: {},
    secrets: {}, hidden: {}, struct: {}, lit: new Set(), buttons: {}, shelves: {}, links: level.LINKS || {}, view: 1, camYaw: 0, boss: "idle", wisps: [], ice: {}, seen: new Uint8Array(w * h), conjured: [], plates: [], bossRef: null, room: null, seenRooms: new Set(), hints: new Set(),
    checkpoint: null, time: 0, events: [], won: false, dead: false,
    stats: carry?.stats || { kills: 0, secrets: 0, potions: 0, upgrades: 0, deaths: 0 },
    floor: level.floor || 1, tier: level.tier || 0,
    plan: level.plan || {}, mad: level.mad || null, inverted: !!level.mad?.on?.ceiling, loops: 0, hist: [], doubles: [],
  };
  const key = (x, y) => `${x},${y}`;
  for (const st of STRUCTURES) { st.raisedT = 0; st.warned = false; for (const [x, y] of st.cells) s.struct[key(x, y)] = st; }
  s.bridgeList = STRUCTURES.filter((st) => st.kind === "bridge");
  s.m.ox = OX;
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      let c = MAP[y][x];
      const at = { x: x + 0.5, y: y + 0.5 }, out = x < OX;
      if (c === "P") { s.p = carry ? arrive(carry.p, at.x, at.y) : newPlayer(at.x, at.y); s.checkpoint = [at.x, at.y]; if (out) s.p.face = 0; c = out ? "," : "."; }
      else if (c === "h" || c === "s" || c === "W" || c === "g" || c === "x" || c === "m" || c === "M" || c === "Y" || c === "E" || c === "Q" || c === "a" || c === "V" || c === "d") {
        const type = { h: "hollow", s: "skeleton", W: "dragon", g: "gargoyle", x: "spider", m: "slime", M: "archmage", Y: "mirror", E: "knight", Q: "kraken", a: "cinder", V: "mourner", d: "shade" }[c];
        const e = newEnemy(type, at.x, at.y, s.enemies.length, s.tier);
        e.h = e.hh = topAt(s, at.x, at.y);
        if (type === "spider") { e.floorH = e.h; e.h = e.hh = e.h + 2.5; } // up on its thread
        s.enemies.push(e);
        c = out ? "," : type === "kraken" ? "~" : MAP[y][x - 1] === "r" || MAP[y][x + 1] === "r" ? "r" : MAP[y][x - 1] === "Z" || MAP[y][x + 1] === "Z" ? "Z" : (MAP[y][x - 1] === "_" && MAP[y][x + 1] === "_" && MAP[y - 1]?.[x] === "_") ? "_" : MAP[y][x - 1] === "y" || MAP[y][x + 1] === "y" ? "y" : ".";
      }
      else if (c === "L") s.lit.add(key(x, y)); // lamp posts along the road are always burning
      else if (c === "p") { s.items.push({ type: "potion", ...at }); c = MAP[y][x - 1] === "y" || MAP[y][x + 1] === "y" ? "y" : "."; }
      else if (c === "q") { s.items.push({ type: "potion", ...at }); c = "~"; } // floating over a slime pit
      else if (c === "v") { s.items.push({ type: "scroll", spell: "levitate", ...at }); c = "."; }
      else if (c === "l") { s.items.push({ type: "scroll", spell: "lightning", ...at }); c = "."; }
      else if (c === "F") { s.items.push({ type: "tome", ...at }); c = "H"; }
      else if (c === "u" || c === "U") { s.props[key(x, y)] = { kind: "urn", x, y, broken: false, potion: c === "U" }; c = "u"; }
      else if (c === "C") { s.props[key(x, y)] = { kind: "chest", x, y, h: topAt(s, at.x, at.y), open: false, content: CHEST_CONTENTS[key(x, y)] || "staff" }; }
      else if (c === "D" || c === "G" || c === "B" || c === "J") s.doors[key(x, y)] = { kind: c, x, y, open: c === "G", t: c === "G" ? 1 : 0 };
      else if (c === "j") s.buttons[key(x, y)] = { x, y, pressed: false };
      else if (c === "K") s.shelves[key(x, y)] = { x, y, moved: false, t: 0 };
      else if (c === "o") { s.plates.push({ x, y, down: false }); c = "."; }
      else if (c === "e") { s.items.push({ type: "scroll", spell: "enchant", ...at }); c = "H"; }
      else if (c === "S") s.secrets[key(x, y)] = { x, y, open: false };
      else if (c === "X") s.m.exit = { x, y };
      if (c === "T") s.m.torches.push({ x, y });
      row.push(c);
    }
    s.m.cells.push(row);
  }
  s.bossRef = s.enemies.find((e) => BIG(e));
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
  for (const it of level.ITEMS || []) s.items.push({ ...it });
  addDetails(s);
  for (const it of s.items) it.h = topAt(s, it.x, it.y);
  buildWoods(s);
  spawnFamiliar(s);
  if (carry) faceOpen(s);
  return s;
}
// arriving on a floor, don't stand with your nose to a wall: if it's close in front, face the longest way open
function faceOpen(s) {
  const p = s.p, run = (a) => { const dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a)); let n = 0;
    for (let x = Math.floor(p.x) + dx, y = Math.floor(p.y) + dy; n < 12; x += dx, y += dy, n++) { const c = s.m.cells[y]?.[x]; if (c === undefined || "#TSbG|D".includes(c)) break; }
    return n; };
  if (run(p.face) >= 3) return;
  const dirs = [-Math.PI / 2, 0, Math.PI, Math.PI / 2];
  p.face = dirs.reduce((best, a) => (run(a) > run(best) ? a : best), dirs[0]);
}

// ---------- the lost wood: however far you walk away from the castle, the wood leads you back to it ----------
// depth: how many tiles into the patterned wood a cell is, counted from anything that isn't the pattern
// (the clearing, the thicket, the castle, the edge of the map). Deep in (depth >= WOOD.deep) the fog is so thick
// that every spot looks like every other, so the game can move you between matching spots without a seam:
//  - wraps: a shift by whole pattern tiles keeps you inside a deep box, so the wood never ends;
//  - the return: after 100-300 steps, a quarter-turn-matched jump puts you at the edge of the deep wood,
//    already walking toward the castle.
const WOOD_STEP = 0.6; // tiles per step
function buildWoods(s) {
  if (!WOOD) { s.woods = null; s.depthHere = 0; return; } // generated floors have no wood
  const { w, h, cells } = s.m, depth = new Int16Array(w * h).fill(-1), near = new Uint8Array(w * h); // near: 1 = the clearing is the closest edge
  const isWood = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (cells[y][x] === "w" || cells[y][x] === "k");
  let front = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isWood(x, y)) continue;
    let d = Infinity, clear = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; // the map edge doesn't count: the deep wood reaches it, so you never get there
      if (!isWood(nx, ny)) { d = 1; if (nx < s.m.ox && !"^O#".includes(cells[ny][nx])) clear = 1; }
    }
    if (d === 1) { depth[y * w + x] = 1; near[y * w + x] = clear; front.push([x, y]); }
  }
  for (let k = 2; front.length; k++) {
    const next = [];
    for (const [x, y] of front) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy, i = ny * w + nx;
      if (!isWood(nx, ny) || depth[i] !== -1) continue;
      depth[i] = k; near[i] = near[y * w + x]; next.push([nx, ny]);
    }
    front = next;
  }
  // where the return can put you: the rim of the deep wood, on the clearing's side, on open ground
  const rim = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (cells[y][x] === "w" && near[i] && depth[i] >= WOOD.deep && depth[i] <= WOOD.deep + 1) rim.push([x, y]); }
  const gateY = cells.findIndex((row) => row[s.m.ox] === ".");
  s.woods = { depth, near, rim, gate: { x: s.m.ox - 0.5, y: gateY + 0.5 }, steps: 0, goal: 100 + Math.random() * 200, looped: false };
  s.depthHere = 0;
}
const woodDepth = (s, x, y) => s.woods.depth[Math.floor(y) * s.m.w + Math.floor(x)];
// outside the castle: the grounds west of it, or the wood all around it
export const outdoorAt = (s, x, y) => x < s.m.ox || "wk".includes(cellAt(s, x, y) ?? "#");
// move everything that's with you: p' = R(a)(p - c) + c + t (a is a multiple of a quarter turn)
function woodShift(s, a, cx, cy, tx, ty, kind) {
  const cs = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a));
  const pt = (x, y) => [cs * (x - cx) - sn * (y - cy) + cx + tx, sn * (x - cx) + cs * (y - cy) + cy + ty];
  const vec = (x, y) => [cs * x - sn * y, sn * x + cs * y];
  const p = s.p, ox = p.x, oy = p.y;
  // enemies close enough to see come along, so nothing pops out of the fog
  for (const e of s.enemies) if (e.alive && e.type !== "dragon" && Math.hypot(e.x - ox, e.y - oy) < 10) { [e.x, e.y] = pt(e.x, e.y); [e.kx, e.ky] = vec(e.kx, e.ky); }
  for (const sh of s.shots) { [sh.x, sh.y] = pt(sh.x, sh.y); [sh.vx, sh.vy] = vec(sh.vx, sh.vy); }
  [p.x, p.y] = pt(p.x, p.y); [p.safeX, p.safeY] = pt(p.safeX, p.safeY); [p.kx, p.ky] = vec(p.kx, p.ky);
  p.face += a; p.dir = dirOf(p.face);
  if (p.aim) [p.aim.x, p.aim.y] = vec(p.aim.x, p.aim.y);
  if (p.heading) p.heading = vec(...p.heading);
  ev(s, "woodloop", { a, cx, cy, tx, ty, kind });
}
function updateWoods(s, moved) {
  const W = s.woods, p = s.p;
  s.outdoors = outdoorAt(s, p.x, p.y);
  if (!W || !s.outdoors) { s.depthHere = 0; return; }
  const d = woodDepth(s, p.x, p.y);
  s.depthHere = Math.max(0, d);
  if (d < 1) { // back in the clearing (or never left): the wood forgets you
    if (W.steps > 0) { if (W.looped) ev(s, "woodback"); W.steps = 0; W.goal = 100 + Math.random() * 200; W.looped = false; }
    return;
  }
  W.steps += moved / WOOD_STEP;
  // on the way home after a return, the wood lets you go (unless you turn around and wander deep again)
  if (W.homeward) { if (d < WOOD.deep - 1) W.homeward = false; else if (d >= WOOD.deep + 4) W.homeward = false; else return; }
  if (d < WOOD.deep || p.falling) return;
  const P = WOOD.P, B = WOOD.box;
  if (W.steps >= W.goal && tryReturn(s)) return;
  // wrap: keep the wanderer inside the deep box by whole tiles
  if (p.x < B.x0 || p.x >= B.x1 || p.y < B.y0 || p.y >= B.y1) {
    const i = Math.round(((B.x0 + B.x1) / 2 - p.x) / P), j = Math.round(((B.y0 + B.y1) / 2 - p.y) / P);
    if (i || j) woodShift(s, 0, 0, 0, i * P, j * P, "wrap");
  }
}
// the return: find a spot on the rim that matches where you are (turned by a quarter turn, or not)
// and where the way you're walking leads straight to the castle gate
function tryReturn(s) {
  const W = s.woods, p = s.p, P = WOOD.P, C = WOOD.C;
  const hx = p.heading ? p.heading[0] : Math.cos(p.face), hy = p.heading ? p.heading[1] : Math.sin(p.face);
  let best = null;
  for (let k = 0; k < (s.view === 0 ? 1 : 4); k++) { // the top-down map is always north-up, so no turning there
    const a = k * Math.PI / 2, cs = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a));
    const qx = cs * (p.x - C) - sn * (p.y - C) + C, qy = sn * (p.x - C) + cs * (p.y - C) + C; // you, turned about a tile centre
    const h2x = cs * hx - sn * hy, h2y = sn * hx + cs * hy;
    for (const [rx, ry] of W.rim) {
      const ti = Math.round((rx + 0.5 - qx) / P), tj = Math.round((ry + 0.5 - qy) / P);
      const nx = qx + ti * P, ny = qy + tj * P;
      if (Math.abs(nx - rx - 0.5) > 2 || Math.abs(ny - ry - 0.5) > 2) continue;
      const dd = woodDepth(s, nx, ny);
      if (dd < WOOD.deep || dd > WOOD.deep + 2 || !W.near[Math.floor(ny) * s.m.w + Math.floor(nx)]) continue;
      if ([[-R, -R], [R, -R], [-R, R], [R, R]].some(([ex, ey]) => solidAt(s, nx + ex, ny + ey))) continue;
      const gx = W.gate.x - nx, gy = W.gate.y - ny, gl = Math.hypot(gx, gy), score = (h2x * gx + h2y * gy) / gl;
      if (!best || score > best.score) best = { score, a, tx: ti * P, ty: tj * P };
    }
  }
  if (!best || best.score < 0.75) return false;
  W.looped = true; W.homeward = true; W.steps = 0; W.goal = 100 + Math.random() * 200;
  woodShift(s, best.a, C, C, best.tx, best.ty, "return");
  return true;
}

function newPlayer(x, y) {
  return { h: 0, vh: 0, falling: false, fallFrom: 0, torch: false, charging: -1, chargeSlot: 0, torchT: 0, ward: 0, wardT: 0, quickT: 0, cloakT: 0, mapT: 0, x, y, face: -Math.PI / 2, dir: "up", hp: 3, maxHp: 3, mana: 6, maxMana: 6, manaT: 0,
    spells: ["heal", "disenchant"], spell: "heal", elements: ["fire", "ice"], loadout: DEFAULT_LOADOUT.map((b) => ({ ...b })), lev: 0, safeX: x, safeY: y, inv: 0, melee: 0, cast: 0, fireCd: 0,
    walk: 0, moving: false, kx: 0, ky: 0, aim: { x: 0, y: -1 }, hasKey: false, potions: 0, staffLv: 1, fireLv: 1, meleeId: 0,
    bag: [], familiar: null, windUsed: false, gear: [], gearT: 0, gearHp: 0, gearMana: 0 };
}
// ---------- small details: bats roosting under the ceiling, cobwebs in the corners ----------
function addDetails(s) {
  const { w, h, cells } = s.m, open = (x, y) => ".r".includes(cells[y]?.[x] ?? "#"), wall = (x, y) => "#T".includes(cells[y]?.[x] ?? "#");
  s.bats = []; s.webs = [];
  for (const r of s.rooms) {
    if (r.outdoor) continue;
    for (let n = Math.random() < 0.55 ? 1 + Math.floor(Math.random() * 3) : 0; n > 0; n--) {
      const x = r.x0 + Math.random() * (r.x1 - r.x0 + 1), y = r.y0 + Math.random() * (r.y1 - r.y0 + 1);
      if (open(Math.floor(x), Math.floor(y)) && !s.struct[`${Math.floor(x)},${Math.floor(y)}`]) s.bats.push({ x, y, h: WALL_H - 0.35, rx: x, ry: y, state: "roost", t: Math.random() * 10, vx: 0, vy: 0 });
    }
  }
  // webs where two walls meet (a corner of a room), about one corner in three
  let seed = w * 31 + h;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let y = 1; y < h - 1; y++) for (let x = s.m.ox; x < w - 1; x++) {
    if (!open(x, y) || s.struct[`${x},${y}`]) continue;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (wall(x + sx, y) && wall(x, y + sy) && rnd() < 0.35) s.webs.push({ x, y, sx, sy });
  }
}
function updateBats(s, dt) {
  const p = s.p;
  for (const b of s.bats) {
    b.t += dt;
    if (b.state === "roost") {
      if (Math.hypot(b.x - p.x, b.y - p.y) < 3.2) { // startled: off they go, away from you
        b.state = "fly"; b.flyT = 3.5 + Math.random() * 3;
        const a = Math.atan2(b.y - p.y, b.x - p.x) + (Math.random() - 0.5) * 1.6;
        b.vx = Math.cos(a) * 3.8; b.vy = Math.sin(a) * 3.8;
        if (s.time > (s.batSfxT || 0)) { s.batSfxT = s.time + 1.5; ev(s, "bats", { x: b.x, y: b.y }); sfx("bat"); }
      }
      continue;
    }
    // fluttering: jinking left and right, bouncing off the walls, swooping low, then back up to hang somewhere new
    const turn = (Math.random() - 0.5) * dt * 9, c = Math.cos(turn), sn = Math.sin(turn);
    [b.vx, b.vy] = [b.vx * c - b.vy * sn, b.vx * sn + b.vy * c];
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    if (solidAt(s, nx, b.y, true, 1.6)) b.vx = -b.vx; else b.x = nx;
    if (solidAt(s, b.x, ny, true, 1.6)) b.vy = -b.vy; else b.y = ny;
    if (b.state === "fly") {
      b.h += ((1.9 + Math.sin(b.t * 2.7) * 0.5) - b.h) * Math.min(1, dt * 3);
      if ((b.flyT -= dt) <= 0) b.state = "settle";
    } else {
      b.h += (WALL_H - 0.35 - b.h) * Math.min(1, dt * 2); b.vx *= Math.pow(0.3, dt); b.vy *= Math.pow(0.3, dt);
      if (b.h > WALL_H - 0.45 && Math.hypot(b.x - p.x, b.y - p.y) > 3.5) { b.state = "roost"; b.vx = b.vy = 0; }
    }
  }
}

// down the stairs: same wizard, same gear, fresh on their feet in a new place
function arrive(p, x, y) {
  return Object.assign(p, { x, y, h: 0, vh: 0, falling: false, safeX: x, safeY: y, safeH: 0, kx: 0, ky: 0, inv: 1.5, melee: 0, cast: 0, fireCd: 0, lev: 0, torch: false, charging: -1,
    hasKey: false, face: -Math.PI / 2, heading: null, cloakT: 0, quickT: 0, windUsed: false, pit: 0, pitDone: false, blade: null,
    ...(bonus(p, "warden") ? { ward: 2, wardT: 45 } : {}) }); // (the Warden's Amulet: every floor, you arrive in Ice Armor)
}
// tier: how much tougher the dead are on this floor (more health, a little faster, and from tier 3 they hit for two hearts)
function newEnemy(type, x, y, i, tier = 0) {
  const hp = BIG({ type }) ? ENEMY[type].hp : Math.round(ENEMY[type].hp * (1 + 0.4 * tier));
  const e = { type, x, y, hx: x, hy: y, hp, maxHp: hp, spd: 1 + 0.07 * tier, dmg: tier >= 3 ? 2 : 1, tier, r: ENEMY[type].r, alive: true, state: BIG({ type }) ? "idle" : type === "spider" ? "hang" : "walk",
    st: 0, hurt: 0, kx: 0, ky: 0, t: i * 1.7, hit: -1, aggro: false, cd: 0, face: 1 };
  if (type === "dragon") resetDragon(e);
  if (type === "knight") { e.fx = 0; e.fy = 1; e.guardT = 0; }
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
  if (e.type === "kraken") return krakenCircles(e);
  if (e.type !== "dragon") return [{ x: e.x, y: e.y, r: e.r, mul: 1 }];
  const out = [{ x: e.x, y: e.y, r: 0.85, mul: 1 }];
  for (let i = 3; i < NECK; i += 2) out.push({ x: e.neck[i].x, y: e.neck[i].y, r: 0.3, mul: 1 });
  out.push({ x: e.head.x, y: e.head.y, r: 0.45, mul: 1.5, head: true });
  return out;
}
// ---------- Morvane, the Mad Archmage: blinks around his throne room, throws rings and fans of green fire, raises the dead ----------
function updateArchmage(s, e, dt, d, dx, dy) {
  const p = s.p, angry = e.hp <= e.maxHp / 2, room = s.rooms?.find((r) => r.boss === "throne");
  e.vis ??= 1; e.casts ??= 0;
  e.h = 0; e.kx = e.ky = 0;
  if (e.state === "idle") return;
  if (e.state === "speak") { if (e.cd <= 0) { e.state = "walk"; e.cd = 0.8; } return; } // a word before the fight
  if (angry && !e.enraged) { e.enraged = true; e.state = "blink"; e.st = 0.6; ev(s, "morvanerage", { x: e.x, y: e.y }); sfx("roar"); return; }
  const shoot = (ang, sp = 4.2) => s.shots.push({ kind: "spit", by: "morvane", x: e.x + Math.cos(ang) * 0.5, y: e.y + Math.sin(ang) * 0.5, h: 0.75, vh: -0.03, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 0.2, life: 4, t: 0, dmg: 1 });
  if (e.state === "blink") { // fading out, then reappearing somewhere else in the room
    e.st -= dt; e.vis = Math.max(0, e.st / 0.6);
    if (e.st <= 0 && room) {
      for (let t = 0; t < 40; t++) {
        const x = room.x0 + 1.5 + Math.random() * (room.x1 - room.x0 - 2), y = room.y0 + 1.5 + Math.random() * (room.y1 - room.y0 - 2);
        if (!solidAt(s, x, y) && Math.hypot(x - p.x, y - p.y) > 3.2) { e.x = x; e.y = y; break; }
      }
      e.state = "appear"; e.st = 0.5; ev(s, "blink", { x: e.x, y: e.y }); sfx("power");
    }
    return;
  }
  if (e.state === "appear") { e.st -= dt; e.vis = 1 - Math.max(0, e.st / 0.5); if (e.st <= 0) { e.vis = 1; e.state = "walk"; e.cd = 0.6; } return; }
  if (e.state === "wind") { // raising the staff: what comes next depends on the spell
    e.st -= dt;
    if (e.st > 0) return;
    const aim = Math.atan2(dy, dx);
    if (e.spell === "ring") { const n = angry ? 18 : 12, off = Math.random() * Math.PI; for (let i = 0; i < n; i++) shoot(off + i / n * Math.PI * 2, angry ? 3.8 : 3.4); }
    else if (e.spell === "fan") { const n = angry ? 7 : 5; for (let i = 0; i < n; i++) shoot(aim + (i - (n - 1) / 2) * 0.2, 5.2); }
    else if (e.spell === "spiral") { e.spiral = angry ? 2.2 : 1.6; e.spiralA = aim; }
    else if (e.spell === "raise") {
      const n = s.enemies.filter((m) => m.raised && m.alive).length;
      for (let k = 0; k < Math.min(2, 4 - n); k++) {
        const a = Math.random() * Math.PI * 2, x = e.x + Math.cos(a) * 1.6, y = e.y + Math.sin(a) * 1.6;
        if (solidAt(s, x, y)) continue;
        const m = newEnemy(Math.random() < 0.5 ? "skeleton" : "hollow", x, y, s.enemies.length, s.tier);
        Object.assign(m, { raised: true, aggro: true, hh: 0 }); s.enemies.push(m);
        ev(s, "summon", { x, y }); // (Morvane raising the dead: not the Levitate "raise")
      }
    }
    sfx("cast"); ev(s, "mcast", { x: e.x, y: e.y, spell: e.spell });
    e.state = "walk"; e.casts++;
    e.cd = (angry ? 1.0 : 1.5) + Math.random() * 0.5;
    return;
  }
  // a spiral keeps spinning out while he walks
  if (e.spiral > 0) { e.spiral -= dt; e.spT = (e.spT || 0) - dt; if (e.spT <= 0) { e.spT = 0.09; e.spiralA += 0.5; shoot(e.spiralA, 3.6); shoot(e.spiralA + Math.PI, 3.6); } }
  // too close: he flicks away
  if (d < 1.6 && e.cd < 1.2 && !(e.spiral > 0)) { e.state = "blink"; e.st = 0.35; return; }
  if (e.cd > 0) return;
  if (e.casts >= (angry ? 2 : 3)) { e.casts = 0; e.state = "blink"; e.st = 0.6; return; }
  const minions = s.enemies.filter((m) => m.raised && m.alive).length;
  const pool = ["ring", "fan", "fan", angry ? "spiral" : "ring"]; if (minions < 2) pool.push("raise");
  e.spell = pool[Math.floor(Math.random() * pool.length)];
  e.state = "wind"; e.st = e.spell === "raise" ? 0.9 : 0.6;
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

// ---------- the armoured knight: an empty suit of plate, quick and hard to hurt ----------
// Its armour turns spells (a fifth of what a bolt or a burst would do, less if its shield is toward them) and its shield
// turns the staff from the front (a third). What it can't stand: a blade (an enchanted staff: half again, and it breaks
// its guard so it reels), or being helpless (lifted or frozen: the staff does double). Ice Armor takes its blows. It
// slashes up close, brings its sword down overhead (a wide ring shows where), and from further off lowers its shield and
// charges; run into a wall and it reels.
function knightTakes(s, e, dmg, fx, fy) {
  const src = s.dmgSrc || "spell", helpless = e.lift > 0 || e.frozen > 0 || e.state === "stagger" || s.dmgCrit; // (dmgCrit: it was frozen and the staff just shattered the ice)
  if (src === "sword") { if (!helpless && e.state !== "strike") { e.state = "stagger"; e.st = 0.75; ev(s, "guardbreak", { x: e.x, y: e.y }); sfx("clang"); } return dmg * 1.5; }
  if (helpless) return src === "staff" ? dmg * 2 : dmg * 0.5;
  if (e.stun > 0 && src === "staff") return dmg * 1.5; // (dazed by lightning: its guard is down)
  if (src === "burn") return dmg * 0.5;
  const ax = fx - e.x, ay = fy - e.y, al = Math.hypot(ax, ay) || 1, front = (ax * e.fx + ay * e.fy) / al > 0.25;
  if (front && e.state !== "charge" && !(e.state === "strike" && e.atk === "smash")) { e.guardT = 0.55; ev(s, "deflect", { x: e.x + e.fx * 0.4, y: e.y + e.fy * 0.4, staff: src === "staff" }); sfx("clang"); return dmg * (src === "staff" ? 0.35 : 0.12); }
  return dmg * (src === "staff" ? 1 : 0.25);
}
function updateKnight(s, e, dt, d, dx, dy, level, sees) {
  const p = s.p, sp = ENEMY.knight.speed * (e.spd || 1);
  e.st -= dt; e.guardT = Math.max(0, (e.guardT || 0) - dt);
  if (e.state !== "charge" && e.state !== "strike") { const tx = dx / d, ty = dy / d, k = Math.min(1, dt * 8); e.fx += (tx - e.fx) * k; e.fy += (ty - e.fy) * k; const fl = Math.hypot(e.fx, e.fy) || 1; e.fx /= fl; e.fy /= fl; } // (it turns to face you)
  let vx = 0, vy = 0;
  if (e.state === "stagger") { if (e.st <= 0) { e.state = "walk"; e.cd = 0.4; } }
  else if (e.state === "wind") {
    if (e.st <= 0) {
      if (e.atk === "slash") { e.state = "strike"; e.st = 0.24; if (d < 1.6 && level && (dx * e.fx + dy * e.fy) / d > 0.2) hurtPlayer(s, e.x, e.y, e.dmg); ev(s, "kslash", { x: e.x, y: e.y }); sfx("swing"); }
      else if (e.atk === "smash") { e.state = "strike"; e.st = 0.95; const ix = e.x + e.fx * 0.95, iy = e.y + e.fy * 0.95; if (Math.hypot(p.x - ix, p.y - iy) < 1.75 && level) hurtPlayer(s, ix, iy, e.dmg + 1); ev(s, "ksmash", { x: ix, y: iy }); sfx("boom"); }
      else { e.state = "charge"; e.st = 0.8; e.hitP = false; ev(s, "kcharge", { x: e.x, y: e.y }); sfx("gate"); }
    }
  } else if (e.state === "strike") { if (e.st <= 0) { e.state = "walk"; e.cd = e.atk === "smash" ? 1.2 : 0.65; } }
  else if (e.state === "charge") {
    vx = e.fx * 7.2; vy = e.fy * 7.2;
    if (!e.hitP && d < e.r + R + 0.25 && level) { e.hitP = true; const hp0 = p.hp; hurtPlayer(s, e.x, e.y, e.dmg); if (p.hp < hp0) { p.kx += e.fx * 5; p.ky += e.fy * 5; } }
    if (solidAt(s, e.x + e.fx * (e.r + 0.15), e.y + e.fy * (e.r + 0.15))) { e.state = "stagger"; e.st = 1.5; vx = vy = 0; ev(s, "kwall", { x: e.x, y: e.y }); sfx("door"); } // into the wall: it reels
    else if (e.st <= 0) { e.state = "walk"; e.cd = 1.0; }
  } else {
    if (e.aggro) {
      if (e.cd <= 0 && level && d < 1.45) { e.state = "wind"; e.atk = Math.random() < 0.62 ? "slash" : "smash"; e.st = e.atk === "slash" ? 0.4 : 0.85; }
      else if (e.cd <= 0 && level && d > 2.8 && d < 7.5 && sees && Math.random() < dt * 0.9) { e.state = "wind"; e.atk = "charge"; e.st = 0.65; }
      else if (d > 1.1) { vx = dx / d * sp; vy = dy / d * sp; }
    }
    if (e.hurt > 0) vx = vy = 0;
  }
  return [vx, vy];
}
// a blade strike's bite: fire sets it burning, ice freezes, lightning stuns and leaps on, wind throws it in the air
function bladeHit(s, e, c, el) {
  if (el === "fire") { e.burn = Math.max(e.burn || 0, 2.4); e.frozen = 0; }
  else if (el === "ice") freezeEnemy(s, e, 1.8);
  else if (el === "lightning") {
    e.stun = Math.max(e.stun || 0, BIG(e) ? 0.35 : 1.0);
    const next = s.enemies.filter((o) => o !== e && o.alive && o.state !== "bones" && Math.hypot(o.x - c.x, o.y - c.y) < 3.2).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    if (next) { ev(s, "bolt", { pts: [[c.x, c.y, 1.0], [next.x, next.y, (next.h || 0) + 0.6]], hits: 1, quiet: true }); s.dmgSrc = "sword"; s.dmgEl = "lightning"; damageEnemy(s, next, 2, c.x, c.y, true, 3); s.dmgSrc = s.dmgEl = null; if (next.alive) next.stun = Math.max(next.stun || 0, 0.8); }
  } else if (el === "levitate") liftEnemy(s, e, 1.8);
  ev(s, "bladehit", { el, x: c.x, y: c.y, h: c.h });
}

// ---------- the cinder: a corpse that walks in green fire ----------
// Fire feeds it (whatever fire would have done, it heals), and the staff, a non-ice blade and lightning go straight
// through the flames. Cold is what it fears: ice does half again, a frozen cinder is quenched, and the staff breaks it
// (the shatter). Shallow water hisses and eats at it. It walks at you burning (its touch burns) and throws green fire.
function cinderTakes(s, e, dmg) {
  if (s.dmgCrit) return dmg;                                               // frozen, and the staff broke the ice: it breaks with it
  const el = s.dmgEl;
  if (el === "ice") return dmg * 1.5;
  if (el === "fire") { const was = e.hp; e.hp = Math.min(e.maxHp, e.hp + Math.max(1, dmg)); e.flare = 1.4; e.frozen = 0; ev(s, "cinderfeed", { x: e.x, y: e.y, healed: e.hp - was }); return 0; }
  ev(s, "cinderthrough", { x: e.x, y: e.y, src: s.dmgSrc || "spell" }); return 0;
}
function updateCinder(s, e, dt, d, dx, dy, level, sees) {
  const p = s.p, sp = ENEMY.cinder.speed * (e.spd || 1); let vx = 0, vy = 0;
  e.st -= dt; e.flare = Math.max(0, (e.flare || 0) - dt);
  if (e.state === "wind") { // gathering fire in its hand, then the throw
    if (e.st <= 0) {
      const sh0 = (e.h || 0) + 1.0, th = p.h + 0.6, spd = 5.2, tt = d / spd;
      s.shots.push({ kind: "spit", x: e.x + dx / d * 0.4, y: e.y + dy / d * 0.4, h: sh0, vh: (th - sh0) / tt, vx: dx / d * spd, vy: dy / d * spd, r: 0.2, life: 3, t: 0, dmg: e.dmg });
      ev(s, "cinderthrow", { x: e.x, y: e.y }); sfx("cast"); e.state = "strike"; e.st = 0.3;
    }
  } else if (e.state === "strike") { if (e.st <= 0) { e.state = "walk"; e.cd = 2.2 + Math.random(); } }
  else {
    if (e.aggro) {
      if (e.cd <= 0 && sees && level && d > 2.2 && d < 7) { e.state = "wind"; e.st = 0.55; }
      else if (d > 0.7) { vx = dx / d * sp; vy = dy / d * sp; }
    }
    if (d < e.r + R + 0.05 && level) hurtPlayer(s, e.x, e.y, e.dmg);          // its touch burns
    if (e.hurt > 0) vx = vy = 0;
  }
  if (cellAt(s, e.x, e.y) === "y" && (e.hissT = (e.hissT || 0) - dt) <= 0) { e.hissT = 0.5; s.dmgEl = "ice"; damageEnemy(s, e, 1, e.x, e.y, false, 0); s.dmgEl = null; ev(s, "hiss", { x: e.x, y: e.y }); } // water eats at it
  return [vx, vy];
}

// ---------- the mourner: a veiled widow who keens ----------
// She keeps her distance (closer than three tiles and she drifts back, further than five and she follows) and keens
// every few seconds: a rising wail (she lifts her arms, KEEN_WIND), then the keen itself, which goes through stone and
// reaches KEEN_R: it can't be outrun or hidden from. Ice Armor takes it, and the cold goes back down her throat (she
// freezes). Lightning's stun cuts the keen off. She's frail: anything hurts her.
const KEEN_R = 8.5, KEEN_WIND = 1.4;
function updateMourner(s, e, dt, d, dx, dy) {
  const p = s.p, sp = ENEMY.mourner.speed * (e.spd || 1); let vx = 0, vy = 0;
  e.st -= dt;
  if (d < KEEN_R && !e.aggro && d < 6.5) { e.aggro = true; ev(s, "spot", { kind: e.type }); } // (she knows you're there, wall or no wall)
  if (e.state === "wind") {
    if (e.st <= 0) {
      e.state = "strike"; e.st = 0.9; ev(s, "keen", { x: e.x, y: e.y, r: KEEN_R }); sfx("keen");
      if (d < KEEN_R && !s.dead) {
        if (p.ward > 0) { p.ward--; p.inv = Math.max(p.inv, 0.4); ev(s, "wardblock", { left: p.ward }); ev(s, "keenward", { x: e.x, y: e.y }); freezeEnemy(s, e, 2.8); } // the cold goes back down her scream
        else if (p.inv <= 0 && !globalThis.__noHurt) { hurtPlayer(s, e.x, e.y, e.dmg); ev(s, "keenhit"); }
      }
    }
  } else if (e.state === "strike") { if (e.st <= 0) { e.state = "walk"; e.cd = 4.5 + Math.random() * 2; } }
  else {
    if (e.aggro) {
      const want = d < 3 ? -1 : d > 5 ? 1 : 0;
      vx = dx / d * sp * want; vy = dy / d * sp * want;
      if (e.cd <= 0 && d < KEEN_R) { e.state = "wind"; e.st = KEEN_WIND; ev(s, "keenwarn", { x: e.x, y: e.y }); sfx("keenrise"); }
    } else { vx = (e.hx + Math.cos(e.t * 0.5) * 0.8 - e.x) * 0.6; vy = (e.hy + Math.sin(e.t * 0.6) * 0.6 - e.y) * 0.6; }
    if (e.hurt > 0) vx = vy = 0;
  }
  return [vx, vy];
}

// ---------- the shade: your own outline ----------
// In the dark your blows pass through it, and it's quick. In light it's solid, slower, and hurts like anything else.
// Light: a lit torch near it, or your own light near it (the flame held on your staff, Ember Cloak, the Lantern Amulet).
export function litAt(s, x, y) {
  const p = s.p;
  if ((p.torch || p.cloakT > 0 || bonus(p, "lantern")) && Math.hypot(p.x - x, p.y - y) < 3.4) return true;
  for (const t of s.m.torches) if (Math.abs(t.x + 0.5 - x) < 3.8 && Math.abs(t.y + 0.5 - y) < 3.8 && s.lit.has(`${t.x},${t.y}`) && Math.hypot(t.x + 0.5 - x, t.y + 0.5 - y) < 3.8) return true;
  return !!s.room?.outdoor && Math.hypot(p.x - x, p.y - y) < 12;
}
function shadeTakes(s, e, dmg) {
  if (litAt(s, e.x, e.y)) return dmg;
  ev(s, "shadethrough", { x: e.x, y: e.y }); return 0;
}
function updateShade(s, e, dt, d, dx, dy, level) {
  e.st -= dt; e.lit = litAt(s, e.x, e.y);
  const sp = (e.lit ? 1.35 : 2.5) * (e.spd || 1); let vx = 0, vy = 0;
  if (e.state === "wind") { if (e.st <= 0) { e.state = "strike"; e.st = 0.25; if (d < 1.35 && level) hurtPlayer(s, e.x, e.y, e.dmg); ev(s, "shadestrike", { x: e.x, y: e.y }); } }
  else if (e.state === "strike") { if (e.st <= 0) { e.state = "walk"; e.cd = 0.9; } }
  else {
    if (e.aggro) { if (d < 1.1 && e.cd <= 0 && level) { e.state = "wind"; e.st = 0.4; } else if (d > 0.8) { vx = dx / d * sp; vy = dy / d * sp; } }
    if (e.hurt > 0) vx = vy = 0;
  }
  if (e.lit && !e.wasLit) ev(s, "shadelit", { x: e.x, y: e.y });
  e.wasLit = e.lit;
  return [vx, vy];
}

// ---------- the kraken: it lives in the drowned cistern's pool (plan.kraken: the pool, its arms' roots) ----------
// Its arms come up out of the water: one rises over you and slams down where you stand (a ring shows where), then lies
// on the stone a moment (strike it then and it recoils into the deep); one close by coils and sweeps along the walkway.
// Every few blows the head surfaces at the edge nearest you, spits ink, and can be hit hard; then it goes under. At
// half its life it's quicker, and three arms come at you at once.
function resetKraken(s, e) {
  const k = s.plan?.kraken; if (!k) return;
  e.pool = k.pool; e.shore = k.shore;
  e.arms = k.arms.map(([ax, ay], i) => ({ i, ax: ax + 0.5, ay: ay + 0.5, st: "idle", t: Math.random() * 6, tx: ax + 0.5, ty: ay + 0.5, th: 2.4, ox: 0, oy: 0 }));
  for (const a of e.arms) { const [cx, cy] = [(e.pool[0] + e.pool[2] + 1) / 2, (e.pool[1] + e.pool[3] + 1) / 2], ox = a.ax - cx, oy = a.ay - cy, ol = Math.hypot(ox, oy) || 1; a.ox = ox / ol; a.oy = oy / ol; }
  e.head = { x: e.x, y: e.y, h: -2.6, st: "under", t: 0, taken: 0 }; e.blows = 0; e.recoils = 0; e.cd = 1.5; e.state = "idle";
}
// where an arm's tip rests, and the points along it (the views draw it through these; the rules hit-test near the tip)
export function armPoints(a, n = 9) {
  const up = a.st === "stuck" || a.st === "sweep" || a.st === "coil" ? 0.9 : Math.max(-0.6, Math.min(2.6, a.th + 0.4)), x0 = a.ax, y0 = a.ay, pts = [];
  const x2 = a.tx + (x0 - a.tx) * 0.3, y2 = a.ty + (y0 - a.ty) * 0.3, h2 = a.th + Math.max(0, up - a.th) * 0.5;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
    pts.push({ x: (b0 + b1) * x0 + b2 * x2 + b3 * a.tx, y: (b0 + b1) * y0 + b2 * y2 + b3 * a.ty, h: b0 * -0.6 + b1 * up + b2 * h2 + b3 * a.th });
  }
  return pts;
}
function krakenCircles(e) {
  const out = [];
  if (e.head && e.head.h > -0.4) out.push({ x: e.head.x, y: e.head.y, r: 1.3, mul: 1.6, head: true, h: e.head.h + 0.8 });
  for (const a of e.arms || []) { if (a.st === "recoil" || a.st === "under") continue; const pts = armPoints(a, 6); for (const k of [4, 5, 6]) if (pts[k].h > -0.2) out.push({ x: pts[k].x, y: pts[k].y, r: 0.42, mul: a.st === "stuck" ? 1 : 0.6, arm: a.i, h: pts[k].h }); }
  if (!out.length) out.push({ x: -1e6, y: -1e6, r: 0, mul: 0, h: -9 }); // (all under: nothing anything can reach)
  return out;
}
function krakenTakes(s, e, dmg, part) {
  if (part?.arm !== undefined) { const a = e.arms[part.arm]; if (a && a.st !== "recoil" && (a.st === "stuck" || s.dmgSrc === "sword")) { a.st = "recoil"; a.t = 2.4; e.recoils = (e.recoils || 0) + 1; ev(s, "krecoil", { x: part.x, y: part.y }); } }
  if (part?.head) { e.head.taken += dmg; if (e.head.taken >= 9 && e.head.st === "up") { e.head.st = "dive"; e.head.t = 0.7; ev(s, "kflinch", { x: e.head.x, y: e.head.y }); } }
  return dmg;
}
function updateKraken(s, e, dt, d) {
  const p = s.p, angry = e.hp <= e.maxHp / 2, H = e.head;
  if (!e.arms) resetKraken(s, e);
  if (s.boss !== "fight") { for (const a of e.arms) { a.t += dt; a.st = "idle"; a.tx = a.ax - a.ox * 1.2 + Math.sin(a.t * 0.6) * 0.3; a.ty = a.ay - a.oy * 1.2 + Math.cos(a.t * 0.5) * 0.3; a.th = -1.6 + Math.max(0, Math.sin(a.t * 0.4 + a.i * 2)) * 1.45; } return; } // (under the water: now and then a tip breaks the surface)
  e.cd -= dt;
  const reach = (a) => Math.hypot(p.x - a.ax, p.y - a.ay);
  const busy = e.arms.filter((a) => !["idle", "under"].includes(a.st)).length;
  for (const a of e.arms) {
    a.t += dt;
    if (a.st === "idle") { // standing up out of the water by its root, swaying, leaning in over the pool (and a little toward you)
      const lean = Math.min(0.7, reach(a) * 0.15), ux = (p.x - a.ax) / (reach(a) || 1), uy = (p.y - a.ay) / (reach(a) || 1);
      a.tx += (a.ax - a.ox * 1.5 + ux * lean + Math.sin(a.t * 1.3 + a.i) * 0.4 - a.tx) * Math.min(1, dt * 2); a.ty += (a.ay - a.oy * 1.5 + uy * lean + Math.cos(a.t * 1.1 + a.i) * 0.4 - a.ty) * Math.min(1, dt * 2);
      a.th += (2.5 + Math.sin(a.t * 1.7 + a.i) * 0.5 - a.th) * Math.min(1, dt * 1.6);
    } else if (a.st === "rise") { // up over where you stand...
      a.tx += (a.aimX - a.tx) * Math.min(1, dt * 5); a.ty += (a.aimY - a.ty) * Math.min(1, dt * 5); a.th += (4.4 - a.th) * Math.min(1, dt * 4);
      if ((a.st2 -= dt) <= 0) { a.st = "slam"; a.st2 = 0.16; }
    } else if (a.st === "slam") { // ...and down
      a.th = Math.max(0.12, a.th - dt * 30); a.tx = a.aimX; a.ty = a.aimY;
      if ((a.st2 -= dt) <= 0) { a.st = "stuck"; a.st2 = angry ? 1.1 : 1.5; a.th = 0.12; ev(s, "kslam", { x: a.tx, y: a.ty }); sfx("boom"); sfx("splash"); if (Math.hypot(p.x - a.tx, p.y - a.ty) < 0.95 && p.h < 0.8) hurtPlayer(s, a.tx, a.ty, e.tier >= 3 ? 2 : 1); e.blows++; }
    } else if (a.st === "stuck") { a.th = 0.12; if ((a.st2 -= dt) <= 0) { a.st = "idle"; } }
    else if (a.st === "coil") { // drawn back to one side, low...
      a.tx += (a.ax + Math.cos(a.sw0) * 2.5 - a.tx) * Math.min(1, dt * 6); a.ty += (a.ay + Math.sin(a.sw0) * 2.5 - a.ty) * Math.min(1, dt * 6); a.th += (0.6 - a.th) * Math.min(1, dt * 5);
      if ((a.st2 -= dt) <= 0) { a.st = "sweep"; a.st2 = 0.6; a.hitP = false; sfx("swing"); }
    } else if (a.st === "sweep") { // ...then across the walkway
      const k = 1 - a.st2 / 0.6, ang = a.sw0 + (a.sw1 - a.sw0) * k;
      a.tx = a.ax + Math.cos(ang) * 2.5; a.ty = a.ay + Math.sin(ang) * 2.5; a.th = 0.55;
      if (!a.hitP && p.h < 0.9) for (const q of armPoints(a, 6).slice(3)) if (Math.hypot(p.x - q.x, p.y - q.y) < 0.7) { a.hitP = true; hurtPlayer(s, q.x, q.y, e.tier >= 3 ? 2 : 1); break; }
      if ((a.st2 -= dt) <= 0) { a.st = "idle"; e.blows++; }
    } else if (a.st === "recoil") { a.th += (-1.5 - a.th) * Math.min(1, dt * 4); a.tx += (a.ax - a.ox - a.tx) * Math.min(1, dt * 3); a.ty += (a.ay - a.oy - a.ty) * Math.min(1, dt * 3); if ((a.t -= dt * 2) <= 0) { a.st = "idle"; a.t = 0; } }
  }
  // another blow: the arm nearest you that can reach (one at a time, two when it's angry, three below half)
  const due = e.blows >= 3 || (e.recoils || 0) >= 2; // (three blows struck, or two arms beaten back: its head comes up next)
  if (e.cd <= 0 && busy < (angry ? 3 : 2) && H.st === "under" && !due) {
    const free = e.arms.filter((a) => a.st === "idle" && a.th > 1.2 && reach(a) < 8.5).sort((a, b) => reach(a) - reach(b)); // (risen, and in reach)
    if (free.length) {
      // a sweep from an arm close by, or one rising to come down on you; never the same twice running, mostly
      const near = free[0], sweep = reach(near) < 3.4 && (e.lastAtk !== "sweep" ? Math.random() < 0.6 : Math.random() < 0.2);
      if (sweep) { const a = near; a.st = "coil"; a.st2 = 0.7; const toP = Math.atan2(p.y - a.ay, p.x - a.ax), side = Math.random() < 0.5 ? 1 : -1; a.sw0 = toP - side * 1.2; a.sw1 = toP + side * 1.2; ev(s, "kcoil", { x: a.ax, y: a.ay }); }
      else { const a = free[Math.min(free.length - 1, Math.floor(Math.random() * 2))]; a.st = "rise"; a.st2 = angry ? 0.6 : 0.8; a.aimX = p.x; a.aimY = p.y; ev(s, "krise", { x: p.x, y: p.y }); }
      e.lastAtk = sweep ? "sweep" : "slam"; e.cd = angry ? 0.8 : 1.4;
    }
  }
  // the head: after a few blows (or when its arms are down), it surfaces at the edge near you
  const [px0, py0, px1, py1] = e.pool;
  if (H.st === "under" && due && e.arms.every((a) => a.st === "idle" || a.st === "recoil")) {
    e.blows = 0; e.recoils = 0; H.st = "rise"; H.t = 1.0; H.taken = 0;
    H.x = Math.max(px0 + 1.45, Math.min(px1 - 0.45, p.x)); H.y = Math.max(py0 + 1.45, Math.min(py1 - 0.45, p.y)); // (inside the pool, as near you as it comes: a staff's reach from the edge)
    ev(s, "ksurface", { x: H.x, y: H.y }); sfx("kroar");
  } else if (H.st === "rise") { H.h += (0.15 - H.h) * Math.min(1, dt * 4); if ((H.t -= dt) <= 0) { H.st = "up"; H.t = angry ? 3.0 : 3.6; H.ink = 0; H.warned = false; } }
  else if (H.st === "up") {
    H.t -= dt; H.h = 0.15 + Math.sin(e.t * 3) * 0.06;
    // ink: a moment after it comes up (a window to strike), and again; each time its beak gapes first (a gurgle), and
    // the fan comes slow enough to step out of
    const every = angry ? 1.3 : 1.7;
    if ((H.ink += dt) > every - 0.45 && !H.warned) { H.warned = true; ev(s, "kinkwarn", { x: H.x, y: H.y }); sfx("splat"); }
    if (H.ink > every) {
      H.ink = 0; H.warned = false; const toP = Math.atan2(p.y - H.y, p.x - H.x), n = angry ? 5 : 3;
      for (let i = 0; i < n; i++) { const a = toP + (i - (n - 1) / 2) * 0.24, sp = 4.2; s.shots.push({ kind: "ink", x: H.x + Math.cos(a) * 1.0, y: H.y + Math.sin(a) * 1.0, h: 1.0, vh: -0.12, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 0.24, life: 3, t: 0, dmg: 1 }); }
      ev(s, "kink", { x: H.x, y: H.y }); sfx("ink");
    }
    if (H.t <= 0) { H.st = "dive"; H.t = 0.8; }
  } else if (H.st === "dive") { H.h += (-2.6 - H.h) * Math.min(1, dt * 3); if ((H.t -= dt) <= 0) { H.st = "under"; H.h = -2.6; e.cd = 0.8; ev(s, "kdive", { x: H.x, y: H.y }); } }
  return [0, 0];
}

// ---------- the grid ----------
export const cellAt = (s, x, y) => s.m.cells[Math.floor(y)]?.[Math.floor(x)];
export const structAt = (s, x, y) => s.struct[`${Math.floor(x)},${Math.floor(y)}`];
const secretAt = (s, x, y) => s.secrets[`${Math.floor(x)},${Math.floor(y)}`];
const angDiff = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
// an illusory bridge exists only in its view (HD-2D ones also need the camera turned to the right angle)
export function bridgeActive(s, st) {
  if (st.raisedT > 0) return true; // floated into place by Levitate
  if (st.view === "lev") return false; // (a walkway over a chasm: only while Levitate holds its stones up)
  if (st.view === "hd") return s.view === 1 && angDiff(s.camYaw, st.yaw) < 0.12;
  if (st.view === "top") return s.view === 0;
  return true;
}
// the heights you could stand at here: floor 0, a ledge top, a point on a stair, a bridge deck
export function surfaces(s, x, y) {
  const st = structAt(s, x, y);
  if (!st) return [0];
  // a floating stair (over the void) is a slab you can walk on, and, once it's high enough, walk under
  const under = (v) => (st.float && v >= FLOAT_CLEAR ? [0, v] : [v]);
  if (st.kind === "block") return under(st.h);
  if (st.kind === "stair") { const k = Math.max(0, Math.min(1, (st.edge - y) / st.cells.length)); return under(st.from + (st.to - st.from) * k); }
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
export const iceAt = (s, x, y) => s.ice[`${Math.floor(x)},${Math.floor(y)}`] > 0;
const doorAt = (s, x, y) => s.doors[`${Math.floor(x)},${Math.floor(y)}`];
const shelfAt = (s, x, y) => s.shelves[`${Math.floor(x)},${Math.floor(y)}`];
// a button set into a wall: hit it (staff or spell) and the gates it works rise. Which gates: the level's LINKS for it,
// or else the nearest shut gate
function pressButton(s, x, y) {
  const k = `${Math.floor(x)},${Math.floor(y)}`, b = s.buttons[k];
  if (!b || b.pressed) return false;
  b.pressed = true;
  let gates = (s.links[k] || []).map(([gx, gy]) => s.doors[`${gx},${gy}`]).filter(Boolean);
  if (!gates.length) { const shut = Object.values(s.doors).filter((d) => d.kind === "J" && !d.open).sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y)); if (shut[0]) gates = [shut[0]]; }
  for (const g of gates) g.open = true;
  ev(s, "button", { x: b.x + 0.5, y: b.y + 0.5, gates: gates.map((g) => [g.x + 0.5, g.y + 0.5]) }); sfx("gate");
  return true;
}
// a bookcase that hides a doorway: Levitate lifts it, and it slides away into the wall beside it
function moveShelf(s, sh) {
  if (!sh || sh.moved) return;
  sh.moved = true; s.m.cells[sh.y][sh.x] = ".";
  ev(s, "shelf", { x: sh.x + 0.5, y: sh.y + 0.5 }); sfx("power");
}
// what stops a walker
// h: the walker's height; drop: may it step off a ledge (the player can, monsters can't)
export const conjuredAt = (s, x, y) => s.conjured.find((cj) => cj.x === Math.floor(x) && cj.y === Math.floor(y));
export function solidAt(s, x, y, fly = false, h = 0, drop = false) {
  const cj = conjuredAt(s, x, y);
  if (cj?.kind === "wall") return true;
  const c = cellAt(s, x, y);
  if (c === "~") return !fly && cj?.kind !== "slab" && !iceAt(s, x, y); // levitating, a conjured slab or frozen slime carries you over it
  if (c === "_") { if (fly || drop) return false; const st = structAt(s, x, y); return !(st?.kind === "bridge" && bridgeActive(s, st)); } // a chasm: nothing stops you walking off the edge (the dead won't); float over it, or walk a lifted walkway
  if (c === undefined || "#T|b^tf+LOkj".includes(c)) return true;
  if (c === "S") return !secretAt(s, x, y).open;
  if (c === "D" || c === "G" || c === "B" || c === "J") return !doorAt(s, x, y).open;
  if (c === "K") return !shelfAt(s, x, y).moved;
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
  if (c === "~" || c === "_" || c === "u" && propAt(s, x, y).broken || c === "f" || c === "L") return false; // shots fly over slime and chasms, slip between fence bars and past lamp posts
  if (c === "+") return h < 0.85; // over a gravestone
  if (c === undefined || "#T|buC^tOkj".includes(c)) return h < WALL_H || c === undefined;
  if (c === "S") return !secretAt(s, x, y).open;
  if (c === "D" || c === "G" || c === "B" || c === "J") return !doorAt(s, x, y).open;
  if (c === "K") return !shelfAt(s, x, y).moved;
  const st = structAt(s, x, y);
  if (st && st.kind !== "bridge") { const top = topAt(s, x, y); if (st.float && top >= FLOAT_CLEAR) return h < top - 0.3 && h > top - 0.6; return h < top - 0.3; } // shots skim over a ledge's lip (and fly under a floating stair)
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
  dmg *= 1 + 0.2 * bonus(s.p, "might");
  if (!e.alive || e.state === "bones" || e.state === "rise") return;
  if (e.type === "knight") dmg = knightTakes(s, e, dmg, fromX, fromY);
  if (e.type === "kraken") dmg = krakenTakes(s, e, dmg, part);
  if (e.type === "cinder") { dmg = cinderTakes(s, e, dmg); if (dmg <= 0) return; }
  if (e.type === "shade") { dmg = shadeTakes(s, e, dmg); if (dmg <= 0) return; }
  e.hp -= dmg; e.hurt = 0.22; e.aggro = true;
  if (part?.head) ev(s, "headhit", { x: part.x, y: part.y });
  const dx = e.x - fromX, dy = e.y - fromY, d = Math.hypot(dx, dy) || 1;
  const k = BIG(e) ? 0 : knock;
  e.kx = (dx / d) * k; e.ky = (dy / d) * k;
  // (what the views need for feedback: how much, where, by what, and whether it was a shatter)
  const fb = { dmg, src: s.dmgSrc || "spell", crit: !!s.dmgCrit, ent: e, hx: part ? part.x : e.x, hy: part ? part.y : e.y, hh: part?.h };
  if (e.hp > 0) { ev(s, "hit", { x: part ? part.x : e.x, y: part ? part.y : e.y, fire: byFire, ...fb }); sfx("hit"); return; }
  ev(s, "lethal", fb);
  if (e.type === "skeleton" && !byFire) {
    // knocked apart, not destroyed: it gets back up unless you burn the bones
    e.state = "bones"; e.st = Math.max(2.5, 5 - (e.tier || 0) * 0.5); // deeper down they get up faster
    ev(s, "collapse", { x: e.x, y: e.y }); sfx("bones");
    return;
  }
  kill(s, e, byFire);
}
function kill(s, e, byFire) {
  e.alive = false; e.state = "dead"; s.stats.kills++;
  // maybe a dropped item (now and then a ring), maybe a stolen heart
  if (s.lastHitByFam) { familiarKill(s); s.lastHitByFam = false; }
  const drop = BIG(e) ? null : rollDrop(s, e.type === "gargoyle" ? 0.3 : e.type === "knight" ? 0.45 : 0.14);
  if (drop) dropItem(s, drop, e.x, e.y, e.type === "gargoyle" ? 0 : e.h || 0);
  else if (!BIG(e) && !e.small && Math.random() < 0.015 * (1 + 0.5 * bonus(s.p, "fortune"))) s.items.push({ type: "gear", id: rollGear(s), x: e.x, y: e.y, h: e.type === "gargoyle" ? 0 : e.h || 0, pop: 0 });
  if (bonus(s.p, "leech") && Math.random() < 0.2 * bonus(s.p, "leech") && s.p.hp < s.p.maxHp) { s.p.hp++; ev(s, "leech"); }
  if (e.type === "slime" && !e.small) { // it bursts into two little slimes
    for (const sx of [-1, 1]) {
      const kid = newEnemy("slime", e.x + sx * 0.3, e.y + sx * 0.15, s.enemies.length, e.tier || 0);
      Object.assign(kid, { small: true, r: 0.2, hp: Math.max(1, Math.round(1 + 0.4 * (e.tier || 0))), h: e.h || 0, hh: e.h || 0, aggro: true, st: 0.25 + Math.random() * 0.3, spd: (e.spd || 1) * 1.3 });
      kid.maxHp = kid.hp; kid.hx = kid.x; kid.hy = kid.y; kid.hit = s.p.meleeId; kid.hurt = 0.3; // not caught by the swing that made them
      if (solidAt(s, kid.x, kid.y)) { kid.x = e.x; kid.y = e.y; }
      s.enemies.push(kid);
    }
    ev(s, "split", { x: e.x, y: e.y });
  }
  ev(s, "kill", { x: e.x, y: e.y, kind: e.type, fire: byFire }); sfx(e.type === "skeleton" ? "bones" : "kill");
  if (e.type === "knight" && Math.random() < 0.08 * (1 + 0.5 * bonus(s.p, "fortune"))) s.items.push({ type: "gear", id: rollGear(s), x: e.x + 0.3, y: e.y, pop: 0 });
  if (e.type === "kraken") {
    s.boss = "done";
    const sh = e.shore || [e.x, e.y + 3], [d1, d2] = s.plan?.kraken?.drops || [[sh[0] - 0.6, sh[1]], [sh[0] + 0.6, sh[1]]];
    s.items.push({ type: "heart", x: d1[0], y: d1[1], pop: 0 }, { type: "gear", id: rollGear(s), x: d2[0], y: d2[1], pop: 0 });
    for (const d of Object.values(s.doors)) if (d.kind === "G") d.open = true;
    ev(s, "krakendown", { x: e.x, y: e.y }); sfx("gate"); music("explore");
  }
  if (e.type === "archmage") {
    s.boss = "done";
    for (const m of s.enemies) if (m.raised && m.alive) { m.alive = false; m.state = "dead"; ev(s, "kill", { x: m.x, y: m.y, kind: m.type }); }
    const amulets = Object.keys(GEAR).filter((k) => GEAR[k].kind === "amulet" && !s.p.gear.some((g) => g.id === k));
    s.items.push({ type: "heart", x: e.x - 0.6, y: e.y, pop: 0 }, { type: "elixir", x: e.x + 0.6, y: e.y, pop: 0 }, { type: "gear", id: amulets.includes("might") ? "might" : amulets[0] || rollGear(s), x: e.x, y: e.y + 0.6, pop: 0 });
    s.stats.morvane = true;
    ev(s, "morvanedown", { x: e.x, y: e.y }); sfx("gate"); music("explore");
  }
  if (e.type === "dragon") {
    s.boss = "done";
    s.items.push({ type: "key", x: e.x, y: e.y, pop: 0 }, { type: "gear", id: s.p.gear.some((g) => g.id === "oak") ? rollGear(s) : "oak", x: e.x + 0.7, y: e.y + 0.3, pop: 0 }); // the key, and the first ring you find
    for (const d of Object.values(s.doors)) if (d.kind === "G") d.open = true;
    ev(s, "bossdown", { x: e.x, y: e.y }); sfx("gate"); music("explore");
  }
}
function hurtPlayer(s, fromX, fromY, dmg = 1) {
  const p = s.p;
  if (p.inv > 0 || s.dead || globalThis.__noHurt) return; // (__noHurt: screenshot tools)
  // Thorns: whatever hurt you (if it's close) gets hurt back
  if (bonus(p, "thorns")) for (const e of s.enemies) if (e.alive && e.state !== "bones" && Math.hypot(e.x - fromX, e.y - fromY) < 0.6 && Math.hypot(e.x - p.x, e.y - p.y) < 2) { damageEnemy(s, e, bonus(p, "thorns"), p.x, p.y, false, 4); break; }
  if (p.ward > 0) { // the ice armor takes it, and freezes whoever struck
    p.ward--; p.inv = 0.6; ev(s, "wardblock", { left: p.ward }); sfx("hit");
    for (const e of s.enemies) if (e.alive && hitCircles(e).some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 1.6 + c.r)) freezeEnemy(s, e, 1.5);
    return;
  }
  if (p.hp - dmg <= 0) {
    if (bonus(p, "secondwind") && !p.windUsed) { p.windUsed = true; p.hp = 1; p.inv = 2; ev(s, "secondwind"); sfx("power"); return; }
    const fi = p.bag.indexOf("feather");
    if (fi >= 0) { p.bag.splice(fi, 1); p.hp = p.maxHp; p.inv = 2.5; ev(s, "phoenix"); sfx("win"); return; }
  }
  p.hp -= dmg; p.inv = 1.1;
  const dx = p.x - fromX, dy = p.y - fromY, d = Math.hypot(dx, dy) || 1;
  p.kx = (dx / d) * 9; p.ky = (dy / d) * 9;
  ev(s, "hurt", { dmg }); sfx("hurt");
  if (p.hp <= 0) { s.dead = true; s.stats.deaths++; ev(s, "dead"); }
}
function breakProp(s, pr) {
  if (pr.kind !== "urn" || pr.broken) return;
  pr.broken = true; ev(s, "urn", { x: pr.x + 0.5, y: pr.y + 0.5 }); sfx("urn");
  if (pr.potion) s.items.push({ type: "potion", x: pr.x + 0.5, y: pr.y + 0.5, pop: 0 });
  else { const d = rollDrop(s, 0.18); if (d) s.items.push({ type: d, x: pr.x + 0.5, y: pr.y + 0.5, pop: 0 });
    else if (Math.random() < 0.012 * (1 + 0.5 * bonus(s.p, "fortune"))) s.items.push({ type: "gear", id: rollGear(s), x: pr.x + 0.5, y: pr.y + 0.5, pop: 0 }); } // (once in a long while, a ring in the dust)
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
    if ((p.mapT += dt) >= MAP_DRAIN * (bonus(p, "farsight") ? 2 : 1)) { p.mapT = 0; p.mana = Math.max(0, p.mana - 1); if (p.mana === 0) ev(s, "mapfade"); }
  }
  p.quickT = Math.max(0, p.quickT - dt);
  if (p.wardT > 0 && (p.wardT -= dt) <= 0) { p.ward = 0; ev(s, "wardend"); }
  if (p.blade && (p.blade.t -= dt) <= 0) { ev(s, "bladeend", { el: p.blade.el }); p.blade = null; } // the sword fades back into a staff
  for (const sec of Object.values(s.secrets)) if (!sec.open && !sec.noticed && Math.hypot(sec.x + 0.5 - p.x, sec.y + 0.5 - p.y) < 2.6) sec.noticed = true;
  // remember what you've seen, for the map
  { const cx = Math.floor(p.x), cy = Math.floor(p.y), W = s.m.w;
    for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) if (x >= 0 && y >= 0 && x < W && y < s.m.h) s.seen[y * W + x] = 1; }

  // walking and facing
  let { mx = 0, my = 0 } = input;
  if (p.pit || s.narrow?.state === "crushed") mx = my = 0; // falling into a chasm, or crushed: no walking
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  p.moving = len > 0.05;
  if (input.aim) p.face = Math.atan2(input.aim.y, input.aim.x);
  else if (p.moving && p.melee <= 0) p.face = Math.atan2(my, mx);
  p.dir = dirOf(p.face);
  if (p.moving) p.walk += dt * 7;
  const squeeze = s.narrow?.state === "closing" ? 1 - 0.3 * s.narrow.k * s.narrow.k : 1; // (the walls closing in slow you down)
  const wet = !p.lev && p.h < 0.3 && cellAt(s, p.x, p.y) === "y"; // (wading through shallow water)
  if (wet && p.moving && (p.wadeT = (p.wadeT || 0) - dt) <= 0) { p.wadeT = 0.36; ev(s, "wade", { x: p.x, y: p.y }); }
  const slow = (p.melee > 0 ? 0.45 : 1) * (p.lev > 0 ? 1.2 : 1) * (p.quickT > 0 ? 1.4 : 1) * (1 + 0.08 * bonus(p, "swift")) * squeeze * (wet ? 0.74 : 1);
  const px0 = p.x, py0 = p.y;
  move(s, p, mx * SPEED * slow * dt + p.kx * dt, my * SPEED * slow * dt + p.ky * dt, R, p.lev > 0, true);
  if (p.moving) p.heading = [mx / (Math.hypot(mx, my) || 1), my / (Math.hypot(mx, my) || 1)];
  updateWoods(s, Math.hypot(p.x - px0, p.y - py0));
  // standing, climbing a stair, or falling (off a ledge, or when an illusory bridge vanishes under you)
  const under = structAt(s, p.x, p.y);
  if (under?.kind === "bridge" && !bridgeActive(s, under) && p.h > 0.6 && !p.falling) ev(s, "illusion", { x: p.x, y: p.y });
  const g = groundAt(s, p.x, p.y, p.h) ?? 0;
  if (p.pit > 0) { // down into a chasm: you drop out of sight, and the dark takes you a whole floor down (game.html makes it)
    p.pit += dt; p.h = -0.5 * GRAV * 0.6 * p.pit * p.pit; p.falling = true;
    if (p.pit > 1.05 && !p.pitDone) {
      p.pitDone = true;
      const below = (s.floor || 1) - 1;
      if (below >= 2) ev(s, "pitdown", { floor: below });
      else { // (nowhere below to fall to: the tower puts you back on the edge, a heart lighter)
        p.pit = 0; p.pitDone = false; p.falling = false; p.vh = 0; p.lev = 0; p.kx = p.ky = 0;
        p.x = p.safeX; p.y = p.safeY; p.h = p.safeH || 0;
        ev(s, "pitout"); p.inv = 0; hurtPlayer(s, p.x, p.y);
      }
    }
  } else if (p.falling || p.h - g > STEP) {
    if (!p.falling) { p.falling = true; p.vh = 0; p.fallFrom = p.h; }
    p.vh -= GRAV * dt; p.h += p.vh * dt;
    if (p.h <= g) { const f = p.fallFrom - g; p.h = g; p.falling = false; p.vh = 0; ev(s, "land", { fall: f, fell: !!p.softLanding }); if (f > 1.8 && !s.plan.softFall && !p.softLanding) { p.inv = 0; hurtPlayer(s, p.x, p.y); } p.softLanding = false; }
  } else p.h = g;
  // levitation: remember the last solid ground; if it runs out over slime you drop in
  if (p.lev > 0) {
    p.lev -= dt;
    if (p.lev <= 0) {
      p.lev = 0; ev(s, "levend");
      if (cellAt(s, p.x, p.y) === "~") { p.x = p.safeX; p.y = p.safeY; p.h = p.safeH || 0; ev(s, "fall"); p.inv = 0; hurtPlayer(s, p.x, p.y); }
    }
  }
  // standing over slime with nothing holding you up (the ice melted, the slab faded): in you go
  if (!p.lev && !p.falling && cellAt(s, p.x, p.y) === "~" && solidAt(s, p.x, p.y, false, p.h)) { p.x = p.safeX; p.y = p.safeY; p.h = p.safeH || 0; ev(s, "fall"); p.inv = 0; hurtPlayer(s, p.x, p.y); }
  // over a chasm with nothing holding you up (Levitate ran out, the walkway's stones fell): down you go
  if (!p.lev && !p.pit && cellAt(s, p.x, p.y) === "_" && solidAt(s, p.x, p.y, false, 0)) { p.pit = 1e-4; p.torch = false; p.charging = -1; ev(s, "pitfall", { x: p.x, y: p.y }); sfx("swing"); }
  if (!p.falling && !p.pit && under?.kind !== "bridge" && cellAt(s, p.x, p.y) !== "~" && cellAt(s, p.x, p.y) !== "_" && !solidAt(s, p.x - R, p.y - R, false, p.h) && !solidAt(s, p.x + R, p.y + R, false, p.h) && !solidAt(s, p.x + R, p.y - R, false, p.h) && !solidAt(s, p.x - R, p.y + R, false, p.h)) { p.safeX = p.x; p.safeY = p.y; p.safeH = p.h; }
  p.kx *= Math.pow(0.001, dt); p.ky *= Math.pow(0.001, dt);
  p.inv = Math.max(0, p.inv - dt);
  p.cast = Math.max(0, p.cast - dt);
  p.fireCd = Math.max(0, p.fireCd - dt);
  if (p.mana < p.maxMana && (p.manaT += dt) >= MANA_REGEN / (1 + 0.25 * bonus(p, "mind"))) { p.mana++; p.manaT = 0; }

  const meleeAim = input.aim || DIRV[p.dir];
  const fireAim = input.aim || { x: Math.cos(p.face), y: Math.sin(p.face) };
  p.aim = p.cast > 0 ? fireAim : meleeAim;

  if (mapping) { input = { ...input, melee: false, slot: -1, slotDown: null, rite: false }; }
  // staff strike
  if (input.melee && p.melee <= 0 && p.cast <= 0) {
    p.melee = MELEE; p.meleeId++; ev(s, "swing", { blade: p.blade?.el }); sfx("swing");
    const st = STAFF[p.staffLv];
    if (p.blade?.el === "fire") for (const t of s.m.torches) if (Math.hypot(t.x + 0.5 - p.x - meleeAim.x * 1.3, t.y + 0.5 - p.y - meleeAim.y * 1.3) < 1.4) lightTorch(s, t.x, t.y); // (a flame sword lights what it passes)
    for (const r of [0.6, 1.0]) {
      const x = p.x + meleeAim.x * r, y = p.y + meleeAim.y * r;
      if (cellAt(s, x, y) === "S" && !secretAt(s, x, y).open) ev(s, "thud", { x, y }); // too strong to smash: it needs unmaking
      const pr = propAt(s, x, y); if (pr && Math.abs((pr.h || 0) - p.h) < 0.8) breakProp(s, pr);
      strikeMirrorAt(s, x, y, p.x, p.y, p.h + 0.95 + Math.random() * 0.3, "staff");
    }
    for (const r of [0.6, 1.0, 1.5]) { const x = p.x + meleeAim.x * r, y = p.y + meleeAim.y * r; if (cellAt(s, x, y) === "j") { pressButton(s, x, y); break; } } // (a button: the staff's full reach)
  }
  if (p.melee > 0) {
    p.melee -= dt;
    const st0 = STAFF[p.staffLv], bl = p.blade;
    const st = { ...st0, dmg: st0.dmg + bonus(p, "heavy") + (bl ? 2 : 0), reach: st0.reach * (1 + 0.2 * bonus(p, "reach")) + (bl ? 0.45 : 0), cone: bl ? st0.cone - 0.2 : st0.cone, knock: st0.knock + (bl ? 4 : 0) };
    for (const e of s.enemies) {
      if (!e.alive || e.hit === p.meleeId) continue;
      if (e.type !== "dragon" && e.type !== "kraken" && Math.abs((e.h || 0) - p.h) > 0.8) continue; // can't reach things on another level
      if (bl?.el === "fire" && e.state === "bones" && Math.hypot(e.x - p.x, e.y - p.y) < st.reach + 0.3) { e.hit = p.meleeId; burnBones(s, e); continue; }
      for (const c of hitCircles(e)) {
        const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy);
        if (d < st.reach + c.r * 0.6 && (dx * meleeAim.x + dy * meleeAim.y) / (d || 1) > st.cone) {
          e.hit = p.meleeId;
          // a frozen enemy shatters for double damage; Quickening makes every strike shock
          const frozen = e.frozen > 0, shock = p.quickT > 0;
          if (frozen) { e.frozen = 0; ev(s, "shatter", { x: c.x, y: c.y }); }
          s.dmgSrc = bl ? "sword" : "staff"; s.dmgCrit = frozen; s.dmgEl = bl?.el || null;
          damageEnemy(s, e, (st.dmg + (shock ? 1 : 0)) * (frozen ? 2 : 1) * c.mul, p.x, p.y, bl?.el === "fire", st.knock, c);
          s.dmgSrc = null; s.dmgCrit = false; s.dmgEl = null;
          if (bl && e.alive) bladeHit(s, e, c, bl.el);
          if (shock && e.alive) { e.stun = 1.0; ev(s, "shock", { x: c.x, y: c.y }); }
          if (bonus(p, "spellblade") && Math.random() < 0.5 && p.mana < p.maxMana) { p.mana++; ev(s, "spellblade"); }
          break;
        }
      }
    }
  }
  // Ember Cloak: you burn whatever touches you, and light torches you walk past
  if (p.cloakT > 0) {
    if ((p.cloakT -= dt) <= 0) { p.cloakT = 0; ev(s, "cloakend"); }
    for (const t of s.m.torches) if (Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y) < 1.4) lightTorch(s, t.x, t.y);
    for (const e of s.enemies) {
      if (!e.alive || (e.type !== "dragon" && Math.abs((e.h || 0) - p.h) > 0.8)) continue;
      if (!hitCircles(e).some((c) => Math.hypot(c.x - p.x, c.y - p.y) < R + c.r + 0.35)) continue;
      if (e.state === "bones") { burnBones(s, e); continue; }
      if ((e.cloakHitT = (e.cloakHitT || 0) - dt) <= 0) { e.cloakHitT = 0.5; e.frozen = 0; s.dmgEl = "fire"; damageEnemy(s, e, 1 + bonus(p, "ember"), p.x, p.y, true, 6); s.dmgEl = null; }
    }
  }

  // rites (the utility spells): choose one, then cast it with F
  if (input.nextSpell) { const i = p.spells.indexOf(p.spell); p.spell = p.spells[(i + 1) % p.spells.length]; ev(s, "spell", { spell: p.spell }); sfx("empty"); }
  if (input.pickSpell && p.spells.includes(input.pickSpell) && p.spell !== input.pickSpell) { p.spell = input.pickSpell; ev(s, "spell", { spell: p.spell }); sfx("empty"); }
  if (input.rite && p.fireCd <= 0 && p.melee <= 0) castRite(s, fireAim);
  // the three spell buttons, each holding a build (element + shape).
  // A Fireball button held down raises a flame on the staff instead (a torch that slowly uses mana); a tap throws it.
  const isFireball = (i) => p.loadout[i]?.el === "fire" && p.loadout[i]?.shape === "projectile";
  const slot = input.slot ?? -1;
  let release = -1;
  if (slot >= 0 && p.fireCd <= 0 && p.melee <= 0) {
    if (isFireball(slot) && input.slotDown) { p.charging = 0; p.chargeSlot = slot; }
    else castBuild(s, slot, input, fireAim);
  }
  if (p.charging >= 0) {
    if (input.slotDown?.[p.chargeSlot]) {
      p.charging += dt;
      if (p.charging > HOLD && !p.torch && p.mana > 0) { p.torch = true; p.torchT = 0; ev(s, "torchon"); sfx("cast"); }
    } else { if (!p.torch && !mapping) release = p.chargeSlot; p.charging = -1; if (p.torch) { p.torch = false; ev(s, "torchoff"); } }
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
  if (release >= 0) castBuild(s, release, input, fireAim);

  // potion
  if (input.drink) {
    if (p.potions > 0 && p.hp < p.maxHp) { p.potions--; p.hp = Math.min(p.maxHp, p.hp + POTION_HEAL + bonus(p, "herbalist")); s.stats.potions++; ev(s, "drink"); sfx("potion"); }
    else ev(s, p.potions > 0 ? "fullhp" : "nopotion");
  }

  if (input.useItem !== undefined && input.useItem >= 0 && !mapping) useItem(s, input.useItem);
  updatePlan(s, dt);
  updateFamiliar(s, wdt);
  updateConjured(s, wdt);
  updateIce(s, wdt);
  updateBats(s, wdt);
  for (const st of s.bridgeList) if (st.raisedT > 0) {
    st.raisedT -= wdt;
    if (st.raisedT < 1.5 && !st.warned) { st.warned = true; ev(s, "raisewarn"); }
    if (st.raisedT <= 0) { st.raisedT = 0; ev(s, "raiseend"); }
  }
  updateShots(s, wdt);
  updateEnemies(s, wdt);
  updateWorld(s, dt);
}

// ---------- rites: Heal, Disenchant, Enchant ----------
function castRite(s, aim) {
  const p = s.p, spell = p.spell, cost = SPELLS[spell].cost;
  if (spell === "heal" && p.hp >= p.maxHp) { ev(s, "fullhp"); p.fireCd = 0.25; return; }
  if (p.mana < cost) { p.fireCd = 0.25; ev(s, "nomana"); sfx("empty"); return; }
  p.mana -= cost; p.fireCd = FIRE_CD; p.cast = CAST; p.aim = aim;
  if (spell === "heal") { p.hp = Math.min(p.maxHp, p.hp + 1); ev(s, "heal"); sfx("potion"); }
  else if (spell === "disenchant") castDisenchant(s, aim);
  else if (spell === "enchant") castEnchant(s, aim, "wall");
}

// ---------- spell builds: one element, one shape ----------
function castBuild(s, i, input, aim) {
  const p = s.p, b = p.loadout[i];
  if (!b || !p.elements.includes(b.el)) { p.fireCd = 0.25; ev(s, "emptyslot", { slot: i }); sfx("empty"); return; }
  const key = buildKey(b), B = BUILDS[key];
  if (p.mana < B.cost) { p.fireCd = 0.25; ev(s, "nomana"); sfx("empty"); return; }
  const free = bonus(p, "echo") && Math.random() < 0.2;
  if (!free) p.mana -= B.cost; else ev(s, "echo");
  p.fireCd = FIRE_CD; p.cast = CAST; p.aim = aim;
  ev(s, "build", { key, name: B.name, slot: i, el: b.el });
  // in first person, shots follow where you look, up or down
  const pitch = input.pitch || 0, cp = Math.cos(pitch), eye = p.h + (input.pitch !== undefined ? 0.95 : 0.6);
  const shoot = (kind, speed, extra) => s.shots.push({ kind, mine: true, x: p.x + aim.x * 0.35, y: p.y + aim.y * 0.35, h: eye, vh: Math.sin(pitch) * speed,
    vx: aim.x * speed * cp, vy: aim.y * speed * cp, t: 0, ...extra });
  switch (key) {
    case "fire:projectile": { const f = FIRE[p.fireLv]; shoot("fire", f.speed, { r: f.r, dmg: f.dmg + bonus(p, "ember"), blast: f.blast, life: 1.5, lv: p.fireLv }); ev(s, "cast"); sfx("cast"); break; }
    case "fire:aoe": fireRing(s); break;
    case "fire:self": p.cloakT = CLOAK_TIME; ev(s, "cloak"); sfx("power"); break;
    case "ice:projectile": shoot("ice", 9, { r: 0.18, dmg: 1, life: 1.4 }); ev(s, "cast"); sfx("cast"); break;
    case "ice:aoe": frostNova(s); break;
    case "ice:self": p.ward = 2; p.wardT = 15; ev(s, "ward"); sfx("power"); break;
    case "lightning:projectile": castLightning(s, aim, input.pitch); break;
    case "lightning:aoe": thunderclap(s, eye, aim); break;
    case "lightning:self": p.quickT = 6; ev(s, "quick"); sfx("power"); break;
    case "levitate:projectile": shoot("lift", 5.5, { r: 0.24, life: 2.2 }); ev(s, "cast"); sfx("cast"); break;
    case "levitate:aoe": updraft(s); break;
    case "fire:blade": case "ice:blade": case "lightning:blade": case "levitate:blade":
      p.blade = { el: b.el, t: BLADE_TIME, name: B.name }; ev(s, "blade", { el: b.el, name: B.name }); sfx("power"); break;
    case "levitate:self":
      p.lev = LEVITATE_TIME + 2 * bonus(p, "feather"); p.levMax = p.lev; ev(s, "levitate"); sfx("power");
      raiseWalkways(s);
      break;
  }
  if (b.shape === "aoe") strikeMirrorsNear(s, 1.3);
}
// everything around you at your level (the dragon is always in reach if any part of it is close)
function around(s, r) {
  const p = s.p;
  return s.enemies.filter((e) => e.alive && (e.type === "dragon" || Math.abs((e.h || 0) - p.h) <= 1) && hitCircles(e).some((c) => Math.hypot(c.x - p.x, c.y - p.y) < r + c.r));
}
function fireRing(s) {
  const p = s.p;
  for (const e of around(s, AOE_R)) { e.frozen = 0; if (e.state === "bones") burnBones(s, e); else { s.dmgEl = "fire"; damageEnemy(s, e, 2 + bonus(p, "ember"), p.x, p.y, true, 6); s.dmgEl = null; } }
  for (const t of s.m.torches) if (Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y) < AOE_R + 0.6) lightTorch(s, t.x, t.y);
  for (const pr of Object.values(s.props)) if (Math.hypot(pr.x + 0.5 - p.x, pr.y + 0.5 - p.y) < 1.6) breakProp(s, pr);
  for (const k of Object.keys(s.ice)) { const [x, y] = k.split(",").map(Number); if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < AOE_R) s.ice[k] = Math.min(s.ice[k], 0.01); } // it melts your own ice
  ev(s, "purge", { x: p.x, y: p.y }); sfx("boom");
}
function frostNova(s) {
  const p = s.p;
  for (const e of around(s, AOE_R)) { if (e.state === "bones") continue; s.dmgEl = "ice"; damageEnemy(s, e, 1, p.x, p.y, false, 2); s.dmgEl = null; freezeEnemy(s, e, FREEZE_TIME + 0.5); }
  freezeSlimeAround(s, p.x, p.y, AOE_R + 0.3);
  ev(s, "nova", { x: p.x, y: p.y }); sfx("cast"); sfx("urn");
}
// lightning from the sky onto up to four enemies around you, at any height
function thunderclap(s, eye, aim) {
  const p = s.p, hit = [];
  for (const e of s.enemies) {
    if (!e.alive) continue;
    const c = hitCircles(e).reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a));
    const d = Math.hypot(c.x - p.x, c.y - p.y), eh = e.type === "dragon" ? (c.head ? e.headH : 1.2) : e.type === "kraken" ? c.h : (e.h || 0) + 0.55;
    if (d > 4.5 || !sight(s, p.x, p.y, c.x, c.y, eye, eh)) continue;
    hit.push({ d, e, c, eh });
  }
  hit.sort((a, b) => a.d - b.d);
  for (const { e, c, eh } of hit.slice(0, 4)) {
    ev(s, "bolt", { pts: [[p.x, p.y, eye], [c.x, c.y, eh]], hits: 1, quiet: true });
    if (e.state === "bones") burnBones(s, e); else { s.dmgEl = "lightning"; damageEnemy(s, e, (2 + bonus(p, "storm")) * c.mul, p.x, p.y, true, 3, c); s.dmgEl = null; if (e.alive) e.stun = 1.2; }
  }
  if (!hit.length) ev(s, "bolt", { pts: [[p.x, p.y, eye], [p.x + aim.x * 0.3, p.y + aim.y * 0.3, WALL_H - 0.1]], hits: 0, quiet: true });
  ev(s, "thunder", { x: p.x, y: p.y, hits: hit.length }); sfx("boom"); sfx("cast");
}
function updraft(s) {
  const p = s.p;
  const lifted = s.enemies.filter((e) => e.alive && e.state !== "bones" && (e.type === "dragon" || Math.abs((e.h || 0) - p.h) <= 2.6) && hitCircles(e).some((c) => Math.hypot(c.x - p.x, c.y - p.y) < AOE_R + 0.3 + c.r));
  for (const e of lifted) liftEnemy(s, e, LIFT_TIME - 0.5);
  raiseWalkways(s);
  ev(s, "updraft", { x: p.x, y: p.y, n: lifted.length }); sfx("power");
}
// any broken walkway close by: its stones float up and lock together for a while
function raiseWalkways(s) {
  const p = s.p;
  for (const st of s.bridgeList) if (st.cells.some(([x, y]) => Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < RAISE_RANGE)) { st.raisedT = st.raise || RAISE_TIME; st.warned = false; ev(s, "raise", { x: st.cells[0][0] + 0.5, y: st.cells[0][1] + 0.5 }); }
  for (const sh of Object.values(s.shelves)) if (!sh.moved && Math.hypot(sh.x + 0.5 - p.x, sh.y + 0.5 - p.y) < 3.2) moveShelf(s, sh); // (a bookcase close by floats aside)
}
// frozen: can't move or attack (the dragon is too big to freeze; it just staggers)
function freezeEnemy(s, e, t) {
  if (!e.alive || e.state === "bones" || e.state === "rise") return;
  if (BIG(e)) { e.stun = Math.max(e.stun || 0, e.type === "archmage" ? 0.4 : 0.8); return; }
  if (!(e.frozen > 0)) ev(s, "freeze", { x: e.x, y: e.y });
  e.frozen = Math.max(e.frozen || 0, t * (1 + 0.5 * bonus(s.p, "frost")));
}
// lifted: floats up helpless, then drops (and takes a knock); a gargoyle plucked off its perch shatters on the floor
function liftEnemy(s, e, t) {
  if (!e.alive || e.state === "bones" || e.state === "rise") return;
  if (BIG(e)) { e.stun = Math.max(e.stun || 0, e.type === "archmage" ? 0.5 : 1.0); ev(s, "toobig"); return; }
  if (!(e.lift > 0)) ev(s, "lift", { x: e.x, y: e.y, kind: e.type });
  e.lift = e.type === "gargoyle" ? 1.2 : Math.max(e.lift || 0, t); e.frozen = 0;
}
// slime turns to ice you can walk on, for a while
function freezeCell(s, x, y) {
  if (s.m.cells[y]?.[x] !== "~") return false;
  const k = `${x},${y}`, was = s.ice[k] > 0;
  s.ice[k] = ICE_TIME;
  return !was;
}
function freezeSlimeAround(s, cx, cy, r) {
  let n = 0;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r && freezeCell(s, x, y)) n++;
  if (n) ev(s, "icesheet", { x: cx, y: cy, n });
}
function updateIce(s, dt) {
  for (const [k, t] of Object.entries(s.ice)) {
    const nt = t - dt, [x, y] = k.split(",").map(Number);
    if (nt < 2 && t >= 2) ev(s, "icewarn", { x: x + 0.5, y: y + 0.5 });
    if (nt <= 0) { delete s.ice[k]; ev(s, "thaw", { x: x + 0.5, y: y + 0.5 }); } else s.ice[k] = nt;
  }
}

// Disenchant: a wave that unmakes magic in front of you
function castDisenchant(s, aim) {
  const p = s.p, inFront = (x, y, r = DISPEL_RANGE) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); return d < 1.3 || (d < r && (dx * aim.x + dy * aim.y) / d > 0.55); };
  let found = 0;
  for (const sec of Object.values(s.secrets)) if (!sec.open && inFront(sec.x + 0.5, sec.y + 0.5)) { openSecret(s, sec); found++; }
  for (const cj of s.conjured) if (inFront(cj.x + 0.5, cj.y + 0.5)) cj.life = Math.min(cj.life, 0.01);
  // the torches burn with Morvane's green fire: his magic, so it unmakes them too (a wider reach: the whole wall ahead)
  let snuffed = 0;
  const fan = (x, y) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); return d < 2.2 || (d < DISPEL_RANGE + 2 && (dx * aim.x + dy * aim.y) / d > 0.1); }; // (a broad fan: the wall in front and the torches beside you on it)
  for (const t of s.m.torches) { const k = `${t.x},${t.y}`; if (s.lit.has(k) && fan(t.x + 0.5, t.y + 0.5)) { s.lit.delete(k); snuffed++; ev(s, "snuff", { x: t.x + 0.5, y: t.y + 0.5 }); } }
  for (const e of s.enemies) {
    if (!e.alive || !inFront(e.x, e.y) || Math.abs((e.h || 0) - p.h) > 2.5) continue;
    if (e.type === "hollow") { damageEnemy(s, e, 2, p.x, p.y, true, 8); if (e.alive) e.stun = 1.2; } // spirits come apart
    else if (e.type === "gargoyle") damageEnemy(s, e, 1, p.x, p.y, true, 0); // the magic holding the stone together cracks
  }
  dispelMirror(s, aim);
  ev(s, "dispel", { x: p.x + aim.x * 1.5, y: p.y + aim.y * 1.5, aimX: aim.x, aimY: aim.y, found, snuffed }); sfx("cast");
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
    if (c === undefined || "#TSb|uCDGB_".includes(c) || s.struct[`${x},${y}`] || conjuredAt(s, x + 0.5, y + 0.5)) continue; // (stone conjured over a chasm just falls)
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
        if ((e.flameT = (e.flameT || 0) - dt) <= 0) { e.flameT = 0.5; s.dmgEl = "fire"; damageEnemy(s, e, 1, cj.x + 0.5, cj.y + 0.5, true, 3); s.dmgEl = null; }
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
    if (best.state === "bones") burnBones(s, best); else { s.dmgEl = "lightning"; damageEnemy(s, best, 2, cx, cy, true, 3); s.dmgEl = null; if (best.alive) best.stun = 1.0; }
    cx = best.x; cy = best.y; ch = bh;
  }
  if (pts.length > 1) ev(s, "bolt", { pts, hits: hit.size });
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
        if (e.type !== "dragon" && e.type !== "kraken") {
          if (cone) { if (Math.abs(Math.atan2(eh - fh, d) - (pitch || 0)) > 0.35) continue; }
          else if (Math.abs(eh - fh) > 1.0) continue;
        }
        if (!sight(s, fx, fy, c.x, c.y, fh, e.type === "dragon" ? fh : e.type === "kraken" ? c.h : eh)) continue;
        best = { e, c, h: e.type === "dragon" ? null : e.type === "kraken" ? c.h : eh }; bd = d;
      }
    }
    return best;
  };
  let cur = nearest(p.x, p.y, eye, BOLT_RANGE, true);
  for (let n = 0; cur && n < 3; n++) {
    hit.add(cur.e); pts.push([cur.c.x, cur.c.y, cur.h]);
    const e = cur.e;
    if (e.state === "bones") burnBones(s, e);
    else { s.dmgEl = "lightning"; damageEnemy(s, e, (BOLT_DMG + bonus(p, "storm")) * cur.c.mul, p.x, p.y, true, 3, cur.c); s.dmgEl = null; if (e.alive) e.stun = e.type === "dragon" ? 1.2 : 1.0; }
    cur = nearest(cur.c.x, cur.c.y, cur.h ?? eye, BOLT_CHAIN * (1 + 0.4 * bonus(p, "storm")), false);
  }
  if (pts.length === 1) { // nothing to hit: the bolt cracks into the dark ahead
    const sp = Math.sin(pitch || 0), cp = Math.cos(pitch || 0);
    let d = 0; while (d < BOLT_RANGE && !shotSolid(s, p.x + aim.x * cp * (d + 0.25), p.y + aim.y * cp * (d + 0.25), eye + sp * (d + 0.25)) && eye + sp * d > 0 && eye + sp * d < WALL_H) d += 0.25;
    pts.push([p.x + aim.x * cp * d, p.y + aim.y * cp * d, eye + sp * d]);
    strikeMirrorAt(s, p.x + aim.x * cp * (d + 0.25), p.y + aim.y * cp * (d + 0.25), p.x, p.y, eye + sp * d, "bolt");
  }
  ev(s, "bolt", { pts, hits: hit.size }); sfx("boom"); sfx("cast");
}

function explode(s, sh) {
  ev(s, "boom", { x: sh.x, y: sh.y, h: sh.h ?? 0.6, big: sh.blast > 0, dx: sh.vx || 0, dy: sh.vy || 0 }); sfx(sh.blast > 0 ? "boom" : "fireburst");
  if (sh.storm) chainFrom(s, sh.x, sh.y, sh.h ?? 0.6);
  if (sh.blast > 0) {
    for (const e of s.enemies) {
      if (!e.alive) continue;
      const c = hitCircles(e).find((c) => Math.hypot(c.x - sh.x, c.y - sh.y) < sh.blast + c.r);
      if (c) { if (e.state === "bones") burnBones(s, e); else if (e !== sh.hitEnemy) { s.dmgEl = "fire"; damageEnemy(s, e, 1, sh.x, sh.y, true, 6, c); s.dmgEl = null; } }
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
  for (const sh of s.shots) if (sh.kind === "fam") {
    sh.t += dt; sh.life -= dt;
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.h += (sh.vh || 0) * dt;
    if (shotSolid(s, sh.x, sh.y, sh.h)) { sh.life = 0; ev(s, "famhit", { x: sh.x, y: sh.y }); continue; }
    for (const e of s.enemies) {
      if (!e.alive || e.state === "bones") continue;
      if (e.type !== "dragon" && e.type !== "kraken" && Math.abs((e.h || 0) + 0.55 - sh.h) > 0.9) continue;
      const c = hitCircles(e).find((c) => Math.hypot(c.x - sh.x, c.y - sh.y) < c.r + sh.r);
      if (c) { s.lastHitByFam = true; damageEnemy(s, e, sh.dmg * c.mul, sh.x - sh.vx, sh.y - sh.vy, true, 3, c); if (e.alive) s.lastHitByFam = false; sh.life = 0; ev(s, "famhit", { x: sh.x, y: sh.y }); break; }
    }
  }
  const p = s.p;
  for (const sh of s.shots) {
    if (sh.kind === "fam") continue;
    sh.t += dt; sh.life -= dt;
    const steps = 3;
    if (sh.h === undefined) sh.h = 0.6;
    const mine = sh.mine || sh.kind === "fire";
    // where a player's shot ends: fire explodes, ice shatters, the lift orb pops
    const end = () => { sh.life = 0; if (sh.kind === "fire") explode(s, sh); else if (sh.kind === "ice") ev(s, "iceburst", { x: sh.x, y: sh.y, h: sh.h }); else if (sh.kind === "lift") ev(s, "liftpop", { x: sh.x, y: sh.y, h: sh.h }); };
    for (let k = 0; k < steps && sh.life > 0; k++) {
      sh.x += sh.vx * dt / steps; sh.y += sh.vy * dt / steps; sh.h += (sh.vh || 0) * dt / steps;
      if (sh.h < 0.04 || sh.h > WALL_H - 0.05) { if (mine) end(); else sh.life = 0; break; } // hit the floor or the ceiling
      // a frost shard skimming over slime freezes a path three tiles wide
      if (sh.kind === "ice" && sh.h < 1.6 && cellAt(s, sh.x, sh.y) === "~") {
        const cx = Math.floor(sh.x), cy = Math.floor(sh.y), side = Math.abs(sh.vx) > Math.abs(sh.vy) ? [0, 1] : [1, 0];
        let n = 0;
        for (const k2 of [-1, 0, 1]) if (freezeCell(s, cx + side[0] * k2, cy + side[1] * k2)) n++;
        if (n) ev(s, "icesheet", { x: cx + 0.5, y: cy + 0.5, n });
      }
      if (shotSolid(s, sh.x, sh.y, sh.h)) {
        // fire smashes urns and lights torches; everything else just stops it
        const pr = propAt(s, sh.x, sh.y);
        if (sh.kind === "fire") {
          if (pr && Math.abs((pr.h || 0) + 0.4 - sh.h) < 0.8) breakProp(s, pr);
          if (cellAt(s, sh.x, sh.y) === "T" && sh.h < 2.6) lightTorch(s, Math.floor(sh.x), Math.floor(sh.y));
        }
        if (mine && cellAt(s, sh.x, sh.y) === "j") pressButton(s, sh.x, sh.y);
        if (mine && sh.kind === "lift" && cellAt(s, sh.x, sh.y) === "K") moveShelf(s, shelfAt(s, sh.x, sh.y));
        if (mine) strikeMirrorAt(s, sh.x, sh.y, sh.x - sh.vx * dt / steps, sh.y - sh.vy * dt / steps, sh.h, sh.kind);
        sh.x -= sh.vx * dt / steps; sh.y -= sh.vy * dt / steps;
        if (mine) end(); else { sh.life = 0; if (sh.kind === "flame") ev(s, "flamewall", { x: sh.x, y: sh.y }); else if (sh.kind === "ink") ev(s, "inksplat", { x: sh.x, y: sh.y, h: sh.h }); else ev(s, "clatter", { x: sh.x, y: sh.y }); }
        break;
      }
      if (mine) {
        for (const e of s.enemies) {
          if (!e.alive) continue;
          if (e.type !== "dragon" && e.type !== "kraken" && !(e.type === "gargoyle" && s.view !== 2) && Math.abs((e.h || 0) + 0.55 - sh.h) > (e.type === "gargoyle" ? 0.8 : 0.65)) continue; // flew over or under it (outside first person you can't aim up, so spells find a perched gargoyle)
          const c = hitCircles(e).find((c) => Math.hypot(c.x - sh.x, c.y - sh.y) < c.r + sh.r);
          if (!c) continue;
          if (sh.kind === "fire") {
            e.frozen = 0; // fire thaws
            if (e.state === "bones") burnBones(s, e);
            else { s.dmgEl = "fire"; damageEnemy(s, e, sh.dmg * c.mul, sh.x - sh.vx, sh.y - sh.vy, true, 5, c); s.dmgEl = null; }
            sh.hitEnemy = e;
          } else if (sh.kind === "ice") {
            if (e.state !== "bones") { s.dmgEl = "ice"; damageEnemy(s, e, sh.dmg * c.mul, sh.x - sh.vx, sh.y - sh.vy, false, 2, c); s.dmgEl = null; freezeEnemy(s, e, FREEZE_TIME); }
          } else if (sh.kind === "lift") liftEnemy(s, e, LIFT_TIME);
          end(); break;
        }
      } else if (Math.hypot(p.x - sh.x, p.y - sh.y) < R + sh.r && Math.abs(p.h + 0.6 - sh.h) < 0.9) {
        const hp0 = p.hp; hurtPlayer(s, sh.x - sh.vx, sh.y - sh.vy, sh.dmg || 1); sh.life = 0;
        if (sh.kind === "ink" && p.hp < hp0) ev(s, "inked"); // (a face full of ink: it's dark for a moment)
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
    if (e.burn > 0) { e.burn -= dt; if ((e.burnT = (e.burnT || 0) - dt) <= 0) { e.burnT = 0.6; s.dmgSrc = "burn"; s.dmgEl = "fire"; damageEnemy(s, e, 1, e.x, e.y, true, 0); s.dmgSrc = s.dmgEl = null; ev(s, "burning", { x: e.x, y: e.y }); if (!e.alive) continue; } } // (set alight by a flame sword)
    // lifted by Levitate: floats up helpless, then drops
    if (e.lift > 0) {
      e.liftH = Math.min(1.1, (e.liftH || 0) + dt * 2.5);
      if (e.state === "wind" || e.state === "strike" || e.state === "charge") e.state = "walk";
      if ((e.lift -= dt) <= 0) {
        e.lift = 0; ev(s, "drop", { x: e.x, y: e.y, kind: e.type });
        if (e.type === "knight") { e.state = "stagger"; e.st = 1.2; sfx("clang"); } // (all that iron comes down hard)
        if (e.type === "gargoyle") { e.h = 0; kill(s, e, false); } else damageEnemy(s, e, 1, e.x, e.y, false, 0);
      }
      continue;
    }
    e.liftH = Math.max(0, (e.liftH || 0) - dt * 6);
    // frozen solid by ice: can't move or attack until it thaws (fire thaws it at once; the staff shatters it)
    if (e.frozen > 0) { e.frozen -= dt; if (e.state === "wind" || e.state === "strike" || e.state === "charge") e.state = "walk"; continue; }
    // stunned by lightning: frozen in place (the dragon drops whatever it was doing and its head sags)
    if (e.stun > 0) {
      if (e.type === "dragon") { if (e.state !== "idle") { e.state = "recover"; e.st = Math.max(e.st, e.stun); e.mouth = 0; } e.stun = 0; }
      else { if (e.type === "archmage" || e.type === "kraken") e.stun = Math.min(e.stun, 0.6); e.stun -= dt; if (e.state === "wind" || e.state === "strike" || e.state === "charge") e.state = "walk"; continue; }
    }
    if (e.type === "shade") e.lit = litAt(s, e.x, e.y); // (in light or not: the views draw it by this, even when it's held)
    if (globalThis.__still) { e.mvx = e.mvy = 0; continue; } // (tests: the enemies hold still and do nothing, but can still be hurt)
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
      if (d < e.r + R + 0.05 && level) hurtPlayer(s, e.x, e.y, e.dmg);
      const sp = e.hurt > 0 ? 0 : def.speed * (e.spd || 1);
      vx *= sp; vy *= sp;
    } else if (e.type === "skeleton") {
      e.st -= dt;
      if (e.state === "bones") {
        if (e.st <= 0) { e.state = "rise"; e.st = 0.7; ev(s, "rise", { x: e.x, y: e.y }); sfx("rise"); }
      } else if (e.state === "rise") {
        if (e.st <= 0) { e.state = "walk"; e.hp = e.maxHp; }
      } else if (e.state === "wind") {
        if (e.st <= 0) { e.state = "strike"; e.st = 0.25; if (d < 1.3 && level) hurtPlayer(s, e.x, e.y, e.dmg); ev(s, "strike", { x: e.x, y: e.y }); }
      } else if (e.state === "strike") {
        if (e.st <= 0) { e.state = "walk"; e.cd = 0.6; }
      } else {
        if (e.aggro) {
          if (d < 1.0 && e.cd <= 0) { e.state = "wind"; e.st = 0.45; }
          else if (d > 0.7) { vx = dx / d * def.speed * (e.spd || 1); vy = dy / d * def.speed * (e.spd || 1); }
        }
        if (e.hurt > 0) { vx = vy = 0; }
      }
    } else if (e.type === "spider") {
      e.st -= dt;
      const sp = def.speed * (e.spd || 1);
      if (e.state === "hang") { // dangling on its thread until you come close
        e.kx = e.ky = 0;
        if ((d < 3.6 && sees) || d < 3) { e.state = "drop"; e.aggro = true; ev(s, "spiderdrop", { x: e.x, y: e.y }); sfx("rise"); }
      } else if (e.state === "drop") {
        e.kx = e.ky = 0;
        e.h = Math.max(e.floorH || 0, e.h - dt * 6);
        if (e.h <= (e.floorH || 0) + 0.01) { e.state = "walk"; e.cd = 0.7; ev(s, "land", { fall: 0 }); }
      } else if (e.state === "wind") { // crouches...
        if (e.st <= 0) { e.state = "leap"; e.st = 0.3; const a = Math.atan2(e.ay - e.y, e.ax - e.x); e.lvx = Math.cos(a) * 7; e.lvy = Math.sin(a) * 7; }
      } else if (e.state === "leap") { // ...and springs
        vx = e.lvx; vy = e.lvy;
        if (d < e.r + R + 0.1 && level) hurtPlayer(s, e.x, e.y, e.dmg);
        if (e.st <= 0) { e.state = "walk"; e.cd = 1.1; }
      } else {
        if (e.aggro) { // skittering in zig-zags
          const zig = Math.sin(e.t * 8) * 0.9, ux = dx / d - dy / d * zig, uy = dy / d + dx / d * zig, ul = Math.hypot(ux, uy);
          if (d > 0.8) { vx = ux / ul * sp; vy = uy / ul * sp; }
          if (d < 2.8 && e.cd <= 0 && sees && level) { e.state = "wind"; e.st = 0.4; e.ax = p.x; e.ay = p.y; sfx("hit"); }
        }
        if (d < e.r + R + 0.05 && level) hurtPlayer(s, e.x, e.y, e.dmg);
        if (e.hurt > 0) vx = vy = 0;
      }
    } else if (e.type === "slime") {
      e.st -= dt;
      if (e.state === "hop") { // mid-hop: sliding through the air toward you
        e.hopK = 1 - Math.max(0, e.st) / e.hopT; vx = e.lvx; vy = e.lvy;
        if (e.st <= 0) { e.state = "walk"; e.hopK = 0; e.st = (e.small ? 0.3 : 0.55) + Math.random() * 0.4; }
      } else if (e.st <= 0 && e.hurt <= 0) {
        e.state = "hop"; e.hopT = e.st = e.small ? 0.32 : 0.5;
        const a = e.aggro ? Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.5 : Math.random() * Math.PI * 2, sp = def.speed * (e.spd || 1) * (e.aggro ? 1 : 0.4);
        e.lvx = Math.cos(a) * sp; e.lvy = Math.sin(a) * sp;
      }
      if (d < e.r + R + 0.05 && level) hurtPlayer(s, e.x, e.y, e.dmg);
    } else if (e.type === "dragon") {
      [vx, vy] = updateDragon(s, e, dt, d, dx, dy);
    } else if (e.type === "archmage") {
      updateArchmage(s, e, dt, d, dx, dy);
    } else if (e.type === "knight") {
      [vx, vy] = updateKnight(s, e, dt, d, dx, dy, level, sees);
    } else if (e.type === "kraken") {
      updateKraken(s, e, dt, d);
    } else if (e.type === "cinder") {
      [vx, vy] = updateCinder(s, e, dt, d, dx, dy, level, sees);
    } else if (e.type === "mourner") {
      [vx, vy] = updateMourner(s, e, dt, d, dx, dy);
    } else if (e.type === "shade") {
      [vx, vy] = updateShade(s, e, dt, d, dx, dy, level);
    } else if (e.type === "gargoyle") {
      // perched high: spits green fire down at you whenever it can see you
      e.st -= dt;
      if (e.state === "wind") {
        if (e.st <= 0) {
          const sh0 = eh + 0.55, th = p.h + 0.6, sp = 5, tt = d / sp;
          s.shots.push({ kind: "spit", x: e.x + dx / d * 0.3, y: e.y + dy / d * 0.3, h: sh0, vh: (th - sh0) / tt, vx: dx / d * sp, vy: dy / d * sp, r: 0.18, life: 3, t: 0, dmg: e.dmg });
          ev(s, "spit", { x: e.x, y: e.y }); sfx("cast");
          e.state = "walk"; e.cd = 2.2 + Math.random() * 0.8;
        }
      } else if (sees && d < 9 && e.cd <= 0) { e.state = "wind"; e.st = 0.55; }
      e.kx = e.ky = 0;
    }

    if (cellAt(s, e.x, e.y) === "y" && !BIG(e) && e.type !== "hollow" && e.type !== "mourner" && (e.h || 0) < 0.3) { vx *= 0.75; vy *= 0.75; }
    move(s, e, vx * dt + e.kx * dt, vy * dt + e.ky * dt, e.r);
    e.mvx = vx; e.mvy = vy; // which way it's heading (the views turn the painted enemies to face you when it's at you)
    if (!BIG(e) && e.type !== "gargoyle" && !(e.type === "spider" && (e.state === "hang" || e.state === "drop"))) e.h = groundAt(s, e.x, e.y, e.h || 0) ?? e.h;
    e.kx *= Math.pow(0.0005, dt); e.ky *= Math.pow(0.0005, dt);
  }
  // keep enemies from stacking on each other
  const live = s.enemies.filter((e) => e.alive && e.state !== "bones" && !BIG(e));
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
    if (d > 0 && d < min) {
      // frozen or floating enemies hold still; the other one gets pushed aside
      const fa = a.frozen > 0 || a.lift > 0, fb = b.frozen > 0 || b.lift > 0;
      if (fa && fb) continue;
      const push = min - d, ka = fa ? 0 : fb ? 1 : 0.5, kb = fb ? 0 : fa ? 1 : 0.5;
      move(s, a, -dx / d * push * ka, -dy / d * push * ka, a.r); move(s, b, dx / d * push * kb, dy / d * push * kb, b.r);
    }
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
      const dark = !room.outdoor && !s.m.torches.some((t) => s.lit.has(`${t.x},${t.y}`) && t.x >= room.x0 - 1 && t.x <= room.x1 + 1 && t.y >= room.y0 - 1 && t.y <= room.y1 + 1);
      ev(s, "room", { name: room.name, hint: room.hint, dark });
    }
  }
  s.room = room || s.room;
  // the boss fight starts when you step past the pillars, and the portcullis drops behind you
  const inBoss = room?.boss === "throne" || room?.boss === "kraken" ? p.x > room.x0 + 1.5 && p.x < room.x1 - 0.5 && p.y > room.y0 + 1.5 && p.y < room.y1 - 0.5 : p.x > room?.x0 + 1.2;
  if (room?.boss && s.boss === "idle" && inBoss && s.bossRef?.alive) {
    s.boss = "fight"; s.bossRef.state = s.bossRef.type === "archmage" ? "speak" : "walk"; s.bossRef.aggro = true; s.bossRef.cd = s.bossRef.type === "archmage" ? 3.2 : 1.8;
    for (const d of Object.values(s.doors)) if (d.kind === "G") d.open = false;
    for (const t of s.m.torches) if (t.x >= room.x0 - 1 && t.x <= room.x1 + 1 && t.y >= room.y0 - 1 && t.y <= room.y1 + 1) lightTorch(s, t.x, t.y); // the chapel flares up
    ev(s, "boss", { kind: s.bossRef.type }); sfx("gate"); if (s.bossRef.type === "dragon") sfx("roar"); music("boss");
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
    } else if (ITEMS[it.type]) {
      if (p.bag.length < SATCHEL) { p.bag.push(it.type); it.taken = true; ev(s, "item", { id: it.type, name: ITEMS[it.type].name, desc: ITEMS[it.type].desc }); sfx("pickup"); }
      else if (s.time > (s.fullBagT || 0)) { s.fullBagT = s.time + 3; ev(s, "bagfull"); }
    } else if (it.type === "gear") {
      if (p.gear.length >= GEAR_MAX) { if (s.time > (s.fullBagT || 0)) { s.fullBagT = s.time + 3; ev(s, "gearfull"); } continue; }
      const id = (it.id ||= rollGear(s)), G = GEAR[id], g = { id, on: false };
      p.gear.push(g); it.taken = true; s.stats.gear = (s.stats.gear || 0) + 1;
      if (worn(p, G.kind).length < capOf(G.kind)) { g.on = true; g.t = p.gearT = (p.gearT || 0) + 1; applyGear(p); }
      ev(s, "gear", { id, on: g.on }); sfx("power");
    } else if (it.type === "key") { p.hasKey = true; it.taken = true; ev(s, "key"); sfx("key"); }
    else if (it.type === "tome") { p.fireLv = 2; it.taken = true; s.stats.upgrades++; ev(s, "tome"); sfx("power"); }
    else if (it.type === "heart") { p.maxHp++; p.hp = p.maxHp; it.taken = true; s.stats.upgrades++; ev(s, "heartup"); sfx("power"); }
    else if (it.type === "staff") { p.staffLv = 2; it.taken = true; s.stats.upgrades++; ev(s, "staff"); sfx("power"); }
    else if (it.type === "scroll") {
      it.taken = true; s.stats.upgrades++; sfx("power");
      if (ELEMENTS[it.spell]) {
        if (!p.elements.includes(it.spell)) p.elements.push(it.spell);
        p.elements.sort((a, b) => ELEMENT_ORDER.indexOf(a) - ELEMENT_ORDER.indexOf(b));
        // Levitate is how you cross things, so it goes straight onto the third button if no button has it yet
        let slot = -1;
        if (it.spell === "levitate" && !p.loadout.some((b) => b.el === "levitate")) { slot = 2; p.loadout[2] = { el: "levitate", shape: "self" }; }
        ev(s, "learn", { spell: it.spell, element: true, slot });
      } else {
        if (!p.spells.includes(it.spell)) p.spells.push(it.spell);
        p.spells.sort((a, b) => SPELL_ORDER.indexOf(a) - SPELL_ORDER.indexOf(b)); p.spell = it.spell;
        ev(s, "learn", { spell: it.spell });
      }
    }
  }
  // chests open when you walk up to them
  for (const pr of Object.values(s.props)) {
    if (pr.kind !== "chest" || pr.open) continue;
    if (Math.hypot(p.x - pr.x - 0.5, p.y - pr.y - 0.5) < 1.0 && Math.abs((pr.h || 0) - p.h) < 0.6) {
      pr.open = true; ev(s, "chest", { x: pr.x + 0.5, y: pr.y + 0.5, h: pr.h || 0 }); sfx("chest");
      s.items.push({ type: pr.content, ...(pr.content === "gear" ? { id: rollGear(s) } : {}), x: pr.x + 0.5, y: pr.y + 1.35, h: pr.h || 0, pop: 0 });
    }
  }
  // the locked door
  for (const d of Object.values(s.doors)) {
    if (d.kind === "D" && !d.open && p.hasKey && Math.hypot(p.x - d.x - 0.5, p.y - d.y - 0.5) < 1.0) { d.open = true; ev(s, "door"); sfx("door"); }
    if (d.kind === "D" && !d.open && !p.hasKey && Math.hypot(p.x - d.x - 0.5, p.y - d.y - 0.5) < 1.0 && s.time > (s.lockedT || 0)) { s.lockedT = s.time + 4; ev(s, "locked"); }
  }
  const ex = s.m.exit;
  const sealed = ((s.bossRef?.type === "archmage" || s.bossRef?.type === "kraken") && s.bossRef.alive) || (s.plan.mirror && !s.plan.mirror.broken);
  if (sealed && Math.hypot(p.x - ex.x - 0.5, p.y - ex.y - 0.5) < 0.6 && s.time > (s.sealT || 0)) { s.sealT = s.time + 4; ev(s, "sealed"); }
  if (!sealed && Math.hypot(p.x - ex.x - 0.5, p.y - ex.y - 0.5) < 0.5) { s.won = true; ev(s, "win"); sfx("win"); music("explore"); }
}

// Back on your feet at the last room you entered. Living enemies go home; a boss fight starts over.
export function respawn(s) {
  const p = s.p;
  [p.x, p.y] = s.checkpoint;
  p.hp = p.maxHp; p.mana = p.maxMana; p.inv = 1.5; p.kx = p.ky = 0; p.melee = p.cast = 0; p.lev = 0; p.safeX = p.x; p.safeY = p.y;
  p.h = topAt(s, p.x, p.y); p.falling = false; p.vh = 0; p.torch = false; p.charging = -1; p.quickT = 0; p.cloakT = 0;
  s.shots = [];
  for (const e of s.enemies) {
    if (!e.alive) continue;
    e.x = e.hx; e.y = e.hy; e.h = e.hh || 0; e.hp = e.maxHp; e.aggro = false; e.kx = e.ky = 0; e.frozen = e.lift = e.liftH = 0;
    e.state = BIG(e) ? "idle" : e.type === "spider" ? "hang" : "walk";
    if (e.type === "dragon") resetDragon(e);
    if (e.type === "archmage") { e.vis = 1; e.cd = 2; e.casts = 0; }
    if (e.type === "kraken") resetKraken(s, e);
    if (e.type === "knight") { e.guardT = 0; e.burn = 0; }
  }
  p.blade = null;
  s.enemies = s.enemies.filter((e) => !e.raised);
  p.pit = 0; p.pitDone = false;
  if (s.narrow && s.narrow.state !== "escaped") { s.narrow.state = "reset"; s.narrow.t = 0; const g = s.doors[s.plan.narrow.gateIn.join(",")]; if (g) g.open = true; }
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
