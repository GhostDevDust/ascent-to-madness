// The story's chapters, in the game: each plays where the ladder says (arriving on 2, 5, 12, 13, 16; and when Morvane
// falls, before the victory page), shows its painted panels with words, and Esc gives you the game back. Screenshots of
// each chapter mid-panel. node tools/story-check.mjs   (needs the server)   -> screenshots/story-game/
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/story-game"; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new",
  args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"], defaultViewport: { width: 1600, height: 900 } });
const pg = await b.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push("pageerror " + e.message));
pg.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errs.push("console " + m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html");
await pg.evaluate(() => localStorage.setItem("dc-intro", "1"));
await pg.goto("http://localhost:8091/game.html?" + Date.now());
await sleep(2500);
await pg.keyboard.press("Enter"); await sleep(1200);
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); console.log(ok ? "ok  " : "FAIL", what); };
const ev = (fn, arg) => pg.evaluate(fn, arg);
const filmOn = () => ev(() => [...document.querySelectorAll("canvas")].some((c) => c.style.zIndex === "60"));
const shot = (name) => pg.screenshot({ path: `${out}/${name}.png` });

for (const [floor, ch, mid] of [[2, "stranger", 8.5], [5, "remedies", 19], [12, "night", 8.5], [13, "cup", 8.5], [16, "woke", 18]]) {
  await ev((n) => window.dc().jumpFloor(n), floor);
  let on = false; for (let k = 0; k < 20 && !on; k++) { await sleep(400); on = await filmOn(); } // (the first chapter's paintings take a moment to load)
  const seen = await ev((ch) => window.dc().once.has("story:" + ch), ch);
  check(on && seen, `arriving on floor ${floor}: "${ch}" plays`);
  await sleep(mid * 1000 - 1200); await shot(`${ch}`);
  await pg.keyboard.press("Escape"); await sleep(900);
  check(!(await filmOn()) && (await ev(() => window.dc().s.floor)) === floor, `Esc: back on floor ${floor}`);
}
// Morvane falls: his last words, then the victory page
await ev(() => window.dc().jumpFloor(12)); await sleep(2500);
await ev(() => { const s = window.dc().s, m = s.enemies.find((e) => e.type === "archmage"); globalThis.__noHurt = true; s.boss = "fight"; m.hp = 0.5; m.vis = 1; s.p.x = m.x; s.p.y = m.y + 1.0; s.p.face = -Math.PI / 2; });
await pg.keyboard.press("KeyJ"); await sleep(600);
for (let i = 0; i < 4 && (await ev(() => window.dc().s.enemies.find((e) => e.type === "archmage").alive)); i++) { await pg.keyboard.press("KeyK"); await sleep(700); }
await sleep(4200);
check(await filmOn() && (await ev(() => window.dc().once.has("story:words"))), "Morvane falls: his last words play");
await sleep(5000); await shot("words");
await pg.keyboard.press("Escape"); await sleep(1200);
check(await ev(() => /Vale is Free/.test(document.getElementById("ov").textContent) && !document.getElementById("ov").hidden), "then the victory page");
console.log(errs.slice(0, 10).join("\n") || "no page errors");
await b.close();
process.exit(fails.length ? 1 : 0);
