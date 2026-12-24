// Floor 6, the stair without end: is the loop seamless, does stepping off land you, can you walk under the stair to the way out?
// node tools/stair-check.mjs   (needs the server running) -> screenshots/stair/*.png, and a pixel difference across the loop
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/stair"; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1280, height: 720 } });
const pg = await b.newPage(); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.goto("http://localhost:8091/game.html"); await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now()); await sleep(3000); await pg.keyboard.press("Enter"); await sleep(1200);
await pg.addStyleTag({ content: "#toast,.toast,#banner,#narr,.hud,.spells,#spells,.floor,.tip{opacity:0!important}" });
await pg.evaluate(() => { const d = window.dc(); d.once.add("memory1"); globalThis.__noHurt = true; d.jumpFloor(7); }); await sleep(3000); // (the stair is floor 7 on the ladder)
const st = () => pg.evaluate(() => { const s = window.dc().s; return { x: +s.p.x.toFixed(2), y: +s.p.y.toFixed(2), h: +s.p.h.toFixed(2), loops: s.loops, falling: s.p.falling, room: s.room?.name }; });
// walk up the stair for real (forward = up arrow), to see it climbs
await pg.evaluate(() => { const s = window.dc().s; s.p.x = 20; s.p.y = 70.5; s.p.h = 0; s.p.face = -Math.PI / 2; });
await pg.keyboard.down("ArrowUp"); await sleep(5000); await pg.keyboard.up("ArrowUp");
console.log("after walking up 4 s", JSON.stringify(await st()));
await pg.screenshot({ path: `${out}/1-climbing.png` });
// stand just before the loop line, then just after it
const ls = await pg.evaluate(() => window.dc().s.plan.loopStair);
const put = (y) => pg.evaluate((y) => { const d = window.dc(), s = d.s, p = s.p; p.x = 20; p.y = y; p.prevY = y; p.face = -Math.PI / 2; p.falling = false; p.vh = 0;
  const st = s.struct[`20,${Math.floor(y)}`]; const k = Math.max(0, Math.min(1, (st.edge - y) / st.cells.length)); p.h = st.kind === "block" ? st.h : st.from + (st.to - st.from) * k; }, y);
await put(ls.trigY + 0.03); await sleep(700); await pg.screenshot({ path: `${out}/2-before-loop.png` });
const before = await st();
await pg.evaluate((y) => { const p = window.dc().s.p; p.y = y; }, ls.trigY - 0.03); await sleep(700);
await pg.screenshot({ path: `${out}/3-after-loop.png` });
console.log("loop", JSON.stringify(before), "->", JSON.stringify(await st()));
// look back down the stair and to the side, after the loop
await pg.evaluate(() => { window.dc().s.p.face = Math.PI * 0.1; }); await sleep(500); await pg.screenshot({ path: `${out}/4-side.png` });
// step off the east side
await pg.evaluate(() => { const p = window.dc().s.p; p.face = 0; });
await pg.keyboard.down("ArrowUp"); await sleep(900); await pg.keyboard.up("ArrowUp");
for (let i = 0; i < 8; i++) { await sleep(300); const s = await st(); if (!s.falling && s.h < 0.1) break; }
await sleep(1200);
console.log("after stepping off", JSON.stringify(await st()));
await pg.evaluate(() => { window.dc().s.p.face = Math.PI; }); await sleep(800);
await pg.screenshot({ path: `${out}/5-landed-looking-west.png` });
// walk west under the stair toward the way out
await pg.keyboard.down("ArrowUp"); await sleep(3500); await pg.keyboard.up("ArrowUp");
console.log("after walking west", JSON.stringify(await st()), "exit", JSON.stringify(await pg.evaluate(() => window.dc().s.m.exit)));
await pg.screenshot({ path: `${out}/6-under-the-stair.png` });
console.log(errs.join("\n") || "no errors");
await b.close();
execFileSync("python", ["-c", `
from PIL import Image, ImageChops, ImageStat
a=Image.open('${out}/2-before-loop.png').convert('RGB'); b=Image.open('${out}/3-after-loop.png').convert('RGB')
print('loop pixel difference (mean of 0-255):', round(sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3,2))
import glob
fs=sorted(glob.glob('${out}/[0-9]-*.png')); W,H=640,360
sh=Image.new('RGB',(W*3,H*2))
for i,f in enumerate(fs[:6]): sh.paste(Image.open(f).convert('RGB').resize((W,H)),((i%3)*W,(i//3)*H))
sh.save('${out}/sheet.png')`], { stdio: "inherit" });
