// Renders the explore-view wizard's poses (shared/hd-wizard.js) as sources for tools/sd_wizard.py:
// art/hero-sd/src/<dir>-<pose>.png, each the 64x64 frame scaled up 6x onto the SD background (feet at row 61 * 6).
//   node tools/export-wizard-src.mjs   (needs `node serve.mjs 8091` running)
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=9338", `--user-data-dir=${mkdtempSync(join(tmpdir(), "dc-wsrc-"))}`, "about:blank"], { stdio: "ignore" });
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:9338/json")).json(); if (targets.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const wait = new Map(); ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Page.navigate", { url: "http://localhost:8091/film.html" }); await sleep(2500);
// the poses: idle, a 4-frame walk, the staff wound back and swung through, and a cast; facing down, up and right
const AIM = { down: [0, 1], up: [0, -1], right: [1, 0] };
const poses = [];
for (const dir of ["down", "up", "right"]) {
  const aim = { x: AIM[dir][0], y: AIM[dir][1] };
  poses.push([`${dir}-idle`, { dir, aim, moving: false, walk: 0 }]);
  for (let f = 0; f < 4; f++) poses.push([`${dir}-walk${f}`, { dir, aim, moving: true, walk: f / 0.9 + 0.05 }]);
  poses.push([`${dir}-swing0`, { dir, aim, melee: 0.3 * 0.8 }], [`${dir}-swing1`, { dir, aim, melee: 0.3 * 0.2 }], [`${dir}-cast`, { dir, aim, cast: 0.15 }]);
}
const r = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `import("./shared/hd-wizard.js").then((m) => (${JSON.stringify(poses)}).map(([name, o]) => {
  const src = m.wizardHD({ melee: 0, cast: 0, staffLv: 1, moving: false, walk: 0, ...o });
  const c = document.createElement("canvas"); c.width = c.height = 384; const g = c.getContext("2d");
  g.fillStyle = "#2a2733"; g.fillRect(0, 0, 384, 384); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, 384, 384);
  return [name, c.toDataURL("image/png")];
}))` });
mkdirSync("art/hero-sd/src", { recursive: true });
for (const [name, url] of r.result.result.value) writeFileSync(`art/hero-sd/src/${name}.png`, Buffer.from(url.split(",")[1], "base64"));
console.log("wrote", r.result.result.value.length, "wizard poses"); ws.close(); ch.kill();
