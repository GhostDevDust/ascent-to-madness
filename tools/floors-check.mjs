// The newer floors, played by a script: the chasms (blocked at the edge, Levitate carries you over, running out over
// the drop puts you back a heart lighter, the lifted walkway holds), the narrowing (the gate drops, the walls close,
// they crush you and you wake in the antechamber; get out and they slam), and the breathing walls. Screenshots of each.
// node tools/floors-check.mjs   (needs the server)   ONLY=chasm,narrow,breathe picks
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const out = "screenshots/floors"; mkdirSync(out, { recursive: true });
const only = (process.env.ONLY || "chasm,narrow,breathe").split(",");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new",
  args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"], defaultViewport: { width: 1600, height: 900 } });
const pg = await b.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push("pageerror " + e.message));
pg.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errs.push("console " + m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await pg.goto("http://localhost:8091/game.html");
await pg.evaluate(() => (localStorage.setItem("dc-intro", "1"), localStorage.setItem("dc-nostory", "1")));
await pg.goto("http://localhost:8091/game.html?" + Date.now());
await sleep(2500);
await pg.keyboard.press("Enter"); await sleep(1200);
await pg.addStyleTag({ content: "#toast,.toast,#banner,#narr{opacity:0!important}" });
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); console.log(ok ? "ok  " : "FAIL", what); };
const ev = (fn, arg) => pg.evaluate(fn, arg);
const hold = async (key, ms) => { await pg.keyboard.down(key); await sleep(ms); await pg.keyboard.up(key); };
const place = (x, y, face = -Math.PI / 2) => ev(([x, y, face]) => { const s = window.dc().s; Object.assign(s.p, { x, y, h: 0, face, safeX: x, safeY: y, safeH: 0, lev: 0, pit: 0, falling: false, kx: 0, ky: 0 }); window.dc().once.add("x"); }, [x, y, face]);
const shot = (name) => pg.screenshot({ path: `${out}/${name}.png` });

if (only.includes("chasm")) {
  const toChasms = async () => { await ev(() => { const d = window.dc(); d.jumpFloor(3); }); await sleep(2500);
    await ev(() => { const p = window.dc().s.p; globalThis.__noHurt = false; if (!p.elements.includes("levitate")) p.elements.push("levitate"); p.loadout[2] = { el: "levitate", shape: "self" }; p.loadout[1] = { el: "levitate", shape: "aoe" }; p.mana = p.maxMana = 8; p.hp = p.maxHp = 5; }); };
  await toChasms();
  check(await ev(() => window.dc().s.plan.chasm && window.dc().s.floor === 3), "floor 3 is the chasms");
  await place(21.5, 92.2); await sleep(300); await shot("chasm-edge");
  // the first gap (rows 88-90): walk north and nothing stops you. Over the edge, down a whole floor, onto a fresh one
  const plan0 = await ev(() => window.dc().s.m.cells.map((r) => r.join("")).join("|").length);
  await hold("KeyW", 1500); await sleep(2600);
  let st = await ev(() => { const s = window.dc().s; return { floor: s.floor, chasm: !!s.plan.chasm, h: s.p.h, falling: s.p.falling, hp: s.p.hp, view: window.dc().view }; });
  check(st.floor === 2 && !st.chasm && st.h === 0 && !st.falling && st.hp === 5, `walking off the edge: you fall a floor, onto floor 2, and land (floor ${st.floor}, h ${st.h}, hp ${st.hp})`);
  await shot("chasm-fell");
  // and floor 2 is made fresh each time you land on it
  const a = await ev(() => window.dc().s.m.cells.map((r) => r.join("")).join("|"));
  await toChasms(); await place(21.5, 92.2); await sleep(300); await hold("KeyW", 1500); await sleep(2600);
  const b2 = await ev(() => window.dc().s.m.cells.map((r) => r.join("")).join("|"));
  check(await ev(() => window.dc().s.floor === 2) && a !== b2, "fall again: a different floor 2 (new rooms and hallways)");
  // Levitate (slot 3, ;) at the edge and keep walking: over and across
  await toChasms(); await place(21.5, 91.2); await sleep(300);
  await pg.keyboard.press("Semicolon"); await sleep(150);
  await hold("KeyW", 1700);
  let y = await ev(() => window.dc().s.p.y);
  check(y < 88 && await ev(() => window.dc().s.floor === 3), `Levitate carries you over the first gap (y ${y.toFixed(2)})`);
  // the long fall: float out and stop over the drop until it runs out: down you go
  await place(21.5, 30.5); await sleep(300);
  await pg.keyboard.press("Semicolon"); await sleep(150);
  await hold("KeyW", 900); await shot("chasm-floating");
  await sleep(6000);
  st = await ev(() => ({ floor: window.dc().s.floor, h: window.dc().s.p.h }));
  check(st.floor === 2, `running out of Levitate over the drop: down to floor 2 (floor ${st.floor})`);
  // the fallen bridge: Updraft (slot 2, L) lifts the walkway; walk it
  await toChasms(); await place(21.9, 77.6); await sleep(300);
  await pg.keyboard.press("KeyL"); await sleep(600);
  const raised = await ev(() => window.dc().s.bridgeList.some((b) => b.raisedT > 0));
  check(raised, "Updraft lifts the fallen walkway");
  await shot("chasm-walkway");
  await hold("KeyW", 6600);
  y = await ev(() => window.dc().s.p.y);
  check(y < 63 && await ev(() => window.dc().s.floor === 3), `walking the lifted walkway gets you across (y ${y.toFixed(2)})`);
  // the wide dark, looking out at the pillar
  await place(21.5, 53.5); await ev(() => { const s = window.dc().s; s.lit.add("21,46"); }); await sleep(1500); await shot("chasm-widedark");
  await place(21.5, 32.5); await sleep(1200); await shot("chasm-longfall");
}

if (only.includes("narrow")) {
  await ev(() => window.dc().jumpFloor(9)); await sleep(2500);
  const nw = await ev(() => { const s = window.dc().s; globalThis.__noHurt = false; s.p.hp = s.p.maxHp = 5; return s.plan.narrow; });
  check(!!nw, `floor 9 is the narrowing (maze ${nw?.x0},${nw?.y0}-${nw?.x1},${nw?.y1}, ${nw?.dur}s, path ${nw?.path} cells)`);
  await place(nw.gateIn[0] + 0.5, nw.gateIn[1] + 1.5); await sleep(400); await shot("narrow-antechamber");
  await hold("KeyW", 1200);
  let st = await ev(() => ({ state: window.dc().s.narrow?.state, gate: window.dc().s.doors[window.dc().s.plan.narrow.gateIn.join(",")].open }));
  check(st.state === "closing" && st.gate === false, `stepping in: the gate drops and the walls start closing (${st.state})`);
  await sleep(1500); await shot("narrow-early");
  await ev(() => { window.dc().s.narrow.t = window.dc().s.plan.narrow.dur * 0.8; }); await sleep(900); await shot("narrow-late");
  const hp0 = await ev(() => window.dc().s.p.hp);
  await ev(() => { window.dc().s.narrow.t = window.dc().s.plan.narrow.dur - 0.2; }); await sleep(2600);
  st = await ev(() => { const s = window.dc().s; return { state: s.narrow.state, hp: s.p.hp, x: s.p.x, y: s.p.y, crushes: s.narrow.crushes }; });
  check(st.crushes === 1 && st.hp === hp0 - 1 && Math.abs(st.y - (nw.start[1] + 0.5)) < 0.6, `caught: crushed, a heart, awake in the antechamber (${st.state}, hp ${hp0} -> ${st.hp})`);
  await sleep(2500);
  st = await ev(() => window.dc().s.narrow.state); check(st === "idle", `the walls draw back (${st})`);
  // get out: in the maze's top-row exit cell, walk north through the far gate
  await place(nw.gateOut[0] + 0.5, nw.gateOut[1] + 1.5); await sleep(200); // (the exit cell itself: a cell lower can be a wall, depending on the maze)
  await ev(() => { const s = window.dc().s; s.narrow.state = "closing"; s.narrow.t = 5; s.narrow.k = 0.1; });
  await hold("KeyW", 1200);
  st = await ev(() => ({ state: window.dc().s.narrow.state, gate: window.dc().s.doors[window.dc().s.plan.narrow.gateOut.join(",")].open }));
  check(st.state === "escaped" && st.gate === false, `out the far side: the gate drops behind you (${st.state})`);
  await ev(() => { const s = window.dc().s; s.p.face = Math.PI / 2; }); await sleep(1200); await shot("narrow-escaped");
}

if (only.includes("breathe")) {
  await ev(() => window.dc().jumpFloor(14)); await sleep(2800);
  await ev(() => { globalThis.__noHurt = true; const s = window.dc().s; s.p.hp = s.p.maxHp; for (const e of s.enemies) { e.alive = false; e.state = "dead"; } });
  check(await ev(() => !!window.dc().s.plan.breathe), "floor 14 breathes");
  await ev(() => { const s = window.dc().s, r = s.rooms[1]; s.p.x = r.spawn[0]; s.p.y = r.spawn[1]; s.p.face = -Math.PI / 2; for (const t of s.m.torches) s.lit.add(`${t.x},${t.y}`); });
  await sleep(1000); await shot("breathe-a");
  await sleep(3200); await shot("breathe-b");
}
console.log(errs.slice(0, 10).join("\n") || "no page errors");
await b.close();
process.exit(fails.length ? 1 : 0);
