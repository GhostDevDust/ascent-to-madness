// Set dressing for the 3D castle (explore and first person): things that are only there to be looked at. None of it
// collides or changes the rules. Placed deterministically from the floor and the cell, so a floor always looks the same.
//  - floor litter (one instanced batch from a little painted atlas): bones and skulls in crypts, rubble and grit along
//    the foot of walls, cracks, moss in the damp corners
//  - candles: clusters of wax candles with tiny green flames and a soft pool of light, in chapels, crypts and the throne room
//  - banners: Morvane's violet banners hanging on back walls of halls, chapels and the throne room, stirring slightly
//  - moonlight: pale shafts slanting down from high windows in the big rooms, with a soft patch where they land
// Rooms get a kind from floorgen (hall, library, crypt, pit, chapel, plain, throne); floor 1's rooms are matched by name.
import { RAMP } from "./painter.js";

const KIND_OF = { "The Crypt Gate": "crypt", "Hall of Pillars": "hall", "The Silent Library": "library", "The Ossuary": "crypt", "Chapel of Bones": "chapel", "The Folded Stair": "plain", "The Stair Vault": "plain" };

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296);
}
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

// ---- the litter atlas: 8 cells of 32 px, painted in the castle ramps
const D = 32, LITTER = ["bones", "skull", "rubble", "grit", "crack", "moss", "ribs", "pebbles"];
function litterAtlas() {
  const c = canvas(D * LITTER.length, D), g = c.getContext("2d");
  const B = RAMP.bone, G = RAMP.grey, P = RAMP.purple, GR = RAMP.green;
  const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const bone = (ox, x0, y0, x1, y1, w = 2) => { // a long bone: shaft and knobbed ends, outlined
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (const [col, ww] of [[P[0], w + 2], [B[3], w], [B[5], 1]]) for (let i = 0; i <= n; i++) { const t = i / n; px(ox + x0 + (x1 - x0) * t - ww / 2 + (col === B[5] ? -0.5 : 0), y0 + (y1 - y0) * t - ww / 2 + (col === B[5] ? -0.5 : 0), col, ww, ww); }
    for (const [x, y] of [[x0, y0], [x1, y1]]) { px(ox + x - 2.5, y - 2.5, P[0], 5, 5); px(ox + x - 2, y - 2, B[3], 4, 4); px(ox + x - 2, y - 2, B[4], 2, 2); }
  };
  const r = rng(77);
  LITTER.forEach((k, i) => {
    const ox = i * D;
    if (k === "bones") { bone(ox, 6, 8, 26, 22); bone(ox, 8, 24, 24, 10, 2); }
    if (k === "ribs") { for (let j = 0; j < 4; j++) { const y = 9 + j * 4; for (let x = 7; x <= 25; x++) { const yy = y + Math.round(Math.sin((x - 7) / 18 * Math.PI) * -3); px(ox + x, yy, P[0], 1, 3); px(ox + x, yy + 1, B[3 + (x < 16 ? 1 : 0)]); } } for (let y = 7; y < 26; y++) { px(ox + 15, y, P[0], 3, 1); px(ox + 16, y, B[4]); } }
    if (k === "skull") { // seen from above and a little in front
      g.fillStyle = P[0]; g.beginPath(); g.ellipse(ox + 16, 15, 10, 9, 0, 0, Math.PI * 2); g.fill(); px(ox + 10, 19, P[0], 12, 8);
      g.fillStyle = B[3]; g.beginPath(); g.ellipse(ox + 16, 15, 9, 8, 0, 0, Math.PI * 2); g.fill(); px(ox + 11, 19, B[3], 10, 6);
      g.fillStyle = B[4]; g.beginPath(); g.ellipse(ox + 14, 12, 5, 4, 0, 0, Math.PI * 2); g.fill();
      px(ox + 11, 16, P[0], 4, 4); px(ox + 17, 16, P[0], 4, 4); px(ox + 15, 21, P[0], 2, 2);
      for (let x = 12; x <= 19; x += 2) px(ox + x, 24, P[1], 1, 2);
    }
    if (k === "rubble" || k === "pebbles") { const n = k === "rubble" ? 7 : 12; for (let j = 0; j < n; j++) { const s = k === "rubble" ? 3 + Math.floor(r() * 5) : 1 + Math.floor(r() * 3), x = 4 + r() * (24 - s), y = 4 + r() * (24 - s), sh = 2 + Math.floor(r() * 4);
      px(ox + x - 1, y - 1, P[0], s + 2, s + 2); px(ox + x, y, G[sh], s, s); px(ox + x, y, G[sh + 2], Math.max(1, s - 1), 1); px(ox + x, y + s - 1, G[sh - 1], s, 1); } }
    if (k === "grit") for (let j = 0; j < 40; j++) px(ox + 2 + r() * 28, 2 + r() * 28, r() < 0.5 ? G[2] : P[2]);
    if (k === "crack") { let x = 3, y = 6 + r() * 20; g.globalAlpha = 1; for (let j = 0; j < 30; j++) { px(ox + x, y, P[0], 2, 1); x += 1; y += (r() - 0.5) * 3; if (r() < 0.15) { let bx = x, by = y; for (let q = 0; q < 6; q++) { px(ox + bx, by, P[0]); bx += 1; by += r() < 0.5 ? 1 : -1; } } } }
    if (k === "moss") for (let j = 0; j < 70; j++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 12; px(ox + 16 + Math.cos(a) * d, 16 + Math.sin(a) * d * 0.8, GR[Math.floor(r() * 3)], r() < 0.3 ? 2 : 1, 1); }
  });
  return c;
}
// a soft round glow (for candle light on the floor, and where moonlight lands)
function glowTex(rgb, k = 1) {
  const c = canvas(64, 64), g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},${0.55 * k})`); gr.addColorStop(0.4, `rgba(${rgb},${0.2 * k})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}
// a shaft of light: brightest at the top, fading down, soft at the sides, with faint streaks of dust
function shaftTex() {
  const c = canvas(64, 256), g = c.getContext("2d"), img = g.createImageData(64, 256), r = rng(5);
  const streak = Array.from({ length: 64 }, () => 0.75 + r() * 0.5);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) {
    const u = x / 63, v = y / 255, side = Math.pow(Math.sin(u * Math.PI), 1.6), fall = Math.pow(1 - v, 1.3) * Math.min(1, v * 8);
    const a = side * fall * streak[x] * 0.9, i = (y * 64 + x) * 4;
    img.data[i] = 220; img.data[i + 1] = 212; img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0); return c;
}
// Morvane's banner: violet cloth, a lilac border, a green eye sewn on it, a tattered hem
function bannerTex(seed) {
  const W = 32, H = 72, c = canvas(W, H), g = c.getContext("2d"), r = rng(seed), P = RAMP.purple, GR = RAMP.green;
  const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const hem = Array.from({ length: W }, (_, x) => H - 4 - Math.floor(r() * 9) - (x % 7 === 3 ? 6 : 0));
  for (let x = 2; x < W - 2; x++) for (let y = 0; y < hem[x]; y++) {
    const fold = Math.sin(x / (W - 4) * Math.PI * 3) * 0.5 + 0.5; // vertical folds
    px(x, y, P[Math.min(8, 2 + Math.round(fold * 2) + (y < 3 ? 1 : 0))]);
  }
  for (let y = 4; y < H - 14; y++) { px(4, y, P[6]); px(W - 5, y, P[6]); }
  for (let x = 4; x < W - 4; x++) { px(x, 4, P[6]); }
  // the eye
  const cx = 16, cy = 28;
  for (let a = 0; a < Math.PI * 2; a += 0.05) { const x = cx + Math.cos(a) * 9, y = cy + Math.sin(a) * 4.5 * (Math.abs(Math.cos(a)) * 0.4 + 0.6); px(Math.round(x), Math.round(y), GR[4]); }
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= 9) px(cx + dx, cy + dy, dx * dx + dy * dy <= 2 ? GR[7] : GR[5]);
  px(cx - 1, cy - 1, "#0e0a16", 2, 3);
  for (let i = 0; i < 4; i++) { px(cx - 1, cy + 7 + i * 3, GR[3], 2, 2); } // drips of green thread below it
  // the rod
  px(0, 0, "#0e0a16", W, 2);
  return c;
}

export function addDecor(THREE, scene, s, { cell, open, wallSunk = () => false } = {}) {
  const pl = s.plan || {};
  const group = new THREE.Group(); scene.add(group);
  const none = { group, tick() {}, blend() {} };
  if (pl.shifts || pl.mirror || pl.void || pl.side) return none; // floors whose trick needs every room to look the same, or no rooms at all
  const m = s.m, r = rng((s.floor || 1) * 7919 + (s.seedDecor || 0) + m.w * 31 + m.h);
  const used = new Set(), key = (x, y) => `${x},${y}`;
  for (const k of Object.keys(s.props || {})) used.add(k);
  for (const it of s.items || []) used.add(key(Math.floor(it.x), Math.floor(it.y)));
  for (const k of Object.keys(s.struct || {})) used.add(k);
  if (m.exit) used.add(key(m.exit.x, m.exit.y));
  const isWall = (x, y) => "#TS".includes(cell(x, y) ?? "#");
  const plain = (x, y) => (cell(x, y) === "." || cell(x, y) === "r") && !used.has(key(x, y));
  const wallsAround = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isWall(x + dx, y + dy));
  const rooms = (s.rooms || []).filter((rm) => !rm.outdoor && rm.x0 >= (m.ox || 0));
  const kindOf = (rm) => rm.kind || KIND_OF[rm.name] || (rm.boss === "throne" ? "throne" : rm.bigger ? "hall" : "plain");

  // ---- floor litter
  const atlas = new THREE.CanvasTexture(litterAtlas()); atlas.magFilter = THREE.NearestFilter; atlas.minFilter = THREE.NearestMipmapNearestFilter; atlas.colorSpace = THREE.SRGBColorSpace;
  const litter = [];
  const drop = (x, y, kind, size, rot = r() * Math.PI * 2) => litter.push({ x, y, i: LITTER.indexOf(kind), size, rot });
  for (const rm of rooms) {
    const kind = kindOf(rm);
    const bonesK = kind === "crypt" ? 0.16 : kind === "chapel" ? 0.07 : kind === "throne" ? 0.05 : 0.025;
    for (let y = rm.y0; y <= rm.y1; y++) for (let x = rm.x0; x <= rm.x1; x++) {
      if (!plain(x, y)) continue;
      const walls = wallsAround(x, y), edge = walls.length > 0;
      const jx = () => x + 0.2 + r() * 0.6, jy = () => y + 0.2 + r() * 0.6;
      if (edge && r() < 0.45) { // grit and rubble along the foot of the walls, pushed up against them
        const [dx, dy] = walls[0]; drop(x + 0.5 + dx * 0.3 + (r() - 0.5) * 0.4, y + 0.5 + dy * 0.3 + (r() - 0.5) * 0.4, r() < 0.55 ? "rubble" : "pebbles", 0.5 + r() * 0.35);
      }
      if (edge && walls.length >= 2 && r() < 0.5) drop(x + 0.5 + walls[0][0] * 0.3 + walls[1][0] * 0.3, y + 0.5 + walls[0][1] * 0.3 + walls[1][1] * 0.3, "moss", 0.7 + r() * 0.3);
      if (r() < bonesK) drop(jx(), jy(), r() < 0.3 ? "skull" : r() < 0.4 ? "ribs" : "bones", r() < 0.3 ? 0.4 : 0.55 + r() * 0.2);
      if (r() < 0.05) drop(jx(), jy(), "crack", 0.8 + r() * 0.5);
      else if (r() < 0.06) drop(jx(), jy(), "grit", 0.7 + r() * 0.4);
    }
  }
  if (litter.length) {
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    // each instance picks its cell of the atlas through a per-instance offset
    const off = new Float32Array(litter.length); litter.forEach((l, i) => { off[i] = l.i; });
    geo.setAttribute("aCell", new THREE.InstancedBufferAttribute(off, 1));
    const mat = new THREE.MeshLambertMaterial({ map: atlas, color: 0xa69eb8, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }); // (a touch dimmer than the painting: bone under torchlight was glaring)
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aCell;")
        .replace("#include <uv_vertex>", `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2((uv.x + aCell) / ${LITTER.length}.0, uv.y);\n#endif`);
    };
    mat.customProgramCacheKey = () => "litter";
    const im = new THREE.InstancedMesh(geo, mat, litter.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
    litter.forEach((l, i) => im.setMatrixAt(i, M.compose(v.set(l.x, 0.004, l.y), q.setFromAxisAngle(up, l.rot), sc.set(l.size, 1, l.size))));
    im.computeBoundingSphere(); group.add(im);
  }

  // ---- candles
  const candles = [];
  for (const rm of rooms) {
    const kind = kindOf(rm);
    const n = kind === "chapel" ? 5 : kind === "throne" ? 8 : kind === "crypt" ? 3 : kind === "library" ? 1 : 0;
    const spots = [];
    for (let y = rm.y0; y <= rm.y1; y++) for (let x = rm.x0; x <= rm.x1; x++) if (plain(x, y) && cell(x, y) !== "r" && wallsAround(x, y).length) spots.push([x, y]);
    for (let k = 0; k < n && spots.length; k++) {
      const [x, y] = spots.splice(Math.floor(r() * spots.length), 1)[0]; used.add(key(x, y));
      const [dx, dy] = wallsAround(x, y)[0], cx = x + 0.5 + dx * 0.28, cy = y + 0.5 + dy * 0.28;
      const cnt = 2 + Math.floor(r() * 3);
      for (let j = 0; j < cnt; j++) { const a = r() * Math.PI * 2, d = j ? 0.07 + r() * 0.1 : 0; candles.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, h: 0.1 + r() * 0.22, ph: r() * 10, pool: j === 0 }); }
    }
  }
  const flames = [];
  if (candles.length) {
    const wax = new THREE.MeshLambertMaterial({ color: 0xcfc6da, emissive: 0x2a2433 });
    const geo = new THREE.CylinderGeometry(0.035, 0.042, 1, 7); geo.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(geo, wax, candles.length), M = new THREE.Matrix4();
    candles.forEach((c, i) => im.setMatrixAt(i, M.makeScale(1, c.h, 1).setPosition(c.x, 0, c.y)));
    im.computeBoundingSphere(); group.add(im);
    const flameMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowTex("200,255,215", 1.8)), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: 0x9cffb8 });
    const coreMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowTex("255,255,255", 1.8)), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const poolMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowTex("120,255,160", 0.55)), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
    const poolGeo = new THREE.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI / 2);
    for (const c of candles) {
      const f = new THREE.Sprite(flameMat), core = new THREE.Sprite(coreMat);
      f.position.set(c.x, c.h + 0.07, c.y); core.position.copy(f.position);
      group.add(f, core); flames.push({ f, core, c });
      if (c.pool) { const p = new THREE.Mesh(poolGeo, poolMat); p.position.set(c.x, 0.006, c.y); p.scale.setScalar(1.6); group.add(p); }
    }
  }

  // ---- banners on the back (north) walls of the big rooms, facing into the room
  const banners = [];
  const tall = (x, y) => isWall(x, y) && cell(x, y) !== "S" && !open(x, y - 1);
  for (const rm of rooms) {
    const kind = kindOf(rm); if (!["hall", "chapel", "throne"].includes(kind)) continue;
    const y = rm.y0 - 1, xs = [];
    for (let x = rm.x0 + 1; x <= rm.x1 - 1; x++) if (tall(x, y) && cell(x, y) === "#" && open(x, y + 1) && !used.has(key(x, y + 1))) xs.push(x);
    const want = kind === "throne" ? 4 : 2, step = Math.max(2, Math.floor(xs.length / want));
    for (let i = Math.floor(step / 2); i < xs.length && banners.length < 60; i += step) banners.push({ x: xs[i], y, seed: xs[i] * 13 + y });
  }
  const bannerParts = [];
  if (banners.length) {
    const tex = new THREE.CanvasTexture(bannerTex(3)); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x140c20 });
    const geo = new THREE.PlaneGeometry(0.62, 1.4); geo.translate(0, -0.7, 0); // hung from its top edge
    const rodMat = new THREE.MeshLambertMaterial({ color: 0x14101c }), rodGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.78, 6); rodGeo.rotateZ(Math.PI / 2);
    for (const b of banners) {
      const pivot = new THREE.Group(); pivot.position.set(b.x + 0.5, 1.92, b.y + 1 + 0.045);
      const cloth = new THREE.Mesh(geo, mat); pivot.add(cloth);
      const rod = new THREE.Mesh(rodGeo, rodMat); rod.position.set(b.x + 0.5, 1.94, b.y + 1 + 0.05);
      group.add(pivot, rod); bannerParts.push({ pivot, rod, b, ph: r() * 6 });
    }
  }

  // ---- moonlight: shafts slanting down from high windows in the big rooms
  const shafts = [];
  const shaftMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shaftTex()), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, opacity: 0.22 });
  const shaftGeo = new THREE.PlaneGeometry(1.1, 3.4); shaftGeo.translate(0, -1.7, 0); // hung from its top edge
  const shaftGeoX = shaftGeo.clone().rotateY(Math.PI / 2);
  const landMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowTex("200,190,255", 0.7)), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  for (const rm of rooms) {
    const kind = kindOf(rm), w = rm.x1 - rm.x0 + 1;
    if (!["hall", "chapel", "throne", "library"].includes(kind) || w < 6) continue;
    const n = kind === "throne" ? 3 : w >= 10 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const x = rm.x0 + (k + 0.5) * w / n + (r() - 0.5) * 1.2, y0 = rm.y0;
      // from high on the north-west, slanting down to the east and a little south: across the screen, not at the camera
      const top = 3.1, dir = new THREE.Vector3(0.62, -0.74, 0.26).normalize(), len = top / -dir.y;
      const g = new THREE.Group(); g.position.set(x - 1.2, top, y0 + 0.3);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); g.scale.set(1, len / 3.4, 1);
      for (const geo of [shaftGeo, shaftGeoX]) g.add(new THREE.Mesh(geo, shaftMat)); // two crossed sheets, so it has body from any side
      const land = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.3), landMat); land.rotation.x = -Math.PI / 2;
      land.position.set(g.position.x + dir.x * len * 0.97, 0.007, g.position.z + dir.z * len * 0.97);
      group.add(g, land); shafts.push({ g, land, ph: r() * 6 });
    }
  }

  let view = 0;
  return {
    group,
    blend(f) { view = f; },
    tick(t, dt) {
      for (const { f, core, c } of flames) {
        const k = 0.85 + 0.15 * Math.sin(t * 13 + c.ph) * Math.sin(t * 7.1 + c.ph * 2);
        f.scale.set(0.16 * k, 0.24 * k, 1); core.scale.set(0.05, 0.08 * k, 1);
      }
      for (const bp of bannerParts) {
        const sunk = view < 0.5 && wallSunk(bp.b.x, bp.b.y);
        bp.pivot.visible = bp.rod.visible = !sunk;
        bp.pivot.rotation.x = 0.04 + Math.sin(t * 0.9 + bp.ph) * 0.03; bp.pivot.rotation.z = Math.sin(t * 0.6 + bp.ph) * 0.015;
      }
      landMat.opacity = 0.85 + 0.15 * Math.sin(t * 0.35);
      shaftMat.opacity = (0.2 + 0.04 * Math.sin(t * 0.4)) * (1 - view * 0.4);
    },
  };
}
