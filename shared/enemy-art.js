// The painted enemies (tools/sd_enemies.py): a skeleton with a real walk cycle, a throw and its bone heap, the
// wraith that the castle's hollows became (a tall hooded thing in rags, nothing under the hood), and the armoured
// knight (an empty suit of plate: walk, slash, overhead smash, shield charge, block, reel, and the heap it falls to). Used by every view
// that draws them; until the art has loaded (or if it's missing) the views fall back to their own drawings.
//
//   loadEnemyArt()                          start loading (cached)
//   towardYou(e, vx, vy, px, py)           is it coming at the viewer (then the facing-you frames)
//   skeletonKey(e, phase, front) / wraithKey(e, front) / knightKey(e, phase, front) / cinderKey / mournerKey    which frame
//   drawEnemy(g, kind, key, x, footY, hPx, face, t, opts)   draw it standing at (x, footY), hPx tall
//   enemyCanvas(kind, key, t)               a square canvas, feet at the bottom middle (the 3D views' billboards)
const ART = {}; let loading = null;
export function loadEnemyArt(base = "art/enemies/") {
  if (!loading) loading = Promise.all(["skeleton", "wraith", "knight", "cinder", "mourner"].map(async (k) => {
    try {
      const r = await fetch(base + k + ".json"); if (!r.ok) return;
      const data = await r.json(), img = new Image(); img.src = base + data.file; await img.decode();
      ART[k] = { data, img };
    } catch {}
  }));
  return loading;
}
export const enemyArt = (kind) => !!ART[kind];

const hasFrame = (kind, key) => !!ART[kind]?.data.frames[key];

// Is it coming at you? The viewer is at (vx, vy) on the map (the camera, or for the side view a point straight south);
// it counts when it's heading within ~50 degrees of straight at the viewer, or, standing still to attack, when the one
// it's attacking (px, py) is that way. A little hysteresis so it doesn't flicker between front and side on the turn.
export function towardYou(e, vx, vy, px = vx, py = vy) {
  const tx = vx - e.x, ty = vy - e.y, td = Math.hypot(tx, ty) || 1;
  let hx = e.mvx || 0, hy = e.mvy || 0;
  const attacking = e.state === "wind" || e.state === "strike" || e.state === "charge" || e.attackT > 0 || e.throwAnim > 0;
  if (Math.hypot(hx, hy) < 0.05 || attacking) { if (!e.aggro && !attacking) return (e._front = false); hx = px - e.x; hy = py - e.y; }
  const hl = Math.hypot(hx, hy) || 1, dot = (hx * tx + hy * ty) / (hl * td);
  return (e._front = dot > (e._front ? 0.5 : 0.65));
}

// phase: 0..1 round the walk cycle; front: coming at you (towardYou), so the facing-you frames when they've loaded.
// The second painting (Dec 23) adds: rising from the heap in three steps, a flinch when struck, and standing about
// (a creak of the jaw, a sway) when it isn't going anywhere; each falls back to what the first had
export function skeletonKey(e, phase = 0, front = false) {
  const has = (k) => hasFrame("skeleton", k);
  if (e.state === "rise" && has("rise0")) { const k = 1 - (e.st || 0) / 0.7; return "rise" + (k < 0.34 ? 0 : k < 0.67 ? 1 : 2); }
  if (e.state === "bones" || (e.state === "rise" && Math.floor((e.st || 0) * 14) % 2)) return "bones";
  const f = front && has("fwalk0") ? "f" : "";
  if (e.throwAnim > 0) return f + (e.throwAnim > 0.17 ? "throw0" : "throw1");
  if (e.state === "wind") return f + "throw0";
  if (e.state === "strike") return f + "throw1";
  if (e.hurt > 0 && has(f + "hurt")) return f + "hurt";
  const still = e.mvx !== undefined && Math.hypot(e.mvx, e.mvy || 0) < 0.05; // (the 3D game tells it how it's moving)
  if (still && has(f + "idle0")) return f + "idle" + (Math.floor((e.t || 0) * 1.1) % 2);
  return f ? "fwalk" + (((Math.floor(phase * 4) % 4) + 4) % 4) : "walk" + (((Math.floor(phase * 8) % 8) + 8) % 8);
}
// The wraith drifts through four frames (its hem swinging, its hands floating) and, close to you, reaches: hands rising,
// then lunging out (near: how far it is from you, if the view knows). The first painting had one of each
export function wraithKey(e, front = false, t = e.t || 0, near = null) {
  const f = front && (hasFrame("wraith", "fdrift0") || hasFrame("wraith", "fdrift")) ? "f" : "";
  const reaching = e.state === "wind" || e.state === "strike" || e.attackT > 0 || (near !== null && near < 1.8 && e.aggro);
  if (hasFrame("wraith", f + "drift0")) {
    if (reaching) return f + (e.state === "strike" || e.attackT > 0 || (near !== null && near < 1.1) ? "reach1" : "reach0");
    return f + "drift" + (((Math.floor(t * 3.2) % 4) + 4) % 4); // (a slow sway: a little over a second round)
  }
  return f + (reaching ? "reach" : "drift");
}

// The knight: six steps of a walk side-on (four at you), and for each of its three attacks a wind-up and the blow
// itself (the charge braces behind its shield, then runs at you shield first). It raises its shield as a blow glances
// off (guardT), reels when its guard is broken or it's dropped from a Levitate, and falls to an empty heap of plate.
export function knightKey(e, phase = 0, front = false) {
  const has = (k) => hasFrame("knight", k);
  if (!e.alive || e.state === "dead") return "heap";
  const f = front && has("fwalk0") ? "f" : "";
  const k = (name) => (has(f + name) ? f + name : name);
  if (e.state === "stagger" || e.lift > 0) return k("hurt");
  if (e.state === "wind") return k(e.atk === "slash" ? "slash0" : e.atk === "smash" ? "smash0" : "block");
  if (e.state === "strike") return k(e.atk === "smash" ? "smash1" : "slash1");
  if (e.state === "charge") return k("charge");
  if (e.guardT > 0) return k("block");
  if (e.hurt > 0 && !f) return "hurt";
  const still = e.mvx !== undefined && Math.hypot(e.mvx, e.mvy || 0) < 0.05;
  if (still) return f ? "fwalk0" : "walk0";
  return f ? "fwalk" + (((Math.floor(phase * 4) % 4) + 4) % 4) : "walk" + (((Math.floor(phase * 6) % 6) + 6) % 6);
}

// The cinder: a four-step walk side-on and at you, the throw (fire gathered in its hand, then flung), a flinch, and the
// ash it leaves. The mourner: drifting (four frames), the keen (rising, then the wail), a flinch.
export function cinderKey(e, phase = 0, front = false) {
  if (!e.alive || e.state === "dead") return "ash";
  const f = front && hasFrame("cinder", "fwalk0") ? "f" : "";
  if (e.state === "wind") return f + "throw0";
  if (e.state === "strike") return f + "throw1";
  if (e.hurt > 0 || e.lift > 0) return f + "hurt";
  const still = e.mvx !== undefined && Math.hypot(e.mvx, e.mvy || 0) < 0.05;
  return f + "walk" + (still ? 0 : ((Math.floor(phase * 4) % 4) + 4) % 4);
}
export function mournerKey(e, front = false, t = e.t || 0) {
  const f = front && hasFrame("mourner", "fdrift0") ? "f" : "";
  if (e.state === "wind") return f + "wail0";
  if (e.state === "strike") return f + "wail1";
  if (e.hurt > 0) return f + "hurt";
  return f + "drift" + (((Math.floor(t * 2.6) % 4) + 4) % 4);
}

// the wraith's rags move: each band of rows sways a little more the further down it is, and it breathes in and out
function blitRippled(g, A, f, t, seed) {
  const [fx, fy, w, h, ax, ay] = f, band = 6;
  for (let y = 0; y < h; y += band) {
    const k = Math.pow(y / h, 1.6), dx = Math.sin(t * 2.6 + y * 0.035 + seed) * 10 * k + Math.sin(t * 5.1 + y * 0.09 + seed * 2) * 3 * k;
    g.drawImage(A.img, fx, fy + y, w, Math.min(band, h - y), -ax + dx, -ay + y, w, Math.min(band, h - y));
  }
}

export function drawEnemy(g, kind, key, x, footY, hPx, face = 1, t = 0, opts = {}) {
  const A = ART[kind]; if (!A) return false;
  const f = A.data.frames[key] || A.data.frames[Object.keys(A.data.frames)[0]];
  const sc = hPx / A.data.height, seed = opts.seed || 0;
  g.save(); g.translate(x, footY); g.scale(face * sc, sc);
  if (opts.filter) g.filter = opts.filter;
  if (kind === "wraith") {
    g.translate(0, -18 - Math.sin(t * 1.7 + seed) * 10); // it never touches the floor
    // the dark it trails: soft smoke behind and below
    g.save(); g.globalAlpha = 0.5 * (opts.alpha ?? 1);
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.6 + i / 6 + seed) % 1, px = -60 - ph * 160 + Math.sin(i * 3 + t) * 20, py = -60 - i * 50 + ph * 40, r = 30 + ph * 50;
      const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, `rgba(6,4,10,${0.55 * (1 - ph)})`); gr.addColorStop(1, "rgba(6,4,10,0)");
      g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
    }
    g.restore();
    g.globalAlpha = (opts.alpha ?? 1) * (0.86 + Math.sin(t * 7 + seed) * 0.08);
    // a cold pale rim, so the black rags read against a dark room (opts.rim: 0 turns it off)
    if ((opts.rim ?? 1) > 0) { g.shadowColor = `rgba(190,184,220,${0.55 * (opts.rim ?? 1)})`; g.shadowBlur = 14 / Math.max(0.2, sc); }
    blitRippled(g, A, f, t, seed);
  } else {
    const [fx, fy, w, h, ax, ay] = f;
    if (kind === "mourner") { g.shadowColor = "rgba(196,188,226,.6)"; g.shadowBlur = 12 / Math.max(0.2, sc); } // (black on black: a cold rim so she reads in a dark room)
    g.drawImage(A.img, fx, fy, w, h, -ax, -ay, w, h);
  }
  g.restore();
  return true;
}

// for the 3D views' square billboards: the frame drawn into a square, feet at the bottom middle (cached; the wraith's
// ripple makes a few frames of its own)
const canvases = new Map();
export function enemyCanvas(kind, key, t = 0) {
  const A = ART[kind]; if (!A) return null;
  const own = kind === "wraith" && A.data.look === 2 ? +(key.match(/\d$/)?.[0] ?? 0) * 2 : null; // (painted frames: each its own ripple)
  const ripple = kind === "wraith" ? (own ?? Math.floor((t * 8) % 8)) : 0, id = `${kind}:${key}:${ripple}`;
  if (canvases.has(id)) return canvases.get(id);
  const S = Math.round(A.data.height * 1.08), c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  drawEnemy(g, kind, key, S / 2, S - 2, A.data.height * (kind === "wraith" ? 0.92 : 1), 1, ripple / 8 * (Math.PI * 2 / 2.6), {});
  canvases.set(id, c);
  return c;
}
