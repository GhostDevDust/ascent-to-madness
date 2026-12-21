"""The castle's side view, painted by the local Stable Diffusion: the wall, doorways, a locked door, pillars, windows and
torch sconces, in the castle's palette (purples, stone greys, bright green torchlight).

Each piece starts from a plain shape drawn here (so its outline is exact), SD repaints it (img2img + canny ControlNet,
the same as tools/sd_painted.py), then the shape's own mask cuts it out. Textures are cut on their brick grid and feathered so they repeat with no seam.

  python tools/sd_castle_side.py [name ...] [--seed N]   -> art/castle-side/<name>-<seed>.png, and <name>.png (the one
                                                          the game loads; re-run to replace it)
"""
import sys, random, time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import sd_painted as sd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "art" / "castle-side"; OUT.mkdir(parents=True, exist_ok=True)
sd.ART = OUT
sd.STYLE = ("dark gothic castle interior, ink illustration, heavy black ink outlines, crosshatching in the shadows, "
            "limited palette of deep purple, violet and cold grey stone, faint green torchlight, grainy texture, "
            "detailed dark fantasy game art, masterpiece")
sd.NEG = ("text, letters, watermark, signature, logo, frame, border, blurry, lowres, jpeg artifacts, photo, 3d render, "
          "people, person, figure, skeleton, character, red, orange, yellow, daylight, blue sky")

PURPLE = [(14, 10, 22), (42, 31, 61), (75, 58, 107), (122, 100, 163)]
STONE = [(30, 28, 38), (58, 58, 70), (94, 94, 110), (154, 154, 168)]
INK = (14, 10, 22)

def bricks(d, x0, y0, x1, y1, bw, bh, rng, cols=STONE):
    for row in range(int((y1 - y0) / bh) + 1):
        y = y0 + row * bh; off = bw // 2 if row % 2 else 0
        for x in range(x0 - bw + off, x1, bw):
            c = tuple(int(v * (0.8 + rng.random() * 0.4)) for v in cols[1])
            d.rectangle([x + 2, y + 2, x + bw - 2, y + bh - 2], fill=c)
        d.line([(x0, y), (x1, y)], fill=INK, width=3)
        for x in range(x0 - bw + off, x1, bw): d.line([(x, y), (x, y + bh)], fill=INK, width=3)

def arch_path(x0, y0, x1, y1, n=24):
    """an arch (round top) as a polygon"""
    import math
    r = (x1 - x0) / 2; cx = x0 + r; pts = [(x0, y1), (x0, y0 + r)]
    pts += [(cx - r * math.cos(math.pi * k / n), y0 + r - r * math.sin(math.pi * k / n)) for k in range(n + 1)]
    return pts + [(x1, y0 + r), (x1, y1)]

# ---------- the pieces: (size, prompt, source(rng) -> (image, mask or None), denoise, control strength) ----------
def wall(rng):
    im = Image.new("RGB", (512, 512), STONE[1]); d = ImageDraw.Draw(im)
    bricks(d, 0, 0, 512, 512, 64, 32, rng)
    return im, None

def doorway(rng):
    W, H = 256, 384; im = Image.new("RGB", (W, H), STONE[1]); d = ImageDraw.Draw(im)
    bricks(d, 0, 0, W, H, 48, 24, rng)
    d.polygon(arch_path(20, 10, W - 20, H), fill=STONE[2], outline=INK)          # the stone ring
    for k in range(13):  # voussoirs
        import math; a = math.pi * k / 12; r0, r1 = (W - 40) / 2, (W - 40) / 2 - 26; cx, cy = W / 2, 10 + (W - 40) / 2
        d.line([(cx - r0 * math.cos(a), cy - r0 * math.sin(a)), (cx - r1 * math.cos(a), cy - r1 * math.sin(a))], fill=INK, width=3)
    d.polygon(arch_path(46, 36, W - 46, H), fill=(8, 6, 12))                      # the dark beyond
    for y in range(H - 60, H, 14): d.line([(46, y), (W - 46, y)], fill=PURPLE[1], width=2)  # steps into the dark
    mask = Image.new("L", (W, H), 0); ImageDraw.Draw(mask).polygon(arch_path(20, 10, W - 20, H), fill=255)
    return im, mask

def door(rng):
    W, H = 256, 384; im, mask = doorway(rng); d = ImageDraw.Draw(im)
    d.polygon(arch_path(46, 36, W - 46, H), fill=(58, 34, 22))                   # oak planks
    for x in range(56, W - 46, 26): d.line([(x, 60), (x, H)], fill=(30, 18, 12), width=3)
    for y in (120, 250, 340): d.rectangle([46, y, W - 46, y + 12], fill=STONE[0], outline=INK)  # iron bands
    d.ellipse([W - 90, 220, W - 70, 240], fill=STONE[3], outline=INK)            # ring pull
    return im, mask

def pillar(rng):
    W, H = 256, 768; im = Image.new("RGB", (W, H), (0, 0, 0)); d = ImageDraw.Draw(im)
    shaft = [70, 90, W - 70, H - 90]
    d.rectangle(shaft, fill=STONE[2]); d.rectangle([W / 2 + 10, 90, W - 70, H - 90], fill=STONE[1])
    for x in range(84, W - 70, 22): d.line([(x, 96), (x, H - 96)], fill=STONE[0], width=3)  # fluting
    for (y0, y1, ins) in [(20, 60, 20), (60, 90, 40), (H - 90, H - 60, 40), (H - 60, H - 20, 20)]:
        d.rectangle([ins, y0, W - ins, y1], fill=STONE[2], outline=INK, width=3)
    mask = Image.new("L", (W, H), 0); md = ImageDraw.Draw(mask)
    md.rectangle(shaft, fill=255)
    for (y0, y1, ins) in [(20, 60, 20), (60, 90, 40), (H - 90, H - 60, 40), (H - 60, H - 20, 20)]: md.rectangle([ins, y0, W - ins, y1], fill=255)
    return im, mask

def window(rng):
    W, H = 256, 384; im = Image.new("RGB", (W, H), STONE[1]); d = ImageDraw.Draw(im)
    bricks(d, 0, 0, W, H, 48, 24, rng)
    d.polygon(arch_path(36, 20, W - 36, H - 30), fill=STONE[2], outline=INK)
    d.polygon(arch_path(58, 42, W - 58, H - 50), fill=(26, 32, 60))              # night sky
    d.ellipse([W / 2 - 10, 90, W / 2 + 40, 140], fill=(216, 216, 224))           # the moon
    d.line([(W / 2, 42), (W / 2, H - 50)], fill=INK, width=8); d.line([(58, 200), (W - 58, 200)], fill=INK, width=8)  # mullions
    d.rectangle([28, H - 50, W - 28, H - 30], fill=STONE[2], outline=INK, width=3)  # sill
    mask = Image.new("L", (W, H), 0); md = ImageDraw.Draw(mask)
    md.polygon(arch_path(36, 20, W - 36, H - 30), fill=255); md.rectangle([28, H - 50, W - 28, H - 30], fill=255)
    return im, mask

def sconce(rng):
    W, H = 256, 256; im = Image.new("RGB", (W, H), STONE[1]); d = ImageDraw.Draw(im)
    d.rectangle([108, 120, 148, 220], fill=STONE[0], outline=INK, width=3)       # the wall plate
    d.polygon([(90, 110), (166, 110), (150, 140), (106, 140)], fill=STONE[2], outline=INK)  # the cup
    d.line([(128, 140), (128, 190)], fill=STONE[0], width=10)
    d.polygon([(128, 30), (150, 80), (138, 110), (118, 110), (106, 80)], fill=(57, 255, 106))  # green flame (cut later, drawn live)
    mask = Image.new("L", (W, H), 0); md = ImageDraw.Draw(mask)
    md.rectangle([108, 120, 148, 220], fill=255); md.polygon([(90, 110), (166, 110), (150, 140), (106, 140)], fill=255); md.rectangle([120, 138, 136, 192], fill=255)
    return im, mask

def bookcase(rng):
    """a tall oak bookcase, four shelves of books (the library's shelves, in the side view and the 3D views)"""
    W, H = 256, 384; im = Image.new("RGB", (W, H), (26, 18, 12)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W - 1, H - 1], fill=(64, 42, 24), outline=INK, width=4)                 # the case
    d.rectangle([18, 18, W - 19, H - 19], fill=(20, 13, 9))                                     # the dark inside
    shelf_y = [18 + k * (H - 36) / 4 for k in range(5)]
    cols = [(97, 28, 60), (40, 70, 52), (75, 58, 107), (122, 100, 163), (90, 60, 30), (150, 130, 90), (60, 40, 70), (30, 90, 60)]
    for k in range(4):
        y0, y1 = shelf_y[k] + 8, shelf_y[k + 1] - 4; x = 22
        while x < W - 26:
            w = rng.randint(10, 22); h = rng.randint(int((y1 - y0) * 0.7), int(y1 - y0)); c = cols[rng.randrange(len(cols))]
            if rng.random() < 0.08: x += w; continue                                            # a gap
            tilt = rng.random() < 0.1
            d.rectangle([x, y1 - h, x + w - 2, y1], fill=c, outline=INK, width=2)
            d.line([(x + 2, y1 - h + 8), (x + w - 4, y1 - h + 8)], fill=tuple(min(255, v + 60) for v in c), width=2)  # a band on the spine
            x += w
        d.rectangle([14, shelf_y[k + 1] - 4, W - 15, shelf_y[k + 1] + 6], fill=(90, 62, 36), outline=INK, width=2)  # the shelf
    return im, None

PIECES = {
    "bookcase": ("a tall dark oak bookcase full of old leather books on four shelves, gothic library, front view, evenly lit", bookcase, 0.55, 0.8),
    "wall": ("flat front view of a castle hall wall of large dark grey and purple stone blocks, cracked, mossy, damp, evenly lit, seamless texture", wall, 0.7, 0.75),
    "doorway": ("a gothic stone archway in a castle wall, carved voussoirs, a dark passage beyond with steps, front view", doorway, 0.62, 0.8),
    "door": ("a heavy arched oak door with black iron bands and a ring pull, set in a gothic stone arch, front view, locked", door, 0.6, 0.8),
    "pillar": ("a tall fluted gothic stone column with a carved capital and base, front view, dark grey stone", pillar, 0.6, 0.8),
    "window": ("a tall gothic arched castle window with stone mullions, night sky and a pale moon outside, front view", window, 0.6, 0.8),
    "sconce": ("a black iron wall torch sconce on a stone wall, front view", sconce, 0.55, 0.85),
}

def make(name, seed):
    prompt, src, denoise, strength = PIECES[name]
    im, mask = src(random.Random(seed))
    out = sd.img2img_canny(im, prompt, seed, denoise, strength).resize(im.size, Image.LANCZOS)
    if mask is None and name == "wall":  # a texture: make its edges meet (see tile_bricks)
        out = sd.tile_bricks(out)
    elif mask is not None:  # a cut-out piece
        out = out.convert("RGBA"); out.putalpha(mask.filter(ImageFilter.GaussianBlur(0.6)))
    dest = OUT / f"{name}-{seed}.png"; out.save(dest, optimize=True)
    out.save(OUT / f"{name}.png", optimize=True)
    return dest

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else random.randint(1, 2**31)
    if "--seed" in sys.argv: args = [a for a in args if a != str(seed)]
    for name in args or list(PIECES):
        t = time.time(); print(f"{name}: {make(name, seed)} ({time.time() - t:.0f}s)", flush=True)
