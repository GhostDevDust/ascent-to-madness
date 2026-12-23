// The grounds outside the castle, for the HD-2D and first-person views:
// a night sky with a huge moon and drifting cloud, the castle's west face towering over the road (battlements,
// glowing windows, gate towers, a keep and a needle spire), dead trees, a fenced graveyard, lamp posts,
// ground mist, bats circling the towers, and the odd flash of distant lightning.
import * as THREE from "three";
import { sfx } from "./art.js";

const FAC_H = 7.4;         // the castle's outer wall
const TOWER_H = 10.2;      // the gate towers
const MOON_DIR = new THREE.Vector3(0.68, 0.47, -0.57).normalize(); // over the castle's north-west corner, seen from the road

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296);
}
const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; };
const tex = (c, nearest = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter; } return t; };

// many small geometries -> one (so a whole tree or fence is a single draw)
function merge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
const UP = new THREE.Vector3(0, 1, 0);
// a cylinder from point a toward direction d (unit), length len
function limbGeo(a, d, len, r0, r1, sides) {
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, true);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d));
  g.translate(a.x, a.y, a.z);
  return g;
}

// a gnarled dead tree: a leaning trunk that splits into crooked, thinning branches, with roots gripping the ground
function deadTree(seed) {
  const r = rng(seed), geos = [];
  const limb = (from, dir, len, rad, depth) => {
    const p = from.clone(), d = dir.clone(), segs = depth >= 3 ? 3 : 2;
    for (let i = 0; i < segs; i++) {
      const l = len / segs, r1 = rad * (depth > 0 ? 0.82 : 0.5);
      geos.push(limbGeo(p, d, l, rad, r1, depth >= 2 ? 6 : 4));
      p.addScaledVector(d, l);
      d.add(new THREE.Vector3((r() - 0.5) * 0.7, (r() - 0.4) * 0.35, (r() - 0.5) * 0.7)).normalize();
      rad = r1;
    }
    if (depth > 0) {
      const n = depth >= 3 ? 3 : 2 + (r() < 0.45 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2 + k * 2.1, spread = 0.6 + r() * 0.55;
        const nd = d.clone().multiplyScalar(1 - spread * 0.45).add(new THREE.Vector3(Math.cos(a) * spread, 0.1 + r() * 0.3, Math.sin(a) * spread)).normalize();
        limb(p.clone(), nd, len * (0.55 + r() * 0.22), rad, depth - 1);
      }
    }
  };
  limb(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3((r() - 0.5) * 0.25, 1, (r() - 0.5) * 0.25).normalize(), 2.3 + r() * 0.9, 0.2 + r() * 0.07, 3);
  for (let k = 0; k < 5; k++) { const a = k * 1.26 + r() * 0.6; geos.push(limbGeo(new THREE.Vector3(0, 0.35, 0), new THREE.Vector3(Math.cos(a), -0.42, Math.sin(a)).normalize(), 0.85, 0.11, 0.02, 4)); }
  return merge(geos);
}

export function buildOutdoors(scene, s, { wallH, stoneMat, roundStoneMat = stoneMat, boxGeo }) {
  const m = s.m, OX = m.ox;
  const cell = (x, y) => m.cells[y]?.[x];
  const isWall = (x, y) => "#TS".includes(cell(x, y) ?? "#");
  const outdoorOpen = (x, y) => x >= 0 && x < OX && cell(x, y) !== undefined && !"^O".includes(cell(x, y));
  const isWood = (x, y) => "wk".includes(cell(x, y) ?? "#");
  const clearing = (x, y) => outdoorOpen(x, y) && !isWood(x, y);
  // the castle's rows (the map has wood above and below it)
  let CY0 = 0; while (CY0 < m.h && isWood(OX, CY0)) CY0++;
  let CY1 = m.h - 1; while (CY1 > 0 && isWood(OX, CY1)) CY1--;
  const tall = new THREE.Group(); scene.add(tall);       // the castle's upper works: hidden in HD-2D while you're indoors (they'd block the view)
  const yard = new THREE.Group(); scene.add(yard);       // things standing on the grounds
  const sky = new THREE.Group(); scene.add(sky);         // sky dome, moon, clouds: they follow the camera

  // ---------- materials ----------
  const bark = new THREE.MeshLambertMaterial({ color: 0x4a4258 });
  const iron = new THREE.MeshLambertMaterial({ color: 0x2a2434 });
  const grave = roundStoneMat(2);
  const castleStone = [0, 1, 2, 3].map((i) => stoneMat(i));      // flat walls: one masonry, laid in world space
  const roundStone = [0, 1, 2, 3].map((i) => roundStoneMat(i));  // towers wrap their own tiles around
  const roofTex = tex(canvas(32, 32, (g) => {
    g.fillStyle = "#1c1428"; g.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 6) for (let x = (y / 6) % 2 ? -4 : 0; x < 32; x += 8) {
      g.fillStyle = "#2a1f3d"; g.fillRect(x + 1, y, 7, 5); g.fillStyle = "#4b3a6b"; g.fillRect(x + 1, y + 4, 7, 1); g.fillStyle = "#0e0a16"; g.fillRect(x, y, 1, 6);
    }
  }));
  roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping; roofTex.repeat.set(6, 3);
  const roof = new THREE.MeshLambertMaterial({ map: roofTex });
  // arched windows, some burning green, some dark
  const windowCv = (lit) => canvas(16, 32, (g) => {
    g.fillStyle = "#0e0a16"; g.fillRect(2, 6, 12, 26); g.beginPath(); g.arc(8, 8, 6, Math.PI, 0); g.fill();
    g.fillStyle = lit ? "#39ff6a" : "#2a1f3d"; g.fillRect(4, 8, 8, 22); g.beginPath(); g.arc(8, 8.5, 4, Math.PI, 0); g.fill();
    if (lit) { g.fillStyle = "#1fae45"; g.fillRect(4, 20, 8, 10); g.fillStyle = "#c8ffd8"; g.fillRect(6, 10, 2, 4); }
    g.fillStyle = "#0e0a16"; g.fillRect(7, 5, 2, 25); g.fillRect(4, 16, 8, 2);
  });
  const winLit = new THREE.MeshBasicMaterial({ map: tex(windowCv(true)), transparent: true, alphaTest: 0.5 });
  const winDark = new THREE.MeshBasicMaterial({ map: tex(windowCv(false)), transparent: true, alphaTest: 0.5 });
  const winGeo = new THREE.PlaneGeometry(0.55, 1.1);
  const addWindow = (parent, x, y, z, yaw, lit) => { const w = new THREE.Mesh(winGeo, lit ? winLit : winDark); w.position.set(x, y, z); w.rotation.y = yaw; parent.add(w); };

  // ---------- the castle's west face: the wall rises far above the halls, crowned with battlements ----------
  const extCells = [], gateRows = [];
  for (let y = CY0; y <= CY1; y++) { if (isWall(OX, y)) extCells.push(y); else gateRows.push(y); }
  // every outer wall of the castle (the west face, and the sides and back that face the wood) rises to the battlements
  const outer = [];
  for (let y = CY0; y <= CY1; y++) for (let x = OX; x < m.w; x++) {
    if (!isWall(x, y) || isWood(x, y)) continue;
    const d = x === OX ? [-1, 0] : [[0, -1], [0, 1], [1, 0], [-1, 0]].find(([dx, dy]) => isWood(x + dx, y + dy));
    if (d) outer.push({ x, y, dx: d[0], dy: d[1] });
  }
  const upperH = FAC_H - wallH, upperGeo = boxGeo(upperH);
  const upper = new THREE.InstancedMesh(upperGeo, castleStone[0], outer.length);
  const M4 = new THREE.Matrix4();
  outer.forEach((o, i) => upper.setMatrixAt(i, M4.makeTranslation(o.x + 0.5, wallH + upperH / 2, o.y + 0.5)));
  upper.computeBoundingSphere(); tall.add(upper);
  const merlonGeo = new THREE.BoxGeometry(0.5, 0.6, 0.5);
  const merlons = new THREE.InstancedMesh(merlonGeo, castleStone[1], outer.length);
  outer.forEach((o, i) => merlons.setMatrixAt(i, M4.makeTranslation(o.x + 0.5 + o.dx * 0.25 + (o.dx ? 0 : -0.25), FAC_H + 0.3, o.y + 0.5 + o.dy * 0.25 + (o.dy ? 0 : -0.25))));
  merlons.computeBoundingSphere(); tall.add(merlons);
  // a stone band and a row of corbels under the battlements
  for (const [y0, y1] of runs(extCells)) {
    const len = y1 - y0 + 1;
    for (const [hh, th, out] of [[wallH + 0.15, 0.18, 0.1], [FAC_H - 0.35, 0.25, 0.16]]) {
      const band = new THREE.Mesh(boxGeo(th), castleStone[3]); band.scale.set(out * 2, 1, len); band.position.set(OX, hh, y0 + len / 2); tall.add(band);
    }
  }
  const wr = rng(5);
  for (const y of extCells) if (y % 3 === 1 && gateRows.every((g) => Math.abs(g - y) > 2)) addWindow(tall, OX - 0.01, 5.2, y + 0.5, -Math.PI / 2, wr() < 0.6);

  // the gate: a deep stone arch with the portcullis drawn up into it
  for (const gy of gateRows) {
    const lintel = new THREE.Mesh(boxGeo(FAC_H - 2.7), castleStone[2]); lintel.scale.set(2, 1, 1);
    lintel.position.set(OX + 1, 2.7 + (FAC_H - 2.7) / 2, gy + 0.5); tall.add(lintel);
    // voussoirs: a pointed arch of big stones framing the opening
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI, side = i < 4 ? -1 : i > 4 ? 1 : 0;
      const k = Math.sin(a), st = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.26), castleStone[1]);
      st.position.set(OX - 0.06, 2.0 + k * 0.95 + (side === 0 ? 0.08 : 0), gy + 0.5 + Math.cos(a) * 0.62);
      st.rotation.x = -Math.cos(a) * 0.6; tall.add(st);
    }
    for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.3, 4), iron); sp.rotation.x = Math.PI; sp.position.set(OX + 0.25, 2.55, gy + 0.12 + i * 0.15); tall.add(sp); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1), iron); bar.position.set(OX + 0.25, 2.66, gy + 0.5); tall.add(bar);
  }

  // ---------- towers: round, crenellated, with a tall slate cone ----------
  const towers = []; // { group, x, z, r } (the gate towers shrink out of the way in HD-2D when they'd hide you)
  function tower(x, z, r, h, { windows = 3, faceYaw = -Math.PI / 2, base = 0, mat = roundStone[1] } = {}) {
    // (towers at the ends of the west face are taller and wider than the gate towers)
    const g = new THREE.Group(); g.position.set(x, base, z);
    const bodyH = h - base, body = new THREE.CylinderGeometry(r, r * 1.08, bodyH, 18);
    body.attributes.uv.array.forEach((v, i, a) => { a[i] = i % 2 ? v * bodyH : v * Math.PI * 2 * r; });
    const bm = new THREE.Mesh(body, mat); bm.position.y = bodyH / 2; g.add(bm);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r, 0.45, 18), roundStone[3]); crown.position.y = bodyH + 0.22; g.add(crown); crown.userData.top = true;
    const n = Math.max(6, Math.round(r * 7));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, mm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.3), castleStone[3]); mm.position.set(Math.cos(a) * r * 1.1, bodyH + 0.7, Math.sin(a) * r * 1.1); mm.rotation.y = -a; mm.userData.top = true; g.add(mm); }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, r * 3.4, 18), roof); cone.position.y = bodyH + 0.45 + r * 1.7; g.add(cone); cone.userData.top = true;
    const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.9, 4), iron); spike.position.y = bodyH + 0.45 + r * 3.4 + 0.4; g.add(spike); spike.userData.top = true;
    for (let i = 0; i < windows; i++) {
      const yy = 2.6 + i * ((bodyH - 3.4) / Math.max(1, windows - 1 || 1)), a = faceYaw + (i % 2 ? 0.35 : -0.25);
      addWindow(g, Math.sin(a) * (r + 0.03), yy, Math.cos(a) * (r + 0.03), a, (i + Math.floor(x)) % 3 !== 1);
    }
    tall.add(g);
    return g;
  }
  // the gate towers stand on the O cells, joined to the wall by a short block of masonry
  const seen = new Set();
  for (let y = 0; y < m.h; y++) for (let x = 0; x < OX; x++) {
    if (cell(x, y) !== "O" || seen.has(`${x},${y}`)) continue;
    const todo = [[x, y]], cells = [];
    seen.add(`${x},${y}`);
    while (todo.length) { const [cx, cy] = todo.pop(); cells.push([cx, cy]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${cx + dx},${cy + dy}`; if (cell(cx + dx, cy + dy) === "O" && !seen.has(k)) { seen.add(k); todo.push([cx + dx, cy + dy]); } } }
    const x0 = Math.min(...cells.map((c) => c[0])), x1 = Math.max(...cells.map((c) => c[0])) + 1, y0 = Math.min(...cells.map((c) => c[1])), y1 = Math.max(...cells.map((c) => c[1])) + 1;
    const r = (y1 - y0) / 2, cx = x0 + r, cz = (y0 + y1) / 2;
    const gate = gateRows.length && Math.abs(gateRows[0] + 0.5 - cz) < 8, toward = gate ? Math.sign(gateRows[0] + 0.5 - cz) : 0; // gate towers look out over the road
    const th = gate ? TOWER_H : 12.5;
    const g = tower(cx, cz, r, th, { faceYaw: -Math.PI / 2 + toward * 0.6, windows: gate ? 3 : 4 });
    const joinH = th - 1.2, join = new THREE.Mesh(boxGeo(joinH), castleStone[0]); join.scale.set(Math.max(0.1, OX - cx + 0.02), 1, (y1 - y0) * 0.9);
    join.position.set((cx + OX) / 2 + 0.01, joinH / 2, cz); tall.add(join);
    towers.push({ group: g, join, x: cx, z: cz, r, h: th, sink: 1 });
  }
  // the keep rising behind the west face, with its needle spire
  const keepX0 = OX + 4, keepX1 = OX + 12, keepZ0 = CY0 + 12, keepZ1 = CY0 + 29, keepH = 12.6, keepBase = wallH + 0.06;
  {
    const kh = keepH - keepBase, keep = new THREE.Mesh(boxGeo(kh), castleStone[2]);
    keep.scale.set(keepX1 - keepX0, 1, keepZ1 - keepZ0); keep.position.set((keepX0 + keepX1) / 2, keepBase + kh / 2, (keepZ0 + keepZ1) / 2); tall.add(keep);
    for (let z = keepZ0 + 0.25; z < keepZ1; z += 1) { const mm = new THREE.Mesh(merlonGeo, castleStone[1]); mm.position.set(keepX0 + 0.25, keepH + 0.3, z); tall.add(mm); }
    for (let z = keepZ0 + 1.5; z < keepZ1 - 1; z += 2.2) for (const yy of [8.4, 10.8]) addWindow(tall, keepX0 - 0.01, yy, z, -Math.PI / 2, wr() < 0.45);
    for (const [x, z] of [[keepX0, keepZ0], [keepX0, keepZ1]]) tower(x, z, 1.0, keepH + 2.6, { base: keepBase, windows: 2, mat: roundStone[2] });
    tower(OX + 9, CY0 + 20.5, 1.35, 19.5, { base: keepBase, windows: 4, mat: roundStone[1] });
    tower(OX + 6.5, CY0 + 14.2, 0.85, 15.6, { base: keepBase, windows: 3, mat: roundStone[3] });
  }

  // ---------- dead trees ----------
  // The lost wood: every pattern tree is the same tree, turned to face away from its tile's centre, so the wood looks
  // identical after the loop moves you by whole tiles or turns you a quarter turn. Instanced in chunks so the
  // camera only draws the chunks it can see.
  const dist = (x, y) => { let best = 9; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (outdoorOpen(x + dx, y + dy) && !isWood(x + dx, y + dy)) best = Math.min(best, Math.hypot(dx, dy)); return best; };
  const tr = rng(11), spots = [], P = 6, C = 3;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const c = cell(x, y);
    if (c === "k") {
      const rx = x + 0.5 - (Math.floor(x / P) * P + C), ry = y + 0.5 - (Math.floor(y / P) * P + C);
      spots.push({ x: x + 0.5, z: y + 0.5, s: 1.3, rot: 0.6 - Math.atan2(ry, rx), v: 0 });
    } else if (c === "t") spots.push({ x: x + 0.5, z: y + 0.5, s: 1.05 + tr() * 0.3, rot: tr() * Math.PI * 2, v: 1 + Math.floor(tr() * 5) });
    else if (c === "^" && x < OX - 2) {
      const d = dist(x, y), prob = d <= 1.5 ? 0.7 : d <= 2.5 ? 0.45 : d <= 4.5 ? 0.18 : 0;
      if (tr() < prob) spots.push({ x: x + 0.2 + tr() * 0.6, z: y + 0.2 + tr() * 0.6, s: 0.75 + tr() * 0.55, rot: tr() * Math.PI * 2, v: 1 + Math.floor(tr() * 5) });
    }
  }
  const VARIANTS = 6, treeGeos = Array.from({ length: VARIANTS }, (_, i) => deadTree(101 + i * 37));
  const CH = 16, sets = new Map();
  for (const sp of spots) { sp.sink = 1; const k = `${sp.v}:${Math.floor(sp.x / CH)},${Math.floor(sp.z / CH)}`; if (!sets.has(k)) sets.set(k, { v: sp.v, spots: [] }); sets.get(k).spots.push(sp); }
  const treeSets = [...sets.values()].map((set) => { const im = new THREE.InstancedMesh(treeGeos[set.v], bark, set.spots.length); yard.add(im); for (const sp of set.spots) sp.set = set; return { ...set, im, dirty: true }; });
  for (const ts of treeSets) for (const sp of ts.spots) sp.set = ts;
  const q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  const placeTrees = (all) => { for (const ts of treeSets) { if (!all && !ts.dirty) continue; ts.dirty = false; ts.spots.forEach((t, i) => { q.setFromAxisAngle(UP, t.rot); pos.set(t.x, -(1 - t.sink) * 7.5 * t.s, t.z); scl.setScalar(t.s); ts.im.setMatrixAt(i, M4.compose(pos, q, scl)); }); ts.im.instanceMatrix.needsUpdate = true; ts.im.computeBoundingSphere(); } };
  placeTrees(true);
  // brambles along the edge of the wood, so it reads as a wall of thorns
  const bramble = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < OX - 1; x++) if (cell(x, y) === "^" && dist(x, y) <= 1.5) for (let k = 0; k < 2; k++) bramble.push([x + tr(), y + tr(), 0.5 + tr() * 0.6]);
  const brMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 1, 5), new THREE.MeshLambertMaterial({ color: 0x1c1626 }), bramble.length);
  bramble.forEach(([x, z, h], i) => { q.setFromAxisAngle(UP, tr() * 6); pos.set(x, h / 2, z); scl.set(1, h, 1); brMesh.setMatrixAt(i, M4.compose(pos, q, scl)); });
  yard.add(brMesh);

  // ---------- the graveyard: leaning headstones, crosses, and a spiked iron fence ----------
  const gr = rng(23);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < OX; x++) {
    if (cell(x, y) !== "+") continue;
    const kind = gr(), parts = [];
    if (kind < 0.3) { parts.push(new THREE.BoxGeometry(0.14, 1.05, 0.14).translate(0, 0.52, 0), new THREE.BoxGeometry(0.6, 0.14, 0.14).translate(0, 0.72, 0)); }
    else if (kind < 0.45) { parts.push(new THREE.CylinderGeometry(0.1, 0.2, 1.3, 4).translate(0, 0.65, 0), new THREE.BoxGeometry(0.45, 0.2, 0.45).translate(0, 0.1, 0)); }
    else { parts.push(new THREE.BoxGeometry(0.64, 0.7, 0.16).translate(0, 0.35, 0), new THREE.CylinderGeometry(0.32, 0.32, 0.16, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0.7, 0)); }
    const st = new THREE.Mesh(merge(parts), grave);
    st.position.set(x + 0.5 + (gr() - 0.5) * 0.15, -0.02, y + 0.4);
    st.rotation.set((gr() - 0.5) * 0.25, (gr() - 0.5) * 0.4, (gr() - 0.5) * 0.25);
    yard.add(st);
    const mound = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.85), new THREE.MeshLambertMaterial({ color: 0x241a20 })); mound.position.set(x + 0.5, 0.04, y + 1.0); mound.rotation.y = (gr() - 0.5) * 0.2; yard.add(mound);
  }
  {
    const geos = [], isF = (x, y) => cell(x, y) === "f";
    for (let y = 0; y < m.h; y++) for (let x = 0; x < OX; x++) {
      if (!isF(x, y)) continue;
      const cx = x + 0.5, cz = y + 0.5;
      geos.push(new THREE.BoxGeometry(0.1, 1.4, 0.1).translate(cx, 0.7, cz), new THREE.ConeGeometry(0.08, 0.22, 4).translate(cx, 1.5, cz));
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        if (!isF(x + dx, y + dy)) continue;
        geos.push(new THREE.BoxGeometry(dx ? 1 : 0.04, 0.05, dy ? 1 : 0.04).translate(cx + dx * 0.5, 0.28, cz + dy * 0.5));
        geos.push(new THREE.BoxGeometry(dx ? 1 : 0.04, 0.05, dy ? 1 : 0.04).translate(cx + dx * 0.5, 1.08, cz + dy * 0.5));
        for (let i = 1; i < 6; i++) { const k = i / 6, bx = cx + dx * k, bz = cz + dy * k; geos.push(new THREE.BoxGeometry(0.035, 1.2, 0.035).translate(bx, 0.6, bz), new THREE.ConeGeometry(0.045, 0.14, 4).translate(bx, 1.26, bz)); }
      }
    }
    if (geos.length) yard.add(new THREE.Mesh(merge(geos), iron));
  }
  // lamp posts (their green flames and light are added with the castle torches)
  for (let y = 0; y < m.h; y++) for (let x = 0; x < OX; x++) {
    if (cell(x, y) !== "L") continue;
    const cx = x + 0.5, cz = y + 0.5, geos = [
      new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(cx, 0.15, cz), new THREE.CylinderGeometry(0.05, 0.08, 2.1, 6).translate(cx, 1.25, cz),
      new THREE.BoxGeometry(0.34, 0.05, 0.34).translate(cx, 2.22, cz), new THREE.ConeGeometry(0.26, 0.28, 4).translate(cx, 2.82, cz),
    ];
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) geos.push(new THREE.BoxGeometry(0.03, 0.46, 0.03).translate(cx + dx * 0.14, 2.46, cz + dz * 0.14));
    yard.add(new THREE.Mesh(merge(geos), iron));
  }
  // black earth under and beyond the wood, so first person never looks off the edge of the world
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x120e19 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(OX / 2, -0.03, m.h / 2); yard.add(ground);

  // ---------- ground mist ----------
  const mistTex = new THREE.CanvasTexture(canvas(64, 64, (g) => { const gr2 = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr2.addColorStop(0, "rgba(154,134,196,.9)"); gr2.addColorStop(0.5, "rgba(122,100,163,.35)"); gr2.addColorStop(1, "rgba(122,100,163,0)"); g.fillStyle = gr2; g.fillRect(0, 0, 64, 64); }));
  const mistMat = new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.06, depthWrite: false });
  const mist = [], mr = rng(31);
  for (let i = 0; i < 80; i++) {
    let x, z, tries = 0;
    do { x = OX - 24 + mr() * 24; z = CY0 + 10 + mr() * 23; } while (!clearing(Math.floor(x), Math.floor(z)) && ++tries < 30);
    const sp = new THREE.Sprite(mistMat); const k = 2.5 + mr() * 3; sp.scale.set(k * 1.6, k * 0.55, 1);
    sp.position.set(x, 0.12 + mr() * 0.35, z); yard.add(sp); mist.push({ sp, x0: x, sp0: 0.08 + mr() * 0.12, ph: mr() * 6 });
  }

  // ---------- the sky: deep violet, stars, the far hills, a huge moon and slow cloud ----------
  const skyCv = canvas(1024, 512, (g, w, h) => {
    const gr2 = g.createLinearGradient(0, 0, 0, h);
    gr2.addColorStop(0, "#06050c"); gr2.addColorStop(0.28, "#171030"); gr2.addColorStop(0.44, "#3a2d5e"); gr2.addColorStop(0.49, "#4a3a70"); gr2.addColorStop(0.5, "#161229"); gr2.addColorStop(1, "#0b0812");
    g.fillStyle = gr2; g.fillRect(0, 0, w, h);
    const r = rng(41);
    for (let i = 0; i < 900; i++) { const y = Math.pow(r(), 1.6) * h * 0.47, x = r() * w, b = r(); g.fillStyle = b < 0.08 ? "#c8ffd8" : b < 0.3 ? "#9a86c4" : "#d8d8e0"; g.globalAlpha = 0.35 + r() * 0.65 * (1 - y / (h * 0.5)); g.fillRect(x, y, b > 0.97 ? 2 : 1, b > 0.97 ? 2 : 1); }
    g.globalAlpha = 1;
    // two ridges of hills on the horizon, the near one bristling with dead trees
    for (const [base, amp, col, trees] of [[0.47, 0.032, "#241b3e", false], [0.492, 0.02, "#0e0a18", true]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) {
        const y = h * (base - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + base * 40)) * (0.6 + 0.4 * Math.sin(x * 0.0037 + 2)));
        g.lineTo(x, y);
        if (trees && r() < 0.18) { g.lineTo(x + 1, y - 3 - r() * 7); g.lineTo(x + 2, y); }
      }
      g.lineTo(w, h); g.closePath(); g.fill();
    }
  });
  const skyMat = new THREE.MeshBasicMaterial({ map: tex(skyCv, false), side: THREE.BackSide, fog: false, depthWrite: false, transparent: true });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), skyMat); dome.renderOrder = -2; sky.add(dome);
  const moonTex = new THREE.CanvasTexture(canvas(128, 128, (g) => {
    const r = rng(53);
    g.fillStyle = "#e4e0ee"; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(154,144,184,${0.25 + r() * 0.3})`; g.beginPath(); g.arc(30 + r() * 68, 30 + r() * 68, 4 + r() * 13, 0, Math.PI * 2); g.fill(); }
    const sh = g.createRadialGradient(80, 50, 20, 64, 64, 60); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(60,40,90,.35)"); g.fillStyle = sh; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
  }));
  moonTex.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false })); moon.scale.set(12, 12, 1); moon.renderOrder = -1; sky.add(moon);
  const haloTex = new THREE.CanvasTexture(canvas(128, 128, (g) => { const h2 = g.createRadialGradient(64, 64, 8, 64, 64, 64); h2.addColorStop(0, "rgba(200,190,240,.55)"); h2.addColorStop(0.25, "rgba(154,134,196,.22)"); h2.addColorStop(1, "rgba(122,100,163,0)"); g.fillStyle = h2; g.fillRect(0, 0, 128, 128); }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(46, 46, 1); halo.renderOrder = -1; sky.add(halo);
  const cloudCv = (seed) => canvas(128, 40, (g) => { const r = rng(seed); for (let i = 0; i < 26; i++) { const x = 14 + r() * 100, y = 14 + r() * 14, rr = 6 + r() * 12; const c = g.createRadialGradient(x, y, 0, x, y, rr); c.addColorStop(0, "rgba(58,46,86,.75)"); c.addColorStop(1, "rgba(42,31,61,0)"); g.fillStyle = c; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); } });
  const clouds = [0, 1, 2, 3, 4, 5].map((i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cloudCv(61 + i)), fog: false, depthWrite: false, transparent: true })); sp.scale.set(26, 7, 1); sp.renderOrder = -1; sky.add(sp); return { sp, a: i * 1.1 + 0.2, el: 0.22 + (i % 3) * 0.1, v: 0.006 + i * 0.0015 }; });
  // moonlight: pale and cold, from behind the castle
  const moonLight = new THREE.DirectionalLight(0xb4a8e8, 0);
  moonLight.position.set(OX / 2 + MOON_DIR.x * 50, MOON_DIR.y * 50, m.h / 2 + MOON_DIR.z * 50); moonLight.target.position.set(OX / 2, 0, m.h / 2);
  scene.add(moonLight, moonLight.target);

  // ---------- bats, wheeling around the towers ----------
  const batFrames = [0, 1].map((f) => { const t = tex(canvas(16, 8, (g) => {
    g.fillStyle = "#0e0a16"; g.fillRect(7, 3, 2, 3); g.fillRect(6, 2, 1, 1); g.fillRect(9, 2, 1, 1);
    if (f) { g.fillRect(1, 1, 6, 2); g.fillRect(9, 1, 6, 2); g.fillRect(0, 0, 2, 1); g.fillRect(14, 0, 2, 1); }
    else { g.fillRect(2, 4, 5, 2); g.fillRect(9, 4, 5, 2); g.fillRect(1, 6, 2, 1); g.fillRect(13, 6, 2, 1); }
  })); return new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: 0.5 }); });
  const br2 = rng(71);
  const batCenters = [[OX + 9, CY0 + 20.5, 15], ...towers.map((t) => [t.x, t.z, t.h - 1])];
  const bats = Array.from({ length: 9 }, (_, i) => { const sp = new THREE.Sprite(batFrames[0]); sp.scale.set(0.55, 0.28, 1); tall.add(sp); const c = batCenters[i % batCenters.length]; return { sp, c, r: 2 + br2() * 3.5, h: c[2] + br2() * 3, w: (0.5 + br2() * 0.6) * (br2() < 0.5 ? -1 : 1), ph: br2() * 6 }; });

  // ---------- every frame ----------
  let flash = 0, flashT = 7 + Math.random() * 8, flicker = 0;
  const camRel = new THREE.Vector3();
  let snapNext = false;
  function tick(t, dt, camera, fp, outK, player, camYaw = 0, lostK = 0) {
    // in HD-2D the castle's upper works would sit right over the halls (and over you, in the wood behind it): only shown in front of it
    const indoorsHd = !fp && player.x > OX - 0.2;
    tall.visible = !indoorsHd;
    yard.visible = outK > 0.001 || player.x < OX + 9;
    // deep in the lost wood the canopy closes over: no sky, no moon, no moonlight
    sky.visible = (outK > 0.001 || fp) && lostK < 0.995;
    skyMat.opacity = 1 - lostK;
    for (const sp of [moon, halo, ...clouds.map((c) => c.sp)]) sp.material.opacity = 1 - lostK;
    sky.position.copy(camera.position);
    moon.position.copy(MOON_DIR).multiplyScalar(58);
    halo.position.copy(moon.position).multiplyScalar(1.01);
    for (const c of clouds) { c.a += c.v * dt; camRel.set(Math.cos(c.a) * Math.cos(c.el), Math.sin(c.el), Math.sin(c.a) * Math.cos(c.el)).multiplyScalar(56); c.sp.position.copy(camRel); }
    moonLight.intensity = (outK * (fp ? 1.1 : 1.15) + flash * 2.5) * (1 - lostK);
    // HD-2D: anything tall between the camera and you sinks out of the way, like the castle walls do
    const hd = !fp;
    // trees on the camera's side of you sink out of sight, so the wood never hides the wizard
    // (relative to where the camera actually is: the loop can turn it)
    const cs = Math.cos(camYaw), sn = Math.sin(camYaw), k = snapNext ? 1 : Math.min(1, dt * 6);
    const between = (x, z, reach, wide) => { const dx = x - player.x, dz = z - player.y, along = dx * sn + dz * cs, side = Math.abs(dx * cs - dz * sn); return hd && along > -0.6 && along < reach && side < wide + along * 0.5; };
    for (const sp of spots) {
      if (Math.abs(sp.x - player.x) > 20 || Math.abs(sp.z - player.y) > 20) { if (sp.sink !== 1) { sp.sink = 1; sp.set.dirty = true; } continue; }
      const want = between(sp.x, sp.z, 12, 4.5) ? 0 : 1, ns = sp.sink + (want - sp.sink) * k;
      if (Math.abs(ns - sp.sink) > 0.001) { sp.sink = ns; sp.set.dirty = true; }
    }
    placeTrees(false);
    for (const tw of towers) {
      const block = between(tw.x, tw.z, 9, 2.4 + tw.r);
      tw.sink += ((block ? 0 : 1) - tw.sink) * (snapNext ? 1 : Math.min(1, dt * 5));
      const drop = -(tw.h - 1.4) * (1 - tw.sink);
      tw.group.position.y = drop; tw.join.position.y = (tw.h - 1.2) / 2 + drop;
      for (const c of tw.group.children) if (c.userData.top) c.visible = tw.sink > 0.6;
    }
    for (const ms of mist) ms.sp.position.x = ms.x0 + Math.sin(t * ms.sp0 + ms.ph) * 1.6;
    mistMat.opacity = (fp ? 0.035 : 0.016) + (fp ? 0.02 : 0.008) * Math.sin(t * 0.3); // (in explore the billboards face the camera and stack into a wall: keep them faint)
    for (const b of bats) {
      const a = t * b.w + b.ph;
      b.sp.position.set(b.c[0] + Math.cos(a) * b.r, b.h + Math.sin(t * 1.3 + b.ph) * 0.6, b.c[1] + Math.sin(a) * b.r * 0.8);
      b.sp.material = batFrames[Math.floor(t * 9 + b.ph * 3) % 2];
    }
    // distant lightning: a double flash over the hills, and thunder a moment later
    if ((flashT -= dt) <= 0) {
      flashT = 9 + Math.random() * 14;
      if (outK > 0.5) { flash = 1; flicker = 0.12; setTimeout(() => sfx("gate"), 700 + Math.random() * 900); }
    }
    if (flicker > 0 && (flicker -= dt) <= 0) flash = Math.max(flash, 0.7);
    flash = Math.max(0, flash - dt * 3.2);
    skyMat.color.setScalar(1 + flash * 1.6);
    snapNext = false;
    return { flash };
  }
  return { tick, wallH, facadeH: FAC_H, snap() { snapNext = true; } };
}

// [y0, y1] runs of consecutive numbers
function runs(list) {
  const out = [];
  for (const v of list) { const last = out[out.length - 1]; if (last && v === last[1] + 1) last[1] = v; else out.push([v, v]); }
  return out;
}
