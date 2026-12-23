// Combat feedback drawn over the 3D views (explore and first person): damage numbers that pop and float up off whatever
// you hit, and a thin health bar over anything you've hurt lately, with a pale "chip" that drains after the real bar
// so you can see how much a hit took. Bosses have their own bar at the top of the screen, so they get numbers only.
// Everything is positioned by projecting a world point through the camera each frame.
const TOP = { hollow: 2.05, skeleton: 1.95, spider: 0.85, slime: 0.85, bat: 0.55, gargoyle: 1.45, mirror: 2.1, dragon: 2.6, archmage: 2.3 };
const BIG = new Set(["dragon", "archmage"]);

export function createCombatFx(THREE) {
  const layer = document.createElement("div"); layer.className = "cfx"; document.body.appendChild(layer);
  const v = new THREE.Vector3();
  const nums = [];
  const bars = new Map(); // enemy -> { el, fill, chip, last, chipV, t }
  let W = innerWidth, H = innerHeight;
  addEventListener("resize", () => { W = innerWidth; H = innerHeight; });
  const topOf = (e) => (e.h || 0) + (TOP[e.type] ?? 1.6) * (e.small ? 0.6 : 1);

  // a number: val (shown rounded, at least 1), at world (x, h, y); kind: "" | "crit" | "spell" | "hurt" | "heal"
  function number(x, y, h, val, kind = "") {
    const el = document.createElement("b");
    el.className = "n " + kind;
    el.textContent = kind === "heal" ? "+" + val : kind === "hurt" ? "-" + val : String(Math.max(1, Math.round(val * 10) / 10)).replace(/\.0$/, "");
    layer.appendChild(el);
    nums.push({ el, x: x + (Math.random() - 0.5) * 0.25, y: y + (Math.random() - 0.5) * 0.25, h, t: 0, life: kind === "crit" ? 1.1 : 0.85, dx: (Math.random() - 0.5) * 0.5 });
    if (nums.length > 40) { const o = nums.shift(); o.el.remove(); }
  }
  function place(el, x, h, y, camera) {
    v.set(x, h, y).project(camera);
    if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) { el.style.display = "none"; return false; }
    el.style.display = "";
    el.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px)`;
    return true;
  }
  // flip: the first-person ceiling walk draws the world upside down
  function tick(dt, camera, s, on) {
    layer.style.display = on ? "" : "none";
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i]; n.t += dt;
      if (n.t >= n.life) { n.el.remove(); nums.splice(i, 1); continue; }
      const k = n.t / n.life, rise = 0.55 * (1 - (1 - k) * (1 - k));
      if (!on) continue;
      if (place(n.el, n.x + n.dx * k, n.h + rise, n.y, camera)) {
        const pop = n.t < 0.1 ? 1.7 - 7 * n.t : 1;
        n.el.style.transform += ` translate(-50%, -50%) scale(${pop})`;
        n.el.style.opacity = k > 0.65 ? (1 - k) / 0.35 : 1;
      }
    }
    // health bars over the hurt
    const live = new Set();
    for (const e of s.enemies) {
      if (BIG.has(e.type) || e.type === "bat") continue;
      let b = bars.get(e);
      if (!b) { if (!e.alive || e.hp >= e.maxHp) continue; b = makeBar(); bars.set(e, b); b.last = e.maxHp; b.chipV = e.maxHp; }
      live.add(e);
      const hp = e.alive && e.state !== "bones" ? Math.max(0, e.hp) : 0;
      if (hp < b.last - 1e-6) { b.t = 3; b.hold = 0.35; }
      b.last = hp;
      if ((b.hold -= dt) <= 0) b.chipV = Math.max(hp, b.chipV - dt * e.maxHp * 1.2);
      b.t -= dt;
      const show = on && b.t > 0 && (e.alive || b.chipV > 0.01) && e.state !== "hang";
      if (!show) { b.el.style.display = "none"; if (!e.alive && b.t <= 0) { b.el.remove(); bars.delete(e); } continue; }
      if (place(b.el, e.x, topOf(e) + 0.22, e.y, camera)) {
        const d = camera.position.distanceTo(v.set(e.x, topOf(e), e.y));
        b.el.style.transform += ` translate(-50%, -50%) scale(${Math.max(0.55, Math.min(1.25, 9 / d))})`;
        b.el.style.opacity = Math.min(1, b.t / 0.5);
        b.fill.style.width = (100 * hp / e.maxHp) + "%";
        b.chip.style.width = (100 * b.chipV / e.maxHp) + "%";
        b.el.classList.toggle("frozen", e.frozen > 0);
      }
    }
    for (const [e, b] of bars) if (!live.has(e)) { b.el.remove(); bars.delete(e); }
  }
  function makeBar() {
    const el = document.createElement("div"); el.className = "hb";
    const chip = document.createElement("i"); chip.className = "chip";
    const fill = document.createElement("i"); fill.className = "fill";
    el.append(chip, fill); layer.appendChild(el);
    return { el, fill, chip, t: 3, hold: 0 };
  }
  function clear() { for (const n of nums) n.el.remove(); nums.length = 0; for (const b of bars.values()) b.el.remove(); bars.clear(); }
  return { number, tick, clear };
}

export const COMBAT_FX_CSS = `
.cfx { position: fixed; inset: 0; pointer-events: none; z-index: 2; overflow: hidden; }
.cfx > * { position: absolute; left: 0; top: 0; will-change: transform; }
.cfx .n { font: 900 22px/1 "Courier New", monospace; color: #f4f0ff; letter-spacing: -.04em; white-space: nowrap;
  text-shadow: 0 0 2px #0e0a16, 2px 2px 0 #0e0a16, -2px 2px 0 #0e0a16, 2px -2px 0 #0e0a16, -2px -2px 0 #0e0a16, 0 0 12px rgba(122,100,163,.9); }
.cfx .n.spell { color: var(--spell, #39ff6a); }
.cfx .n.crit { font-size: 34px; color: #fff; text-shadow: 0 0 2px #0e0a16, 3px 3px 0 #0e0a16, -3px 3px 0 #0e0a16, 3px -3px 0 #0e0a16, -3px -3px 0 #0e0a16, 0 0 18px var(--spell, #39ff6a), 0 0 30px var(--spell, #39ff6a); }
.cfx .n.crit::after { content: "!"; }
.cfx .n.hurt { color: #ffd6e6; font-size: 26px; text-shadow: 0 0 2px #0e0a16, 2px 2px 0 #0e0a16, -2px 2px 0 #0e0a16, 2px -2px 0 #0e0a16, -2px -2px 0 #0e0a16, 0 0 14px rgba(255,80,140,.9); }
.cfx .n.heal { color: var(--spell, #39ff6a); }
.cfx .hb { width: 58px; height: 7px; background: #0e0a16; border: 1px solid #0e0a16; box-shadow: 0 0 0 1px rgba(154,134,196,.55), 0 2px 6px rgba(0,0,0,.6); }
.cfx .hb i { position: absolute; left: 0; top: 0; bottom: 0; display: block; }
.cfx .hb .chip { background: #f0e6ff; }
.cfx .hb .fill { background: linear-gradient(#c9b6ff, #7a64a3); }
.cfx .hb.frozen .fill { background: linear-gradient(#e8f6ff, #8ab4d8); }
`;
