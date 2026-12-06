"""Backdrops for the hero's story (art/hero/): a humble tree wizard's storybook wood, his family's graves, a memory,
and the road out toward the castle. Painted with the local Stable Diffusion; --finish turns each pick into pixel art
with its own small palette (the wood stays warm; the cutscene darkens and tints it in code when Morvane's pulse hits).

Usage:  python tools/sd_hero.py [scene ...]     render 2 candidates per scene into art/hero/raw/
        python tools/sd_hero.py --finish        pixel-art the picks (PICKS) into art/hero/<scene>.png and <scene>-v.png
"""
import sys, random, time
from pathlib import Path
import sd_cutscene as sd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "art" / "hero" / "raw"; RAW.mkdir(parents=True, exist_ok=True)
sd.RAW = RAW
WARM = ("storybook watercolor illustration, soft painterly brushwork, warm golden evening light, cozy, gentle, whimsical, "
        "classic children's book style, high detail, masterpiece")
DARK = ("dark fantasy digital painting, moody, dramatic lighting, volumetric fog, deep purple, black and grey palette, "
        "glowing violet magic, high detail, cinematic composition, masterpiece")
NEG = sd.NEG.replace("daylight, blue sky, cartoon, anime, ", "")
SCENES = {  # name: (prompt, style, extra negative)
    "home": ("a huge ancient oak tree in a peaceful woodland glade, a round wooden door and little round windows glowing with "
             "lantern light built into its trunk, a small vegetable garden, a winding dirt path, soft rolling hills, fireflies", WARM, ", people, person"),
    "graves": ("two small graves under a weeping willow at the edge of a peaceful woodland meadow, a simple wooden cross and a "
               "small round headstone, wildflowers growing around them, golden evening light", WARM, ", people, person"),
    "memory": ("a husband in a dark pointed wizard hat and robe and his wife with long auburn hair, seen from behind, sitting "
               "close together in a golden meadow at sunset, a small scruffy terrier dog beside them, backlit, nostalgic, peaceful", WARM,
               ", two women, girls, children, faces"),
    "road": ("a forest path leading out of a dark woodland at night toward a distant huge gothic castle on a mountain, "
             "a swirling violet storm above the castle, violet lightning", DARK, ", people, person, green"),
}
PICKS = {"home": 1970929254, "graves": 1803075312, "memory": 1729212533, "road": 1029738074}
FOCUS_X = {"home": 0.62, "graves": 0.55, "memory": 0.4, "road": 0.4}

def finish(name, seed):
    from PIL import Image, ImageEnhance
    src = Image.open(RAW / f"{name}_{seed}.png").convert("RGB")
    def px(im, n):
        im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.1)).enhance(1.05)
        pal = im.quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        return im.quantize(palette=pal, dither=Image.Dither.FLOYDSTEINBERG).convert("RGB")
    out = ROOT / "art" / "hero"
    px(src.resize((480, 270), Image.LANCZOS), 40).save(out / f"{name}.png", optimize=True)
    cw = src.height * 270 / 480; x0 = min(max(0, FOCUS_X[name] * src.width - cw / 2), src.width - cw)
    px(src.crop((round(x0), 0, round(x0 + cw), src.height)).resize((270, 480), Image.LANCZOS), 40).save(out / f"{name}-v.png", optimize=True)
    return out / f"{name}.png"

if __name__ == "__main__":
    if sys.argv[1:2] == ["--finish"]:
        for n, seed in PICKS.items(): print(finish(n, seed))
        sys.exit()
    for name in sys.argv[1:] or list(SCENES):
        prompt, style, neg = SCENES[name]
        sd.STYLE = style; sd.NEG = NEG + neg
        for k in range(3 if name == "memory" else 2):
            seed = random.randint(1, 2**31); t = time.time()
            p = sd.render(name, prompt, seed)
            print(f"{name}: {p.name} ({time.time() - t:.0f}s)", flush=True)
