// The narrowing's flames, seen from the side as you come up to a turning (they lean toward the way out), and the
// breathing walls at both ends of a breath. node tools/shot-draft.mjs   (needs the server)
import { createRequire } from "node:module";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1600, height: 900 } });
const pg = await b.newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html");
await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now());
await sleep(2500); await pg.keyboard.press("Enter"); await sleep(1200);
await pg.addStyleTag({ content: "#toast,.toast,#banner,#narr,.hud,.spells,#floor{opacity:0!important}" });
await pg.evaluate(() => window.dc().jumpFloor(9)); await sleep(2500);
for (let i = 0; i < 3; i++) {
  const r = await pg.evaluate((i) => {
    const s = window.dc().s; globalThis.__noHurt = true;
    const [k, [dx, dy]] = Object.entries(s.plan.torchFace)[i * 3 % Object.keys(s.plan.torchFace).length];
    const [tx, ty] = k.split(",").map(Number), jx = tx + dx, jy = ty + dy; // the turning the torch looks into
    const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ax, ay]) => ax * dx + ay * dy === 0 && s.m.cells[jy + ay]?.[jx + ax] === ".");
    const [ax, ay] = ways[0] || [-dx, -dy];
    s.p.x = jx + ax * 1.6 + 0.5; s.p.y = jy + ay * 1.6 + 0.5; s.p.face = Math.atan2(-ay, -ax) + (dx * -ay - dy * -ax > 0 ? -0.35 : 0.35);
    s.narrow.state = "done"; // (hold the walls still for the picture)
    return { k, face: [dx, dy], lean: s.plan.draft[`${k},${dx},${dy}`] };
  }, i);
  await sleep(900); await pg.screenshot({ path: `screenshots/floors/draft-${i}.png` }); console.log("draft", i, JSON.stringify(r));
}
await pg.evaluate(() => window.dc().jumpFloor(14)); await sleep(2500);
await pg.evaluate(() => { globalThis.__noHurt = true; const s = window.dc().s; for (const e of s.enemies) { e.alive = false; e.state = "dead"; } const r = s.rooms.reduce((a, c) => ((c.x1 - c.x0) * (c.y1 - c.y0) > (a.x1 - a.x0) * (a.y1 - a.y0) ? c : a)); s.p.x = r.spawn[0]; s.p.y = r.y1 + 0.5; s.p.face = -Math.PI / 2; for (const t of s.m.torches) s.lit.add(`${t.x},${t.y}`); });
await sleep(800);
// wait for the walls to be drawn back, then swollen in
const breath = () => pg.evaluate(() => { const d = window.dc(), s = d.s, b = s.plan.breathe, T = performance.now(); return b; });
for (const [name, want] of [["breathe-out", 0.02], ["breathe-in", 0.98]]) {
  for (let t = 0; t < 80; t++) { const v = await pg.evaluate(() => { const s = window.dc().s, b = s.plan.breathe, el = document.querySelector("#levbar"); return window.__breathV ?? null; }); if (v === null) break; await sleep(50); }
  await sleep(name === "breathe-out" ? 0 : 3200); await pg.screenshot({ path: `screenshots/floors/${name}.png` }); console.log(name);
}
await b.close();
