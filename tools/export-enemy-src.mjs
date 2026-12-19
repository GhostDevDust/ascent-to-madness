// Renders the side-view skeleton's poses (sidescroll.js drawSkeleton) large, as sources for tools/sd_enemies.py:
// art/enemies/src/skel-<name>.png (384x576, feet at 192,548). node tools/export-enemy-src.mjs (server on 8091)
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=9335", `--user-data-dir=${mkdtempSync(join(tmpdir(), "dc-src-"))}`, "about:blank"], { stdio: "ignore" });
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:9335/json")).json(); if (targets.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const wait = new Map(); ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Page.navigate", { url: "http://localhost:8091/film.html" }); await sleep(2500);
const poses = [...Array(8)].map((_, i) => ["walk" + i, { walk: (i / 8) * Math.PI * 2 }]).concat([["throw0", { throwAnim: 0.2, walk: 0 }], ["throw1", { throwAnim: 0.34, walk: 0 }], ["bones", { state: "bones", bonesT: 3 }]]);
const r = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `import("./shared/sidescroll.js").then((m) => (${JSON.stringify(poses)}).map(([name, o]) => {
  const c = document.createElement("canvas"); c.width = 384; c.height = 576; const g = c.getContext("2d");
  g.fillStyle = "#2a2733"; g.fillRect(0, 0, 384, 576); g.lineCap = g.lineJoin = "round";
  g.translate(192, 548); g.scale(7.2, 7.2);
  m.drawSkeleton(g, { x: 0, y: 0, face: 1, walk: 0, throwAnim: 0, rise: 0, liftH: 0, state: "walk", bonesT: 3, ...o }, 0);
  return [name, c.toDataURL("image/png")];
}))` });
mkdirSync("art/enemies/src", { recursive: true });
for (const [name, url] of r.result.result.value) writeFileSync(`art/enemies/src/skel-${name}.png`, Buffer.from(url.split(",")[1], "base64"));
console.log("wrote", r.result.result.value.length, "skeleton poses"); ws.close(); ch.kill();
