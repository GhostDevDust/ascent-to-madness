// Renders the game's films to video: every frame from film.html (frame-exact, 30 fps), the soundtrack from an
// OfflineAudioContext, then ffmpeg scales the pixel art up 4x with hard edges and levels the sound for social apps.
//   node tools/export-film.mjs [villain|hero|prologue] [v|h]
//   villain -> exports/morvane-short.mp4 (1080x1920) + exports/morvane-16x9.mp4 (1920x1080)
//   hero    -> exports/hero-short.mp4 + exports/hero-16x9.mp4;  prologue (both films) -> exports/prologue-*.mp4
//   story   -> exports/opening-16x9.mp4 (the painted opening; 16:9 only, drawn at 1280x720 and scaled smooth)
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
const film = ["villain", "hero", "prologue", "memory1", "memory2", "story"].includes(process.argv[2]) ? process.argv[2] : "villain";
const modeArg = process.argv.find((a) => a === "v" || a === "h");
const modes = film === "story" ? ["h"] : modeArg ? [modeArg] : ["v", "h"];
const base = { villain: "morvane", hero: "hero", prologue: "prologue", memory1: "memory-1", memory2: "memory-2", story: "opening" }[film];
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
for (const mode of modes) {
  const pg = await b.newPage();
  pg.on("pageerror", (e) => console.error("page:", e.message));
  await pg.goto(`http://localhost:8091/film.html?film=${film}&export${mode === "h" ? "&h" : ""}&${Date.now()}`);
  await pg.waitForFunction("window.vcReady", { timeout: 30000 });
  const { W, H, duration } = await pg.evaluate(() => ({ W: window.vc.W, H: window.vc.H, duration: window.vc.duration }));
  const wav = path.join(OUT, `.${base}-${mode}.wav`);
  fs.writeFileSync(wav, Buffer.from(await pg.evaluate(() => window.vc.audio()), "base64"));
  const file = path.join(OUT, `${base}-${mode === "v" ? "short" : "16x9"}.mp4`);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-", "-i", wav,
    "-vf", W >= 1000 ? `scale=1920:1080:flags=lanczos,format=yuv420p` : `scale=${W * 4}:${H * 4}:flags=neighbor,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-r", String(FPS),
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
