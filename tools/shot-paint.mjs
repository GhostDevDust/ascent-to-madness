// Screenshots of paint-demo.html (the painted looks), through headless Chrome over CDP.
// node tools/shot-paint.mjs [look ...]   (needs `node serve.mjs 8091` running) -> screenshots/19-look-<look>[-b].png
import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const looks = process.argv.slice(2).length ? process.argv.slice(2) : ["ink", "watercolor", "ember", "gothic"];
const prof = mkdtempSync(join(tmpdir(), "dc-paint-"));
const ch = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9334", `--user-data-dir=${prof}`, "--window-size=1600,1000", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:9334/json")).json(); if (targets.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const wait = new Map();
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); }
  if (d.method === "Runtime.exceptionThrown") console.log("EXC", JSON.stringify(d.params.exceptionDetails).slice(0, 600)); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 992, deviceScaleFactor: 1, mobile: false });
for (const look of looks) {
  await send("Page.navigate", { url: `http://localhost:8091/paint-demo.html?look=${look}` }); await sleep(4000);
  if (process.env.STILL) await send("Runtime.evaluate", { expression: `document.getElementById("walk").checked = false` });
  for (const suf of ["", "-b"]) {
    const r = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1600, height: 900, scale: 1 } });
    writeFileSync(`screenshots/19-look-${look}${suf}.png`, Buffer.from(r.result.data, "base64")); console.log("wrote", look + suf);
    await sleep(1500);
  }
}
ws.close(); ch.kill();
