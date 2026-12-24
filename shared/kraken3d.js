// The drowned kraken in the cistern (game.js updateKraken), as a 3D model: a great slick head that surfaces at the
// pool's edge nearest you (two lamp eyes with bar pupils, a hooked beak that opens when it spits ink), and its arms, each
// one tapering tube rebuilt every frame through the rules' own arm points (armPoints), so what you see is exactly what
// can hit you and what you can hit. The pool's water (world3d) hides whatever is under it; where an arm or the head
// breaks the surface there's a ring of foam, and a ring on the stone shows where a raised arm is about to come down.
//
//   const K = createKraken3D(THREE, scene, { water: -0.32 }); K.update(e, t, dt, player)   (it sinks away when it dies)
import { armPoints } from "./game.js";

export function createKraken3D(THREE, scene, { water = -0.32 } = {}) {
  const canvasTex = (w, h, draw, rep = [1, 1]) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return t;
  };
  // ---- skin: dark wet green-grey, mottled, with a bruise-purple bloom here and there ----
  const mottle = (g, W, H, n = 260) => {
    g.fillStyle = "#1b2725"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = 3 + Math.random() * 14, k = Math.random();
      const col = k < 0.45 ? "rgba(56,84,76,.55)" : k < 0.75 ? "rgba(8,14,13,.6)" : k < 0.9 ? "rgba(74,40,76,.42)" : "rgba(128,150,128,.22)";
      for (const [ox, oy] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); }
    }
  };
  const skinTex = canvasTex(256, 256, (g, W, H) => mottle(g, W, H), [2, 2]);
  // the arms: skin round the back, and down the inside a pale band with two rows of suckers (u along the arm, v round it)
  const armTex = canvasTex(256, 64, (g, W, H) => {
    mottle(g, W, H, 120);
    const gr = g.createLinearGradient(0, H * 0.48, 0, H); gr.addColorStop(0, "rgba(160,128,124,0)"); gr.addColorStop(0.25, "rgba(160,128,124,.85)"); gr.addColorStop(0.75, "rgba(178,146,140,.9)"); gr.addColorStop(1, "rgba(160,128,124,0)");
    g.fillStyle = gr; g.fillRect(0, H * 0.48, W, H * 0.52);
    for (let i = 0; i < 16; i++) for (const row of [0.64, 0.84]) {
      const x = (i + (row > 0.7 ? 0.5 : 0)) * W / 16, y = row * H;
      g.fillStyle = "#e2c6be"; g.beginPath(); g.ellipse(x, y, 5.5, 4.2, 0, 0, 7); g.fill();
      g.fillStyle = "#4a2c32"; g.beginPath(); g.ellipse(x, y, 2.4, 1.8, 0, 0, 7); g.fill();
    }
  });
  const skin = new THREE.MeshPhongMaterial({ map: skinTex, emissive: 0x071010, specular: 0x4f726a, shininess: 42 });
  const armMat = new THREE.MeshPhongMaterial({ map: armTex, emissive: 0x071010, specular: 0x4f726a, shininess: 42 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf2b23a });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x070302 });
  const beakMat = new THREE.MeshPhongMaterial({ color: 0x17110f, specular: 0x8a7a6a, shininess: 80 });
  const mats = [skin, armMat];
  const mesh = (geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl); parent.add(m); return m; };

  // ---- the head (local +x looks at you). Up, it stands HEAD_UP out of the water, so its eyes meet yours (first person
  // sees from 1.1); the short arms round its base lie on the water ----
  const HEAD_UP = 0.8;
  const head = new THREE.Group(); head.scale.setScalar(0.82); scene.add(head);
  mesh(new THREE.SphereGeometry(1, 26, 18), skin, head, [0, -0.55, 0], [0, 0, 0], [0.95, 0.85, 1.05]);           // the body under the face, going down into the water
  mesh(new THREE.SphereGeometry(1, 30, 22), skin, head, [-0.6, 1.3, 0], [0, 0, 0.5], [0.85, 1.45, 0.82]);     // the great bag of the mantle, leaning back
  mesh(new THREE.SphereGeometry(1, 26, 18), skin, head, [0.2, 0.55, 0], [0, 0, 0], [0.82, 0.64, 0.98]);         // the face, where the eyes sit
  const lids = [];
  for (const z of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(0.66, 0.74, z * 0.6); eye.rotation.y = -z * 0.55; head.add(eye);
    mesh(new THREE.SphereGeometry(0.16, 16, 12), eyeMat, eye, [0, 0, 0], [0, 0, 0], [0.55, 1, 1]);                // a lamp of an eye, set flat in the face
    mesh(new THREE.BoxGeometry(0.04, 0.055, 0.2), pupilMat, eye, [0.09, 0, 0]);                                    // a bar of a pupil, like a goat's
    mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 18), skin, eye, [0.02, 0, 0], [0, Math.PI / 2, 0]);              // the rim of the socket
    lids.push(mesh(new THREE.SphereGeometry(0.19, 14, 10), skin, eye, [0.01, 0, 0], [0, 0, 0], [0.6, 1, 1])); // (the lid: shown for a blink, and once it's dead)
  }
  const beak = new THREE.Group(); beak.position.set(0.78, 0.18, 0); head.add(beak);
  mesh(new THREE.ConeGeometry(0.15, 0.38, 8), beakMat, beak, [0.1, 0.02, 0], [0, 0, -Math.PI / 2 - 0.45]);       // the upper hook
  const jaw = new THREE.Group(); beak.add(jaw);
  mesh(new THREE.ConeGeometry(0.12, 0.28, 8), beakMat, jaw, [0.07, -0.07, 0], [0, 0, -Math.PI / 2 + 0.55]);
  // short arms round the face, at the waterline, never still
  const stubs = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, g = new THREE.Group(); g.position.set(0.15 + Math.cos(a) * 0.8, -HEAD_UP / 0.82 + 0.05, Math.sin(a) * 1.0); g.rotation.y = -a; head.add(g);
    mesh(new THREE.ConeGeometry(0.16, 1.2, 8), armMat, g, [0.55, 0, 0], [0, 0, -Math.PI / 2 + 0.15], [1, 1, 0.8]);
    stubs.push({ g, a, ph: i * 1.7 });
  }
  // its lights live in the scene, always "visible", and only ever dim: hiding a light changes the scene's light count,
  // and three.js then recompiles every material (a stutter each time the head went under)
  const eyeLight = new THREE.PointLight(0xffc060, 0, 4.5, 1.8); scene.add(eyeLight);
  const glow = new THREE.PointLight(0x4ac8b4, 0, 10, 1.4); scene.add(glow); // a cold light off the water by it, so it reads in the dark
  const eyeAt = new THREE.Vector3();

  // ---- the arms: tubes along the game's points, thick at the water and curling at the tip ----
  const arms = [];
  function tube(old, pts, r0, r1, radial = 9) {
    if (old) { scene.remove(old); old.geometry.dispose(); }
    const curve = new THREE.CatmullRomCurve3(pts), seg = 26, geo = new THREE.TubeGeometry(curve, seg, 1, radial, false), pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) { const t = i / seg, c = curve.getPointAt(t), r = r0 + (r1 - r0) * Math.pow(t, 0.7); for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); } }
    geo.computeVertexNormals(); const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 5);
    const m = new THREE.Mesh(geo, armMat); scene.add(m); return m;
  }
  // foam where things break the surface, and the warning ring where a raised arm will fall
  const foamTex = canvasTex(64, 64, (g, S) => { const gr = g.createRadialGradient(S / 2, S / 2, S * 0.28, S / 2, S / 2, S / 2); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.55, "rgba(220,240,236,.75)"); gr.addColorStop(1, "rgba(220,240,236,0)"); g.fillStyle = gr; g.fillRect(0, 0, S, S); });
  const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, depthWrite: false, opacity: 0.6 });
  const foam = (r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), foamMat); m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
  const warnGeo = new THREE.RingGeometry(0.78, 0.95, 40);
  const headFoam = foam(1.6);

  let lastHurt = false, deadT = 0, inkWas = 0, blink = 0;
  const all = [head, headFoam];
  function update(e, t, dt, p) {
    if (!e.arms || !e.head) { for (const g of all) g.visible = false; eyeLight.intensity = glow.intensity = 0; return; }
    // dying: everything goes slack and slides under
    const sink = e.alive ? 0 : (deadT = Math.min(3, deadT + dt)) / 3;
    const H = e.head, under = H.h < -2.4 || sink >= 1;
    head.visible = !under; headFoam.visible = !under && H.h > -0.9;
    // the head: rises out of the water at its spot by the edge, turns to look at you
    const hy = water + HEAD_UP + (H.h - 0.15) * 1.5 - sink * 4; // (under, H.h -2.6, it's well below the surface)
    head.position.set(H.x, hy, H.y);
    head.rotation.set(0, -Math.atan2(p.y - H.y, p.x - H.x), Math.sin(t * 0.9) * 0.05);
    headFoam.position.set(H.x, water + 0.015, H.y); headFoam.scale.setScalar(1 + Math.sin(t * 2.2) * 0.06); headFoam.material.opacity = 0.6;
    for (const S of stubs) S.g.rotation.z = Math.sin(t * 2.1 + S.ph) * 0.25 - 0.1;
    // the eyes burn while it's up, and now and then it blinks; the beak gapes as it spits
    const up = H.st === "up" || H.st === "rise";
    eyeLight.intensity = up && e.alive && !under ? 0.9 + Math.sin(t * 7) * 0.15 : 0;
    head.updateMatrixWorld(); eyeLight.position.copy(head.localToWorld(eyeAt.set(1.6, 0.9, 0)));
    blink = (blink + dt) % 4.2; const lid = blink > 4.0 ? 1 : 0;
    for (const L of lids) L.visible = lid > 0 || !e.alive;
    if (H.ink !== undefined && H.ink < inkWas) jaw.userData.gape = 0.3; inkWas = H.ink ?? 0;
    jaw.userData.gape = Math.max(0, (jaw.userData.gape || 0) - dt); // (it gapes as it gathers the ink, H.warned, and as it spits)
    const want = jaw.userData.gape > 0 || (H.warned && up) ? 0.75 : 0.08 + Math.max(0, Math.sin(t * 0.8)) * 0.08;
    jaw.rotation.z += (want - jaw.rotation.z) * Math.min(1, dt * 14);
    { const dx = p.x - H.x, dy = p.y - H.y, d = Math.hypot(dx, dy) || 1; glow.position.set(H.x + dx / d * 1.2, water + 3.0, H.y + dy / d * 1.2); } // (above it and toward you: a cold light that shows its shape)
    glow.intensity = e.alive ? (up ? 1.6 : 0.8) : 0;
    // the arms
    while (arms.length < e.arms.length) arms.push({ m: null, foam: foam(0.5), warn: (() => { const r = new THREE.Mesh(warnGeo, new THREE.MeshBasicMaterial({ color: 0x5ff0d0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; scene.add(r); return r; })() });
    e.arms.forEach((a, i) => {
      const A = arms[i], pts = armPoints(a, 9).map((q) => new THREE.Vector3(q.x, q.h - sink * 3 - (e.alive ? 0 : Math.sin(sink * 2) * 0.4), q.y));
      // the tip curls: two more points bending down and round from the end
      const n = pts.length, d = pts[n - 1].clone().sub(pts[n - 2]).normalize(), side = new THREE.Vector3(-d.z, 0, d.x).normalize();
      const curl = a.st === "stuck" || a.st === "slam" ? 0.05 : 0.18 + Math.sin(t * 2.4 + i) * 0.06;
      pts.push(pts[n - 1].clone().addScaledVector(d, 0.22).add(new THREE.Vector3(0, -curl, 0)).addScaledVector(side, curl * 0.6));
      pts.push(pts[n].clone().addScaledVector(d, 0.06).add(new THREE.Vector3(0, -curl * 1.2, 0)).addScaledVector(side, curl * 1.4));
      const vis = pts.some((q) => q.y > water - 0.1);
      if (vis) A.m = tube(A.m, pts, a.st === "stuck" ? 0.3 : 0.26, 0.03); else if (A.m) A.m.visible = false;
      if (A.m) A.m.visible = vis;
      A.foam.position.set(a.ax, water + 0.016, a.ay); A.foam.visible = vis && e.alive; A.foam.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.12);
      // where it will come down: a ring that tightens as the arm rises
      const warn = e.alive && (a.st === "rise" || a.st === "slam");
      A.warn.visible = warn;
      if (warn) { const k = a.st === "slam" ? 1 : Math.min(1, Math.max(0, 1 - a.st2 / 0.8)); A.warn.position.set(a.aimX, 0.035, a.aimY); A.warn.scale.setScalar(1.15 - k * 0.2); A.warn.material.opacity = 0.35 + 0.55 * k; }
    });
    // struck: the skin flashes pale
    const hurt = e.hurt > 0 && Math.floor(e.hurt * 30) % 2 === 1;
    if (hurt !== lastHurt) { lastHurt = hurt; for (const m of mats) m.emissive.setHex(hurt ? 0x6a6a6a : 0x071010); }
    if (sink >= 1) { for (const g of all) g.visible = false; eyeLight.intensity = glow.intensity = 0; for (const A of arms) { if (A.m) A.m.visible = false; A.foam.visible = false; A.warn.visible = false; } }
  }
  return { update, dispose() { for (const g of all) scene.remove(g); scene.remove(eyeLight, glow); for (const A of arms) { if (A.m) scene.remove(A.m); scene.remove(A.foam, A.warn); } } };
}
