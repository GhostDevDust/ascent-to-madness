// The controller, played by a fake gamepad: the title (View opens the demos, d-pad moves, B backs out), A begins,
// the left stick walks, the right stick turns, A swings, Menu pauses and B closes the pause menu.
// node tools/pad-check.mjs   (needs the server)
import { createRequire } from "node:module";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new",
  args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"], defaultViewport: { width: 1600, height: 900 } });
const pg = await b.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push("pageerror " + e.message));
pg.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errs.push("console " + m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// a pretend Xbox pad, set up before the game's scripts run
await pg.evaluateOnNewDocument(() => {
  const pad = { id: "fake", index: 0, connected: true, mapping: "standard", buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })), axes: [0, 0, 0, 0] };
  window.__pad = pad;
  navigator.getGamepads = () => [pad];
});
await pg.goto("http://localhost:8091/game.html");
await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now());
await sleep(2500);
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); console.log(ok ? "ok  " : "FAIL", what); };
const ev = (fn, arg) => pg.evaluate(fn, arg);
const tap = async (i) => { await ev((i) => { __pad.buttons[i].pressed = true; __pad.buttons[i].value = 1; }, i); await sleep(120); await ev((i) => { __pad.buttons[i].pressed = false; __pad.buttons[i].value = 0; }, i); await sleep(120); };
const stick = (axes) => ev((a) => { __pad.axes = a; }, axes);
await tap(8); // View: the demos
check(await ev(() => !!document.getElementById("demos")), "View opens the demos list on the title");
await tap(13);
check(await ev(() => document.querySelector("#demos li.sel")?.dataset.demo === "1"), "d-pad down moves down the demos");
await tap(1); await sleep(2500); // B: back (reloads)
check(await ev(() => !document.getElementById("demos") && !window.dc().started), "B backs out of the demos");
await tap(0); await sleep(1500);
check(await ev(() => window.dc().started), "A begins");
await sleep(2500); // (the camera swoops down into his eyes first)
const kb0 = await ev(() => { const p = window.dc().s.p; return [p.x, p.y]; });
await pg.keyboard.down("KeyW"); await sleep(900); await pg.keyboard.up("KeyW"); await sleep(300);
const kb1 = await ev(() => { const p = window.dc().s.p; return [p.x, p.y]; });
console.log("     keyboard W walks", Math.hypot(kb1[0] - kb0[0], kb1[1] - kb0[1]).toFixed(2), "view", await ev(() => window.dc().view));
const p0 = await ev(() => { const p = window.dc().s.p; return [p.x, p.y, p.face]; });
await stick([0, -1, 0, 0]); await sleep(900); await stick([0, 0, 0, 0]);
const p1 = await ev(() => { const p = window.dc().s.p; return [p.x, p.y, p.face]; });
check(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.3, `left stick walks (${Math.hypot(p1[0] - p0[0], p1[1] - p0[1]).toFixed(2)})`);
await stick([0, 0, 1, 0]); await sleep(500); await stick([0, 0, 0, 0]);
const p2 = await ev(() => window.dc().s.p.face);
check(Math.abs(p2 - p1[2]) > 0.2, `right stick turns (${(p2 - p1[2]).toFixed(2)})`);
await tap(9);
check(await ev(() => window.dc().paused), "Menu pauses");
await tap(1);
check(await ev(() => !window.dc().paused), "B closes the pause menu");
console.log(errs.length ? errs.join("\n") : "no page errors");
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
