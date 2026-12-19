// Saves the painted floor's backdrop source (sidescroll.js paintPanorama) to art/painted/pano-source.png via headless Chrome.
// node tools/export-pano.mjs   (needs `node serve.mjs 8091` running)
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prof = mkdtempSync(join(tmpdir(), "dc-pano-"));
const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=9334", `--user-data-dir=${prof}`, "about:blank"], { stdio: "ignore" });
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:9334/json")).json(); if (targets.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const wait = new Map();
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Page.navigate", { url: "http://localhost:8091/film.html" }); await sleep(2500);
const r = await send("Runtime.evaluate", { expression: `import("./shared/sidescroll.js").then((m) => m.paintPanorama().toDataURL("image/png"))`, awaitPromise: true, returnByValue: true });
mkdirSync("art/painted", { recursive: true });
writeFileSync("art/painted/pano-source.png", Buffer.from(r.result.result.value.split(",")[1], "base64"));
console.log("wrote art/painted/pano-source.png"); ws.close(); ch.kill();
