// Top-down handheld view: a 160x144 screen, 16-pixel tiles, camera following the wizard, a status bar along the bottom.
import { dragonBodyTop, dragonHeadTop, neckTop } from "./dragon-art.js";
import { hollowSprite, skeletonSprite, spiderSprite, slimeSprite, batSprite, cobweb, small, archmageSprite } from "./creatures.js";
import { paintedSquare, loadMorvaneArt } from "./morvane-art.js";
loadMorvaneArt();
import { surfaces, GEAR, armPoints } from "./game.js";
const HP = 5; // pixels of lift per tile of height
import { PAL, sprite, wizardFrame, staffItem, floorTile, rugTile, wallFace, wallTop, shelfTile, doorTile, gateTile, slimeTile, exitTile, pillarTile, outdoorTile, graveTop, treeTop } from "./art.js";
const OUT_TILE = { ",": "grass", t: "grass", "+": "grass", f: "grass", L: "grass", "=": "path", "^": "forest", O: "forest", w: "forest", k: "forest" };

export const W = 160, H = 144;
const VIEW_H = 128, T = 16;

export function createTopView(cv) {
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  let parts = [], base = null, lastS = null, lastOpen = -1, shake = 0, bolts = [];
  const dark = document.createElement("canvas"); dark.width = W / 2; dark.height = VIEW_H / 2;
  const dg = dark.getContext("2d");
  const openCount = (s) => Object.values(s.secrets).filter((x) => x.open).length;

  // floors, walls, shelves and pillars, drawn once (and again when the cracked wall breaks)
  function buildBase(s) {
    const m = s.m;
    base = document.createElement("canvas");
    base.width = m.w * T; base.height = m.h * T;
    const bg = base.getContext("2d");
    // cracked walls and the passages behind them look like solid wall until they're broken open
    const isWall = (x, y) => {
      const c = m.cells[y]?.[x] ?? "#";
      if (c === "#" || c === "T" || c === "j") return true;
      if (c === "S") return !s.secrets[`${x},${y}`].open;
      if (c === "H") return !s.secrets[s.hidden[`${x},${y}`]]?.open;
      return false;
    };
    const rug = (x, y) => m.cells[y]?.[x] === "r";
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const c = m.cells[y][x], seed = x * 31 + y * 17;
      let tile;
      if (isWall(x, y)) tile = isWall(x, y + 1) ? wallTop(seed) : wallFace(seed);
      else if (c === "|") tile = pillarTile(seed);
      else if (c === "b" || c === "K") tile = shelfTile(seed);
      else if (c === "r") tile = rugTile(seed, { n: !rug(x, y - 1), s: !rug(x, y + 1), w: !rug(x - 1, y), e: !rug(x + 1, y) });
      else if (OUT_TILE[c]) tile = outdoorTile(OUT_TILE[c], "wk".includes(c) ? 5 : seed); // the lost wood is the same everywhere
      else tile = floorTile(seed);
      bg.drawImage(tile, x * T, y * T);
      if (c === "S" && s.secrets[`${x},${y}`].open) { bg.fillStyle = PAL["6"]; for (const [rx, ry] of [[3, 4], [9, 6], [5, 11], [12, 12], [7, 8]]) bg.fillRect(x * T + rx, y * T + ry, 2, 2); }
      if (!isWall(x, y) && isWall(x, y - 1)) { bg.fillStyle = "rgba(14,10,22,.45)"; bg.fillRect(x * T, y * T, T, 3); }
    }
    // raised blocks and stairs: a top lifted by its height, and a stone face below it
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const st = s.struct[`${x},${y}`];
      if (!st || st.kind === "bridge") continue;
      const seed = x * 31 + y * 17;
      if (st.kind === "block") {
        const lift = Math.round(st.h * HP), south = s.struct[`${x},${y + 1}`];
        bg.drawImage(floorTile(seed + 5), x * T, y * T - lift);
        bg.fillStyle = "rgba(216,216,224,.12)"; bg.fillRect(x * T, y * T - lift, T, 1);
        if (!south || (south.h ?? 0) < st.h) { bg.drawImage(wallFace(seed), 0, 0, 16, 16, x * T, y * T + T - lift, T, lift); bg.fillStyle = "rgba(14,10,22,.35)"; bg.fillRect(x * T, y * T + T - lift, T, lift); }
      } else {
        for (let i = 0; i < 4; i++) { // four steps, each lifted by its height
          const y0 = y * T + T - (i + 1) * 4, hh = Math.max(...surfaces(s, x + 0.5, y + 1 - (i + 0.5) * 0.25)), lift = Math.round(hh * HP);
          bg.fillStyle = PAL["6"]; bg.fillRect(x * T, y0 - lift, T, 4);
          bg.fillStyle = PAL["7"]; bg.fillRect(x * T, y0 - lift, T, 1);
          bg.fillStyle = PAL["5"]; bg.fillRect(x * T, y0 - lift + 4, T, lift > 0 ? Math.min(lift, 4) : 0);
        }
      }
    }
    drawGrounds(s, bg);
    // cobwebs in the corners of rooms
    for (const wb of s.webs || []) { bg.save(); bg.globalAlpha = 0.55; bg.translate(wb.x * T + (wb.sx < 0 ? 0 : T), wb.y * T + (wb.sy < 0 ? 0 : T)); bg.scale(wb.sx < 0 ? 1 : -1, wb.sy < 0 ? 1 : -1); bg.drawImage(cobweb(), 0, 0, 10, 10); bg.restore(); }
    lastS = s; lastOpen = openCount(s);
  }

  // outside the castle: graves, the iron fence, lamp posts, the gate towers and the dead wood, top to bottom so nearer things overlap
  function drawGrounds(s, bg) {
    const m = s.m, cell = (x, y) => m.cells[y]?.[x], P = (ch, x, y, w = 1, h = 1) => { bg.fillStyle = PAL[ch]; bg.fillRect(x, y, w, h); };
    const open = (x, y) => x >= 0 && x < m.ox && cell(x, y) !== undefined && !"^O".includes(cell(x, y));
    let r = 12345; const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const towers = new Set();
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.ox; x++) {
      const c = cell(x, y), X = x * T, Y = y * T;
      if (c === "+") bg.drawImage(graveTop(x * 7 + y * 13), X, Y);
      else if (c === "f") {
        const e = cell(x + 1, y) === "f", w = cell(x - 1, y) === "f", n = cell(x, y - 1) === "f", so = cell(x, y + 1) === "f";
        if (e || w) { P("1", e ? X + 8 : X, Y + 9, e && w ? 16 : 8, 2); for (let i = 1; i < 16; i += 3) if ((e || i < 8) && (w || i > 8)) { P("5", X + i, Y + 5, 1, 5); P("7", X + i, Y + 4); } }
        if (n || so) { P("1", X + 7, n ? Y : Y + 8, 2, n && so ? 16 : 8); for (let i = 1; i < 16; i += 3) if ((so || i < 8) && (n || i > 8)) { P("5", X + 6, Y + i, 4, 1); P("7", X + 6, Y + i); } }
        P("1", X + 6, Y + 6, 4, 5); P("6", X + 7, Y + 3, 2, 7); P("8", X + 7, Y + 2, 2, 1);
      } else if (c === "L") { P("1", X + 6, Y + 11, 5, 3); P("5", X + 7, Y + 2, 2, 11); P("6", X + 7, Y + 2, 1, 11); P("1", X + 5, Y + 1, 6, 1); }
      else if (c === "O" && !towers.has(`${x},${y}`)) {
        // flood the tower's cells, then draw a round crenellated top with a slate cone
        const todo = [[x, y]], cells = []; towers.add(`${x},${y}`);
        while (todo.length) { const [cx, cy] = todo.pop(); cells.push([cx, cy]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${cx + dx},${cy + dy}`; if (cell(cx + dx, cy + dy) === "O" && !towers.has(k)) { towers.add(k); todo.push([cx + dx, cy + dy]); } } }
        const x0 = Math.min(...cells.map((q) => q[0])), x1 = Math.max(...cells.map((q) => q[0])) + 1, y0 = Math.min(...cells.map((q) => q[1])), y1 = Math.max(...cells.map((q) => q[1])) + 1;
        const rr = (y1 - y0) / 2 * T, cx = (x0 + (y1 - y0) / 2) * T, cy = (y0 + y1) / 2 * T;
        P("5", cx, cy - rr * 0.8, (x1 * T) - cx, rr * 1.6); // the masonry joining it to the wall
        bg.fillStyle = PAL["1"]; bg.beginPath(); bg.arc(cx, cy + 3, rr + 1, 0, 6.3); bg.fill();
        bg.fillStyle = PAL["6"]; bg.beginPath(); bg.arc(cx, cy, rr, 0, 6.3); bg.fill();
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; P(i % 2 ? "7" : "5", cx + Math.cos(a) * (rr - 2) - 1, cy + Math.sin(a) * (rr - 2) - 1, 3, 3); }
        bg.fillStyle = PAL["2"]; bg.beginPath(); bg.arc(cx, cy, rr - 4, 0, 6.3); bg.fill();
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; bg.strokeStyle = PAL["3"]; bg.beginPath(); bg.moveTo(cx, cy); bg.lineTo(cx + Math.cos(a) * (rr - 4), cy + Math.sin(a) * (rr - 4)); bg.stroke(); }
        P("8", cx - 1, cy - 1, 2, 2);
      }
    }
    // the dead wood: trees thick along its edge, thinning into the dark; the lost wood's trees are all the same tree
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const c = cell(x, y);
      if (c === "k") { bg.drawImage(treeTop(3), x * T - 8, y * T - 14); continue; }
      if (x >= m.ox) continue;
      let tree = c === "t";
      if (c === "^" && x < m.ox - 2) { let near = 9; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (open(x + dx, y + dy)) near = Math.min(near, Math.hypot(dx, dy)); tree = rnd() < (near <= 1.5 ? 0.75 : near <= 3 ? 0.4 : 0.15); }
      if (tree) bg.drawImage(treeTop(x * 31 + y * 7), x * T - 8, y * T - 14);
    }
  }

  const px = (ch, x, y, w = 1, h = 1) => { g.fillStyle = PAL[ch]; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const shadow = (x, y, w = 10) => { g.fillStyle = "rgba(14,10,22,.5)"; g.fillRect(Math.round(x) - w / 2, Math.round(y) + 5, w, 2); };

  function burst(x, y, n, colors, speed = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (20 + Math.random() * 40) * speed; parts.push({ x: x * T, y: y * T - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4 + Math.random() * 0.4, c: colors[i % colors.length] }); }
  }
  function kick(a) { shake = Math.max(shake, a); }

  // a creature sprite, shrunk for this screen: centred on x, standing on y
  function creature(cv, x, y, size, flip = false) {
    const c = small(cv, size);
    g.save(); g.translate(Math.round(x), Math.round(y - c.height)); if (flip) { g.scale(-1, 1); g.drawImage(c, -Math.round(c.width / 2), 0); } else g.drawImage(c, -Math.round(c.width / 2), 0); g.restore();
  }
  function digits(n, x, y) { String(n).split("").forEach((d, i) => g.drawImage(sprite("d" + d), x + i * 4, y)); }

  function draw(s, dt, mapping = false) {
    const m = s.m, p = s.p;
    if (!base || lastS !== s || lastOpen !== openCount(s)) buildBase(s);
    const isWall = (x, y) => "#Tj".includes(m.cells[y]?.[x] ?? "#");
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
      if (c === "~") {
        g.drawImage(slimeTile(s.time, x * 7 + y * 13), x * T, y * T);
        const ice = s.ice[`${x},${y}`] || 0;
        if (ice > 0 && (ice > 2 || Math.floor(s.time * 8) % 2)) { px("7", x * T, y * T, T, T); px("8", x * T + 2, y * T + 3, 6, 1); px("8", x * T + 9, y * T + 10, 5, 1); px("4", x * T + 7, y * T, 1, 6); px("4", x * T + 7, y * T + 6, 5, 1); }
      }
      else if (c === "L") { const f = Math.floor(s.time * 8 + x * 3) % 3; px("a", x * T + 6, y * T - 3 - (f === 1 ? 1 : 0), 4, 4); px("9", x * T + 7, y * T - 4 - f % 2, 2, 4); px("8", x * T + 7, y * T - 1, 2, 1); }
      else if (c === "X") g.drawImage(exitTile(s.time), x * T, y * T);
      else if (c === "D") g.drawImage(doorTile(s.doors[`${x},${y}`].open), x * T, y * T);
      else if (c === "G" || c === "B" || c === "J") g.drawImage(gateTile(s.doors[`${x},${y}`].t > 0.5), x * T, y * T);
      else if (c === "j" && !isWall(x, y + 1)) { const on = !s.buttons[`${x},${y}`]?.pressed; px("1", x * T + 5, y * T + 9, 6, 6); px(on ? "9" : "b", x * T + 6, y * T + 10, 4, 4); } // a button on the wall
      else if (c === "." && s.shelves?.[`${x},${y}`]?.moved) { /* the doorway a bookcase used to hide */ }
      else if (c === "T" && !isWall(x, y + 1)) {
        // a black stick torch on a bracket, its charred head up top
        px("1", x * T + 5, y * T + 12, 6, 2);                 // the bracket
        px("6", x * T + 9, y * T + 9, 1, 7); px("1", x * T + 7, y * T + 8, 2, 8); // the stick, with a glint so it reads on dark stone
        px("1", x * T + 6, y * T + 6, 4, 3); px("c", x * T + 7, y * T + 6, 2, 1); // the head
        if (!s.lit.has(`${x},${y}`)) continue; // unlit: just the cold stick
        const f = Math.floor(s.time * 8 + x * 3) % 3;
        px("a", x * T + 6, y * T + 3 - (f === 1 ? 1 : 0), 4, 4);
        px("9", x * T + 7, y * T + 2 - f % 2, 2, 4);
        px("8", x * T + 7, y * T + 5, 2, 1);
      }
    }
    // illusory bridges: from above, the top-down walkway lines up; the HD-2D one is just a faint outline
    for (const [k, st] of Object.entries(s.struct)) {
      if (st.kind !== "bridge") continue;
      const [x, y] = k.split(",").map(Number), lift = Math.round(st.h * HP);
      if (st.view === "top" || st.raisedT > 0) {
        const shake = st.raisedT > 0 && st.raisedT < 1.5 ? Math.round(Math.random() * 2 - 1) : 0;
        g.drawImage(wallTop(x * 5 + y), x * T + shake, y * T - lift);
        if (st.raisedT > 0 && Math.random() < 0.3) px("9", x * T + Math.random() * 16, y * T + 16 - lift + 1, 1, 1);
        px("7", x * T, y * T - lift, T, 1); px("1", x * T, y * T + T - lift, T, 2);
        if (Math.floor(s.time * 2) % 2) px("9", x * T + 7, y * T + 7 - lift, 2, 2);
      } else for (let i = 0; i < T; i += 3) { px("a", x * T + i, y * T - lift, 1, 1); px("a", x * T + i, y * T + T - 1 - lift, 1, 1); }
    }

    // pressure plates and conjured things
    for (const pl of s.plates) { px("5", pl.x * T + 2, pl.y * T + 2, 12, 12); px(pl.down ? "9" : "6", pl.x * T + 3, pl.y * T + 3, 10, 10); px("2", pl.x * T + 5, pl.y * T + 5, 6, 6); }
    for (const cj of s.conjured) {
      const X = cj.x * T, Y = cj.y * T, k = Math.min(1, cj.t * 4, cj.life * 2), shake = cj.life < 2 && cj.kind !== "fire" ? Math.round(Math.random() * 2 - 1) : 0;
      if (cj.kind === "wall") { const lift = Math.round(9 * k); g.drawImage(wallFace(cj.x * 3 + cj.y), X + shake, Y + 16 - lift - 6, 16, lift + 6); px("3", X + shake, Y + 10 - lift, 16, 6); px("9", X + 7 + shake, Y + 11 - lift, 2, 3); }
      else if (cj.kind === "slab") { px("6", X + 1, Y + 1, 14, 14); px("7", X + 1, Y + 1, 14, 1); px("4", X + 7, Y + 7, 2, 2); }
      else { const f = Math.floor(s.time * 12 + cj.x) % 3; px("a", X + 3, Y + 6 - (f === 1), 10, 8); px("9", X + 5, Y + 4 - f % 2, 6, 8); px("8", X + 7, Y + 8, 2, 2); }
    }

    // urns and chests
    for (const pr of Object.values(s.props)) {
      if (pr.x < x0 || pr.x > x1 || pr.y < y0 || pr.y > y1) continue;
      const name = pr.kind === "urn" ? (pr.broken ? "urn_broken" : "urn") : (pr.open ? "chest_open" : "chest");
      g.drawImage(sprite(name), pr.x * T, pr.y * T - Math.round((pr.h || 0) * HP));
    }
    // items, bobbing
    const bob = Math.round(Math.sin(s.time * 3) * 1.5);
    for (const it of s.items) {
      if (it.taken) continue;
      const hk = s.hidden[`${Math.floor(it.x)},${Math.floor(it.y)}`];
      if (hk && !s.secrets[hk].open) continue; // still behind its cracked wall
      const pop = it.pop ?? 1, lift = Math.round(Math.sin(pop * Math.PI) * 10);
      const hl = Math.round((it.h || 0) * HP);
      const X = Math.round(it.x * T) - 8, Y = Math.round(it.y * T) - 10 + bob - lift - hl;
      shadow(it.x * T, it.y * T - 2 - hl, 8);
      if (it.type === "staff") g.drawImage(staffItem(), X, Y);
      else g.drawImage(sprite(it.type === "gear" && GEAR[it.id]?.kind === "amulet" ? "amulet" : it.type), X, Y);
    }

    // your familiar
    if (s.fam) { const f = s.fam; g.drawImage(sprite("fam", Math.floor(f.t * 8), f.face < 0), Math.round(f.x * T) - 8, Math.round(f.y * T - f.h * HP) - 6); }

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
      if (!e.alive || e.type === "mirror") continue; // (the liar is drawn with the other yous)
      actors.push({ y: e.y, draw() {
        const X = Math.round(e.x * T), Y = Math.round(e.y * T - (e.h || 0) * HP - (e.liftH || 0) * 9);
        if (e.liftH > 0.05) { g.fillStyle = "rgba(14,10,22,.4)"; g.fillRect(X - 4, Math.round(e.y * T - (e.h || 0) * HP) + 5, 8, 2); }
        g.save(); if (e.frozen > 0) g.filter = "saturate(0) brightness(1.7)";
        if (e.type === "hollow") {
          if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
          shadow(X, Y);
          creature(hollowSprite(Math.floor(e.t * 5)), X, Y + 3 + Math.round(Math.sin(e.t * 3) * 1.5), 18, e.face < 0);
        } else if (e.type === "skeleton") {
          if (e.state === "bones") { creature(skeletonSprite(0, "bones"), X, Y + 5, 18); if (e.st < 1.5 && Math.floor(e.st * 8) % 2) px("9", X - 1, Y - 2, 2, 1); return; }
          if (e.state === "rise" && Math.floor(e.st * 14) % 2) { creature(skeletonSprite(0, "bones"), X, Y + 5, 18); return; }
          if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
          shadow(X, Y);
          const atk = e.state === "wind" || e.state === "strike";
          creature(skeletonSprite(Math.floor(e.t * 6), atk ? "strike" : "walk"), X, Y + 5, 19, e.face < 0);
          if (e.state === "wind" && Math.floor(e.st * 16) % 2) px("9", X - 2, Y - 9, 4, 1);
        } else if (e.type === "spider") {
          if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
          const floorY = Math.round(e.y * T - (e.floorH || 0) * HP);
          if (e.state === "hang" || e.state === "drop") { g.fillStyle = "rgba(188,188,200,.6)"; g.fillRect(X, floorY - 40, 1, Math.max(0, Y - (floorY - 40) - 6)); } // its silk
          shadow(X, floorY);
          creature(spiderSprite(Math.floor(e.t * (e.state === "walk" ? 12 : 3)), e.state === "wind" ? "wind" : e.state === "leap" ? "leap" : "walk"), X, Y + 4, 17, e.face < 0);
        } else if (e.type === "slime") {
          if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
          const k = e.state === "hop" ? e.hopK || 0 : 0, sq = e.state === "hop" ? Math.sin(k * Math.PI) * 0.9 : -0.5 + Math.sin(e.t * 5) * 0.25;
          shadow(X, Y, e.small ? 6 : 10);
          creature(slimeSprite(sq, !!e.small), X, Y + 5 - Math.round(Math.sin(k * Math.PI) * 5), e.small ? 10 : 16);
        } else if (e.type === "archmage") {
          if ((e.hurt > 0 && Math.floor(e.hurt * 30) % 2) || ((e.vis ?? 1) < 1 && Math.random() > e.vis)) return;
          shadow(X, Y, 10);
          creature(paintedSquare(e.state === "wind" || e.state === "speak" || e.spiral > 0 ? "cast" : "idle", 128) || archmageSprite(Math.floor(e.t * 4), e.state === "wind" || e.state === "speak" || e.spiral > 0 ? "cast" : "idle"), X, Y + 3 - Math.round(Math.sin(e.t * 2) * 1.5), 28, e.face < 0);
        } else if (e.type === "gargoyle") {
          if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
          g.drawImage(sprite(e.state === "wind" ? "gargoyle_atk" : "gargoyle", 0, e.face < 0), X - 8, Y - 12);
        } else if (e.type === "knight") { // (no pixel knight: a skeleton's frame in cold steel)
          if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2) return;
          shadow(X, Y); g.filter = e.frozen > 0 ? "saturate(0) brightness(1.7)" : "saturate(0) brightness(.75) contrast(1.6)";
          creature(skeletonSprite(Math.floor(e.t * 6), e.state === "wind" || e.state === "strike" || e.state === "charge" ? "strike" : "walk"), X, Y + 5, 21, e.fx < 0);
        } else if (e.type === "kraken") { // its arms as dark ropes out of the pool, and the head when it's up
          if (!e.arms) return;
          g.lineCap = "round"; g.strokeStyle = e.hurt > 0 && Math.floor(e.hurt * 30) % 2 ? "#9aa8a4" : "#2c3f3a";
          for (const a of e.arms) { const q = armPoints(a, 8); for (let i = 0; i < q.length - 1; i++) { if (q[i + 1].h < -0.3) continue; g.lineWidth = Math.max(1, 5 - i * 0.5); g.beginPath(); g.moveTo(q[i].x * T, q[i].y * T - Math.max(0, q[i].h) * HP); g.lineTo(q[i + 1].x * T, q[i + 1].y * T - Math.max(0, q[i + 1].h) * HP); g.stroke(); } }
          const H = e.head; if (H && H.h > -0.6) { g.fillStyle = "#1d2b28"; g.beginPath(); g.ellipse(H.x * T, H.y * T - 6, 12, 9, 0, 0, 7); g.fill(); g.fillStyle = "#ffc94a"; g.fillRect(Math.round(H.x * T) - 6, Math.round(H.y * T) - 8, 2, 2); g.fillRect(Math.round(H.x * T) + 4, Math.round(H.y * T) - 8, 2, 2); }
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
      }, after() { g.restore(); } });
    }
    actors.push({ y: p.y, draw() {
      if (p.inv > 0 && Math.floor(p.inv * 20) % 2) return;
      const X = Math.round(p.x * T), Y = Math.round(p.y * T - p.h * HP);
      shadow(X, Math.round(p.y * T - (p.falling ? 0 : p.h) * HP));
      if (p.torch) { const f = Math.floor(s.time * 12) % 3; px("U", X + 5, Y - 21 - (f === 1 ? 1 : 0), 3, 3); px("S", X + 6, Y - 22 - f % 2, 2, 3); px("8", X + 6, Y - 19, 1, 1); }
      if (p.cloakT > 0) for (let i = 0; i < 4; i++) { const a = s.time * 4 + i * Math.PI / 2, fx = X + Math.cos(a) * 9, fy = Y - 6 + Math.sin(a) * 5, f = Math.floor(s.time * 12 + i) % 2; px("U", fx - 1, fy - 1 - f, 3, 3); px("S", fx, fy - 2 - f, 1, 3); }
      const lift = p.lev > 0 ? Math.round(5 + Math.sin(s.time * 3)) : 0;
      if (lift && Math.random() < 0.5) parts.push({ x: X + (Math.random() - 0.5) * 8, y: Y + 4, vx: 0, vy: 10, life: 0.3, c: Math.random() < 0.5 ? "9" : "4" });
      g.drawImage(wizardFrame(p), X - 16, Y - 20 - lift);
    } });
    for (const d of s.doubles || []) actors.push({ y: d.y, draw() { // other yous (madness), see-through
      const X = Math.round(d.x * T), Y = Math.round(d.y * T - (d.h || 0) * HP);
      g.save(); g.globalAlpha = d.kind === "echo" ? 0.55 : d.kind === "wander" ? 0.4 : 0.8;
      g.drawImage(wizardFrame({ ...p, x: d.x, y: d.y, face: d.face, moving: d.moving, walk: d.walk, melee: 0, cast: 0, torch: false }), X - 16, Y - 20); g.restore();
    } });
    actors.sort((a, b) => a.y - b.y).forEach((a) => { a.draw(); a.after?.(); });

    // bats fluttering through (sleeping ones are up out of sight)
    for (const bt of s.bats || []) if (bt.state !== "roost") { const X = Math.round(bt.x * T), Y = Math.round(bt.y * T - bt.h * HP); g.fillStyle = "rgba(14,10,22,.35)"; g.fillRect(Math.round(bt.x * T) - 2, Math.round(bt.y * T) + 3, 4, 1); creature(batSprite(Math.floor(s.time * 14 + bt.x * 3)), X, Y, 10); }

    // fireballs and bones in flight
    for (const sh of s.shots) {
      const X = Math.round(sh.x * T), Y = Math.round(sh.y * T - (sh.h ?? 0.6) * HP) - 3;
      if (sh.kind === "flame") {
        const k = Math.round(6 + sh.t * 14);
        g.drawImage(sprite("fire", Math.floor(sh.t * 14)), X - k / 2, Y - k / 2, k, k);
      } else if (sh.kind === "fire") {
        const k = sh.lv > 1 ? 12 : 8;
        g.drawImage(sprite("pfire", Math.floor(sh.t * 14)), X - k / 2, Y - k / 2, k, k);
        if (Math.random() < 0.6) parts.push({ x: sh.x * T, y: sh.y * T - 6, vx: -sh.vx * 2 + (Math.random() - 0.5) * 20, vy: -sh.vy * 2 + (Math.random() - 0.5) * 20, life: 0.25, c: Math.random() < 0.5 ? "U" : "S" });
      } else if (sh.kind === "spit") g.drawImage(sprite("fire", Math.floor(sh.t * 14)), X - 3, Y - 3, 6, 6);
      else if (sh.kind === "fam") g.drawImage(sprite("pfire", Math.floor(sh.t * 14)), X - 2, Y - 2, 5, 5);
      else if (sh.kind === "ice" || sh.kind === "lift") {
        g.drawImage(sprite(sh.kind === "ice" ? "ice" : "liftorb", Math.floor(sh.t * 14)), X - 4, Y - 4);
        if (Math.random() < 0.5) parts.push({ x: sh.x * T, y: sh.y * T - 6, vx: -sh.vx * 2 + (Math.random() - 0.5) * 16, vy: -sh.vy * 2 + (Math.random() - 0.5) * 16, life: 0.25, c: sh.kind === "ice" ? "8" : "4" });
      }
      else g.drawImage(sprite("bone", Math.floor(sh.t * 10)), X - 4, Y - 4);
    }

    // lightning: a jagged white-green line from the staff to each enemy it jumps to
    bolts = bolts.filter((b) => (b.life -= dt) > 0);
    for (const b of bolts) for (let i = 0; i < b.pts.length - 1; i++) {
      const [ax, ay] = b.pts[i], [bx, by] = b.pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * T / 3);
      let lx = ax * T, ly = ay * T - 6;
      for (let k = 1; k <= n; k++) {
        const x = (ax + (bx - ax) * k / n) * T + (k < n ? (Math.random() - 0.5) * 6 : 0), y = (ay + (by - ay) * k / n) * T - 6 + (k < n ? (Math.random() - 0.5) * 6 : 0);
        const m = Math.max(Math.abs(x - lx), Math.abs(y - ly));
        for (let j = 0; j <= m; j++) { px("W", lx + (x - lx) * j / m, ly + (y - ly) * j / m); px("S", lx + (x - lx) * j / m + 1, ly + (y - ly) * j / m); }
        lx = x; ly = y;
      }
    }

    parts = parts.filter((q) => (q.life -= dt) > 0);
    for (const q of parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy *= 0.9; px(q.c, q.x, q.y, q.life > 0.3 ? 2 : 1, q.life > 0.3 ? 2 : 1); }
    // wisps
    for (const w of s.wisps) { const X = Math.round(w.x * T), Y = Math.round(w.y * T - w.h * HP), f = Math.floor(s.time * 10) % 3; px("U", X - 2, Y - 2 - (f === 1), 4, 4); px("S", X - 1, Y - 3 - f % 2, 2, 4); px("8", X - 1, Y, 1, 1); }
    // the ward: a dotted shimmer around you
    if (p.ward > 0) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + s.time * 2; px(i % 2 ? "4" : "8", p.x * T + Math.cos(a) * 9, p.y * T - p.h * HP - 6 + Math.sin(a) * 9); }
    // the scrying map: unexplored places are blank parchment-dark, enemies show through walls, noticed cracked walls carry a rune
    if (mapping) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!s.seen[y * m.w + x]) { px("1", x * T, y * T, T, T); if ((x + y) % 3 === 0) px("2", x * T + 7, y * T + 7, 2, 2); }
      for (const sec of Object.values(s.secrets)) if (sec.noticed && !sec.open) { const X = sec.x * T, Y = sec.y * T; if (Math.floor(s.time * 3) % 2) { px("9", X + 7, Y + 3, 2, 10); px("9", X + 4, Y + 5, 8, 2); } }
      for (const e of s.enemies) {
        if (!e.alive || Math.hypot(e.x - p.x, e.y - p.y) > 14) continue;
        const X = Math.round(e.x * T), Y = Math.round(e.y * T), k = Math.floor(s.time * 4 + e.t) % 2;
        px("1", X - 3, Y - 3, 6, 6); px(e.type === "dragon" ? "9" : k ? "8" : "4", X - 2, Y - 2, 4, 4);
      }
    }
    // darkness: everything is dim except around lights (lit torches, you, your flame, fireballs, glowing things)
    dg.globalCompositeOperation = "source-over"; dg.clearRect(0, 0, dark.width, dark.height);
    dg.fillStyle = mapping ? "rgba(8,5,14,0)" : "rgba(8,5,14,.88)"; dg.fillRect(0, 0, dark.width, dark.height);
    dg.globalCompositeOperation = "destination-out";
    const light = (x, y, r, a = 1) => {
      const sx = (x * T - camX) / 2, sy = (y * T - camY) / 2, rr = r * T / 2;
      if (sx < -rr || sy < -rr || sx > dark.width + rr || sy > dark.height + rr) return;
      const gr = dg.createRadialGradient(sx, sy, 0, sx, sy, rr);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.75})`); gr.addColorStop(1, "rgba(0,0,0,0)");
      dg.fillStyle = gr; dg.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
    };
    for (const t of m.torches) if (s.lit.has(`${t.x},${t.y}`)) light(t.x + 0.5, t.y + 1, 4.2);
    // moonlight washes the grounds outside the castle
    // (it fades as the lost wood closes in overhead)
    const lost = Math.max(0, Math.min(1, ((s.depthHere || 0) - 3) / 7));
    if (!mapping && lost < 1) { dg.fillStyle = `rgba(0,0,0,${0.5 * (1 - lost)})`; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x < m.ox || "wk".includes(m.cells[y][x])) dg.fillRect((x * T - camX) / 2, (y * T - camY) / 2, T / 2, T / 2); }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= Math.min(x1, m.ox - 1); x++) if (m.cells[y][x] === "L") light(x + 0.5, y + 0.3, 4);
    light(p.x, p.y - p.h * HP / T, p.torch || p.cloakT > 0 ? 5 : 1.9);
    for (const w of s.wisps) light(w.x, w.y - w.h * HP / T, 4.5 * Math.min(1, w.life / 2));
    for (const cj of s.conjured) if (cj.kind === "fire") light(cj.x + 0.5, cj.y + 0.5, 2.6);
    for (const sh of s.shots) if (sh.kind !== "bone") light(sh.x, sh.y - (sh.h ?? 0.6) * HP / T, sh.kind === "fire" ? 2.2 : 1.2, 0.8);
    for (const it of s.items) if (!it.taken && it.type !== "potion") light(it.x, it.y, 1.3, 0.7);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = m.cells[y][x]; if (c === "~" && (x + y) % 2 === 0) light(x + 0.5, y + 0.5, 1.4, 0.35); if (c === "X") light(x + 0.5, y + 0.5, 2.2); }
    if (bf?.alive && (bf.state === "breath" || bf.state === "rear")) light(bf.head.x, bf.head.y, 3);
    for (const b of bolts) light(b.pts[b.pts.length - 1][0], b.pts[b.pts.length - 1][1], 4);
    g.restore();
    g.imageSmoothingEnabled = false;
    g.drawImage(dark, 0, 0, W, VIEW_H);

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
