// Top-down handheld view: a 160x144 screen, 16-pixel tiles, camera following the wizard, a status bar along the bottom.
import { dragonBodyTop, dragonHeadTop, neckTop } from "./dragon-art.js";
import { PAL, sprite, wizardFrame, staffItem, floorTile, rugTile, wallFace, wallTop, shelfTile, doorTile, gateTile, slimeTile, exitTile, pillarTile } from "./art.js";

export const W = 160, H = 144;
const VIEW_H = 128, T = 16;

export function createTopView(cv) {
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  let parts = [], base = null, lastS = null, lastOpen = false, shake = 0, bolts = [];

  // floors, walls, shelves and pillars, drawn once (and again when the cracked wall breaks)
  function buildBase(s) {
    const m = s.m;
    base = document.createElement("canvas");
    base.width = m.w * T; base.height = m.h * T;
    const bg = base.getContext("2d");
    const hidden = s.secretOpen ? "#T" : "#TSH"; // until it's found, the alcove looks like solid wall
    const isWall = (x, y) => hidden.includes(m.cells[y]?.[x] ?? "#");
    const rug = (x, y) => m.cells[y]?.[x] === "r";
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const c = m.cells[y][x], seed = x * 31 + y * 17;
      let tile;
      if (isWall(x, y)) tile = isWall(x, y + 1) ? wallTop(seed) : wallFace(seed);
      else if (c === "|") tile = pillarTile(seed);
      else if (c === "b") tile = shelfTile(seed);
      else if (c === "r") tile = rugTile(seed, { n: !rug(x, y - 1), s: !rug(x, y + 1), w: !rug(x - 1, y), e: !rug(x + 1, y) });
      else tile = floorTile(seed);
      bg.drawImage(tile, x * T, y * T);
      if (c === "S" && s.secretOpen) { bg.fillStyle = PAL["6"]; for (const [rx, ry] of [[3, 4], [9, 6], [5, 11], [12, 12], [7, 8]]) bg.fillRect(x * T + rx, y * T + ry, 2, 2); }
      if (!isWall(x, y) && isWall(x, y - 1)) { bg.fillStyle = "rgba(14,10,22,.45)"; bg.fillRect(x * T, y * T, T, 3); }
    }
    lastS = s; lastOpen = s.secretOpen;
  }

  const px = (ch, x, y, w = 1, h = 1) => { g.fillStyle = PAL[ch]; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const shadow = (x, y, w = 10) => { g.fillStyle = "rgba(14,10,22,.5)"; g.fillRect(Math.round(x) - w / 2, Math.round(y) + 5, w, 2); };

  function burst(x, y, n, colors, speed = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (20 + Math.random() * 40) * speed; parts.push({ x: x * T, y: y * T - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4 + Math.random() * 0.4, c: colors[i % colors.length] }); }
  }
  function kick(a) { shake = Math.max(shake, a); }

  function digits(n, x, y) { String(n).split("").forEach((d, i) => g.drawImage(sprite("d" + d), x + i * 4, y)); }

  function draw(s, dt) {
    const m = s.m, p = s.p;
    if (!base || lastS !== s || lastOpen !== s.secretOpen) buildBase(s);
    const isWall = (x, y) => "#T".includes(m.cells[y]?.[x] ?? "#");
    shake = Math.max(0, shake - dt * 6);
    const sx = shake ? Math.round((Math.random() - 0.5) * shake * 4) : 0, sy = shake ? Math.round((Math.random() - 0.5) * shake * 4) : 0;
    // follow the wizard; in the boss fight lean toward the dragon so both stay on screen
    let fx = p.x, fy = p.y;
    const bf = s.bossRef;
    if (s.boss === "fight" && bf?.alive) { fx += (bf.x - p.x) * 0.45; fy += (bf.y - p.y) * 0.45; }
    const camX = Math.max(0, Math.min(m.w * T - W, Math.round(fx * T - W / 2))) + sx;
    const camY = Math.max(0, Math.min(m.h * T - VIEW_H, Math.round(fy * T - VIEW_H / 2))) + sy;
    g.fillStyle = PAL["1"]; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(0, 0, W, VIEW_H); g.clip();
    g.translate(-camX, -camY);
    g.drawImage(base, 0, 0);
    const x0 = Math.max(0, Math.floor(camX / T) - 1), x1 = Math.min(m.w - 1, Math.ceil((camX + W) / T) + 1);
    const y0 = Math.max(0, Math.floor(camY / T) - 1), y1 = Math.min(m.h - 1, Math.ceil((camY + VIEW_H) / T) + 1);

    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = m.cells[y][x];
      if (c === "~") g.drawImage(slimeTile(s.time, x * 7 + y * 13), x * T, y * T);
      else if (c === "X") g.drawImage(exitTile(s.time), x * T, y * T);
      else if (c === "D") g.drawImage(doorTile(s.doors[`${x},${y}`].open), x * T, y * T);
      else if (c === "G") g.drawImage(gateTile(s.doors[`${x},${y}`].t > 0.5), x * T, y * T);
      else if (c === "T" && !isWall(x, y + 1)) {
        px("5", x * T + 6, y * T + 9, 4, 3); px("7", x * T + 6, y * T + 9, 4, 1);
        const f = Math.floor(s.time * 8 + x * 3) % 3;
        px("a", x * T + 6, y * T + 5 - (f === 1 ? 1 : 0), 4, 4);
        px("9", x * T + 7, y * T + 4 - f % 2, 2, 4);
        px("8", x * T + 7, y * T + 7, 2, 1);
      }
    }
    // urns and chests
    for (const pr of Object.values(s.props)) {
      if (pr.x < x0 || pr.x > x1 || pr.y < y0 || pr.y > y1) continue;
      const name = pr.kind === "urn" ? (pr.broken ? "urn_broken" : "urn") : (pr.open ? "chest_open" : "chest");
      g.drawImage(sprite(name), pr.x * T, pr.y * T);
    }
    // items, bobbing
    const bob = Math.round(Math.sin(s.time * 3) * 1.5);
    for (const it of s.items) {
      if (it.taken) continue;
      const pop = it.pop ?? 1, lift = Math.round(Math.sin(pop * Math.PI) * 10);
      const X = Math.round(it.x * T) - 8, Y = Math.round(it.y * T) - 10 + bob - lift;
      shadow(it.x * T, it.y * T - 2, 8);
      if (it.type === "staff") g.drawImage(staffItem(), X, Y);
      else g.drawImage(sprite(it.type), X, Y);
    }

    // danger rings while an enemy winds up a strike
    for (const e of s.enemies) {
      if (!e.alive || e.state !== "wind") continue;
      const reach = 1.3 * T, k = Math.min(1, Math.max(0, 1 - e.st / 0.45));
      const r = reach * (0.6 + 0.4 * k), n = Math.round(r * 0.9);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + s.time * 2; px(k > 0.7 ? "9" : "a", e.x * T + Math.cos(a) * r, e.y * T + Math.sin(a) * r * 0.8, 1, 1); }
    }

    // the dragon's bite target
    const dr = s.bossRef;
    if (dr?.alive && dr.state === "coil") {
      const k = Math.min(1, Math.max(0, 1 - dr.st / 0.6)), r = 0.75 * T * (0.5 + 0.5 * k), n = Math.round(r * 0.9);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - s.time * 3; px(k > 0.7 ? "9" : "a", dr.aimX * T + Math.cos(a) * r, dr.aimY * T + Math.sin(a) * r * 0.8, 1, 1); }
    }

    // actors, drawn back to front
    const actors = [];
    for (const e of s.enemies) {
      if (!e.alive) continue;
      actors.push({ y: e.y, draw() {
        const X = Math.round(e.x * T), Y = Math.round(e.y * T);
        if (e.type === "hollow") {
          if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
          shadow(X, Y);
          g.drawImage(sprite("hollow", Math.floor(e.t * 4), e.face < 0), X - 8, Y - 11 + Math.round(Math.sin(e.t * 3) * 1.5));
        } else if (e.type === "skeleton") {
          if (e.state === "bones") { g.drawImage(sprite("bones"), X - 8, Y - 10); if (e.st < 1.5 && Math.floor(e.st * 8) % 2) px("9", X - 1, Y - 2, 2, 1); return; }
          if (e.state === "rise" && Math.floor(e.st * 14) % 2) { g.drawImage(sprite("bones"), X - 8, Y - 10); return; }
          if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
          shadow(X, Y);
          const atk = e.state === "wind" || e.state === "strike";
          g.drawImage(sprite(atk ? "skeleton_atk" : "skeleton", Math.floor(e.t * 5), e.face < 0), X - 8, Y - 11);
          if (e.state === "wind" && Math.floor(e.st * 16) % 2) px("9", X - 2, Y - 9, 4, 1);
        } else if (e.type === "dragon") {
          const flash = e.hurt > 0 && Math.floor(e.hurt * 30) % 2;
          const rot = (cv, x, y, a, w = cv.width, h = cv.height) => { g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); g.drawImage(cv, -w / 2, -h / 2, w, h); g.restore(); };
          g.save(); if (flash) g.filter = "brightness(2)";
          g.fillStyle = "rgba(14,10,22,.45)"; g.beginPath(); g.ellipse(X, Y + 4, 20, 12, 0, 0, Math.PI * 2); g.fill();
          e._wf = (e._wf || 0) + (e.state === "walk" ? 0.1 : 0);
          rot(dragonBodyTop(Math.floor(e._wf) % 4), e.x * T, e.y * T, e.bodyAng, 48, 48);
          // neck from shoulder to head, thinning; raised parts sit a little "higher" on screen
          for (let i = 1; i < e.neck.length - 1; i++) {
            const n = e.neck[i], k = i / e.neck.length, sz = Math.round(12 - k * 5), lift = Math.sin(k * Math.PI) * 4 + k * (e.headH - 1) * 4;
            g.drawImage(neckTop(), Math.round(n.x * T - sz / 2), Math.round(n.y * T - sz / 2 - lift), sz, sz);
          }
          const open = e.mouth > 0.5 || e.state === "bite" || e.state === "breath" ? 1 : 0;
          rot(dragonHeadTop(open), e.head.x * T, e.head.y * T - (e.headH - 1) * 4, e.headAng, 26, 26);
          g.restore();
        }
      } });
    }
    actors.push({ y: p.y, draw() {
      if (p.inv > 0 && Math.floor(p.inv * 20) % 2) return;
      const X = Math.round(p.x * T), Y = Math.round(p.y * T);
      shadow(X, Y);
      const lift = p.lev > 0 ? Math.round(5 + Math.sin(s.time * 3)) : 0;
      if (lift && Math.random() < 0.5) parts.push({ x: X + (Math.random() - 0.5) * 8, y: Y + 4, vx: 0, vy: 10, life: 0.3, c: Math.random() < 0.5 ? "9" : "4" });
      g.drawImage(wizardFrame(p), X - 16, Y - 20 - lift);
    } });
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.draw());

    // fireballs and bones in flight
    for (const sh of s.shots) {
      const X = Math.round(sh.x * T), Y = Math.round(sh.y * T) - 6;
      if (sh.kind === "flame") {
        const k = Math.round(6 + sh.t * 14);
        g.drawImage(sprite("fire", Math.floor(sh.t * 14)), X - k / 2, Y - k / 2, k, k);
      } else if (sh.kind === "fire") {
        const k = sh.lv > 1 ? 12 : 8;
        g.drawImage(sprite("fire", Math.floor(sh.t * 14)), X - k / 2, Y - k / 2, k, k);
        if (Math.random() < 0.6) parts.push({ x: sh.x * T, y: sh.y * T - 6, vx: -sh.vx * 2 + (Math.random() - 0.5) * 20, vy: -sh.vy * 2 + (Math.random() - 0.5) * 20, life: 0.25, c: Math.random() < 0.5 ? "a" : "9" });
      } else g.drawImage(sprite("bone", Math.floor(sh.t * 10)), X - 4, Y - 4);
    }

    // lightning: a jagged white-green line from the staff to each enemy it jumps to
    bolts = bolts.filter((b) => (b.life -= dt) > 0);
    for (const b of bolts) for (let i = 0; i < b.pts.length - 1; i++) {
      const [ax, ay] = b.pts[i], [bx, by] = b.pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * T / 3);
      let lx = ax * T, ly = ay * T - 6;
      for (let k = 1; k <= n; k++) {
        const x = (ax + (bx - ax) * k / n) * T + (k < n ? (Math.random() - 0.5) * 6 : 0), y = (ay + (by - ay) * k / n) * T - 6 + (k < n ? (Math.random() - 0.5) * 6 : 0);
        const m = Math.max(Math.abs(x - lx), Math.abs(y - ly));
        for (let j = 0; j <= m; j++) { px("8", lx + (x - lx) * j / m, ly + (y - ly) * j / m); px("9", lx + (x - lx) * j / m + 1, ly + (y - ly) * j / m); }
        lx = x; ly = y;
      }
    }

    parts = parts.filter((q) => (q.life -= dt) > 0);
    for (const q of parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy *= 0.9; px(q.c, q.x, q.y, q.life > 0.3 ? 2 : 1, q.life > 0.3 ? 2 : 1); }
    g.restore();

    // status bar: hearts, mana, potions, upgrades, key
    px("2", 0, VIEW_H, W, H - VIEW_H); px("3", 0, VIEW_H, W, 1);
    for (let i = 0; i < p.maxHp; i++) g.drawImage(sprite(i < p.hp ? "heart" : "heart_empty"), 3 + i * 8, VIEW_H + 4);
    const mx = 6 + p.maxHp * 8;
    for (let i = 0; i < p.maxMana; i++) g.drawImage(sprite(i < p.mana ? "mana" : "mana_empty"), mx + i * 7, VIEW_H + 5);
    const ix = mx + p.maxMana * 7 + 4;
    g.drawImage(sprite("potion"), ix - 3, VIEW_H, 12, 12); g.drawImage(sprite("dx"), ix + 8, VIEW_H + 6); digits(p.potions, ix + 12, VIEW_H + 6);
    px("1", ix + 19, VIEW_H + 3, 12, 11); g.drawImage(sprite("icon_" + p.spell), ix + 21, VIEW_H + 4);
    if (p.fireLv > 1) g.drawImage(sprite("tome"), ix + 32, VIEW_H + 1, 12, 12);
    if (p.staffLv > 1) g.drawImage(staffItem(), ix + 42, VIEW_H + 1, 12, 12);
    if (p.hasKey) g.drawImage(sprite("key"), W - 15, VIEW_H, 14, 14);
    // boss bar across the top
    const b = s.bossRef;
    if (s.boss === "fight" && b?.alive) {
      px("1", 20, 3, 120, 6); px("2", 21, 4, 118, 4);
      px("9", 21, 4, Math.max(0, Math.round(118 * b.hp / b.maxHp)), 4);
    }
  }

  return { draw, burst, kick, bolt(pts) { bolts.push({ pts, life: 0.2 }); }, reset() { parts = []; base = null; bolts = []; } };
}
