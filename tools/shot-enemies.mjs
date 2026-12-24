// The painted enemies in the game, in each of their frames: a skeleton walking (side-on and at you), standing about,
// flinching, rising from its bones and throwing; a wraith drifting (side-on and at you) and reaching. One contact sheet.
// node tools/shot-enemies.mjs   (needs the server) -> screenshots/enemies/*.png and sheet.png
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/enemies"; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1280, height: 720 } });
const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html"); await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now()); await sleep(2500); await pg.keyboard.press("Enter"); await sleep(1500);
await pg.addStyleTag({ content: "#toast,.toast,#banner,#narr,.hud,.spells,#floor,.pausebtn,#cross{opacity:0!important}" });
await pg.evaluate(() => { const d = window.dc(); d.jumpFloor(2); }); await sleep(2500);
// a lit room; one skeleton and one hollow kept, the rest gone; you stand still and look at them
await pg.evaluate(() => {
  const s = window.dc().s; globalThis.__noHurt = true; globalThis.__fpPose = { melee: 0, cast: 0 };
  const r = s.rooms.reduce((a, c) => ((c.x1 - c.x0) * (c.y1 - c.y0) > (a.x1 - a.x0) * (a.y1 - a.y0) ? c : a));
  for (const t of s.m.torches) s.lit.add(`${t.x},${t.y}`);
  s.p.x = (r.x0 + r.x1 + 1) / 2; s.p.y = r.y1 + 0.3; s.p.face = -Math.PI / 2;
  const keep = { skeleton: null, hollow: null };
  for (const e of s.enemies) { if ((e.type === "skeleton" || e.type === "hollow") && !keep[e.type]) keep[e.type] = e; else { e.alive = false; e.state = "dead"; } }
  if (!keep.skeleton) { /* make one */ }
  window.__shot = { keep, at: [s.p.x, s.p.y - 2.4] };
});
// pause the world (the views keep drawing what they're given) and hide the menu, so each pose holds for its picture
await pg.keyboard.press("Escape"); await sleep(300);
await pg.addStyleTag({ content: "#ov{display:none!important}" });
const poses = [
  ["skel-side-walk", "skeleton", { state: "walk", mv: [1, 0], aggro: true }],
  ["skel-front-walk", "skeleton", { state: "walk", mv: [0, 1], aggro: true }],
  ["skel-idle", "skeleton", { state: "walk", mv: [0, 0], aggro: false, t: 0.2 }],
  ["skel-idle2", "skeleton", { state: "walk", mv: [0, 0], aggro: false, t: 1.1 }],
  ["skel-hurt", "skeleton", { state: "walk", mv: [1, 0], aggro: true, hurt: 50 }],
  ["skel-rise0", "skeleton", { state: "rise", st: 0.62, mv: [1, 0] }],
  ["skel-rise1", "skeleton", { state: "rise", st: 0.4, mv: [1, 0] }],
  ["skel-rise2", "skeleton", { state: "rise", st: 0.16, mv: [1, 0] }],
  ["skel-bones", "skeleton", { state: "bones", st: 50, mv: [1, 0] }],
  ["skel-throw", "skeleton", { state: "wind", st: 0.4, mv: [1, 0], aggro: true }],
  ["wraith-side", "hollow", { mv: [1, 0], aggro: false }],
  ["wraith-side2", "hollow", { mv: [1, 0], aggro: false, t: 0.5 }],
  ["wraith-front", "hollow", { mv: [0, 1], aggro: false }],
  ["wraith-reach", "hollow", { mv: [0, 1], aggro: true, near: true }],
];
for (const [name, kind, o] of poses) {
  await pg.evaluate(([kind, o]) => {
    const s = window.dc().s, { keep, at } = window.__shot;
    for (const e of Object.values(keep)) if (e) { e.alive = false; e.state = "dead"; }
    const e = keep[kind]; if (!e) return;
    Object.assign(e, { alive: true, x: at[0], y: o.near ? s.p.y - 1.0 : at[1], h: 0, hx: at[0], hy: at[1], kx: 0, ky: 0, frozen: 0, stun: 0, lift: 0, liftH: 0, hurt: o.hurt || 0, aggro: !!o.aggro, cd: 99, _seen: true, _gone: 0 });
    if (o.state) e.state = o.state; if (o.st !== undefined) e.st = o.st; if (o.t !== undefined) e.t = o.t;
    e.mvx = o.mv[0]; e.mvy = o.mv[1]; e._front = undefined;
  }, [kind, o]);
  await sleep(250);
  await pg.screenshot({ path: `${out}/${name}.png`, clip: { x: 340, y: 60, width: 600, height: 600 } });
}
console.log(errs.join(" | ") || "no errors");
await b.close();
execFileSync("python", ["-c", `
import glob
from PIL import Image, ImageDraw
fs = sorted(f for f in glob.glob(r'${out}/*.png') if not f.endswith('sheet.png'))
S = 300; cols = 5; rows = (len(fs) + cols - 1) // cols
sh = Image.new('RGB', (S * cols, S * rows))
for i, f in enumerate(fs):
    im = Image.open(f).convert('RGB').resize((S, S)); ImageDraw.Draw(im).text((6, 6), f.split('\\\\')[-1][:-4], fill=(255, 255, 255)); sh.paste(im, ((i % cols) * S, (i // cols) * S))
sh.save(r'${out}/sheet.png')
`]);
console.log("sheet", `${out}/sheet.png`);
