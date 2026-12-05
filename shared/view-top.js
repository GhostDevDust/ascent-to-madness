// Top-down handheld view: a 160x144 screen, 16-pixel tiles, camera following the knight, hearts along the bottom.
import { PAL, sprite, knightFrame, floorTile, wallFace, wallTop, doorTile, slimeTile, exitTile, pillarTile } from "./art.js";

export const W = 160, H = 144;
const VIEW_H = 128, T = 16;

export function createTopView(cv) {
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  let parts = [], base = null, lastS = null, lastOpen = false;

  // floor, walls and pillars, drawn once (and again when the cracked wall breaks)
  function buildBase(s) {
    const m = s.m;
    base = document.createElement("canvas");
    base.width = m.w * T; base.height = m.h * T;
    const bg = base.getContext("2d");
    const hidden = s.secretOpen ? "#T" : "#TSH"; // until it's found, the alcove looks like solid wall
    const isWall = (x, y) => hidden.includes(m.cells[y]?.[x] ?? "#");
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const c = m.cells[y][x], seed = x * 31 + y * 17;
      let tile;
      if (isWall(x, y)) tile = isWall(x, y + 1) ? wallTop(seed) : wallFace(seed);
      else if (c === "|") tile = pillarTile(seed);
      else tile = floorTile(seed);
      bg.drawImage(tile, x * T, y * T);
      if (c === "S" && s.secretOpen) { bg.fillStyle = PAL["6"]; for (const [rx, ry] of [[3, 4], [9, 6], [5, 11], [12, 12], [7, 8]]) bg.fillRect(x * T + rx, y * T + ry, 2, 2); } // rubble
      if (!isWall(x, y) && isWall(x, y - 1)) { bg.fillStyle = "rgba(14,10,22,.45)"; bg.fillRect(x * T, y * T, T, 3); }
    }
    lastS = s; lastOpen = s.secretOpen;
  }

  const px = (ch, x, y, w = 1, h = 1) => { g.fillStyle = PAL[ch]; g.fillRect(Math.round(x), Math.round(y), w, h); };

  function burst(x, y, n, colors) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 20 + Math.random() * 40; parts.push({ x: x * T, y: y * T - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4 + Math.random() * 0.4, c: colors[i % colors.length] }); }
  }

  function draw(s, dt) {
    const m = s.m, p = s.p;
    if (!base || lastS !== s || lastOpen !== s.secretOpen) buildBase(s);
    const isWall = (x, y) => "#T".includes(m.cells[y]?.[x] ?? "#");
    const camX = Math.max(0, Math.min(m.w * T - W, Math.round(p.x * T - W / 2)));
    const camY = Math.max(0, Math.min(m.h * T - VIEW_H, Math.round(p.y * T - VIEW_H / 2)));
    g.fillStyle = PAL["1"]; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(0, 0, W, VIEW_H); g.clip();
    g.translate(-camX, -camY);
    g.drawImage(base, 0, 0);

    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const c = m.cells[y][x];
      if (c === "~") g.drawImage(slimeTile(s.time, x * 7 + y * 13), x * T, y * T);
      else if (c === "X") g.drawImage(exitTile(s.time), x * T, y * T);
      else if (c === "D") g.drawImage(doorTile(s.doorOpen), x * T, y * T);
      else if (c === "T" && !isWall(x, y + 1)) {
        px("5", x * T + 6, y * T + 9, 4, 3); px("7", x * T + 6, y * T + 9, 4, 1);
        const f = Math.floor(s.time * 8 + x * 3) % 3;
        px("a", x * T + 6, y * T + 5 - (f === 1 ? 1 : 0), 4, 4);
        px("9", x * T + 7, y * T + 4 - f % 2, 2, 4);
        px("8", x * T + 7, y * T + 7, 2, 1);
      }
    }
    const bobY = Math.round(Math.sin(s.time * 3) * 1.5);
    if (!s.keyTaken) g.drawImage(sprite("key"), m.key.x * T, m.key.y * T + bobY);
    if (m.heart && s.secretOpen && !s.heartTaken) g.drawImage(sprite("heart"), m.heart.x * T + 4, m.heart.y * T + 4 + bobY);

    const actors = s.enemies.filter((e) => e.alive).map((e) => ({ y: e.y, draw() {
      if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
      g.fillStyle = "rgba(14,10,22,.5)"; g.fillRect(Math.round(e.x * T) - 5, Math.round(e.y * T) + 5, 10, 2);
      g.drawImage(sprite("hollow", Math.floor(e.t * 4), p.x < e.x), Math.round(e.x * T) - 8, Math.round(e.y * T) - 11 + Math.round(Math.sin(e.t * 3) * 1.5));
    } }));
    actors.push({ y: p.y, draw() {
      if (p.inv > 0 && Math.floor(p.inv * 20) % 2) return;
      const X = Math.round(p.x * T), Y = Math.round(p.y * T);
      g.fillStyle = "rgba(14,10,22,.5)"; g.fillRect(X - 5, Y + 5, 10, 2);
      g.drawImage(knightFrame(p), X - 16, Y - 20);
    } });
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.draw());

    parts = parts.filter((q) => (q.life -= dt) > 0);
    for (const q of parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy *= 0.9; px(q.c, q.x, q.y, 2, 2); }
    g.restore();

    px("2", 0, VIEW_H, W, H - VIEW_H); px("3", 0, VIEW_H, W, 1);
    for (let i = 0; i < p.maxHp; i++) g.drawImage(sprite(i < p.hp ? "heart" : "heart_empty"), 4 + i * 9, VIEW_H + 4);
    if (p.hasKey) g.drawImage(sprite("key"), W - 20, VIEW_H);
    const left = s.enemies.filter((e) => e.alive).length;
    for (let i = 0; i < left; i++) g.drawImage(sprite("hollow"), 50 + i * 10, VIEW_H, 12, 12);
  }

  return { draw, burst, reset() { parts = []; base = null; } };
}
