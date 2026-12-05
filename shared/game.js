// The game rules, shared by all three views. Everything is in tile units: x across, y down the map.
// Each view feeds input in, calls update(), draws the state, and reacts to state.events (sounds, puffs).
import { parseMap, blocks, sfx } from "./art.js";

export const R = 0.3;            // player/enemy radius
const SPEED = 3.2, E_SPEED = 1.5, SWING = 0.28, REACH = 1.15;

export function newGame() {
  const m = parseMap();
  return {
    m,
    p: { x: m.player.x + 0.5, y: m.player.y + 0.5, dir: "up", face: -Math.PI / 2, hp: 3, maxHp: 3, inv: 0, swing: 0, walk: 0, moving: false, hasKey: false, kx: 0, ky: 0, aim: { x: 0, y: 1 } },
    enemies: m.enemies.map((e, i) => ({ x: e.x + 0.5, y: e.y + 0.5, hx: e.x + 0.5, hy: e.y + 0.5, hp: 2, alive: true, hurt: 0, kx: 0, ky: 0, t: i * 1.7, hit: -1 })),
    keyTaken: false, doorOpen: false, secretOpen: false, heartTaken: false, won: false, dead: false, time: 0, swingId: 0, events: [],
  };
}

export const solidAt = (s, x, y) => blocks(s.m.cells[Math.floor(y)]?.[Math.floor(x)], s.doorOpen, s.secretOpen);
export const cellAt = (s, x, y) => s.m.cells[Math.floor(y)]?.[Math.floor(x)];

// Facing is one angle (map space: 0 = east, -PI/2 = north) shared by every view; dir is its nearest compass point
export function dirOf(a) {
  const k = Math.round(a / (Math.PI / 2));
  return ["right", "down", "left", "up"][((k % 4) + 4) % 4];
}
const DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

// Move a circle through the grid, one axis at a time, so it slides along walls
function move(s, o, dx, dy, r = R) {
  const hit = (x, y) => solidAt(s, x - r, y - r) || solidAt(s, x + r, y - r) || solidAt(s, x - r, y + r) || solidAt(s, x + r, y + r);
  if (!hit(o.x + dx, o.y)) o.x += dx;
  if (!hit(o.x, o.y + dy)) o.y += dy;
}

// input: { mx, my } move vector in map space (length 0..1), attack: true on the frame it's pressed,
//        aim: optional { x, y } unit vector for the sword (first person); otherwise the facing direction
export function update(s, dt, input) {
  s.events.length = 0;
  s.time += dt;
  const p = s.p;
  if (s.won || s.dead) return;

  // walking
  let { mx = 0, my = 0 } = input;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  p.moving = len > 0.05;
  if (input.aim) p.face = Math.atan2(input.aim.y, input.aim.x);
  else if (p.moving && p.swing <= 0) p.face = Math.atan2(my, mx);
  p.dir = dirOf(p.face);
  if (p.moving) p.walk += dt * 7;
  const slow = p.swing > 0 ? 0.35 : 1;
  move(s, p, mx * SPEED * slow * dt + p.kx * dt, my * SPEED * slow * dt + p.ky * dt);
  p.kx *= Math.pow(0.001, dt); p.ky *= Math.pow(0.001, dt);
  p.inv = Math.max(0, p.inv - dt);

  // sword
  const aim = input.aim || DIRV[p.dir];
  p.aim = aim;
  if (input.attack && p.swing <= 0) {
    p.swing = SWING; s.swingId++; s.events.push({ type: "swing" }); sfx("swing");
    // a cracked wall breaks if you strike it
    const sc = s.m.secret;
    if (sc && !s.secretOpen) for (const r of [0.6, 0.95]) {
      if (cellAt(s, p.x + aim.x * r, p.y + aim.y * r) === "S") { s.secretOpen = true; s.events.push({ type: "secret", x: sc.x + 0.5, y: sc.y + 0.5 }); sfx("door"); break; }
    }
  }
  if (p.swing > 0) {
    p.swing -= dt;
    for (const e of s.enemies) {
      if (!e.alive || e.hit === s.swingId) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d < REACH && (dx * aim.x + dy * aim.y) / (d || 1) > 0.25) {
        e.hit = s.swingId;
        e.hp--; e.hurt = 0.25;
        e.kx = (dx / (d || 1)) * 7; e.ky = (dy / (d || 1)) * 7;
        if (e.hp <= 0) { e.alive = false; s.events.push({ type: "kill", x: e.x, y: e.y }); sfx("kill"); }
        else { s.events.push({ type: "hit", x: e.x, y: e.y }); sfx("hit"); }
      }
    }
  }

  // hollows drift toward you when you're close, otherwise wander near home
  for (const e of s.enemies) {
    if (!e.alive) continue;
    e.t += dt;
    e.hurt = Math.max(0, e.hurt - dt);
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
    let vx = 0, vy = 0;
    if (d < 5.5) { vx = dx / d; vy = dy / d; }
    else { const tx = e.hx + Math.cos(e.t * 0.7) * 1.2 - e.x, ty = e.hy + Math.sin(e.t * 0.9) * 0.8 - e.y; vx = tx; vy = ty; }
    const sp = e.hurt > 0 ? 0 : E_SPEED;
    move(s, e, vx * sp * dt + e.kx * dt, vy * sp * dt + e.ky * dt, 0.28);
    e.kx *= Math.pow(0.0005, dt); e.ky *= Math.pow(0.0005, dt);
    if (d < 0.6 && p.inv <= 0) {
      p.hp--; p.inv = 1.1;
      p.kx = (-dx / (d || 1)) * 9; p.ky = (-dy / (d || 1)) * 9;
      s.events.push({ type: "hurt" }); sfx("hurt");
      if (p.hp <= 0) { s.dead = true; s.events.push({ type: "dead" }); }
    }
  }

  // key, door, stairs
  const k = s.m.key;
  if (!s.keyTaken && Math.hypot(p.x - k.x - 0.5, p.y - k.y - 0.5) < 0.6) { s.keyTaken = p.hasKey = true; s.events.push({ type: "key" }); sfx("key"); }
  const dr = s.m.door;
  if (!s.doorOpen && p.hasKey && Math.hypot(p.x - dr.x - 0.5, p.y - dr.y - 0.5) < 0.95) { s.doorOpen = true; s.events.push({ type: "door" }); sfx("door"); }
  const hh = s.m.heart;
  if (hh && s.secretOpen && !s.heartTaken && Math.hypot(p.x - hh.x - 0.5, p.y - hh.y - 0.5) < 0.6) {
    s.heartTaken = true; p.maxHp++; p.hp = p.maxHp; s.events.push({ type: "heart" }); sfx("key");
  }
  const ex = s.m.exit;
  if (Math.hypot(p.x - ex.x - 0.5, p.y - ex.y - 0.5) < 0.5) { s.won = true; s.events.push({ type: "win" }); sfx("win"); }
}

// Keyboard state shared by the demos
export function keyboard() {
  const down = new Set(); let pressed = new Set();
  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
  });
  addEventListener("keyup", (e) => down.delete(e.code));
  addEventListener("blur", () => down.clear());
  return {
    held: (...c) => c.some((k) => down.has(k)),
    hit: (...c) => c.some((k) => pressed.has(k)),
    endFrame() { pressed = new Set(); },
  };
}
