// Close looks at the walls: a doorway's corner from a step away (is it rounded?) and along a wall (do stones stand out?).
// node tools/shot-walls2.mjs [floor]   (needs the server) -> screenshots/walls2/*.png
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
mkdirSync("screenshots/walls2", { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1600, height: 900 } });
const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html"); await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now()); await sleep(2500); await pg.keyboard.press("Enter"); await sleep(1200);
await pg.addStyleTag({ content: "#toast,.toast,#banner,#narr,.hud,.spells,#floor,.pausebtn{opacity:0!important}" });
const floor = +(process.argv[2] || 2);
if (floor !== 1) { await pg.evaluate((n) => window.dc().jumpFloor(n), floor); await sleep(2500); }
const spots = await pg.evaluate(() => {
  const s = window.dc().s, c = (x, y) => s.m.cells[y]?.[x], wall = (x, y) => "#T".includes(c(x, y) ?? "#"), open = (x, y) => ".r".includes(c(x, y) ?? "#");
  globalThis.__noHurt = true; for (const t of s.m.torches) s.lit.add(`${t.x},${t.y}`); for (const e of s.enemies) { e.alive = false; e.state = "dead"; }
  const out = [];
  for (let y = 2; y < s.m.h - 2 && out.length < 3; y++) for (let x = 2; x < s.m.w - 2 && out.length < 3; x++) {
    if (!wall(x, y)) continue;
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (open(x + dx, y) && open(x, y + dy) && open(x + dx, y + dy) && open(x + 2 * dx, y + 2 * dy) && Math.hypot(x - s.p.x, y - s.p.y) > 3) { out.push([x, y, dx, dy]); break; }
  }
  return out;
});
for (const [i, [x, y, dx, dy]] of spots.entries()) {
  await pg.evaluate(([x, y, dx, dy]) => { const s = window.dc().s; const cx = x + 0.5 + dx * 0.5, cy = y + 0.5 + dy * 0.5; s.p.x = cx + dx * 1.1; s.p.y = cy + dy * 1.1; s.p.h = 0; s.p.face = Math.atan2(-dy, -dx); }, [x, y, dx, dy]);
  await sleep(800); await pg.screenshot({ path: `screenshots/walls2/corner${i}.png` });
  // and along the wall beside it, at a slant
  await pg.evaluate(([x, y, dx, dy]) => { const s = window.dc().s; s.p.x = x + 0.5 + dx * 0.85; s.p.y = y + 0.5 + dy * 1.6; s.p.face = Math.atan2(-dy * 0.9, -dx * 0.15); }, [x, y, dx, dy]);
  await sleep(700); await pg.screenshot({ path: `screenshots/walls2/along${i}.png` });
}
// looking along a room's long wall from close to it: stones that stand proud show their sides
for (const [i, pitch] of [[0, 0], [1, 0.25]]) {
  await pg.evaluate((i) => { const s = window.dc().s, r = s.rooms.filter((r) => r.x1 - r.x0 >= 6).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0))[i % 2] || s.rooms[1];
    s.p.x = r.x0 + 0.55; s.p.y = r.y0 + 0.5; s.p.face = -0.18; }, i);
  await sleep(800); await pg.screenshot({ path: `screenshots/walls2/graze${i}.png` });
}
console.log(JSON.stringify(spots), errs.join(" | ") || "no errors");
await b.close();
