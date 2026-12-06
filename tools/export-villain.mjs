// Renders Morvane's entrance to video: every frame from villain.html (frame-exact, 30 fps), the soundtrack from an
// OfflineAudioContext, then ffmpeg scales the pixel art up 4x with hard edges.
//   node tools/export-villain.mjs            -> exports/morvane-short.mp4 (1080x1920) and exports/morvane-16x9.mp4 (1920x1080)
//   node tools/export-villain.mjs v|h        -> just one of them
// Needs the game's server running (Play.cmd / serve.mjs on :8091), Chrome, ffmpeg, and puppeteer-core (from studio/cutout).
import { createRequire } from "module";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
const require = createRequire("C:/Users/dustn/code/studio/cutout/node_modules/");
const puppeteer = require("puppeteer-core");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const OUT = path.join(ROOT, "exports"); fs.mkdirSync(OUT, { recursive: true });
const FPS = 30;
const modes = process.argv[2] ? [process.argv[2]] : ["v", "h"];
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
for (const mode of modes) {
  const pg = await b.newPage();
  pg.on("pageerror", (e) => console.error("page:", e.message));
  await pg.goto(`http://localhost:8091/villain.html?export${mode === "h" ? "&h" : ""}&${Date.now()}`);
  await pg.waitForFunction("window.vcReady", { timeout: 30000 });
  const { W, H, duration } = await pg.evaluate(() => ({ W: window.vc.W, H: window.vc.H, duration: window.vc.duration }));
  const wav = path.join(OUT, `.morvane-${mode}.wav`);
  fs.writeFileSync(wav, Buffer.from(await pg.evaluate(() => window.vc.audio()), "base64"));
  const file = path.join(OUT, mode === "v" ? "morvane-short.mp4" : "morvane-16x9.mp4");
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-", "-i", wav,
    "-vf", `scale=${W * 4}:${H * 4}:flags=neighbor,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-r", String(FPS),
    "-af", "loudnorm=I=-14:TP=-2:LRA=11,alimiter=limit=0.7:level=false", "-ar", "48000", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] });
  const n = Math.round(duration * FPS);
  for (let i = 0; i < n; i++) {
    const d = await pg.evaluate((t) => window.vc.frame(t), i / FPS);
    if (!ff.stdin.write(Buffer.from(d.split(",")[1], "base64"))) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 150 === 0) process.stdout.write(`${mode}: ${i}/${n}\n`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  fs.unlinkSync(wav);
  console.log("wrote", file);
  await pg.close();
}
await b.close();
