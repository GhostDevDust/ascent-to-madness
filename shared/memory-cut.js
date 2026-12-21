// The tower's memories: short films that play as you climb, in the voice of a narrator who swears he forgets nothing
// (after Gene Wolfe's Book of the New Sun: a perfect memory, an imperfect witness). Chapter 1, at the foot of the tower,
// is another telling of why you came. Chapter 2, high up, wonders who woke the dead. Lines that matter have variants,
// picked by the floor's seed, so no two climbs remember it quite the same way.
// Built on the shared toolkit (cine.js): pure functions of time, so these export like the other films.
import { RAMP } from "./painter.js";
import { rnd, srnd, clamp, ease, lerp, glow, ring, text, cover, makeFilm, loadArt, synth, VI, canvas, draw, silhouette } from "./cine.js";
import { hero, elowen, graves, tint, mine, kneel } from "./hero-cut.js";
import { morvane, fighterSprite, violet } from "./villain-cut.js";
import { PAINTED, loadMorvaneArt } from "./morvane-art.js";
import { loadHeroRig } from "./hero-rig.js";
import { skeletonSprite } from "./creatures.js";

const pick = (seed, i, arr) => arr[Math.floor(rnd(seed, i) * arr.length)];

// ---------- the narration ----------
function wrapLines(str, width, size) {
  const m = canvas(4, 4).getContext("2d"); m.font = `italic ${size}px Georgia, serif`;
  const out = []; let cur = "";
  for (const w of str.split(" ")) { const t = cur ? cur + " " + w : w; if (m.measureText(t).width > width && cur) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  return out;
}
function say(g, W, H, str, lt, col = ["#efe6d2", "#cfc4ac"]) { // typed, line by line, on a dark band
  const V = H > W, size = V ? 10 : 11, lines = wrapLines(str, W * 0.86, size), n = Math.floor(Math.max(0, lt - 0.3) * 34);
  const y0 = H * (V ? 0.5 : 0.78) - (lines.length - 1) * size * 0.75;
  g.save(); g.globalAlpha = 0.55; g.fillStyle = "#05030a"; g.fillRect(0, y0 - size * 1.2, W, lines.length * size * 1.5 + size * 0.9); g.restore();
  let used = 0;
  lines.forEach((ln, i) => { const shown = ln.slice(0, Math.max(0, n - used)); used += ln.length + 1; if (shown) text(g, shown, W / 2, y0 + i * size * 1.5, size, { col, weight: "italic" }); });
}
// a memory that won't hold still: two versions, one over the other, trading places
const doubt = (t, rate = 9) => rnd(Math.floor(t * rate), 400) < 0.35;
function grain(g, W, H, t, a = 0.08) { for (let i = 0; i < 160; i++) { g.fillStyle = rnd(i, Math.floor(t * 24)) < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.6})`; g.fillRect(Math.floor(rnd(i, Math.floor(t * 24) + 9) * W), Math.floor(rnd(i, Math.floor(t * 24) + 19) * H), 1, 1); } }
function sepia(g, W, H, a = 0.4) { g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = a; g.fillStyle = "#c8a878"; g.fillRect(0, 0, W, H); g.restore(); }

// ---------- the chapters: [seconds, narration(seed), draw(g, W, H, t, lt, k, A, seed)] ----------
const CH = {
  1: [
    [4.2, () => "I, who forget nothing, will set down how I came to the tower.", (g, W, H, t, lt) => { g.fillStyle = "#06040a"; g.fillRect(0, 0, W, H); glow(g, W / 2, H * 0.35, 60 + lt * 10, VI[3], 0.4); }],
    [5.0, () => "I was a gardener of small things, in the wood they call Brackenhollow.", (g, W, H, t, lt, k, A) => { cover(g, A.home, W, H, 0.5, 0.5, 1.1 + k * 0.05); sepia(g, W, H); draw(g, hero({ dir: "right", cast: 0.2, aim: { x: 0.6, y: 0.8 } }), W * 0.4, H * (H > W ? 0.66 : 0.95), H > W ? 3 : 2); }],
    [6.0, () => "My wife was Elowen. I buried her under the willow, and I remember the weight of every spadeful of earth. I did not put her name on the cross. I could not bring myself to.", (g, W, H, t, lt, k, A) => { cover(g, A.graves, W, H, 0.5, 0.55, 1.15); sepia(g, W, H, 0.5); graves(g, W / 2, H * (H > W ? 0.62 : 0.9), H > W ? 3.4 : 2.4, t, 0, [0, 0]); }],
    [6.6, (seed) => pick(seed, 1, ["I remember that I did not bury them deep. I remember why.", "I went back to the willow every night after, and said the words the Order forbids, to see whether anything would answer.", "I remember that I wanted them back more than I have ever wanted anything. I remember that I said so, out loud, at the graves, to no one."]),
      (g, W, H, t, lt, k, A) => { cover(g, A.graves, W, H, 0.5, 0.55, 1.2); tint(g, W, H, 0.5); const V = H > W, s = V ? 3.4 : 2.4, gy = H * (V ? 0.62 : 0.9); graves(g, W / 2, gy, s, t, doubt(t) ? 0.8 : 0.2, [0, 0]); draw(g, kneel(), W / 2, gy + 6 * s, s * 1.15); if (lt > 3) glow(g, W / 2, gy - 20 * s, 30 * s, doubt(t, 5) ? mine()[5] : VI[5], 0.5); }],
    [5.4, () => "Morvane came to the vale that autumn. They say he came to raise the dead.", (g, W, H, t, lt, k, A) => { cover(g, A.hill, W, H, 0.5, 0.5, 1.05); sepia(g, W, H, 0.3); morvane(g, W / 2, H * (H > W ? 0.66 : 0.8), H > W ? 2.4 : 1.8, t, { pose: "idle", ang: -Math.PI / 2 + 0.2, bright: 0.2, aura: 0.2 }); }],
    [7.2, (seed) => pick(seed, 2, ["I remember the light came from his castle. I also remember it rising out of the wood, from under a willow, and rolling toward the castle like a wave toward a rock.", "I remember the pulse. I remember standing in my garden when it came. I remember that my hands were warm, and that the flower I was growing turned violet."]),
      (g, W, H, t, lt, k, A) => { const rev = doubt(t, 3); cover(g, rev ? A.home : A.graveyard, W, H, 0.5, 0.5, 1.1); tint(g, W, H, 0.4); const ox = rev ? W * 0.3 : W * 0.75, oy = H * 0.4, e = (lt % 2.4) / 2.4; ring(g, ox, oy, e * W * 1.3, e * W * 0.4, 3, rev ? mine()[6] : VI[6], 1 - e); glow(g, ox, oy, 30, rev ? mine()[5] : VI[5], 0.6); }],
    [6.6, () => "I climb his tower to end him. That is my reason. I have carried it all the way up, like a stone held under the tongue.", (g, W, H, t, lt, k, A) => { cover(g, A.road, W, H, 0.5, 0.5, 1.15 - k * 0.08); draw(g, hero({ dir: "up", walk: t * 9 }), W / 2, H * (H > W ? 0.7 : 1), H > W ? 3 : 2.4); }],
    [5.4, (seed) => pick(seed, 3, ["“Turn back, gardener. What climbs behind you is wearing your face.”", "“I know why you have come. Do you?”", "“Ask the willow who woke them. It was there.”"]),
      (g, W, H, t, lt) => { g.fillStyle = "#07040c"; g.fillRect(0, 0, W, H); if (PAINTED.face) { g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; cover(g, PAINTED.face, W, H, 0.5, 0.3, 1.1 + lt * 0.03); g.restore(); return; } glow(g, W / 2, H / 2, H, VI[2], 0.6); const s = H > W ? 8 : 7; draw(g, violet(archmageFace()), W / 2, H * 0.42 + 44 * s, s); }, ["#d8b8ff", "#a95bff"]],
    [4.6, () => "I remember everything. I am almost certain of it.", (g, W, H, t, lt) => { g.fillStyle = "#06040a"; g.fillRect(0, 0, W, H); if (lt > 2.6) text(g, "THE TOWER REMEMBERS", W / 2, H * 0.3, 11, { spacing: 3, col: [VI[6], VI[4]], alpha: clamp((lt - 2.6) * 2) }); }],
  ],
  2: [
    [5.6, () => "Here I must correct something I set down earlier, though I remember writing it, and I remember that it was true.", (g, W, H, t, lt, k, A) => { cover(g, A.graveyard, W, H, 0.4, 0.5, 1.1); sepia(g, W, H, 0.35); grain(g, W, H, t); }],
    [6.6, () => "The villagers did not climb the hill to fight Morvane. They were running past him. They were running from the wood.", (g, W, H, t, lt, k, A) => {
      cover(g, A.hill, W, H, 0.5, 0.6, 1.0); tint(g, W, H, 0.3); const V = H > W, gy = H * (V ? 0.66 : 0.86);
      glow(g, -W * 0.1, gy - 40, W * 0.6, mine()[4], 0.5); // something bright, behind them, the colour of your magic
      morvane(g, W * 0.62, H * (V ? 0.5 : 0.62), V ? 2 : 1.5, t, { pose: "cast", ang: -0.4, bright: 0.8, aura: 0.6 });
      for (let i = 0; i < 6; i++) { const x = ((lt * (60 + i * 9) + i * 40) % (W * 1.2)) - W * 0.1; draw(g, fighterSprite(i % 3, Math.floor(t * 10 + i) % 4), x, gy + (i % 2) * 6, V ? 2 : 1.5, false); }
    }],
    [7.0, (seed) => pick(seed, 4, ["The dead in the graveyard had eyes the colour of my own magic. I have always remembered them as violet. I remember them both ways now, one over the other, like two letters written on the same page.", "When the skeletons rose, they turned to face the wood, not the castle. They were waiting for someone. I knew where to stand."]),
      (g, W, H, t, lt, k, A) => { cover(g, A.graveyard, W, H, 0.45, 0.55, 1.2); tint(g, W, H, 0.6); const both = doubt(t, 6), V = H > W; for (let i = 0; i < 5; i++) { const x = W * (0.15 + i * 0.18), y = H * (V ? 0.62 : 0.86); const sk = both ? skeletonSprite(i % 4, "walk") : violet(skeletonSprite(i % 4, "walk")); draw(g, sk, x, y, V ? 2 : 1.5); glow(g, x, y - 24 * (V ? 2 : 1.5), 4, both ? mine()[6] : VI[6], 1); } }],
    [6.4, () => "Morvane went to the willow before I did. He laid a flower on the grave. I have told you he was mad. I remember him weeping.", (g, W, H, t, lt, k, A) => { cover(g, A.graves, W, H, 0.5, 0.55, 1.2); sepia(g, W, H, 0.4); const V = H > W, s = V ? 3.4 : 2.4, gy = H * (V ? 0.62 : 0.9); graves(g, W / 2, gy, s, t, 0, [0, 0]); morvane(g, W * 0.72, gy + 4, V ? 2.4 : 1.8, t, { pose: "kneel", ang: -Math.PI / 2 + 0.3, bright: 0.1, aura: 0, flip: true }); }],
    [6.8, (seed) => pick(seed, 5, ["The thing I broke under the willow, the first night: it went down in one blow. I have thought since about why it was so easy. She never would hurt me. Not even then.", "There was a flower in the bones. I had planted it that morning, on her grave. It was Elowen. It was always Elowen, and I hit her as hard as I have ever hit anything."]),
      (g, W, H, t, lt) => { g.fillStyle = "#08060c"; g.fillRect(0, 0, W, H); glow(g, W / 2, H * 0.4, H * 0.5, "#fff3d6", 0.25); const s = H > W ? 6 : 5; draw(g, elowen("walk", 0, true), W / 2, H * 0.42 + 43 * s, s); }],
    [7.2, () => "I go on climbing. Either I am going up to kill the man who woke the dead, or he is waiting at the top for the man who did. The stairs are the same, either way.", (g, W, H, t, lt, k, A) => { cover(g, A.road, W, H, 0.5, 0.45, 1.25 - k * 0.1); tint(g, W, H, 0.3); const s = H > W ? 3 : 2.4; draw(g, doubt(t, 2) ? silhouette(hero({ dir: "up", walk: t * 9 }), "#0a0610") : hero({ dir: "up", walk: t * 9 }), W / 2, H * (H > W ? 0.7 : 1), s); }],
    [5.0, () => "I remember everything.", (g, W, H, t, lt) => { g.fillStyle = "#06040a"; g.fillRect(0, 0, W, H); if (lt > 2.4) { const k2 = clamp((lt - 2.4) / 2); text(g, k2 > 0.5 ? "I REMEMBER EVERYTHING" : "I REMEMBER", W / 2, H * 0.3, 11, { spacing: 2, col: [mine()[6], VI[6]], alpha: 1 - k2 * 0.3 }); } }],
  ],
};
function archmageFace() { return morvaneFaceCanvas ||= (() => { const c = canvas(48, 64), g = c.getContext("2d"); morvane(g, 24, 64, 1, 0, { pose: "idle", aura: 0, bright: 0.1 }); return c; })(); }
let morvaneFaceCanvas = null;

export const memoryLength = (ch) => CH[ch].reduce((a, [d]) => a + d, 0);
export function createMemoryCut(W, H, A, ch = 1, seed = 7) {
  let t0 = 0;
  const shots = CH[ch].map(([dur, words, drawFn, col]) => {
    const a = t0; t0 += dur;
    return [a, t0, (g, W2, H2, t, lt, k, AA) => {
      drawFn(g, W2, H2, t, lt, k, AA, seed);
      grain(g, W2, H2, t, 0.05);
      // fade through black between memories
      const fade = clamp(1 - Math.min(lt, dur - lt) / 0.45);
      if (fade > 0) { g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, W2, H2); }
      say(g, W2, H2, words(seed), lt, col);
    }];
  });
  return makeFilm({ duration: t0, shots, hits: {}, impacts: [], palette: VI }, W, H, A);
}
export async function loadMemoryAssets(base = "", vertical = false) {
  const [h, v] = await Promise.all([loadArt(`${base}art/hero/`, ["home", "graves", "road"], vertical), loadArt(`${base}art/villain/`, ["graveyard", "hill"], vertical)]);
  await loadMorvaneArt(base); await loadHeroRig(`${base}art/hero-rig/`);
  return { ...h, ...v };
}
// the sound: the music-box tune from the wood, slowed and out of tune, over a low drone and a heartbeat
export function scheduleMemoryAudio(ac, out, at = 0, from = 0, ch = 1) {
  const x = synth(ac, out, at, from, 0.5), len = memoryLength(ch);
  x.pad(0, len, [x.hz(38), x.hz(45)], 0.03, 500, "triangle");
  const tune = [72, 76, 79, 76, 77, 74, 71, 74];
  for (let i = 0; i * 1.1 < len - 2; i++) { const m = tune[i % tune.length] - (ch === 2 ? 1 : 0); x.pluck(0.6 + i * 1.1, m + (i % 5 === 3 ? 0.4 : 0), 0.06, 2.2); }
  for (let t = 1; t < len; t += 1.6) { x.tone(t, 0.18, "sine", 70, 40, 0.3); x.tone(t + 0.25, 0.15, "sine", 65, 38, 0.2); }
  let tt = 0;
  for (const [d] of CH[ch]) { x.noise(tt + d - 0.5, 0.6, "bandpass", 800, 3000, 0.05, 2); tt += d; } // a breath between memories
}
