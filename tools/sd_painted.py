"""The painted floor's art, by the local Stable Diffusion (ComfyUI API, DreamShaper 8 + canny ControlNet).

  python tools/sd_painted.py pano [seed] [denoise]   repaint art/painted/pano-source.png (node tools/export-pano.mjs)
                                                    in overlapping tiles -> art/painted/backdrop-<seed>.jpg
  python tools/sd_painted.py stone [seed]           a stone-block texture -> art/painted/stone-<seed>.jpg (seamless)
  python tools/sd_painted.py pick <file>            copy a candidate to the name the game loads (backdrop.jpg / stone.jpg)

  Add a look as the last argument: ink (the default, the red-orange print), watercolor (dusk washes), ember (watercolor in the
  ink floor's reds) or gothic (a dark moonlit oil painting). e.g. python tools/sd_painted.py pano 4242 0.72 gothic
  Each look recolours the source first (otherwise the red source drags every look back to red) and has its own prompt.

The tiles share one seed and prompt, and the canny edges of the source keep the layout, so the overlaps blend cleanly.
"""
import json, sys, time, random, shutil, urllib.request
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np

API = "http://127.0.0.1:8188"
ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "painted"; ART.mkdir(parents=True, exist_ok=True)
COMFY_IN = Path.home() / "ai" / "ComfyUI" / "input"

STYLE = ("vintage ink illustration, risograph print, heavy black ink outlines, crosshatching, limited palette of crimson red, "
         "vermilion orange and golden yellow, grainy paper texture, retro fantasy poster art, highly detailed, masterpiece")
NEG = ("text, letters, watermark, signature, logo, frame, border, blurry, lowres, jpeg artifacts, photo, 3d render, "
       "people, person, figure, skeleton, character, animal, blue, green, cyan, purple sky")
PANO = ("a ruined gothic castle on a hill at dusk, crumbling towers with arched windows, broken walls, overgrown bushes, "
        "two big yellow suns in a red sky, rows of golden yellow cumulus clouds, distant magenta mountains, wide landscape")
STONE = ("flat front view of an old castle wall made of large red stone blocks, cracked weathered bricks, chipped edges, "
         "ink hatching in the shadows, seamless texture, evenly lit")

def _grade(stops):
    """Recolour by brightness: map the source's luminance onto a gradient of (position, rgb) stops."""
    def f(im):
        g = np.asarray(im.convert("L"), np.float32) / 255
        xs = [p for p, _ in stops]; out = np.stack([np.interp(g, xs, [c[i] for _, c in stops]) for i in range(3)], -1)
        return Image.fromarray(out.clip(0, 255).astype(np.uint8))
    return f

# the looks: style words, extra negatives, the scene, how to recolour the source, denoise and how hard canny holds the layout
LOOKS = {
    "ink": dict(style=STYLE, neg="", scene=PANO, grade=None, denoise=0.6, strength=0.65),
    "watercolor": dict(
        style=("loose watercolor painting, wet-on-wet washes, soft bleeding edges, pigment granulation, visible paper grain, "
               "muted indigo, dusty violet and pale ochre, gentle glow, storybook illustration, hand painted, masterpiece"),
        neg="ink outlines, hard edges, vector art, flat colors, cel shading, saturated, neon",
        scene=("a ruined gothic castle on a hill at dusk, crumbling towers with arched windows, broken walls, overgrown bushes, "
               "two pale golden suns low in a violet sky, soft clouds, distant blue mountains, wide landscape"),
        grade=_grade([(0, (38, 32, 66)), (0.35, (92, 78, 128)), (0.6, (164, 136, 160)), (0.85, (226, 196, 150)), (1, (246, 232, 196))]),
        denoise=0.74, strength=0.5),
    "ember": dict(
        style=("loose watercolor painting, wet-on-wet washes, soft bleeding edges, pigment granulation, visible paper grain, "
               "crimson, vermilion and golden yellow washes, warm glow, hand painted, masterpiece"),
        neg="ink outlines, hard edges, vector art, flat colors, cel shading, neon",
        scene=PANO, grade=None, denoise=0.72, strength=0.5),
    "gothic": dict(
        style=("dark fantasy oil painting, gothic, chiaroscuro, desaturated slate blue and ash grey, cold moonlight, mist, "
               "dramatic heavy shadows, weathered textured brushwork, somber epic atmosphere, masterpiece"),
        neg="bright, cheerful, saturated, cartoon, vector art, outlines, cel shading, sunny",
        scene=("a vast ruined gothic castle on a hill at night, crumbling spires and towers with arched windows, broken walls, "
               "dead trees, two pale moons in a stormy sky, banks of grey clouds, distant jagged mountains, wide landscape"),
        grade=_grade([(0, (10, 12, 18)), (0.4, (40, 46, 58)), (0.7, (92, 98, 110)), (0.9, (170, 172, 168)), (1, (220, 218, 200))]),
        denoise=0.76, strength=0.55),
}

def post(path, data):
    req = urllib.request.Request(API + path, data=json.dumps(data).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req).read())

def run(wf, out_node="9"):
    pid = post("/prompt", {"prompt": wf})["prompt_id"]
    while True:
        time.sleep(3)
        hist = json.loads(urllib.request.urlopen(f"{API}/history/{pid}").read())
        if pid in hist:
            if hist[pid].get("status", {}).get("status_str") == "error": raise RuntimeError(json.dumps(hist[pid]["status"])[:800])
            o = hist[pid]["outputs"][out_node]["images"][0]
            url = f"{API}/view?filename={o['filename']}&subfolder={o['subfolder']}&type=output"
            tmp = ART / "_tmp.png"; tmp.write_bytes(urllib.request.urlopen(url).read())
            im = Image.open(tmp).convert("RGB"); tmp.unlink(); return im

LOOK = LOOKS["ink"]

def base(prompt, seed, latent, denoise, extra=None):
    wf = {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "DreamShaper_8_pruned.safetensors"}},
        "2": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt + ", " + LOOK["style"], "clip": ["1", 1]}},
        "3": {"class_type": "CLIPTextEncode", "inputs": {"text": NEG + (", " + LOOK["neg"] if LOOK["neg"] else ""), "clip": ["1", 1]}},
        "6": {"class_type": "VAELoader", "inputs": {"vae_name": "vae-ft-mse-840000-ema-pruned.safetensors"}},
        "7": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["2", 0], "negative": ["3", 0], "latent_image": latent,
              "seed": seed, "steps": 26, "cfg": 6.5, "sampler_name": "dpmpp_2m", "scheduler": "karras", "denoise": denoise}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["6", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": "painted"}},
    }
    if extra: wf.update(extra)
    return wf

def img2img_canny(tile: Image.Image, prompt, seed, denoise, strength=0.65):
    name = f"painted_tile_{seed}.png"; tile.save(COMFY_IN / name)
    extra = {
        "10": {"class_type": "LoadImage", "inputs": {"image": name}},
        "11": {"class_type": "VAEEncode", "inputs": {"pixels": ["10", 0], "vae": ["6", 0]}},
        "12": {"class_type": "Canny", "inputs": {"image": ["10", 0], "low_threshold": 0.25, "high_threshold": 0.6}},
        "13": {"class_type": "ControlNetLoader", "inputs": {"control_net_name": "control_v11p_sd15_canny_fp16.safetensors"}},
        "14": {"class_type": "ControlNetApplyAdvanced", "inputs": {"positive": ["2", 0], "negative": ["3", 0], "control_net": ["13", 0], "image": ["12", 0],
               "strength": strength, "start_percent": 0.0, "end_percent": 0.85, "vae": ["6", 0]}},
    }
    wf = base(prompt, seed, ["11", 0], denoise, extra)
    wf["7"]["inputs"]["positive"] = ["14", 0]; wf["7"]["inputs"]["negative"] = ["14", 1]
    return run(wf)

def pano(seed, denoise, look="ink"):
    src = Image.open(ART / "pano-source.png").convert("RGB")
    if LOOK["grade"]: src = LOOK["grade"](src)
    W, H = src.width, 544; src = src.resize((W, H), Image.LANCZOS)
    TW = 768; n = int(np.ceil((W - TW) / (TW - 160))) + 1; xs = [round(i * (W - TW) / (n - 1)) for i in range(n)]
    acc = np.zeros((H, W, 3), np.float32); wsum = np.zeros((H, W, 1), np.float32)
    for k, x in enumerate(xs):
        t = time.time()
        out = img2img_canny(src.crop((x, 0, x + TW, H)), LOOK["scene"], seed, denoise, LOOK["strength"])
        a = np.asarray(out.resize((TW, H)), np.float32)
        ramp = np.minimum(1, np.minimum(np.arange(TW) + 1, TW - np.arange(TW)) / 160)[None, :, None]
        if k == 0: ramp[:, :80] = 1
        if k == n - 1: ramp[:, -80:] = 1
        acc[:, x:x + TW] += a * ramp; wsum[:, x:x + TW] += ramp
        print(f"  tile {k + 1}/{n} at x={x} ({time.time() - t:.0f}s)", flush=True)
    im = Image.fromarray((acc / np.maximum(wsum, 1e-6)).clip(0, 255).astype(np.uint8)).resize((W, 540), Image.LANCZOS)
    dest = ART / f"backdrop-{'' if look == 'ink' else look + '-'}{seed}-{int(denoise * 100)}.jpg"; im.save(dest, quality=92); return dest

def stone_source(rng):
    """A flat wall of red blocks with dark joints (60x30 bricks, rows offset), for SD to repaint without perspective."""
    from PIL import ImageDraw
    im = Image.new("RGB", (512, 512), (181, 25, 43)); d = ImageDraw.Draw(im)
    for row in range(0, 512 // 32 + 1):
        y = row * 32; off = 32 if row % 2 else 0
        for x in range(-64 + off, 512, 64):
            c = tuple(int(v * (0.85 + rng.random() * 0.3)) for v in (200, 40, 45))
            d.rectangle([x + 2, y + 2, x + 62, y + 30], fill=c)
            for _ in range(2):  # a few cracks
                if rng.random() < 0.3:
                    cx = x + 8 + rng.random() * 48; d.line([(cx, y + 4), (cx + rng.uniform(-8, 8), y + 16), (cx + rng.uniform(-8, 8), y + 28)], fill=(27, 6, 9), width=2)
        d.line([(0, y), (512, y)], fill=(27, 6, 9), width=4)
        for x in range(-64 + off, 512, 64): d.line([(x, y), (x, y + 32)], fill=(27, 6, 9), width=4)
    return im

def tile_bricks(im, feather=48):
    """Make a brick texture repeat with no seam. The source is drawn on an exact brick grid from its top-left corner
    (512 = 8 bricks wide and 16 rows tall, so the bond carries over every edge). SD's paint doesn't wrap, though, so
    near each edge the texture fades into a copy of itself shifted by half the tile (4 bricks, 8 rows), which has the
    same mortar lines in the same places but runs continuously across the edge. (Mirroring, the old way, put two rows
    with the same offset on top of each other at every mirror line, so the bricks stopped lining up.)"""
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    h, w = a.shape[:2]
    def ramp(n):  # 0 at the edges, 1 from `feather` px in
        t = np.clip(np.minimum(np.arange(n) + 0.5, n - np.arange(n) - 0.5) / feather, 0, 1)
        return t * t * (3 - 2 * t)
    wx = ramp(w)[None, :, None]
    a = a * wx + np.roll(a, w // 2, axis=1) * (1 - wx)
    wy = ramp(h)[:, None, None]
    a = a * wy + np.roll(a, h // 2, axis=0) * (1 - wy)
    return Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8))

def stone(seed, denoise=0.78):
    src = stone_source(random.Random(seed))
    im = img2img_canny(src, STONE, seed, denoise, strength=0.7).resize((512, 512), Image.LANCZOS)
    # make the edges meet so the pattern repeats without seams (see tile_bricks)
    dest = ART / f"stone-{seed}.jpg"; tile_bricks(im).save(dest, quality=90); return dest

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "pano"
    if cmd == "pick":
        f = Path(sys.argv[2]); shutil.copy(f, ART / ("stone.jpg" if f.name.startswith("stone") else "backdrop.jpg")); print("picked", f.name); sys.exit()
    args = sys.argv[2:]; look = args.pop() if args and args[-1] in LOOKS else "ink"; LOOK = LOOKS[look]
    seed = int(args[0]) if args else random.randint(1, 2**31)
    t = time.time()
    p = pano(seed, float(args[1]) if len(args) > 1 else LOOK["denoise"], look) if cmd == "pano" else stone(seed)
    print(f"{p} ({time.time() - t:.0f}s)")
