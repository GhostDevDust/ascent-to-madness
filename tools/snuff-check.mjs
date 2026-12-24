// Floor 4's Crossing: Disenchant puts torches out; with all six out the room goes black and you wake in the quiet room.
// node tools/snuff-check.mjs   (needs the server running) -> screenshots/snuff/*.png
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/snuff"; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1280, height: 720 } });
const pg = await b.newPage(); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.goto("http://localhost:8091/game.html"); await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now()); await sleep(3000); await pg.keyboard.press("Enter"); await sleep(1200);
await pg.evaluate(() => { const d = window.dc(); globalThis.__noHurt = true; d.jumpFloor(5); }); await sleep(2500); // (the Crossing is on floor 5)
const st = () => pg.evaluate(() => { const s = window.dc().s, sn = s.plan.snuff; return { x: +s.p.x.toFixed(1), y: +s.p.y.toFixed(1), room: s.room?.name, lit: sn.torches.filter((k) => s.lit.has(k)).length, dark: sn.dark, done: sn.done, black: +window.dc().post.o.black.toFixed(2) }; });
await pg.evaluate(() => { const s = window.dc().s; s.p.x = 42.5; s.p.y = 64.5; s.p.face = -Math.PI / 2; s.p.mana = s.p.maxMana; for (const e of s.enemies) if (e.x > 35 && e.x < 50 && e.y > 61 && e.y < 74) e.alive = false; });
await sleep(1500); console.log("in the crossing", JSON.stringify(await st()));
await pg.screenshot({ path: `${out}/1-lit.png` });
// a real Disenchant at the north wall: pick the rite (5) and cast (F)
await pg.evaluate(() => { const p = window.dc().s.p; p.x = 42.5; p.y = 62.6; p.face = -Math.PI / 2; });
await sleep(300); await pg.keyboard.press("Digit5"); await sleep(200); await pg.keyboard.press("KeyF"); await sleep(900);
console.log("after one Disenchant facing north", JSON.stringify(await st()));
await pg.screenshot({ path: `${out}/2-north-out.png` });
// the rest out, by hand, standing in the middle
await pg.evaluate(() => { const s = window.dc().s; s.p.x = 42.5; s.p.y = 67.5; for (const k of s.plan.snuff.torches) s.lit.delete(k); });
await sleep(500); console.log("all out", JSON.stringify(await st())); await pg.screenshot({ path: `${out}/3-black.png` });
await sleep(1800); console.log("after the dark", JSON.stringify(await st())); await pg.screenshot({ path: `${out}/4-arrived.png` });
await sleep(1500); await pg.evaluate(() => { window.dc().s.p.face = Math.PI; }); await sleep(1200);
console.log("turned round", JSON.stringify(await st())); await pg.screenshot({ path: `${out}/5-turned-round.png` });
console.log(errs.join("\n") || "no errors");
await b.close();
