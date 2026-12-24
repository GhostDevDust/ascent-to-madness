// Screenshot any page of the game: node tools/shot-page.mjs <path?query> <out.png> [wait ms]   (needs the server)
// e.g. node tools/shot-page.mjs "tools/flames.html?t=3.2" screenshots/flames.png
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const [path, out, wait = "1500"] = process.argv.slice(2);
mkdirSync(dirname(out), { recursive: true });
const W = +process.env.W || 1280, H = +process.env.H || 720;
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new",
  args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], defaultViewport: { width: W, height: H } });
const pg = await b.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push("pageerror " + e.message));
pg.on("console", (m) => m.type() === "error" && errs.push("console " + m.text()));
await pg.goto(`http://localhost:8091/${path}`);
await new Promise((r) => setTimeout(r, +wait));
await pg.screenshot({ path: out });
console.log(out, errs.join("\n"));
await b.close();
