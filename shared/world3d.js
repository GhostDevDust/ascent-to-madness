// The castle in 3D for the HD-2D and first-person views: map x -> X, map y -> Z, floor at Y = 0, 1 tile = 1 unit.
// Pixel-art sprites stand in the world as lit billboards; a small post pipeline adds tilt-shift, bloom and a vignette.
import * as THREE from "three";
import { structAt, surfaces, topAt, bridgeActive, FLOAT_CLEAR, FLOAT_THICK, bonus } from "./game.js";
import { gearCanvas } from "./gear-art.js";
import { PAL, sprite, staffItem, floorTile, rugTile, wallFace, wallTop, shelfTile, doorTile, slimeTile, exitTile, outdoorTile } from "./art.js";
import { buildOutdoors } from "./outdoors.js";
import { hollowSprite, skeletonSprite, spiderSprite, slimeSprite, batSprite, archmageSprite } from "./creatures.js";
import { loadEnemyArt, enemyCanvas, skeletonKey, wraithKey, knightKey, cinderKey, mournerKey, towardYou } from "./enemy-art.js";
import { drawHero, heroRig, FRAME as HERO_FRAME, CX as HERO_CX, FEET as HERO_FEET, HERO_SIZE, HERO_LIFT } from "./hero-rig.js";
import { createKraken3D } from "./kraken3d.js";
loadEnemyArt();
import { paintedSquare, loadMorvaneArt } from "./morvane-art.js";
loadMorvaneArt();
import { stoneWall, contactShadow } from "./stone.js";
import { createFireFx } from "./fire-fx.js";
import { createFlames } from "./flames.js";
import { createDragon3D } from "./dragon3d.js";
import { loadSdSprites, sdCanvas } from "./sd-sprites.js";
loadSdSprites();
import { theme } from "./theme.js";
import { addDecor } from "./decor.js";
import { RAMP } from "./painter.js";
const RAMP_WOOD = RAMP.wood;
import { dragonBody, dragonBodyFacing, neckSegment, dragonHead, BODY_W, BODY_H, NECK_SOCKET, SOCKET_FRONT } from "./dragon-art.js";

const nearest = (tex) => { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapNearestFilter; tex.colorSpace = THREE.SRGBColorSpace; return tex; };
// World-space texturing for flat stone: the map and bump UVs come from where the surface is in the world (X/Z across,
// Y up, picked by which way the face points), not from each box's own 0..1, so neighbouring blocks share one continuous
// pattern and a wall cut lower keeps its courses level with the walls beside it. The texture's repeat sets the scale.
const WORLD_UV = `#include <fog_vertex>
      {
        vec4 wuvP = vec4(transformed, 1.0); vec3 wuvN = objectNormal;
        #ifdef USE_INSTANCING
          wuvP = instanceMatrix * wuvP; wuvN = mat3(instanceMatrix) * wuvN;
        #endif
        wuvP = modelMatrix * wuvP; wuvN = abs(mat3(modelMatrix) * wuvN);
        vec2 wuv = (wuvN.x >= wuvN.z && wuvN.x >= wuvN.y) ? vec2(wuvP.z, wuvP.y) : (wuvN.z >= wuvN.y ? vec2(wuvP.x, wuvP.y) : wuvP.xz);
        #ifdef USE_MAP
          vMapUv = (mapTransform * vec3(wuv, 1.0)).xy;
        #endif
        #ifdef USE_BUMPMAP
          vBumpMapUv = (bumpMapTransform * vec3(wuv, 1.0)).xy;
        #endif
      }`;
export function worldUV(mat) {
  mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <fog_vertex>", WORLD_UV); };
  mat.customProgramCacheKey = () => "worldUV";
  return mat;
}
// The walls' own shader (world-laid like the rest). Each instanced wall carries which of its sides face open floor
// (aOpen: east, west, south, north). Where two of them meet at a corner that sticks out (a doorway's jamb, the end of a
// wall), the corner is cut back on a curve: the vertical edge moves in by uRound, the face beside it turns its light
// halfway round, so the cut shades like a rounded edge instead of a knife. (The box has an extra column of vertices
// uRound in from each edge for this: cornerBox.) Where the floor moves its walls: aSq says which faces move into the room,
// by uSq (the narrowing: every wall at once, like a rigid slab), plus, where the walls breathe, a slow swell rolling
// through the building (uBreath at its fullest, strongest halfway up a wall, uBT its phase). A face's edges move with the
// face beside it when that one moves too, so corners stay closed. UVs are picked by the face's own normal (faceN0), not
// the turned one.
const WORLD_UV_FACE = WORLD_UV.replace("vec3 wuvN = objectNormal;", "vec3 wuvN = faceN0;");
function wallShader(mat, U, { move = false, breathe = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aOpen; attribute vec4 aSq; uniform float uRound; uniform float uSq; uniform float uBreath; uniform float uBT; uniform vec2 uBC; uniform float uWallH;")
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        vec3 faceN0 = objectNormal; float cornerK = 0.0;
        #ifdef USE_INSTANCING
        { float ox = position.x > 0.0 ? aOpen.x : aOpen.y, oz = position.z > 0.0 ? aOpen.z : aOpen.w;
          cornerK = (abs(position.x) > 0.499 && abs(position.z) > 0.499 && ox > 0.5 && oz > 0.5) ? 1.0 : 0.0;
          if (cornerK > 0.5 && abs(objectNormal.z) > 0.5) objectNormal = vec3(sign(position.x), 0.0, 0.0); }
        #endif`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
        transformed.z -= sign(position.z) * uRound * cornerK;
        ${move ? `{ vec3 wp0 = (instanceMatrix * vec4(position, 1.0)).xyz;
          float d = uSq;
          ${breathe ? "d += uBreath * (0.5 + 0.5 * sin(uBT - length(wp0.xz - uBC) * 0.11)) * (0.3 + 0.7 * sin(3.14159 * clamp(wp0.y / uWallH, 0.0, 1.0)));" : ""}
          float ex = step(0.499, abs(position.x)) * (position.x > 0.0 ? aSq.x : aSq.y);
          float ez = step(0.499, abs(position.z)) * (position.z > 0.0 ? aSq.z : aSq.w);
          transformed.x += sign(position.x) * ex * d;
          transformed.z += sign(position.z) * ez * d; }` : ""}
        #endif`)
      .replace("#include <fog_vertex>", WORLD_UV_FACE);
  };
  mat.customProgramCacheKey = () => "walls" + (move ? "M" : "") + (breathe ? "B" : "");
  return mat;
}
// the same swell, where the shader can't reach (torches, buttons): how far a wall face at (x, z), h up, has come in
export function breathPush(amp, phase, x, z, h, wallH, cx, cz) {
  return amp * (0.5 + 0.5 * Math.sin(phase - Math.hypot(x - cx, z - cz) * 0.11)) * (0.3 + 0.7 * Math.sin(Math.PI * Math.max(0, Math.min(1, h / wallH))));
}

// nothing: black, a few faint violet motes, so the floor of the void reads as no floor at all
const voidTiles = new Map();
function voidTile(seed) {
  const k = seed % 8; if (voidTiles.has(k)) return voidTiles.get(k);
  const c = document.createElement("canvas"); c.width = c.height = 16; const g = c.getContext("2d");
  g.fillStyle = "#030206"; g.fillRect(0, 0, 16, 16);
  g.fillStyle = "#1a1030"; for (let i = 0; i < 2; i++) g.fillRect((k * 5 + i * 7) % 16, (k * 3 + i * 9) % 16, 1, 1);
  voidTiles.set(k, c); return c;
}

// a painted sprite (sd-sprites.js) as a smooth texture, or null if there's no painting (yet): draw the pixel one then
const paintCache = new Map();
function painted(name, flip = false) {
  const cv = sdCanvas(name, flip); if (!cv) return null;
  let t = paintCache.get(cv);
  if (!t) { t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; paintCache.set(cv, t); }
  return t;
}

// a ring or an amulet lying on the floor (gear-art.js), smooth
const gearTexes = new Map();
function gearTex(id) {
  let t = gearTexes.get(id);
  if (!t) { t = new THREE.CanvasTexture(gearCanvas(id, 128)); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; gearTexes.set(id, t); }
  return t;
}

const texCache = new Map();
export function spriteTex(canvas) {
  if (!texCache.has(canvas)) texCache.set(canvas, nearest(new THREE.CanvasTexture(canvas)));
  return texCache.get(canvas);
}

// view blend: 0 = HD-2D (low near walls, bright, light fog), 1 = first person (full walls, darker, thick fog)
// (explore also has a soft cool key light from the north-west, so walls have a lit side and a shadowed side)
const HD = { ambient: 0.55, key: 0.7, fog: 0.022, mote: 0.05 }, FP = { ambient: 0.32, key: 0, fog: 0.085, mote: 0.012 };
// outdoors: moonlit, a thinner violet mist so the castle looms out of it
const OUT_HD = { ambient: 0.5, fog: 0.014 }, OUT_FP = { ambient: 0.45, fog: 0.027 };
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
  const keyLight = new THREE.DirectionalLight(0xc4b8ec, HD.key);
  keyLight.position.set(-0.55, 1, -0.35); scene.add(keyLight); scene.add(keyLight.target); // a direction only: no shadows
  // every flame (torches, lamps, candles, your staff and cloak, conjured fire) is drawn by flames.js: layered noise-shaded
  // flames, each with its own seed, so none of them flicker alike (they used to be three 8 px frames, all in step)
  const F = createFlames(THREE, scene);
  const cell = (x, y) => m.cells[y]?.[x];
  const isWall = (x, y) => "#TSj".includes(cell(x, y) ?? "#");
  const open = (x, y) => { const c = cell(x, y); return c !== undefined && !"#TSb^OjK".includes(c); };
  const ext = (x, y) => x === m.ox && isWall(x, y); // the castle's outer west wall: always full height

  // ---- floor: one plane with the whole map's flagstones and carpets baked in
  const fc = document.createElement("canvas"); fc.width = m.w * 16; fc.height = m.h * 16;
  const fg = fc.getContext("2d");
  const rug = (x, y) => cell(x, y) === "r";
  const OUT_TILE = { ",": "grass", t: "grass", "+": "grass", f: "grass", L: "grass", "=": "path", "^": "forest", O: "tower", w: "forest", k: "forest" };
  // Plain stone floor is a separate world-space flagstone material (below); this canvas only holds what's painted on
  // top of it (carpets, the grounds outside, the void), with the plain cells left clear.
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const seed = x * 31 + y * 17;
    const out = OUT_TILE[cell(x, y)];
    if (cell(x, y) === "Z" || (s.plan.void && s.struct[`${x},${y}`]?.float)) { fg.drawImage(voidTile(seed), x * 16, y * 16); continue; } // the void under the endless stair (and under the stair itself)
    if (out) fg.drawImage(outdoorTile(out, "wk".includes(cell(x, y)) ? 5 : seed), x * 16, y * 16);
    else if (rug(x, y)) fg.drawImage(rugTile(seed, { n: !rug(x, y - 1), s: !rug(x, y + 1), w: !rug(x - 1, y), e: !rug(x + 1, y) }), x * 16, y * 16);
  }
  const floorTex = nearest(new THREE.CanvasTexture(fc)); floorTex.anisotropy = 8;
  const floorBump = new THREE.CanvasTexture(fc); floorBump.colorSpace = THREE.NoColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshLambertMaterial({ map: floorTex, bumpMap: floorBump, bumpScale: 1.2, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(m.w / 2, 0.001, m.h / 2);
  scene.add(floor);
  // flagstones: big worn slabs in one seamless 10 x 10 tile laid in world space (like the walls' masonry), bump-mapped,
  // so the floor has the same hand-laid stone as the walls instead of a repeating 16 px tile
  const FLAG = 10, FLAG_PPU = 48;
  const flag = stoneWall(23, { mossy: 0.05, w: FLAG * FLAG_PPU, h: FLAG * FLAG_PPU, rowMin: 22, rowVar: 16, wMin: 28, wVar: 40, base: 2.5, spread: 1.9, purple: 0.42, gap: 3, bevel: 4 });
  const flagTex = nearest(new THREE.CanvasTexture(flag.color)); flagTex.wrapS = flagTex.wrapT = THREE.RepeatWrapping; flagTex.anisotropy = 8;
  flagTex.minFilter = THREE.LinearMipmapLinearFilter;
  const flagBump = new THREE.CanvasTexture(flag.height); flagBump.wrapS = flagBump.wrapT = THREE.RepeatWrapping; flagBump.colorSpace = THREE.NoColorSpace;
  flagTex.repeat.set(1 / FLAG, 1 / FLAG); flagBump.repeat.set(1 / FLAG, 1 / FLAG);
  const flagMat = worldUV(new THREE.MeshLambertMaterial({ map: flagTex, bumpMap: flagBump, bumpScale: 1.6 }));
  const flagFloor = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), flagMat);
  flagFloor.rotation.x = -Math.PI / 2; flagFloor.position.set(m.w / 2, 0, m.h / 2);
  scene.add(flagFloor);
  // ambient occlusion, baked once: the floor darkens softly where it meets walls, pillars and shelves (and most in
  // corners), multiplied over everything on the floor. It's what makes the rooms read as solid from above.
  { const AOP = 8, ac = document.createElement("canvas"); ac.width = m.w * AOP; ac.height = m.h * AOP;
    const occ = document.createElement("canvas"); occ.width = ac.width; occ.height = ac.height;
    const og = occ.getContext("2d"); og.fillStyle = "rgba(8,4,16,0.92)";
    for (let y = 0; y < m.h; y++) for (let x = Math.max(0, m.ox - 1); x < m.w; x++) {
      const c = cell(x, y);
      if (c === undefined || "wk".includes(c)) continue;
      if ("#TSbjK".includes(c)) og.fillRect(x * AOP, y * AOP, AOP, AOP);
      else if (c === "|") { og.beginPath(); og.arc((x + 0.5) * AOP, (y + 0.5) * AOP, AOP * 0.42, 0, Math.PI * 2); og.fill(); }
    }
    const ag = ac.getContext("2d"); ag.fillStyle = "#fff"; ag.fillRect(0, 0, ac.width, ac.height);
    ag.filter = `blur(${AOP * 0.55}px)`; ag.drawImage(occ, 0, 0);
    ag.filter = `blur(${AOP * 0.18}px)`; ag.globalAlpha = 0.5; ag.drawImage(occ, 0, 0); // a tighter, darker line right at the foot
    const aoTex = new THREE.CanvasTexture(ac); aoTex.colorSpace = THREE.SRGBColorSpace;
    const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), aoMat);
    aoPlane.rotation.x = -Math.PI / 2; aoPlane.position.set(m.w / 2, 0.002, m.h / 2); aoPlane.renderOrder = -1;
    scene.add(aoPlane); }

  // ---- walls and shelves (only the ones that touch an open cell); side UVs repeat the tile up the wall
  const boxGeo = (h) => {
    const geo = new THREE.BoxGeometry(1, h, 1), uv = geo.attributes.uv;
    for (let f = 0; f < 6; f++) if (f !== 2 && f !== 3) for (let i = 0; i < 4; i++) uv.setY(f * 4 + i, uv.getY(f * 4 + i) * h);
    return geo;
  };
  // the narrowing and the breathing floors: walls that move (movingWalls), a box cut finer where they breathe so they can swell
  const NW = s.plan.narrow, BR = s.plan.breathe, moving = !!(NW || BR);
  const U = { uSq: { value: 0 }, uBreath: { value: 0 }, uBT: { value: 0 }, uBC: { value: new THREE.Vector2(m.w / 2, m.h / 2) }, uWallH: { value: wallH }, uSag: { value: 0 } };
  // a wall box with a column of vertices ROUND in from each vertical edge, so a corner can be cut back on a curve (cut finer
  // up its height where the walls breathe, so they can swell)
  const ROUND = 0.09;
  const cornerBox = (h, hs) => { const g = new THREE.BoxGeometry(1, h, 1, 3, hs, 3), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) for (const ax of [0, 2]) { const v = p.getComponent(i, ax); if (Math.abs(Math.abs(v) - 1 / 6) < 1e-4) p.setComponent(i, ax, Math.sign(v) * (0.5 - ROUND)); }
    return g; };
  U.uRound = { value: ROUND };
  const wallGeo = cornerBox(wallH, BR ? 12 : 1), shelfGeo = boxGeo(1.5);
  const openOf = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => (open(x + dx, y + dy) ? 1 : 0)); // (for the rounded corners)
  // which faces of the wall at (x, y) move: those looking into the room (on the narrowing, only into the maze)
  const sqOf = (x, y) => {
    const inside = (cx, cy) => !NW || (cx >= NW.x0 && cx <= NW.x1 && cy >= NW.y0 && cy <= NW.y1);
    const f = (dx, dy) => (open(x + dx, y + dy) && cell(x + dx, y + dy) !== "_" && inside(x + dx, y + dy) ? 1 : 0);
    return [f(1, 0), f(-1, 0), f(0, 1), f(0, -1)];
  };
  const rep = (c) => { const t = nearest(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  // carved stone: a detailed colour texture plus a height map, so light catches the stone faces and the mortar sits in shadow
  const bumpOf = (st) => { const t = new THREE.CanvasTexture(st.height); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  // Masonry: every flat stone surface (walls, ledges, steps, the castle front) shares one big seamless tile, laid in world
  // space (see worldUV), so the courses run unbroken from block to block, around corners, and across walls cut to
  // different heights. (Each block used to pick one of four tiles of its own, so the stones broke at every block edge.)
  const MASON = 4; // the tile covers 4 x 4 wall units (64 px each), so the repeat is hard to spot
  const mason = stoneWall(11, { mossy: 0.08, w: 64 * MASON, h: 64 * MASON });
  const masonTex = rep(mason.color), masonBump = bumpOf(mason);
  masonTex.repeat.set(1 / MASON, 1 / MASON); masonBump.repeat.set(1 / MASON, 1 / MASON);
  const masonry = worldUV(new THREE.MeshLambertMaterial({ map: masonTex, bumpMap: masonBump, bumpScale: 2.2 }));
  const stoneMat = () => masonry;
  // round things (pillars, towers, graves) keep their own UVs, on small tiles of the same stone
  const stones = [0, 1, 2, 3].map((i) => stoneWall(i * 97 + 11, { mossy: i === 2 ? 0.3 : 0.1 }));
  const faceTexes = stones.map((st) => rep(st.color)), bumpTexes = stones.map(bumpOf);
  const roundStoneMat = (i) => new THREE.MeshLambertMaterial({ map: faceTexes[i], bumpMap: bumpTexes[i], bumpScale: 2.2 });
  // the tops of the walls (what you look down on where they're cut away): the floor's slabs, darker, in world space
  const topMat = worldUV(new THREE.MeshLambertMaterial({ map: flagTex, bumpMap: flagBump, bumpScale: 1.2, color: 0x6c6680 }));
  const wallMason = wallShader(new THREE.MeshLambertMaterial({ map: masonTex, bumpMap: masonBump, bumpScale: 2.2 }), U, { move: moving, breathe: !!BR });
  const wallTopMat = wallShader(new THREE.MeshLambertMaterial({ map: flagTex, bumpMap: flagBump, bumpScale: 1.2, color: 0x6c6680 }), U, { move: moving, breathe: !!BR });
  const wallMats = [0, 1, 2, 3].map(() => [wallMason, wallMason, wallTopMat, wallTopMat, wallMason, wallMason]);
  // the top of a bookcase: dark oak boards (not stone)
  const plankTop = (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), W = RAMP_WOOD;
    for (let y = 0; y < 32; y += 8) { g.fillStyle = W[2 + ((y / 8) % 2)]; g.fillRect(0, y, 32, 8); g.fillStyle = W[0]; g.fillRect(0, y + 7, 32, 1); g.fillStyle = W[4]; g.fillRect(0, y, 32, 1);
      for (let i = 0; i < 6; i++) { g.fillStyle = W[1]; g.fillRect((i * 11 + y * 3) % 32, y + 2 + (i % 4), 5, 1); } g.fillStyle = W[0]; g.fillRect((y * 5 + 9) % 32, y, 1, 7); }
    return nearest(new THREE.CanvasTexture(c)); })();
  const plankMat = new THREE.MeshLambertMaterial({ map: plankTop });
  const shelfMats = [0, 1, 2].map((i) => { const side = new THREE.MeshLambertMaterial({ map: rep(shelfTile(i * 41)) }); return [side, side, plankMat, plankMat, side, side]; });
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
    wallSlots[(x * 7 + y * 3) % 4].push({ x, y, ext: ext(x, y), low: open(x, y - 1) && !behind, minTop: behind ? behind + 0.8 : 0 });
  }
  const M4 = new THREE.Matrix4();
  const batch = (geo, mat, slots, yOf, attrs = null) => { // attrs: { name: (x, y) => [e, w, s, n] } per-wall data for the shader
    if (!slots.length) return null;
    if (attrs) { geo = geo.clone(); for (const [name, fn] of Object.entries(attrs)) { const a = new Float32Array(slots.length * 4); slots.forEach((sl, i) => a.set(fn(sl.x, sl.y), i * 4)); geo.setAttribute(name, new THREE.InstancedBufferAttribute(a, 4)); } }
    const im = new THREE.InstancedMesh(geo, mat, slots.length);
    slots.forEach((sl, i) => im.setMatrixAt(i, M4.makeTranslation(sl.x + 0.5, yOf(sl), sl.y + 0.5)));
    im.computeBoundingSphere(); scene.add(im);
    return im;
  };
  const wallBatches = wallSlots.map((slots, i) => ({ slots, im: batch(wallGeo, wallMats[i], slots, () => wallH / 2, { aOpen: openOf, ...(moving ? { aSq: sqOf } : {}) }) }));
  // ---- some of the stones stand proud of the wall: here and there a block of the masonry is built as a thin box exactly
  // over its own picture (the same world-laid texture), a couple of centimetres out, so its edges catch the light. Not on
  // walls that move, nor round torches and buttons, nor near a corner (it's rounded). Each belongs to its wall, and sinks
  // with it in explore.
  const PROUD = 0.13; // how many of the stones that could, do
  const brickBase = [[], []]; // [stones on north/south faces, stones on east/west faces] (their sides differ)
  { const PX = 64, TH = mason.height.height, gap = mason.gap, hsh = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
    if (!moving) for (const sl of wallSlots.flat()) {
      if (cell(sl.x, sl.y) !== "#") continue;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy], side) => {
        if (!open(sl.x + dx, sl.y + dy) || cell(sl.x + dx, sl.y + dy) === "b") return;
        const alongX = dy !== 0, u0 = (alongX ? sl.x : sl.y) + 0.1, u1 = u0 + 0.8; // the face, clear of its corners
        const plane = dx === 1 ? sl.x + 1 : dx === -1 ? sl.x : dy === 1 ? sl.y + 1 : sl.y;
        for (const st of mason.stones) for (let X0 = Math.floor(u0 / MASON) * MASON - MASON; X0 <= u1; X0 += MASON) {
          const a = X0 + st.x0 / PX, b = X0 + (st.x0 + st.w - gap) / PX; if (a < u0 || b > u1) continue;
          for (let Y0 = 0; Y0 < wallH; Y0 += MASON) {
            const yb = Y0 + (TH - st.y0 - st.h + gap) / PX, yt = Y0 + (TH - st.y0) / PX; if (yb < 0.25 || yt > wallH - 0.35) continue;
            if (hsh(sl.x * 3 + side, sl.y * 5 + st.id, X0 + Y0) > PROUD) continue;
            const dep = 0.035 + hsh(st.id, sl.x, sl.y + side) * 0.04, out = dep / 2 - 0.006, cu = (a + b) / 2, cy = (yb + yt) / 2, inset = 0.012; // (a hair inside its mortar line)
            const pos = alongX ? new THREE.Vector3(cu, cy, plane + dy * out) : new THREE.Vector3(plane + dx * out, cy, cu);
            const sc = alongX ? new THREE.Vector3(b - a - inset, yt - yb - inset, dep) : new THREE.Vector3(dep, yt - yb - inset, b - a - inset);
            const set = alongX ? 0 : 1; (sl.bricks ||= []).push([set, brickBase[set].length]); brickBase[set].push(new THREE.Matrix4().compose(pos, new THREE.Quaternion(), sc));
          }
        }
      });
    } }
  // the face of a proud stone is the stone's own picture; its sides are the same stone a shade darker, so the edge reads
  const brickFace = worldUV(new THREE.MeshLambertMaterial({ map: masonTex, bumpMap: masonBump, bumpScale: 2.2 }));
  const brickSide = worldUV(new THREE.MeshLambertMaterial({ map: masonTex, bumpMap: masonBump, bumpScale: 2.2, color: 0x77708a }));
  const brickIms = brickBase.map((list, set) => {
    if (!list.length) return null;
    const mats = set === 0 ? [brickSide, brickSide, brickSide, brickSide, brickFace, brickFace] : [brickFace, brickFace, brickSide, brickSide, brickSide, brickSide];
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats, list.length);
    list.forEach((mx, i) => im.setMatrixAt(i, mx)); im.computeBoundingSphere(); scene.add(im); return im;
  });
  const MB = new THREE.Matrix4();
  const wallSlotAt = new Map(wallSlots.flat().map((sl) => [`${sl.x},${sl.y}`, sl]));
  // set dressing: litter, candles, banners, moonlight (decor.js; only to look at)
  const decor = addDecor(THREE, scene, s, { cell, open, flames: F, wallSunk: (x, y) => (wallSlotAt.get(`${x},${y}`)?.near || 0) > 0.5 });
  const ZERO_M4 = new THREE.Matrix4().makeScale(0, 0, 0), MT = new THREE.Matrix4();
  shelfSlots.forEach((slots, i) => batch(shelfGeo, shelfMats[i], slots, () => 0.75));
  // sink walls into the floor for HD-2D (f = 0) and raise them to full height for first person (f = 1)
  const sinkFor = (top, f) => -(wallH - top) * (1 - f);
  // In explore, walls between the camera and you sink low too (not just the south walls of rooms), each easing down
  // or back up on its own, so a corridor wall or a thick block in front of you never hides you. near() is set per
  // frame from where you stand and where the camera is.
  let nearFn = () => false;
  const placeWalls = (f, dt) => {
    for (const { slots, im } of wallBatches) {
      if (!im) continue;
      let dirty = dt == null;
      slots.forEach((sl, i) => {
        const want = nearFn(sl) ? 1 : 0, was = sl.near ?? want;
        sl.near = dt == null ? want : was + Math.sign(want - was) * Math.min(Math.abs(want - was), dt * 5);
        if (dt != null && sl.near === was) return;
        const k = sl.near * sl.near * (3 - 2 * sl.near), hi = sl.ext && extFull ? wallH : Math.max(sl.low ? cutLow : HD_WALL, sl.minTop), lo = sl.ext && extFull ? wallH : cutLow; // (a wall in front of you sinks all the way, even one kept tall for a balcony on its far side)
        const sink = sinkFor(hi + (lo - hi) * k, f);
        im.setMatrixAt(i, M4.makeTranslation(sl.x + 0.5, wallH / 2 + sink, sl.y + 0.5)); dirty = true;
        if (sl.bricks) for (const [set, j] of sl.bricks) { brickIms[set].setMatrixAt(j, MB.makeTranslation(0, sink, 0).multiply(brickBase[set][j])); brickIms[set].instanceMatrix.needsUpdate = true; } // (its proud stones go with it)
      });
      if (dirty) im.instanceMatrix.needsUpdate = true;
    }
  };
  const lowWalls = { set(f) {
    placeWalls(f);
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
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (open(x + dx, y + dy) && !s.struct[`${x + dx},${y + dy}`] && cell(x + dx, y + dy) !== "_" && !moving) shadowFaces.push([x, y, dx, dy]);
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
  const ceilMat = new THREE.MeshLambertMaterial({ map: ceilTex, alphaMap: ceilAlphaTex, alphaTest: 0.5 });
  if (BR) { // it sags as the walls swell (the plane lies flat with its y along the map's y, and its z pointing down)
    ceilMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uBT; uniform vec2 uBC; uniform float uSag;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          { vec2 wxz = vec2(position.x + ${(m.w / 2).toFixed(1)}, position.y + ${(m.h / 2).toFixed(1)}); transformed.z += uSag * (0.5 + 0.5 * sin(uBT - length(wxz - uBC) * 0.11)); }`);
    };
    ceilMat.customProgramCacheKey = () => "ceilBreath";
  }
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h, BR ? m.w : 1, BR ? m.h : 1), ceilMat);
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(m.w / 2, wallH, m.h / 2); ceiling.visible = false;
  scene.add(ceiling);
  let mazeCeil = null;
  if (NW) {
    const bw = NW.x1 - NW.x0 + 3 - 0.04, bd = NW.y1 - NW.y0 + 3 - 0.04, t = ceilTex.clone(); t.repeat.set(bw / 2, bd / 2); t.needsUpdate = true;
    const vault = new THREE.MeshLambertMaterial({ map: t });
    mazeCeil = new THREE.Mesh(new THREE.BoxGeometry(bw, wallH, bd), [masonry, masonry, vault, vault, masonry, masonry]); // (stone sides: a block of the tower coming down)
    mazeCeil.position.set((NW.x0 + NW.x1 + 1) / 2, wallH * 1.5, (NW.y0 + NW.y1 + 1) / 2); mazeCeil.visible = false; scene.add(mazeCeil);
  }

  // ---- chasms ("_"): holes in the floor, and the stone going down, darkening, into a dark with a faint light far below
  const chasms = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (cell(x, y) === "_") chasms.push([x, y]);
  const pitDepth = s.plan.chasm?.depth || 14;
  let pitGlow = null, pitMist = [];
  if (chasms.length) {
    const hole = document.createElement("canvas"); hole.width = m.w; hole.height = m.h; const hg = hole.getContext("2d");
    hg.fillStyle = "#fff"; hg.fillRect(0, 0, m.w, m.h); hg.fillStyle = "#000"; for (const [x, y] of chasms) hg.fillRect(x, y, 1, 1);
    const holeTex = new THREE.CanvasTexture(hole); holeTex.magFilter = holeTex.minFilter = THREE.NearestFilter; holeTex.generateMipmaps = false;
    flagMat.alphaMap = holeTex; flagMat.alphaTest = 0.5; flagMat.needsUpdate = true;
    // the sides of the drop: a strip of masonry down each edge, facing in, lit at the top and black at the bottom
    const pos = [], col = [], idx = [], D = pitDepth;
    const BANDS = [[0, 1], [-0.25, 0.85], [-1.2, 0.32], [-3.5, 0.1], [-D, 0.015]]; // the lip catches the light; below it the stone falls away into black
    const strip = (ax, az, bx, bz) => {
      for (let b = 0; b < BANDS.length - 1; b++) {
        const [y0, c0] = BANDS[b], [y1, c1] = BANDS[b + 1], i = pos.length / 3;
        pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az); col.push(c0, c0, c0 * 1.05, c0, c0, c0 * 1.05, c1, c1 * 0.9, c1 * 1.2, c1, c1 * 0.9, c1 * 1.2); idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
    };
    for (const [x, y] of chasms) {
      if (cell(x + 1, y) !== "_") strip(x + 1, y + 1, x + 1, y);
      if (cell(x - 1, y) !== "_") strip(x, y, x, y + 1);
      if (cell(x, y + 1) !== "_") strip(x, y + 1, x + 1, y + 1);
      if (cell(x, y - 1) !== "_") strip(x + 1, y, x, y);
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); pg.setIndex(idx); pg.computeVertexNormals();
    scene.add(new THREE.Mesh(pg, worldUV(new THREE.MeshLambertMaterial({ map: masonTex, bumpMap: masonBump, bumpScale: 2.2, vertexColors: true }))));
    const bottom = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshBasicMaterial({ color: 0x020104 }));
    bottom.rotation.x = -Math.PI / 2; bottom.position.set(m.w / 2, -D, m.h / 2); scene.add(bottom);
    pitGlow = new THREE.PointLight(0x7a4aff, 0, 13, 1.3); scene.add(pitGlow); // something pale, very far down
    // mist far down, in two layers that drift past each other: you see how deep it goes by how slowly they move
    const mc = document.createElement("canvas"); mc.width = mc.height = 256; const mg = mc.getContext("2d");
    for (let i = 0; i < 70; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 18 + Math.random() * 46, gr = mg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.18)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { mg.fillStyle = gr; mg.save(); mg.translate(ox, oy); mg.fillRect(x - r, y - r, r * 2, r * 2); mg.restore(); } }
    pitMist = [[-D * 0.28, 0x5a4890, 0.55, 0.02], [-D * 0.6, 0x3a2a6a, 0.4, -0.013]].map(([y, color, opacity, drift]) => {
      const t = new THREE.CanvasTexture(mc); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(m.w / 9, m.h / 9);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshBasicMaterial({ map: t, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
      pl.rotation.x = -Math.PI / 2; pl.position.set(m.w / 2, y, m.h / 2); scene.add(pl); return { t, drift };
    });
  }

  // ---- water (the drowned floor, plan.water): the deep pools (~) are holes in the floor down to dark water, with the
  // stone going down into it; the shallows (y) are a skin of water over the flagstones. Both ripple (a scrolling normal
  // map, so the torches glint on them as you move)
  const WATER_Y = -0.32, wet = !!s.plan.water, pools = [], shallows = [], waterTex = [];
  if (wet) for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { if (cell(x, y) === "~") pools.push([x, y]); else if (cell(x, y) === "y") shallows.push([x, y]); }
  function rippleTex(seed) { // a tileable normal map from a few crossing waves (whole numbers of them across, so it wraps)
    const S = 128, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"), img = g.createImageData(S, S);
    const waves = Array.from({ length: 7 }, (_, i) => ({ kx: (1 + ((i * 7 + seed) % 4)) * (i % 2 ? 1 : -1), ky: 1 + ((i * 5 + seed * 3) % 5), ph: i * 1.3 + seed, a: 1 / (1 + i * 0.5) }));
    const h = (x, y) => waves.reduce((acc, w) => acc + w.a * Math.sin((w.kx * x + w.ky * y) * 2 * Math.PI / S + w.ph), 0);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const nx = -(h(x + 1, y) - h(x - 1, y)) * 2.4, ny = -(h(x, y + 1) - h(x, y - 1)) * 2.4, l = Math.hypot(nx, ny, 1), i = (y * S + x) * 4;
      img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  if (pools.length) {
    const hole = document.createElement("canvas"); hole.width = m.w; hole.height = m.h; const hg = hole.getContext("2d");
    hg.fillStyle = "#fff"; hg.fillRect(0, 0, m.w, m.h); hg.fillStyle = "#000"; for (const [x, y] of [...chasms, ...pools]) hg.fillRect(x, y, 1, 1);
    const holeTex = new THREE.CanvasTexture(hole); holeTex.magFilter = holeTex.minFilter = THREE.NearestFilter; holeTex.generateMipmaps = false;
    flagMat.alphaMap = holeTex; flagMat.alphaTest = 0.5; flagMat.needsUpdate = true;
    // the pool's sides: wet stone, lit at the lip, going down into black water
    const pos = [], col = [], idx = [], BANDS = [[0, 0.95], [-0.3, 0.6], [-0.9, 0.2], [-2.8, 0.02]];
    const strip = (ax, az, bx, bz) => { for (let b = 0; b < BANDS.length - 1; b++) { const [y0, c0] = BANDS[b], [y1, c1] = BANDS[b + 1], i = pos.length / 3; pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az); col.push(c0 * 0.9, c0, c0, c0 * 0.9, c0, c0, c1 * 0.8, c1, c1, c1 * 0.8, c1, c1); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); } };
    const isPool = (x, y) => cell(x, y) === "~";
    for (const [x, y] of pools) {
      if (!isPool(x + 1, y)) strip(x + 1, y + 1, x + 1, y);
      if (!isPool(x - 1, y)) strip(x, y, x, y + 1);
      if (!isPool(x, y + 1)) strip(x, y + 1, x + 1, y + 1);
      if (!isPool(x, y - 1)) strip(x + 1, y, x, y);
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); pg.setIndex(idx); pg.computeVertexNormals();
    scene.add(new THREE.Mesh(pg, worldUV(new THREE.MeshLambertMaterial({ map: masonTex, bumpMap: masonBump, bumpScale: 2.2, vertexColors: true }))));
    const nTex = rippleTex(1); nTex.repeat.set(m.w / 5, m.h / 5); waterTex.push([nTex, 0.011, 0.007]);
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshPhongMaterial({ color: 0x0b2123, emissive: 0x020b0b, specular: 0x8cbab2, shininess: 70, normalMap: nTex, normalScale: new THREE.Vector2(0.7, 0.7) }));
    deep.rotation.x = -Math.PI / 2; deep.position.set(m.w / 2, WATER_Y, m.h / 2); scene.add(deep);
  }
  if (shallows.length) {
    const P = 8, a = document.createElement("canvas"); a.width = m.w * P; a.height = m.h * P; const ag = a.getContext("2d");
    ag.fillStyle = "#fff"; for (const [x, y] of shallows) ag.fillRect(x * P - 1, y * P - 1, P + 2, P + 2);
    const b = document.createElement("canvas"); b.width = a.width; b.height = a.height; const bg = b.getContext("2d");
    bg.fillStyle = "#000"; bg.fillRect(0, 0, b.width, b.height); bg.filter = `blur(${P * 0.22}px)`; bg.drawImage(a, 0, 0);
    const mask = new THREE.CanvasTexture(b); mask.colorSpace = THREE.NoColorSpace;
    const nTex = rippleTex(4); nTex.repeat.set(m.w / 3, m.h / 3); waterTex.push([nTex, -0.016, 0.012]);
    const skin = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshPhongMaterial({ color: 0x1a3836, emissive: 0x031010, specular: 0xb6ded6, shininess: 120, normalMap: nTex, normalScale: new THREE.Vector2(0.45, 0.45), transparent: true, opacity: 0.68, alphaMap: mask, depthWrite: false }));
    skin.rotation.x = -Math.PI / 2; skin.position.set(m.w / 2, 0.06, m.h / 2); skin.renderOrder = 1; scene.add(skin);
  }

  // ---- pillars, slime, torches
  const pillarMat = roundStoneMat(1);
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
  const flames = [], torchSpots = [], pillarSpots = [], capSpots = [], torchMeshes = [];
  // a torch on wall (x, y), facing open cell (x + dx, y + dy): builds its parts' matrices, returns where its flame burns
  const TORCH_LEN = s.plan.sconce ? 0.34 : 0.62, TORCH_TILT = s.plan.sconce ? 0.26 : 0.5, torchParts = []; // (a sconce, close to the wall, where the corridors are narrow)
  const UP = new THREE.Vector3(0, 1, 0), SC1 = new THREE.Vector3(1, 1, 1);
  // a torch on a wall that's cut away in explore (any wall with floor to its north) is hidden there: it would float in
  // the air over the cut wall. Its light still burns, so the room is lit the same.
  const cutT = (x, y) => open(x, y - 1) && ![[0, 1], [1, 0], [-1, 0]].some(([dx, dy]) => structAt(s, x + dx + 0.5, y + dy + 0.5));
  function torchAt(x, y, dx, dy) {
    const out = new THREE.Vector3(dx, 0, dy), face = new THREE.Vector3(x + 0.5 + dx * 0.5, 0, y + 0.5 + dy * 0.5);
    const dir = UP.clone().multiplyScalar(Math.cos(TORCH_TILT)).addScaledVector(out, Math.sin(TORCH_TILT));
    const tilt = new THREE.Quaternion().setFromUnitVectors(UP, dir), flat = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(dx, dy));
    const base = face.clone().addScaledVector(out, 0.05).setY(TORCH_Y - 0.36), tip = base.clone().addScaledVector(dir, TORCH_LEN);
    const mid = base.clone().addScaledVector(dir, TORCH_LEN / 2), head = tip.clone().addScaledVector(dir, -0.03);
    const band = face.clone().addScaledVector(out, 0.1).setY(base.y + 0.18), plate = face.clone().addScaledVector(out, 0.015).setY(base.y + 0.16);
    torchParts.push({ x, y, dx, dy, cut: cutT(x, y), stick: new THREE.Matrix4().compose(mid, tilt, SC1), head: new THREE.Matrix4().compose(head, tilt, SC1),
      band: new THREE.Matrix4().compose(band, flat, SC1), plate: new THREE.Matrix4().compose(plate, flat, SC1) });
    return tip;
  }
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const c = cell(x, y);
    if (c === "|") {
      pillarSpots.push({ x, y });
      for (const yy of [0.09, wallH - 0.09]) capSpots.push({ x, y, yy });
    } else if (c === "~") {
      const tex = wet ? null : nearest(new THREE.CanvasTexture(slimeTile(0, x * 7 + y * 13))); // (on the drowned floor it's water, drawn above)
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex }));
      pl.rotation.x = -Math.PI / 2; pl.position.set(x + 0.5, 0.012, y + 0.5); pl.visible = !wet;
      const ice = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02), iceMat.clone()); ice.rotation.x = -Math.PI / 2; ice.rotation.z = ((x * 3 + y) % 4) * Math.PI / 2;
      ice.position.set(x + 0.5, 0.022, y + 0.5); ice.visible = false; scene.add(ice);
      scene.add(pl); slimes.push({ tex, x, y, ice, key: `${x},${y}` });
    } else if (c === "T") {
      const tf = s.plan.torchFace?.[`${x},${y}`]; // (a floor can say which face of the wall the torch is on)
      const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => open(x + dx, y + dy) && (!tf || (tf[0] === dx && tf[1] === dy)));
      for (const [dx, dy] of faces) {
        const tip = torchAt(x, y, dx, dy);
        const fx = tip.x + dx * 0.02, fy = tip.y + 0.035, fz = tip.z + dy * 0.02; // on top of the wrapped head, so it burns round it
        const fl = F.add({ x: fx, y: fy, z: fz, size: s.plan.sconce ? 0.52 : 0.62 });
        const dr = s.plan.draft?.[`${x},${y},${dx},${dy}`]; if (dr) fl.lean = [dr[0] * 0.62, dr[1] * 0.62]; // (the narrowing: every flame leans toward the way out)
        flames.push({ fl, key: `${x},${y}`, cut: cutT(x, y), wx: x, wy: y, dx, dy, at: [fx, fy, fz] });
      }
      if (faces.length) { const [dx, dy] = faces[0]; torchSpots.push({ x: x + 0.5 + dx * 0.9, y: TORCH_Y + 0.25, z: y + 0.5 + dy * 0.9, bx: x + 0.5 + dx * 0.9, bz: y + 0.5 + dy * 0.9, ph: Math.random() * 10, key: `${x},${y}`, dx, dy, wx: x, wy: y }); }
    } else if (c === "L") { // a lamp post on the road: a green flame in an iron cage
      const fl = F.add({ x: x + 0.5, y: 2.3, z: y + 0.5, size: 0.4, fog: 1 });
      flames.push({ fl, key: `${x},${y}` });
      torchSpots.push({ x: x + 0.5, y: 2.5, z: y + 0.5, ph: Math.random() * 10, key: `${x},${y}` });
    }
  }
  // the stair over the void: a lamp on an iron post at each landing (always burning; they repeat with the flights)
  if (s.plan.stairLamps) {
    const postGeo = new THREE.CylinderGeometry(0.03, 0.04, 1.3, 6), postMat = new THREE.MeshLambertMaterial({ color: 0x14101c });
    const cageGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.2, 6, 1, true), cageMat = new THREE.MeshLambertMaterial({ color: 0x0c0a12, side: THREE.DoubleSide });
    s.plan.stairLamps.forEach(([x, z, h], i) => {
      const post = new THREE.Mesh(postGeo, postMat); post.position.set(x, h - 0.5 + 0.65, z); scene.add(post); // (from under the slab up past the tread)
      const cage = new THREE.Mesh(cageGeo, cageMat); cage.position.set(x, h + 0.95, z); scene.add(cage);
      const fl = F.add({ x, y: h + 0.86, z, size: 0.3, fog: 1 });
      flames.push({ fl, key: "lamp", always: true });
      torchSpots.push({ x, y: h + 1.0, z, ph: i * 0.7, key: "lamp", always: true });
    });
  }
  pillarIm = batch(pillarGeo, pillarMat, pillarSpots, () => wallH / 2);
  capIm = batch(capGeo, capMat, capSpots, (sl) => sl.yy);
  // the torches themselves: a black stick leaning out from an iron bracket on a dark wall plate, its head wrapped and charred
  { const n = torchParts.length;
    if (n) {
      const blackMat = new THREE.MeshLambertMaterial({ color: 0x08060c }), charMat = new THREE.MeshLambertMaterial({ color: 0x1c1410, emissive: 0x0a0402 });
      const parts = [
        [new THREE.CylinderGeometry(0.038, 0.05, TORCH_LEN, 6), blackMat, "stick"],
        [new THREE.CylinderGeometry(0.085, 0.055, 0.16, 8), charMat, "head"],
        [new THREE.BoxGeometry(0.2, 0.06, 0.2), blackMat, "band"],
        [new THREE.BoxGeometry(0.22, 0.36, 0.03), blackMat, "plate"],
      ];
      for (const [geo, mat, key] of parts) {
        const im = new THREE.InstancedMesh(geo, mat, n);
        torchParts.forEach((tp, i) => im.setMatrixAt(i, tp[key]));
        im.computeBoundingSphere(); scene.add(im);
        torchMeshes.push([im, key]);
      }
    } }

  // ---- raised structures: ledges and the balcony (stone blocks), stepped stairs, and illusory bridges
  const topTex = nearest(new THREE.CanvasTexture(floorTile(77)));
  const blockTopMat = new THREE.MeshLambertMaterial({ map: topTex });
  const blockGeos = new Map();
  const blockGeo = (h) => { if (!blockGeos.has(h)) blockGeos.set(h, boxGeo(h)); return blockGeos.get(h); };
  const bridges = [];
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x39ff6a, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, wireframe: true });
  const deckMat = new THREE.MeshLambertMaterial({ map: rep(wallFace(311)) });
  // a floating stair (the void floor's): slabs hanging in the dark, each in its own texture (not the world-laid masonry),
  // so every flight looks exactly like the next and the stair's loop never shows
  const slabMat = roundStoneMat(1), slabGeo = new THREE.BoxGeometry(1, FLOAT_THICK, 1), stepGeo = new THREE.BoxGeometry(1, FLOAT_THICK, 0.25);
  for (const [k, st] of Object.entries(s.struct)) {
    const [x, y] = k.split(",").map(Number);
    if (st.float && (st.kind === "block" || st.kind === "stair")) {
      if (st.kind === "block") { const b = new THREE.Mesh(slabGeo, [slabMat, slabMat, blockTopMat, slabMat, slabMat, slabMat]); b.position.set(x + 0.5, st.h - FLOAT_THICK / 2, y + 0.5); scene.add(b); continue; }
      for (let i = 0; i < 4; i++) {
        const y0 = y + 1 - i * 0.25, top = topAt(s, x + 0.5, y0 - 0.125);
        const step = new THREE.Mesh(stepGeo, slabMat); step.position.set(x + 0.5, top - FLOAT_THICK / 2, y0 - 0.125); scene.add(step);
        const tread = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.05, 0.27), capMat); tread.position.set(x + 0.5, top, y0 - 0.125); scene.add(tread);
      }
      continue;
    }
    if (st.kind === "block") {
      const side = stoneMat((x + y) % 4);
      const b = new THREE.Mesh(blockGeo(st.h), [side, side, blockTopMat, blockTopMat, side, side]);
      b.position.set(x + 0.5, st.h / 2, y + 0.5); scene.add(b);
    } else if (st.kind === "stair") {
      // four steps per cell, rising toward the stair's high end (north)
      for (let i = 0; i < 4; i++) {
        const y0 = y + 1 - i * 0.25, top = topAt(s, x + 0.5, y0 - 0.125);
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

  const outdoors = m.ox > 0 ? buildOutdoors(scene, s, { wallH, stoneMat, roundStoneMat, boxGeo }) : null; // the deeper floors have no outdoors
  let outK = m.ox > 0 ? 1 : 0, lostK = 0; // how far outside you are (0 indoors, 1 out under the sky); how deep in the lost wood (smoothed)
  const selfLight = new THREE.PointLight(0xc8ffd8, 1, 3.2, 1.3); scene.add(selfLight);
  // your own flames (staff flame, Ember Cloak, wisps) burn in your colour
  const cloakFlames = [0, 1, 2, 3].map(() => { const f = F.add({ size: 0.34, palette: "theme" }); f.visible = false; return f; });
  // wisps (floating flames from the Fire + Levitate weave) and the ward bubble
  const wispLights = [0, 1].map(() => { const L = new THREE.PointLight(0x39ff6a, 0, 6, 1.3); scene.add(L); return L; });
  const wispFlames = [];
  const wardBubble = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9a86c4, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  wardBubble.visible = false; scene.add(wardBubble);
  const staffFlame = F.add({ size: 0.32, palette: "theme" }); staffFlame.visible = false;
  // the glow of the crystal on the hero's staff (explore view)
  const orbGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); orbGlow.visible = false; scene.add(orbGlow);
  // a fixed pool of torch lights, moved to the torches nearest the camera each frame (keeps the shader cheap)
  // torchlight: the flames are bright green, but the light they throw is a paler mint, so lit stone keeps its own greys
  // and violets (pure green light turned every wall to green glass)
  const torchLights = Array.from({ length: TORCH_LIGHTS }, () => { const L = new THREE.PointLight(0x9cffb8, 0, 7.5, 1.25); scene.add(L); return L; });
  const shotLights = Array.from({ length: SHOT_LIGHTS }, () => { const L = new THREE.PointLight(0x39ff6a, 0, 4, 1.4); scene.add(L); return L; });
  const itemLights = Array.from({ length: ITEM_LIGHTS }, () => { const L = new THREE.PointLight(0x39ff6a, 0, 2.6, 2); scene.add(L); return L; });

  // ---- doors: the iron door sinks into the floor; the portcullis rises
  const doors = [];
  // the locked door: the side view's painted oak door (art/castle-side/door.png) set in stone, once it has loaded
  const doorCv = document.createElement("canvas"); doorCv.width = 256; doorCv.height = Math.round(256 * wallH);
  { const g = doorCv.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(doorTile(false), 0, 0, 256, doorCv.height); }
  const doorTex = new THREE.CanvasTexture(doorCv); doorTex.colorSpace = THREE.SRGBColorSpace; doorTex.anisotropy = 4;
  const doorMat = new THREE.MeshLambertMaterial({ map: doorTex });
  Promise.all(["door", "wall"].map((n) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "art/castle-side/" + n + ".png"; }))).then(([door, wall]) => {
    if (!door || !wall) return;
    const g = doorCv.getContext("2d"), H = doorCv.height, dh = Math.round(256 * 2.5);
    const pat = g.createPattern(wall, "repeat"); pat.setTransform(new DOMMatrix().scale(0.5)); g.fillStyle = pat; g.fillRect(0, 0, 256, H);
    g.fillStyle = "rgba(14,10,22,.25)"; g.fillRect(0, 0, 256, H);
    g.drawImage(door, 0, H - dh, 256, dh); doorTex.needsUpdate = true;
  });
  // painted bookcases for the library shelves (art/castle-side/bookcase.png), once loaded
  { const im = new Image(); im.onload = () => { const t = new THREE.CanvasTexture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(1, 1 / 1.5); for (const ms of shelfMats) { ms[0].map = t; ms[0].needsUpdate = true; } }; im.src = "art/castle-side/bookcase.png"; }
  const barMat = new THREE.MeshLambertMaterial({ color: 0x3a3442, emissive: 0x0a0810 });
  for (const d of Object.values(s.doors)) {
    const alongZ = isWall(d.x, d.y - 1) && isWall(d.x, d.y + 1);
    let mesh;
    if (d.kind === "D") mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH, 1), doorMat);
    else {
      mesh = new THREE.Group();
      for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, wallH, 6), barMat); b.position.x = -0.42 + i * 0.168; mesh.add(b);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), barMat); tip.rotation.x = Math.PI; tip.position.set(b.position.x, -wallH / 2 - 0.08, 0); mesh.add(tip); } // a spike on each bar
      for (const yy of [-0.5, 0.3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.06), barMat); b.position.y = yy; mesh.add(b); }
    }
    mesh.position.set(d.x + 0.5, wallH / 2, d.y + 0.5);
    mesh.rotation.y = d.kind === "D" ? (alongZ ? 0 : Math.PI / 2) : (alongZ ? Math.PI / 2 : 0);
    scene.add(mesh);
    doors.push({ d, mesh });
  }
  // ---- buttons set into walls: a ring of dark iron round a stone with a green rune; struck, it sinks and goes dim
  const buttons = [];
  { const runeC = document.createElement("canvas"); runeC.width = runeC.height = 32; const g = runeC.getContext("2d");
    g.fillStyle = "#2a2433"; g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.lineCap = "round"; g.beginPath(); g.moveTo(16, 6); g.lineTo(16, 26); g.moveTo(16, 12); g.lineTo(9, 7); g.moveTo(16, 12); g.lineTo(23, 7); g.moveTo(16, 19); g.lineTo(10, 25); g.moveTo(16, 19); g.lineTo(22, 25); g.stroke();
    const runeTex = new THREE.CanvasTexture(runeC); runeTex.colorSpace = THREE.SRGBColorSpace;
    const ringGeo2 = new THREE.CylinderGeometry(0.2, 0.22, 0.06, 16), stoneGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 16);
    const ringMat = new THREE.MeshLambertMaterial({ color: 0x17121f });
    for (const b of Object.values(s.buttons || {})) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!open(b.x + dx, b.y + dy)) continue;
      const g = new THREE.Group(); g.position.set(b.x + 0.5 + dx * 0.5, 1.15, b.y + 0.5 + dy * 0.5); g.rotation.y = Math.atan2(dx, dy);
      const ring = new THREE.Mesh(ringGeo2, ringMat); ring.rotation.x = Math.PI / 2; ring.position.z = 0.02; g.add(ring);
      const mat = new THREE.MeshLambertMaterial({ map: runeTex, emissiveMap: runeTex, emissive: 0x39ff6a, emissiveIntensity: 1 });
      const stone = new THREE.Mesh(stoneGeo, [new THREE.MeshLambertMaterial({ color: 0x2a2433 }), mat, mat]); stone.rotation.x = Math.PI / 2; stone.position.z = 0.06; g.add(stone);
      const glow = new THREE.PointLight(0x39ff6a, 0.8, 2.2, 1.5); glow.position.z = 0.3; g.add(glow);
      scene.add(g); buttons.push({ b, g, stone, mat, glow, wx: b.x, wy: b.y, dx, dy, at: g.position.clone() });
    }
  }
  // ---- bookcases that hide doorways: a full-height painted case under a stone lintel; Levitate slides it into the wall
  const movers = [];
  { const kMat = new THREE.MeshLambertMaterial({ map: rep(shelfTile(7)) });
    const im = new Image(); im.onload = () => { const t = new THREE.CanvasTexture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; kMat.map = t; kMat.needsUpdate = true; }; im.src = "art/castle-side/bookcase.png";
    const H = 2.3, caseGeo = new THREE.BoxGeometry(1, H, 0.86);
    for (const sh of Object.values(s.shelves || {})) {
      const facesNS = open(sh.x, sh.y - 1) || open(sh.x, sh.y + 1); // a doorway in an east-west wall: it slides east or west
      const [sx, sy] = facesNS ? (isWall(sh.x + 1, sh.y) ? [1, 0] : [-1, 0]) : (isWall(sh.x, sh.y + 1) ? [0, 1] : [0, -1]);
      const box = new THREE.Mesh(caseGeo, [plankMat, plankMat, plankMat, plankMat, kMat, kMat]); box.rotation.y = facesNS ? 0 : Math.PI / 2;
      box.position.set(sh.x + 0.5, H / 2, sh.y + 0.5); scene.add(box);
      const lintel = new THREE.Mesh(boxGeo(wallH - H), [masonry, masonry, topMat, topMat, masonry, masonry]); lintel.position.set(sh.x + 0.5, H + (wallH - H) / 2, sh.y + 0.5); scene.add(lintel);
      movers.push({ sh, box, lintel, sx, sy, H });
    }
  }

  // ---- stairs out
  const ex = m.exit;
  // the way out: a circle of runes in your colour, turning slowly, motes rising off it (drawn once; coloured by the material)
  const exTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
    g.translate(128, 128); g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.lineCap = "round";
    for (const [r, w] of [[118, 5], [100, 3], [56, 4], [40, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    g.font = "bold 22px Georgia"; g.textAlign = "center"; g.textBaseline = "middle";
    const R = "ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗ";
    for (let i = 0; i < 20; i++) { g.save(); g.rotate((i / 20) * Math.PI * 2); g.fillText(R[i], 0, -109); g.restore(); }
    g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.moveTo(Math.cos(a) * 56, Math.sin(a) * 56); g.lineTo(Math.cos(a + Math.PI * 2 / 3) * 56, Math.sin(a + Math.PI * 2 / 3) * 56); } g.stroke();
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 40); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(-40, -40, 80, 80);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const exitPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: exTex, color: theme.hex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  exitPlane.rotation.x = -Math.PI / 2; exitPlane.position.set(ex.x + 0.5, surfaces(s, ex.x + 0.5, ex.y + 0.5)[0] + 0.013, ex.y + 0.5); scene.add(exitPlane);
  const exitLight = new THREE.PointLight(0x39ff6a, 3, 4, 1.5); exitLight.position.set(ex.x + 0.5, 0.6, ex.y + 0.5); scene.add(exitLight);
  // the void floor's stairs out: a tall column of light over them, seen across the dark once you're down there
  // (only then: from the stair above it would give the loop away)
  const beacon = (() => {
    if (!s.plan.beacon) return null;
    const c = document.createElement("canvas"); c.width = 8; c.height = 128; const g = c.getContext("2d"), gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(0.15, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: theme.hex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 16, 16, 1, true), mat); m.position.set(ex.x + 0.5, 8, ex.y + 0.5); m.visible = false; scene.add(m);
    return m;
  })();

  // ---- a rune on each cracked wall: carved strokes glowing green (shown in every view)
  const runeC = document.createElement("canvas"); runeC.width = runeC.height = 128;
  { const g = runeC.getContext("2d"); g.lineCap = g.lineJoin = "round";
    const strokes = () => { g.beginPath(); g.moveTo(64, 14); g.lineTo(64, 112); g.moveTo(34, 38); g.lineTo(64, 58); g.lineTo(94, 38); g.moveTo(30, 76); g.lineTo(30, 104); g.lineTo(64, 92); g.lineTo(98, 104); g.lineTo(98, 76); g.moveTo(22, 12); g.lineTo(30, 30); g.moveTo(106, 12); g.lineTo(98, 30); g.stroke(); };
    g.shadowColor = PAL["9"]; g.shadowBlur = 18; g.strokeStyle = "rgba(57,255,106,.55)"; g.lineWidth = 14; strokes();
    g.shadowBlur = 6; g.strokeStyle = PAL["9"]; g.lineWidth = 6; strokes();
    g.shadowBlur = 0; g.strokeStyle = "#d8ffe2"; g.lineWidth = 2; strokes(); }
  const runeTex = new THREE.CanvasTexture(runeC); runeTex.colorSpace = THREE.SRGBColorSpace;
  const runeMat = new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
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
  const SELF_LIT = 0x2e2e2e;
  function billboard(size = 1, shadow = true) {
    const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, emissive: SELF_LIT });
    const mesh = new THREE.Mesh(planeGeo, mat); mesh.scale.set(size, size, 1);
    const sh = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set(size * 0.7, size * 0.7, 1); sh.visible = shadow;
    scene.add(mesh, sh);
    return {
      mesh, sh, size,
      set(canvasOrTex, x, y, lift, yaw) {
        mat.map = canvasOrTex.isTexture ? canvasOrTex : spriteTex(canvasOrTex);
        // a little light of its own (as the wizard has), so a sprite in the room's shadow keeps its colours instead of going muddy
        if (mat.emissiveMap !== mat.map) { if (!mat.emissiveMap) mat.needsUpdate = true; mat.emissiveMap = mat.map; }
        mesh.position.set(x, size / 2 + lift, y); mesh.rotation.y = yaw;
        sh.position.set(x, 0.015, y);
      },
      flash(on, hex = 0x39ff6a) { mat.emissive.setHex(on ? hex : SELF_LIT); },
      hide(h) { mesh.visible = !h; sh.visible = !h && shadow; },
      dispose() { scene.remove(mesh, sh); mat.dispose(); },
    };
  }
  const bbs = new Map(); // thing -> billboard
  const dblKeys = [{}, {}, {}]; // grows as needed (the hall of mirrors has two dozen)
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
  // the wyrm is a 3D model now (dragon3d.js); the old billboards only keep his shadow and the light in his mouth
  let dragon3d = null, kraken3d = null, frameDt = 1 / 60;
  function drawDragon(e, t) {
    const D = dragonParts();
    dragon3d ||= createDragon3D(THREE, scene);
    dragon3d.update(e, t, frameDt);
    D.body.visible = D.head.visible = false; for (const m of D.neck) m.visible = false;
    D.sh.visible = e.alive; D.sh.position.set(e.x, 0.016, e.y);
    if (!e.alive) { D.mouth.intensity = 0; return; }
    const mx = Math.cos(e.headAng), mz = Math.sin(e.headAng);
    D.mouth.position.set(e.head.x + mx * 1.0, e.headH - 0.1, e.head.y + mz * 1.0);
    D.mouth.intensity = (e.state === "rear" || e.state === "breath" || e.state === "coil") ? 3 + Math.sin(t * 30) * 0.4 : 0.3;
    
  }
  // ---- the shade: the hero's own rig, in his pose, filled with dark; only his eyes burn (in your colour) ----
  const SP = 2, shades = new Map();
  function shadeTex(e, camX, camZ, t) {
    let S = shades.get(e);
    if (!S) {
      const c = document.createElement("canvas"); c.width = c.height = HERO_FRAME * SP; const tmp = document.createElement("canvas"); tmp.width = tmp.height = c.width;
      S = { c, g: c.getContext("2d"), tmp, tg: tmp.getContext("2d"), tex: new THREE.CanvasTexture(c), next: 0 }; S.tex.colorSpace = THREE.SRGBColorSpace; shades.set(e, S);
    }
    if (t < S.next || !heroRig()) return S.tex;
    S.next = t + 1 / 20;
    // which way it looks, seen from here: coming at you (its face), going away (its back), or across
    const mx = e.mvx || 0, my = e.mvy || 0, moving = Math.hypot(mx, my) > 0.05, hx = moving ? mx : s.p.x - e.x, hy = moving ? my : s.p.y - e.y;
    const tx = camX - e.x, tz = camZ - e.y, tl = Math.hypot(tx, tz) || 1, hl = Math.hypot(hx, hy) || 1, along = (hx * tx + hy * tz) / (hl * tl), across = (hx * -tz + hy * tx) / (hl * tl);
    const dir = along > 0.55 ? "down" : along < -0.55 ? "up" : across > 0 ? "right" : "left";
    e._walk = (e._walk || 0) + Math.hypot(mx, my) * (1 / 20) * 1.6;
    const pose = { dir, moving, walk: e._walk, melee: e.state === "strike" ? 0.12 : e.state === "wind" ? 0.28 : 0, cast: 0, aim: { x: 0, y: 1 } };
    const W = S.c.width, tg = S.tg; tg.clearRect(0, 0, W, W);
    drawHero(tg, pose, { ppu: SP, t, eyes: 0 });
    tg.globalCompositeOperation = "source-in"; tg.fillStyle = "#06040b"; tg.fillRect(0, 0, W, W); tg.globalCompositeOperation = "source-over";
    const g = S.g; g.clearRect(0, 0, W, W); g.save(); g.shadowColor = "rgba(110,80,190,.5)"; g.shadowBlur = 6; g.drawImage(S.tmp, 0, 0); g.restore(); // a cold smoke round its edge
    const R = heroRig(), view = dir === "down" ? "front" : dir === "up" ? "back" : "side", flip = dir === "left";
    if (view !== "back") for (const [ex, eh] of R[view].eyes) {
      const x = (HERO_CX + (flip ? -ex : ex)) * SP, y = (HERO_FEET - eh) * SP;
      for (const [r, col, a] of [[5, theme.spell[5], 0.55], [2.2, theme.spell[6], 1], [1, "#ffffff", 1]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)"); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.globalAlpha = 1;
    }
    S.tex.needsUpdate = true;
    return S.tex;
  }
  // ---- a cinder's own fire: green flames on its head and shoulders, out while it's frozen ----
  const cinderFires = new Map();
  function cinderFire(e, show, x, y, h, t) {
    let L = cinderFires.get(e);
    if (!L) { L = [[0, 1.62, 0.5], [-0.16, 1.38, 0.38], [0.17, 1.4, 0.36], [0.02, 1.15, 0.3]].map(([ox, oh, sz]) => ({ ox, oh, sz, f: F.add({ x, y: h + oh, z: y, size: sz, palette: "green" }) })); cinderFires.set(e, L); }
    const k = 1 + Math.min(1, e.flare || 0) * 0.8; // (fed: it flares)
    for (const q of L) { q.f.visible = show; if (!show) continue; q.f.x = x + q.ox * Math.cos(t * 0.7); q.f.z = y + q.ox * Math.sin(t * 0.7); q.f.y = h + q.oh * (e.state === "dead" ? 0.2 : 1); q.f.size = q.sz * k * (e.lift > 0 ? 0.7 : 1); }
  }
  // ---- the keen: a ring of sound going out through the walls ----
  const keenRings = [];
  const keenGeo = new THREE.RingGeometry(0.9, 1, 64);
  function keenWave(x, y, r = 8.5) {
    const m = new THREE.Mesh(keenGeo, new THREE.MeshBasicMaterial({ color: 0xcfc4ff, transparent: true, opacity: 0.7, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.6, y); m.renderOrder = 5; scene.add(m); keenRings.push({ m, t: 0, r });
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

  const SHOT_COLOR = { ice: 0xc8c0ff, lift: 0x9a86c4 };
  const KEEN_UP = 1.4; // (the mourner's wind-up, as game.js has it)
  let inkC = null;
  const inkBlob = () => inkC ||= (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d");
    const gr = g.createRadialGradient(13, 12, 1, 16, 16, 13); gr.addColorStop(0, "#3a2a4a"); gr.addColorStop(0.35, "#120a1a"); gr.addColorStop(1, "#05030a"); g.fillStyle = gr;
    g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, r = 11 + Math.sin(i * 2.7) * 2.2; g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r); } g.fill();
    g.fillStyle = "rgba(200,190,230,.55)"; g.beginPath(); g.ellipse(12, 11, 3, 2, -0.6, 0, 7); g.fill(); return c; })();

  // ---- particles: little squares that fly and fall
  const puffGeo = new THREE.PlaneGeometry(1, 1);
  const puffMats = Object.fromEntries(Object.entries(PAL).map(([k, c]) => [k, new THREE.MeshBasicMaterial({ color: c, fog: false, side: THREE.DoubleSide })]));
  let parts = [];
  // your fireballs and their explosions (fire-fx.js)
  const fireFx = createFireFx(THREE, scene, { floorAt: (x, z) => surfaces(s, x, z)[0] ?? 0, solid: (x, z) => isWall(Math.floor(x), Math.floor(z)) });
  function burst(x, z, n, colors = ["9", "a", "4", "8"], y = 0.6, speed = 1, size = 0.08) {
    // anything that glows (spell colours, green fire, your colour) bursts into glowing sparks; stone and bone stay as chips
    if (colors.some((c) => "9aSUVW".includes(c))) { fireFx.spray(x, y, z, n, colors.map((c) => PAL[c]), speed, size * (view > 0.5 ? 0.55 : 0.8)); return; }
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
    fireFx.boltGlow(pts.map(([x, z, h]) => [x, h, z]));
    const [lx, lz, lh] = pts[pts.length - 1];
    boltLight.position.set(lx, lh + 0.3, lz); boltLight.intensity = 12;
    bolts.push({ meshes, life: 0.22 });
  }

  let view = 0;
  function blend(f) {
    view = f;
    const L = (a, b) => a + (b - a) * f;
    lowWalls.set(f);
    decor.blend(f);
    ceiling.visible = f > 0.9 && !s.plan.void; // (over the void there's only dark)
    if (mazeCeil) mazeCeil.visible = f > 0.9;
    webs.visible = f > 0.9;
    contact.visible = f > 0.9;
    motes.material.size = L(HD.mote, FP.mote);
  }

  // ---- every frame: animate the castle and line the sprites up with the game state
  let slimeT = 0;
  const tmp = new THREE.Vector3();
  function tick(t, dt, camera, wizardTex, camYaw) {
    frameDt = dt;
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
    // walls on the camera's side of you, close enough to hide you, ease down (explore only)
    if (view < 0.5) {
      const ux = cx - s.p.x, uz = cz - s.p.y, ul = Math.hypot(ux, uz) || 1, dx = ux / ul, dz = uz / ul, px = s.p.x, pz = s.p.y;
      nearFn = (sl) => { const wx = sl.x + 0.5 - px, wz = sl.y + 0.5 - pz, along = wx * dx + wz * dz, side = Math.abs(wx * dz - wz * dx); return along > 0.7 && along < 9 && side < 2.2 + along * 0.55; };
      placeWalls(view, dt);
    }
    const mix = (a, b, k) => a + (b - a) * k;
    scene.fog.density = mix(mix(HD.fog, FP.fog, view), mix(mix(OUT_HD.fog, OUT_FP.fog, view), mix(LOST_HD_FOG, LOST_FP_FOG, view), lostK), outK) * (s.plan.fogK || 1); // some floors hide their edges in thicker fog
    hemi.intensity = mix(mix(HD.ambient, FP.ambient, view), mix(OUT_HD.ambient, OUT_FP.ambient, view), outK) + flash * 1.4;
    keyLight.intensity = mix(HD.key, FP.key, view) * (1 - outK) * (s.plan.haze ? 0.4 : 1);
    scene.fog.color.copy(FOG_IN).lerp(FOG_OUT, outK).lerp(FOG_LOST, outK * lostK * view);
    if (s.plan.haze) { scene.fog.color.setHex(s.plan.haze); hemi.intensity *= s.plan.bright || 1; } // a floor with its own air (the hall of mirrors: pale and silvery)
    scene.background.copy(scene.fog.color);
    hemi.color.copy(SKY_IN).lerp(SKY_OUT, outK);
    // a torch on a wall that's sunk out of the way (in explore) goes with it: hidden, though its light still burns
    const slotAt = (k) => wallSlotAt.get(k);
    const torchGone = (k, cut) => !fp && (cut || (slotAt(k)?.near || 0) > 0.5);
    for (const f of flames) {
      f.fl.visible = (f.always || s.lit.has(f.key)) && !torchGone(f.key, f.cut);
      if (f.fl.visible && Math.random() < dt * 1.2 && Math.abs(f.fl.x - cx) + Math.abs(f.fl.z - cz) < 14) fireFx.ember(f.fl.x, f.fl.y + 0.3, f.fl.z, undefined, undefined, f.fl.lean[0] * 1.4, f.fl.lean[1] * 1.4); // now and then an ember drifts up (with the draught, if there is one)
    }
    // walls that move: the narrowing (how far in they've come; when they meet, or when you get out, they slam) and the
    // breathing (a slow swell rolling through the building); the ceiling comes down or sags with them
    let pushOf = null;
    if (moving) {
      const nr = s.narrow; let kv = nr ? nr.k : 0;
      if (nr?.state === "crushed") kv = 1 + Math.min(1, nr.t / 0.3) * 0.45;
      if (nr?.state === "escaped") kv = Math.min(1.45, (nr.kEsc ??= nr.k) + nr.t * 1.6);
      U.uSq.value = NW ? Math.min(0.34, 0.24 * kv) : 0;
      if (mazeCeil) mazeCeil.position.y = Math.max(1.2, wallH - (wallH - 1.6) * Math.pow(kv, 1.2)) + wallH / 2;
      if (BR) { U.uBT.value = (t / BR.period) * Math.PI * 2; U.uBreath.value = BR.amp; U.uSag.value = BR.sag; }
      const inMaze = (x, y, dx, dy) => sqOf(x, y)[dx === 1 ? 0 : dx === -1 ? 1 : dy === 1 ? 2 : 3] === 1;
      pushOf = (x, y, dx, dy, h) => (NW ? (inMaze(x, y, dx, dy) ? U.uSq.value : 0) : 0) + (BR ? breathPush(BR.amp, U.uBT.value, x + 0.5 + dx * 0.5, y + 0.5 + dy * 0.5, h, wallH, m.w / 2, m.h / 2) : 0);
      for (const f of flames) if (f.at) { const k = pushOf(f.wx, f.wy, f.dx, f.dy, f.at[1]); f.fl.x = f.at[0] + f.dx * k; f.fl.z = f.at[2] + f.dy * k; }
      for (const ts of torchSpots) if (ts.bx !== undefined) { const k = pushOf(ts.wx, ts.wy, ts.dx, ts.dy, ts.y); ts.x = ts.bx + ts.dx * k; ts.z = ts.bz + ts.dy * k; }
      for (const bt of buttons) { const k = pushOf(bt.wx, bt.wy, bt.dx, bt.dy, 1.15); bt.g.position.set(bt.at.x + bt.dx * k, bt.at.y, bt.at.z + bt.dy * k); }
    }
    let torchDirty = false;
    torchParts.forEach((tp, i) => { const gone = torchGone(`${tp.x},${tp.y}`, tp.cut); if (gone === tp.gone && !pushOf) return; tp.gone = gone; torchDirty = true;
      const k = pushOf && !gone ? pushOf(tp.x, tp.y, tp.dx, tp.dy, TORCH_Y) : 0;
      if (k) MT.makeTranslation(tp.dx * k, 0, tp.dy * k);
      for (const [im, key] of torchMeshes) im.setMatrixAt(i, gone ? ZERO_M4 : k ? M4.multiplyMatrices(MT, tp[key]) : tp[key]); });
    if (torchDirty) for (const [im] of torchMeshes) im.instanceMatrix.needsUpdate = true;
    // over a chasm: a pale light very far down, and mist rising out of it
    if (pitGlow) {
      let near = null, nd = 1e9; for (const [x, y] of chasms) { const d = Math.abs(x + 0.5 - cx) + Math.abs(y + 0.5 - cz); if (d < nd) { nd = d; near = [x, y]; } }
      pitGlow.position.set(near[0] + 0.5, -pitDepth * 0.5, near[1] + 0.5); pitGlow.intensity = 2.2 + Math.sin(t * 0.7) * 0.4;
      for (const pm of pitMist) { pm.t.offset.x = t * pm.drift; pm.t.offset.y = t * pm.drift * 0.6; }
      for (let k = 0; k < 2; k++) if (Math.random() < dt * 5) { const [x, y] = chasms[Math.floor(Math.random() * chasms.length)]; if (Math.abs(x - cx) + Math.abs(y - cz) < 16) fireFx.mist(x + Math.random(), -pitDepth * (0.15 + Math.random() * 0.3), y + Math.random()); }
    }
    // the lit torches nearest the point the camera is looking at get the real lights (unlit ones stay dark)
    const fx = fp ? cx : s.p.x, fz = fp ? cz : s.p.y;
    const litSpots = torchSpots.filter((ts) => ts.always || s.lit.has(ts.key));
    litSpots.sort((a, b) => Math.hypot(a.x - fx, a.z - fz) - Math.hypot(b.x - fx, b.z - fz));
    torchLights.forEach((L, i) => {
      const ts = litSpots[i];
      if (!ts) { L.intensity = 0; return; }
      L.position.set(ts.x, ts.y, ts.z);
      L.intensity = torchLight * (0.85 + 0.15 * Math.sin(t * 11 + ts.ph) * Math.sin(t * 7.3 + ts.ph * 2));
    });
    if ((slimeT += dt) > 0.12) {
      slimeT = 0;
      for (const sl of slimes) if (sl.tex) { sl.tex.image = slimeTile(t, sl.x * 7 + sl.y * 13); sl.tex.needsUpdate = true; }
      for (const sl of slimes) { const left = s.ice[sl.key] || 0; sl.ice.visible = left > 0; if (left > 0) sl.ice.material.opacity = left < 2 ? 0.45 + 0.4 * (Math.floor(t * 8) % 2) : 0.9; }
    }
    for (const [tx, vx, vy] of waterTex) tx.offset.set(t * vx, t * vy); // (the water moves)
    // the way out turns, breathes and sheds motes every frame
    exitPlane.rotation.z = t * 0.4; exitPlane.material.color.setHex(theme.hex); exitPlane.material.opacity = 0.75 + Math.sin(t * 3) * 0.2;
    if (Math.random() < dt * 30) fireFx.rise(exitPlane.position.x, exitPlane.position.y + 0.02, exitPlane.position.z, 0.45, 1);
    exitLight.intensity = 2.6 + Math.sin(t * 3) * 0.6; exitLight.color.setHex(theme.hex);
    if (beacon) { const low = Math.max(0, Math.min(1, (3.5 - s.p.h) / 2)); beacon.visible = low > 0; beacon.material.opacity = low * (0.55 + 0.15 * Math.sin(t * 2)); beacon.material.color.setHex(theme.hex); beacon.rotation.y = t * 0.3; exitLight.distance = 4 + low * 6; }
    for (const { d, mesh } of doors) {
      if (d.kind === "D") { d._drop = d.open ? Math.min(wallH - 0.02, (d._drop || 0) + dt * 2.5) : 0; mesh.position.y = wallH / 2 + doorSink - d._drop; }
      else mesh.position.y = wallH / 2 + doorSink + d.t * (wallH - 0.15);
    }
    for (const bt of buttons) {
      const sunk = !fp && (wallSlotAt.get(`${bt.wx},${bt.wy}`)?.near || 0) > 0.5;
      bt.g.visible = !sunk;
      bt.stone.position.z += ((bt.b.pressed ? 0.0 : 0.06) - bt.stone.position.z) * Math.min(1, dt * 10);
      const k = bt.b.pressed ? 0.15 : 0.7 + 0.3 * Math.sin(t * 2.5); bt.mat.emissiveIntensity = k; bt.glow.intensity = bt.b.pressed ? 0.15 : 0.6 + 0.4 * Math.sin(t * 2.5);
    }
    for (const mv of movers) { // lifted a little, glowing, it slides away into the wall beside the doorway
      if (mv.sh.moved) mv.sh.t = Math.min(1.4, (mv.sh.t || 0) + dt);
      const k = Math.min(1, (mv.sh.t || 0) / 1.4), lift = Math.sin(Math.min(1, k * 1.2) * Math.PI) * 0.12, e = k * k * (3 - 2 * k);
      mv.box.position.set(mv.sh.x + 0.5 + mv.sx * e * 0.98, mv.H / 2 + lift + (fp ? 0 : doorSink * (mv.H / wallH) * 0), mv.sh.y + 0.5 + mv.sy * e * 0.98);
      mv.box.material[4].emissive?.setHex?.(mv.sh.moved && k < 1 ? 0x1a3a22 : 0x000000);
      mv.lintel.position.y = mv.H + (wallH - mv.H) / 2 + doorSink;
    }
    for (const sw of secretWalls) {
      sw.drop = sw.sec.open ? Math.min(wallH, (sw.drop || 0) + dt * 3) : 0;
      sw.w.position.y = wallH / 2 + (sw.low ? -(wallH - cutLow) * (1 - view) : doorSink) - sw.drop;
    }
    for (const rn of runes) rn.r.visible = !rn.sec.open;
    runeMat.opacity = 0.55 + 0.3 * Math.sin(t * 2.5); // (every floor has one view now, so the runes show in all of them)
    const mp = motes.geometry.attributes.position;
    for (let i = 0; i < N; i++) { let y = mp.getY(i) + dt * 0.08; if (y > Math.min(wallH, 2.6)) y = 0; mp.setY(i, y); mp.setX(i, mp.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.05); }
    mp.needsUpdate = true;

    tickBridges(dt, camYaw);
    decor.tick(t, dt);
    // wisps hover and bob, lighting the room
    while (wispFlames.length < s.wisps.length) wispFlames.push(F.add({ size: 0.45, palette: "theme" }));
    wispFlames.forEach((fl, i) => {
      const w = s.wisps[i];
      fl.visible = !!w;
      if (!w) return;
      const bob = Math.sin(w.t * 2.3 + i) * 0.12, fade = Math.min(1, w.life / 2);
      fl.x = w.x; fl.y = w.h + bob - 0.2; fl.z = w.y; fl.size = 0.45 * (0.7 + 0.3 * fade);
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
    const lamp = bonus(p, "lantern") > 0; // (the Lantern Amulet: a bright light of your own)
    selfLight.intensity = (blaze ? 9.5 + Math.sin(t * 17) * 1.0 : lamp ? 4.5 : 1.3) * (fp && !blaze ? 0.6 : 1);
    selfLight.distance = blaze ? 9 : lamp ? 7.5 : 3.4;
    selfLight.color.setHex(blaze ? theme.hex : 0xc8ffd8);
    cloakFlames.forEach((f, i) => {
      f.visible = p.cloakT > 0 && !fp;
      if (!f.visible) return;
      const a = t * 4 + i * Math.PI / 2;
      f.x = p.x + Math.cos(a) * 0.45; f.y = p.h + 0.3 + Math.sin(t * 6 + i) * 0.12; f.z = p.y + Math.sin(a) * 0.45;
    });
    if (p.cloakT > 0 && Math.random() < (fp ? 0.15 : 0.5)) burst(p.x + (Math.random() - 0.5) * 0.6, p.y + (Math.random() - 0.5) * 0.6, 1, ["S", "U"], p.h + 0.3, 0.4, 0.05);
    // the wizard (hidden in first person): the painted rig sets its own size on the texture (hero-rig.js); the pixel one is 1.65
    const HU = wizardTex.userData || {}, HS = HU.size || 1.65, HL = HU.lift ?? 0.08, soft = !!HU.soft;
    const heroBB = (b, x, y, h, yaw) => {
      b.set(wizardTex, x, y, h - HL, yaw); b.mesh.scale.set(HS, HS, 1); b.mesh.position.y = HS / 2 + h - HL;
      const m = b.mesh.material; if (m.transparent !== soft) { m.transparent = soft; m.alphaTest = soft ? 0.03 : 0.5; m.needsUpdate = true; } // soft edges and glows for the painted one
    };
    // his crystal: where it is in the world (the billboard's right is the camera's right), a glow there, and the staff flame when he carries fire
    const feetH = p.h + Math.min(1, p.lev * 2) * (0.38 + Math.sin(t * 3) * 0.05);
    const ob = HU.orb, ox = ob ? ob[0] : 0.45, oh = ob ? ob[1] : 1.55, toCam = Math.hypot(cx - p.x, cz - p.y) || 1;
    const orbX = p.x + Math.cos(camYaw) * ox + (cx - p.x) / toCam * 0.08, orbZ = p.y - Math.sin(camYaw) * ox + (cz - p.y) / toCam * 0.08, orbY = feetH + oh;
    staffFlame.visible = p.torch && !fp;
    if (staffFlame.visible) { staffFlame.x = orbX; staffFlame.y = orbY - 0.06 + (ob ? 0.12 : 0); staffFlame.z = orbZ; }
    orbGlow.visible = !!ob && !fp && !(p.inv > 0 && Math.floor(p.inv * 20) % 2);
    if (orbGlow.visible) { const gk = HU.glow || 0.6; orbGlow.position.set(orbX, orbY, orbZ); orbGlow.scale.setScalar(0.5 + gk * 0.45); orbGlow.material.color.setHex(theme.hex); orbGlow.material.opacity = Math.min(1, 0.3 + gk * 0.4);
      if (Math.random() < dt * (4 + gk * 10)) fireFx.rise(orbX, orbY, orbZ, 0.12, 1); }   // motes drifting up off it

    const me = bbFor(p, 1.65);
    if (!me.mesh.material.userData.lit) { me.mesh.material.userData.lit = true; me.mesh.material.emissiveIntensity = 1; }
    me.mesh.material.emissiveMap = wizardTex; me.mesh.material.emissive.setHex(soft ? (p.inv > 0 ? 0xc8c8c8 : 0xa0a0a0) : p.inv > 0 ? 0x666666 : 0x4a4a4a); // (the painting is darker than the pixel wizard was: it carries more of its own light)
    const levK = Math.min(1, p.lev * 2);
    heroBB(me, p.x, p.y, feetH, camYaw);
    // other yous (madness): the same wizard, a little wrong
    while (dblKeys.length < (s.doubles?.length || 0)) dblKeys.push({});
    for (let i = 0; i < dblKeys.length; i++) {
      const d = s.doubles?.[i], b = bbFor(dblKeys[i], 1.65);
      if (!d) { b.hide(true); continue; }
      b.hide(view > 0.8 && Math.hypot(d.x - p.x, d.y - p.y) < 0.4);
      heroBB(b, d.x, d.y, d.h || 0, d.kind === "mirror" ? camYaw + Math.PI : camYaw);
      const hurt = d.e && d.e.hurt > 0 && Math.floor(d.e.hurt * 30) % 2;
      b.flash(true, hurt ? 0x6a6a8a : d.kind === "echo" ? 0x10203a : d.kind === "wander" ? 0x2a0a2a : d.kind === "reflect" ? 0x0c0c1c : 0x0a0a14);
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
      if (e.type === "kraken") { kraken3d ||= createKraken3D(THREE, scene, { water: WATER_Y }); kraken3d.update(e, t, frameDt, s.p); continue; }
      if (e.type === "shade") { // its own billboard: the hero's outline, near invisible in the dark (only its eyes), solid in light; no shadow
        const b = bbFor(e, HERO_SIZE, false), m = b.mesh.material;
        if (!m.transparent) { m.transparent = true; m.alphaTest = 0.02; m.needsUpdate = true; }
        if (!e.alive) { e._fade = Math.max(0, (e._fade ?? 1) - dt * 2.5); b.hide(e._fade <= 0); m.opacity = e._fade * 0.9; continue; }
        b.hide(false); b.mesh.scale.set(HERO_SIZE, HERO_SIZE, 1);
        b.set(shadeTex(e, cx, cz, t), e.x, e.y, (e.h || 0) - HERO_LIFT, faceCam(e.x, e.y)); b.mesh.position.y = HERO_SIZE / 2 + (e.h || 0) - HERO_LIFT;
        const want = e.lit ? 0.96 : 0.2 + 0.06 * Math.sin(t * 3 + e.x); e._op = (e._op ?? want) + (want - (e._op ?? want)) * Math.min(1, dt * 6); m.opacity = e._op;
        m.emissive.setHex(0xffffff); // (self-lit: the dark stays dark, its eyes burn)
        if (!e.lit && Math.random() < 0.15) burst(e.x + (Math.random() - 0.5) * 0.4, e.y + (Math.random() - 0.5) * 0.4, 1, ["1", "2"], (e.h || 0) + 0.3 + Math.random() * 1.2, 0.2, 0.05); // it leaks dark
        continue;
      }
      if (e.type === "mirror") continue; // the liar is drawn with the other yous
      const size = { hollow: 2.0, skeleton: 1.8, spider: 1.3, slime: e.small ? 0.75 : 1.2, archmage: 2.7, knight: 2.15, cinder: 1.85, mourner: 2.05 }[e.type] || 1.25;
      const b = bbFor(e, size);
      const thread = e.type === "spider" ? threadFor(e) : null;
      if (e.type === "cinder") cinderFire(e, e.alive && !(e.frozen > 0), e.x, e.y, (e.h || 0) + (e.liftH || 0), t);
      if (!e.alive && e.type === "cinder" && enemyCanvas("cinder", "ash")) { // it burns down to a heap of ash, and that stays
        if (rings.has(e)) rings.get(e).visible = false;
        b.hide(false); b.flash(false); b.mesh.scale.set(size, size, 1);
        b.set(enemyCanvas("cinder", "ash"), e.x, e.y, (e.h || 0) - 0.05, faceCam(e.x, e.y)); b.sh.scale.setScalar(size * 0.4);
        if (Math.random() < 0.05) fireFx.ember(e.x + (Math.random() - 0.5) * 0.6, (e.h || 0) + 0.15, e.y + (Math.random() - 0.5) * 0.6, "#8dffaa", "#0d5e2a");
        continue;
      }
      if (!e.alive && e.type === "knight" && enemyCanvas("knight", "heap")) { // an empty suit of plate falls in a heap, and stays where it fell
        if (rings.has(e)) rings.get(e).visible = false;
        b.hide(false); b.flash(false); b.mesh.scale.set(size, size, 1);
        b.set(enemyCanvas("knight", "heap"), e.x, e.y, (e.h || 0) - 0.06, faceCam(e.x, e.y)); b.sh.scale.setScalar(size * 0.55);
        continue;
      }
      if (!e.alive) {
        if (rings.has(e)) rings.get(e).visible = false; if (thread) thread.visible = false;
        // dying: a white flash as it squashes down into the floor and is gone (a third of a second; the last pose stays)
        e._gone = (e._gone || 0) + dt; const k = 1 - e._gone / 0.32;
        if (e._bot == null) e._bot = b.mesh.position.y - size / 2;
        if (k > 0 && e._seen) { b.hide(false); b.flash(true, 0xffffff); b.mesh.scale.set(size * (1 + (1 - k) * 0.4), size * k * k, 1); b.mesh.position.y = e._bot + size * k * k / 2; b.sh.scale.setScalar(size * 0.7 * k); }
        else b.hide(true);
        continue;
      }
      e._seen = true; e._gone = 0; e._bot = null;
      b.hide(false); b.mesh.scale.set(size, size, 1);
      let flip = !fp && e.face < 0; const moving = e.state === "walk" || e.state === "leap";
      let cv, lift = 0;
      const front = (e.type === "hollow" || e.type === "skeleton" || e.type === "knight" || e.type === "cinder" || e.type === "mourner") && towardYou(e, cx, cz, s.p.x, s.p.y); // coming at you: it faces you
      if (e.type === "hollow") { cv = enemyCanvas("wraith", wraithKey(e, front, e.t, Math.hypot(e.x - s.p.x, e.y - s.p.y)), e.t) || hollowSprite(Math.floor(e.t * 5)); lift = 0.12 + Math.sin(e.t * 3) * 0.08; }
      else if (e.type === "skeleton") {
        const heap = e.state === "bones" || (e.state === "rise" && Math.floor(e.st * 14) % 2);
        cv = enemyCanvas("skeleton", skeletonKey(e, e.state === "walk" ? e.t * 1.3 : 0, front)) || (heap ? skeletonSprite(0, "bones") : skeletonSprite(Math.floor(e.t * 6), e.state === "wind" || e.state === "strike" ? "strike" : "walk"));
        lift = heap ? -0.12 : -0.04;
      } else if (e.type === "cinder") {
        e._walk = (e._walk || 0) + Math.hypot(e.mvx || 0, e.mvy || 0) * dt * 0.55;
        cv = enemyCanvas("cinder", cinderKey(e, e._walk, front)) || skeletonSprite(Math.floor(e.t * 6), e.state === "wind" || e.state === "strike" ? "strike" : "walk");
        lift = -0.04;
        if (e.frozen > 0 && Math.random() < 0.1) burst(e.x, e.y, 1, ["7", "8"], (e.h || 0) + 1.3, 0.3, 0.04); // (steam off the quenched fire)
      } else if (e.type === "mourner") {
        cv = enemyCanvas("mourner", mournerKey(e, front, e.t)) || hollowSprite(Math.floor(e.t * 5));
        lift = 0.18 + Math.sin(e.t * 1.6) * 0.07 + (e.state === "wind" ? Math.min(1, (KEEN_UP - e.st) / KEEN_UP) * 0.35 : e.state === "strike" ? 0.35 : 0); // she rises as she draws the keen
      } else if (e.type === "knight") {
        e._walk = (e._walk || 0) + Math.hypot(e.mvx || 0, e.mvy || 0) * dt * 0.45; // (its steps keep pace with how far it goes)
        cv = enemyCanvas("knight", knightKey(e, e._walk, front)) || skeletonSprite(Math.floor(e.t * 6), e.state === "wind" || e.state === "strike" ? "strike" : "walk");
        lift = -0.05;
        flip = e.fx * (cz - e.y) + e.fy * (e.x - cx) < 0; // (the painting faces right: turn it to the way it's facing, as you see it)
        if (e.burn > 0 && Math.random() < 0.6) fireFx.ember(e.x + (Math.random() - 0.5) * 0.5, (e.h || 0) + 0.3 + Math.random() * 1.4, e.y + (Math.random() - 0.5) * 0.5, "#ffd27a", "#b8400e");
      } else if (e.type === "spider") {
        cv = painted(e.state === "wind" ? "spider-wind" : e.state === "leap" ? "spider-leap" : "spider-walk" + (Math.floor(e.t * (moving ? 8 : 2)) % 2), flip) || spiderSprite(Math.floor(e.t * (moving ? 12 : 3)), e.state === "wind" ? "wind" : e.state === "leap" ? "leap" : "walk");
        lift = -0.1;
        // the silk it hangs by, up to the ceiling
        thread.visible = e.state === "hang" || e.state === "drop";
        if (thread.visible) { const top = wallH - 0.02, bot = (e.h || 0) + size * 0.62; thread.scale.y = Math.max(0.01, top - bot); thread.position.set(e.x, (top + bot) / 2, e.y); }
      } else if (e.type === "slime") {
        const k = e.state === "hop" ? e.hopK || 0 : 0, squash = e.state === "hop" ? Math.sin(k * Math.PI) * 0.9 : -0.5 + Math.sin(e.t * 5) * 0.25;
        cv = painted(squash > 0.4 ? "slime-squash" : squash < -0.7 ? "slime-tall" : "slime-rest", flip) || slimeSprite(squash, !!e.small); lift = (e.state === "hop" ? Math.sin(k * Math.PI) * 0.4 : 0) - 0.06;
      } else if (e.type === "archmage") {
        { const casting = e.state === "wind" || e.state === "speak" || e.spiral > 0; cv = paintedSquare(casting ? "cast" : "idle", 160) || archmageSprite(Math.floor(e.t * 4), casting ? "cast" : "idle"); } // the painted Morvane once it has loaded
        lift = 0.12 + Math.sin(e.t * 2) * 0.08; // he floats, just off the floor
        if ((e.vis ?? 1) < 1 && Math.random() > (e.vis ?? 1)) { b.hide(true); continue; } // flickering as he blinks away
        b.flash(e.state === "wind" && Math.floor(e.t * 8) % 2 === 0, 0x0b2a12);
        if (Math.random() < 0.25) burst(e.x + (Math.random() - 0.5) * 0.8, e.y + (Math.random() - 0.5) * 0.8, 1, ["9", "a", "3"], 0.2 + Math.random() * 0.4, 0.15, 0.05);
      } else { cv = painted(e.state === "wind" ? "gargoyle_atk" : "gargoyle") || sprite(e.state === "wind" ? "gargoyle_atk" : "gargoyle", 0); lift = -0.05; }
      const up = (e.liftH || 0) > 0 ? e.liftH + Math.sin(t * 3 + e.x) * 0.06 : 0;
      b.set(cv.isTexture ? cv : flipCanvas(cv, flip), e.x, e.y, lift + (e.h || 0) + up + (e.type === "gargoyle" ? perchSink() : 0), faceCam(e.x, e.y));
      b.sh.position.y = (e.type === "spider" ? e.floorH ?? (e.h || 0) : (e.h || 0)) + (e.type === "gargoyle" ? perchSink() : 0) + 0.016;
      b.sh.scale.setScalar(size * 0.7 * (1 - Math.min(0.6, up * 0.5)));
      if (up > 0.05 && Math.random() < 0.3) burst(e.x + (Math.random() - 0.5) * 0.5, e.y + (Math.random() - 0.5) * 0.5, 1, ["4", "8"], (e.h || 0) + up, 0.2, 0.05);
      if (e.frozen > 0 && Math.random() < 0.08) burst(e.x + (Math.random() - 0.5) * 0.5, e.y + (Math.random() - 0.5) * 0.5, 1, ["8", "7"], (e.h || 0) + 0.3 + Math.random() * 0.8, 0.15, 0.045);
      const ring = ringFor(e);
      ring.visible = e.state === "wind" && e.type !== "archmage";
      if (ring.visible) {
        const kn = e.type === "knight", sm = kn && e.atk === "smash", wind = kn ? (sm ? 0.85 : e.atk === "charge" ? 0.65 : 0.4) : 0.45; // (the knight: a slash round it, a smash where its sword will land, a charge bracing)
        const reach = e.type === "spider" ? 2.2 : kn ? (sm ? 1.75 : e.atk === "charge" ? 0.8 : 1.6) : 1.3, k = Math.min(1, Math.max(0, 1 - e.st / wind));
        ring.material.color.setHex(kn ? 0xcfe2ff : 0x39ff6a);
        ring.scale.setScalar(reach * (0.6 + 0.4 * k)); ring.position.set(e.x + (sm ? e.fx * 0.95 : 0), 0.03, e.y + (sm ? e.fy * 0.95 : 0));
        ring.material.opacity = 0.35 + 0.5 * k;
      }
      const windFlash = (e.state === "wind" || e.state === "volley") && Math.floor(t * 16) % 2;
      if (e.frozen > 0) b.flash(true, e.frozen < 0.8 && Math.floor(t * 10) % 2 ? 0x2a2a48 : 0x50508a);
      else b.flash((e.hurt > 0 && Math.floor(e.hurt * 30) % 2) || windFlash, windFlash ? 0x4aa05a : 0xc8ffd8); // (the flash lights the sprite itself now, so it goes near white)
      if (e.type === "mourner") { // a ghost's own cold light, so black lace reads in a black room; pale motes drift off her
        if (!(e.frozen > 0) && !(e.hurt > 0 && Math.floor(e.hurt * 30) % 2) && !windFlash) b.mesh.material.emissive.setHex(0x8e8aa4);
        if (Math.random() < 0.3) burst(e.x + (Math.random() - 0.5) * 0.5, e.y + (Math.random() - 0.5) * 0.5, 1, ["7", "8"], (e.h || 0) + 0.4 + Math.random() * 1.5, 0.15, 0.035);
      }
    }

    // bats: asleep under the ceiling (seen in first person), or fluttering through the room
    for (const bt of s.bats || []) {
      const bb = bbFor(bt, 0.55, false), roost = bt.state === "roost";
      bb.hide(roost && !fp);
      bb.set(painted(roost ? "bat-roost" : "bat-" + (Math.floor(t * 14 + bt.x * 3) % 2)) || batSprite(Math.floor(t * 14 + bt.x * 3), roost), bt.x, bt.y, Math.min(bt.h, fp ? 9 : 2.6) - 0.28, faceCam(bt.x, bt.y));
    }

    // urns and chests
    for (const pr of Object.values(s.props)) {
      const b = bbFor(pr, 1);
      const name = pr.kind === "urn" ? (pr.broken ? "urn_broken" : "urn") : (pr.open ? "chest_open" : "chest");
      b.set(painted(name) || sprite(name), pr.x + 0.5, pr.y + 0.5, (pr.h || 0) - 0.1, faceCam(pr.x + 0.5, pr.y + 0.5));
      b.sh.position.y = (pr.h || 0) + 0.016;
    }

    // items, with a little light under the important ones
    let il = 0;
    for (const it of s.items) {
      const b = bbFor(it, it.type === "gear" ? 0.55 : 0.8);
      if (it.taken) { b.hide(true); continue; }
      b.hide(false);
      const pop = it.pop ?? 1;
      const lift = 0.15 + Math.sin(t * 3 + it.x) * 0.06 + Math.sin(pop * Math.PI) * 0.6;
      b.set(it.type === "gear" ? gearTex(it.id) : painted(it.type) || (it.type === "staff" ? staffItem() : sprite(it.type)), it.x, it.y, lift + (it.h || 0), faceCam(it.x, it.y));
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
      if (sh.kind === "fire") { // yours: the white-hot fireball (fire-fx.js), lighting the walls as it flies
        const near = Math.hypot(sh.x - cx, sh.y - cz);
        fireFx.shot(sh, sh.x, sh.h, sh.y, !fp || near > 0.55, dt);
        if (sl < SHOT_LIGHTS) { const L = shotLights[sl++]; L.position.set(sh.x, sh.h + 0.1, sh.y); L.intensity = sh.lv > 1 ? 6 : 4.5; L.color.setHex(theme.hex); }
        continue;
      }
      if (sh.kind === "ice" || sh.kind === "lift") { // frost shard and lift orb: the same glowing particles as your fire
        const near = Math.hypot(sh.x - cx, sh.y - cz), show = !fp || near > 0.55;
        if (sh.kind === "ice") fireFx.ice(sh, sh.x, sh.h, sh.y, show, dt); else fireFx.liftOrb(sh, sh.x, sh.h, sh.y, show);
        if (sl < SHOT_LIGHTS) { const L = shotLights[sl++]; L.position.set(sh.x, sh.h + 0.1, sh.y); L.intensity = 2.5; L.color.setHex(SHOT_COLOR[sh.kind] ?? 0xbfe8ff); }
        continue;
      }
      if (sh.kind === "flame" || sh.kind === "spit" || sh.kind === "fam") {
        // the wyrm's breath, a gargoyle's spit, Morvane's violet fire, your familiar's bolts: real fire, in the same
        // particles as your fireball (fire-fx.js), each in its own colours
        const fy = sh.kind === "flame" ? Math.max(0.35, (s.bossRef?.headH ?? 1.4) - sh.t * 1.4) : sh.h;
        const near = Math.hypot(sh.x - cx, sh.y - cz);
        const show = !fp || near > (sh.kind === "flame" ? 0.9 : 0.7); // in first person nothing blooms right in your face
        const pal = sh.kind === "fam" ? "theme" : sh.by === "morvane" ? "violet" : "green";
        const S = sh.kind === "flame" ? (fp ? 0.45 + sh.t * 0.8 : 0.7 + sh.t * 1.6) : sh.kind === "spit" ? 0.62 : 0.42;
        fireFx.blob(sh, sh.x, fy, sh.y, show, dt, pal, S, sh.kind === "flame" ? 0.35 : 0.6);
        if (sl < SHOT_LIGHTS) { const L = shotLights[sl++]; L.position.set(sh.x, fy + 0.1, sh.y); L.intensity = 3.5; L.color.setHex(sh.by === "morvane" ? 0xa95bff : sh.kind === "fam" ? theme.hex : 0x39ff6a); if (sh.kind === "fam") L.intensity = 1.6; }
      } else if (sh.kind === "ink") { // the kraken's ink: a glossy black gob, dripping as it flies
        const b = bbFor(sh, 0.55, false);
        b.set(inkBlob(), sh.x, sh.y, sh.h - 0.27, faceCam(sh.x, sh.y));
        if (Math.random() < 0.35) burst(sh.x, sh.y, 1, ["1", "2"], sh.h - 0.1, 0.25, 0.05);
      } else {
        const b = bbFor(sh, 0.5, false);
        b.set(sprite("bone", Math.floor(sh.t * 10)), sh.x, sh.y, 0.35, faceCam(sh.x, sh.y));
      }
    }
    for (; sl < SHOT_LIGHTS; sl++) shotLights[sl].intensity = 0;
    fireFx.tick(dt);
    F.tick(t, camera, scene.fog);
    for (const [thing, b] of bbs) if (thing.kind && thing.life !== undefined && !live.has(thing)) { b.dispose(); bbs.delete(thing); }

    // lightning fades
    boltLight.intensity = Math.max(0, boltLight.intensity - dt * 60);
    bolts = bolts.filter((b) => { b.life -= dt; const o = Math.max(0, b.life / 0.22); boltMat.opacity = o; boltGlowMat.opacity = o * 0.5; if (b.life <= 0) { for (const m of b.meshes) scene.remove(m); return false; } return true; });

    for (let i = keenRings.length - 1; i >= 0; i--) { const k = keenRings[i]; k.t += dt; const u = k.t / 0.7; k.m.scale.setScalar(0.5 + u * k.r); k.m.material.opacity = 0.7 * (1 - u); if (u >= 1) { scene.remove(k.m); k.m.material.dispose(); keenRings.splice(i, 1); } }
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
          for (let i = 0; i < 3; i++) o.flames.push(F.add({ x: cj.x + 0.2 + i * 0.3, y: 0, z: cj.y + 0.3 + (i - 1) * 0.2, size: 0.7 }));
        }
        o.group.position.set(cj.x + 0.5, 0, cj.y + 0.5); scene.add(o.group); conj.set(cj, o);
        burst(cj.x + 0.5, cj.y + 0.5, 10, cj.kind === "fire" ? ["9", "a"] : ["4", "7", "9"], 0.2, 0.8, 0.07);
      }
      // rise in, sink out, tremble before it goes
      const grow = Math.min(1, cj.t * 4), fade = Math.min(1, cj.life * 2);
      const k = Math.min(grow, fade), tremble = cj.life < 2 && cj.kind !== "fire" ? (Math.random() - 0.5) * 0.04 : 0;
      if (cj.kind === "wall") { o.group.scale.y = Math.max(0.02, k); o.group.position.x = cj.x + 0.5 + tremble; }
      else if (cj.kind === "slab") o.group.position.y = -0.1 * (1 - k);
      else o.flames.forEach((f) => { f.k = k; });
    }
    for (const [cj, o] of conj) if (!alive.has(cj)) { scene.remove(o.group); for (const f of o.flames) f.remove(); conj.delete(cj); }
    runeGlowMat.opacity = 0.55 + 0.25 * Math.sin(t * 3);
    const fires = s.conjured.filter((c) => c.kind === "fire");
    flameLights.forEach((L, i) => { const f = fires[Math.floor(i * fires.length / 2)]; L.intensity = f ? 4 : 0; if (f) L.position.set(f.x + 0.5, 0.8, f.y + 0.5); });
    s.plates.forEach((pl, i) => { plateMeshes[i].position.y = pl.down ? 0.0 : 0.03; plateMeshes[i].material.emissive.setHex(pl.down ? 0x1fae45 : 0x000000); });
  }
  // the lilac wave of a Disenchant
  function dispelWave(x, z, ax, az, h) {
    const a0 = Math.atan2(az, ax);
    for (let i = 0; i < 30; i++) { const a = a0 + (Math.random() - 0.5) * 1.2, sp = 3 + Math.random() * 3; fireFx.spray(x + Math.cos(a) * 0.3, h, z + Math.sin(a) * 0.3, 1, [PAL["4"], PAL["8"]], sp / 2, 0.06); }
    fireFx.updraft(x + Math.cos(a0) * 1.2, h - 0.6, z + Math.sin(a0) * 1.2, 0.6, 20);
    runeMat.opacity = 1;
  }


  // a ring of fire around a point (Purging Flame)
  function fireRing(x, z, r, h = 0.3) { fireFx.ring(x, h, z, r, "fire"); }

  // a burst of frost spreading out along the floor (Frost Nova)
  function frostRing(x, z, r, h = 0.25) { fireFx.ring(x, h, z, r, "frost"); }

  // lilac motes streaming upward (Updraft, Lift)
  function updraftFx(x, z, r, h = 0.1) { fireFx.updraft(x, h, z, r, Math.round(20 + r * 20)); }

  function retheme() {
    fireFx.retheme(); F.retheme();
    for (const k of ["S", "U", "V", "W", "J", "K", "N"]) if (puffMats[k]) puffMats[k].color.set(PAL[k]);
    boltMat.color.set(theme.spell[7]); boltGlowMat.color.set(theme.spell[5]);
    wispLights.forEach((L) => L.color.setHex(theme.hex));
  }
  retheme();
  // the stairs out can move (the hall of mirrors puts them where the liar broke)
  function moveExit(x, y) { exitPlane.position.set(x + 0.5, surfaces(s, x + 0.5, y + 0.5)[0] + 0.013, y + 0.5); exitLight.position.set(x + 0.5, 0.6, y + 0.5); }
  // water thrown up: fine pale droplets (the stone-chip particles read as paper squares)
  const splash = (x, y, n = 16, h = 0.1, k = 1) => fireFx.spray(x, h, y, n, ["#d8f4ee", "#8cc8be", "#4a8a84"], 1.1 * k, 0.035 * Math.sqrt(k));
  return { scene, tick, blend, burst, splash, keenWave, bolt, retheme, moveExit, fireBoom: (x, y, h, big, dx, dz) => fireFx.explode(x, h, y, { big, dx, dz }), fireTorch: (v, k) => fireFx.torch(v.x, v.y, v.z, k), iceBurst: (x, y, h) => fireFx.iceBurst(x, h, y), fireRing, frostRing, updraftFx, dispelWave, wallH, bridges, outK: () => outK, lostK: () => lostK, snap: () => outdoors?.snap(),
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
// (the colour-space step only does anything when the target is the screen: the trails pass ends with this copy, and
// without it the acid floors were shown in linear light, nearly black)
const COPY = `uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv);
  #include <colorspace_fragment>
}`;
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
const COMP = `uniform sampler2D tScene, tTilt, tBloom; uniform float uTilt, uFocus, uBand, uBloom, uTime, uVig, uVr, uHurt, uBlack; uniform vec2 uRes; uniform vec4 uGrade; varying vec2 vUv;
` + MAD + `
void main(){
  vec2 uv = madUv(vUv);
  vec3 c = texture2D(tScene, uv).rgb;
  if (uChroma > 0.) { vec2 o = (uv - .5) * uChroma * .02; c.r = texture2D(tScene, uv + o).r; c.b = texture2D(tScene, uv - o).b; }
  float d = smoothstep(uBand, uBand + .32, abs(vUv.y - uFocus));
  c = mix(c, texture2D(tTilt, uv).rgb, d * uTilt);
  c += texture2D(tBloom, uv).rgb * uBloom;
  if (uHue != 0.) { float l0 = dot(c, vec3(.2126, .7152, .0722)); c = max(hueShift(c, uHue), 0.); c *= min(4., l0 / max(dot(c, vec3(.2126, .7152, .0722)), 1e-4)); } // colours drift, brightness stays (green turned violet was going black)
  // the grade (normal and winter looks only): exposure, contrast about mid-grey (deeper darks, brighter stone where the
  // light falls), a little more colour, and a soft shoulder so glows don't clip flat
  if (uGrade.w > 0. && (uStyle < .5 || uStyle > 4.5)) {
    vec3 g = max(c * uGrade.x, 0.);
    g = .18 * pow(g / .18, vec3(uGrade.y));
    float gl = dot(g, vec3(.2126, .7152, .0722));
    g = max(mix(vec3(gl), g, uGrade.z), 0.);
    g = g / (1. + max(g - .8, 0.) * .7);
    c = mix(c, g, uGrade.w);
  }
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
  c *= 1. - uBlack; // the dark that falls when every light in a room is out
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

export class Post {
  constructor(renderer, opts = {}) {
    this.r = renderer;
    this.o = Object.assign({ tilt: 0, focus: 0.5, band: 0.1, bloom: 1.0, thr: 0.55, vig: 0.65, vr: 0.95, pixel: 1, hurt: 0, black: 0, grade: [1.3, 1.22, 1.12, 1] }, opts);
    const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    this.rtScene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.a = rt(); this.b = rt(); this.c = rt(); this.d = rt();
    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.blur = mk(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.bright = mk(BRIGHT, { tSrc: { value: null }, uThr: { value: this.o.thr } });
    this.copy = mk(COPY, { tSrc: { value: null } });
    this.comp = mk(COMP, { tScene: { value: null }, tTilt: { value: null }, tBloom: { value: null }, uTilt: { value: 0 }, uFocus: { value: 0.5 }, uBand: { value: 0.1 }, uBloom: { value: 1 }, uTime: { value: 0 }, uVig: { value: 0.6 }, uVr: { value: 0.95 }, uHurt: { value: 0 }, uRes: { value: new THREE.Vector2() }, uGrade: { value: new THREE.Vector4() }, uBlack: { value: 0 },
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
    u.uTilt.value = o.tilt; u.uFocus.value = o.focus; u.uBand.value = o.band; u.uBloom.value = o.bloom; u.uTime.value = t % 100; u.uVig.value = o.vig; u.uVr.value = o.vr; u.uHurt.value = o.hurt; u.uGrade.value.fromArray(o.grade); u.uBlack.value = o.black;
    const md = this.mad;
    u.uStyle.value = md.style; u.uWarp.value = md.warp; u.uHue.value = md.hue; u.uChroma.value = md.chroma; u.uFlip.value = md.flip; u.uKalei.value = md.kalei; u.uTrail.value = md.trail;
    if (md.trail > 0) { // render into one buffer while reading the last frame from the other, then show it
      u.tPrev.value = this.f.texture; this.pass(this.comp, this.e);
      this.copy.uniforms.tSrc.value = this.e.texture; this.pass(this.copy, null);
      [this.e, this.f] = [this.f, this.e];
    } else this.pass(this.comp, null);
  }
}
