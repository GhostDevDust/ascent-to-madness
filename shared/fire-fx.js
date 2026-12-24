// Your fire, in 3D (explore and first person): a fireball that burns white at the heart and your colour at the edges,
// shedding flame, sparks and smoke as it flies; and on impact an explosion: a flash, a blossom of fire, a shockwave,
// sparks, smoke, and a handful of little streams of fire flung out of it that arc, fall, and burn on the floor a moment.
//
// Particles are camera-facing quads drawn as instances (one draw call per kind: fire, glow, sparks, smoke), sized in
// world units, coloured per particle from your colour's ramp (theme.spell). Colours are linear and can go above 1:
// the scene renders to a float target with bloom, so the hot parts really glow.
//
//   const fx = createFireFx(THREE, scene, { floorAt(x, z), solid(x, z) })
//   fx.shot(sh, x, y, z, show)      once a frame for each fireball in flight (sh: the shot, for its speed and level)
//   fx.blob(sh, x, y, z, show, dt, "green" | "violet" | "theme", size, trail)   anyone else's fire in flight
//   fx.ember(x, y, z, hot, cool)   one ember drifting up off a torch
//   fx.explode(x, y, z, { big, dx, dz })   dx, dz: which way it was flying
//   fx.tick(dt, camera)             moves and draws everything
import { theme } from "./theme.js";

const rand = (a, b) => a + Math.random() * (b - a);
function canvasTex(THREE, size, paint) {
  const c = document.createElement("canvas"); c.width = c.height = size; paint(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}

export function createFireFx(THREE, scene, { floorAt = () => 0, solid = () => false } = {}) {
  // ---- the shapes (white, coloured per particle) ----
  const glowTex = canvasTex(THREE, 64, (g, S) => { const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,.85)"); r.addColorStop(0.5, "rgba(255,255,255,.3)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, S, S); });
  const flameTex = canvasTex(THREE, 64, (g, S) => { // a ragged tongue of flame, pointing up
    for (let i = 0; i < 26; i++) {
      const k = i / 26, x = S / 2 + Math.sin(i * 2.3) * S * 0.12 * (1 - k), y = S * (0.78 - k * 0.62), r = S * (0.3 - k * 0.22);
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.35 - k * 0.2})`); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
    }
  });
  const sparkTex = canvasTex(THREE, 16, (g, S) => { const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); r.addColorStop(0, "#fff"); r.addColorStop(0.35, "rgba(255,255,255,.9)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, S, S); });
  const smokeTex = canvasTex(THREE, 64, (g, S) => { for (let i = 0; i < 9; i++) { const x = S / 2 + Math.cos(i * 2.4) * S * 0.16, y = S / 2 + Math.sin(i * 1.7) * S * 0.16, r = S * 0.3; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.25)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, S, S); } });
  const ringTex = canvasTex(THREE, 128, (g, S) => { const r = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2); r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(0.7, "rgba(255,255,255,.9)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, S, S); });

  // ---- an instanced particle system ----
  const VS = `attribute vec3 offset; attribute vec4 tint; attribute vec2 sr; varying vec2 vUv; varying vec4 vTint;
    void main() { vUv = uv; vTint = tint; vec4 mv = modelViewMatrix * vec4(offset, 1.0); float c = cos(sr.y), s = sin(sr.y);
      mv.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * sr.x; gl_Position = projectionMatrix * mv; }`;
  const FS = `uniform sampler2D map; varying vec2 vUv; varying vec4 vTint;
    void main() { vec4 t = texture2D(map, vUv); float a = t.a * vTint.a; if (a < 0.004) discard; gl_FragColor = vec4(vTint.rgb * a, a); }`;
  function system(tex, max, additive) {
    const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index; geo.setAttribute("position", base.attributes.position); geo.setAttribute("uv", base.attributes.uv);
    const off = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3), tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), sr = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    for (const a of [off, tint, sr]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("offset", off); geo.setAttribute("tint", tint); geo.setAttribute("sr", sr); geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    if (additive) { mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor; } // premultiplied, added
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = additive ? 5 : 4; scene.add(mesh);
    const P = [];
    return {
      P, add(p) { if (P.length < max) P.push(p); return p; },
      update(dt) {
        let n = 0;
        for (let i = P.length - 1; i >= 0; i--) {
          const p = P[i];
          if (p.once) { if (p.drawn) { P.splice(i, 1); continue; } p.drawn = true; }
          else { p.age += dt; if (p.age >= p.life) { P.splice(i, 1); continue; }
            const dr = Math.exp(-(p.drag || 0) * dt); p.vx *= dr; p.vy *= dr; p.vz *= dr; p.vy += (p.grav || 0) * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += (p.spin || 0) * dt; }
        }
        for (const p of P) {
          const k = p.once ? 0 : p.age / p.life, c0 = p.c0, c1 = p.c1 || c0;
          const fade = p.once ? 1 : Math.min(1, k / (p.fin || 0.08)) * Math.pow(1 - k, p.fout || 1);
          off.array.set([p.x, p.y, p.z], n * 3);
          tint.array.set([c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k, (p.a ?? 1) * fade], n * 4);
          sr.array.set([p.s0 + ((p.s1 ?? p.s0) - p.s0) * k, p.rot || 0], n * 2);
          n++;
        }
        geo.instanceCount = n; off.needsUpdate = tint.needsUpdate = sr.needsUpdate = true;
        off.clearUpdateRanges(); tint.clearUpdateRanges(); sr.clearUpdateRanges();
        off.addUpdateRange(0, n * 3); tint.addUpdateRange(0, n * 4); sr.addUpdateRange(0, n * 2);
      },
      dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
    };
  }
  const fire = system(flameTex, 2600, true), glow = system(glowTex, 600, true), sparks = system(sparkTex, 900, true), smoke = system(smokeTex, 300, false);

  // ---- your colour, as linear RGB, with a white-hot top end that goes past 1 (so it blooms) ----
  let C = null;
  const lin = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
  function colours() {
    const sp = theme.spell;
    C = { white: [1.9, 1.9, 1.8], hot: lin(sp[6], 1.5), bright: lin(sp[5], 1.4), main: lin(sp[5], 0.95), mid: lin(sp[4], 0.8), deep: lin(sp[3], 0.55), ember: lin(sp[2], 0.45), smoke: [0.02, 0.015, 0.03] };
  }
  colours();

  // ---- lights for the explosions (a few, reused) ----
  const lights = Array.from({ length: 3 }, () => { const L = new THREE.PointLight(0xffffff, 0, 7, 1.3); scene.add(L); return { L, t: 0, max: 0, i0: 0 }; });
  function flashLight(x, y, z, big) {
    const l = lights.reduce((a, b) => (a.t <= 0 ? a : b.t <= 0 ? b : a.t < b.t ? a : b));
    l.L.position.set(x, y + 0.2, z); l.L.color.setHex(theme.hex); l.L.distance = big ? 9 : 6.5; l.t = l.max = big ? 0.55 : 0.4; l.i0 = big ? 16 : 11;
  }
  const rings = [];
  const ringGeo = new THREE.PlaneGeometry(1, 1);

  // other fire than yours, in the same particles: Morvane's castle burns green (the wyrm's breath, a gargoyle's spit),
  // and Morvane's own fire is violet
  const firePal = (hexes) => ({ white: [1.6, 1.9, 1.7], hot: lin(hexes[3], 1.5), bright: lin(hexes[2], 1.4), main: lin(hexes[2], 0.95), mid: lin(hexes[1], 0.8), deep: lin(hexes[1], 0.55), ember: lin(hexes[0], 0.45), smoke: [0.02, 0.015, 0.03] });
  const PALS = { green: firePal(["#0d5e2a", "#1fae45", "#39ff6a", "#8dffaa"]), violet: { ...firePal(["#2a1550", "#6a3ab0", "#a95bff", "#d6b4ff"]), white: [1.9, 1.6, 2.2] } };

  // ---- a fireball in flight ----
  const lastPos = new WeakMap();
  function shot(sh, x, y, z, show = true, dt = 1 / 60) { shotIn(C, sh, x, y, z, show, dt, sh.lv > 1 || sh.blast > 0 ? 1.35 : 1, 1); }
  // someone else's fire in flight: pal "green" | "violet" | "theme", S its size, trail how much it sheds (0..1)
  function blob(sh, x, y, z, show, dt, pal = "green", S = 1, trail = 1) { shotIn(pal === "theme" ? C : PALS[pal] || PALS.green, sh, x, y, z, show, dt, S, trail); }
  function shotIn(C, sh, x, y, z, show, dt, S, trail) {
    const prev = lastPos.get(sh) || [x, y, z]; lastPos.set(sh, [x, y, z]);
    if (!show) return;
    const vx = (x - prev[0]) / Math.max(dt, 1e-3), vy = (y - prev[1]) / Math.max(dt, 1e-3), vz = (z - prev[2]) / Math.max(dt, 1e-3);
    const big = S > 1.2, t = performance.now() / 1000;
    // the heart: white-hot, pulsing; a halo of your colour round it
    glow.add({ once: true, x, y, z, s0: 0.14 * S * (1 + Math.sin(t * 40) * 0.15), c0: C.white, a: 1 });
    glow.add({ once: true, x, y, z, s0: 0.45 * S, c0: C.bright, a: 0.7 });
    glow.add({ once: true, x, y, z, s0: 1.3 * S, c0: C.deep, a: 0.3 });
    // tongues of flame licking round it, streaming back
    for (let i = 0; i < 5; i++) fire.add({ once: true, x: x - vx * 0.014 * i, y: y - vy * 0.014 * i + 0.02, z: z - vz * 0.014 * i, s0: (0.55 - i * 0.07) * S * rand(0.85, 1.15), rot: t * (6 + i * 3) + i * 2.1, c0: i < 2 ? C.hot : i < 4 ? C.main : C.deep, a: 0.85 });
    // the trail: flame shed behind it, rising as it goes
    const n = Math.round((big ? 4 : 3) * trail);
    for (let i = 0; i < n; i++) {
      const k = Math.random();
      fire.add({ x: x - vx * dt * k + rand(-0.05, 0.05), y: y - vy * dt * k + rand(-0.05, 0.05), z: z - vz * dt * k + rand(-0.05, 0.05), vx: -vx * 0.08 + rand(-0.3, 0.3), vy: rand(0.3, 0.9), vz: -vz * 0.08 + rand(-0.3, 0.3), drag: 2.5,
        age: 0, life: rand(0.25, 0.45), s0: rand(0.3, 0.45) * S, s1: 0.05, rot: rand(0, 6.28), spin: rand(-4, 4), c0: C.bright, c1: C.ember, fout: 1.4 });
    }
    if (Math.random() < 0.7 * trail) sparks.add({ x, y, z, vx: -vx * 0.15 + rand(-1.5, 1.5), vy: rand(0, 1.8), vz: -vz * 0.15 + rand(-1.5, 1.5), grav: -4, drag: 1.5, age: 0, life: rand(0.25, 0.5), s0: 0.05, s1: 0.01, c0: C.white, c1: C.main });
    if (Math.random() < 0.25 * trail) smoke.add({ x, y: y + 0.05, z, vx: rand(-0.2, 0.2), vy: rand(0.3, 0.6), vz: rand(-0.2, 0.2), drag: 1, age: 0, life: rand(0.6, 0.9), s0: 0.25 * S, s1: 0.6 * S, c0: C.smoke, a: 0.6, rot: rand(0, 6.28), spin: rand(-1, 1) });
  }
  // an ember drifting up off a torch: a tiny spark that rises, wanders and goes out (hex colours, hot then cooling)
  function ember(x, y, z, hot = "#8dffaa", cool = "#0d5e2a", wx = 0, wz = 0) { // (wx, wz: a draught carries it)
    sparks.add({ x: x + rand(-0.04, 0.04), y, z: z + rand(-0.04, 0.04), vx: rand(-0.12, 0.12) + wx, vy: rand(0.5, 1.0), vz: rand(-0.12, 0.12) + wz, drag: 0.6, age: 0, life: rand(0.7, 1.3), s0: rand(0.018, 0.03), s1: 0.006, c0: L(hot, 1.6), c1: L(cool, 0.8), fin: 0.05 });
  }
  // mist rising slowly out of a chasm: big, pale, barely there
  function mist(x, y, z) {
    smoke.add({ x, y, z, vx: rand(-0.08, 0.08), vy: rand(0.35, 0.7), vz: rand(-0.08, 0.08), drag: 0.2, age: 0, life: rand(3.5, 5), s0: rand(1.2, 1.8), s1: rand(2.4, 3.4), c0: [0.22, 0.18, 0.32], a: 0.16, rot: rand(0, 6.28), spin: rand(-0.2, 0.2), fin: 0.3 });
  }

  // ---- the explosion ----
  const streams = [], pools = [];
  function explode(x, y, z, { big = false, dx = 0, dz = 0 } = {}) {
    const S = big ? 1.45 : 1;
    flashLight(x, y, z, big);
    glow.add({ x, y, z, age: 0, life: 0.12, s0: 0.4 * S, s1: 1.4 * S, c0: C.white, c1: C.hot, a: 1, fin: 0.01, fout: 2 });
    glow.add({ x, y, z, age: 0, life: 0.5, s0: 1.0 * S, s1: 3.2 * S, c0: C.bright, c1: C.ember, a: 0.45, fin: 0.01, fout: 1.5 });
    // the blossom: fire thrown out in every direction, slowing fast, swelling as it burns out
    for (let i = 0; i < (big ? 34 : 22); i++) {
      const a = rand(0, 6.28), e = rand(-0.4, 1.2), sp = rand(1.6, 4.2) * S;
      fire.add({ x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp + 0.6, vz: Math.sin(a) * Math.cos(e) * sp, drag: 6, grav: 1.2, age: 0, life: rand(0.35, 0.65),
        s0: rand(0.35, 0.6) * S, s1: rand(0.7, 1.1) * S, rot: rand(0, 6.28), spin: rand(-3, 3), c0: i < 5 ? C.hot : C.bright, c1: C.ember, a: 0.8, fin: 0.04, fout: 1.6 });
    }
    // sparks, fast and falling
    for (let i = 0; i < (big ? 40 : 26); i++) { const a = rand(0, 6.28), e = rand(-0.2, 1.3), sp = rand(3, 7.5) * S; sparks.add({ x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp, vz: Math.sin(a) * Math.cos(e) * sp, grav: -9, drag: 1.2, age: 0, life: rand(0.35, 0.8), s0: 0.06, s1: 0.015, c0: C.white, c1: C.mid }); }
    // smoke, slow, after
    for (let i = 0; i < (big ? 10 : 6); i++) smoke.add({ x: x + rand(-0.2, 0.2), y: y + rand(0, 0.2), z: z + rand(-0.2, 0.2), vx: rand(-0.4, 0.4), vy: rand(0.4, 0.9), vz: rand(-0.4, 0.4), drag: 1.2, age: -rand(0.05, 0.2), life: rand(0.9, 1.5), s0: 0.4 * S, s1: 1.4 * S, c0: C.smoke, a: 0.7, rot: rand(0, 6.28), spin: rand(-0.8, 0.8), fin: 0.2 });
    // the shockwave: a flat ring racing out
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(...C.bright), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, Math.max(floorAt(x, z) + 0.05, y - 0.35), z); scene.add(ring); rings.push({ m: ring, t: 0, max: big ? 0.4 : 0.3, r: big ? 4 : 2.8 });
    // the streams: little gouts of fire flung out (mostly back the way it came, off whatever it hit), that arc and fall
    const l = Math.hypot(dx, dz) || 1, bx = -dx / l, bz = -dz / l;
    for (let i = 0; i < (big ? 9 : 6); i++) {
      const a = rand(0, 6.28); let ux = Math.cos(a) + bx * 0.9, uz = Math.sin(a) + bz * 0.9; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      const sp = rand(1.8, 3.6) * S;
      streams.push({ x, y, z, vx: ux * sp, vy: rand(2.2, 4.2), vz: uz * sp, t: 0, life: rand(0.7, 1.1), big });
    }
  }

  function tick(dt) {
    // explosion lights fade
    for (const l of lights) { if (l.t > 0) { l.t -= dt; const k = Math.max(0, l.t / l.max); l.L.intensity = l.i0 * k * k; } else l.L.intensity = 0; }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt; const k = r.t / r.max; if (k >= 1) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); continue; } r.m.scale.setScalar(0.3 + r.r * (1 - (1 - k) * (1 - k))); r.m.material.opacity = (1 - k) * 0.9; }
    // streams: fall under gravity trailing flame; where they land, a little fire burns on the floor
    for (let i = streams.length - 1; i >= 0; i--) {
      const st = streams[i]; st.t += dt; st.vy -= 9.5 * dt;
      const nx = st.x + st.vx * dt, nz = st.z + st.vz * dt, ny = st.y + st.vy * dt;
      if (solid(nx, nz)) { st.vx *= -0.3; st.vz *= -0.3; } else { st.x = nx; st.z = nz; }
      st.y = ny;
      for (let k = 0; k < 3; k++) fire.add({ x: st.x + rand(-0.03, 0.03), y: st.y + rand(-0.03, 0.03), z: st.z + rand(-0.03, 0.03), vx: rand(-0.2, 0.2), vy: rand(0.2, 0.6), vz: rand(-0.2, 0.2), drag: 3, age: 0, life: rand(0.2, 0.34), s0: rand(0.16, 0.24), s1: 0.03, rot: rand(0, 6.28), c0: C.bright, c1: C.ember, fout: 1.3 });
      if (Math.random() < 0.3) sparks.add({ x: st.x, y: st.y, z: st.z, vx: rand(-1, 1), vy: rand(0, 1.5), vz: rand(-1, 1), grav: -6, age: 0, life: 0.3, s0: 0.04, s1: 0.01, c0: C.white, c1: C.main });
      const fl = floorAt(st.x, st.z);
      if (st.y <= fl + 0.03 || st.t > st.life) { streams.splice(i, 1); if (st.y <= fl + 0.4) pools.push({ x: st.x, y: fl, z: st.z, t: 0, life: rand(1.0, 1.8), acc: 0 }); }
    }
    for (let i = pools.length - 1; i >= 0; i--) {
      const p = pools[i]; p.t += dt; if (p.t >= p.life) { pools.splice(i, 1); continue; }
      const k = 1 - p.t / p.life;
      glow.add({ once: true, x: p.x, y: p.y + 0.08, z: p.z, s0: 0.5 * k + 0.1, c0: C.main, a: 0.35 * k * (0.8 + Math.random() * 0.4) });
      p.acc += dt * 26 * (0.4 + k);
      while (p.acc > 1) { p.acc--; fire.add({ x: p.x + rand(-0.07, 0.07), y: p.y + 0.02, z: p.z + rand(-0.07, 0.07), vx: rand(-0.1, 0.1), vy: rand(0.7, 1.4) * (0.5 + k * 0.5), vz: rand(-0.1, 0.1), drag: 1.5, age: 0, life: rand(0.22, 0.38), s0: rand(0.16, 0.26) * (0.5 + k * 0.5), s1: 0.03, rot: rand(-0.3, 0.3), c0: C.hot, c1: C.deep, fout: 1.2 }); }
      if (Math.random() < dt * 4) smoke.add({ x: p.x, y: p.y + 0.25, z: p.z, vx: 0, vy: 0.5, vz: 0, age: 0, life: 0.8, s0: 0.15, s1: 0.45, c0: C.smoke, a: 0.4, rot: rand(0, 6.28) });
    }
    smoke.update(dt); fire.update(dt); glow.update(dt); sparks.update(dt);
  }
  // ---------- the other spells, in the same particles ----------
  const L = (hex, k = 1) => lin(hex, k);
  const ICE = { core: [2.2, 2.6, 3.0], hi: L("#d8f4ff", 1.6), mid: L("#8ad0ff", 1.2), lo: L("#3a7acc", 0.8), mist: [0.55, 0.7, 0.85] };
  const LIL = { core: [2.4, 2.2, 2.8], hi: L("#beb0e0", 1.6), mid: L("#9a86c4", 1.2), lo: L("#4b3a6b", 0.8) };
  // a frost shard in flight: a cold white point, a pale halo, frost shed behind it
  function ice(sh, x, y, z, show = true, dt = 1 / 60) {
    const prev = lastPos.get(sh) || [x, y, z]; lastPos.set(sh, [x, y, z]); if (!show) return;
    const vx = (x - prev[0]) / Math.max(dt, 1e-3), vz = (z - prev[2]) / Math.max(dt, 1e-3);
    glow.add({ once: true, x, y, z, s0: 0.14, c0: ICE.core }); glow.add({ once: true, x, y, z, s0: 0.5, c0: ICE.mid, a: 0.5 });
    for (let i = 0; i < 3; i++) sparks.add({ x: x + rand(-0.04, 0.04), y: y + rand(-0.04, 0.04), z: z + rand(-0.04, 0.04), vx: -vx * 0.05 + rand(-0.3, 0.3), vy: rand(-0.4, 0.1), vz: -vz * 0.05 + rand(-0.3, 0.3), grav: -1, drag: 2, age: 0, life: rand(0.3, 0.55), s0: rand(0.04, 0.07), s1: 0.01, c0: ICE.hi, c1: ICE.lo });
    if (Math.random() < 0.4) smoke.add({ x, y, z, vx: rand(-0.1, 0.1), vy: -0.1, vz: rand(-0.1, 0.1), age: 0, life: 0.5, s0: 0.15, s1: 0.35, c0: ICE.mist, a: 0.18, rot: rand(0, 6.28) });
  }
  function iceBurst(x, y, z) {
    glow.add({ x, y, z, age: 0, life: 0.18, s0: 0.3, s1: 1.4, c0: ICE.core, c1: ICE.mid, fin: 0.01, fout: 2 });
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), e = rand(-0.3, 1.2), sp = rand(1.5, 4.5); sparks.add({ x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp, vz: Math.sin(a) * Math.cos(e) * sp, grav: -8, drag: 1, age: 0, life: rand(0.35, 0.7), s0: rand(0.05, 0.09), s1: 0.02, c0: ICE.hi, c1: ICE.mid }); }
    for (let i = 0; i < 7; i++) smoke.add({ x: x + rand(-0.2, 0.2), y, z: z + rand(-0.2, 0.2), vx: rand(-0.5, 0.5), vy: rand(0, 0.3), vz: rand(-0.5, 0.5), drag: 2, age: 0, life: rand(0.7, 1.1), s0: 0.3, s1: 0.9, c0: ICE.mist, a: 0.35, rot: rand(0, 6.28) });
  }
  // Lift: a lilac orb with motes circling it
  function liftOrb(sh, x, y, z, show = true) {
    lastPos.set(sh, [x, y, z]); if (!show) return;
    const t = performance.now() / 1000;
    glow.add({ once: true, x, y, z, s0: 0.16, c0: LIL.core }); glow.add({ once: true, x, y, z, s0: 0.6, c0: LIL.mid, a: 0.45 });
    for (let i = 0; i < 3; i++) { const a = t * 7 + i * 2.1; glow.add({ once: true, x: x + Math.cos(a) * 0.2, y: y + Math.sin(a * 1.3) * 0.08, z: z + Math.sin(a) * 0.2, s0: 0.07, c0: LIL.hi }); }
    if (Math.random() < 0.6) sparks.add({ x, y, z, vx: rand(-0.2, 0.2), vy: rand(0.5, 1.2), vz: rand(-0.2, 0.2), age: 0, life: 0.5, s0: 0.04, s1: 0.01, c0: LIL.hi, c1: LIL.lo });
  }
  // motes streaming upward in a column (Updraft, Lift, the orb's pop)
  function updraft(x, y, z, r = 0.5, n = 40) {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), d = rand(0, r); sparks.add({ x: x + Math.cos(a) * d, y: y + rand(0, 0.3), z: z + Math.sin(a) * d, vx: Math.cos(a) * 0.2, vy: rand(3, 6.5), vz: Math.sin(a) * 0.2, drag: 1.6, age: 0, life: rand(0.5, 0.9), s0: rand(0.05, 0.09), s1: 0.02, c0: LIL.hi, c1: LIL.lo }); }
    glow.add({ x, y: y + 0.1, z, age: 0, life: 0.4, s0: r * 1.5 + 0.4, s1: r * 2.5 + 0.6, c0: LIL.mid, c1: LIL.lo, a: 0.5, fin: 0.02 });
  }
  // a ring racing out along the floor: fire (Purging Flame, Fire Ring) or frost (Frost Nova)
  function ring(x, y, z, r, kind = "fire") {
    const fire_ = kind === "fire", n = fire_ ? 70 : 60;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + rand(-0.05, 0.05), sp = r * rand(2.4, 3.0);
      if (fire_) fire.add({ x: x + Math.cos(a) * 0.3, y: y + rand(-0.05, 0.1), z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * sp, vy: rand(0.6, 1.4), vz: Math.sin(a) * sp, drag: 3.2, age: 0, life: rand(0.4, 0.6), s0: rand(0.35, 0.5), s1: 0.12, rot: rand(0, 6.28), spin: rand(-2, 2), c0: C.hot, c1: C.ember, fin: 0.03, fout: 1.3 });
      else { smoke.add({ x: x + Math.cos(a) * 0.3, y: y - 0.1, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * sp, vy: rand(0, 0.3), vz: Math.sin(a) * sp, drag: 3, age: 0, life: rand(0.6, 0.9), s0: 0.3, s1: 0.8, c0: ICE.mist, a: 0.4, rot: rand(0, 6.28) });
        sparks.add({ x, y, z, vx: Math.cos(a) * sp * 1.2, vy: rand(0.5, 2), vz: Math.sin(a) * sp * 1.2, grav: -6, drag: 2.2, age: 0, life: rand(0.4, 0.7), s0: 0.07, s1: 0.02, c0: ICE.hi, c1: ICE.lo }); }
    }
    glow.add({ x, y, z, age: 0, life: 0.3, s0: 0.6, s1: r * 2.4, c0: fire_ ? C.bright : ICE.hi, c1: fire_ ? C.ember : ICE.lo, a: 0.6, fin: 0.01 });
    const rm = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(...(fire_ ? C.bright : ICE.hi)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
    rm.rotation.x = -Math.PI / 2; rm.position.set(x, floorAt(x, z) + 0.05, z); scene.add(rm); rings.push({ m: rm, t: 0, max: 0.45, r: r * 2.2 });
  }
  // glowing sparks in palette colours (hits, kills, pickups): hex colours, a count, a speed
  function spray(x, y, z, n, hexes, speed = 1, size = 0.06) {
    const cols = hexes.map((h) => L(h, 1.4));
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), e = rand(0, 1.3), sp = rand(1, 3) * speed; sparks.add({ x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp + 0.5, vz: Math.sin(a) * Math.cos(e) * sp, grav: -7, drag: 1.4, age: 0, life: rand(0.35, 0.7), s0: size * rand(0.8, 1.4), s1: size * 0.3, c0: cols[i % cols.length], c1: cols[(i + 1) % cols.length] }); }
  }
  // lightning: a glow strung along the bolt, and sparks where it lands
  function boltGlow(pts) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
      for (let k = 0; k <= 8; k++) { const t = k / 8; glow.add({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t, z: az + (bz - az) * t, age: 0, life: 0.25, s0: 0.45, s1: 0.2, c0: C.hot, c1: C.deep, a: 0.6, fin: 0.01 }); }
      for (let k = 0; k < 14; k++) { const a = rand(0, 6.28), sp = rand(2, 5); sparks.add({ x: bx, y: by, z: bz, vx: Math.cos(a) * sp, vy: rand(0, 3), vz: Math.sin(a) * sp, grav: -8, drag: 1.5, age: 0, life: rand(0.25, 0.5), s0: 0.06, s1: 0.01, c0: C.white, c1: C.main }); }
    }
  }

  // motes of your colour rising off a point (the way out), n per call
  function rise(x, y, z, r = 0.35, n = 1) {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), d = rand(0.1, r); sparks.add({ x: x + Math.cos(a) * d, y, z: z + Math.sin(a) * d, vx: -Math.sin(a) * 0.3, vy: rand(0.6, 1.4), vz: Math.cos(a) * 0.3, drag: 0.5, age: 0, life: rand(0.9, 1.6), s0: rand(0.04, 0.07), s1: 0.01, c0: C.bright, c1: C.deep, fin: 0.2 }); }
  }

  // a little flame held at a point (the head of your staff, in first person when you carry fire); k scales it
  function torch(x, y, z, k = 1) {
    glow.add({ once: true, x, y, z, s0: 0.3 * k, c0: C.main, a: 0.6 });
    for (let i = 0; i < 2; i++) fire.add({ x: x + rand(-0.01, 0.01) * k, y, z: z + rand(-0.01, 0.01) * k, vx: rand(-0.05, 0.05) * k, vy: rand(0.35, 0.7) * k, vz: rand(-0.05, 0.05) * k, drag: 2, age: 0, life: rand(0.16, 0.26), s0: rand(0.09, 0.13) * k, s1: 0.01, rot: rand(-0.4, 0.4), c0: C.hot, c1: C.deep, fout: 1.2 });
    if (Math.random() < 0.2) sparks.add({ x, y, z, vx: rand(-0.2, 0.2) * k, vy: rand(0.4, 0.9) * k, vz: rand(-0.2, 0.2) * k, age: 0, life: 0.35, s0: 0.015 * k, s1: 0.004, c0: C.white, c1: C.main });
  }
  return { shot, blob, ember, mist, explode, tick, torch, rise, ice, iceBurst, liftOrb, updraft, ring, spray, boltGlow, retheme: colours, dispose() { for (const s of [fire, glow, sparks, smoke]) s.dispose(); for (const l of lights) scene.remove(l.L); for (const r of rings) scene.remove(r.m); } };
}
