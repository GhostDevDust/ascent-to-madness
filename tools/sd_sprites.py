"""The rest of the 3D views' little sprites (spider, slime, bat, gargoyle; potions, keys, books, chests, urns...),
painted by the local Stable Diffusion from the pixel originals (tools/export-sprite-src.mjs -> art/sprites-sd/src/).

Each is smoothed up from its own pixels, repainted (img2img + canny, as tools/sd_painted.py) with a prompt of its own,
cut out by its own silhouette, and packed at 8x its original size into art/sprites-sd/sheet.png + sheet.json
({ name: [x, y, w, h] }), so the game can draw it anywhere the pixel sprite went (shared/sd-sprites.js).

  python tools/sd_sprites.py [name ...] [--seed N]
"""
import json, sys, time
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np
import sd_painted as sd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "art" / "sprites-sd"; SRC = OUT / "src"; RAW = OUT / "raw"
RAW.mkdir(parents=True, exist_ok=True)
sd.ART = RAW
BG = (42, 39, 51)
STYLE = "dark fantasy game sprite, hand painted illustration, rich shading, highly detailed, clean ink outlines, centered, plain dark background"
sd.NEG = ("text, letters, watermark, signature, frame, border, blurry, lowres, jpeg artifacts, photo, 3d render, multiple objects, "
          "duplicate, background scenery, floor, table, hands, person, cartoon, chibi, cute")
P = {
    "spider": ("a giant spider seen from the front, eight long jointed hairy legs spread out wide, round purple-black body, a cluster of glowing green eyes, white fangs", 0.55),
    "slime": ("a glossy translucent green slime blob monster with two small dark eyes, glistening wet highlights", 0.55),
    "bat": ("a purple-black bat with leathery spread wings and glowing green eyes, front view", 0.55),
    "bat-roost": ("a small purple-black bat hanging upside down from its feet, asleep, wings wrapped around its body like a cloak", 0.68),
    "gargoyle": ("a crouching grey stone gargoyle with bat wings and glowing green eyes, carved stone, front view", 0.55),
    "gargoyle_atk": ("a crouching grey stone gargoyle with bat wings, glowing green eyes and its mouth open spitting green fire, carved stone, front view", 0.55),
    "potion": ("a small round glass potion bottle with a cork stopper, filled with glowing green liquid", 0.6),
    "heart": ("a heart-shaped glowing green crystal, a smooth faceted gem shaped like a heart, sparkling", 0.72),
    "key": ("an ornate old iron dungeon key with a green glow", 0.6),
    "tome": ("a thick purple leather spellbook with a glowing green rune on the cover", 0.6),
    "scroll": ("an old tan parchment scroll, half unrolled, with wooden rollers at both ends and a glowing green magic rune written on it", 0.7),
    "elixir": ("a glass flask of glowing golden-green elixir with a gold cork", 0.6),
    "ether": ("a small round glass bottle of swirling violet ether with a cork", 0.6),
    "flask": ("a pale glass flask with crackling blue-white lightning trapped inside", 0.6),
    "waystone": ("a small grey standing rune stone carved with a glowing green sigil", 0.6),
    "eye": ("a magic seer's eye amulet, a glowing green eye set in a silver frame", 0.6),
    "feather": ("a phoenix feather, fiery orange red and gold", 0.6),
    "egg": ("a pale speckled monster egg with glowing green markings", 0.6),
    "chest": ("a dark wooden treasure chest bound with iron bands and a glowing green lock, closed", 0.55),
    "chest_open": ("an open dark wooden treasure chest bound with iron, glowing green light inside", 0.55),
    "urn": ("a grey clay burial urn with a purple band around it", 0.55),
    "urn_broken": ("shattered shards of a grey clay urn lying in a heap", 0.6),
    "staff": ("a gnarled crooked wooden wizard staff with a knot of roots on top and a faint green glow", 0.55),
}
def prompt_for(name):
    key = name if name in P else name.split("-")[0]
    p, dn = P[key]
    return f"{p}, {STYLE}", dn

def silhouette(im):
    a = np.abs(np.asarray(im.convert("RGB"), np.int16) - np.array(BG, np.int16)).sum(-1) > 18
    return Image.fromarray((a * 255).astype(np.uint8))

def paint(name, seed):
    src = Image.open(SRC / f"{name}.png").convert("RGB")
    meta = json.loads((SRC / f"{name}.json").read_text()); w, h, k = meta["w"], meta["h"], meta["k"]
    x0, y0 = round((512 - w * k) / 2), 512 - 16 - h * k
    small = src.crop((x0, y0, x0 + w * k, y0 + h * k)).resize((w, h), Image.NEAREST)
    init = Image.new("RGB", (512, 512), BG); init.paste(small.resize((w * k, h * k), Image.BICUBIC).filter(ImageFilter.GaussianBlur(k / 5)), (x0, y0))
    text, dn = prompt_for(name)
    out = sd.img2img_canny(init, text, seed, dn, 0.8).resize((512, 512), Image.LANCZOS).convert("RGBA")
    out.putalpha(silhouette(src).filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(2.5)))
    out.save(RAW / f"{name}-{seed}.png")
    return out.crop((x0, y0, x0 + w * k, y0 + h * k)).resize((w * 8, h * 8), Image.LANCZOS)

def cell_from_raw(name, seed):
    """the packed cell for a painting already in raw/ (so a few can be redone without repainting the rest)"""
    meta = json.loads((SRC / f"{name}.json").read_text()); w, h, k = meta["w"], meta["h"], meta["k"]
    x0, y0 = round((512 - w * k) / 2), 512 - 16 - h * k
    return Image.open(RAW / f"{name}-{seed}.png").crop((x0, y0, x0 + w * k, y0 + h * k)).resize((w * 8, h * 8), Image.LANCZOS)

def cool(im):
    """no reds or oranges in the castle (the spiders' fangs): warm colours go to bone"""
    a = np.asarray(im.convert("RGBA")).astype(np.float32); rgb = a[..., :3] / 255
    mx, mn = rgb.max(-1), rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-6)
    warm = (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 0] > rgb[..., 2] * 1.25) & (sat > 0.35)
    lum = 0.3 * rgb[..., :1] + 0.59 * rgb[..., 1:2] + 0.11 * rgb[..., 2:3]
    a[..., :3] = np.where(warm[..., None], np.concatenate([lum * 0.95, lum * 0.92, lum * 0.85], -1), rgb) * 255
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")

def pack(cells):
    cells = {n: im if n == "feather" else cool(im) for n, im in cells.items()} # (the phoenix feather is meant to burn orange)
    sw = 1024; x = y = rowh = 0; rects = {}
    for name, im in cells.items():
        if x + im.width > sw: x = 0; y += rowh + 2; rowh = 0
        rects[name] = [x, y, im.width, im.height]; x += im.width + 2; rowh = max(rowh, im.height)
    sheet = Image.new("RGBA", (sw, y + rowh))
    for name, im in cells.items(): sheet.paste(im, tuple(rects[name][:2]))
    sheet.save(OUT / "sheet.png", optimize=True)
    (OUT / "sheet.json").write_text(json.dumps({"file": "sheet.png", "frames": rects}))

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 777
    args = [a for a in args if a != str(seed)]
    names = args or sorted(p.stem for p in SRC.glob("*.png"))
    cells = {}
    for n in names:
        t = time.time(); cells[n] = paint(n, seed); print(f"  {n} ({time.time() - t:.0f}s)", flush=True)
    if "--repack" in sys.argv:  # repaint only the named ones, then pack everything from raw/
        pack({n: cell_from_raw(n, seed) for n in sorted(p.stem for p in SRC.glob("*.png"))})
    elif not args: pack(cells)
    else: print("test run: not packed")
