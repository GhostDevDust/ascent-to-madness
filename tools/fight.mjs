// Combat check: put a monster in front of the wizard and hit it, shooting a short burst of frames.
// node tools/fight.mjs [out]   ENEMY=skeleton|hollow|slime|spider  VIEW=hd|fp  ACT=staff|fire
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = process.argv[2] || "screenshots/fight"; mkdirSync(out, { recursive: true });
const ENEMY = process.env.ENEMY || "skeleton", VIEW = process.env.VIEW || "hd", ACT = process.env.ACT || "staff";
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1280, height: 720 } });
const pg = await b.newPage(); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.goto("http://localhost:8091/game.html"); await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now()); await sleep(3000); await pg.keyboard.press("Enter"); await sleep(1200);
await pg.addStyleTag({ content: "#toast,.toast,#banner,#narr{opacity:0!important}" });
if (VIEW === "fp") { await pg.evaluate(() => { const d = window.dc(); d.once.add("memory1"); d.jumpFloor(2); }); await sleep(2500); }
await pg.evaluate((ENEMY) => {
  const d = window.dc(), s = d.s, p = s.p; globalThis.__noHurt = true;
  const r = s.rooms.find((r) => r.name === "The Ossuary") || s.rooms[0];
  p.x = r.spawn[0] + 2; p.y = r.spawn[1] + 1.5; p.h = 0; p.face = 0; p.hp = p.maxHp; p.mana = p.maxMana;
  for (const t of s.m.torches) if (Math.hypot(t.x - p.x, t.y - p.y) < 9) s.lit.add(`${t.x},${t.y}`);
  let e = s.enemies.find((e) => e.alive && e.type === ENEMY);
  if (!e) { e = { ...s.enemies.find((e) => e.alive) }; }
  for (const o of s.enemies) if (o !== e && o.type !== "dragon") { o.x = 0; o.y = 0; o.alive = false; }
  e.x = e.hx = p.x + 1.0; e.y = e.hy = p.y; e.h = 0; e.hh = 0; e.aggro = false; e.state = ENEMY === "spider" ? "walk" : e.state === "hang" ? "walk" : e.state; e.cd = 9; e.st = 0;
  window.__target = e;
}, ENEMY);
await sleep(1500);
await pg.screenshot({ path: `${out}/0-before.png` });
const key = ACT === "fire" ? "KeyK" : "Space";
for (let hit = 0; hit < 3; hit++) {
  await pg.keyboard.down(key); await sleep(40); await pg.keyboard.up(key);
  for (const ms of [60, 140, 320]) { await sleep(ms === 60 ? 60 : ms - (ms === 140 ? 60 : 140)); await pg.screenshot({ path: `${out}/${hit + 1}-${ms}.png` }); }
  console.log(JSON.stringify(await pg.evaluate(() => { const e = window.__target; return { hp: e.hp, alive: e.alive, state: e.state }; })));
  await sleep(500);
}
console.log(errs.join("\n"));
await b.close();
execFileSync("python", ["-c", `
from PIL import Image
import glob
fs=sorted(glob.glob('${out}/[0-9]-*.png')); W,H=640,360; cols=4; rows=(len(fs)+cols-1)//cols
sh=Image.new('RGB',(W*cols,H*rows))
for i,f in enumerate(fs): sh.paste(Image.open(f).convert('RGB').resize((W,H)),((i%cols)*W,(i//cols)*H))
sh.save('${out}/sheet.png')`]);
