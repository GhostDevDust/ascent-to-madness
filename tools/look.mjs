// Look-dev shots: the same handful of places every time, so changes to lighting, grading and art can be compared.
// node tools/look.mjs [name]   -> screenshots/look/<name>/*.png and <name>/sheet.png   (needs `node serve.mjs 8091`)
// SHOTS=road,crypt picks shots · W/H window size
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");

const name = process.argv[2] || "now";
const out = `screenshots/look/${name}`;
mkdirSync(out, { recursive: true });
const W = +process.env.W || 1600, H = +process.env.H || 900;
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new",
  args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"], defaultViewport: { width: W, height: H } });
const pg = await b.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push("pageerror " + e.message));
pg.on("console", (m) => m.type() === "error" && !m.text().includes("favicon") && errs.push("console " + m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html");
await pg.evaluate(() => { (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")); localStorage.setItem("dc-hints", "{}"); });
await pg.goto("http://localhost:8091/game.html?" + Date.now());
await sleep(3000);
await pg.keyboard.press("Enter"); await sleep(1500);
if (process.env.TILT === "0") await pg.keyboard.press("KeyT");
// quiet the HUD messages so they don't cover the shot
await pg.addStyleTag({ content: "#toast,#hintbox,.toast,#banner,#narr{opacity:0!important}" });

// each shot: a floor, where to stand, which way to face, which torches burn, and how long to settle
const SHOTS = {
  road: { floor: 1, at: "spawn" },
  crypt: { floor: 1, room: 1, lit: true },
  pillars: { floor: 1, room: 2 },
  pillarsLit: { floor: 1, room: 2, lit: true },
  library: { floor: 1, room: 3, lit: true },
  ossuary: { floor: 1, room: 4, lit: true, fight: true },
  f2: { floor: 2 },
  f4: { floor: 4 },
  f5: { floor: 5 },
  throne: { floor: 5, boss: true },
  f8: { floor: 8 },
  f10: { floor: 10 },
  f11: { floor: 11 },
  f13: { floor: 13 },
};
const pick = (process.env.SHOTS || "").split(",").filter(Boolean);
let floorNow = 1;
for (const [k, sh] of Object.entries(SHOTS)) {
  if (pick.length && !pick.includes(k)) continue;
  if (sh.floor !== floorNow) {
    await pg.evaluate((n) => { const d = window.dc(); d.once.add("memory1"); d.once.add("memory2"); d.jumpFloor(n); }, sh.floor);
    floorNow = sh.floor; await sleep(2500);
  }
  await pg.evaluate((sh) => {
    const d = window.dc(), s = d.s; s.p.inv = 0; globalThis.__noHurt = true;
    if (sh.room != null) { const r = s.rooms[sh.room]; s.p.x = r.spawn[0]; s.p.y = r.spawn[1]; s.p.h = 0; s.p.face = -Math.PI / 2;
      if (sh.lit) for (const t of s.m.torches) { const rr = s.rooms[sh.room]; if (t.x >= rr.x0 - 1 && t.x <= rr.x1 + 1 && t.y >= rr.y0 - 1 && t.y <= rr.y1 + 1) s.lit.add(`${t.x},${t.y}`); } }
    if (sh.boss) { const r = s.rooms.find((r) => r.boss === "throne"); if (r) { s.p.x = (r.x0 + r.x1 + 1) / 2; s.p.y = r.y1 - 1.5; s.p.face = -Math.PI / 2; for (const e of s.enemies) if (e.type === "archmage") { e.aggro = false; } } }
    if (sh.fight) { const e = s.enemies.find((e) => e.alive && e.type === "skeleton"); if (e) { e.x = s.p.x + 1.1; e.y = s.p.y + 0.2; e.h = 0; e.aggro = true; } }
  }, sh);
  await sleep(sh.fight ? 900 : 1800);
  if (sh.fight) { await pg.keyboard.press("Space"); await sleep(120); }
  await pg.screenshot({ path: `${out}/${k}.png` });
  console.log("shot", k);
}
console.log(errs.slice(0, 10).join("\n"));
await b.close();
// a contact sheet
execFileSync("python", ["-c", `
import glob
from PIL import Image
fs = sorted(glob.glob(r'${out}/*.png')); fs = [f for f in fs if not f.endswith('sheet.png')]
W, H = 640, 360; cols = 3; rows = (len(fs) + cols - 1) // cols
sh = Image.new('RGB', (W * cols, H * rows))
for i, f in enumerate(fs): sh.paste(Image.open(f).convert('RGB').resize((W, H)), ((i % cols) * W, (i // cols) * H))
sh.save(r'${out}/sheet.png')
`]);
console.log("sheet", `${out}/sheet.png`);
