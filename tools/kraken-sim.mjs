// a rough bot fights the kraken: dodges the rings along the walkway, strikes arms lying on the stone and the head
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.window = globalThis; globalThis.addEventListener = () => {};
// node tools/kraken-sim.mjs [staffLv] [still]   (no browser; prints a table per floor seed)
const root = new URL("..", import.meta.url).href.replace(/\/$/, "");
const G = await import(root + "/shared/game.js");
const { makeFloor } = await import(root + "/shared/madfloors.js");
const staffLv = +(process.argv[2] || 1), dodge = process.argv[3] !== "still";
const rows = [];
for (const seed of [11, 22, 33, 44, 55, 66]) {
  const L = makeFloor(4, null, null, seed), s = G.newGame(L), k = s.bossRef, C = s.rooms.find((r) => r.boss === "kraken");
  const [x0, y0] = C.spawn, cx = (C.x0 + C.x1 + 1) / 2, cy = (C.y0 + C.y1 + 1) / 2;
  const dx = Math.sign(Math.round(cx - x0)) * (Math.abs(cx - x0) > Math.abs(cy - y0) ? 1 : 0), dy = Math.sign(Math.round(cy - y0)) * (Math.abs(cy - y0) >= Math.abs(cx - x0) ? 1 : 0);
  Object.assign(s.p, { x: x0 + dx * 1.2, y: y0 + dy * 1.2, h: 0, hp: 5, maxHp: 5, staffLv });
  const counts = {}; let t = 0, dir = 1, killedAt = null, deaths = 0, nan = false;
  for (let i = 0; i < 60 * 240 && killedAt === null; i++) {
    const p = s.p, input = { mx: 0, my: 0, melee: false, slot: -1, slotDown: [false, false, false], rite: false };
    // the walkway runs across the line to the pool's centre
    const ux = cx - p.x, uy = cy - p.y, ul = Math.hypot(ux, uy) || 1, tx = -uy / ul, ty = ux / ul;
    // dodging: out of a ring along the walkway; away from the root of an arm that's coiling; aside from a gape (ink)
    const ring = (k.arms || []).find((a) => (a.st === "rise" || a.st === "slam") && Math.hypot(a.aimX - p.x, a.aimY - p.y) < 1.4);
    const coil = (k.arms || []).find((a) => (a.st === "coil" || a.st === "sweep") && Math.hypot(a.ax - p.x, a.ay - p.y) < 3.2);
    const gape = k.head?.warned && k.head.st === "up" || s.shots.some((sh) => sh.kind === "ink" && Math.hypot(sh.x - p.x, sh.y - p.y) < 2.5);
    const H = k.head;
    if (H && (H.st === "up" || H.st === "rise") && !gape && Math.hypot(H.x - p.x, H.y - p.y) > 1.7) { input.mx = (H.x - p.x) / Math.hypot(H.x - p.x, H.y - p.y); input.my = (H.y - p.y) / Math.hypot(H.x - p.x, H.y - p.y); } // (step up to the edge to reach the head)
    if (dodge && (ring || coil || gape)) {
      if (coil) dir = Math.sign((p.x - coil.ax) * tx + (p.y - coil.ay) * ty) || 1;
      else if (ring) dir = Math.sign((p.x - ring.aimX) * tx + (p.y - ring.aimY) * ty) || dir;
      input.mx = tx * dir; input.my = ty * dir;
    }
    // face the nearest thing worth hitting and swing when it's in reach
    const targets = G.hitCircles(k).filter((c) => c.head || (c.arm !== undefined && k.arms[c.arm].st === "stuck"));
    const near = targets.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    input.aim = { x: ux / ul, y: uy / ul }; // (looking at the pool unless there's something to hit)
    if (near) { input.aim = { x: near.x - p.x, y: near.y - p.y }; const l = Math.hypot(input.aim.x, input.aim.y); input.aim.x /= l; input.aim.y /= l; if (l < 1.15 * (staffLv > 1 ? 1.3 : 1) + near.r * 0.6 && p.melee <= 0 && p.cast <= 0) input.melee = true; }
    G.update(s, 1 / 60, input);
    for (const e of s.events) counts[e.type] = (counts[e.type] || 0) + 1;
    if (s.events.some((e) => e.type === "hurt")) { const why = s.events.some((e) => e.type === "inked") ? "byInk" : (k.arms || []).some((a) => a.st === "sweep") ? "bySweep" : "bySlam"; counts[why] = (counts[why] || 0) + 1; }
    for (const e of s.events) if (e.type === "hit" || e.type === "lethal") { counts.dealt = (counts.dealt || 0) + (e.dmg || 0); if (e.hh !== undefined && G.hitCircles(k).some((c) => c.head && Math.hypot(c.x - e.hx, c.y - e.hy) < 0.01)) counts.toHead = (counts.toHead || 0) + e.dmg; }
    for (const a of k.arms || []) if (![a.tx, a.ty, a.th].every(Number.isFinite)) nan = true;
    if (s.dead) { deaths++; G.respawn(s); Object.assign(s.p, { x: x0 + dx * 1.2, y: y0 + dy * 1.2 }); }
    if (!k.alive) killedAt = i / 60;
  }
  rows.push({ seed, killedAt: killedAt?.toFixed(0) ?? "-", hpLeft: Math.max(0, k.hp).toFixed(1), deaths, dealt: (counts.dealt || 0).toFixed(0), toHead: (counts.toHead || 0).toFixed(0), surfaces: counts.ksurface || 0, slams: counts.kslam || 0, sweeps: counts.kcoil || 0, recoils: counts.krecoil || 0, inked: counts.inked || 0, slamHurt: counts.bySlam || 0, sweepHurt: counts.bySweep || 0, inkHurt: counts.byInk || 0, nan });
}
console.table(rows);
