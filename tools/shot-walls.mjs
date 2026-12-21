// Screenshots of the castle walls in explore (HD-2D), first person and the side view, to check the stonework lines up.
// node tools/shot-walls.mjs [out-prefix]   (needs `node serve.mjs 8091` running)   ROOMS=1,3 picks rooms
import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const out = process.argv[2] || "screenshots/walls";
const prof = mkdtempSync(join(tmpdir(), "dc-shot-"));
const ch = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9334", `--user-data-dir=${prof}`, "--window-size=1600,900", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:9334/json")).json(); if (targets.length) break; } catch {} await sleep(250); }
const page = targets.find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const wait = new Map(); const logs = [];
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } if (d.method === "Runtime.exceptionThrown") logs.push("EXC " + JSON.stringify(d.params.exceptionDetails).slice(0, 600)); if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") logs.push("ERR " + d.params.args.map((a) => a.value ?? a.description).join(" ")); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) logs.push("EVAL " + JSON.stringify(r.result.exceptionDetails).slice(0, 500)); return r.result?.result?.value; };
const shot = async (name) => { const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(`${out}${name}.png`, Buffer.from(r.result.data, "base64")); console.log("wrote", `${out}${name}.png`); };
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "http://localhost:8091/game.html" });
await sleep(4000);
await ev(`localStorage.setItem("dc-intro","1"); 1`);
await send("Page.navigate", { url: "http://localhost:8091/game.html" }); await sleep(4000);
await send("Input.dispatchKeyEvent", { type: "keyDown", code: "Enter", key: "Enter" }); await send("Input.dispatchKeyEvent", { type: "keyUp", code: "Enter", key: "Enter" }); await sleep(1500);
const rooms = await ev("window.dc().s.rooms.map((r, i) => [i, r.name, !!r.outdoor])");
console.log(rooms.map((r) => r.join(":")).join(" | "));
const picks = (process.env.ROOMS || "").split(",").filter(Boolean).map(Number);
const list = picks.length ? picks : rooms.filter((r) => !r[2]).slice(0, 2).map((r) => r[0]);
for (const i of list) {
  // stand at the room's spawn, safe, facing north (toward the back wall)
  const put = (v, face) => ev(`(() => { const d = window.dc(), r = d.s.rooms[${i}]; d.s.p.x = r.spawn[0]; d.s.p.y = r.spawn[1]; d.s.p.face = ${face}; d.s.p.inv = 99; d.s.p.hp = d.s.p.maxHp = 99; if (d.view !== ${v}) d.setView(${v}); return 1; })()`);
  await put(1, -Math.PI / 2); await sleep(4000); await shot(`-room${i}-explore`);
  await put(2, -Math.PI / 2); await sleep(4000); await shot(`-room${i}-fp-n`);
  await put(2, process.env.FACE ? +process.env.FACE : -Math.PI / 4); await sleep(3000); await shot(`-room${i}-fp-ne`);
  await put(3, -Math.PI / 2); await sleep(4000); await shot(`-room${i}-side`);
  await put(1, -Math.PI / 2); await sleep(2500);
}
console.log(logs.join("\n")); ws.close(); ch.kill(); process.exit(0);
