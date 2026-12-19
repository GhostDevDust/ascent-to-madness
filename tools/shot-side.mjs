// Screenshots of the painted floor through headless Chrome (CDP over Node's built-in WebSocket).
// node tools/shot-side.mjs [out-prefix]   (needs `node serve.mjs 8091` running)
import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const out = process.argv[2] || "screenshots/17-painted-floor";
const prof = mkdtempSync(join(tmpdir(), "dc-shot-"));
const ch = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${prof}`, "--window-size=1600,900", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:9333/json")).json(); if (targets.length) break; } catch {} await sleep(250); }
const page = targets.find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const wait = new Map(); const logs = [];
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } if (d.method === "Runtime.exceptionThrown") logs.push("EXC " + JSON.stringify(d.params.exceptionDetails).slice(0, 600)); if (d.method === "Runtime.consoleAPICalled") logs.push(d.params.type + " " + d.params.args.map((a) => a.value ?? a.description).join(" ")); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) logs.push("EVAL " + JSON.stringify(r.result.exceptionDetails).slice(0, 500)); return r.result?.result?.value; };
const shot = async (name, clip) => { const r = await send("Page.captureScreenshot", clip ? { format: "png", clip: { ...clip, scale: 3 } } : { format: "png" }); writeFileSync(`${out}${name}.png`, Buffer.from(r.result.data, "base64")); console.log("wrote", `${out}${name}.png`); };
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "http://localhost:8091/game.html" });
await sleep(4000);
await ev(`localStorage.setItem("dc-intro","1"); 1`);
if (!process.env.SIDEV) await ev(`(() => { const d = window.dc(); const i = d.DEMO_LIST.findIndex(([k]) => k === "side"); d.startDemo(i); return i; })()`);
await sleep(5000);
const info = process.env.SIDEV ? {} : await ev(`(() => { const d = window.dc(); return { side: !!d.side, W: d.side?.st.W, enemies: d.side?.enemies.length, hp: d.s.p.hp }; })()`);
console.log(info);

// TRAIL=1: the afterimages, mid-jump, on the painted floor (and with SIDEV=1, a hop in the castle's side view)
if (process.env.TRAIL && !process.env.SIDEV) {
  const key = (type, code, k) => send("Input.dispatchKeyEvent", { type, code, key: k });
  await ev("globalThis.__dcStill = true; 1");
  for (const n of [1, 2, 3]) {
    await key("keyDown", "ArrowRight", "ArrowRight"); await sleep(400);
    await key("keyDown", "Space", " "); await sleep(300 + n * 120); await shot("-jump" + n); await key("keyUp", "Space", " ");
    await sleep(900); await key("keyUp", "ArrowRight", "ArrowRight"); await sleep(400);
  }
  console.log(logs.join(String.fromCharCode(10))); ws.close(); ch.kill(); process.exit(0);
}
// SIDEV=1: the castle's side view (view B): a few rooms, then the same spot in explore view
if (process.env.SIDEV) {
  await send("Page.navigate", { url: "http://localhost:8091/game.html" }); await sleep(4000);
  await ev("(() => { const d = window.dc(); const o = document.getElementById('ov'); o.hidden = true; return 1; })()");
  await send("Input.dispatchKeyEvent", { type: "keyDown", code: "Enter", key: "Enter" }); await send("Input.dispatchKeyEvent", { type: "keyUp", code: "Enter", key: "Enter" }); await sleep(800);
  const rooms = await ev("window.dc().s.rooms.map((r, i) => [i, r.name, !!r.outdoor])");
  console.log(rooms.map((r) => r.join(":")).join(" | "));
  const picks = (process.env.SIDEV_ROOMS || "").split(",").filter(Boolean).map(Number);
  const list = picks.length ? picks : rooms.filter((r) => !r[2]).slice(0, 5).map((r) => r[0]);
  for (const i of list) {
    await ev(`(() => { const d = window.dc(), r = d.s.rooms[${i}]; d.s.p.x = r.spawn[0]; d.s.p.y = r.spawn[1]; d.s.p.inv = 0; d.s.p.hp = d.s.p.maxHp = 9; if (d.view !== d.SIDE) d.setView(d.SIDE); return 1; })()`);
    await sleep(3500); await shot("-room" + i);
  }
  if (process.env.TRAIL) {
    const key = (type, code, k) => send("Input.dispatchKeyEvent", { type, code, key: k });
    await ev("(() => { const d = window.dc(), r = d.s.rooms[1]; d.s.p.x = r.spawn[0] - 2; d.s.p.y = r.spawn[1]; return 1; })()"); await sleep(1500);
    for (const n of [1, 2]) { await key("keyDown", "ArrowRight", "ArrowRight"); await sleep(300); await key("keyDown", "Space", " "); await key("keyUp", "Space", " "); await sleep(260 + n * 100); await shot("-hop" + n); await key("keyUp", "ArrowRight", "ArrowRight"); await sleep(900); }
    console.log(logs.join(String.fromCharCode(10))); ws.close(); ch.kill(); process.exit(0);
  }
  // walk right, cast, step up into the room: the real rules move you
  const key = (type, code, k) => send("Input.dispatchKeyEvent", { type, code, key: k });
  await ev("(() => { const d = window.dc(), r = d.s.rooms[1]; d.s.p.x = r.spawn[0]; d.s.p.y = r.spawn[1]; return 1; })()"); await sleep(1500);
  const a = await ev("({ x: window.dc().s.p.x, y: window.dc().s.p.y, mana: window.dc().s.p.mana })");
  await key("keyDown", "ArrowRight", "ArrowRight"); await sleep(2500); await key("keyUp", "ArrowRight", "ArrowRight");
  await key("keyDown", "KeyK", "k"); await sleep(100); await key("keyUp", "KeyK", "k"); await sleep(250); await shot("-cast");
  await key("keyDown", "ArrowUp", "ArrowUp"); await sleep(2500); await key("keyUp", "ArrowUp", "ArrowUp");
  const b = await ev("({ x: window.dc().s.p.x, y: window.dc().s.p.y, mana: window.dc().s.p.mana, face: window.dc().s.p.face, view: window.dc().view })");
  console.log("moved", JSON.stringify(a), "->", JSON.stringify(b)); await shot("-up");
  await ev("(() => { const d = window.dc(); d.setView(1); return 1; })()"); await sleep(3500); await shot("-explore");
  console.log(logs.join(String.fromCharCode(10))); ws.close(); ch.kill(); process.exit(0);
}
// STILLS=1: a few posed moments (a fireball, chain lightning, the climb, the door)
if (process.env.STILLS) {
  await ev("globalThis.__dcStill = true; 1");
  // pose: put the wizard somewhere, let the world settle, then hold a spell in the air for the shot
  const pose = (js) => ev(`(() => { const d = window.dc(), S = d.side, P = S.P, p = d.s.p; p.mana = p.maxMana; P.inv = 0; P.vx = P.vy = 0; ${js}; return 1; })()`);
  const ground = `for (let y = 0; y < 18; y++) if (S.st.g[y][Math.floor(P.x / 30)] !== ".") { P.y = y * 30; break; }`;
  const nearSkel = (i, dx) => `const e = S.enemies.filter((e) => e.type === "skel" && e.alive)[${i}]; P.x = e.x - ${dx}; P.face = 1; ${ground}`;
  await pose(nearSkel(1, 230)); await sleep(2500);
  await pose(`P.cast = 0.25; S.shots.push({ el: "fire", x: P.x + 95, y: P.y - 40, vx: 0.001, vy: 0, t: 3 }, { el: "fire", x: P.x + 60, y: P.y - 40, vx: 0.001, vy: 0, t: 0.3 })`); await sleep(500); await shot("-1-fireball");
  await pose(nearSkel(2, 260)); await sleep(2500);
  await pose(`const e = S.enemies.filter((e) => e.type === "skel" && e.alive)[2]; P.cast = 0.25; S.bolts.push({ pts: [[P.x + 26, P.y - 40], [e.x, e.y - 34], [e.x + 150, e.y - 70]], t: 3 })`); await sleep(400); await shot("-2-lightning");
  await pose(`const c = S.st.candles.find((c) => c.y < 300) || S.st.candles[3]; P.x = c.x - 70; P.y = c.y; P.face = 1; P.swing = 0.15`); await sleep(1800); await pose(`P.swing = 0.15`); await sleep(120); await shot("-3-climb");
  await pose(`const b = S.enemies.find((e) => e.type === "bat"); P.x = b.hx - 120; P.face = 1; ${ground}`); await sleep(3000); await shot("-4-bat");
  await pose(`const h = S.enemies.find((e) => e.type === "hollow") || S.enemies[2]; P.x = h.x - 200; P.face = 1; ${ground}`); await sleep(2500); await shot("-5-hollow");
  await pose(`P.x = S.st.door.x - 280; P.face = 1; ${ground}`); await sleep(2500); await shot("-6-door");
  console.log(logs.join(String.fromCharCode(10))); ws.close(); ch.kill(); process.exit(0);
}
// KEYS=1: real key presses (walk, jump, staff, spells, potion, pause), then a death and a rise, and no errors
if (process.env.KEYS) {
  const key = (type, code, key) => send("Input.dispatchKeyEvent", { type, code, key, windowsVirtualKeyCode: 0 });
  const tap = async (code, k = code, ms = 120) => { await key("keyDown", code, k); await sleep(ms); await key("keyUp", code, k); await sleep(60); };
  const x0 = await ev("window.dc().side.P.x");
  await key("keyDown", "ArrowRight", "ArrowRight"); await sleep(2500); await tap("Space", " ", 300); await sleep(600); await key("keyUp", "ArrowRight", "ArrowRight");
  const x1 = await ev("window.dc().side.P.x");
  await tap("KeyJ", "j"); await tap("KeyK", "k"); await sleep(300); await tap("KeyL", "l"); await sleep(300); await tap("Semicolon", ";"); await tap("KeyR", "r"); await tap("KeyF", "f");
  await tap("Digit1", "1"); await tap("Escape", "Escape"); await sleep(500); await shot("-pause"); await tap("Escape", "Escape");
  const mana = await ev("window.dc().s.p.mana");
  await ev("(() => { const d = window.dc(); d.s.p.hp = 1; d.side.P.inv = 0; d.side.P.y = 2000; return 1; })()"); await sleep(1500);
  const dead = await ev("({ dead: window.dc().s.dead, hp: window.dc().s.p.hp, ov: !document.getElementById('ov').hidden, txt: document.getElementById('ov').innerText.slice(0, 40) })");
  await sleep(900); await tap("Enter", "Enter"); await sleep(1200);
  const after = await ev("({ dead: window.dc().s.dead, hp: window.dc().s.p.hp, side: !!window.dc().side, x: window.dc().side.P.x })");
  console.log({ x0, x1, mana, dead, after }); await shot("-keys");
  console.log(logs.join(String.fromCharCode(10))); ws.close(); ch.kill(); process.exit(0);
}
// DBG=1: dump a stretch of the stage and ruins layers on their own
if (process.env.DBG) {
  for (const [name, f] of [['stage', 1], ['ruins', 0.35]]) {
    const url = await ev(`(() => { const S = window.dc().side; const L = S.L.${name}, q = L.height / 540; const c = document.createElement("canvas"); c.width = 1920; c.height = 1080; c.getContext("2d").drawImage(L, (3600 - 480) * ${f} * q, 0, 960 * q, 540 * q, 0, 0, 1920, 1080); return c.toDataURL(); })()`);
    writeFileSync(out + '-dbg-' + name + '.png', Buffer.from(url.split(',')[1], 'base64')); console.log('dbg', name);
  }
  ws.close(); ch.kill(); process.exit(0);
}
// BOT=1: a bot that holds right and jumps at walls and edges, on many seeds; reports falls and whether it reached the door
if (process.env.BOT) {
  const res = await ev(`(async () => {
    const out = [];
    for (let k = 0; k < 12; k++) {
      const d = window.dc(); const S = d.side; if (!S) { out.push("no side"); break; }
      const P = S.P, p = d.s.p; p.maxHp = p.hp = 999; let falls = 0, jumpT = 0, last = 0, stuck = 0, fellAt = [];
      const st = S.st, cell = (x, y) => { const tx = Math.floor(x / 30), ty = Math.floor(y / 30); return ty < 0 ? "." : (st.g[ty]?.[tx] ?? "#"); };
      let i = 0;
      for (; i < 60 * 240 && window.dc().side === S; i++) {
        const ahead = cell(P.x + 22, P.y - 20) === "#" || cell(P.x + 22, P.y - 45) === "#";
        const gapAhead = P.onGround && cell(P.x + 16, P.y + 4) === "." && cell(P.x + 16, P.y + 34) !== "#";
        let jump = false; if (P.onGround && (ahead || gapAhead)) { jump = true; jumpT = 0.35; }
        jumpT -= 1 / 60;
        const hp0 = p.hp; const y0 = P.y;
        S.update(1 / 60, { mx: 1, down: false, jump, jumpHeld: jumpT > 0, melee: i % 20 === 0, slot: -1, rite: false, drink: false });
        if (P.y < y0 - 200) { falls++; fellAt.push(Math.round(P.x / 30)); }
        if (i % 120 === 0) { if (Math.abs(P.x - last) < 5) stuck++; else stuck = 0; last = P.x; if (stuck > 4) break; }
      }
      out.push({ seed: k, W: st.W, reached: window.dc().side !== S, x: Math.round(P.x / 30), secs: Math.round(i / 60), falls, fellAt: fellAt.slice(0, 5), stuck: stuck > 4 });
      if (window.dc().side === S) { d.descend((await import("./shared/madfloors.js")).makeFloor(8, d.s.p, "side", 1000 + k)); }
      else { const md = await import("./shared/madfloors.js"); window.dc().descend(md.makeFloor(8, window.dc().s.p, "side", 1000 + k)); }
    }
    return out;
  })()`);
  console.log(JSON.stringify(res, null, 1));
  console.log(logs.join(String.fromCharCode(10))); ws.close(); ch.kill(); process.exit(0);
}
await shot("");
if (process.env.ZOOM) { await ev(`(() => { const d = window.dc(); d.side.P.x = 300; d.side.P.vx = 0; return 1; })()`); await sleep(1500); await shot("-zoom", { x: 0, y: 480, width: 560, height: 260 }); }
// move along: put the wizard further in and let a frame or two draw
for (const [k, x] of [["b", 40], ["c", 75], ["d", 120]]) {
  await ev(`(() => { const d = window.dc(); const P = d.side.P; P.x = ${x} * 30; P.y = 0; P.vy = 0; P.inv = 3; return 1; })()`);
  await sleep(3500);
  await shot(k);
}
// a swing and a fireball
await ev(`(() => { const d = window.dc(); d.side.P.swing = 0.18; return 1; })()`);
await sleep(150); await shot("e-swing");
console.log(logs.slice(0, 20).join("\n"));
ws.close(); ch.kill();
