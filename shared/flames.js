// Flames that burn: torches, lamps, candles, braziers, your staff. No pixel sprites: each flame is a few quads laid
// over each other (a soft glow behind, a big dim outer flame, the body, a small white-hot core low down), all drawn by
// one instanced mesh whose shader makes the fire out of noise rising through it. Every layer of every flame has its own
// seed and pace, so no two torches (and no two layers of one torch) ever flicker alike.
//
//   const F = createFlames(THREE, scene)
//   const f = F.add({ x, y, z, size, palette: "green" | "theme" | "violet" | { edge, body, core }, fog })
//     x y z: the base of the flame (where it sits on the wick or the torch head) · size: its height in world units
//     fog: 0 burns through the fog (torches: a light in the dark), 1 fades like everything else (lamps far off)
//   then, any time: f.x f.y f.z f.size, f.visible, f.k (brightness, 0..1+), f.lean = [x, z] (a draft bends the tip)
//   F.tick(t, camera, scene.fog)   once a frame
//   F.retheme()                     your colour changed: the "theme" flames follow it
//   f.remove()
import { theme } from "./theme.js";

const VS = /* glsl */ `
  attribute vec3 aPos; attribute vec3 aSize; attribute vec4 aMisc; attribute vec3 aEdge; attribute vec3 aBody; attribute vec2 aLean;
  uniform float uTime; uniform float uFogDensity;
  varying vec2 vUv; varying vec4 vMisc; varying vec3 vEdge; varying vec3 vBody; varying float vFog;
  void main() {
    vUv = uv; vMisc = aMisc; vEdge = aEdge; vBody = aBody;
    float layer = aMisc.y, amp = aMisc.z;
    if (amp <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 p;
    if (layer > 2.5) { // the glow: a round quad facing the camera
      vec4 mv = viewMatrix * vec4(aPos + vec3(0.0, aSize.z, 0.0), 1.0);
      mv.xy += (uv - 0.5) * aSize.xy;
      gl_Position = projectionMatrix * mv;
      vFog = exp(-pow(uFogDensity * -mv.z, 2.0) * aMisc.w);
      return;
    }
    // the flames stand upright and turn about their own axis to face you
    vec3 toCam = cameraPosition - aPos; toCam.y = 0.0;
    float l = length(toCam); vec3 side = l > 1e-4 ? vec3(toCam.z, 0.0, -toCam.x) / l : vec3(1.0, 0.0, 0.0);
    float seed = aMisc.x, t = uTime;
    float flick = 1.0 + 0.09 * sin(t * (8.0 + fract(seed * 7.1) * 5.0) + seed * 40.0) * sin(t * (4.3 + fract(seed * 3.3) * 2.0) + seed * 13.0);
    float y = uv.y;
    p = aPos + side * (uv.x - 0.5) * aSize.x;
    p.y += aSize.z + y * aSize.y * flick;
    p.xz += aLean * y * y * aSize.y; // a draft bends the tip
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vFog = exp(-pow(uFogDensity * -mv.z, 2.0) * aMisc.w);
  }`;

const FS = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv; varying vec4 vMisc; varying vec3 vEdge; varying vec3 vBody; varying float vFog;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.07 + vec2(1.7, 9.2); a *= 0.5; } return v; }
  void main() {
    float seed = vMisc.x, layer = vMisc.y, amp = vMisc.z;
    if (layer > 2.5) { // the glow behind the flame
      float r = length(vUv - 0.5) * 2.0;
      float g = pow(max(0.0, 1.0 - r), 2.2) * amp * vFog;
      gl_FragColor = vec4(vBody * g, g); return;
    }
    // each layer runs at its own pace: the core flickers fastest, the outer flame rolls slowest
    float t = uTime * (0.85 + layer * 0.35) + seed * 17.3;
    float x = (vUv.x - 0.5) * 2.0, y = vUv.y;
    // the whole flame wanders a little from side to side, more at the top
    float sway = (noise(vec2(t * 0.8, seed * 5.0)) - 0.5) * 0.7;
    x -= sway * y * y;
    // turbulence rising through it pushes it about, harder as it climbs
    float n = fbm(vec2(x * 1.3 + seed * 3.1, y * 1.8 - t * 2.0));
    x += (n - 0.5) * 1.35 * y;
    // a teardrop: round at the base (it widens like a circle does), drawn up to a point
    float w = mix(0.72, 0.03, pow(y, 0.75)) * sqrt(smoothstep(0.0, 0.24, y));
    float d = abs(x) / max(w, 0.015);
    float shape = 1.0 - smoothstep(0.4, 1.0, d);
    // the top breaks into licking tongues: faster, finer noise eats it away as it rises
    float n2 = fbm(vec2(x * 2.8 - seed * 2.3, y * 3.0 - t * 3.6));
    shape *= smoothstep(0.0, 0.3, (1.0 - y) - (n2 - 0.42) * 1.25 * y);
    shape *= (1.0 - smoothstep(0.82, 1.0, y)) * (1.0 - smoothstep(0.8, 1.0, abs(vUv.x - 0.5) * 2.0)); // never cut off by the edge of its quad
    // heat: hottest low down and in the middle, with the noise breathing through it
    float heat = shape * (1.0 - 0.75 * y) * (1.0 - 0.6 * d) * (0.75 + 0.5 * n);
    vec3 col = mix(vEdge, vBody, smoothstep(0.05, 0.42, heat));
    col = mix(col, vBody * 0.55 + vec3(0.85), smoothstep(0.62, 0.95, heat) * (layer > 1.5 ? 0.7 : 0.25)); // pale in the heart, not blown white
    float a = clamp(shape * (0.45 + heat), 0.0, 1.0) * amp * vFog;
    if (a < 0.003) discard;
    gl_FragColor = vec4(col * a, a);
  }`;

// colours are linear and go past 1, so the hot parts bloom
const lin = (THREE, hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
function palettes(THREE) {
  const sp = theme.spell;
  return {
    // Morvane's green fire: the torches, lamps and candles of his castle
    green: { edge: lin(THREE, "#0d5e2a", 1.0), body: lin(THREE, "#39ff6a", 1.25), core: [0.75, 1.9, 1.0] },
    violet: { edge: lin(THREE, "#3b1d6e", 1.2), body: lin(THREE, "#a95bff", 1.4), core: [1.6, 1.25, 2.1] },
    theme: { edge: lin(THREE, sp[3], 0.9), body: lin(THREE, sp[5], 1.3), core: lin(THREE, sp[6], 1.8) },
  };
}
// the layers of one flame, relative to its size: [layer, width, height, lift, edge colour, body colour, brightness]
const LAYERS = (P) => [
  [3, 1.5, 1.5, 0.3, P.body, P.body, 0.16],    // glow (round, behind)
  [0, 0.82, 1.25, -0.08, P.edge, P.body, 0.45], // the big outer flame, dim and slow
  [1, 0.6, 0.98, -0.06, P.edge, P.body, 0.85],  // the body
  [2, 0.34, 0.5, -0.05, P.body, P.core, 0.75],  // the small hot core, low down
];

export function createFlames(THREE, scene, { max = 320 } = {}) {
  const PER = 4, N = max * PER;
  const base = new THREE.PlaneGeometry(1, 1); base.translate(0, 0.5, 0); // uv.y 0 at the base
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute("position", base.attributes.position); geo.setAttribute("uv", base.attributes.uv);
  const A = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const aPos = A(3), aSize = A(3), aMisc = A(4), aEdge = A(3), aBody = A(3), aLean = A(2);
  for (const [k, a] of Object.entries({ aPos, aSize, aMisc, aEdge, aBody, aLean })) geo.setAttribute(k, a);
  geo.instanceCount = 0;
  const uni = { uTime: { value: 0 }, uFogDensity: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); // premultiplied, added
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add(mesh);

  let P = palettes(THREE);
  const list = [];
  let seedN = 0;
  function add({ x = 0, y = 0, z = 0, size = 0.4, palette = "green", fog = 0, k = 1 } = {}) {
    if (list.length >= max) return { remove() {}, visible: false };
    const f = { x, y, z, size, palette, fog, k, visible: true, lean: [0, 0], seed: (seedN++ * 0.6180339 + Math.random()) % 1 * 97 + 3,
      jitter: 0.85 + Math.random() * 0.3, remove() { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); } };
    list.push(f);
    return f;
  }
  function tick(t, camera, fog) {
    uni.uTime.value = t;
    uni.uFogDensity.value = fog?.density || 0;
    let n = 0;
    for (const f of list) {
      if (!f.visible || f.k <= 0) continue;
      const pal = typeof f.palette === "string" ? P[f.palette] || P.green : f.palette;
      const L = LAYERS(pal), s = f.size * f.jitter;
      for (let i = 0; i < PER; i++) {
        const [layer, w, h, lift, edge, body, bright] = L[i];
        aPos.array.set([f.x, f.y, f.z], n * 3);
        aSize.array.set([w * s, h * s, lift * s], n * 3);
        aMisc.array.set([f.seed + i * 7.31, layer, bright * f.k, f.fog], n * 4);
        aEdge.array.set(edge, n * 3); aBody.array.set(body, n * 3);
        aLean.array.set(f.lean, n * 2);
        n++;
      }
    }
    geo.instanceCount = n;
    for (const a of [aPos, aSize, aMisc, aEdge, aBody, aLean]) a.needsUpdate = true;
  }
  return {
    add, tick, list,
    retheme() { P = palettes(THREE); },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
