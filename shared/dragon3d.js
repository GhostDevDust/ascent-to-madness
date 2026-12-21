// Vorthrax the Gloom Wyrm, as a real 3D model (explore and first person). The game moves him the same as ever (game.js:
// a slow body, a neck of segments that follows the head like a rope, a head that rears, bites and breathes); this
// builds a body that walks on four legs, a tail that sways, a neck that's one continuous tapering tube through the
// game's neck points, a horned head whose jaw drops when it bites or breathes, eyes that burn green, and two wings that
// breathe in and out. Being solid 3D, the neck can never draw over the head (the old billboards could).
//
//   const D = createDragon3D(THREE, scene); D.update(e, t, dt)   (e: the dragon enemy; hides itself when it's dead)
const NECK_BASE_H = 1.75; // the shoulder, where the neck leaves the body

export function createDragon3D(THREE, scene) {
  // ---- hide: purple scales, a paler belly, bone for horns, claws and teeth ----
  const scaleTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    g.fillStyle = "#3a2b55"; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
      const cx = x * 8 + (y % 2) * 4, cy = y * 7.5, sh = 0.75 + Math.random() * 0.5;
      const gr = g.createRadialGradient(cx, cy - 2, 0, cx, cy, 6); gr.addColorStop(0, `rgba(${160 * sh | 0},${132 * sh | 0},${205 * sh | 0},1)`); gr.addColorStop(0.65, `rgba(${92 * sh | 0},${72 * sh | 0},${132 * sh | 0},1)`); gr.addColorStop(1, "rgba(28,20,42,1)");
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 5.2, 0, Math.PI); g.lineTo(cx - 5.2, cy - 3); g.arc(cx, cy - 3, 5.2, Math.PI, 0, true); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  })();
  const bellyTex = (() => {
    const c = document.createElement("canvas"); c.width = 64; c.height = 64; const g = c.getContext("2d");
    for (let y = 0; y < 8; y++) { g.fillStyle = y % 2 ? "#7b786c" : "#a8a495"; g.fillRect(0, y * 8, 64, 7); g.fillStyle = "#2b2a26"; g.fillRect(0, y * 8 + 7, 64, 1); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const hide = new THREE.MeshLambertMaterial({ map: scaleTex, emissive: 0x160e24 });
  const belly = new THREE.MeshLambertMaterial({ map: bellyTex, emissive: 0x0a0a08 });
  const bone = new THREE.MeshLambertMaterial({ color: 0xcfcbbb, emissive: 0x141410 });
  const wingTex = (() => { // a leathery membrane with veins running out from the root
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, "#5a4380"); gr.addColorStop(1, "#2a1f3d"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(20,12,30,.7)"; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(40 + i * 8, 10 + i * 6, 128 - i * 6, 40 + i * 11); g.stroke(); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${140 + Math.random() * 60 | 0},${110 + Math.random() * 40 | 0},${170 + Math.random() * 50 | 0},.12)`; g.fillRect(Math.random() * 128, Math.random() * 128, 3, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const wingMat = new THREE.MeshLambertMaterial({ map: wingTex, emissive: 0x140b22, side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x8dffaa });
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x0d5e2a });
  const mats = [hide, belly, bone, wingMat];
  const mesh = (geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl); parent.add(m); return m; };

  const root = new THREE.Group(); scene.add(root);
  // ---- body (local +x is forward) ----
  const body = new THREE.Group(); root.add(body);
  const torso = mesh(new THREE.SphereGeometry(1, 24, 16), hide, body, [0, 1.25, 0], [0, 0, 0.12], [1.35, 0.85, 0.82]);
  torso.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 4; });
  mesh(new THREE.SphereGeometry(1, 20, 12), belly, body, [0.1, 1.0, 0], [0, 0, 0.12], [1.2, 0.6, 0.62]);
  const chest = mesh(new THREE.SphereGeometry(1, 18, 12), hide, body, [0.95, 1.45, 0], [0, 0, -0.5], [0.65, 0.6, 0.62]);
  chest.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 3; });
  for (let i = 0; i < 9; i++) { const k = i / 8; mesh(new THREE.ConeGeometry(0.09 - k * 0.03, 0.34 - k * 0.12, 5), bone, body, [1.05 - k * 2.2, 2.1 - Math.pow(k - 0.4, 2) * 0.9, 0], [0, 0, 0.3 + k * 0.4]); } // spine spikes
  // legs: thigh, shin, a foot with three claws; front pair at the shoulders, back pair at the hips
  const legs = [];
  for (const [fx, side] of [[0.75, 1], [0.75, -1], [-0.7, 1], [-0.7, -1]]) {
    const hip = new THREE.Group(); hip.position.set(fx, 1.05, side * 0.62); body.add(hip);
    mesh(new THREE.CapsuleGeometry(0.2, 0.45, 4, 10), hide, hip, [0, -0.3, 0]);
    const knee = new THREE.Group(); knee.position.set(0, -0.62, 0); hip.add(knee);
    mesh(new THREE.CapsuleGeometry(0.14, 0.3, 4, 8), hide, knee, [0.05, -0.2, 0]);
    const foot = mesh(new THREE.SphereGeometry(0.17, 10, 8), hide, knee, [0.15, -0.4, 0], [0, 0, 0], [1.4, 0.5, 1]);
    for (const cz of [-0.09, 0, 0.09]) mesh(new THREE.ConeGeometry(0.035, 0.16, 5), bone, foot, [0.2, -0.05, cz / 1], [0, 0, -Math.PI / 2], [0.7, 2, 1]);
    legs.push({ hip, knee, ph: fx > 0 ? (side > 0 ? 0 : Math.PI) : side > 0 ? Math.PI : 0 });
  }
  // wings: an arm (bone) and a membrane fanned between finger tips, folded half-open, breathing
  const wings = [];
  for (const side of [1, -1]) {
    const w = new THREE.Group(); w.position.set(0.45, 1.85, side * 0.5); body.add(w);
    const tips = [[-0.2, 1.1, 1.0], [-0.9, 0.9, 1.5], [-1.5, 0.5, 1.6], [-1.9, 0.05, 1.3]].map(([x, y, z]) => [x, y, z * side]);
    const elbow = [0.1, 1.25, 0.75 * side];
    const pts = [[0, 0, 0], elbow, ...tips, [-1.3, -0.1, 0.2 * side]];
    const pos = [], idx = [];
    for (const q of pts) pos.push(...q);
    for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(pts.flatMap(([x, y, z]) => [Math.hypot(x, z) / 2.2, y / 1.3 + 0.1]), 2));
    mesh(geo, wingMat, w);
    const bar = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = mesh(new THREE.CylinderGeometry(r * 0.6, r, A.distanceTo(B), 6), hide, w); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); };
    bar([0, 0, 0], elbow, 0.07); for (const t of tips) bar(elbow, t, 0.035);
    mesh(new THREE.ConeGeometry(0.05, 0.22, 5), bone, w, [elbow[0], elbow[1] + 0.12, elbow[2]]);
    wings.push({ w, side });
  }
  // ---- tail and neck: tubes rebuilt every frame along curves ----
  let tail = null, neck = null;
  function tube(old, pts, r0, r1, mat, radial = 10) {
    if (old) { scene.remove(old); old.geometry.dispose(); }
    const curve = new THREE.CatmullRomCurve3(pts), seg = 28, geo = new THREE.TubeGeometry(curve, seg, 1, radial, false), pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) { const t = i / seg, c = curve.getPointAt(t), r = r0 + (r1 - r0) * Math.pow(t, 0.8); for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); } }
    geo.computeVertexNormals(); const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) { uv.setX(k, uv.getX(k) * 6); uv.setY(k, uv.getY(k) * 2); }
    const m = new THREE.Mesh(geo, mat); scene.add(m); return m; // (built in world space, so it hangs off the scene, not the body)
  }
  // ---- head (local +x is the way it looks) ----
  const head = new THREE.Group(); head.scale.setScalar(1.35); scene.add(head);
  const skull = mesh(new THREE.SphereGeometry(1, 18, 12), hide, head, [0, 0.05, 0], [0, 0, 0], [0.42, 0.3, 0.32]);
  skull.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 2; });
  mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.62, 12), hide, head, [0.45, 0.04, 0], [0, 0, -Math.PI / 2], [1, 1, 0.9]); // the snout
  for (const z of [-0.08, 0.08]) mesh(new THREE.SphereGeometry(0.03, 6, 5), mouthMat, head, [0.76, 0.12, z]); // nostrils
  const jaw = new THREE.Group(); jaw.position.set(0.05, -0.12, 0); head.add(jaw); // pivots at the back of the mouth
  mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.66, 10), hide, jaw, [0.4, -0.06, 0], [0, 0, -Math.PI / 2], [1, 0.6, 0.85]);
  mesh(new THREE.BoxGeometry(0.62, 0.02, 0.24), mouthMat, jaw, [0.4, 0.02, 0]); // the inside of the mouth, lit green
  for (let i = 0; i < 6; i++) for (const z of [-0.12, 0.12]) { mesh(new THREE.ConeGeometry(0.022, 0.09, 4), bone, head, [0.2 + i * 0.1, -0.14, z * (1 - i * 0.06)], [Math.PI, 0, 0]); mesh(new THREE.ConeGeometry(0.02, 0.08, 4), bone, jaw, [0.2 + i * 0.1, 0.06, z * (1 - i * 0.06)]); }
  for (const z of [-1, 1]) { // horns sweeping back, brow ridges, eyes
    const horn = new THREE.Group(); horn.position.set(-0.15, 0.22, z * 0.18); head.add(horn);
    mesh(new THREE.ConeGeometry(0.07, 0.6, 6), bone, horn, [-0.25, 0.12, z * 0.05], [0, 0, 1.15]);
    mesh(new THREE.ConeGeometry(0.04, 0.3, 5), bone, horn, [-0.05, 0.05, z * 0.12], [z * 0.6, 0, 1.3]);
    mesh(new THREE.BoxGeometry(0.3, 0.06, 0.08), hide, head, [0.18, 0.2, z * 0.17], [z * 0.25, 0, -0.15]);
    mesh(new THREE.SphereGeometry(0.05, 10, 8), eyeMat, head, [0.2, 0.14, z * 0.2]);
  }
  const eyeGlow = new THREE.PointLight(0x39ff6a, 0.6, 2.2, 2); eyeGlow.position.set(0.35, 0.15, 0); head.add(eyeGlow);
  // a dim light of his own, so the hide reads even in a dark chapel
  const own = new THREE.PointLight(0xb8a0ff, 1.6, 7, 1.4); own.position.set(0.6, 3.4, 0); root.add(own);
  const all = [root, head];

  let walkPh = 0, lx = null, ly = null, hurtWas = false;
  function update(e, t, dt) {
    const vis = !!e.alive; for (const g of all) g.visible = vis;
    if (tail) tail.visible = vis; if (neck) neck.visible = vis;
    if (!vis) return;
    // body: stand at (x, y) facing bodyAng; walk the legs when it moves
    const moved = lx === null ? 0 : Math.hypot(e.x - lx, e.y - ly); lx = e.x; ly = e.y;
    walkPh += moved * 7 + (e.state === "walk" ? dt * 0.6 : 0);
    root.position.set(e.x, 0, e.y); root.rotation.y = -e.bodyAng;
    body.position.y = Math.abs(Math.sin(walkPh)) * 0.05 + Math.sin(t * 1.3) * 0.02;
    for (const L of legs) { const a = Math.sin(walkPh + L.ph) * 0.45 * Math.min(1, moved * 40 + 0.05); L.hip.rotation.z = a; L.knee.rotation.z = -Math.max(0, -a) * 0.9; }
    // wings: breathing half-open; up and spread when it rears or breathes fire
    const spread = e.state === "rear" || e.state === "breath" || e.state === "coil" ? 1 : 0;
    for (const W of wings) { const f = Math.sin(t * (spread ? 5 : 1.4)) * (spread ? 0.25 : 0.08); W.w.rotation.x = W.side * (-0.15 - spread * 0.35 + f); W.w.rotation.z = 0.15 + spread * 0.25; }
    // tail: from the hips back, swaying
    const back = (k) => new THREE.Vector3(-1.1 - k * 2.4, 1.0 - k * 0.85 + Math.sin(k * 3) * 0.1, Math.sin(t * 1.6 - k * 2.5) * k * 0.9);
    tail = tube(tail, [0, 0.33, 0.66, 1].map(back).map((v) => v.applyEuler(root.rotation).add(root.position)), 0.42, 0.05, hide, 10);
    // neck: from the shoulder, through the game's neck points, to the back of the head
    const ca = Math.cos(e.bodyAng), sa = Math.sin(e.bodyAng);
    const base = new THREE.Vector3(e.x + ca * 1.15, NECK_BASE_H + body.position.y, e.y + sa * 1.15);
    const n = e.neck, N = n.length - 1, pts = [base];
    for (let i = 2; i < N; i += 2) { const k = i / N; pts.push(new THREE.Vector3(n[i].x, NECK_BASE_H + (e.headH - NECK_BASE_H) * k + Math.sin(k * Math.PI) * 0.35, n[i].y)); }
    const hx = Math.cos(e.headAng), hz = Math.sin(e.headAng);
    pts.push(new THREE.Vector3(e.head.x - hx * 0.3, e.headH + 0.08, e.head.y - hz * 0.3));
    neck = tube(neck, pts, 0.34, 0.17, hide, 12);
    // head: at the end of the neck, looking along headAng; the jaw drops to bite or breathe
    head.position.set(e.head.x, e.headH + 0.1, e.head.y); head.rotation.set(0, -e.headAng, e.state === "rear" ? 0.35 : e.state === "breath" ? 0.15 : 0);
    const open = e.state === "bite" ? 0.75 : e.state === "breath" ? 0.6 : e.state === "coil" ? 0.35 : e.mouth > 0.5 ? 0.5 : 0.05 + Math.max(0, Math.sin(t * 0.7)) * 0.06;
    jaw.rotation.z += (-open - jaw.rotation.z) * Math.min(1, dt * 18);
    const fire = e.state === "breath" || e.state === "rear" || e.state === "coil";
    eyeGlow.intensity = fire ? 2 + Math.sin(t * 30) * 0.4 : 0.6; mouthMat.color.setHex(fire ? 0x39ff6a : 0x0d5e2a);
    // hurt: a white flash on the hide
    const hurt = e.hurt > 0 && Math.floor(e.hurt * 30) % 2;
    if (hurt !== hurtWas) { hurtWas = hurt; for (const m of mats) m.emissive.setHex(hurt ? 0x777777 : m === wingMat ? 0x0e0818 : m === hide ? 0x0a0612 : 0x0a0a08); }
  }
  return { update, mouthAt: (v) => head.localToWorld(v.set(0.85, -0.05, 0)), dispose() { for (const g of all) scene.remove(g); if (tail) scene.remove(tail); if (neck) scene.remove(neck); } };
}
