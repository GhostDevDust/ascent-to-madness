// Your hand and staff in first person, as real 3D: a crooked bark-covered branch with a cage of roots on top (a stone
// glowing in it once it's runed, or when you cast), your hand wrapped round it, your sleeve. It's parented to the
// camera, so it turns and looks up and down with you, and it moves in 3D: a swing winds back over your right shoulder,
// whips across and down in front of you with a smear of your colour behind the head, and recovers; a cast thrusts it
// forward and the stone flares; walking bobs it.
//
// Enchanted into a blade (a Blade spell: p.blade), the staff above your hand is gone in a flash and a sword stands in
// its place, in the element's light: a Flame Sword shedding sparks, a Frost Blade of pale crystal, a Storm Sword
// crackling, a Gale Blade with wind winding up it. It flickers as the spell runs out, and the smear it leaves is its colour.
//
// The whole rig is built at life size and then scaled down toward the eye (a quarter), which looks exactly the same
// from the camera but keeps it inside the space you take up, so it never pokes into a wall.
//
//   const fp = createFpStaff(THREE); camera.add(fp.root)
//   fp.update(dt, { p, t, bob, moving, melee: 0..MELEE, cast, glow, MELEE, CAST }); fp.retheme(); fp.headWorld(v)
import { RAMP } from "./painter.js";
import { theme } from "./theme.js";

const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function createFpStaff(THREE) {
  const K = 0.25; // how far toward the eye it's scaled
  const root = new THREE.Group(); root.scale.setScalar(K);
  const sway = new THREE.Group(); root.add(sway);
  const pivot = new THREE.Group(); sway.add(pivot); // the shoulder: swings turn the arm about here
  pivot.position.set(0.42, -0.5, -0.18);
  const arm = new THREE.Group(); pivot.add(arm);
  const hand = new THREE.Group(); arm.add(hand); // the grip, out in front
  hand.position.set(-0.13, 0.12, -0.46);
  const staff = new THREE.Group(); hand.add(staff); // the staff, leaning in and away from you
  staff.rotation.set(-0.72, 0, 0.14);

  // ---- materials ----
  const bark = (() => {
    const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d"), W = RAMP.wood;
    g.fillStyle = W[3]; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 90; i++) { const x = Math.random() * 64, w = 1 + Math.random() * 2.5, y = Math.random() * 256, h = 20 + Math.random() * 70; g.fillStyle = [W[1], W[2], W[4], W[5]][i % 4]; g.globalAlpha = 0.55; g.fillRect(x, y, w, h); }
    g.globalAlpha = 1;
    for (let i = 0; i < 5; i++) { const x = Math.random() * 64, y = Math.random() * 256; g.fillStyle = W[0]; g.beginPath(); g.ellipse(x, y, 4, 7, 0, 0, 6.3); g.fill(); g.fillStyle = W[2]; g.beginPath(); g.ellipse(x, y, 2, 4, 0, 0, 6.3); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  })();
  // Lit by a matcap (a painted sphere), not by the room's lights: the lantern sits right at your eye, and anything this
  // close to it would burn white. The matcap has a cool key light from the top left and a rim of torchlight green.
  const matcap = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    const base = g.createRadialGradient(46, 40, 4, 64, 64, 64); base.addColorStop(0, "#f4eef8"); base.addColorStop(0.35, "#a89cb4"); base.addColorStop(0.75, "#4a4256"); base.addColorStop(1, "#1a1622");
    g.fillStyle = base; g.beginPath(); g.arc(64, 64, 64, 0, 6.3); g.fill();
    const rim = g.createRadialGradient(64, 64, 48, 64, 64, 64); rim.addColorStop(0, "rgba(57,255,106,0)"); rim.addColorStop(0.8, "rgba(57,255,106,.35)"); rim.addColorStop(1, "rgba(57,255,106,0)");
    g.fillStyle = rim; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const wood = new THREE.MeshMatcapMaterial({ matcap, map: bark, color: 0xd8c8b8 });
  // (the hero's design, hero-rig.js: a black leather glove, a steel bracer with a gem, a paler silver-edged cuff)
  const skin = new THREE.MeshMatcapMaterial({ matcap, color: 0x4a3c36 });   // the glove
  const steel = new THREE.MeshMatcapMaterial({ matcap, color: 0x8a8a9c }), cuffMat = new THREE.MeshMatcapMaterial({ matcap, color: 0x7a64a3 }), silver = new THREE.MeshMatcapMaterial({ matcap, color: 0xd0d0e0 });
  const leather = new THREE.MeshMatcapMaterial({ matcap, color: 0x5a4030 });
  const robe = new THREE.MeshMatcapMaterial({ matcap, color: 0x4b3a6b, side: THREE.DoubleSide });
  const trim = new THREE.MeshBasicMaterial({ color: 0x39ff6a });
  const stoneMat = new THREE.MeshBasicMaterial({ color: 0x39ff6a, transparent: true, opacity: 0 });
  const runeMat = new THREE.MeshBasicMaterial({ color: 0x39ff6a });

  // a tube along points, tapering from r0 to r1
  function tube(pts, r0, r1, mat, radial = 8) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const seg = Math.max(8, pts.length * 8), geo = new THREE.TubeGeometry(curve, seg, 1, radial, false), pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
      for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
    }
    geo.computeVertexNormals();
    const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * 3); // bark repeats up the length
    return new THREE.Mesh(geo, mat);
  }

  // ---- the staff: the shaft, a few twig stubs, the root cage and the stone in it ----
  const shaftPts = [[0, -0.55, 0], [0.012, -0.2, 0.004], [-0.008, 0.15, -0.006], [0.01, 0.5, 0.004], [0, 0.82, 0]];
  const staffBits = []; // (what a blade spell takes away)
  staffBits.push(staff.add(tube(shaftPts, 0.04, 0.027, wood, 10)).children.at(-1));
  for (const [y, a, l] of [[0.32, 0.9, 0.07], [0.6, -2.3, 0.05], [-0.1, 2.6, 0.05]]) { const tw = new THREE.Mesh(new THREE.ConeGeometry(0.009, l, 5), wood); tw.position.set(Math.cos(a) * 0.02, y, Math.sin(a) * 0.02); tw.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); staff.add(tw); staffBits.push(tw); }
  const head = new THREE.Group(); head.position.y = 0.82; staff.add(head); // (its parts, not its light, go with a blade: below)
  for (let i = 0; i < 6; i++) { // roots climbing out of the top, bowing outward and knotting together above
    const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.3, r = 0.065 + (i % 3) * 0.012;
    head.add(tube([[Math.cos(a) * 0.012, 0, Math.sin(a) * 0.012], [Math.cos(a) * r * 0.8, 0.06, Math.sin(a) * r * 0.8], [Math.cos(a + 0.4) * r, 0.13, Math.sin(a + 0.4) * r], [Math.cos(a + 0.9) * r * 0.5, 0.2, Math.sin(a + 0.9) * r * 0.5], [0, 0.235, 0]], 0.014, 0.007, wood, 6));
  }
  for (const [x, y, z, r] of [[0, 0.235, 0, 0.022], [0, 0.005, 0, 0.026], [0.05, 0.1, 0.02, 0.012], [-0.045, 0.14, -0.03, 0.012]]) { const kn = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), wood); kn.position.set(x, y, z); head.add(kn); }
  const stone = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), stoneMat); stone.scale.set(1, 1.7, 1); stone.position.y = 0.118; head.add(stone);   // the crystal the roots clutch
  { // the grip, bound in leather, and two charms on cords under the head
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.2, 10), leather); wrap.position.y = 0.0; staff.add(wrap);
    for (const [x, z, l, r] of [[0.03, 0.01, 0.11, 0.012], [-0.028, -0.012, 0.16, 0.009]]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, l, 4), leather); cord.position.set(x, 0.8 - l / 2, z); staff.add(cord);
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), trim); bead.scale.y = 1.8; bead.position.set(x, 0.8 - l - r, z); staff.add(bead); staffBits.push(cord, bead);
    }
  }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.3, "rgba(255,255,255,.4)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), color: 0x39ff6a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  halo.position.y = 0.115; halo.scale.setScalar(0.35); head.add(halo);
  const light = new THREE.PointLight(0x39ff6a, 0, 3, 2); light.position.set(0, 0.5, -0.4); head.add(light); // a little ahead of the head, so it lights the room more than the staff
  staffBits.push(...head.children.filter((c) => !c.isLight)); // (never hide a light: the scene's light count changing recompiles every material)
  const runes = [];
  for (const y of [0.12, 0.3, 0.48]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 4, 14), runeMat); b.rotation.x = Math.PI / 2; b.position.y = y; staff.add(b); runes.push(b); }

  // ---- the blade: a guard, a pommel under the grip, and a sword of the element's light where the staff was ----
  const BLADE = { fire: [0xffd58a, 0xff6a1a], ice: [0xeaf8ff, 0x7fc8ff], lightning: [0xf4fff7, 0x5dff9a], levitate: [0xe6dcff, 0x9a84ff] };
  const sword = new THREE.Group(); sword.visible = false; staff.add(sword);
  const bladeCore = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  { const sh = new THREE.Shape(); sh.moveTo(-0.027, 0); sh.lineTo(0.027, 0); sh.lineTo(0.022, 0.7); sh.lineTo(0, 0.84); sh.lineTo(-0.022, 0.7); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 1 }); g.translate(0, 0, -0.003);
    const bl = new THREE.Mesh(g, bladeCore); bl.position.y = 0.13; sword.add(bl); }
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.024, 0.032), silver); guard.position.y = 0.12; sword.add(guard);
  for (const x of [-0.105, 0.105]) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), silver); q.position.set(x, 0.12, 0); sword.add(q); }
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), silver); pommel.position.y = -0.13; sword.add(pommel);
  // the light round the blade: a soft lozenge in the blade's own plane, so it leans and swings with it
  const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,.85)"); r.addColorStop(0.3, "rgba(255,255,255,.4)"); r.addColorStop(0.65, "rgba(255,255,255,.1)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const bladeGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
  bladeGlow.position.y = 0.55; bladeGlow.scale.set(0.26, 1.2, 1); sword.add(bladeGlow);
  // its weather: sparks off a flame sword, glints on frost, a crackle round a storm sword, wind winding up a gale blade
  const dotTex = halo.material.map;
  const motes = Array.from({ length: 8 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sword.add(m); return { m, y: Math.random() * 0.8, x: 0, v: 0 }; });
  const crackPos = new Float32Array(12 * 3), crackGeo = new THREE.BufferGeometry(); crackGeo.setAttribute("position", new THREE.BufferAttribute(crackPos, 3));
  const crackle = new THREE.Line(crackGeo, new THREE.LineBasicMaterial({ color: 0xeafff0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); crackle.frustumCulled = false; sword.add(crackle);
  const windRings = [0, 1].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.004, 4, 20, Math.PI * 1.4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); r.rotation.x = Math.PI / 2; sword.add(r); return r; });
  let bladeEl = null, bladeIn = 0, crackT = 0;

  // ---- the hand round it: four curled fingers (rings round the shaft), a palm behind, a thumb across ----
  const grip = new THREE.Group(); staff.add(grip);
  for (let f = 0; f < 4; f++) {
    const fg = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0125 - f * 0.0008, 7, 12, Math.PI * 1.35), skin);
    fg.rotation.set(Math.PI / 2, 0, Math.PI * 0.95); fg.position.y = -0.045 + f * 0.024; grip.add(fg);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), skin); tip.position.set(Math.cos(Math.PI * 0.95 + Math.PI * 1.35) * 0.046, fg.position.y, -Math.sin(Math.PI * 0.95 + Math.PI * 1.35) * 0.046); grip.add(tip);
  }
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), skin); palm.scale.set(0.04, 0.065, 0.034); palm.position.set(0.045, -0.008, 0.022); grip.add(palm);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.045, 4, 8), skin); thumb.position.set(-0.012, 0.055, 0.03); thumb.rotation.set(0.3, 0, 1.15); grip.add(thumb);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.1, 10), steel); wrist.position.set(0.075, -0.032, 0.048); wrist.rotation.set(0.4, 0, 1.25); grip.add(wrist);   // the bracer
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.004, 5, 14), silver); band.rotation.x = Math.PI / 2; wrist.add(band);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), trim); gem.scale.set(1, 1.5, 0.6); gem.position.set(0, 0, 0.034); wrist.add(gem);
  // ---- the sleeve, from the wrist back past your shoulder ----
  { // a cone of robe whose narrow end is at the wrist and wide end back at the shoulder (the pivot's origin)
    const wristAt = new THREE.Vector3(-0.065, 0.065, -0.39), shoulderAt = new THREE.Vector3(0.06, -0.08, 0.06);
    const d = wristAt.clone().sub(shoulderAt), len = d.length();
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.11, len, 12, 1, true), robe);
    sleeve.position.copy(wristAt).add(shoulderAt).multiplyScalar(0.5);
    sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 6, 18), cuffMat); cuff.position.y = len / 2; cuff.rotation.x = Math.PI / 2; sleeve.add(cuff);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.004, 5, 18), silver); edge.position.y = len / 2 - 0.014; edge.rotation.x = Math.PI / 2; sleeve.add(edge);
  }

  // ---- the smear the head leaves when it swings ----
  const TRAIL = 14, trailPos = new Float32Array(TRAIL * 2 * 3), trailCol = new Float32Array(TRAIL * 2 * 4);
  const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3)); trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 4));
  const idx = []; for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } trailGeo.setIndex(idx);
  const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  trail.frustumCulled = false; sway.add(trail);
  const samples = []; // [headX, headY, headZ, midX, midY, midZ, age] in sway space
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), inv = new THREE.Matrix4();

  // ---- poses (shoulder rotation x, y, z; forward push; wrist roll) ----
  const REST = [0, 0, 0, 0, 0], WIND = [0.5, -0.45, -0.45, 0.06, -0.4], STRIKE = [-0.5, 0.78, 0.55, -0.12, 0.6], CASTP = [-0.3, 0.12, 0.05, -0.2, 0];
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  let glowK = 0, castK = 0;

  function update(dt, { p, t, bob = 0, moving = false, MELEE = 0.3, CAST = 0.22, glow = 0 }) {
    // walking: a figure-eight bob; standing: breathing
    const sx = Math.sin(bob * 0.5) * 0.022, sy = -Math.abs(Math.cos(bob * 0.5)) * 0.03 + Math.sin(t * 1.6) * 0.006;
    sway.position.set(sx, sy, 0); sway.rotation.z = sx * 0.6;
    let pose = REST;
    if (p.melee > 0) {
      const m = 1 - p.melee / MELEE; // 0 -> 1 through the swing
      if (m < 0.22) pose = mix(REST, WIND, ease(m / 0.22));
      else if (m < 0.55) { const k = (m - 0.22) / 0.33; pose = mix(WIND, STRIKE, k * k * (3 - 2 * k) * 0.3 + Math.pow(k, 0.6) * 0.7); }
      else pose = mix(STRIKE, REST, ease((m - 0.55) / 0.45));
    } else if (p.cast > 0) { const c = p.cast / CAST; pose = mix(REST, CASTP, Math.sin(c * Math.PI) * 1.1); }
    pivot.rotation.set(pose[0], pose[1], pose[2], "YXZ"); pivot.position.z = -0.18 + pose[3]; staff.rotation.y = pose[4];
    // the stone: lit when runed, bright when casting or carrying flame
    castK = Math.max(castK - dt * 4, p.cast > 0 ? 1 : 0);
    const want = Math.max(glow, castK, ((p.staffLv || 1) > 1 ? 0.5 : 0.3) + 0.08 * Math.sin(t * 3));   // the crystal is never quite dark
    glowK += (want - glowK) * Math.min(1, dt * 12);
    stoneMat.opacity = Math.min(1, 0.45 + glowK * 1.2); halo.material.opacity = glowK * 0.7; halo.scale.setScalar(0.12 + glowK * 0.12 + castK * 0.16);
    light.intensity = glowK * 0.5 + castK * 1.2;
    for (const r of runes) r.visible = (p.staffLv || 1) > 1 && !p.blade;
    // the blade: comes in with a flash, burns in its element, flickers as the spell runs out
    const el = p.blade?.el || null;
    if (el !== bladeEl) { bladeEl = el; bladeIn = el ? 0 : 1; if (el) { const [core, gl] = BLADE[el]; bladeCore.color.setHex(core); bladeGlow.material.color.setHex(gl); for (const M of motes) M.m.material.color.setHex(el === "fire" ? 0xffb347 : core); crackle.material.color.setHex(core); for (const r of windRings) r.material.color.setHex(gl); light.color.setHex(gl); } else light.color.set(theme.spell[5]); }
    sword.visible = !!el; for (const b of staffBits) b.visible = !el;
    if (el) {
      bladeIn = Math.min(1, bladeIn + dt * 4);
      const fading = p.blade.t < 1.6, on = !fading || Math.floor(t * (p.blade.t < 0.6 ? 18 : 9)) % 2 === 0;
      sword.scale.set(1, 0.3 + 0.7 * ease(bladeIn), 1);
      bladeCore.opacity = on ? 0.95 : 0.35; bladeGlow.material.opacity = (on ? 0.55 : 0.2) * (0.85 + 0.15 * Math.sin(t * (el === "fire" ? 23 : 6))) + (1 - bladeIn) * 0.8;
      bladeGlow.scale.set(0.26 + (1 - bladeIn) * 0.5, 1.2, 1);
      light.intensity = Math.max(light.intensity, 0.9 + (1 - bladeIn) * 2);
      for (const [i, M] of motes.entries()) {
        const show = el === "fire" || el === "ice";
        M.m.visible = show; if (!show) continue;
        if (el === "fire") { M.y += dt * (0.5 + (i % 3) * 0.25); M.x = Math.sin(t * 7 + i * 2) * 0.03; if (M.y > 0.95) M.y = 0.15 + Math.random() * 0.2; M.m.material.opacity = 0.9 * (1 - (M.y - 0.15) / 0.8); M.m.scale.setScalar(0.035 + 0.02 * Math.sin(t * 13 + i)); }
        else { M.y = 0.2 + (i / motes.length) * 0.7; M.x = ((i % 2) - 0.5) * 0.045; M.m.material.opacity = Math.max(0, Math.sin(t * 3 + i * 2.3)) * 0.9; M.m.scale.setScalar(0.03); }
        M.m.position.set(M.x, M.y + 0.13, 0.008);
      }
      crackle.visible = el === "lightning" && Math.floor(t * 20) % 3 !== 0;
      if (crackle.visible && (crackT -= dt) <= 0) { crackT = 0.05; for (let i = 0; i < 12; i++) crackPos.set([(Math.random() - 0.5) * 0.09, 0.15 + i * 0.07, (Math.random() - 0.5) * 0.04], i * 3); crackGeo.attributes.position.needsUpdate = true; }
      for (const [i, r] of windRings.entries()) { r.visible = el === "levitate"; if (!r.visible) continue; const k = (t * 0.9 + i * 0.5) % 1; r.position.y = 0.15 + k * 0.8; r.rotation.z = t * 9 + i * 3; r.scale.setScalar(1 - k * 0.5); r.material.opacity = Math.sin(k * Math.PI) * 0.8; }
    }
    // the smear: sample the head and a point down the shaft (in sway space) while swinging, and let it fade
    root.updateMatrixWorld(true);
    inv.copy(sway.matrixWorld).invert();
    head.getWorldPosition(tmpA).applyMatrix4(inv); tmpB.set(0, 0.6, 0); staff.localToWorld(tmpB).applyMatrix4(inv); // (a narrow blade of light off the head, not a slab)
    for (const sm of samples) sm[6] += dt;
    if (p.melee > 0) samples.unshift([tmpA.x, tmpA.y + 0.12, tmpA.z, tmpB.x, tmpB.y, tmpB.z, 0]);
    while (samples.length > TRAIL || (samples.length && samples[samples.length - 1][6] > 0.16)) samples.pop();
    const sp = theme.spell, cA = new THREE.Color(el ? BLADE[el][0] : sp[6]), cB = new THREE.Color(el ? BLADE[el][1] : sp[4]); // (a blade leaves its own colour)
    for (let i = 0; i < TRAIL; i++) {
      const sm = samples[Math.min(i, samples.length - 1)];
      if (!sm) { trailCol.fill(0); break; }
      trailPos.set([sm[0], sm[1], sm[2], sm[3], sm[4], sm[5]], i * 6);
      const a = samples.length > 1 && i < samples.length ? Math.pow(1 - i / TRAIL, 1.5) * (1 - sm[6] / 0.16) * 0.75 : 0;
      trailCol.set([cA.r * 1.5, cA.g * 1.5, cA.b * 1.5, a, cB.r, cB.g, cB.b, 0], i * 8);
    }
    trailGeo.attributes.position.needsUpdate = trailGeo.attributes.color.needsUpdate = true;
  }
  function retheme() {
    robe.color.set(theme.robe[5]); cuffMat.color.set(theme.robe[6]); trim.color.set(theme.spell[5]);
    stoneMat.color.set(theme.spell[6]); halo.material.color.set(theme.spell[5]); light.color.set(theme.spell[5]); runeMat.color.set(theme.spell[5]);
  }
  retheme();
  return { root, update, retheme, headWorld: (v) => { stone.getWorldPosition(v); return v; } };
}
