// The story, told by the hero (docs/STORY.md): the opening (docs/OPENING-STORY.md) and the chapters that give the
// backstory back as you climb, painted panels from tools/sd_story.py, Witcher 3 storybook style. Each panel is cut into depth layers that drift apart as the camera pushes in slowly; small live
// touches on top (pollen, a candle, rain, fumes, mist, bats); ink-wash dissolves between panels; one plain line of
// narration per panel; then the title. A pure function of time, like the other films (tools/export-film.mjs).
import { clamp, ease, lerp, smoothNoise, rnd, srnd, canvas, synth } from "./cine.js";

export const FW = 1280, FH = 720;            // the film's own size (the panels are painted at 1024 x 576)
const AW = 1024, AH = 576, XFADE = 1.4, TITLE = 5.2;

const OPENING = [
  { name: "garden", len: 10.5, z: [1.0, 1.07], pan: [[-6, 2], [6, -3]], focus: [360, 360],
    text: "We had a garden under the old oak. She grew everything in it. I mostly got in the way." },
  { name: "bedside", len: 10, z: [1.0, 1.07], pan: [[4, 0], [-6, 2]], focus: [560, 340],
    text: "Then she fell ill. No fever, no wound. I tried every remedy I knew. None of them touched it." },
  { name: "grave", len: 10, z: [1.08, 1.0], pan: [[0, -4], [-4, 4]], focus: [500, 440],
    text: "I buried her under the oak. Nothing has grown there since." },
  { name: "workshop", len: 10, z: [1.0, 1.1], pan: [[-4, 0], [4, -2]], focus: [600, 300],
    text: "The sickness came from the castle. From Morvane. So I stopped making remedies." },
  { name: "castle", len: 11 + TITLE, z: [1.0, 1.08], pan: [[-8, 2], [6, 0]], focus: [716, 60], // the push pivots on the spire, so it stays in frame
    text: "His castle is three days through the old forest. The few who came back from it were never the same." },
];
// the chapters (docs/STORY.md has the why): each opens on its title, panels of the hero's telling, and fades out.
// Two panels come back from the opening (the bedside, the grave), told again with what you know by then.
const CARD = 3.2; // a chapter's title card
export const CHAPTERS = {
  opening: { panels: OPENING },
  stranger: { title: "The Stranger", panels: [
    { name: "door", len: 10, z: [1.0, 1.07], pan: [[-6, 2], [5, -2]], focus: [560, 340], mood: "dusk",
      text: "The first autumn she was ill, a stranger came to our door from the castle. He said he was a healer." },
    { name: "lantern", len: 10.5, z: [1.07, 1.0], pan: [[4, 0], [-4, 2]], focus: [520, 300], mood: "nightfall",
      text: "I knew what he was. I sent him away. She watched from the window until his lantern was gone." },
  ] },
  remedies: { title: "Remedies", panels: [
    { name: "remedies", len: 11.5, z: [1.0, 1.08], pan: [[-4, 2], [4, -2]], focus: [560, 380], mood: "warm",
      text: "I made her remedies myself, the way my master taught me. Willow bark for the pain. Foxglove for her heart. Nightshade, a little, so she could sleep." },
    { name: "bedside", len: 8.5, z: [1.08, 1.0], pan: [[-4, 0], [4, 2]], focus: [700, 360], mood: "candle", grade: "saturate(0.75) brightness(0.92)",
      text: "She slept more, and longer, and woke less." },
    { name: "gate", len: 10.5, z: [1.0, 1.07], pan: [[0, 4], [0, -6]], focus: [640, 300], mood: "snow",
      text: "In the first snow I went up to the castle. I had never begged anyone for anything." },
  ] },
  night: { title: "The Night She Died", panels: [
    { name: "vigil", len: 10, z: [1.0, 1.07], pan: [[-6, 0], [4, -2]], focus: [600, 360], mood: "violet",
      text: "He came down in the night. He sent me out of the room." },
    { name: "violet", len: 11, z: [1.0, 1.1], pan: [[2, -2], [-2, 2]], focus: [540, 340], mood: "violet2",
      text: "When I came back, the room was full of his light, and she was gone. That is how I remember it." },
  ] },
  words: { title: "His Last Words", panels: [
    { name: "fallen", len: 10.5, z: [1.06, 1.0], pan: [[0, -4], [0, 4]], focus: [560, 380], mood: "stone",
      text: "“It was not the sickness, gardener. It was the cup. I told you then.”" },
    { name: "flower", len: 11, z: [1.0, 1.1], pan: [[-2, 0], [2, 0]], focus: [560, 320], mood: "stone2",
      text: "“I took a flower to her grave. I hope you didn't mind.” He would have said anything." },
  ] },
  cup: { title: "The Cup", panels: [
    { name: "spoon", len: 10.5, z: [1.0, 1.1], pan: [[-3, 0], [3, -2]], focus: [560, 400], mood: "candle",
      text: "Foxglove, for her heart. My master measured it with a little silver spoon. I used the one from the kitchen." },
    { name: "cup", len: 10, z: [1.0, 1.08], pan: [[4, 2], [-4, -2]], focus: [620, 320], mood: "candle2",
      text: "She drank it because I made it. She would have drunk anything I made." },
    { name: "chair", len: 12, z: [1.07, 1.0], pan: [[-4, 0], [4, 0]], focus: [500, 330], mood: "dawn",
      text: "He told me what was in the cup. I put him out of the house. I called the sickness his, and I believed it by spring." },
  ] },
  woke: { title: "What I Woke", panels: [
    { name: "grave", len: 9.5, z: [1.0, 1.08], pan: [[0, -2], [-2, 4]], focus: [520, 440], mood: "grave", grade: "brightness(0.62) saturate(0.7) hue-rotate(-12deg)", fx: "gravewords",
      text: "The night we buried her, I said the words the Order forbids over her grave." },
    { name: "rising", len: 10.5, z: [1.0, 1.08], pan: [[4, -2], [-4, 2]], focus: [540, 360], mood: "rising",
      text: "Everything in the vale that had died stood up again, with my colour in their eyes." },
    { name: "hill", len: 13, z: [1.0, 1.06], pan: [[-6, 2], [6, -2]], focus: [560, 260], mood: "hill",
      text: "He came down from his castle to lay them to rest. I came up the hill behind him, and called him their master. I needed a tower to climb." },
  ] },
};
export const CHAPTER_ORDER = ["stranger", "remedies", "night", "words", "cup", "woke"];
for (const [k, C] of Object.entries(CHAPTERS)) {
  if (C.title) C.panels.unshift({ name: "_card", card: true, len: CARD, z: [1, 1], pan: [[0, 0], [0, 0]], focus: [512, 288], text: "" });
  let acc = 0; C.panels = C.panels.map((p) => ({ ...p })); for (const p of C.panels) { p.t0 = acc; acc += p.len; }
  C.duration = acc + 1.2; C.key = k;
}
const PANELS = CHAPTERS.opening.panels;
export const DURATION = CHAPTERS.opening.duration;
export const chapterLength = (ch) => CHAPTERS[ch].duration;
const TITLE_AT = PANELS[4].t0 + PANELS[4].len - TITLE;

// ---------- assets ----------
export async function loadStoryAssets(base = "", ch = "opening") {
  const meta = await (await fetch(`${base}art/story/story.json?${Date.now()}`)).json();
  const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `${base}art/story/${src}`; });
  for (const p of CHAPTERS[ch].panels) { const m = meta[p.name]; if (!m) continue; await Promise.all(m.layers.map(async (L) => { L.img = await load(L.file); })); }
  return meta;
}

// ---------- the camera: a slow push around the panel's focus, each layer moving by its depth ----------
function camOf(P, lt) {
  const k = ease(clamp((lt + XFADE / 2) / (P.len + XFADE))); // runs through the dissolves, so nothing stops dead
  return { z: lerp(P.z[0], P.z[1], k), px: lerp(P.pan[0][0], P.pan[1][0], k), py: lerp(P.pan[0][1], P.pan[1][1], k) };
}
const par = (d) => 0.55 + 0.45 * d;           // far layers move and grow less than near ones
function place(P, cam, d, W, H) {
  const B = W / AW, p = par(d), S = B * (1.06 + (cam.z - 1) * p);
  const [fx, fy] = P.focus, Xf = W / 2 + (fx - AW / 2) * B * 1.06, Yf = H / 2 + (fy - AH / 2) * B * 1.06;
  return { S, X: (x) => Xf + (x - fx - cam.px * p) * S, Y: (y) => Yf + (y - fy - cam.py * p) * S };
}

// ---------- paper, frame, ink ----------
let paperCv = null;
function paper() {
  if (paperCv) return paperCv;
  const c = canvas(512, 512), g = c.getContext("2d"), d = g.createImageData(512, 512);
  for (let i = 0; i < 512 * 512; i++) { const x = i % 512, y = (i / 512) | 0, v = 200 + srnd(x, y) * 26 + smoothNoise(x / 37, y % 97) * 14 + Math.sin((x + y * 0.3) / 3.1) * 3; d.data[i * 4] = v + 18; d.data[i * 4 + 1] = v + 8; d.data[i * 4 + 2] = v - 12; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
  g.strokeStyle = "rgba(120,96,70,.16)"; g.lineWidth = 1; // fibres
  for (let i = 0; i < 260; i++) { const x = rnd(i, 1) * 512, y = rnd(i, 2) * 512, a = rnd(i, 3) * 6.3, l = 6 + rnd(i, 4) * 20; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return (paperCv = c);
}
function frameBorder(g, W, H, a) { // a thin Victorian double rule with small corner flourishes, in sepia ink
  const m = W * 0.022, k = W / 1280;
  g.save(); g.globalAlpha = a; g.strokeStyle = "#2a1e16"; g.lineWidth = 2.2 * k; g.strokeRect(m, m, W - 2 * m, H - 2 * m);
  g.lineWidth = 0.9 * k; g.strokeRect(m + 6 * k, m + 6 * k, W - 2 * m - 12 * k, H - 2 * m - 12 * k);
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const cx = sx > 0 ? m : W - m, cy = sy > 0 ? m : H - m;
    g.fillStyle = "#2a1e16"; g.beginPath(); g.moveTo(cx, cy - 7 * k); g.lineTo(cx + 7 * k, cy); g.lineTo(cx, cy + 7 * k); g.lineTo(cx - 7 * k, cy); g.fill();
    g.beginPath(); g.moveTo(cx + sx * 12 * k, cy + sy * 3 * k); g.bezierCurveTo(cx + sx * 30 * k, cy + sy * 3 * k, cx + sx * 34 * k, cy + sy * 16 * k, cx + sx * 24 * k, cy + sy * 18 * k); g.stroke();
    g.beginPath(); g.moveTo(cx + sx * 3 * k, cy + sy * 12 * k); g.bezierCurveTo(cx + sx * 3 * k, cy + sy * 30 * k, cx + sx * 16 * k, cy + sy * 34 * k, cx + sx * 18 * k, cy + sy * 24 * k); g.stroke();
  }
  g.restore();
}
// the ink-wash dissolve: a soft noise front sweeps the next panel in, with a dark wet edge riding on it
const NW = 320, NH = 180;
let noiseF = null, maskCv = null, edgeCv = null;
function dissolveMasks(k) {
  if (!noiseF) {
    noiseF = new Float32Array(NW * NH);
    const h = (a, b, k) => rnd((a * 7919 + b * 104729) | 0, k);
    const vn = (x, y, k) => { const ix = Math.floor(x), iy = Math.floor(y), u = ease(x - ix), v = ease(y - iy); return lerp(lerp(h(ix, iy, k), h(ix + 1, iy, k), u), lerp(h(ix, iy + 1, k), h(ix + 1, iy + 1, k), u), v); };
    for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) {
      const n = vn(x / 38, y / 38, 41) * 0.55 + vn(x / 13, y / 13, 42) * 0.3 + vn(x / 4.5, y / 4.5, 43) * 0.15; // blots, with ragged edges
      noiseF[y * NW + x] = clamp((n - 0.5) * 1.5 + 0.5 + (x / NW - 0.5) * 0.3); // and a slight left-to-right sweep under them
    }
    maskCv = canvas(NW, NH); edgeCv = canvas(NW, NH);
  }
  const mg = maskCv.getContext("2d"), eg = edgeCv.getContext("2d"), md = mg.createImageData(NW, NH), ed = eg.createImageData(NW, NH);
  const th = lerp(-0.15, 1.15, k);
  for (let i = 0; i < NW * NH; i++) {
    const v = (th - noiseF[i]) / 0.12; md.data[i * 4 + 3] = clamp(v) * 255;
    const e = Math.exp(-((th - noiseF[i] - 0.02) ** 2) / 0.0016); ed.data[i * 4] = 34; ed.data[i * 4 + 1] = 24; ed.data[i * 4 + 2] = 20; ed.data[i * 4 + 3] = e * 150 * Math.sin(Math.PI * k);
  }
  mg.putImageData(md, 0, 0); eg.putImageData(ed, 0, 0);
  return [maskCv, edgeCv];
}

// ---------- the live touches, per panel (art coordinates, at a depth) ----------
function softDot(g, x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
const FX = {
  garden: { mid(g, P, cam, t, W, H) {
    for (let i = 0; i < 2; i++) { // two butterflies over the flowers
      const bx = [540, 600][i] + Math.sin(t * 0.6 + i * 2) * 70 + Math.sin(t * 1.7 + i) * 14, by = [330, 300][i] + Math.cos(t * 0.8 + i) * 34, f = Math.abs(Math.sin(t * 13 + i * 1.3));
      const M = place(P, cam, 0.6, W, H), x = M.X(bx), y = M.Y(by), s = M.S;
      g.fillStyle = i ? "rgba(250,246,226,.92)" : "rgba(246,214,120,.92)";
      for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(x + sx * 3.2 * s * f, y, 3.6 * s * f + 0.4, 2.6 * s, 0, 0, 7); g.fill(); }
    }
  }, front(g, P, cam, t, W, H) {
    const L = place(P, cam, 1.0, W, H); g.save(); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 46; i++) { // pollen and seeds in the sun
      const x = ((rnd(i, 1) * 1200 + t * (8 + rnd(i, 2) * 14)) % 1200) - 80, y = rnd(i, 3) * 420 + 80 + Math.sin(t * 0.7 + i) * 12;
      softDot(g, L.X(x), L.Y(y), (1.5 + rnd(i, 4) * 2.5) * L.S, "255,236,190", 0.55);
    }
    softDot(g, L.X(250), L.Y(150), 220 * L.S * (1 + 0.03 * Math.sin(t * 0.9)), "255,240,200", 0.12);
    g.restore();
  } },
  bedside: { front(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.42, W, H), fl = 1 + smoothNoise(t * 7, 3) * 0.12 + smoothNoise(t * 17, 4) * 0.06;
    g.save(); g.globalCompositeOperation = "lighter";
    softDot(g, M.X(997), M.Y(236), 300 * M.S * fl, "255,160,80", 0.16); softDot(g, M.X(997), M.Y(236), 18 * M.S * fl, "255,220,150", 0.6); // the candle (at the frame's edge): its warmth reaches her
    const F = place(P, cam, 0.0, W, H); softDot(g, F.X(258), F.Y(224), 12 * F.S * (1 + 0.25 * Math.sin(t * 2.1)), "190,110,255", 0.45); // the castle's speck in the window
    const N = place(P, cam, 0.8, W, H);
    for (let i = 0; i < 34; i++) { // dust turning in the cold window light
      const u = rnd(i, 5), v = (rnd(i, 6) + t * 0.012 * (0.5 + rnd(i, 7))) % 1, y = 350 + v * 226, x = 96 + (y - 344) * 0.28 + u * (220 + (y - 344) * 0.6) + Math.sin(t * 0.5 + i) * 6;
      softDot(g, N.X(x), N.Y(y), 1.6 * N.S, "200,214,235", 0.4 * Math.sin(v * Math.PI));
    }
    g.restore();
  } },
  grave: { mid(g, P, cam, t, W, H) {
    const F = place(P, cam, 0.0, W, H), M = place(P, cam, 0.45, W, H);
    g.save(); g.globalCompositeOperation = "lighter";
    softDot(g, F.X(902), F.Y(300), 12 * F.S * (1 + 0.3 * Math.sin(t * 1.3)), "180,110,255", 0.45); // far off, the castle
    softDot(g, M.X(620), M.Y(366), 5 * M.S * (0.8 + 0.4 * Math.max(0, Math.sin(t * 0.9 - 1))), "200,130,255", 0.9); // the crow's eye
    g.restore();
  }, front(g, P, cam, t, W, H) {
    g.save(); g.strokeStyle = "rgba(205,214,228,.22)"; g.lineWidth = 1.2 * W / 1280; g.beginPath(); // rain
    for (let i = 0; i < 170; i++) {
      const sp = 0.8 + rnd(i, 8) * 0.5, x = ((rnd(i, 9) * (W + 200) - t * 110 * sp) % (W + 200) + W + 200) % (W + 200) - 100, y = ((rnd(i, 10) * (H + 60) + t * 820 * sp) % (H + 60)) - 30, l = 14 + rnd(i, 11) * 14;
      g.moveTo(x, y); g.lineTo(x - l * 0.14, y + l);
    }
    g.stroke(); g.restore();
  } },
  workshop: { front(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.42, W, H), fl = 1 + smoothNoise(t * 3, 5) * 0.1 + smoothNoise(t * 11, 6) * 0.05;
    { // the flask is the only real light: everything falls away into the dark from it (chiaroscuro), breathing with the flame
      const lx = M.X(683), ly = M.Y(372), gr = g.createRadialGradient(lx, ly, 24 * M.S, lx, ly, 560 * M.S * (0.96 + 0.06 * fl));
      gr.addColorStop(0, "rgb(255,255,255)"); gr.addColorStop(0.3, "rgb(176,164,200)"); gr.addColorStop(0.65, "rgb(84,74,104)"); gr.addColorStop(1, "rgb(30,26,40)");
      g.save(); g.globalCompositeOperation = "multiply"; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
    }
    g.save(); g.globalCompositeOperation = "lighter";
    softDot(g, M.X(683), M.Y(360), 260 * M.S * fl, "120,96,235", 0.16 * fl); softDot(g, M.X(683), M.Y(380), 60 * M.S * fl, "200,190,255", 0.35);
    for (const [x, y] of [[790, 380], [880, 370], [590, 384]]) softDot(g, M.X(x), M.Y(y), 40 * M.S, "110,255,150", 0.1 + 0.05 * Math.sin(t * 2 + x));
    g.restore();
    g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 18; i++) { // fumes curling up off the flask
      const age = (t * 0.22 + i / 18) % 1, x = 683 + Math.sin(age * 5 + i * 1.7) * 26 * age + srnd(i, 12) * 6, y = 262 - age * 250;
      softDot(g, M.X(x), M.Y(y), (8 + 44 * age) * M.S, "150,130,210", 0.2 * Math.sin(Math.PI * Math.min(1, age * 1.3)));
    }
    g.restore();
  } },
  castle: { mid(g, P, cam, t, W, H) {
    const F = place(P, cam, 0.0, W, H);
    g.save(); g.globalCompositeOperation = "lighter";
    softDot(g, F.X(716), F.Y(16), 70 * F.S * (1 + 0.15 * Math.sin(t * 1.1)), "170,90,255", 0.35);
    g.restore();
    g.save(); g.strokeStyle = "rgba(10,10,20,.85)"; g.lineWidth = 1.6 * F.S; // bats round the spire
    for (let i = 0; i < 6; i++) {
      const a = t * (0.5 + rnd(i, 13) * 0.4) + i * 1.05, x = 716 + Math.cos(a) * (60 + i * 14), y = 70 + Math.sin(a) * (22 + i * 5), f = Math.sin(t * 16 + i * 2) * 4;
      g.beginPath(); g.moveTo(F.X(x - 6), F.Y(y - f)); g.lineTo(F.X(x), F.Y(y + 1.5)); g.lineTo(F.X(x + 6), F.Y(y - f)); g.stroke();
    }
    g.restore();
    const M = place(P, cam, 0.45, W, H); g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 9; i++) { // mist drifting along the valleys
      const y = 372 + (i % 3) * 28, x = ((rnd(i, 14) * 1400 + t * (10 + (i % 3) * 6)) % 1400) - 200;
      g.save(); g.translate(M.X(x), M.Y(y)); g.scale(1, 0.16); softDot(g, 0, 0, 260 * M.S, "150,170,196", 0.22); g.restore();
    }
    g.restore();
  } },
};
// ---- the chapters' panels (positions in art coordinates, as tools/sd_story.py draws them) ----
const add = (g) => { g.save(); g.globalCompositeOperation = "lighter"; };
const flick = (t, k) => 1 + smoothNoise(t * 7, k) * 0.12 + smoothNoise(t * 17, k + 1) * 0.06;
function leaves(g, P, cam, t, W, H, n, cols, d = 1.0, fall = 26) { // autumn leaves turning down through the air
  const L = place(P, cam, d, W, H);
  for (let i = 0; i < n; i++) {
    const v = (rnd(i, 40) + t * (0.05 + rnd(i, 41) * 0.04)) % 1, x = rnd(i, 42) * 1100 - 40 + Math.sin(t * 0.9 + i) * 30, y = -30 + v * 640, a = t * (1 + rnd(i, 43)) + i;
    g.save(); g.translate(L.X(x), L.Y(y)); g.rotate(a); g.scale(1, Math.abs(Math.sin(a * 0.7)) + 0.2);
    g.fillStyle = cols[i % cols.length]; g.beginPath(); g.ellipse(0, 0, 5 * L.S, 2.6 * L.S, 0, 0, 7); g.fill(); g.restore();
  }
}
function snow(g, P, cam, t, W, H, d, n, sp, a) {
  const L = place(P, cam, d, W, H); g.save(); g.fillStyle = `rgba(236,240,248,${a})`;
  for (let i = 0; i < n; i++) { const v = (rnd(i, 50 + d * 10) + t * sp * (0.6 + rnd(i, 51) * 0.6)) % 1, x = rnd(i, 52) * 1120 - 50 + Math.sin(t * 0.8 + i) * 18 - v * 60, y = -20 + v * 620; g.beginPath(); g.arc(L.X(x), L.Y(y), (1 + rnd(i, 53) * 1.6) * L.S * (0.6 + d * 0.5), 0, 7); g.fill(); }
  g.restore();
}
function motes(g, P, cam, t, W, H, d, n, x0, y0, w, h, col, a, rise = 0.02) {
  const L = place(P, cam, d, W, H); add(g);
  for (let i = 0; i < n; i++) { const v = (rnd(i, 60) + t * rise * (0.5 + rnd(i, 61))) % 1, x = x0 + rnd(i, 62) * w + Math.sin(t * 0.6 + i) * 10, y = y0 + h - v * h; softDot(g, L.X(x), L.Y(y), (1.4 + rnd(i, 63) * 2) * L.S, col, a * Math.sin(v * Math.PI)); }
  g.restore();
}
Object.assign(FX, {
  door: { mid(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.45, W, H), f = flick(t, 70); add(g);
    softDot(g, M.X(712), M.Y(330), 170 * M.S * f, "255,176,96", 0.22); softDot(g, M.X(842), M.Y(232), 60 * M.S * f, "255,196,120", 0.3); g.restore();
  }, front(g, P, cam, t, W, H) {
    const N = place(P, cam, 0.8, W, H), f = flick(t, 72); add(g);
    softDot(g, N.X(559), N.Y(432), 120 * N.S * f, "255,200,130", 0.2); softDot(g, N.X(559), N.Y(432), 14 * N.S * f, "255,236,190", 0.85); g.restore(); // his lantern
    leaves(g, P, cam, t, W, H, 22, ["#b8743a", "#9a5a30", "#c89048", "#7a4a2a"]);
  } },
  lantern: { mid(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.45, W, H), k = clamp(t / 10), x = 640 + k * 34, y = 318 - k * 10, f = flick(t, 74); add(g);
    softDot(g, M.X(x), M.Y(y), (60 - k * 30) * M.S * f, "255,200,130", 0.25 * (1 - k * 0.6)); softDot(g, M.X(x), M.Y(y), (8 - k * 4) * M.S * f, "255,236,190", 0.9 * (1 - k * 0.7)); // going, going
    const F = place(P, cam, 0.0, W, H); softDot(g, F.X(904), F.Y(150), 10 * F.S * (1 + 0.3 * Math.sin(t * 1.4)), "180,110,255", 0.5); g.restore(); // the castle, far off
  }, front(g, P, cam, t, W, H) {
    const N = place(P, cam, 0.8, W, H), f = flick(t, 76); add(g);
    softDot(g, N.X(200), N.Y(300), 160 * N.S * f, "255,170,90", 0.16); g.restore(); // the candle inside, on her face
    motes(g, P, cam, t, W, H, 0.6, 14, 420, 240, 500, 200, "220,255,180", 0.5, 0.01); // fireflies over the garden
  } },
  remedies: { front(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.42, W, H), f = flick(t, 78); add(g);
    softDot(g, M.X(330), M.Y(360), 220 * M.S * f, "255,180,100", 0.2); softDot(g, M.X(330), M.Y(360), 14 * M.S * f, "255,230,170", 0.8); g.restore();
    g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 10; i++) { const age = (t * 0.25 + i / 10) % 1, x = 560 + Math.sin(age * 4 + i) * 10 * age, y = 392 - age * 120; softDot(g, M.X(x), M.Y(y), (5 + 22 * age) * M.S, "230,226,220", 0.22 * Math.sin(Math.PI * age)); } // steam off the cup
    g.restore();
    motes(g, P, cam, t, W, H, 0.3, 26, 40, 60, 360, 360, "255,236,200", 0.35, 0.008); // dust in the window light
  } },
  gate: { mid(g, P, cam, t, W, H) {
    const F = place(P, cam, 0.0, W, H); add(g);
    for (const [x, y, i] of [[600, 82, 0], [700, 118, 1], [826, 64, 2], [480, 120, 3]]) softDot(g, F.X(x), F.Y(y), 18 * F.S * (1 + 0.2 * smoothNoise(t * 2, i)), "190,120,255", 0.55);
    g.restore(); snow(g, P, cam, t, W, H, 0.4, 120, 0.06, 0.7);
  }, front(g, P, cam, t, W, H) {
    const N = place(P, cam, 0.8, W, H); g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 6; i++) { const age = (t * 0.5 + i / 6) % 1; softDot(g, N.X(652 + age * 26), N.Y(404 - age * 30), (3 + 14 * age) * N.S, "220,228,240", 0.25 * Math.sin(Math.PI * age)); } // his breath
    g.restore(); snow(g, P, cam, t, W, H, 1.1, 90, 0.11, 0.85);
  } },
  vigil: { front(g, P, cam, t, W, H) {
    const N = place(P, cam, 0.75, W, H), M = place(P, cam, 0.42, W, H), pulse = 0.75 + 0.25 * Math.sin(t * 2.4); add(g);
    softDot(g, N.X(690), N.Y(376), 330 * N.S * pulse, "150,70,255", 0.2); softDot(g, N.X(690), N.Y(376), 40 * N.S * pulse, "230,200,255", 0.7);
    softDot(g, M.X(960), M.Y(242), 60 * M.S * flick(t, 80), "255,190,110", 0.35); g.restore();
    motes(g, P, cam, t, W, H, 0.75, 24, 520, 280, 240, 160, "200,150,255", 0.6, 0.04);
  } },
  violet: { mid(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.8, W, H), k = clamp(t / 9), pulse = 0.8 + 0.2 * Math.sin(t * 3); add(g);
    softDot(g, M.X(540), M.Y(330), (260 + 500 * k) * M.S * pulse, "160,80,255", 0.18 + 0.14 * k); softDot(g, M.X(540), M.Y(330), 50 * M.S, "240,220,255", 0.6 * (1 - k * 0.5)); g.restore();
    motes(g, P, cam, t, W, H, 0.9, 30, 300, 120, 500, 360, "210,170,255", 0.6, 0.03);
  } },
  fallen: { mid(g, P, cam, t, W, H) {
    const F = place(P, cam, 0.0, W, H); add(g); softDot(g, F.X(512), F.Y(118), 90 * F.S, "150,90,230", 0.2 * (1 - clamp(t / 12) * 0.7)); g.restore();
  }, front(g, P, cam, t, W, H) {
    const k = 1 - clamp(t / 11) * 0.8; // his light, going out
    motes(g, P, cam, t, W, H, 0.8, Math.round(30 * k) + 4, 470, 300, 200, 140, "190,140,255", 0.7 * k, 0.05);
    const N = place(P, cam, 0.8, W, H); add(g); softDot(g, N.X(560), N.Y(420), 150 * N.S, "150,90,240", 0.16 * k); g.restore();
  } },
  flower: { front(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.55, W, H); add(g); softDot(g, M.X(392), M.Y(378), 70 * M.S * (1 + 0.06 * Math.sin(t * 1.3)), "255,170,200", 0.2); g.restore();
    motes(g, P, cam, t, W, H, 0.7, 10, 600, 160, 360, 260, "190,150,255", 0.4, 0.02);
  } },
  spoon: { front(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.42, W, H), f = flick(t, 82); add(g);
    softDot(g, M.X(180), M.Y(358), 300 * M.S * f, "255,176,96", 0.2); softDot(g, M.X(180), M.Y(358), 16 * M.S * f, "255,230,170", 0.8); g.restore();
    const dk = (t * 0.7) % 1, N = place(P, cam, 0.75, W, H); g.save(); g.fillStyle = "rgba(60,110,70,.85)"; g.beginPath(); g.ellipse(N.X(530), N.Y(402 + dk * 12), 1.8 * N.S, 2.6 * N.S, 0, 0, 7); g.fill(); g.restore(); // a drop off the spoon
  } },
  cup: { front(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.42, W, H), N = place(P, cam, 0.75, W, H), f = flick(t, 84); add(g);
    softDot(g, M.X(880), M.Y(238), 280 * M.S * f, "255,176,96", 0.2); softDot(g, M.X(880), M.Y(238), 14 * M.S * f, "255,230,170", 0.85); g.restore();
    g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 8; i++) { const age = (t * 0.25 + i / 8) % 1, x = 628 + Math.sin(age * 4 + i) * 8 * age, y = 318 - age * 90; softDot(g, N.X(x), N.Y(y), (4 + 18 * age) * N.S, "230,226,220", 0.2 * Math.sin(Math.PI * age)); }
    g.restore();
  } },
  chair: { front(g, P, cam, t, W, H) {
    const F = place(P, cam, 0.0, W, H); g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 4; i++) { const x = 250 + i * 40, a = 0.07 + 0.03 * Math.sin(t * 0.4 + i); g.fillStyle = `rgba(220,226,236,${a})`; g.beginPath(); g.moveTo(F.X(x), F.Y(120)); g.lineTo(F.X(x + 50), F.Y(120)); g.lineTo(F.X(x + 330), F.Y(560)); g.lineTo(F.X(x + 220), F.Y(560)); g.fill(); }
    g.restore(); motes(g, P, cam, t, W, H, 0.5, 26, 280, 160, 420, 380, "230,232,240", 0.35, 0.006);
  } },
  gravewords: { mid(g, P, cam, t, W, H) { // the opening's grave, at night: blue light going down into the earth from his hands
    const M = place(P, cam, 0.45, W, H), N = place(P, cam, 0.78, W, H), pulse = 0.7 + 0.3 * Math.sin(t * 2); add(g);
    softDot(g, M.X(600), M.Y(470), 160 * M.S * pulse, "110,160,230", 0.35); softDot(g, N.X(548), N.Y(456), 30 * N.S * pulse, "200,226,255", 0.8); g.restore();
    motes(g, P, cam, t, W, H, 0.6, 20, 520, 380, 160, 100, "160,200,255", 0.7, -0.05);
  }, front: FX.grave.front },
  rising: { mid(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.45, W, H), N = place(P, cam, 0.8, W, H); add(g);
    for (const [x, y, i] of [[316, 372, 0], [468, 352, 1], [636, 386, 2], [756, 346, 3]]) for (const dx of [-6, 6]) softDot(g, M.X(x + dx), M.Y(y), 6 * M.S * (0.8 + 0.4 * Math.sin(t * 3 + i)), "130,180,255", 0.9);
    for (const dx of [-12, 12]) softDot(g, N.X(560 + dx), N.Y(268), 10 * N.S * (0.85 + 0.3 * Math.sin(t * 2.6)), "150,196,255", 0.95);
    g.restore();
    const L = place(P, cam, 0.6, W, H); g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 8; i++) { const x = ((rnd(i, 90) * 1300 + t * 12) % 1300) - 150; g.save(); g.translate(L.X(x), L.Y(470 + (i % 3) * 20)); g.scale(1, 0.18); softDot(g, 0, 0, 240 * L.S, "140,160,190", 0.22); g.restore(); }
    g.restore();
  } },
  hill: { mid(g, P, cam, t, W, H) {
    const M = place(P, cam, 0.35, W, H); add(g);
    for (let i = 0; i < 7; i++) { const k = (t * 0.03 + i / 7) % 1; softDot(g, M.X(330 - k * 260 + i * 12), M.Y(420 + k * 70 + (i % 2) * 8), 6 * M.S, "255,170,90", 0.8 * (1 - k)); } // the village running, torches
    g.restore();
  }, front(g, P, cam, t, W, H) {
    const N = place(P, cam, 0.8, W, H), f = flick(t, 86); add(g);
    softDot(g, N.X(671), N.Y(232), 260 * N.S * f, "236,214,255", 0.22); softDot(g, N.X(671), N.Y(232), 16 * N.S * f, "255,250,240", 0.9); // his lantern: pale, steady
    const B = place(P, cam, 0.88, W, H); softDot(g, B.X(372), B.Y(283), 70 * B.S * (0.8 + 0.2 * Math.sin(t * 5)), "120,170,240", 0.4); softDot(g, B.X(372), B.Y(283), 9 * B.S, "220,236,255", 0.9); // the hero's crystal, blue
    g.restore();
    motes(g, P, cam, t, W, H, 0.6, 30, 560, 280, 380, 220, "220,210,240", 0.45, 0.05); // the dead, going to dust
  } },
});

// what breathes or sways: the figure layers breathe about their feet, the castle cloak's layer and hanging things sway
const LIVE = {
  couple: { breathe: 0.006, rate: 1.5 }, him: { breathe: 0.008, rate: 1.0 }, herbs: { sway: 0.004, rate: 0.7, dim: 0.28 }, boughs: { sway: 0.006, rate: 0.5 },
  flowers: { sway: 0.004, rate: 0.9 }, weeds: { sway: 0.005, rate: 1.3 }, drape: { sway: 0.0015, rate: 0.4 },
  "castle/him": { breathe: 0.005, rate: 0.9, filter: "brightness(0.6) saturate(1.8)" }, // SD painted his cloak near white in the moonlight: back to dusty blue
  morvane: { breathe: 0.006, rate: 0.8 }, her: { breathe: 0.005, rate: 0.7 }, dead: { breathe: 0.012, rate: 2.2 }, ivy: { sway: 0.004, rate: 0.6 }, fern: { sway: 0.005, rate: 0.8 },
};

function card(g, P, lt, W, H) { // a chapter's title: italic, on the paper, with a rule under it
  const k = W / 1280; g.fillStyle = "#1a1410"; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = 0.5; g.fillStyle = g.createPattern(paper(), "repeat"); g.fillRect(0, 0, W, H); g.restore();
  const a = clamp((lt - 0.3) / 0.9);
  g.save(); g.globalAlpha = a; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#e8dcc2"; g.shadowColor = "rgba(0,0,0,.8)"; g.shadowBlur = 10 * k;
  g.font = `italic ${46 * k}px Georgia, "Times New Roman", serif`; g.fillText(P.title, W / 2, H * 0.46);
  g.shadowBlur = 0; g.strokeStyle = "rgba(200,180,150,.6)"; g.lineWidth = 1.1 * k; const w = (120 + 60 * ease(a)) * k;
  g.beginPath(); g.moveTo(W / 2 - w, H * 0.55); g.lineTo(W / 2 + w, H * 0.55); g.stroke(); g.restore();
}
function drawPanel(g, P, meta, lt, t, W, H) {
  if (P.card) return card(g, P, lt, W, H);
  const cam = camOf(P, lt), m = meta[P.name];
  g.fillStyle = "#14100e"; g.fillRect(0, 0, W, H);
  if (!m) return;
  if (P.grade) g.filter = P.grade; // (a painting from the opening, seen again: a little colder)
  const fx = FX[P.fx || P.name] || {}; let midDone = false, frontDone = false;
  for (const L of m.layers) {
    if (!midDone && L.depth >= 0.55) { fx.mid?.(g, P, cam, t, W, H); midDone = true; }
    if (!frontDone && L.depth >= 1.1) { fx.front?.(g, P, cam, t, W, H); frontDone = true; }
    if (!L.img) continue;
    const pl = place(P, cam, L.depth, W, H), live = LIVE[`${P.name}/${L.name}`] || LIVE[L.name];
    let x = pl.X(L.x), y = pl.Y(L.y), w = L.w * pl.S, h = L.h * pl.S;
    g.save();
    if (live?.breathe) { const s = 1 + Math.sin(t * live.rate * 1.7 + L.depth) * live.breathe, bx = x + w / 2, by = y + h; g.translate(bx, by); g.scale(1 + (s - 1) * 0.3, s); g.translate(-bx, -by); }
    if (L.live === "shadow") { // his shadow on the wall grows and shrinks with the flask's flicker
      const f = 1 + smoothNoise(t * 3, 5) * 0.035 + smoothNoise(t * 11, 6) * 0.015, lx = pl.X(L.light[0]), ly = pl.Y(L.light[1]);
      g.translate(lx, ly); g.scale(f, f); g.translate(-lx, -ly);
    }
    if (live?.sway) { const a = Math.sin(t * live.rate * 2 + L.depth * 3) * live.sway, bx = x + w / 2, by = L.y < 10 ? y : y + h; g.translate(bx, by); g.rotate(a); g.translate(-bx, -by); }
    if (live?.dim) g.filter = `brightness(${live.dim})`; // framing silhouettes stay in the dark
    if (live?.filter) g.filter = live.filter;
    g.drawImage(L.img, x, y, w, h);
    g.restore();
  }
  if (!midDone) fx.mid?.(g, P, cam, t, W, H);
  if (!frontDone) fx.front?.(g, P, cam, t, W, H);
  g.filter = "none";
}

function caption(g, text, a, W, H) {
  if (!text || a <= 0.01) return;
  const k = W / 1280, size = 27 * k; g.save(); g.globalAlpha = a;
  g.font = `italic ${size}px Georgia, "Times New Roman", serif`; g.textAlign = "center"; g.textBaseline = "alphabetic";
  // balanced lines: as many as it needs at 980 px, then each about the same length (no word left alone)
  const words = text.split(" "), n = Math.ceil(g.measureText(text).width / (980 * k)), target = g.measureText(text).width / n, lines = []; let cur = "";
  for (const w of words) { const tryL = cur ? cur + " " + w : w; if (cur && lines.length < n - 1 && g.measureText(tryL).width > target * 1.04) { lines.push(cur); cur = w; } else cur = tryL; }
  lines.push(cur);
  const y0 = H - 52 * k - (lines.length - 1) * size * 1.3;
  const band = g.createLinearGradient(0, H - 170 * k, 0, H); band.addColorStop(0, "rgba(10,8,6,0)"); band.addColorStop(1, "rgba(10,8,6,.62)");
  g.fillStyle = band; g.fillRect(0, H - 170 * k, W, 170 * k);
  g.shadowColor = "rgba(0,0,0,.85)"; g.shadowBlur = 8 * k; g.fillStyle = "#efe3c8";
  lines.forEach((l, i) => g.fillText(l, W / 2, y0 + i * size * 1.3));
  g.restore();
}
function title(g, k, W, H) {
  if (k <= 0) return;
  const s = W / 1280; g.save();
  g.fillStyle = `rgba(6,8,14,${0.55 * k})`; g.fillRect(0, 0, W, H);
  g.globalAlpha = clamp(k * 1.3); g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `${64 * s}px Georgia, "Times New Roman", serif`; g.shadowColor = "rgba(110,140,168,.95)"; g.shadowBlur = 28 * s; g.fillStyle = "#dfe7ee";
  const txt = "ASCENT  TO  MADNESS"; g.letterSpacing = `${10 * s}px`; g.fillText(txt, W / 2, H * 0.44);
  g.shadowBlur = 0; g.globalAlpha = clamp(k * 1.3) * 0.8; g.strokeStyle = "#6e8ca8"; g.lineWidth = 1.2 * s;
  g.beginPath(); g.moveTo(W / 2 - 260 * s, H * 0.53); g.lineTo(W / 2 + 260 * s, H * 0.53); g.stroke();
  g.restore();
}

export function createStoryCut(W = FW, H = FH, meta, ch = "opening") {
  const C = CHAPTERS[ch], PANELS = C.panels, DURATION = C.duration, opening = ch === "opening";
  if (C.title) PANELS[0].title = C.title;
  const c = canvas(W, H), g = c.getContext("2d");
  const a = canvas(W, H), ag = a.getContext("2d"), b = canvas(W, H), bg = b.getContext("2d");
  function frame(t) {
    t = clamp(t, 0, DURATION - 1e-4);
    let i = PANELS.findIndex((p) => t < p.t0 + p.len); if (i < 0) i = PANELS.length - 1;
    const P = PANELS[i], lt = t - P.t0, nx = PANELS[i + 1], pv = PANELS[i - 1];
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    let from = null, to = null, k = 0; // the dissolve straddles each cut: half before it, half after
    if (nx && t >= nx.t0 - XFADE / 2) { from = P; to = nx; k = (t - (nx.t0 - XFADE / 2)) / XFADE; }
    else if (pv && lt < XFADE / 2) { from = pv; to = P; k = (lt + XFADE / 2) / XFADE; }
    if (from) { drawPanel(ag, from, meta, t - from.t0, t, W, H); drawPanel(bg, to, meta, t - to.t0, t, W, H); dissolve(g, a, b, k, W, H); }
    else drawPanel(g, P, meta, lt, t, W, H);
    // the paper, the vignette, the frame
    g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.32; g.fillStyle = g.createPattern(paper(), "repeat"); g.fillRect(0, 0, W, H); g.restore();
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62); vg.addColorStop(0, "rgba(20,12,8,0)"); vg.addColorStop(1, "rgba(20,12,8,.6)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    frameBorder(g, W, H, 0.7);
    // words: in after the dissolve, out before the next
    const capA = Math.min(clamp((lt - 0.9) / 0.8), nx ? clamp((nx.t0 - XFADE / 2 - t) / 0.6) : opening ? clamp((TITLE_AT - t) / 0.8) : clamp((DURATION - 2.2 - t) / 0.8));
    caption(g, P.text, capA, W, H);
    if (opening && i === PANELS.length - 1) title(g, clamp((t - TITLE_AT) / 1.6), W, H);
    // in from black, out to black
    const fade = Math.max(clamp(1 - t / 1.4), clamp((t - (DURATION - 1.6)) / 1.4));
    if (fade > 0) { g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, W, H); }
    return c;
  }
  function dissolve(g, from, to, k, W, H) {
    const [mask, edge] = dissolveMasks(ease(k));
    g.drawImage(from, 0, 0);
    const tg = to.getContext("2d"); tg.save(); tg.globalCompositeOperation = "destination-in"; tg.imageSmoothingEnabled = true; tg.drawImage(mask, 0, 0, W, H); tg.restore();
    g.drawImage(to, 0, 0);
    g.save(); g.globalCompositeOperation = "multiply"; g.imageSmoothingEnabled = true; g.drawImage(edge, 0, 0, W, H); g.restore();
  }
  return { canvas: c, frame, W, H, duration: DURATION };
}

// ---------- the chapters' sound: the garden's music-box tune, told again in each panel's mood ----------
function scheduleChapterAudio(ac, out, at, from, ch) {
  const x = synth(ac, out, at, from, 0.55), { tone, noise, pad, hz, boom, pluck, chirp } = x, C = CHAPTERS[ch];
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  { const d = nb.getChannelData(0); let sd = 11; for (let i = 0; i < d.length; i++) { sd = (sd * 16807) % 2147483647; d[i] = (sd / 2147483647) * 2 - 1; } }
  const bed = (t, dur, hp, lp, peak) => {
    if (!x.live(t + dur)) return;
    const src = ac.createBufferSource(); src.buffer = nb; src.loop = true;
    const h = ac.createBiquadFilter(); h.type = "highpass"; h.frequency.value = hp; const l = ac.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = lp;
    const gn = ac.createGain(); gn.gain.setValueAtTime(0, x.T(t)); gn.gain.linearRampToValueAtTime(peak, x.T(t + 1.2)); gn.gain.setValueAtTime(peak, x.T(t + dur - 1.2)); gn.gain.linearRampToValueAtTime(0, x.T(t + dur));
    src.connect(h); h.connect(l); l.connect(gn); gn.connect(x.comp); src.start(Math.max(ac.currentTime, x.T(t))); src.stop(x.T(t + dur) + 0.1);
  };
  const TUNE = [72, 76, 79, 76, 77, 74, 71, 74], MINOR = [69, 72, 76, 72, 74, 71, 68, 71];
  const tune = (t0, end, notes, step, vol = 0.09, ring = 1.8, shift = 0) => notes.forEach((m, i) => { const t = t0 + i * step; if (t < end - 0.3) pluck(t, m + shift, vol, ring); });
  const CUES = {
    dusk: (t, d) => { tune(t + 0.5, t + d, TUNE, 0.62, 0.08, 1.6); pad(t, d, [hz(48), hz(55), hz(64)], 0.018, 700, "triangle"); for (let i = 0; i < 6; i++) chirp(t + 1 + i * 1.3, 1900 + (i % 2) * 300); },
    nightfall: (t, d) => { tune(t + 0.6, t + d, MINOR, 0.9, 0.07, 2.4); pad(t, d, [hz(45), hz(52), hz(57)], 0.02, 600, "triangle"); bed(t, d, 2500, 6000, 0.02); },
    warm: (t, d) => { tune(t + 0.4, t + d, TUNE.concat([72, 76, 79, 84]), 0.55, 0.08, 1.4); pad(t, d, [hz(48), hz(52), hz(55)], 0.02, 900, "triangle"); bed(t, d, 300, 1200, 0.03); },
    candle: (t, d) => { tune(t + 0.5, t + d, MINOR, 0.95, 0.075, 2.6); for (let k = 0; k < d; k++) noise(t + 0.3 + k, 0.03, "bandpass", 3200, 3000, 0.1, 6); pad(t, d, [hz(45), hz(52), hz(57)], 0.016, 600, "triangle"); },
    candle2: (t, d) => { tune(t + 0.5, t + d, MINOR.slice(0, 6), 1.2, 0.07, 3); pad(t, d, [hz(41), hz(48), hz(53)], 0.018, 500, "triangle"); },
    snow: (t, d) => { bed(t, d, 400, 3000, 0.07); pad(t, d, [hz(57), hz(64), hz(69)], 0.014, 2000, "sine"); for (const k of [0, 0.5, 1.0]) tone(t + d * 0.55 + k, 0.2, "sine", 90, 50, 0.3); tune(t + 1, t + d, MINOR, 1.0, 0.05, 2.2, 12); },
    violet: (t, d) => { tone(t, d, "sawtooth", hz(31), hz(30), 0.08, 1.4); tone(t + 1, d - 1, "sawtooth", hz(37), hz(36.5), 0.06, 1.8); pad(t, d, [hz(74), hz(81)], 0.012, 3000, "sine"); for (let k = 0; k < d; k += 1.1) tone(t + k, 0.18, "sine", 70, 40, 0.25); },
    violet2: (t, d) => { pad(t, d, [hz(62), hz(69), hz(74), hz(81)], 0.02, 3200, "sine"); for (let k = 0; k < d * 0.6; k += 1.1 + k * 0.25) tone(t + k, 0.18, "sine", 70, 40, 0.25); boom(t + d - 3, 0.6); },
    stone: (t, d) => { pad(t, d, [hz(38), hz(45)], 0.03, 400, "sawtooth"); tune(t + 0.8, t + d, MINOR, 1.2, 0.07, 3, -12); },
    stone2: (t, d) => { pad(t, d, [hz(45), hz(52), hz(57)], 0.02, 800, "triangle"); tune(t + 0.8, t + d, TUNE.slice(0, 6), 1.3, 0.07, 3); },
    dawn: (t, d) => { pad(t, d, [hz(45), hz(52), hz(60)], 0.018, 900, "triangle"); tune(t + 1, t + d, MINOR.slice(0, 5), 1.6, 0.065, 3.2); for (let i = 0; i < 4; i++) chirp(t + 2 + i * 2.4, 2400 + i * 200); },
    grave: (t, d) => { bed(t, d, 1500, 7000, 0.06); pad(t, d, [hz(33), hz(40)], 0.022, 400, "sawtooth"); [[57, 64], [55, 62], [53, 60], [52, 59]].forEach(([a, b], i) => { pluck(t + 0.6 + i * 2, a, 0.08, 2.6); pluck(t + 1.2 + i * 2, b, 0.06, 2.2); }); },
    rising: (t, d) => { tone(t, d, "sawtooth", hz(29), hz(28), 0.1, 1.6); pad(t + 2, d - 2, [hz(52), hz(58), hz(64)], 0.02, 1600, "sawtooth"); for (let i = 0; i < 24; i++) tone(t + 1 + i * 0.36 + rnd(i, 92) * 0.2, 0.05, "square", 300 + rnd(i, 93) * 500, 200, 0.04); },
    hill: (t, d) => { const B = 60 / 72; for (let b = 0; t + 0.3 + b * B < t + d - 1; b++) { tone(t + 0.3 + b * B, 0.3, "sine", 110, 40, 0.3); } tune(t + 1, t + d, MINOR.concat([69, 72, 76, 81]), B, 0.06, 2, 0); [[45, 52, 57], [41, 48, 53], [43, 50, 55], [40, 47, 52]].forEach((c, i) => pad(t + i * B * 4, B * 4, c.map(hz), 0.02, 1200)); boom(t + d - 1.6, 0.9); },
  };
  // the card: one low note and a breath; then each panel's cue
  for (const P of C.panels) {
    if (P.card) { tone(P.t0 + 0.3, 2.6, "sine", hz(45), hz(45), 0.06, 1); noise(P.t0 + 0.2, 1.6, "bandpass", 500, 1400, 0.04, 1.2); continue; }
    CUES[P.mood]?.(P.t0, P.len + 0.6);
  }
}

// ---------- the sound: a music box in the garden; the same tune gone wrong at the bedside; rain and a piano at the
// grave; a drone and bubbling in the cellar; a march toward the castle; the title ----------
export function scheduleStoryAudio(ac, out, at = 0, from = 0, ch = "opening") {
  if (ch !== "opening") return scheduleChapterAudio(ac, out, at, from, ch);
  const x = synth(ac, out, at, from, 0.55), { tone, noise, pad, hz, boom, pluck, chirp } = x;
  const [g0, b0, r0, w0, c0] = PANELS.map((p) => p.t0);
  // a steady filtered-noise bed with slow fades (the synth's noise() is for bursts: sharp attack, then decay)
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  { const d = nb.getChannelData(0); let sd = 7; for (let i = 0; i < d.length; i++) { sd = (sd * 16807) % 2147483647; d[i] = (sd / 2147483647) * 2 - 1; } }
  const bed = (t, dur, hp, lp, peak) => {
    if (!x.live(t + dur)) return;
    const src = ac.createBufferSource(); src.buffer = nb; src.loop = true;
    const h = ac.createBiquadFilter(); h.type = "highpass"; h.frequency.value = hp;
    const l = ac.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = lp;
    const gn = ac.createGain(); gn.gain.setValueAtTime(0, x.T(t)); gn.gain.linearRampToValueAtTime(peak, x.T(t + 1.4)); gn.gain.setValueAtTime(peak, x.T(t + dur - 1.4)); gn.gain.linearRampToValueAtTime(0, x.T(t + dur));
    src.connect(h); h.connect(l); l.connect(gn); gn.connect(x.comp); src.start(Math.max(ac.currentTime, x.T(t))); src.stop(x.T(t + dur) + 0.1);
  };
  // 1. garden: a little waltz in C on a music box, birdsong
  const tune = [72, 76, 79, 76, 77, 74, 71, 74, 72, 76, 79, 84, 83, 79, 77, 74, 72, 76, 79, 76, 77, 74, 71, 67, 72];
  tune.forEach((m, i) => { const t = g0 + 0.6 + i * 0.4; if (t < b0 - 0.2) pluck(t, m, 0.11, 1.3); });
  [[48, 55, 64], [43, 50, 59], [45, 52, 60], [41, 48, 57]].forEach((c, i) => { for (let r = 0; r < 2; r++) { const t = g0 + 0.6 + (i + r * 4) * 1.2; if (t < b0) pad(t, 1.3, c.map(hz), 0.022, 900, "triangle"); } });
  for (let i = 0; i < 16; i++) chirp(g0 + 0.8 + i * 0.6 + (i % 3) * 0.13, 2600 + (i % 4) * 450);
  // 2. bedside: the same tune slowed, in A minor, with a clock
  const sick = [69, 72, 76, 72, 74, 71, 68, 71, 69, 72, 76, 81, 80];
  sick.forEach((m, i) => { const t = b0 + 0.4 + i * 0.72; if (t < r0 - 0.3) { pluck(t, m, 0.1, 1.8); tone(t, 1.4, "sine", hz(m) * 1.01, hz(m) * 0.985, 0.016, 0.01); } });
  for (let k = 0; k < 10; k++) { const t = b0 + 0.3 + k; if (t < r0) { noise(t, 0.03, "bandpass", 3200, 3000, 0.12, 6); noise(t + 0.5, 0.025, "bandpass", 2400, 2300, 0.08, 6); } }
  pad(b0 + 0.2, r0 - b0, [hz(45), hz(52), hz(57)], 0.014, 600, "triangle");
  // 3. grave: soft rain, a slow descending piano, a low string
  bed(r0 - 0.6, w0 - r0 + 1.0, 1500, 7000, 0.07);
  [[57, 64], [55, 62], [53, 60], [52, 59], [50, 57]].forEach(([a, b], i) => { const t = r0 + 0.6 + i * 1.8; pluck(t, a, 0.09, 2.6); pluck(t + 0.6, b, 0.06, 2.2); });
  pad(r0 + 0.2, w0 - r0, [hz(33), hz(40)], 0.022, 400, "sawtooth");
  // 4. workshop: a drone with a tritone in it, bubbling, a swell
  tone(w0, c0 - w0 + 0.5, "sawtooth", hz(31), hz(30), 0.11, 1.6); tone(w0 + 2, c0 - w0 - 1.5, "sawtooth", hz(37), hz(36.5), 0.08, 2);
  for (let i = 0; i < 46; i++) { const t = w0 + 0.4 + i * 0.2 + rnd(i, 30) * 0.12; if (t < c0) tone(t, 0.08, "sine", 300 + rnd(i, 31) * 500, 700 + rnd(i, 32) * 900, 0.05, 0.004); }
  noise(c0 - 3.2, 3.2, "bandpass", 200, 2200, 0.12, 1.2); tone(c0 - 3.2, 3.2, "sawtooth", hz(43), hz(55), 0.09, 2.8);
  // 5. castle: a march, the garden tune in minor and huge, then the title
  const B = 60 / 96, end = TITLE_AT + 0.2;
  for (let b = 0; c0 + 0.2 + b * B < end; b++) {
    const t = c0 + 0.2 + b * B; tone(t, 0.3, "sine", 120, 40, 0.36); if (b % 2) noise(t, 0.18, "bandpass", 1400, 700, 0.17, 0.8);
    const m = [45, 45, 48, 43][Math.floor(b / 2) % 4]; tone(t, B * 0.85, "sawtooth", hz(m - 12), hz(m - 12), 0.055);
  }
  [69, 72, 76, 72, 74, 71, 67, 71, 69, 72, 76, 81].forEach((m, i) => { const t = c0 + 1.4 + i * B; if (t < end) { tone(t, B * 0.95, "sawtooth", hz(m - 12), hz(m - 12), 0.035, 0.03); pluck(t, m, 0.05, 1.2); } });
  [[45, 52, 57], [41, 48, 53], [43, 50, 55], [40, 47, 52]].forEach((c, i) => pad(c0 + 0.2 + i * B * 4, B * 4, c.map(hz), 0.02, 1400));
  boom(TITLE_AT + 0.25, 1.1); for (const m of [33, 45, 52, 57, 64]) tone(TITLE_AT + 0.25, TITLE + 0.6, "sawtooth", hz(m), hz(m), 0.035, 0.02);
}
