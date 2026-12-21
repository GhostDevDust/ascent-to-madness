"""The explore-view wizard, painted by the local Stable Diffusion.

Each pose starts as the game's own 64px pixel wizard (tools/export-wizard-src.mjs -> art/hero-sd/src/), smoothed and
scaled up; SD repaints it with the same seed and prompt (img2img + canny ControlNet, as tools/sd_painted.py), and the
pose's own silhouette cuts it out. The robe stays the default purple and the glow the default green: the game recolours
both to the player's colour at load (shared/hd-wizard-art.js). Frames are packed 128 px to a cell, feet at row 122.

  python tools/sd_wizard.py [pose ...] [--seed N]   -> art/hero-sd/wizard.png + wizard.json (+ raw/)
"""
import json, sys, time
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np
import sd_painted as sd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "art" / "hero-sd"; SRC = OUT / "src"; RAW = OUT / "raw"
RAW.mkdir(parents=True, exist_ok=True)
sd.ART = RAW
BG = (42, 39, 51)
DIRS = ["down", "up", "right"]
POSES = ["idle", "walk0", "walk1", "walk2", "walk3", "swing0", "swing1", "cast"]
CELL = 128
sd.NEG = ("text, letters, watermark, signature, frame, border, blurry, lowres, jpeg artifacts, beard, old man, wrinkles, girl, woman, "
          "doll, toy, 3d render, plastic, big eyes, fire, flame, torch, crystal, cross, sword, spear, axe, smile, grin, "
          "blonde, white hair, grey hair, extra limbs, extra arms, multiple figures, background scenery, floor, red, orange, cartoon, chibi")
VIEW = {"down": "front view, facing the viewer", "up": "back view, seen from behind", "right": "side view, facing right"}
PROMPT = ("a young man, a wizard with short messy black hair and no beard, wearing a long deep purple robe and a tall pointed purple "
          "wizard hat with a bright green band, holding a crooked wooden branch for a staff, its top a gnarled ball of roots, {view}, full body, "
          "dark fantasy game character sprite in the style of octopath traveler, hand painted illustration, rich shading, soft rim light, highly detailed, clean ink outlines, plain dark background")

def silhouette(im):
    a = np.abs(np.asarray(im.convert("RGB"), np.int16) - np.array(BG, np.int16)).sum(-1) > 18
    return Image.fromarray((a * 255).astype(np.uint8))

# every pose is painted from the same crop of the 64 px frame (so the scale matches across poses), scaled up to fill 512
BOX = (2, 0, 62, 64)  # x0, y0, x1, y1 in the 64 px frame: wide enough for a swung staff
def paint(name, seed, denoise=0.5, strength=0.85):
    src = Image.open(SRC / f"{name}.png").convert("RGB").resize((64, 64), Image.NEAREST).crop(BOX)
    w, h = src.size; S = 512
    big = Image.new("RGB", (S, S), BG); sc = S / max(w, h)
    up = src.resize((round(w * sc), round(h * sc)), Image.BICUBIC).filter(ImageFilter.GaussianBlur(2.2)); big.paste(up, ((S - up.width) // 2, S - up.height))
    hard = Image.new("RGB", (S, S), BG); hard.paste(src.resize((round(w * sc), round(h * sc)), Image.NEAREST), ((S - up.width) // 2, S - up.height))
    d = name.split("-")[0]
    out = sd.img2img_canny(big, PROMPT.format(view=VIEW[d]), seed, denoise, strength).resize((S, S), Image.LANCZOS).convert("RGBA")
    mask = silhouette(hard).filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(2))
    out.putalpha(mask)
    # back onto the 64-unit frame the pixel wizard stands in, at 8x (512 x 512): the painted crop goes where the crop came from
    fig = out.crop(((S - up.width) // 2, S - up.height, (S - up.width) // 2 + up.width, S)).resize((8 * w, 8 * h), Image.LANCZOS)
    frame = Image.new("RGBA", (512, 512)); frame.alpha_composite(fig, (8 * BOX[0], 8 * BOX[1]))
    frame.save(RAW / f"{name}-{seed}.png")
    return frame

BOB = {"walk1": -1, "walk3": -1} # the pixel wizard bobs up a pixel on these steps (hd-wizard.js)
def steady(frames):
    """Walk frames painted separately come out with a different staff head or face, which flickers as you walk. Keep the
    standing pose's painting above the knees (moved by the walk's one-pixel bob) and the walk's own painting below,
    feathered together across the robe."""
    out = dict(frames)
    for d in DIRS:
        idle = frames.get(f"{d}-idle")
        if idle is None: continue
        for p in POSES:
            if not p.startswith("walk") or f"{d}-{p}" not in frames: continue
            walk = frames[f"{d}-{p}"].convert("RGBA"); top = Image.new("RGBA", idle.size); top.alpha_composite(idle.convert("RGBA"), (0, 8 * BOB.get(p, 0)))
            ramp = np.clip((np.arange(512) - 330) / 60, 0, 1)[:, None] # 0 above y 330 (all standing pose), 1 below y 390 (all walk)
            a, b = np.asarray(top, np.float32), np.asarray(walk, np.float32)
            out[f"{d}-{p}"] = Image.fromarray((a * (1 - ramp[..., None]) + b * ramp[..., None]).astype(np.uint8), "RGBA")
    return out

def pack(frames):
    frames = steady(frames)
    sheet = Image.new("RGBA", (CELL * len(POSES), CELL * len(DIRS)))
    for name, im in frames.items():
        d, p = name.split("-")
        cell = im.resize((CELL, CELL), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.0, 50, 2))
        sheet.paste(cell, (POSES.index(p) * CELL, DIRS.index(d) * CELL))
    sheet.save(OUT / "wizard.png", optimize=True)
    (OUT / "wizard.json").write_text(json.dumps({"file": "wizard.png", "cell": CELL, "feet": 122, "dirs": DIRS, "poses": POSES}))

def repack_from_raw(seed_of):
    """pack the sheet from raw/ (seed_of: pose name -> the seed whose painting to use)"""
    pack({n: Image.open(RAW / f"{n}-{seed_of(n)}.png") for n in [f"{d}-{p}" for d in DIRS for p in POSES]})

def match(names, base_seed, tries):
    """for walk frames that came out unlike the standing pose (a different staff head, a different face), paint them with
    a few more seeds and keep whichever is closest to that direction's idle frame"""
    pick = {}
    for n in names:
        d = n.split("-")[0]
        ref = np.asarray(Image.open(RAW / f"{d}-idle-{base_seed}.png").convert("RGBA"), np.float32)
        best = None
        for sd_ in [base_seed] + tries:
            f = RAW / f"{n}-{sd_}.png"
            im = Image.open(f) if f.exists() else paint(n, sd_)
            a = np.asarray(im.convert("RGBA"), np.float32)
            m = (ref[..., 3] > 0) | (a[..., 3] > 0)
            diff = np.abs(a[..., :3] - ref[..., :3])[m].mean()
            print(f"  {n} seed {sd_}: {diff:.1f}", flush=True)
            if best is None or diff < best[0]: best = (diff, sd_)
        pick[n] = best[1]
    (OUT / "picks.json").write_text(json.dumps(pick))
    repack_from_raw(lambda n: pick.get(n, base_seed))
    print("picked", pick)

if __name__ == "__main__":
    if "--match" in sys.argv:  # python tools/sd_wizard.py --match: repaint the walk frames until they look like the idle ones
        match([f"{d}-walk{i}" for d in DIRS for i in (1, 2, 3)], 4242, [11, 23, 57, 91])
        sys.exit()
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 4242
    args = [a for a in args if a != str(seed)]
    names = args or [f"{d}-{p}" for d in DIRS for p in POSES]
    frames = {}
    for n in names:
        t = time.time(); frames[n] = paint(n, seed); print(f"  {n} ({time.time() - t:.0f}s)", flush=True)
    if not args: pack(frames)
    else: print("test run: not packed")
