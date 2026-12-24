// The armoured knight, the blade spells and the drowned floor's kraken, played by a script on floor 4 (the sunken
// floor): fireballs and the staff glance off the knight's front, the staff hurts it from behind, Lift leaves it
// helpless for double, a Storm Sword breaks its guard and cuts it down to a heap; then the cistern: the fight starts on
// the walkway, the arms rise and slam, the head surfaces and takes extra, it dies, and the stairs it sealed let you on.
// node tools/knight-check.mjs   (needs the server)   ONLY=knight,kraken picks; screenshots in screenshots/knight
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/knight"; mkdirSync(out, { recursive: true });
const only = (process.env.ONLY || "knight,kraken").split(",");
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

await ev(() => window.dc().jumpFloor(4)); await sleep(3000);
const fl = await ev(() => { const s = window.dc().s; return { floor: s.floor, water: !!s.plan.water, kraken: !!s.bossRef && s.bossRef.type === "kraken", cistern: !!s.rooms.find((r) => r.boss === "kraken"), wet: s.m.cells.flat().filter((c) => c === "y").length }; });
check(fl.floor === 4 && fl.water && fl.kraken && fl.cistern && fl.wet > 40, `floor 4 is the drowned floor (water ${fl.water}, kraken ${fl.kraken}, ${fl.wet} wet cells)`);
await shot("arrive");

if (only.includes("knight")) {
  // a knight in the room you arrive in, a step in front of you, facing you
  const K = async (setup) => ev((setup) => {
    const s = window.dc().s, p = s.p, r = s.rooms[0];
    globalThis.__still = true; globalThis.__noHurt = true;
    for (const e of s.enemies) if (e.type !== "kraken" && !e.test) { e.alive = false; e.state = "dead"; }
    let k = s.enemies.find((e) => e.test);
    if (!k) { k = { type: "knight", test: true, x: 0, y: 0, hx: 0, hy: 0, h: 0, hp: 13, maxHp: 13, spd: 1, dmg: 1, tier: 0, r: 0.34, alive: true, state: "walk", st: 0, hurt: 0, kx: 0, ky: 0, t: 0, hit: -1, aggro: true, cd: 0, face: 1, fx: 0, fy: 1, guardT: 0 }; s.enemies.push(k); }
    const cx = (r.x0 + r.x1 + 1) / 2, cy = (r.y0 + r.y1 + 1) / 2;
    Object.assign(k, { x: cx, y: cy - 0.6, alive: true, state: "walk", st: 0, lift: 0, liftH: 0, frozen: 0, stun: 0, burn: 0, guardT: 0, hurt: 0, kx: 0, ky: 0, fx: 0, fy: 1, mvx: 0, mvy: 0 });
    Object.assign(p, { x: cx, y: cy + 0.55, h: 0, face: -Math.PI / 2, kx: 0, ky: 0, melee: 0, cast: 0, mana: 30, maxMana: 30, blade: null, inv: 0 });
    if (setup === "behind") { p.y = cy - 1.75; p.face = Math.PI / 2; }
    for (const t of s.m.torches) s.lit.add(`${t.x},${t.y}`);
    return k.hp;
  }, setup);
  const hp = () => ev(() => window.dc().s.enemies.find((e) => e.test).hp);
  const loadout = (slots) => ev((slots) => { const p = window.dc().s.p; for (const el of ["fire", "ice", "lightning", "levitate"]) if (!p.elements.includes(el)) p.elements.push(el); slots.forEach(([el, shape], i) => (p.loadout[i] = { el, shape })); }, slots);
  await loadout([["fire", "projectile"], ["levitate", "projectile"], ["lightning", "blade"]]);

  let h0 = await K(); await sleep(400); await shot("knight-front");
  await press("KeyK", 5, 500); await sleep(500);
  let h1 = await hp();
  check(h0 - h1 > 0 && h0 - h1 < 1.2, `five fireballs to its front barely scratch it (${h0} -> ${h1.toFixed(2)})`);
  h0 = await K(); await press("KeyJ", 3, 650);
  h1 = await hp();
  check(h0 - h1 > 0 && h0 - h1 < 1.4, `three staff blows to its shield do little (${h0} -> ${h1.toFixed(2)})`);
  h0 = await K("behind"); await sleep(200); await press("KeyJ", 2, 650);
  h1 = await hp(); await shot("knight-behind");
  check(h0 - h1 > 1.8, `from behind, the staff hurts it properly (${h0} -> ${h1.toFixed(2)})`);
  h0 = await K(); await press("KeyL", 1, 500);
  const lifted = await ev(() => window.dc().s.enemies.find((e) => e.test).lift > 0);
  await sleep(300); await shot("knight-lifted");
  await press("KeyJ", 2, 650);
  h1 = await hp();
  check(lifted && h0 - h1 > 3.5, `Lift leaves it floating, helpless: the staff does double (${h0} -> ${h1.toFixed(2)})`);
  // the Storm Sword: through its guard, it reels, and it falls in a heap
  await ev(() => { globalThis.__fpPose = undefined; });
  h0 = await K(); await press("Semicolon", 1, 600);
  const blade = await ev(() => window.dc().s.p.blade?.el);
  await shot("blade-storm");
  await press("KeyJ", 1, 300);
  const st = await ev(() => { const k = window.dc().s.enemies.find((e) => e.test); return { hp: k.hp, state: k.state }; });
  check(blade === "lightning" && h0 - st.hp > 4 && st.state === "stagger", `a Storm Sword breaks its guard and cuts deep (${blade}: ${h0} -> ${st.hp.toFixed(2)}, ${st.state})`);
  await press("KeyJ", 4, 650);
  const dead = await ev(() => { const k = window.dc().s.enemies.find((e) => e.test); return { alive: k.alive, hp: k.hp }; });
  await sleep(400); await shot("knight-heap");
  check(!dead.alive, `cut down to an empty heap of plate (hp ${dead.hp.toFixed(2)})`);
  // the other blades come and go
  for (const el of ["fire", "ice", "levitate"]) {
    await loadout([["fire", "projectile"], ["levitate", "projectile"], [el, "blade"]]);
    await ev(() => { window.dc().s.p.blade = null; window.dc().s.p.mana = 30; }); await press("Semicolon", 1, 700);
    await shot(`blade-${el}`);
  }
  const fade = await ev(async () => { const p = window.dc().s.p; p.blade.t = 0.3; await new Promise((r) => setTimeout(r, 700)); return p.blade; });
  check(fade === null, "the blade runs out and it's a staff again");
  // and let one loose: it walks at you, swings, smashes, charges (screens over a few seconds)
  await K(); await ev(() => { const s = window.dc().s, k = s.enemies.find((e) => e.test), r = s.rooms[0], cy = (r.y0 + r.y1 + 1) / 2; globalThis.__still = false; k.hp = k.maxHp = 13; k.y = cy - 1.3; s.p.y = cy + 1.3; }); // (both inside the room, whatever its size)
  const seen = new Set();
  for (let i = 0; i < 16; i++) { await sleep(250); seen.add(await ev(() => { const k = window.dc().s.enemies.find((e) => e.test); return k.state + (k.atk ? ":" + k.atk : ""); })); if (i % 4 === 1) await shot(`knight-loose-${i}`); }
  check([...seen].some((x) => x.startsWith("wind") || x.startsWith("strike") || x.startsWith("charge")), `turned loose, it attacks (${[...seen].join(", ")})`);
  await ev(() => { const k = window.dc().s.enemies.find((e) => e.test); k.alive = false; k.state = "dead"; globalThis.__still = false; });
}

if (only.includes("kraken")) {
  const C = await ev(() => { const s = window.dc().s, r = s.rooms.find((r) => r.boss === "kraken"); globalThis.__noHurt = true; globalThis.__still = false; s.p.hp = s.p.maxHp; s.p.mana = s.p.maxMana = 30; s.p.blade = null;
    for (const e of s.enemies) if (e.type !== "kraken") { e.alive = false; e.state = "dead"; }
    return { r, k: s.plan.kraken, exit: s.m.exit }; });
  const [sx, sy] = C.r.spawn, [px0, py0, px1, py1] = C.k.pool;
  // stand on the walkway where you come in, looking at the water
  await ev(([x, y, cx, cy]) => { const p = window.dc().s.p; Object.assign(p, { x, y, h: 0, face: Math.atan2(cy - y, cx - x), kx: 0, ky: 0 }); }, [sx, sy, (px0 + px1 + 1) / 2, (py0 + py1 + 1) / 2]);
  await sleep(1200); await shot("cistern-dark");
  check(await ev(() => window.dc().s.boss === "idle"), "on the outer walkway, the water is still");
  // a step in, to the pool's edge: it wakes
  await ev(([x, y, cx, cy]) => { const p = window.dc().s.p; const dx = Math.sign(Math.round(cx - x)) * (Math.abs(cx - x) > Math.abs(cy - y) ? 1 : 0), dy = Math.sign(Math.round(cy - y)) * (Math.abs(cy - y) >= Math.abs(cx - x) ? 1 : 0); p.x += dx * 1.2; p.y += dy * 1.2; }, [sx, sy, (px0 + px1 + 1) / 2, (py0 + py1 + 1) / 2]);
  await sleep(800);
  check(await ev(() => window.dc().s.boss === "fight"), "at the pool's edge, the kraken rises: the fight begins");
  await sleep(1500); await shot("kraken-wakes");
  const states = new Set(); let slammed = false;
  for (let i = 0; i < 28; i++) { await sleep(300); const st = await ev(() => window.dc().s.bossRef.arms.map((a) => a.st)); st.forEach((x) => states.add(x)); if (st.includes("stuck") && !slammed) { slammed = true; await shot("kraken-slam"); } if (i === 6) await shot("kraken-arms"); }
  check(states.has("rise") && states.has("stuck"), `its arms rise, slam and lie on the stone (${[...states].join(", ")})`);
  // its head: after enough blows it comes up at the edge near you
  await ev(() => { const k = window.dc().s.bossRef; k.blows = 3; for (const a of k.arms) { a.st = "idle"; } k.head.st = "under"; });
  await sleep(1800);
  const head = await ev(() => { const k = window.dc().s.bossRef, p = window.dc().s.p; return { st: k.head.st, d: Math.hypot(k.head.x - p.x, k.head.y - p.y), h: k.head.h }; });
  await ev(() => { const s = window.dc().s, k = s.bossRef, p = s.p; p.face = Math.atan2(k.head.y - p.y, k.head.x - p.x); });
  await sleep(300); await shot("kraken-head");
  check(head.st === "up" || head.st === "rise", `the head surfaces near you (${head.st}, ${head.d.toFixed(1)} away)`);
  // strike it: the head takes extra
  const kh0 = await ev(() => window.dc().s.bossRef.hp);
  await ev(() => { const s = window.dc().s, k = s.bossRef, p = s.p, a = Math.atan2(p.y - k.head.y, p.x - k.head.x); p.x = k.head.x + Math.cos(a) * 1.55; p.y = k.head.y + Math.sin(a) * 1.55; p.face = a + Math.PI; });
  await press("KeyJ", 2, 600);
  const kh1 = await ev(() => window.dc().s.bossRef.hp);
  check(kh0 - kh1 >= 2.5, `two staff blows to its head hurts it badly (${kh0} -> ${kh1.toFixed(1)})`);
  // and it dies: the stairs it sealed let you go
  await ev(() => { const s = window.dc().s, k = s.bossRef; k.hp = 0.5; k.head.st = "up"; k.head.t = 3; k.head.h = 0.15; });
  await press("KeyJ", 1, 900);
  const done = await ev(() => { const s = window.dc().s; return { boss: s.boss, alive: s.bossRef.alive, items: s.items.filter((i) => !i.taken && (i.type === "heart" || i.type === "gear")).length }; });
  await sleep(1800); await shot("kraken-down");
  check(done.boss === "done" && !done.alive && done.items >= 2, `it sinks, and leaves a heart and something to wear by the stairs (${done.boss}, ${done.items} items)`);
  await ev(([x, y]) => { const p = window.dc().s.p; p.x = x + 0.5; p.y = y + 0.5; }, [C.exit.x, C.exit.y]);
  await sleep(3500);
  check(await ev(() => window.dc().s.floor === 5), "the stairs take you on, to floor 5");
}
console.log(errs.slice(0, 10).join("\n") || "no page errors");
await b.close();
process.exit(fails.length ? 1 : 0);
