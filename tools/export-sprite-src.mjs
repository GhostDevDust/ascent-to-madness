// Renders the remaining pixel sprites seen in the 3D views (spider, slime, bat, gargoyle; items and props) large, as
// sources for tools/sd_sprites.py: art/sprites-sd/src/<name>.png, each scaled up whole-pixel onto the SD background,
// standing on the bottom edge, with a <name>.json giving the original size (so the painting keeps its shape).
//   node tools/export-sprite-src.mjs   (needs `node serve.mjs 8091` running)
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=9341", `--user-data-dir=${mkdtempSync(join(tmpdir(), "dc-ssrc-"))}`, "about:blank"], { stdio: "ignore" });
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:9341/json")).json(); if (targets.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const wait = new Map(); ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Page.navigate", { url: "http://localhost:8091/film.html" }); await sleep(2500);
// name -> an expression (with C = creatures.js, A = art.js) that returns the sprite's canvas
const LIST = [
  ["spider-walk0", "C.spiderSprite(0, 'walk')"], ["spider-walk1", "C.spiderSprite(2, 'walk')"], ["spider-wind", "C.spiderSprite(0, 'wind')"], ["spider-leap", "C.spiderSprite(0, 'leap')"],
  ["slime-rest", "C.slimeSprite(-0.5, false)"], ["slime-tall", "C.slimeSprite(-0.9, false)"], ["slime-squash", "C.slimeSprite(0.9, false)"],
  ["bat-0", "C.batSprite(0, false)"], ["bat-1", "C.batSprite(1, false)"], ["bat-roost", "C.batSprite(0, true)"],
  ["gargoyle", "A.sprite('gargoyle')"], ["gargoyle_atk", "A.sprite('gargoyle_atk')"],
  ...["potion", "heart", "key", "tome", "scroll", "elixir", "ether", "flask", "waystone", "eye", "feather", "egg", "chest", "chest_open", "urn", "urn_broken"].map((n) => [n, `A.sprite('${n}')`]),
  ["staff", "A.staffItem()"],
];
const r = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `Promise.all([import("./shared/creatures.js"), import("./shared/art.js")]).then(([C, A]) => (${JSON.stringify(LIST)}).map(([name, ex]) => {
  const src = eval(ex), w = src.width, h = src.height, k = Math.floor(440 / Math.max(w, h));
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
  g.fillStyle = "#2a2733"; g.fillRect(0, 0, 512, 512); g.imageSmoothingEnabled = false;
  g.drawImage(src, Math.round((512 - w * k) / 2), 512 - 16 - h * k, w * k, h * k);
  return [name, c.toDataURL("image/png"), w, h, k];
}))` });
if (!r.result?.result?.value) { console.log(JSON.stringify(r).slice(0, 800)); process.exit(1); }
mkdirSync("art/sprites-sd/src", { recursive: true });
for (const [name, url, w, h, k] of r.result.result.value) { writeFileSync(`art/sprites-sd/src/${name}.png`, Buffer.from(url.split(",")[1], "base64")); writeFileSync(`art/sprites-sd/src/${name}.json`, JSON.stringify({ w, h, k })); }
console.log("wrote", r.result.result.value.length, "sprites"); ws.close(); ch.kill();
