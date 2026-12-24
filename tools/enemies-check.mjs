// The cinder, the mourner and the shade, played by a script on a castle floor: fire feeds the cinder and the staff goes
// through it, cold hurts it and a frozen one breaks; the mourner's keen hurts through anything unless Ice Armor takes it
// (then she freezes); the shade can't be touched in the dark and can be in light. Screenshots of each.
// node tools/enemies-check.mjs   (needs the server)   ONLY=cinder,mourner,shade picks; screenshots in screenshots/enemies3
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/enemies3"; mkdirSync(out, { recursive: true });
const only = (process.env.ONLY || "cinder,mourner,shade").split(",");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new",
  args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"], defaultViewport: { width: 1600, height: 900 } });
const pg = await b.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push("pageerror " + e.message));
pg.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errs.push("console " + m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html");
await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now());
await sleep(2500);
await pg.keyboard.press("Enter"); await sleep(1200);
await pg.addStyleTag({ content: "#toast,.toast,#banner,#narr{opacity:0!important}" });
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); console.log(ok ? "ok  " : "FAIL", what); };
const ev = (fn, arg) => pg.evaluate(fn, arg);
const shot = (name) => pg.screenshot({ path: `${out}/${name}.png` });
const press = async (key, n = 1, gap = 450) => { for (let i = 0; i < n; i++) { await pg.keyboard.press(key); await sleep(gap); } };

await ev(() => window.dc().jumpFloor(2)); await sleep(3000);
// one of `type` in the room you arrive in, a step in front of you, facing you; lit or dark as asked
const put = (type, opts = {}) => ev(([type, opts]) => {
  const s = window.dc().s, p = s.p, r = s.rooms[0];
  globalThis.__still = opts.still !== false; globalThis.__noHurt = opts.hurt === false ? false : true;
  for (const e of s.enemies) if (!e.test) { e.alive = false; e.state = "dead"; }
  for (const e of s.enemies) if (e.test && e.type !== type) { e.alive = false; e.state = "dead"; }
  let k = s.enemies.find((e) => e.test && e.type === type);
  const hp = { cinder: 5, mourner: 4, shade: 4 }[type];
  if (!k) { k = { type, test: true, x: 0, y: 0, hx: 0, hy: 0, h: 0, hp, maxHp: hp, spd: 1, dmg: 1, tier: 0, r: 0.3, alive: true, state: "walk", st: 0, hurt: 0, kx: 0, ky: 0, t: 0, hit: -1, aggro: true, cd: 0, face: 1 }; s.enemies.push(k); }
  const cx = (r.x0 + r.x1 + 1) / 2, cy = (r.y0 + r.y1 + 1) / 2; let dist = opts.dist ?? 1.1;
  while (dist > 1.1 && !".ry".includes(s.m.cells[Math.floor(cy + 0.55 - dist)]?.[Math.floor(cx)] ?? "#")) dist -= 0.5; // (not into the wall, in a small room)
  Object.assign(k, { x: cx, y: cy + 0.55 - dist, hx: cx, hy: cy + 0.55 - dist, alive: true, hp, maxHp: hp, state: "walk", st: 0, lift: 0, liftH: 0, frozen: 0, stun: 0, burn: 0, hurt: 0, kx: 0, ky: 0, cd: opts.cd ?? 0, mvx: 0, mvy: 0, aggro: true });
  Object.assign(p, { x: cx, y: cy + 0.55, h: 0, face: -Math.PI / 2, kx: 0, ky: 0, melee: 0, cast: 0, mana: 30, maxMana: 30, blade: null, inv: 0, ward: 0, wardT: 0, torch: false, cloakT: 0, hp: 5, maxHp: 5 });
  for (const el of ["fire", "ice", "lightning", "levitate"]) if (!p.elements.includes(el)) p.elements.push(el);
  s.lit.clear(); if (opts.lit) for (const t of s.m.torches) s.lit.add(`${t.x},${t.y}`);
  if (opts.byTorch) { // right in front of a lit torch, you a step further out, facing it
    for (const t of s.m.torches) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const c = s.m.cells[t.y + dy * 2]?.[t.x + dx * 2], c1 = s.m.cells[t.y + dy]?.[t.x + dx];
      if (!".ry".includes(c1 ?? "#") || !".ry".includes(c ?? "#") || !c || !c1) continue;
      k.x = k.hx = t.x + dx + 0.5; k.y = k.hy = t.y + dy + 0.5; p.x = k.x + dx * 1.1; p.y = k.y + dy * 1.1; p.face = Math.atan2(-dy, -dx);
      return k.hp;
    }
  }
  return k.hp;
}, [type, opts]);
const st = (type) => ev((type) => { const k = window.dc().s.enemies.find((e) => e.test && e.type === type); return { hp: k.hp, alive: k.alive, frozen: k.frozen, state: k.state, lit: k.lit }; }, type);
const loadout = (slots) => ev((slots) => { const p = window.dc().s.p; slots.forEach(([el, shape], i) => (p.loadout[i] = { el, shape })); }, slots);

if (only.includes("cinder")) {
  await loadout([["fire", "projectile"], ["ice", "projectile"], ["ice", "self"]]);
  await put("cinder", { lit: true }); await ev(() => { const k = window.dc().s.enemies.find((e) => e.test); k.hp = 3; }); await sleep(500); await shot("cinder");
  await press("KeyK", 2, 600);
  let c = await st("cinder");
  check(c.hp > 3, `fireballs feed a cinder (3 -> ${c.hp})`);
  await put("cinder", { lit: true }); await press("KeyJ", 3, 650);
  c = await st("cinder");
  check(c.hp === 5, `the staff goes straight through it (hp ${c.hp})`);
  await put("cinder", { lit: true }); await press("KeyL", 1, 700);
  c = await st("cinder"); await shot("cinder-frozen");
  check(c.hp < 5 && c.frozen > 0, `a frost shard hurts it and freezes it (hp ${c.hp.toFixed(1)}, frozen ${c.frozen > 0})`);
  await press("KeyJ", 1, 700);
  const c2 = await st("cinder");
  check(c2.hp < c.hp - 1, `frozen, the staff breaks it (${c.hp.toFixed(1)} -> ${c2.hp.toFixed(1)})`);
  await ev(() => { const k = window.dc().s.enemies.find((e) => e.test); k.frozen = 0; }); await press("KeyL", 1, 700); await press("KeyJ", 1, 600); await press("KeyL", 1, 700); await press("KeyJ", 1, 900);
  c = await st("cinder"); await sleep(400); await shot("cinder-ash");
  check(!c.alive, `frozen and broken, it goes to ash (alive ${c.alive})`);
  // loose: it walks at you and throws its fire
  await put("cinder", { lit: true, still: false, dist: 4 }); const seen = new Set();
  for (let i = 0; i < 12; i++) { await sleep(300); seen.add((await st("cinder")).state); if (i === 3) await shot("cinder-loose"); }
  check(seen.has("wind") || seen.has("strike"), `turned loose, it throws fire (${[...seen].join(", ")})`);
}

if (only.includes("mourner")) {
  await loadout([["fire", "projectile"], ["lightning", "projectile"], ["ice", "self"]]);
  await put("mourner", { lit: true, still: false, hurt: false, dist: 4, cd: 0.2 }); await sleep(900); await shot("mourner-keen-rising");
  await sleep(1400);
  let m = await st("mourner"), hp = await ev(() => window.dc().s.p.hp);
  await shot("mourner-keen");
  check(hp < 5, `her keen hurts you through anything (hp 5 -> ${hp})`);
  await put("mourner", { lit: true, still: false, hurt: false, dist: 4, cd: 0.6 }); await press("Semicolon", 1, 300); // Ice Armor up
  const ward = await ev(() => window.dc().s.p.ward);
  await sleep(2600);
  m = await st("mourner"); hp = await ev(() => window.dc().s.p.hp);
  await shot("mourner-frozen");
  check(ward > 0 && hp === 5 && m.frozen > 0, `Ice Armor takes the keen, and she freezes (ward ${ward}, hp ${hp}, frozen ${m.frozen > 0})`);
  await put("mourner", { lit: true, dist: 1.1 }); await press("KeyJ", 4, 650);
  m = await st("mourner");
  check(!m.alive || m.hp < 2, `she's frail: the staff cuts her down (hp ${m.hp.toFixed(1)}, alive ${m.alive})`);
}

if (only.includes("shade")) {
  await loadout([["fire", "projectile"], ["ice", "projectile"], ["fire", "self"]]);
  await put("shade", { lit: false }); await sleep(600); await shot("shade-dark");
  await press("KeyJ", 3, 650);
  let sh = await st("shade");
  check(sh.hp === 4 && !sh.lit, `in the dark the staff passes through it (hp ${sh.hp}, lit ${sh.lit})`);
  await put("shade", { lit: false }); await ev(() => { window.dc().s.p.torch = true; }); await sleep(500); await shot("shade-lit");
  await press("KeyJ", 2, 650);
  sh = await st("shade");
  check(sh.hp < 4 && sh.lit, `with a flame held on your staff, it's solid and hurts (hp ${sh.hp}, lit ${sh.lit})`);
  await put("shade", { lit: true, byTorch: true }); await sleep(300); await shot("shade-torch"); await press("KeyJ", 2, 650);
  sh = await st("shade");
  check(sh.hp < 4 && sh.lit, `by a lit torch, too (hp ${sh.hp})`);
  // loose in the dark, coming for you: a picture of what you see
  await put("shade", { lit: false, still: false, dist: 3.5 }); await sleep(900); await shot("shade-coming");
}
console.log(errs.slice(0, 10).join("\n") || "no page errors");
await b.close();
process.exit(fails.length ? 1 : 0);
