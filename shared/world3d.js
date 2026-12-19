// The castle in 3D for the HD-2D and first-person views: map x -> X, map y -> Z, floor at Y = 0, 1 tile = 1 unit.
// Pixel-art sprites stand in the world as lit billboards; a small post pipeline adds tilt-shift, bloom and a vignette.
import * as THREE from "three";
import { structAt, surfaces, topAt, bridgeActive } from "./game.js";
import { PAL, sprite, staffItem, floorTile, rugTile, wallFace, wallTop, shelfTile, doorTile, slimeTile, exitTile, outdoorTile } from "./art.js";
import { buildOutdoors } from "./outdoors.js";
import { hollowSprite, skeletonSprite, spiderSprite, slimeSprite, batSprite, archmageSprite } from "./creatures.js";
import { loadEnemyArt, enemyCanvas, skeletonKey, wraithKey } from "./enemy-art.js";
loadEnemyArt();
import { paintedSquare, loadMorvaneArt } from "./morvane-art.js";
loadMorvaneArt();
import { stoneWall, contactShadow } from "./stone.js";
import { theme } from "./theme.js";
import { dragonBody, dragonBodyFacing, neckSegment, dragonHead, BODY_W, BODY_H, NECK_SOCKET, SOCKET_FRONT } from "./dragon-art.js";

const nearest = (tex) => { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapNearestFilter; tex.colorSpace = THREE.SRGBColorSpace; return tex; };
const texCache = new Map();
export function spriteTex(canvas) {
  if (!texCache.has(canvas)) texCache.set(canvas, nearest(new THREE.CanvasTexture(canvas)));
  return texCache.get(canvas);
}

// view blend: 0 = HD-2D (low near walls, bright, light fog), 1 = first person (full walls, darker, thick fog)
const HD = { ambient: 1.0, fog: 0.022, mote: 0.05 }, FP = { ambient: 0.32, fog: 0.085, mote: 0.012 };
// outdoors: moonlit, a thinner violet mist so the castle looms out of it
const OUT_HD = { ambient: 0.9, fog: 0.014 }, OUT_FP = { ambient: 0.6, fog: 0.027 };
// deep in the lost wood: fog so thick that every spot looks like every other (that's how the loop hides its seams)
const LOST_FP_FOG = 0.15, LOST_HD_FOG = 0.02, FOG_LOST = new (THREE.Color)(0x3b3156); // a pale violet haze: trunks loom out of it dark
const FOG_IN = new (THREE.Color)(0x0e0a16), FOG_OUT = new (THREE.Color)(0x181330), SKY_IN = new (THREE.Color)(0x9a84c8), SKY_OUT = new (THREE.Color)(0x8a86c8);
const TORCH_LIGHTS = 10, SHOT_LIGHTS = 4, ITEM_LIGHTS = 3;

export function buildWorld(s, { wallH = 3.6, torchLight = 5.5, cutLow = 0.45 } = {}) {
  const TORCH_Y = 1.45; // torches hang at a fixed height however tall the walls are
  const HD_WALL = 2.0;  // in HD-2D every wall sinks to this height (near walls lower still) so the camera can see in
  const m = s.m;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAL["1"]);
  scene.fog = new THREE.FogExp2(0x0e0a16, HD.fog);
  const hemi = new THREE.HemisphereLight(0x9a84c8, 0x2a1f3d, HD.ambient);
  scene.add(hemi);
  const cell = (x, y) => m.cells[y]?.[x];
  const isWall = (x, y) => "#TS".includes(cell(x, y) ?? "#");
  const open = (x, y) => { const c = cell(x, y); return c !== undefined && !"#TSb^O".includes(c); };
  const ext = (x, y) => x === m.ox && isWall(x, y); // the castle's outer west wall: always full height

  // ---- floor: one plane with the whole map's flagstones and carpets baked in
  const fc = document.createElement("canvas"); fc.width = m.w * 16; fc.height = m.h * 16;
  const fg = fc.getContext("2d");
  const rug = (x, y) => cell(x, y) === "r";
  const OUT_TILE = { ",": "grass", t: "grass", "+": "grass", f: "grass", L: "grass", "=": "path", "^": "forest", O: "tower", w: "forest", k: "forest" };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const seed = x * 31 + y * 17;
    const out = OUT_TILE[cell(x, y)];
    fg.drawImage(out ? outdoorTile(out, "wk".includes(cell(x, y)) ? 5 : seed) : rug(x, y) ? rugTile(seed, { n: !rug(x, y - 1), s: !rug(x, y + 1), w: !rug(x - 1, y), e: !rug(x + 1, y) }) : floorTile(seed), x * 16, y * 16);
  }
  const floorTex = nearest(new THREE.CanvasTexture(fc)); floorTex.anisotropy = 8;
  const floorBump = new THREE.CanvasTexture(fc); floorBump.colorSpace = THREE.NoColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshLambertMaterial({ map: floorTex, bumpMap: floorBump, bumpScale: 1.2 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(m.w / 2, 0, m.h / 2);
  scene.add(floor);

  // ---- walls and shelves (only the ones that touch an open cell); side UVs repeat the tile up the wall
  const boxGeo = (h) => {
    const geo = new THREE.BoxGeometry(1, h, 1), uv = geo.attributes.uv;
    for (let f = 0; f < 6; f++) if (f !== 2 && f !== 3) for (let i = 0; i < 4; i++) uv.setY(f * 4 + i, uv.getY(f * 4 + i) * h);
    return geo;
  };
  const wallGeo = boxGeo(wallH), shelfGeo = boxGeo(1.5);
  const rep = (c) => { const t = nearest(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  // carved stone: a detailed colour texture plus a height map, so light catches the stone faces and the mortar sits in shadow
  const stones = [0, 1, 2, 3].map((i) => stoneWall(i * 97 + 11, { mossy: i === 2 ? 0.3 : 0.1 }));
  const faceTexes = stones.map((st) => rep(st.color));
  const bumpTexes = stones.map((st) => { const t = new THREE.CanvasTexture(st.height); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; return t; });
  const stoneMat = (i) => new THREE.MeshLambertMaterial({ map: faceTexes[i], bumpMap: bumpTexes[i], bumpScale: 2.2 });
  const topMat = new THREE.MeshLambertMaterial({ map: nearest(new THREE.CanvasTexture(wallTop(5))) });
  const wallMats = faceTexes.map((t, i) => { const side = stoneMat(i); return [side, side, topMat, topMat, side, side]; });
  const shelfMats = [0, 1, 2].map((i) => { const side = new THREE.MeshLambertMaterial({ map: rep(shelfTile(i * 41)) }); return [side, side, topMat, topMat, side, side]; });
  // walls and shelves are drawn as instanced batches (one draw per material) to keep the frame cheap
  const wallSlots = [[], [], [], []], shelfSlots = [[], [], []];
  const secretWalls = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const c = cell(x, y);
    if (c === "b") { shelfSlots[(x + y) % 3].push({ x, y }); continue; }
    if (!isWall(x, y)) continue;
    if (!ext(x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => open(x + dx, y + dy) || cell(x + dx, y + dy) === "b")) continue;
    if (c === "S") { const w = new THREE.Mesh(wallGeo, wallMats[(x * 7 + y * 3) % 4]); w.position.set(x + 0.5, wallH / 2, y + 0.5); scene.add(w); secretWalls.push({ w, sec: s.secrets[`${x},${y}`], low: open(x, y - 1) }); continue; }
    // cutaway: in HD-2D, walls with an open cell to the north sink into the floor so the camera can see into the room
    const behind = Math.max(0, ...[[0, 1], [1, 0], [-1, 0]].map(([dx, dy]) => { const st = structAt(s, x + dx + 0.5, y + dy + 0.5); return st ? st.h || st.to || 0 : 0; }));
    wallSlots[(x * 7 + y * 3) % 4].push({ x, y, ext: ext(x, y), low: c !== "T" && open(x, y - 1) && !behind, minTop: behind ? behind + 0.8 : 0 });
  }
  const M4 = new THREE.Matrix4();
  const batch = (geo, mat, slots, yOf) => {
    if (!slots.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, slots.length);
    slots.forEach((sl, i) => im.setMatrixAt(i, M4.makeTranslation(sl.x + 0.5, yOf(sl), sl.y + 0.5)));
    im.computeBoundingSphere(); scene.add(im);
    return im;
  };
  const wallBatches = wallSlots.map((slots, i) => ({ slots, im: batch(wallGeo, wallMats[i], slots, () => wallH / 2) }));
  shelfSlots.forEach((slots, i) => batch(shelfGeo, shelfMats[i], slots, () => 0.75));
  // sink walls into the floor for HD-2D (f = 0) and raise them to full height for first person (f = 1)
  const sinkFor = (top, f) => -(wallH - top) * (1 - f);
  const lowWalls = { set(f) {
    for (const { slots, im } of wallBatches) {
      if (!im) continue;
      slots.forEach((sl, i) => im.setMatrixAt(i, M4.makeTranslation(sl.x + 0.5, wallH / 2 + sinkFor(sl.ext && extFull ? wallH : Math.max(sl.low ? cutLow : HD_WALL, sl.minTop), f), sl.y + 0.5)));
      im.instanceMatrix.needsUpdate = true;
    }
    if (pillarIm) { pillarSpots.forEach((sl, i) => pillarIm.setMatrixAt(i, M4.makeTranslation(sl.x + 0.5, wallH / 2 + sinkFor(HD_WALL, f), sl.y + 0.5))); pillarIm.instanceMatrix.needsUpdate = true; }
    if (capIm) { capSpots.forEach((sl, i) => capIm.setMatrixAt(i, M4.makeTranslation(sl.x + 0.5, sl.yy > 1 ? sl.yy + sinkFor(HD_WALL, f) : sl.yy, sl.y + 0.5))); capIm.instanceMatrix.needsUpdate = true; }
    doorSink = sinkFor(HD_WALL, f);
  } };
  let pillarIm = null, capIm = null, doorSink = 0;
  // the castle's outer wall stands full height while you're outside (it's the castle front), and cuts away like the rest once you're in
  let extFull = s.p.x < m.ox;

  // ---- contact shadows: a soft dark band where each wall meets the floor and the ceiling (first person only)
  const shadowFaces = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (!"#T".includes(cell(x, y) ?? "")) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (open(x + dx, y + dy) && !s.struct[`${x + dx},${y + dy}`]) shadowFaces.push([x, y, dx, dy]);
  }
  const csTex = new THREE.CanvasTexture(contactShadow());
  const csMat = new THREE.MeshBasicMaterial({ map: csTex, transparent: true, depthWrite: false, fog: false });
  const csGeo = new THREE.PlaneGeometry(1, 0.9);
  const contact = new THREE.InstancedMesh(csGeo, csMat, shadowFaces.length * 2);
  { const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3();
    shadowFaces.forEach(([x, y, dx, dy], i) => {
      q.setFromAxisAngle(up, Math.atan2(dx, dy));
      pos.set(x + 0.5 + dx * 0.502, 0.45, y + 0.5 + dy * 0.502); sc.set(1, 1, 1);
      contact.setMatrixAt(i * 2, M4.compose(pos, q, sc));
      pos.y = wallH - 0.45; sc.set(1, x + dx < m.ox || "wk".includes(cell(x + dx, y + dy)) ? 0 : -1, 1); // the same band, upside down, under the ceiling (none outdoors)
      contact.setMatrixAt(i * 2 + 1, M4.compose(pos, q, sc));
    }); }
  contact.visible = false; scene.add(contact);

  // ---- ceiling: dark stone vaults, only drawn in first person (the overhead views look in from above)
  const ceilC = document.createElement("canvas"); ceilC.width = ceilC.height = 32;
  { const g = ceilC.getContext("2d");
    for (const [ox, oy] of [[0, 0], [16, 0], [0, 16], [16, 16]]) g.drawImage(wallTop(ox * 3 + oy), ox, oy);
    g.fillStyle = PAL["1"]; g.fillRect(0, 0, 32, 3); g.fillRect(0, 0, 3, 32); // beams
    g.fillStyle = PAL["5"]; g.fillRect(0, 3, 32, 1); g.fillRect(3, 0, 1, 32); }
  const ceilTex = nearest(new THREE.CanvasTexture(ceilC)); ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping; ceilTex.repeat.set(m.w / 2, m.h / 2);
  // outdoors there's sky instead: an alpha map cuts the ceiling away west of the castle wall
  const ceilAlpha = document.createElement("canvas"); ceilAlpha.width = m.w; ceilAlpha.height = m.h;
  { const g = ceilAlpha.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, m.w, m.h); g.fillStyle = "#fff";
    for (let y = 0; y < m.h; y++) for (let x = m.ox; x < m.w; x++) if (!"wk".includes(cell(x, y))) g.fillRect(x, y, 1, 1); } // only over the castle
  const ceilAlphaTex = new THREE.CanvasTexture(ceilAlpha); ceilAlphaTex.magFilter = ceilAlphaTex.minFilter = THREE.NearestFilter; ceilAlphaTex.flipY = false;
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshLambertMaterial({ map: ceilTex, alphaMap: ceilAlphaTex, alphaTest: 0.5 }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(m.w / 2, wallH, m.h / 2); ceiling.visible = false;
  scene.add(ceiling);

  // ---- pillars, slime, torches
  const pillarMat = stoneMat(1);
  const pillarGeo = new THREE.CylinderGeometry(0.28, 0.32, wallH, 10);
  pillarGeo.attributes.uv.array.forEach((v, i, a) => { a[i] = i % 2 ? v * wallH : v * 2; });
  const capGeo = new THREE.BoxGeometry(0.8, 0.18, 0.8);
  const capMat = new THREE.MeshLambertMaterial({ color: 0x5e5e6e });
  const slimes = [];
  // frozen slime: pale cracked ice laid over the pit
  const iceTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 16; const g = c.getContext("2d");
    g.fillStyle = PAL["7"]; g.fillRect(0, 0, 16, 16); g.fillStyle = PAL["8"]; for (const [x, y, w, h] of [[1, 1, 6, 1], [9, 3, 5, 1], [2, 9, 4, 1], [10, 12, 4, 1], [6, 6, 1, 1], [13, 7, 1, 1]]) g.fillRect(x, y, w, h);
    g.fillStyle = PAL["4"]; for (const [x, y, w, h] of [[7, 0, 1, 5], [7, 5, 4, 1], [11, 5, 1, 5], [3, 11, 4, 1], [3, 11, 1, 5], [0, 7, 5, 1]]) g.fillRect(x, y, w, h);
    return nearest(new THREE.CanvasTexture(c)); })();
  const iceMat = new THREE.MeshLambertMaterial({ map: iceTex, transparent: true, opacity: 0.9, emissive: 0x1a1830 });
  const flameMats = [0, 1, 2].map((f) => {
    const c = document.createElement("canvas"); c.width = c.height = 8; const g = c.getContext("2d");
    const P = (ch, x, y, w = 1, h = 1) => { g.fillStyle = PAL[ch]; g.fillRect(x, y, w, h); };
    P("a", 2, 3 - (f === 1), 4, 5); P("9", 3, 2 - f % 2, 2, 5); P("8", 3, 5, 2, 2); P("a", 1 + f, 1, 1, 1);
    return new THREE.SpriteMaterial({ map: spriteTex(c), fog: false });
  });
  const lampMats = flameMats.map((mt) => { const c = mt.clone(); c.fog = true; return c; });
  const flames = [], torchSpots = [], pillarSpots = [], capSpots = [], sconceSpots = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const c = cell(x, y);
    if (c === "|") {
      pillarSpots.push({ x, y });
      for (const yy of [0.09, wallH - 0.09]) capSpots.push({ x, y, yy });
    } else if (c === "~") {
      const tex = nearest(new THREE.CanvasTexture(slimeTile(0, x * 7 + y * 13)));
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex }));
      pl.rotation.x = -Math.PI / 2; pl.position.set(x + 0.5, 0.012, y + 0.5);
      const ice = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02), iceMat.clone()); ice.rotation.x = -Math.PI / 2; ice.rotation.z = ((x * 3 + y) % 4) * Math.PI / 2;
      ice.position.set(x + 0.5, 0.022, y + 0.5); ice.visible = false; scene.add(ice);
      scene.add(pl); slimes.push({ tex, x, y, ice, key: `${x},${y}` });
    } else if (c === "T") {
      const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => open(x + dx, y + dy));
      for (const [dx, dy] of faces) {
        sconceSpots.push({ x: x + dx * 0.56, y: y + dy * 0.56 });
        const fl = new THREE.Sprite(flameMats[0]); fl.scale.set(0.42, 0.42, 1);
        fl.position.set(x + 0.5 + dx * 0.58, TORCH_Y + 0.22, y + 0.5 + dy * 0.58); scene.add(fl);
        flames.push({ fl, ph: Math.random() * 10, key: `${x},${y}` });
      }
      if (faces.length) { const [dx, dy] = faces[0]; torchSpots.push({ x: x + 0.5 + dx * 0.9, y: TORCH_Y + 0.25, z: y + 0.5 + dy * 0.9, ph: Math.random() * 10, key: `${x},${y}` }); }
    } else if (c === "L") { // a lamp post on the road: a green flame in an iron cage
      const fl = new THREE.Sprite(lampMats[0]); fl.scale.set(0.42, 0.42, 1); fl.position.set(x + 0.5, 2.48, y + 0.5); scene.add(fl);
      flames.push({ fl, ph: Math.random() * 10, key: `${x},${y}`, mats: lampMats });
      torchSpots.push({ x: x + 0.5, y: 2.5, z: y + 0.5, ph: Math.random() * 10, key: `${x},${y}` });
    }
  }
  pillarIm = batch(pillarGeo, pillarMat, pillarSpots, () => wallH / 2);
  capIm = batch(capGeo, capMat, capSpots, (sl) => sl.yy);
  batch(new THREE.BoxGeometry(0.16, 0.12, 0.16), capMat, sconceSpots, () => TORCH_Y);

  // ---- raised structures: ledges and the balcony (stone blocks), stepped stairs, and illusory bridges
  const topTex = nearest(new THREE.CanvasTexture(floorTile(77)));
  const blockTopMat = new THREE.MeshLambertMaterial({ map: topTex });
  const blockGeos = new Map();
  const blockGeo = (h) => { if (!blockGeos.has(h)) blockGeos.set(h, boxGeo(h)); return blockGeos.get(h); };
  const bridges = [];
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x39ff6a, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, wireframe: true });
  const deckMat = new THREE.MeshLambertMaterial({ map: rep(wallFace(311)) });
  for (const [k, st] of Object.entries(s.struct)) {
    const [x, y] = k.split(",").map(Number);
    if (st.kind === "block") {
      const side = stoneMat((x + y) % 4);
      const b = new THREE.Mesh(blockGeo(st.h), [side, side, blockTopMat, blockTopMat, side, side]);
      b.position.set(x + 0.5, st.h / 2, y + 0.5); scene.add(b);
    } else if (st.kind === "stair") {
      // four steps per cell, rising toward the stair's high end (north)
      for (let i = 0; i < 4; i++) {
        const y0 = y + 1 - i * 0.25, top = surfaces(s, x + 0.5, y0 - 0.125)[0];
        const step = new THREE.Mesh(new THREE.BoxGeometry(1, top, 0.25), stoneMat(1));
        step.position.set(x + 0.5, top / 2, y0 - 0.125); scene.add(step);
        const tread = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.05, 0.27), capMat); tread.position.set(x + 0.5, top, y0 - 0.125); scene.add(tread);
      }
    } else if (st.kind === "bridge") {
      // the real deck (pieces slide together when the illusion lines up) and a faint shimmer where it would be
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1, 0.22, 1), deckMat);
      const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 0.22, 1), ghostMat);
      deck.position.set(x + 0.5, st.h - 0.11, y + 0.5); ghost.position.copy(deck.position);
      scene.add(deck, ghost);
      bridges.push({ st, deck, ghost, x, y, seed: (x * 13 + y * 7) % 5, a: 0 });
    }
  }
  // gargoyle perches get a stone cap
  const angDiff = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  function tickBridges(dt, camYaw) {
    for (const b of bridges) {
      // how lined-up the illusion is right now (HD-2D bridges also care about the camera angle)
      let want = 0;
      if (b.st.view === "hd") want = (1 - view) * Math.max(0, 1 - angDiff(camYaw, b.st.yaw) / 0.6);
      if (b.st.raisedT > 0) want = 1; // lifted by Levitate
      b.a += (want - b.a) * Math.min(1, dt * 8);
      const k = b.a, off = 1 - k;
      b.deck.visible = k > 0.02;
      b.deck.position.set(b.x + 0.5 + Math.sin(b.seed * 2.1) * off * 1.6, b.st.h - 0.11 - off * (1.2 + b.seed * 0.3), b.y + 0.5 + Math.cos(b.seed * 1.7) * off * 1.2);
      b.deck.rotation.set(off * (b.seed - 2) * 0.4, off * b.seed * 0.5, off * 0.3);
      b.deck.scale.setScalar(0.4 + 0.6 * k);
      if (b.st.raisedT > 0) { // floating: a gentle bob, trembling when it's about to drop
        const now = performance.now() / 1000, tremble = b.st.raisedT < 1.5 ? (Math.random() - 0.5) * 0.06 : 0;
        b.deck.position.y += Math.sin(now * 3 + b.seed) * 0.025 + tremble; b.deck.position.x += tremble;
        if (Math.random() < 0.15) burst(b.x + Math.random(), b.y + Math.random(), 1, ["9", "4"], b.st.h - 0.2, 0.3, 0.05);
      }
      b.ghost.visible = k < 0.9;
      b.ghost.material.opacity = 0.08 + 0.06 * Math.sin(performance.now() / 300);
    }
  }

  const outdoors = m.ox > 0 ? buildOutdoors(scene, s, { wallH, stoneMat, boxGeo }) : null; // the deeper floors have no outdoors
  let outK = m.ox > 0 ? 1 : 0, lostK = 0; // how far outside you are (0 indoors, 1 out under the sky); how deep in the lost wood (smoothed)
  const selfLight = new THREE.PointLight(0xc8ffd8, 1, 3.2, 1.3); scene.add(selfLight);
  // Ember Cloak: flames circling you
  // your own flames (staff flame, ember cloak, wisps) burn in your colour
  const myFlameCanvas = (f) => { const c = document.createElement("canvas"); c.width = c.height = 8; const g = c.getContext("2d"); const P = (ch, x, y, w = 1, h = 1) => { g.fillStyle = PAL[ch]; g.fillRect(x, y, w, h); }; P("U", 2, 3 - (f === 1), 4, 5); P("S", 3, 2 - f % 2, 2, 5); P("8", 3, 5, 2, 2); P("U", 1 + f, 1, 1, 1); return c; };
  const myFlameMats = [0, 1, 2].map((f) => new THREE.SpriteMaterial({ map: nearest(new THREE.CanvasTexture(myFlameCanvas(f))), fog: false }));
  const cloakFlames = [0, 1, 2, 3].map(() => { const f = new THREE.Sprite(myFlameMats[0]); f.scale.set(0.34, 0.34, 1); f.visible = false; scene.add(f); return f; });
  // wisps (floating flames from the Fire + Levitate weave) and the ward bubble
  const wispLights = [0, 1].map(() => { const L = new THREE.PointLight(0x39ff6a, 0, 6, 1.3); scene.add(L); return L; });
  const wispSprites = [];
  const wardBubble = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9a86c4, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  wardBubble.visible = false; scene.add(wardBubble);
  const staffFlame = new THREE.Sprite(flameMats[0]); staffFlame.scale.set(0.36, 0.36, 1); staffFlame.visible = false; scene.add(staffFlame);
  // a fixed pool of torch lights, moved to the torches nearest the camera each frame (keeps the shader cheap)
  const torchLights = Array.from({ length: TORCH_LIGHTS }, () => { const L = new THREE.PointLight(0x39ff6a, 0, 7, 1.2); scene.add(L); return L; });
  const shotLights = Array.from({ length: SHOT_LIGHTS }, () => { const L = new THREE.PointLight(0x39ff6a, 0, 4, 1.4); scene.add(L); return L; });
  const itemLights = Array.from({ length: ITEM_LIGHTS }, () => { const L = new THREE.PointLight(0x39ff6a, 0, 2.6, 2); scene.add(L); return L; });

  // ---- doors: the iron door sinks into the floor; the portcullis rises
  const doors = [];
  const doorMat = new THREE.MeshLambertMaterial({ map: nearest(new THREE.CanvasTexture(doorTile(false))) });
  const barMat = new THREE.MeshLambertMaterial({ color: 0x5e5e6e });
  for (const d of Object.values(s.doors)) {
    const alongZ = isWall(d.x, d.y - 1) && isWall(d.x, d.y + 1);
    let mesh;
    if (d.kind === "D") mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH, 1), doorMat);
    else {
      mesh = new THREE.Group();
      for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, wallH, 0.07), barMat); b.position.x = -0.42 + i * 0.168; mesh.add(b); }
      for (const yy of [-0.5, 0.3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.06), barMat); b.position.y = yy; mesh.add(b); }
    }
    mesh.position.set(d.x + 0.5, wallH / 2, d.y + 0.5);
    mesh.rotation.y = d.kind === "D" ? (alongZ ? 0 : Math.PI / 2) : (alongZ ? Math.PI / 2 : 0);
    scene.add(mesh);
    doors.push({ d, mesh });
  }

  // ---- stairs out
  const ex = m.exit;
  const exTex = nearest(new THREE.CanvasTexture(exitTile(0)));
  const exitPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: exTex }));
  exitPlane.rotation.x = -Math.PI / 2; exitPlane.position.set(ex.x + 0.5, surfaces(s, ex.x + 0.5, ex.y + 0.5)[0] + 0.013, ex.y + 0.5); scene.add(exitPlane);
  const exitLight = new THREE.PointLight(0x39ff6a, 3, 4, 1.5); exitLight.position.set(ex.x + 0.5, 0.6, ex.y + 0.5); scene.add(exitLight);

  // ---- a rune on each cracked wall: only drawn in first person
  const runeC = document.createElement("canvas"); runeC.width = runeC.height = 16;
  { const g = runeC.getContext("2d"); g.fillStyle = PAL["9"]; for (const [x, y, w, h] of [[7, 2, 2, 12], [4, 4, 8, 2], [3, 9, 2, 4], [11, 9, 2, 4], [5, 12, 6, 1], [2, 1, 1, 3], [13, 1, 1, 3]]) g.fillRect(x, y, w, h); }
  const runeMat = new THREE.MeshBasicMaterial({ map: spriteTex(runeC), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const runes = [];
  for (const sec of Object.values(s.secrets)) {
    const f = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => "r.".includes(cell(sec.x + dx, sec.y + dy) ?? "#"));
    if (!f) continue;
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), runeMat);
    r.position.set(sec.x + 0.5 + f[0] * 0.505, 1.0, sec.y + 0.5 + f[1] * 0.505); r.rotation.y = Math.atan2(f[0], f[1]); scene.add(r);
    runes.push({ r, sec });
  }

  // ---- drifting motes
  const N = 420, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const green = new THREE.Color(PAL["9"]), lilac = new THREE.Color(PAL["4"]);
  for (let i = 0; i < N; i++) { pos.set([Math.random() * m.w, Math.random() * Math.min(wallH, 2.6), Math.random() * m.h], i * 3); (Math.random() < 0.45 ? green : lilac).toArray(col, i * 3); }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  mg.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: HD.mote, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(motes);

  // ---- billboards: lit sprites with a blob shadow, made on demand and kept per thing
  const shadowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(0,0,0,.6)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const planeGeo = new THREE.PlaneGeometry(1, 1), shadowGeo = new THREE.PlaneGeometry(1, 0.5);
  function billboard(size = 1, shadow = true) {
    const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x000000 });
    const mesh = new THREE.Mesh(planeGeo, mat); mesh.scale.set(size, size, 1);
    const sh = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set(size * 0.7, size * 0.7, 1); sh.visible = shadow;
    scene.add(mesh, sh);
    return {
      mesh, sh, size,
      set(canvasOrTex, x, y, lift, yaw) {
        mat.map = canvasOrTex.isTexture ? canvasOrTex : spriteTex(canvasOrTex);
        mesh.position.set(x, size / 2 + lift, y); mesh.rotation.y = yaw;
        sh.position.set(x, 0.015, y);
      },
      flash(on, hex = 0x39ff6a) { mat.emissive.setHex(on ? hex : 0x000000); },
      hide(h) { mesh.visible = !h; sh.visible = !h && shadow; },
      dispose() { scene.remove(mesh, sh); mat.dispose(); },
    };
  }
  const bbs = new Map(); // thing -> billboard
  const dblKeys = [{}, {}, {}];
  const bbFor = (thing, size, shadow) => { let b = bbs.get(thing); if (!b) { b = billboard(size, shadow); bbs.set(thing, b); } return b; };

  // spider silk
  const threadMat = new THREE.MeshBasicMaterial({ color: 0xbcbcc8, transparent: true, opacity: 0.55 });
  const threads = new Map();
  const threadFor = (e) => { let m = threads.get(e); if (!m) { m = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1, 0.018), threadMat); scene.add(m); threads.set(e, m); } return m; };
  // cobwebs strung across the upper corners of rooms (first person only, like the ceiling)
  const webTex = (() => { const c = document.createElement("canvas"); c.width = 32; c.height = 16; const g = c.getContext("2d"); g.strokeStyle = "rgba(216,216,224,.8)";
    for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI; g.beginPath(); g.moveTo(16, 0); g.lineTo(16 - Math.cos(a) * 18, Math.sin(a) * 18); g.stroke(); }
    for (const r of [4, 8, 12]) { g.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, rr = r + Math.sin(i * 2.1) * 0.8; const x = 16 - Math.cos(a) * rr, y = Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const webMat = new THREE.MeshBasicMaterial({ map: webTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.7 });
  const webs = new THREE.Group(); scene.add(webs); webs.visible = false;
  for (const wb of s.webs || []) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), webMat);
    pl.position.set(wb.x + 0.5 + wb.sx * 0.3, wallH - 0.3, wb.y + 0.5 + wb.sy * 0.3);
    pl.lookAt(wb.x + 0.5 - wb.sx, wallH - 0.3, wb.y + 0.5 - wb.sy); // face into the room
    webs.add(pl);
  }
  // danger rings on the floor while an enemy winds up a strike (radius = its reach)
  const ringGeo = new THREE.RingGeometry(0.92, 1, 48);
  const rings = new Map();
  const ringFor = (e) => {
    let r = rings.get(e);
    if (!r) { r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x39ff6a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; scene.add(r); rings.set(e, r); }
    return r;
  };

  // ---- the dragon: body sprite, neck segment sprites, head sprite, a green light in its mouth
  const DRAGON_H = 3.2, DRAGON_W = DRAGON_H * BODY_W / BODY_H;
  let dragon = null;
  function dragonParts() {
    if (dragon) return dragon;
    const mk = (w, h) => { const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x000000 }); mat.userData.dragon = true; const m = new THREE.Mesh(planeGeo, mat); m.scale.set(w, h, 1); scene.add(m); return m; };
    const body = mk(DRAGON_W, DRAGON_H);
    const neck = Array.from({ length: 10 }, (_, i) => mk(1, 1));
    const head = mk(1.8, 1.8 * 36 / 48);
    const sh = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.scale.set(3.2, 3.2, 1); scene.add(sh);
    const mouth = new THREE.PointLight(0x39ff6a, 0, 4, 1.5); scene.add(mouth);
    dragon = { body, neck, head, sh, mouth, all: [body, ...neck, head, sh] };
    return dragon;
  }
  const camRight = new THREE.Vector3(), camFwd = new THREE.Vector3();
  function drawDragon(e, t) {
    const D = dragonParts();
    for (const m of D.all) m.visible = e.alive;
    if (!e.alive) { D.mouth.intensity = 0; return; }
    camRight.setFromMatrixColumn(cameraRef.matrixWorld, 0); camRight.y = 0; camRight.normalize();
    camFwd.set(-camRight.z, 0, camRight.x); // forward on the floor plane (away from the camera)
    const yaw = Math.atan2(-camFwd.x, -camFwd.z);
    const bx = Math.cos(e.bodyAng), bz = Math.sin(e.bodyAng);
    const sideDot = bx * camRight.x + bz * camRight.z, towardCam = bx * camFwd.x + bz * camFwd.z < 0;
    const faceRight = sideDot >= 0, bodyView = Math.abs(sideDot) > 0.55 ? "side" : towardCam ? "front" : "back";
    const walking = e.state === "walk" && Math.hypot(e.x - (e._lx ?? e.x), e.y - (e._ly ?? e.y)) > 0.0005;
    e._lx = e.x; e._ly = e.y;
    e._wf = (e._wf || 0) + (walking ? 0.12 : 0);
    const hurt = e.hurt > 0 && Math.floor(e.hurt * 30) % 2;
    // body: place it so its neck socket sits on the first neck segment
    const side = bodyView === "side", sock = side ? NECK_SOCKET : SOCKET_FRONT;
    const sockX = (sock[0] / BODY_W - 0.5) * DRAGON_W * (side && !faceRight ? -1 : 1);
    const n0 = e.neck[0], wf = Math.floor(e._wf) % 4;
    const bodyCv = side ? flipCanvas(dragonBody(wf, !!hurt), !faceRight) : dragonBodyFacing(bodyView, wf, !!hurt);
    D.body.material.map = spriteTex(bodyCv);
    // in front view the body sits behind the neck base; from behind, in front of it
    const back = side ? 0 : (bodyView === "front" ? 0.45 : -0.45);
    D.body.position.set(n0.x - camRight.x * sockX + camFwd.x * back, DRAGON_H / 2, n0.y - camRight.z * sockX + camFwd.z * back);
    D.body.rotation.y = yaw;
    D.sh.position.set(e.x, 0.016, e.y);
    // neck: rises from the shoulder to the head, thinning as it goes
    const sockH = (1 - sock[1] / BODY_H) * DRAGON_H;
    // a touch of self-light so the dragon reads in the gloom
    for (const m of D.all) if (m.material.userData.dragon) { m.material.emissiveMap = m.material.map; m.material.emissive.setHex(hurt ? 0x888888 : 0x303030); }
    e.neck.forEach((n, i) => {
      if (i === 0 || i >= D.neck.length) { if (i === 0) D.neck[0].visible = false; return; } // the head sits on the last point
      const k = i / 10, m = D.neck[i];
      const size = 0.95 - k * 0.4;
      m.scale.set(size, size, 1);
      m.material.map = spriteTex(neckSegment(i, !!hurt));
      m.position.set(n.x, sockH + (e.headH - sockH) * k + Math.sin(k * Math.PI) * 0.35 - size * 0.1, n.y);
      m.rotation.y = yaw;
      m.renderOrder = i;
    });
    // head: side, front or back, depending on where it looks relative to the camera
    const hx = Math.cos(e.headAng), hz = Math.sin(e.headAng);
    const dr = hx * camRight.x + hz * camRight.z, df = hx * camFwd.x + hz * camFwd.z;
    const view = Math.abs(dr) > 0.45 ? "side" : df < 0 ? "front" : "back";
    const open = e.mouth > 0.5 || e.state === "bite" || e.state === "breath" ? 1 : 0;
    const hc = dragonHead(view, open, !!hurt);
    D.head.material.map = spriteTex(view === "side" && dr < 0 ? flipCanvas(hc, true) : hc);
    D.head.position.set(e.head.x, e.headH + 0.1, e.head.y);
    D.head.rotation.y = yaw;
    D.mouth.position.set(e.head.x + hx * 1.0, e.headH - 0.3, e.head.y + hz * 1.0);
    D.mouth.intensity = (e.state === "rear" || e.state === "breath" || e.state === "coil") ? (view > 0.5 ? 1.4 : 3) + Math.sin(t * 30) * 0.4 : 0.3;
  }
  const flipCache = new Map();
  function flipCanvas(cv, flip) {
    if (!flip) return cv;
    let f = flipCache.get(cv);
    if (!f) { f = document.createElement("canvas"); f.width = cv.width; f.height = cv.height; const g = f.getContext("2d"); g.translate(cv.width, 0); g.scale(-1, 1); g.drawImage(cv, 0, 0); flipCache.set(cv, f); }
    return f;
  }
  let cameraRef = null;
  const perchSink = () => 0;

  // glowing fireball sprites
  const fireSpriteMats = [0, 1].map((f) => new THREE.SpriteMaterial({ map: spriteTex(sprite("fire", f)), fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  const myFireMats = [0, 1].map((f) => new THREE.SpriteMaterial({ map: nearest(new THREE.CanvasTexture(sprite("pfire", f))), fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  const fireSprites = new Map();
  const iceSpriteMats = [0, 1].map((f) => new THREE.SpriteMaterial({ map: spriteTex(sprite("ice", f)), fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  const liftSpriteMats = [0, 1].map((f) => new THREE.SpriteMaterial({ map: spriteTex(sprite("liftorb", f)), fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  const SHOT_COLOR = { ice: 0xc8c0ff, lift: 0x9a86c4 };

  // ---- particles: little squares that fly and fall
  const puffGeo = new THREE.PlaneGeometry(1, 1);
  const puffMats = Object.fromEntries(Object.entries(PAL).map(([k, c]) => [k, new THREE.MeshBasicMaterial({ color: c, fog: false, side: THREE.DoubleSide })]));
  let parts = [];
  function burst(x, z, n, colors = ["9", "a", "4", "8"], y = 0.6, speed = 1, size = 0.08) {
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(puffGeo, puffMats[colors[i % colors.length]]);
      p.scale.setScalar(size * (0.6 + Math.random() * 0.8) * (view > 0.5 ? 0.45 : 1));
      p.position.set(x, y, z); scene.add(p);
      const a = Math.random() * 6.28;
      parts.push({ p, v: new THREE.Vector3(Math.cos(a) * 1.5 * speed, (1 + Math.random() * 2) * speed, Math.sin(a) * 1.5 * speed), life: 0.5 + Math.random() * 0.4 });
    }
  }

  const boltMat = new THREE.MeshBasicMaterial({ color: 0xc8ffd8, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const boltGlowMat = new THREE.MeshBasicMaterial({ color: 0x39ff6a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const boltLight = new THREE.PointLight(0xb8ffcc, 0, 9, 1.2); scene.add(boltLight);
  const segGeo = new THREE.BoxGeometry(1, 1, 1);
  let bolts = [];
  // pts: [[x, z, height], ...] from the staff to each enemy struck
  function bolt(pts) {
    const meshes = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az, ah] = pts[i], [bx, bz, bh] = pts[i + 1];
      // break each leg into jagged pieces
      const n = 7, path = [[ax, ah, az]];
      for (let k = 1; k < n; k++) { const t = k / n, j = 0.22; path.push([ax + (bx - ax) * t + (Math.random() - 0.5) * j, ah + (bh - ah) * t + (Math.random() - 0.5) * j, az + (bz - az) * t + (Math.random() - 0.5) * j]); }
      path.push([bx, bh, bz]);
      for (let k = 0; k < path.length - 1; k++) {
        const a = new THREE.Vector3(...path[k]), b = new THREE.Vector3(...path[k + 1]), len = a.distanceTo(b);
        for (const [mat, w] of [[boltMat, 0.035], [boltGlowMat, 0.11]]) {
          const m = new THREE.Mesh(segGeo, mat); m.scale.set(w, w, len); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); scene.add(m); meshes.push(m);
        }
      }
      burst(bx, bz, 10, ["8", "9", "a"], bh, 1, 0.06);
    }
    const [lx, lz, lh] = pts[pts.length - 1];
    boltLight.position.set(lx, lh + 0.3, lz); boltLight.intensity = 12;
    bolts.push({ meshes, life: 0.22 });
  }

  let view = 0;
  function blend(f) {
    view = f;
    const L = (a, b) => a + (b - a) * f;
    lowWalls.set(f);
    ceiling.visible = f > 0.9;
    webs.visible = f > 0.9;
    contact.visible = f > 0.9;
    motes.material.size = L(HD.mote, FP.mote);
  }

  // ---- every frame: animate the castle and line the sprites up with the game state
  let slimeT = 0;
  const tmp = new THREE.Vector3();
  function tick(t, dt, camera, wizardTex, camYaw) {
    cameraRef = camera;
    const cx = camera.position.x, cz = camera.position.z;
    const faceCam = (x, z) => (view > 0.5 ? Math.atan2(cx - x, cz - z) : camYaw);
    const fp = view > 0.5;
    // outdoors or in: moonlight, violet mist and open sky, or torchlit stone and thick dark
    const outside = s.outdoors ?? m.ox > 0;
    outK += ((outside ? 1 : 0) - outK) * Math.min(1, dt * 3);
    const lostT = Math.max(0, Math.min(1, ((s.depthHere || 0) - 3) / 7));
    lostK += (lostT * lostT * (3 - 2 * lostT) - lostK) * Math.min(1, dt * 2.5);
    const { flash } = outdoors ? outdoors.tick(t, dt, camera, fp, outK, s.p, camYaw, lostK) : { flash: 0 };
    const wantFull = s.p.x < m.ox - 0.2;
    if (wantFull !== extFull) { extFull = wantFull; lowWalls.set(view); }
    const mix = (a, b, k) => a + (b - a) * k;
    scene.fog.density = mix(mix(HD.fog, FP.fog, view), mix(mix(OUT_HD.fog, OUT_FP.fog, view), mix(LOST_HD_FOG, LOST_FP_FOG, view), lostK), outK);
    hemi.intensity = mix(mix(HD.ambient, FP.ambient, view), mix(OUT_HD.ambient, OUT_FP.ambient, view), outK) + flash * 1.4;
    scene.fog.color.copy(FOG_IN).lerp(FOG_OUT, outK).lerp(FOG_LOST, outK * lostK * view); scene.background.copy(scene.fog.color);
    hemi.color.copy(SKY_IN).lerp(SKY_OUT, outK);
    for (const f of flames) { f.fl.visible = s.lit.has(f.key); f.fl.material = (f.mats || flameMats)[Math.floor(t * 9 + f.ph) % 3]; }
    // the lit torches nearest the point the camera is looking at get the real lights (unlit ones stay dark)
    const fx = fp ? cx : s.p.x, fz = fp ? cz : s.p.y;
    const litSpots = torchSpots.filter((ts) => s.lit.has(ts.key));
    litSpots.sort((a, b) => Math.hypot(a.x - fx, a.z - fz) - Math.hypot(b.x - fx, b.z - fz));
    torchLights.forEach((L, i) => {
      const ts = litSpots[i];
      if (!ts) { L.intensity = 0; return; }
      L.position.set(ts.x, ts.y, ts.z);
      L.intensity = torchLight * (0.85 + 0.15 * Math.sin(t * 11 + ts.ph) * Math.sin(t * 7.3 + ts.ph * 2));
    });
    if ((slimeT += dt) > 0.12) {
      slimeT = 0;
      for (const sl of slimes) { sl.tex.image = slimeTile(t, sl.x * 7 + sl.y * 13); sl.tex.needsUpdate = true; }
      for (const sl of slimes) { const left = s.ice[sl.key] || 0; sl.ice.visible = left > 0; if (left > 0) sl.ice.material.opacity = left < 2 ? 0.45 + 0.4 * (Math.floor(t * 8) % 2) : 0.9; }
      exTex.image = exitTile(t); exTex.needsUpdate = true;
    }
    exitLight.intensity = 2.6 + Math.sin(t * 3) * 0.6;
    for (const { d, mesh } of doors) {
      if (d.kind === "D") { d._drop = d.open ? Math.min(wallH - 0.02, (d._drop || 0) + dt * 2.5) : 0; mesh.position.y = wallH / 2 + doorSink - d._drop; }
      else mesh.position.y = wallH / 2 + doorSink + d.t * (wallH - 0.15);
    }
    for (const sw of secretWalls) {
      sw.drop = sw.sec.open ? Math.min(wallH, (sw.drop || 0) + dt * 3) : 0;
      sw.w.position.y = wallH / 2 + (sw.low ? -(wallH - cutLow) * (1 - view) : doorSink) - sw.drop;
    }
    for (const rn of runes) rn.r.visible = !rn.sec.open;
    runeMat.opacity = view >= 1 ? 0.55 + 0.3 * Math.sin(t * 2.5) : 0;
    const mp = motes.geometry.attributes.position;
    for (let i = 0; i < N; i++) { let y = mp.getY(i) + dt * 0.08; if (y > Math.min(wallH, 2.6)) y = 0; mp.setY(i, y); mp.setX(i, mp.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.05); }
    mp.needsUpdate = true;

    tickBridges(dt, camYaw);
    // wisps hover and bob, lighting the room
    while (wispSprites.length < s.wisps.length) { const sp = new THREE.Sprite(myFlameMats[0]); sp.scale.set(0.5, 0.5, 1); scene.add(sp); wispSprites.push(sp); }
    wispSprites.forEach((sp, i) => {
      const w = s.wisps[i];
      sp.visible = !!w;
      if (!w) return;
      const bob = Math.sin(w.t * 2.3 + i) * 0.12, fade = Math.min(1, w.life / 2);
      sp.material = myFlameMats[Math.floor(t * 10 + i) % 3]; sp.position.set(w.x, w.h + bob, w.y); sp.scale.setScalar(0.5 * (0.7 + 0.3 * fade));
      if (Math.random() < 0.3) burst(w.x, w.y, 1, ["9", "a"], w.h + bob, 0.2, 0.04);
    });
    wispLights.forEach((L, i) => { const w = s.wisps[s.wisps.length - 1 - i]; L.intensity = w ? 6 * Math.min(1, w.life / 2) : 0; if (w) L.position.set(w.x, w.h, w.y); });
    // conjured stone, slabs and flame walls
    tickConjured(t, dt);
    wardBubble.visible = s.p.ward > 0 && view < 0.8;
    if (wardBubble.visible) { wardBubble.position.set(s.p.x, s.p.h + 0.75, s.p.y); wardBubble.material.opacity = 0.14 + 0.06 * Math.sin(t * 5) + (s.p.ward > 1 ? 0.06 : 0); }
    // your own light: a faint glow around you, and a bright flame when you hold one up on the staff
    const p = s.p;
    selfLight.position.set(p.x, p.h + 1.2, p.y);
    const blaze = p.torch || p.cloakT > 0;
    selfLight.intensity = (blaze ? 9.5 + Math.sin(t * 17) * 1.0 : 1.3) * (fp && !blaze ? 0.6 : 1);
    selfLight.distance = blaze ? 9 : 3.4;
    selfLight.color.setHex(blaze ? theme.hex : 0xc8ffd8);
    cloakFlames.forEach((f, i) => { f.material = myFlameMats[(Math.floor(t * 10) + i) % 3];
      f.visible = p.cloakT > 0 && !fp;
      if (!f.visible) return;
      const a = t * 4 + i * Math.PI / 2; f.material = flameMats[Math.floor(t * 12 + i) % 3];
      f.position.set(p.x + Math.cos(a) * 0.45, p.h + 0.5 + Math.sin(t * 6 + i) * 0.15, p.y + Math.sin(a) * 0.45);
    });
    if (p.cloakT > 0 && Math.random() < (fp ? 0.15 : 0.5)) burst(p.x + (Math.random() - 0.5) * 0.6, p.y + (Math.random() - 0.5) * 0.6, 1, ["S", "U"], p.h + 0.3, 0.4, 0.05);
    staffFlame.visible = p.torch && !fp;
    if (staffFlame.visible) { staffFlame.material = myFlameMats[Math.floor(t * 12) % 3]; staffFlame.position.set(p.x + Math.cos(camYaw) * 0.45, p.h + 1.55, p.y - Math.sin(camYaw) * 0.45); }

    // the wizard (hidden in first person)
    const me = bbFor(p, 1.65);
    if (!me.mesh.material.userData.lit) { me.mesh.material.userData.lit = true; me.mesh.material.emissiveIntensity = 1; }
    me.mesh.material.emissiveMap = wizardTex; me.mesh.material.emissive.setHex(p.inv > 0 ? 0x666666 : 0x4a4a4a);
    const levK = Math.min(1, p.lev * 2);
    me.set(wizardTex, p.x, p.y, p.h - 0.08 + levK * (0.38 + Math.sin(t * 3) * 0.05), camYaw);
    // other yous (madness): the same wizard, a little wrong
    for (let i = 0; i < 3; i++) {
      const d = s.doubles?.[i], b = bbFor(dblKeys[i], 1.65);
      if (!d) { b.hide(true); continue; }
      b.hide(view > 0.8 && Math.hypot(d.x - p.x, d.y - p.y) < 0.4);
      b.set(wizardTex, d.x, d.y, (d.h || 0) - 0.08, d.kind === "mirror" ? camYaw + Math.PI : camYaw);
      b.flash(true, d.kind === "echo" ? 0x10203a : d.kind === "wander" ? 0x2a0a2a : 0x0a0a14);
    }
    me.sh.position.y = (p.falling ? (topAt(s, p.x, p.y) || 0) : p.h) + 0.015;
    if (p.lev > 0 && Math.random() < 0.4) burst(p.x + (Math.random() - 0.5) * 0.4, p.y + (Math.random() - 0.5) * 0.4, 1, ["9", "4"], 0.15, 0.25, 0.05);
    me.hide(view > 0.8 || (p.inv > 0 && Math.floor(p.inv * 20) % 2));
    me.sh.scale.set(0.75, 0.8, 1);

    // enemies
    for (const e of s.enemies) {
      if (e.type === "dragon") {
        drawDragon(e, t);
        const ring = ringFor(e);
        ring.visible = e.alive && e.state === "coil";
        if (ring.visible) { const k = Math.min(1, Math.max(0, 1 - e.st / 0.6)); ring.scale.setScalar(0.75 * (0.5 + 0.5 * k)); ring.position.set(e.aimX, 0.03, e.aimY); ring.material.opacity = 0.4 + 0.5 * k; }
        continue;
      }
      const size = { hollow: 2.0, skeleton: 1.8, spider: 1.3, slime: e.small ? 0.75 : 1.2, archmage: 2.7 }[e.type] || 1.25;
      const b = bbFor(e, size);
      const thread = e.type === "spider" ? threadFor(e) : null;
      if (!e.alive) { b.hide(true); if (rings.has(e)) rings.get(e).visible = false; if (thread) thread.visible = false; continue; }
      b.hide(false);
      const flip = !fp && e.face < 0, moving = e.state === "walk" || e.state === "leap";
      let cv, lift = 0;
      if (e.type === "hollow") { cv = enemyCanvas("wraith", wraithKey(e), e.t) || hollowSprite(Math.floor(e.t * 5)); lift = 0.12 + Math.sin(e.t * 3) * 0.08; }
      else if (e.type === "skeleton") {
        const heap = e.state === "bones" || (e.state === "rise" && Math.floor(e.st * 14) % 2);
        cv = enemyCanvas("skeleton", skeletonKey(e, e.state === "walk" ? e.t * 1.3 : 0)) || (heap ? skeletonSprite(0, "bones") : skeletonSprite(Math.floor(e.t * 6), e.state === "wind" || e.state === "strike" ? "strike" : "walk"));
        lift = heap ? -0.12 : -0.04;
      } else if (e.type === "spider") {
        cv = spiderSprite(Math.floor(e.t * (moving ? 12 : 3)), e.state === "wind" ? "wind" : e.state === "leap" ? "leap" : "walk");
        lift = -0.1;
        // the silk it hangs by, up to the ceiling
        thread.visible = e.state === "hang" || e.state === "drop";
        if (thread.visible) { const top = wallH - 0.02, bot = (e.h || 0) + size * 0.62; thread.scale.y = Math.max(0.01, top - bot); thread.position.set(e.x, (top + bot) / 2, e.y); }
      } else if (e.type === "slime") {
        const k = e.state === "hop" ? e.hopK || 0 : 0, squash = e.state === "hop" ? Math.sin(k * Math.PI) * 0.9 : -0.5 + Math.sin(e.t * 5) * 0.25;
        cv = slimeSprite(squash, !!e.small); lift = (e.state === "hop" ? Math.sin(k * Math.PI) * 0.4 : 0) - 0.06;
      } else if (e.type === "archmage") {
        { const casting = e.state === "wind" || e.state === "speak" || e.spiral > 0; cv = paintedSquare(casting ? "cast" : "idle", 160) || archmageSprite(Math.floor(e.t * 4), casting ? "cast" : "idle"); } // the painted Morvane once it has loaded
        lift = 0.12 + Math.sin(e.t * 2) * 0.08; // he floats, just off the floor
        if ((e.vis ?? 1) < 1 && Math.random() > (e.vis ?? 1)) { b.hide(true); continue; } // flickering as he blinks away
        b.flash(e.state === "wind" && Math.floor(e.t * 8) % 2 === 0, 0x0b2a12);
        if (Math.random() < 0.25) burst(e.x + (Math.random() - 0.5) * 0.8, e.y + (Math.random() - 0.5) * 0.8, 1, ["9", "a", "3"], 0.2 + Math.random() * 0.4, 0.15, 0.05);
      } else { cv = sprite(e.state === "wind" ? "gargoyle_atk" : "gargoyle", 0); lift = -0.05; }
      const up = (e.liftH || 0) > 0 ? e.liftH + Math.sin(t * 3 + e.x) * 0.06 : 0;
      b.set(flipCanvas(cv, flip), e.x, e.y, lift + (e.h || 0) + up + (e.type === "gargoyle" ? perchSink() : 0), faceCam(e.x, e.y));
      b.sh.position.y = (e.type === "spider" ? e.floorH ?? (e.h || 0) : (e.h || 0)) + (e.type === "gargoyle" ? perchSink() : 0) + 0.016;
      b.sh.scale.setScalar(size * 0.7 * (1 - Math.min(0.6, up * 0.5)));
      if (up > 0.05 && Math.random() < 0.3) burst(e.x + (Math.random() - 0.5) * 0.5, e.y + (Math.random() - 0.5) * 0.5, 1, ["4", "8"], (e.h || 0) + up, 0.2, 0.05);
      if (e.frozen > 0 && Math.random() < 0.08) burst(e.x + (Math.random() - 0.5) * 0.5, e.y + (Math.random() - 0.5) * 0.5, 1, ["8", "7"], (e.h || 0) + 0.3 + Math.random() * 0.8, 0.15, 0.045);
      const ring = ringFor(e);
      ring.visible = e.state === "wind" && e.type !== "archmage";
      if (ring.visible) {
        const reach = e.type === "spider" ? 2.2 : 1.3, k = Math.min(1, Math.max(0, 1 - e.st / 0.45));
        ring.scale.setScalar(reach * (0.6 + 0.4 * k)); ring.position.set(e.x, 0.03, e.y);
        ring.material.opacity = 0.35 + 0.5 * k;
      }
      const windFlash = (e.state === "wind" || e.state === "volley") && Math.floor(t * 16) % 2;
      if (e.frozen > 0) b.flash(true, e.frozen < 0.8 && Math.floor(t * 10) % 2 ? 0x2a2a48 : 0x50508a);
      else b.flash((e.hurt > 0 && Math.floor(e.hurt * 30) % 2) || windFlash, windFlash ? 0x2a6a3a : 0x39ff6a);
    }

    // bats: asleep under the ceiling (seen in first person), or fluttering through the room
    for (const bt of s.bats || []) {
      const bb = bbFor(bt, 0.55, false), roost = bt.state === "roost";
      bb.hide(roost && !fp);
      bb.set(batSprite(Math.floor(t * 14 + bt.x * 3), roost), bt.x, bt.y, Math.min(bt.h, fp ? 9 : 2.6) - 0.28, faceCam(bt.x, bt.y));
    }

    // urns and chests
    for (const pr of Object.values(s.props)) {
      const b = bbFor(pr, 1);
      const name = pr.kind === "urn" ? (pr.broken ? "urn_broken" : "urn") : (pr.open ? "chest_open" : "chest");
      b.set(sprite(name), pr.x + 0.5, pr.y + 0.5, (pr.h || 0) - 0.1, faceCam(pr.x + 0.5, pr.y + 0.5));
      b.sh.position.y = (pr.h || 0) + 0.016;
    }

    // items, with a little light under the important ones
    let il = 0;
    for (const it of s.items) {
      const b = bbFor(it, 0.8);
      if (it.taken) { b.hide(true); continue; }
      b.hide(false);
      const pop = it.pop ?? 1;
      const lift = 0.15 + Math.sin(t * 3 + it.x) * 0.06 + Math.sin(pop * Math.PI) * 0.6;
      b.set(it.type === "staff" ? staffItem() : sprite(it.type), it.x, it.y, lift + (it.h || 0), faceCam(it.x, it.y));
      b.sh.position.y = (it.h || 0) + 0.016;
      if (it.type !== "potion" && il < ITEM_LIGHTS) { const L = itemLights[il++]; L.position.set(it.x, (it.h || 0) + 0.7, it.y); L.intensity = 1.5; }
    }
    for (; il < ITEM_LIGHTS; il++) itemLights[il].intensity = 0;

    // your familiar flutters at your shoulder
    if (s.fam) {
      const f = s.fam, b = bbFor(f, 0.55, false);
      b.hide(false);
      b.set(flipCanvas(sprite("fam", Math.floor(f.t * 8)), f.face < 0), f.x, f.y, f.h - 0.3, faceCam(f.x, f.y));
    }
    for (const [thing, b] of bbs) if (thing.isFam && thing !== s.fam) { b.dispose(); bbs.delete(thing); }

    // shots: fireballs glow and light the walls as they fly; bones tumble
    const live = new Set();
    let sl = 0;
    for (const sh of s.shots) {
      live.add(sh);
      if (sh.kind === "fire" || sh.kind === "flame" || sh.kind === "spit" || sh.kind === "ice" || sh.kind === "lift" || sh.kind === "fam") {
        let spr = fireSprites.get(sh);
        if (!spr) { spr = new THREE.Sprite(fireSpriteMats[0]); fireSprites.set(sh, spr); scene.add(spr); }
        const mats = sh.kind === "ice" ? iceSpriteMats : sh.kind === "lift" ? liftSpriteMats : sh.kind === "fire" || sh.kind === "fam" ? myFireMats : fireSpriteMats;
        spr.material = mats[Math.floor(sh.t * 14) % 2];
        const k = sh.kind === "flame" ? (fp ? 0.22 + sh.t * 0.4 : 0.35 + sh.t * 0.9) : sh.kind === "spit" ? 0.3 : sh.kind === "fam" ? 0.22 : sh.kind === "ice" ? 0.34 : sh.kind === "lift" ? 0.44 + Math.sin(sh.t * 12) * 0.04 : sh.lv > 1 ? 0.55 : 0.38; spr.scale.set(k, k, 1);
        const fy = sh.kind === "flame" ? Math.max(0.35, (s.bossRef?.headH ?? 1.4) - sh.t * 1.4) : sh.h;
        spr.position.set(sh.x, fy, sh.y);
        const near = Math.hypot(sh.x - cx, sh.y - cz);
        spr.visible = !fp || near > (sh.kind === "flame" ? 0.9 : 0.7); // in first person nothing blooms right in your face
        if (sl < SHOT_LIGHTS) { const L = shotLights[sl++]; L.position.set(sh.x, fy + 0.1, sh.y); L.intensity = sh.lv > 1 ? 5 : 3.5; L.color.setHex(SHOT_COLOR[sh.kind] ?? (sh.kind === "fire" || sh.kind === "fam" ? theme.hex : 0x39ff6a)); if (sh.kind === "fam") L.intensity = 1.6; }
        if (sh.kind === "fire" && Math.random() < 0.5 && (!fp || near > 1.2)) burst(sh.x, sh.y, 1, ["U", "S"], fy, 0.25, 0.05);
        if ((sh.kind === "ice" || sh.kind === "lift") && Math.random() < 0.5 && (!fp || near > 1.2)) burst(sh.x, sh.y, 1, sh.kind === "ice" ? ["8", "7"] : ["4", "8"], fy, 0.2, 0.045);
      } else {
        const b = bbFor(sh, 0.5, false);
        b.set(sprite("bone", Math.floor(sh.t * 10)), sh.x, sh.y, 0.35, faceCam(sh.x, sh.y));
      }
    }
    for (; sl < SHOT_LIGHTS; sl++) shotLights[sl].intensity = 0;
    for (const [sh, spr] of fireSprites) if (!live.has(sh)) { scene.remove(spr); fireSprites.delete(sh); }
    for (const [thing, b] of bbs) if (thing.kind && thing.life !== undefined && !live.has(thing)) { b.dispose(); bbs.delete(thing); }

    // lightning fades
    boltLight.intensity = Math.max(0, boltLight.intensity - dt * 60);
    bolts = bolts.filter((b) => { b.life -= dt; const o = Math.max(0, b.life / 0.22); boltMat.opacity = o; boltGlowMat.opacity = o * 0.5; if (b.life <= 0) { for (const m of b.meshes) scene.remove(m); return false; } return true; });

    // particles
    parts = parts.filter((q) => {
      q.life -= dt; q.v.y -= 6 * dt; q.p.position.addScaledVector(q.v, dt);
      q.p.lookAt(tmp.set(cx, camera.position.y, cz));
      if (q.life <= 0 || q.p.position.y < 0) { scene.remove(q.p); return false; }
      return true;
    });
  }

  blend(0);
  // ---- conjured things (Enchant) and pressure plates
  const conjMat = new THREE.MeshLambertMaterial({ map: faceTexes[0], bumpMap: bumpTexes[0], bumpScale: 2, emissive: 0x2a1f3d, transparent: true, opacity: 0.92 });
  const runeGlowMat = new THREE.MeshBasicMaterial({ map: spriteTex(runeC), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const conj = new Map();
  const plateMeshes = s.plates.map((pl) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.8), new THREE.MeshLambertMaterial({ color: 0x5e5e6e, emissive: 0x000000 })); m.position.set(pl.x + 0.5, 0.03, pl.y + 0.5); scene.add(m); return m; });
  const flameLights = [0, 1].map(() => { const L = new THREE.PointLight(0x39ff6a, 0, 5, 1.4); scene.add(L); return L; });
  function tickConjured(t, dt) {
    const alive = new Set();
    for (const cj of s.conjured) {
      alive.add(cj);
      let o = conj.get(cj);
      if (!o) {
        o = { group: new THREE.Group(), flames: [] };
        if (cj.kind === "wall") {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.2, 0.96), conjMat); box.position.y = 1.1; o.group.add(box);
          for (const [dx, dz, ry] of [[0, 0.49, 0], [0, -0.49, Math.PI], [0.49, 0, Math.PI / 2], [-0.49, 0, -Math.PI / 2]]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), runeGlowMat); r.position.set(dx, 1.2, dz); r.rotation.y = ry; o.group.add(r); }
        } else if (cj.kind === "slab") {
          const slab = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.98), conjMat); slab.position.y = 0.05; o.group.add(slab);
        } else {
          for (let i = 0; i < 3; i++) { const f = new THREE.Sprite(flameMats[i]); f.scale.set(0.5, 0.7, 1); f.position.set(-0.3 + i * 0.3, 0.35, (i - 1) * 0.2); o.group.add(f); o.flames.push(f); }
        }
        o.group.position.set(cj.x + 0.5, 0, cj.y + 0.5); scene.add(o.group); conj.set(cj, o);
        burst(cj.x + 0.5, cj.y + 0.5, 10, cj.kind === "fire" ? ["9", "a"] : ["4", "7", "9"], 0.2, 0.8, 0.07);
      }
      // rise in, sink out, tremble before it goes
      const grow = Math.min(1, cj.t * 4), fade = Math.min(1, cj.life * 2);
      const k = Math.min(grow, fade), tremble = cj.life < 2 && cj.kind !== "fire" ? (Math.random() - 0.5) * 0.04 : 0;
      if (cj.kind === "wall") { o.group.scale.y = Math.max(0.02, k); o.group.position.x = cj.x + 0.5 + tremble; }
      else if (cj.kind === "slab") o.group.position.y = -0.1 * (1 - k);
      else o.flames.forEach((f, i) => { f.material = flameMats[Math.floor(t * 10 + i) % 3]; f.scale.set(0.5, (0.6 + 0.2 * Math.sin(t * 9 + i)) * k, 1); });
    }
    for (const [cj, o] of conj) if (!alive.has(cj)) { scene.remove(o.group); conj.delete(cj); }
    runeGlowMat.opacity = 0.55 + 0.25 * Math.sin(t * 3);
    const fires = s.conjured.filter((c) => c.kind === "fire");
    flameLights.forEach((L, i) => { const f = fires[Math.floor(i * fires.length / 2)]; L.intensity = f ? 4 : 0; if (f) L.position.set(f.x + 0.5, 0.8, f.y + 0.5); });
    s.plates.forEach((pl, i) => { plateMeshes[i].position.y = pl.down ? 0.0 : 0.03; plateMeshes[i].material.emissive.setHex(pl.down ? 0x1fae45 : 0x000000); });
  }
  // the lilac wave of a Disenchant
  function dispelWave(x, z, ax, az, h) {
    for (let i = 0; i < 36; i++) {
      const a = Math.atan2(az, ax) + (Math.random() - 0.5) * 1.2, sp = 3 + Math.random() * 3, p = new THREE.Mesh(puffGeo, puffMats[i % 3 ? "4" : "8"]);
      p.scale.setScalar(0.07); p.position.set(x, h, z); scene.add(p);
      parts.push({ p, v: new THREE.Vector3(Math.cos(a) * sp, (Math.random() - 0.3) * 1.5 + 2, Math.sin(a) * sp), life: 0.5 });
    }
    runeMat.opacity = 1;
  }

  // a ring of fire around a point (Purging Flame)
  function fireRing(x, z, r, h = 0.3) {
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * Math.PI * 2, p = new THREE.Mesh(puffGeo, puffMats[i % 3 ? "9" : "a"]);
      p.scale.setScalar(0.12); p.position.set(x + Math.cos(a) * r * 0.3, h, z + Math.sin(a) * r * 0.3); scene.add(p);
      parts.push({ p, v: new THREE.Vector3(Math.cos(a) * r * 2.4, 1.2 + Math.random(), Math.sin(a) * r * 2.4), life: 0.45 });
    }
  }
  // a burst of frost spreading out along the floor (Frost Nova)
  function frostRing(x, z, r, h = 0.25) {
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2, p = new THREE.Mesh(puffGeo, puffMats[i % 3 ? "8" : i % 2 ? "4" : "7"]);
      p.scale.setScalar(0.1); p.position.set(x + Math.cos(a) * 0.3, h, z + Math.sin(a) * 0.3); scene.add(p);
      parts.push({ p, v: new THREE.Vector3(Math.cos(a) * r * 2.6, 0.6 + Math.random() * 0.8, Math.sin(a) * r * 2.6), life: 0.5 });
    }
  }
  // lilac motes streaming upward (Updraft, Lift)
  function updraftFx(x, z, r, h = 0.1) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, d = Math.random() * r, p = new THREE.Mesh(puffGeo, puffMats[i % 3 ? "4" : "8"]);
      p.scale.setScalar(0.07); p.position.set(x + Math.cos(a) * d, h, z + Math.sin(a) * d); scene.add(p);
      parts.push({ p, v: new THREE.Vector3(Math.cos(a) * 0.3, 5 + Math.random() * 3, Math.sin(a) * 0.3), life: 0.6 });
    }
  }
  function retheme() {
    for (const k of ["S", "U", "V", "W", "J", "K", "N"]) if (puffMats[k]) puffMats[k].color.set(PAL[k]);
    myFireMats.forEach((m, f) => { m.map = nearest(new THREE.CanvasTexture(sprite("pfire", f))); m.needsUpdate = true; });
    myFlameMats.forEach((m, f) => { m.map = nearest(new THREE.CanvasTexture(myFlameCanvas(f))); m.needsUpdate = true; });
    boltMat.color.set(theme.spell[7]); boltGlowMat.color.set(theme.spell[5]);
    wispLights.forEach((L) => L.color.setHex(theme.hex));
  }
  retheme();
  return { scene, tick, blend, burst, bolt, retheme, fireRing, frostRing, updraftFx, dispelWave, wallH, bridges, outK: () => outK, lostK: () => lostK, snap: () => outdoors?.snap(),
    // free the GPU side of this world (going down to a new floor)
    dispose() { scene.traverse((o) => { o.geometry?.dispose?.(); for (const mt of [].concat(o.material || [])) mt.dispose?.(); }); } };
}

// ---------- post: render to a texture, then tilt-shift + bloom + vignette + grain ----------
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const BLUR = `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv).rgb * .227;
  c += (texture2D(tSrc, vUv + uDir * 1.385).rgb + texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;
  c += (texture2D(tSrc, vUv + uDir * 3.231).rgb + texture2D(tSrc, vUv - uDir * 3.231).rgb) * .07;
  gl_FragColor = vec4(c, 1.); }`;
const BRIGHT = `uniform sampler2D tSrc; uniform float uThr; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uThr, uThr + .25, l), 1.); }`;
const COPY = `uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }`;
// madness looks: uStyle 0 as it should be, 1 a handheld long ago (4 greens), 2 four colours (CGA), 3 too real (film),
// 5 snow light (winter). Plus uWarp (swimming), uHue (colours drifting), uChroma (split), uFlip (upside down),
// uKalei (mirrored into a kaleidoscope), uTrail (the last frame lingers: tPrev)
const MAD = `uniform float uStyle, uWarp, uHue, uChroma, uFlip, uKalei, uTrail, uMad; uniform sampler2D tPrev;
vec3 hueShift(vec3 c, float a){ const vec3 k = vec3(.57735); float ca = cos(a); return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1. - ca); }
vec2 madUv(vec2 uv){
  if (uFlip > .5) uv.y = 1. - uv.y;
  if (uKalei > 0.) { vec2 p = uv - .5; float a = atan(p.y, p.x), r = length(p), n = 6.2831 / 6.; a = mod(a + uTime * .1, n); a = abs(a - n * .5); uv = mix(uv, .5 + r * vec2(cos(a), sin(a)), uKalei); }
  uv += uWarp * vec2(sin(uv.y * 14. + uTime * 2.1), cos(uv.x * 11. + uTime * 1.7)) * .012;
  return uv;
}`;
const COMP = `uniform sampler2D tScene, tTilt, tBloom; uniform float uTilt, uFocus, uBand, uBloom, uTime, uVig, uVr, uHurt; uniform vec2 uRes; varying vec2 vUv;
` + MAD + `
void main(){
  vec2 uv = madUv(vUv);
  vec3 c = texture2D(tScene, uv).rgb;
  if (uChroma > 0.) { vec2 o = (uv - .5) * uChroma * .02; c.r = texture2D(tScene, uv + o).r; c.b = texture2D(tScene, uv - o).b; }
  float d = smoothstep(uBand, uBand + .32, abs(vUv.y - uFocus));
  c = mix(c, texture2D(tTilt, uv).rgb, d * uTilt);
  c += texture2D(tBloom, uv).rgb * uBloom;
  if (uHue != 0.) c = hueShift(c, uHue);
  float L = dot(c, vec3(.3, .59, .11)), Lq = clamp(pow(L, .55) * 1.35, 0., .999); // the castle is dark: lift it before cutting it to a few shades
  float dith = (fract((gl_FragCoord.x + gl_FragCoord.y * 2.) * .25) - .375) * .12;
  if (uStyle > .5 && uStyle < 1.5) { vec2 fc = mod(floor(gl_FragCoord.xy / 3.), 2.); float bay = (fc.x * 2. + fc.y * 3.) - floor((fc.x * 2. + fc.y * 3.) / 4.) * 4.; float q = floor(clamp(pow(L, .5) * 1.6 - .3 + (bay / 4. - .375) * .3, 0., .999) * 4.); /* the handheld: stretched, with an ordered dither */ c = q < 1. ? vec3(.06, .22, .06) : q < 2. ? vec3(.19, .38, .19) : q < 3. ? vec3(.55, .67, .06) : vec3(.61, .74, .06); }
  else if (uStyle > 1.5 && uStyle < 2.5) { float q = floor(clamp(Lq + dith, 0., .999) * 4.); c = q < 1. ? vec3(0.) : q < 2. ? vec3(.33, 1., 1.) * (.4 + .3 * step(.5, fract((gl_FragCoord.x + gl_FragCoord.y) * .5))) : q < 3. ? vec3(1., .33, 1.) : vec3(1.); }
  else if (uStyle > 2.5 && uStyle < 3.5) { c = pow(max(c, 0.), vec3(.8)); float L2 = dot(c, vec3(.3, .59, .11)); c = mix(vec3(L2), c, .5); c = (c - .3) * 1.15 + .32; c *= vec3(1.06, 1., .9); }
  else if (uStyle > 4.5) { c = mix(c, vec3(L) * vec3(.9, .95, 1.08) + .1, .55); }
  c += vec3(.012, .006, .022) * (1. - c);
  float r = length((vUv - .5) * vec2(1.25, 1.));
  float v = smoothstep(uVr, uVr * .32, r);
  c *= mix(1. - uVig, 1., v);
  c = mix(c, vec3(.22, 1., .42), uHurt * smoothstep(.25, .8, r) * .5);
  c += (fract(sin(dot(floor(vUv * uRes) + uTime, vec2(12.9898, 78.233))) * 43758.5453) - .5) * (uStyle > 2.5 && uStyle < 3.5 ? .07 : .012);
  if (uTrail > 0.) c = max(c, texture2D(tPrev, vUv).rgb * uTrail);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

export class Post {
  constructor(renderer, opts = {}) {
    this.r = renderer;
    this.o = Object.assign({ tilt: 0, focus: 0.5, band: 0.1, bloom: 1.0, thr: 0.55, vig: 0.65, vr: 0.95, pixel: 1, hurt: 0 }, opts);
    const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    this.rtScene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.a = rt(); this.b = rt(); this.c = rt(); this.d = rt();
    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.blur = mk(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.bright = mk(BRIGHT, { tSrc: { value: null }, uThr: { value: this.o.thr } });
    this.copy = mk(COPY, { tSrc: { value: null } });
    this.comp = mk(COMP, { tScene: { value: null }, tTilt: { value: null }, tBloom: { value: null }, uTilt: { value: 0 }, uFocus: { value: 0.5 }, uBand: { value: 0.1 }, uBloom: { value: 1 }, uTime: { value: 0 }, uVig: { value: 0.6 }, uVr: { value: 0.95 }, uHurt: { value: 0 }, uRes: { value: new THREE.Vector2() },
      uStyle: { value: 0 }, uWarp: { value: 0 }, uHue: { value: 0 }, uChroma: { value: 0 }, uFlip: { value: 0 }, uKalei: { value: 0 }, uTrail: { value: 0 }, uMad: { value: 0 }, tPrev: { value: null } });
    this.mad = { style: 0, warp: 0, hue: 0, chroma: 0, flip: 0, kalei: 0, trail: 0 };
    this.e = rt(); this.f = rt(); // ping-pong for trails
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copy);
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.w = this.h = 1;
  }
  setSize(w, h) {
    this.w = w; this.h = h;
    const pr = this.r.getPixelRatio(), px = this.o.pixel;
    const sw = Math.max(1, Math.floor(w * pr / px)), sh = Math.max(1, Math.floor(h * pr / px));
    this.rtScene.setSize(sw, sh);
    const f = px > 1 ? THREE.NearestFilter : THREE.LinearFilter;
    this.rtScene.texture.magFilter = f; this.rtScene.texture.minFilter = f;
    this.a.setSize(w * pr / 2, h * pr / 2); this.b.setSize(w * pr / 2, h * pr / 2);
    this.c.setSize(w * pr / 4, h * pr / 4); this.d.setSize(w * pr / 4, h * pr / 4);
    this.e.setSize(w * pr, h * pr); this.f.setSize(w * pr, h * pr);
    this.comp.uniforms.uRes.value.set(sw, sh);
  }
  setPixel(px) { if (px !== this.o.pixel) { this.o.pixel = px; this.setSize(this.w, this.h); } }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  blurPair(src, tmp, scale, iters) {
    for (let i = 0; i < iters; i++) {
      const s = scale * (1 + i);
      this.blur.uniforms.tSrc.value = src.texture; this.blur.uniforms.uDir.value.set(s / src.width, 0); this.pass(this.blur, tmp);
      this.blur.uniforms.tSrc.value = tmp.texture; this.blur.uniforms.uDir.value.set(0, s / src.height); this.pass(this.blur, src);
    }
  }
  render(scene, camera, t) {
    const o = this.o, r = this.r;
    r.setRenderTarget(this.rtScene); r.render(scene, camera);
    if (o.tilt > 0) { this.copy.uniforms.tSrc.value = this.rtScene.texture; this.pass(this.copy, this.a); this.blurPair(this.a, this.b, 1.2, 3); }
    this.bright.uniforms.tSrc.value = this.rtScene.texture; this.bright.uniforms.uThr.value = o.thr; this.pass(this.bright, this.c);
    this.blurPair(this.c, this.d, 1, 3);
    const u = this.comp.uniforms;
    u.tScene.value = this.rtScene.texture; u.tTilt.value = this.a.texture; u.tBloom.value = this.c.texture;
    u.uTilt.value = o.tilt; u.uFocus.value = o.focus; u.uBand.value = o.band; u.uBloom.value = o.bloom; u.uTime.value = t % 100; u.uVig.value = o.vig; u.uVr.value = o.vr; u.uHurt.value = o.hurt;
    const md = this.mad;
    u.uStyle.value = md.style; u.uWarp.value = md.warp; u.uHue.value = md.hue; u.uChroma.value = md.chroma; u.uFlip.value = md.flip; u.uKalei.value = md.kalei; u.uTrail.value = md.trail;
    if (md.trail > 0) { // render into one buffer while reading the last frame from the other, then show it
      u.tPrev.value = this.f.texture; this.pass(this.comp, this.e);
      this.copy.uniforms.tSrc.value = this.e.texture; this.pass(this.copy, null);
      [this.e, this.f] = [this.f, this.e];
    } else this.pass(this.comp, null);
  }
}
