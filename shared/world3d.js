// The castle in 3D for the HD-2D and first-person views: map x -> X, map y -> Z, floor at Y = 0, 1 tile = 1 unit.
// Pixel-art sprites stand in the world as lit billboards; a small post pipeline adds tilt-shift, bloom and a vignette.
import * as THREE from "three";
import { PAL, sprite, floorTile, wallFace, wallTop, doorTile, slimeTile, exitTile } from "./art.js";

const nearest = (tex) => { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapNearestFilter; tex.colorSpace = THREE.SRGBColorSpace; return tex; };
const texCache = new Map();
export function spriteTex(canvas) {
  if (!texCache.has(canvas)) texCache.set(canvas, nearest(new THREE.CanvasTexture(canvas)));
  return texCache.get(canvas);
}

// view blend: 0 = HD-2D (low near walls, bright, light fog), 1 = first person (full walls, darker, thick fog)
const HD = { ambient: 2.2, fog: 0.022, mote: 0.05 }, FP = { ambient: 0.9, fog: 0.09, mote: 0.012 };
export function buildWorld(s, { wallH = 2, torchLight = 5, cutLow = 0.45 } = {}) {
  const m = s.m;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAL["1"]);
  scene.fog = new THREE.FogExp2(0x0e0a16, HD.fog);
  const hemi = new THREE.HemisphereLight(0x9a84c8, 0x2a1f3d, HD.ambient);
  scene.add(hemi);
  const isWall = (x, y) => "#TS".includes(m.cells[y]?.[x] ?? "#");
  const floorAt = (x, y) => { const c = m.cells[y]?.[x]; return c !== undefined && !"#TS".includes(c); };

  // floor: one plane with the whole map's flagstones baked into a texture
  const fc = document.createElement("canvas"); fc.width = m.w * 16; fc.height = m.h * 16;
  const fg = fc.getContext("2d");
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) fg.drawImage(floorTile(x * 31 + y * 17), x * 16, y * 16);
  const floorTex = nearest(new THREE.CanvasTexture(fc)); floorTex.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshLambertMaterial({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(m.w / 2, 0, m.h / 2);
  scene.add(floor);

  // walls: only the ones that touch the floor; side UVs repeat the brick tile up the wall
  const wallGeo = new THREE.BoxGeometry(1, wallH, 1);
  const uv = wallGeo.attributes.uv;
  for (let f = 0; f < 6; f++) if (f !== 2 && f !== 3) for (let i = 0; i < 4; i++) uv.setY(f * 4 + i, uv.getY(f * 4 + i) * wallH);
  const faceTexes = [0, 1, 2, 3].map((i) => { const t = nearest(new THREE.CanvasTexture(wallFace(i * 97))); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
  const topMat = new THREE.MeshLambertMaterial({ map: nearest(new THREE.CanvasTexture(wallTop(5))) });
  const lowWalls = []; let secretWall = null;
  const wallMats = faceTexes.map((t) => { const side = new THREE.MeshLambertMaterial({ map: t }); return [side, side, topMat, topMat, side, side]; });
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (!isWall(x, y)) continue;
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => floorAt(x + dx, y + dy))) continue;
    const w = new THREE.Mesh(wallGeo, wallMats[(x * 7 + y * 3) % 4]);
    w.position.set(x + 0.5, wallH / 2, y + 0.5);
    scene.add(w);
    // cutaway: in HD-2D, walls with floor on their far (north) side sink into the floor so the camera can see into the room
    if (m.cells[y][x] !== "T" && floorAt(x, y - 1)) lowWalls.push(w);
    if (m.cells[y][x] === "S") secretWall = w;
  }

  // pillars
  const pillarMat = new THREE.MeshLambertMaterial({ map: faceTexes[1] });
  const pillarGeo = new THREE.CylinderGeometry(0.28, 0.32, wallH, 10);
  pillarGeo.attributes.uv.array.forEach((v, i, a) => { if (i % 2) a[i] = v * wallH; else a[i] = v * 2; });
  const capGeo = new THREE.BoxGeometry(0.8, 0.18, 0.8);
  const capMat = new THREE.MeshLambertMaterial({ color: 0x5e5e6e });

  // slime pits glow and bubble
  const slimes = [];
  const slimeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const torches = [];
  const flameCanvas = [0, 1, 2].map((f) => {
    const c = document.createElement("canvas"); c.width = c.height = 8; const g = c.getContext("2d");
    const P = (ch, x, y, w = 1, h = 1) => { g.fillStyle = PAL[ch]; g.fillRect(x, y, w, h); };
    P("a", 2, 3 - (f === 1), 4, 5); P("9", 3, 2 - f % 2, 2, 5); P("8", 3, 5, 2, 2); P("a", 1 + f, 1, 1, 1);
    return c;
  });
  const flameMats = flameCanvas.map((c) => new THREE.SpriteMaterial({ map: spriteTex(c), color: 0xffffff, fog: false }));
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const c = m.cells[y][x];
    if (c === "|") {
      const p = new THREE.Mesh(pillarGeo, pillarMat); p.position.set(x + 0.5, wallH / 2, y + 0.5); scene.add(p);
      for (const yy of [0.09, wallH - 0.09]) { const cap = new THREE.Mesh(capGeo, capMat); cap.position.set(x + 0.5, yy, y + 0.5); scene.add(cap); }
    } else if (c === "~") {
      const tex = nearest(new THREE.CanvasTexture(slimeTile(0, x * 7 + y * 13)));
      const mat = slimeMat.clone(); mat.map = tex;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      pl.rotation.x = -Math.PI / 2; pl.position.set(x + 0.5, 0.012, y + 0.5);
      scene.add(pl); slimes.push({ tex, x, y });
    } else if (c === "T") {
      const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => floorAt(x + dx, y + dy));
      for (const [dx, dy] of faces) {
        const sc = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), capMat);
        sc.position.set(x + 0.5 + dx * 0.56, wallH * 0.55, y + 0.5 + dy * 0.56); scene.add(sc);
        const fl = new THREE.Sprite(flameMats[0]); fl.scale.set(0.42, 0.42, 1);
        fl.position.set(x + 0.5 + dx * 0.58, wallH * 0.55 + 0.22, y + 0.5 + dy * 0.58); scene.add(fl);
        torches.push({ fl, ph: Math.random() * 10 });
      }
      if (faces.length) {
        const [dx, dy] = faces[0];
        const L = new THREE.PointLight(0x39ff6a, torchLight, 7, 1.2);
        L.position.set(x + 0.5 + dx * 0.9, wallH * 0.62, y + 0.5 + dy * 0.9); scene.add(L);
        torches.push({ L, base: torchLight, ph: Math.random() * 10 });
      }
    }
  }

  // the door: an iron slab that sinks into the floor when opened
  const d = m.door;
  const doorMat = new THREE.MeshLambertMaterial({ map: nearest(new THREE.CanvasTexture(doorTile(false))) });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH, 1), doorMat);
  door.position.set(d.x + 0.5, wallH / 2, d.y + 0.5);
  if (isWall(d.x - 1, d.y) === false && isWall(d.x, d.y - 1)) door.rotation.y = 0; else door.rotation.y = Math.PI / 2;
  scene.add(door);
  const doorLight = new THREE.PointLight(0x39ff6a, 0.8, 2.5, 2); doorLight.position.set(d.x - 0.2, 0.8, d.y + 0.5); scene.add(doorLight);

  // stairs out
  const ex = m.exit;
  const exTex = nearest(new THREE.CanvasTexture(exitTile(0)));
  const exitPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: exTex }));
  exitPlane.rotation.x = -Math.PI / 2; exitPlane.position.set(ex.x + 0.5, 0.013, ex.y + 0.5); scene.add(exitPlane);
  const exitLight = new THREE.PointLight(0x39ff6a, 3, 4, 1.5); exitLight.position.set(ex.x + 0.5, 0.6, ex.y + 0.5); scene.add(exitLight);

  // the rune on the cracked wall: only drawn in first person
  const sc = m.secret;
  const runeC = document.createElement("canvas"); runeC.width = runeC.height = 16;
  { const g = runeC.getContext("2d"); g.fillStyle = PAL["9"];
    for (const [x, y, w, h] of [[7, 2, 2, 12], [4, 4, 8, 2], [3, 9, 2, 4], [11, 9, 2, 4], [5, 12, 6, 1], [2, 1, 1, 3], [13, 1, 1, 3]]) g.fillRect(x, y, w, h); }
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: spriteTex(runeC), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const runeFaces = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => sc && m.cells[sc.y + dy]?.[sc.x + dx] === ".");
  if (sc && runeFaces.length) {
    const [dx, dy] = runeFaces[0];
    rune.position.set(sc.x + 0.5 + dx * 0.505, 1.0, sc.y + 0.5 + dy * 0.505);
    rune.rotation.y = Math.atan2(dx, dy);
    scene.add(rune);
  }
  const hh = m.heart;
  const heartLight = new THREE.PointLight(0x39ff6a, 1.5, 2.2, 2);
  if (hh) { heartLight.position.set(hh.x + 0.5, 0.7, hh.y + 0.5); scene.add(heartLight); }

  // drifting motes
  const N = 260, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const green = new THREE.Color(PAL["9"]), lilac = new THREE.Color(PAL["4"]);
  for (let i = 0; i < N; i++) {
    pos.set([Math.random() * m.w, Math.random() * wallH * 1.4, Math.random() * m.h], i * 3);
    (Math.random() < 0.45 ? green : lilac).toArray(col, i * 3);
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  mg.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(motes);

  // actors: lit billboards with a blob shadow
  const shadowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(0,0,0,.6)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  function billboard(size = 1) {
    const mat = new THREE.MeshLambertMaterial({ map: spriteTex(sprite("knight_down")), alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x000000 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.7, size * 0.35), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2;
    scene.add(mesh, sh);
    return {
      mesh, sh, size,
      set(canvas, x, y, lift = 0, yaw = 0) {
        mat.map = spriteTex(canvas);
        mesh.position.set(x, size / 2 + lift, y);
        mesh.rotation.y = yaw;
        sh.position.set(x, 0.015, y);
      },
      flash(on) { mat.emissive.setHex(on ? 0x39ff6a : 0x000000); },
      hide(h) { mesh.visible = sh.visible = !h; },
    };
  }

  const keyBB = billboard(0.8);
  const heartBB = billboard(0.6);
  const keyLight = new THREE.PointLight(0x39ff6a, 1.2, 2.5, 2); scene.add(keyLight);

  let view = 0;
  // 0 = HD-2D, 1 = first person, anything between while the camera swoops
  function blend(f) {
    view = f;
    const L = (a, b) => a + (b - a) * f;
    for (const w of lowWalls) if (w !== secretWall || !s.secretOpen) w.position.y = wallH / 2 - (wallH - cutLow) * (1 - f);
    hemi.intensity = L(HD.ambient, FP.ambient);
    scene.fog.density = L(HD.fog, FP.fog);
    motes.material.size = L(HD.mote, FP.mote);
  }

  let slimeT = 0;
  function tick(t, dt) {
    for (const tr of torches) {
      if (tr.fl) tr.fl.material = flameMats[Math.floor(t * 9 + tr.ph) % 3];
      if (tr.L) tr.L.intensity = tr.base * (0.85 + 0.15 * Math.sin(t * 11 + tr.ph) * Math.sin(t * 7.3 + tr.ph * 2));
    }
    if ((slimeT += dt) > 0.12) {
      slimeT = 0;
      for (const sl of slimes) { const c = slimeTile(t, sl.x * 7 + sl.y * 13); sl.tex.image = c; sl.tex.needsUpdate = true; }
      exTex.image = exitTile(t); exTex.needsUpdate = true;
    }
    exitLight.intensity = 2.6 + Math.sin(t * 3) * 0.6;
    door.position.y = s.doorOpen ? Math.max(-wallH / 2 + 0.02, door.position.y - dt * 1.5) : wallH / 2;
    doorLight.visible = !s.doorOpen;
    const p = motes.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      let y = p.getY(i) + dt * 0.08; if (y > wallH * 1.5) y = 0;
      p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.05);
    }
    p.needsUpdate = true;
    keyBB.hide(s.keyTaken); keyLight.visible = !s.keyTaken;
    heartBB.hide(!hh || !s.secretOpen || s.heartTaken); heartLight.visible = !!hh && s.secretOpen && !s.heartTaken;
    if (hh && s.secretOpen && !s.heartTaken) heartBB.set(sprite("heart"), hh.x + 0.5, hh.y + 0.5, 0.2 + Math.sin(t * 3) * 0.06, keyBB.mesh.rotation.y);
    if (secretWall) secretWall.position.y = s.secretOpen ? Math.max(-wallH / 2, secretWall.position.y - dt * 2) : secretWall.position.y;
    rune.visible = !s.secretOpen;
    rune.material.opacity = view >= 1 ? 0.55 + 0.3 * Math.sin(t * 2.5) : 0;
    if (!s.keyTaken) { keyBB.set(sprite("key"), m.key.x + 0.5, m.key.y + 0.5, 0.15 + Math.sin(t * 3) * 0.06, keyBB.mesh.rotation.y); keyLight.position.set(m.key.x + 0.5, 0.6, m.key.y + 0.5); }
  }

  blend(0);
  return { scene, billboard, tick, blend, keyBB, heartBB, wallH };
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
const COMP = `uniform sampler2D tScene, tTilt, tBloom; uniform float uTilt, uFocus, uBand, uBloom, uTime, uVig; uniform vec2 uRes; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  float d = smoothstep(uBand, uBand + .32, abs(vUv.y - uFocus));
  c = mix(c, texture2D(tTilt, vUv).rgb, d * uTilt);
  c += texture2D(tBloom, vUv).rgb * uBloom;
  c += vec3(.012, .006, .022) * (1. - c);                       // purple in the shadows
  float v = smoothstep(.95, .3, length((vUv - .5) * vec2(1.25, 1.)));
  c *= mix(1. - uVig, 1., v);
  c += (fract(sin(dot(floor(vUv * uRes) + uTime, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .012;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

export class Post {
  constructor(renderer, opts = {}) {
    this.r = renderer;
    this.o = Object.assign({ tilt: 0, focus: 0.5, band: 0.1, bloom: 1.0, thr: 0.55, vig: 0.65, pixel: 1 }, opts);
    const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    this.rtScene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.a = rt(); this.b = rt(); this.c = rt(); this.d = rt();
    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.blur = mk(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.bright = mk(BRIGHT, { tSrc: { value: null }, uThr: { value: this.o.thr } });
    this.copy = mk(COPY, { tSrc: { value: null } });
    this.comp = mk(COMP, { tScene: { value: null }, tTilt: { value: null }, tBloom: { value: null }, uTilt: { value: 0 }, uFocus: { value: 0.5 }, uBand: { value: 0.1 }, uBloom: { value: 1 }, uTime: { value: 0 }, uVig: { value: 0.6 }, uRes: { value: new THREE.Vector2() } });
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
    this.comp.uniforms.uRes.value.set(sw, sh);
  }
  setPixel(px) { this.o.pixel = px; this.setSize(this.w, this.h); }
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
    u.uTilt.value = o.tilt; u.uFocus.value = o.focus; u.uBand.value = o.band; u.uBloom.value = o.bloom; u.uTime.value = t % 100; u.uVig.value = o.vig;
    this.pass(this.comp, null);
  }
}

// little DOM HUD: hearts + key
export function hud(el) {
  const big = (cv, n = 4) => { const c = document.createElement("canvas"); c.width = cv.width * n; c.height = cv.height * n; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, c.width, c.height); return c; };
  let last = "";
  return (s) => {
    const k = `${s.p.hp}/${s.p.hasKey}`;
    if (k === last) return; last = k;
    el.innerHTML = "";
    for (let i = 0; i < s.p.maxHp; i++) el.appendChild(big(sprite(i < s.p.hp ? "heart" : "heart_empty")));
    if (s.p.hasKey) { const c = big(sprite("key"), 3); c.style.width = c.style.height = "44px"; el.appendChild(c); }
  };
}
