// Rings and amulets: picks a few up, checks what they do, puts them on and takes them off in the pause menu, and
// screenshots the HUD and the menu. node tools/gear-check.mjs   (needs the server)
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/gear"; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new",
  args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1600, height: 900 } });
const pg = await b.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push("pageerror " + e.message));
pg.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errs.push("console " + m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html");
await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now());
await sleep(2500);
await pg.keyboard.press("Enter"); await sleep(1500);
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); console.log(ok ? "ok  " : "FAIL", what); };
// drop a ring at your feet: it should go straight on and give a heart
let r = await pg.evaluate(async () => {
  const s = window.dc().s, p = s.p; globalThis.__noHurt = true;
  const hp0 = p.maxHp;
  s.items.push({ type: "gear", id: "oak", x: p.x, y: p.y, pop: 1 });
  await new Promise((res) => setTimeout(res, 400));
  return { hp0, hp1: p.maxHp, worn: p.gear.filter((g) => g.on).map((g) => g.id) };
});
check(r.hp1 === r.hp0 + 1 && r.worn.includes("oak"), `Ring of the Oak goes on and adds a heart (${r.hp0} -> ${r.hp1})`);
// two more rings: the second fills the other hand, the third goes in the pack
r = await pg.evaluate(async () => {
  const s = window.dc().s, p = s.p;
  for (const id of ["well", "hare", "lantern"]) { s.items.push({ type: "gear", id, x: p.x, y: p.y, pop: 1 }); await new Promise((res) => setTimeout(res, 250)); }
  return { mana: p.maxMana, worn: p.gear.filter((g) => g.on).map((g) => g.id), all: p.gear.map((g) => g.id) };
});
check(r.worn.join() === "oak,well,lantern" && r.all.length === 4 && r.mana === 8, `two rings and an amulet worn, the third ring carried (${r.worn}) mana ${r.mana}`);
await sleep(2500);
await pg.screenshot({ path: `${out}/hud.png` });
// the pause menu: down to the gear row, put the Hare's Ring on (the Ring of the Oak comes off: it went on first)
await pg.keyboard.press("Escape"); await sleep(400);
for (let i = 0; i < 7; i++) { await pg.keyboard.press("ArrowDown"); await sleep(60); }
await pg.screenshot({ path: `${out}/pause.png` });
r = await pg.evaluate(() => { const d = window.dc(); return document.querySelector(".gear button.sel")?.textContent || ""; });
check(r.includes("Ring of the Oak"), `the gear row is reachable with the arrows (selected: ${r.slice(0, 30)})`);
await pg.keyboard.press("ArrowRight"); await pg.keyboard.press("ArrowRight"); await sleep(80);
await pg.keyboard.press("Enter"); await sleep(200);
r = await pg.evaluate(() => { const p = window.dc().s.p; return { worn: p.gear.filter((g) => g.on).map((g) => g.id), hp: p.maxHp }; });
check(r.worn.includes("hare") && !r.worn.includes("oak") && r.hp === 3, `putting on a third ring takes off the first (${r.worn}) hearts ${r.hp}`);
await pg.screenshot({ path: `${out}/pause2.png` });
await pg.keyboard.press("Escape"); await sleep(300);
// the HUD has no level bar
r = await pg.evaluate(() => ({ xp: !!document.querySelector(".hud .xpbar"), wear: document.querySelectorAll(".hud .wear .ws").length }));
check(!r.xp && r.wear === 3, "the HUD shows what you wear, not a level");
console.log(errs.slice(0, 8).join("\n") || "no page errors");
await b.close();
process.exit(fails.length ? 1 : 0);
