// A screenshot tour of the whole game: the road, the castle rooms, every designed floor of the tower, and a fight.
// node tools/tour.mjs [outdir]    (needs `node serve.mjs 8091` running)
// FLOORS=1,4,7 picks floors · GPU=0 forces software rendering · W=1600 H=900 window size
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");

const out = process.argv[2] || "screenshots/tour";
mkdirSync(out, { recursive: true });
const W = +process.env.W || 1600, H = +process.env.H || 900;
const gpu = process.env.GPU !== "0";
const args = gpu ? ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: [...args, "--autoplay-policy=no-user-gesture-required"], defaultViewport: { width: W, height: H } });
const pg = await b.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push("pageerror " + e.message));
pg.on("console", (m) => m.type() === "error" && errs.push("console " + m.text()));
pg.on("response", (r) => r.status() >= 400 && errs.push(r.status() + " " + r.url()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => { await pg.screenshot({ path: `${out}/${name}.png` }); console.log("wrote", `${out}/${name}.png`); };
const ev = (fn, ...a) => pg.evaluate(fn, ...a);

await pg.goto("http://localhost:8091/game.html");
await ev(() => { (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")); });
await pg.goto("http://localhost:8091/game.html?" + Date.now());
await sleep(3500);
await shot("00-title");
await pg.keyboard.press("Enter"); await sleep(2500);
const fps = await ev(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); }));
console.log("fps", fps, gpu ? "(gpu)" : "(swiftshader)");
const safe = () => ev(() => { const { s } = window.dc(); globalThis.__noHurt = true; s.p.inv = 0; s.p.hp = s.p.maxHp; }); // (not inv: the wizard blinks while invulnerable)
await safe();
await shot("01-road");
const pick = (process.env.FLOORS || "").split(",").filter(Boolean).map(Number);
const want = (n) => !pick.length || pick.includes(n);

if (want(1)) {
  // a few rooms of the castle: stand at each spawn, light it, look
  const rooms = await ev(() => window.dc().s.rooms.map((r, i) => [i, r.name, !!r.outdoor]));
  console.log(rooms.map((r) => r.join(":")).join(" | "));
  for (const [i, name, outdoor] of rooms) {
    await ev((i) => { const d = window.dc(), r = d.s.rooms[i]; d.s.p.x = r.spawn[0]; d.s.p.y = r.spawn[1]; d.s.p.h = r.spawnH || 0; d.s.p.face = -Math.PI / 2; for (const t of d.s.torches || []) if (t.room === i) t.lit = true; }, i);
    await sleep(2500);
    await shot(`f1-room${String(i).padStart(2, "0")}-${name.replace(/\W+/g, "_")}`);
  }
}
for (let n = 2; n <= 17; n++) { // (the designed ladder is 16 floors, then rolled)
  if (!want(n)) continue;
  await ev((n) => { const d = window.dc(); d.once.add("memory1"); d.once.add("memory2"); d.jumpFloor(n); }, n);
  await sleep(3500); await safe();
  await shot(`f${String(n).padStart(2, "0")}-a`);
  // walk a little (hold right/up) for a second view
  await pg.keyboard.down("ArrowUp"); await sleep(1200); await pg.keyboard.up("ArrowUp");
  await sleep(500);
  await shot(`f${String(n).padStart(2, "0")}-b`);
}
console.log("fps", fps);
console.log(errs.slice(0, 20).join("\n"));
await b.close();
