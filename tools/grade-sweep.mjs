// try a few grades on the same shots: node tools/grade-sweep.mjs
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/look/sweep"; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1280, height: 720 } });
const pg = await b.newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html"); await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now()); await sleep(3000); await pg.keyboard.press("Enter"); await sleep(1500);
await pg.addStyleTag({ content: "#toast,#hintbox,.toast,#banner,#narr,.hud,#spells,.spells{opacity:0!important}" });
const G = JSON.parse(process.env.GRADES || '[[1,1,1,0],[1.2,1.15,1.1,1],[1.35,1.25,1.15,1],[1.5,1.3,1.05,1]]');
const spots = [["crypt", 1, true], ["pillars", 2, false], ["ossuary", 4, true]];
for (const [nm, room, lit] of spots) {
  await pg.evaluate((room, lit) => { const s = window.dc().s, r = s.rooms[room]; s.p.x = r.spawn[0]; s.p.y = r.spawn[1]; s.p.inv = 999; s.p.face = -Math.PI / 2;
    if (lit) for (const t of s.m.torches) if (t.x >= r.x0 - 1 && t.x <= r.x1 + 1 && t.y >= r.y0 - 1 && t.y <= r.y1 + 1) s.lit.add(`${t.x},${t.y}`); }, room, lit);
  await sleep(1500);
  for (let i = 0; i < G.length; i++) { await pg.evaluate((g) => { window.dc().post.o.grade = g; }, G[i]); await sleep(150); await pg.screenshot({ path: `${out}/${nm}-${i}.png` }); }
}
await b.close();
execFileSync("python", ["-c", `
from PIL import Image
import glob
rows=['crypt','pillars','ossuary']; n=${G.length}
W,H=640,360
sh=Image.new('RGB',(W*n,H*len(rows)))
for r,nm in enumerate(rows):
  for i in range(n): sh.paste(Image.open(f'${out}/{nm}-{i}.png').convert('RGB').resize((W,H)),(i*W,r*H))
sh.save('${out}/sheet.png')`]);
