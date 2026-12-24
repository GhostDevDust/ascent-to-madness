// Stills from the painted opening (shared/story-cut.js) at chosen times, for checking without watching it.
//   node tools/shot-story.mjs 2 6 11.2 ...     -> screenshots/story/t<time>.png  (needs serve.mjs on :8091)
import { createRequire } from "module";
import fs from "fs";
import path from "path";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const OUT = path.join(ROOT, "screenshots", "story"); fs.mkdirSync(OUT, { recursive: true });
const times = process.argv.slice(2).map(Number).filter((n) => !isNaN(n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const pg = await b.newPage();
pg.on("pageerror", (e) => console.error("page:", e.message)); pg.on("console", (m) => m.type() === "error" && console.error("console:", m.text()));
const CH = process.env.CH || "opening"; // CH=stranger node tools/shot-story.mjs 4 9 ... (a chapter)
await pg.goto(`http://localhost:8091/film.html?film=story&ch=${CH}&export&${Date.now()}`);
await pg.waitForFunction("window.vcReady", { timeout: 60000 });
console.log("duration", await pg.evaluate(() => window.vc.duration));
for (const t of times) {
  const d = await pg.evaluate((t) => window.vc.frame(t), t);
  const f = path.join(OUT, `${CH === "opening" ? "" : CH + "-"}t${t}.png`); fs.writeFileSync(f, Buffer.from(d.split(",")[1], "base64")); console.log(f);
}
await b.close();
