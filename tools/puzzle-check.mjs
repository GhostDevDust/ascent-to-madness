// Floor 1 in first person: the button that raises the Ossuary's gate, and the bookcase Levitate slides aside in the library.
// node tools/puzzle-check.mjs   (needs the server running) -> screenshots/puzzles/*.png
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/puzzles"; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: 1280, height: 720 } });
const pg = await b.newPage(); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.goto("http://localhost:8091/game.html"); await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now()); await sleep(3000);
await pg.keyboard.press("Enter"); await sleep(2500);
console.log("view after start", await pg.evaluate(() => window.dc().view), "(2 = first person)");
await pg.screenshot({ path: `${out}/0-road-fp.png` });
await pg.addStyleTag({ content: "#narr{opacity:0!important}" });
const put = (x, y, face) => pg.evaluate(([x, y, face]) => { const s = window.dc().s; globalThis.__noHurt = true; s.p.x = x + s.m.ox; s.p.y = y + 23; s.p.face = face; s.p.h = 0; for (const t of s.m.torches) if (Math.hypot(t.x - s.p.x, t.y - s.p.y) < 8) s.lit.add(`${t.x},${t.y}`); }, [x, y, face]);
// the ossuary: face the button on the east wall and strike it
await put(23.5, 19.5, 0); await sleep(1500);
await pg.screenshot({ path: `${out}/1-button.png` });
await pg.keyboard.press("Space"); await sleep(1200);
console.log("button", JSON.stringify(await pg.evaluate(() => { const s = window.dc().s; return { buttons: Object.values(s.buttons), gates: Object.values(s.doors).filter((d) => d.kind === "J") }; })));
await put(22.5, 23.5, Math.PI / 2); await sleep(1500);
await pg.screenshot({ path: `${out}/2-gate-open.png` });
// the library: the bookcase in the west wall; cast Levitate (the third spell button is Levitate once learned)
await pg.evaluate(() => { const p = window.dc().s.p; if (!p.elements.includes("levitate")) p.elements.push("levitate"); p.loadout[2] = { el: "levitate", shape: "self" }; p.mana = p.maxMana; });
await put(17.5, 3.5, Math.PI); await sleep(1500);
await pg.screenshot({ path: `${out}/3-bookcase.png` });
await pg.keyboard.press("Semicolon"); await sleep(1600);
console.log("shelf", JSON.stringify(await pg.evaluate(() => Object.values(window.dc().s.shelves))));
await pg.screenshot({ path: `${out}/4-bookcase-moved.png` });
await put(13.5, 4.5, Math.PI); await sleep(1500);
await pg.screenshot({ path: `${out}/5-reading-room.png` });
console.log(errs.join("\n") || "no errors");
await b.close();
