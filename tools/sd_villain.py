"""Backdrops for the villain's entrance (art/villain/): painted with the local Stable Diffusion, then cut down to
the game's palette with Morvane's violet in place of the green. Characters and effects are drawn by the game itself.

Usage:  python tools/sd_villain.py [scene ...]     render 2 candidates per scene into art/villain/raw/
        python tools/sd_villain.py --finish        pixel-art the picks (PICKS) into art/villain/<scene>.png
"""
import sys, random, time
from pathlib import Path
import sd_cutscene as sd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "art" / "villain" / "raw"; RAW.mkdir(parents=True, exist_ok=True)
sd.RAW = RAW
sd.STYLE = ("dark fantasy digital painting, moody, dramatic lighting, volumetric fog, deep purple, black and grey palette, "
            "glowing violet magic, high detail, cinematic composition, masterpiece")
sd.NEG += ", people, person, character, figure, green"

SCENES = {
    "graveyard": "a haunted graveyard at night, rows of crooked cracked tombstones and stone crosses, dead twisted trees, "
                 "low fog on the ground, stormy violet sky, a dark hill on the horizon with a faint violet glow",
    "hill": "a ring of ancient broken standing stones on a barren rocky hilltop at night, cracked earth, "
            "a colossal swirling violet storm vortex in the sky above it, violet lightning, wind-blown dust",
    "sky": "looking up at a stormy night sky, enormous swirling dark violet vortex of clouds, violet lightning bolts, "
           "dramatic, epic, no ground",
    "ridge": "a rocky cliff edge at night overlooking a vast valley, a distant huge gothic castle on a crag, "
             "violet storm clouds swirling above the castle, full moon behind clouds",
}
PICKS = {"graveyard": 1716971531, "hill": 2071782617, "sky": 551157041, "ridge": 57937835}
# where to centre the vertical (Short) crop, 0..1 across the picture
FOCUS_X = {"graveyard": 0.38, "hill": 0.45, "sky": 0.55, "ridge": 0.78}
PULSE = (0.38, 0.42)  # where the violet pulse comes from in the graveyard picture (the glow behind the big tree)
VIOLET = ["#12041f", "#2a0a4a", "#45127a", "#6419ad", "#8a2be2", "#a95bff", "#c992ff", "#e9d2ff"]
PALETTE = sd.PALETTE[:18] + sd.PALETTE[26:] + VIOLET  # purples, greys, bone and violet (no green: this is his colour)

def finish(name, seed):
    from PIL import Image, ImageEnhance
    import numpy as np
    src = Image.open(RAW / f"{name}_{seed}.png").convert("RGB")
    pal = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in PALETTE], np.float32)
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16 - 0.5
    def quant(im):
        im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.2)).enhance(1.1)
        a = np.asarray(im).astype(np.float32); h, w, _ = a.shape
        a = a + np.tile(bayer, (h // 4 + 1, w // 4 + 1))[:h, :w, None] * 20
        d = ((a[:, :, None, :] - pal[None, None]) ** 2 * np.array([0.35, 0.45, 0.2])).sum(-1)
        return Image.fromarray(pal[d.argmin(-1)].astype(np.uint8))
    out = ROOT / "art" / "villain"
    quant(src.resize((480, 270), Image.LANCZOS)).save(out / f"{name}.png", optimize=True)
    cw = src.height * 270 / 480; x0 = min(max(0, FOCUS_X[name] * src.width - cw / 2), src.width - cw)
    quant(src.crop((round(x0), 0, round(x0 + cw), src.height)).resize((270, 480), Image.LANCZOS)).save(out / f"{name}-v.png", optimize=True)
    if name == "graveyard":
        import json
        json.dump({"h": list(PULSE), "v": [(PULSE[0] * src.width - x0) / cw, PULSE[1]]}, open(out / "focus.json", "w"))
    return out / f"{name}.png"

if __name__ == "__main__":
    if sys.argv[1:2] == ["--finish"]:
        for n, seed in PICKS.items(): print(finish(n, seed))
        sys.exit()
    for name in sys.argv[1:] or list(SCENES):
        for k in range(2):
            seed = random.randint(1, 2**31); t = time.time()
            p = sd.render(name, SCENES[name], seed)
            print(f"{name}: {p.name} ({time.time() - t:.0f}s)", flush=True)
