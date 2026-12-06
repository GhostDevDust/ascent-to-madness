"""Generates the opening cutscene paintings with the local Stable Diffusion (ComfyUI API, DreamShaper 8),
then turns each into pixel art in the game's palette (purples, greys, bright greens, bone).

Usage:  python tools/sd_cutscene.py [scene ...]      (ComfyUI must be running on 127.0.0.1:8188)
Raw renders go to art/cutscene/raw/, finished frames to art/cutscene/<scene>.png (480x270, shown at 4x in game).
"""
import json, sys, time, urllib.request, random, os
from pathlib import Path

API = "http://127.0.0.1:8188"
ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "art" / "cutscene" / "raw"
RAW.mkdir(parents=True, exist_ok=True)

STYLE = ("dark fantasy digital painting, moody, dramatic lighting, volumetric fog, deep purple and grey palette "
         "with glowing bright green magic, high detail, cinematic composition, masterpiece")
NEG = ("text, letters, watermark, signature, logo, frame, border, blurry, lowres, jpeg artifacts, deformed, "
       "extra limbs, bad anatomy, daylight, blue sky, cartoon, anime, 3d render, photo")

SCENES = {
    "vale": "a vast moonlit valley at night, an enormous gothic castle on a jagged crag, a giant full moon, "
            "swirling green magical aurora pouring from the castle's tallest spire, dead forest below, mist",
    "archmage": "portrait of an ancient mad archmage on a dark throne, long grey beard, deep hood and tattered dark "
                "purple robes, eyes glowing bright green, gnarled staff topped with a glowing green orb, "
                "crown of black thorns, green sigils floating around him, gothic throne room",
    "curse": "a ruined graveyard at night, skeletons clawing out of graves, sickly green fog rolling between "
             "crooked tombstones and dead trees, a withered village in the distance, green light in the sky",
    "wanderer": "a lone young wizard seen from behind walking a cobblestone road at night toward a distant dark "
                "castle, wooden staff with a twisted root top, long hooded robe and pointed hat, dead trees, full moon",
    "gate": "the colossal gate of an enchanted gothic castle at night, iron portcullis, two towers with green "
            "burning torches, carved stone gargoyles, a small wizard standing before it, looming, ominous",
}

def post(path, data):
    req = urllib.request.Request(API + path, data=json.dumps(data).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req).read())

def get(path):
    return json.loads(urllib.request.urlopen(API + path).read())

def workflow(prompt, seed, w=768, h=432):
    return {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "DreamShaper_8_pruned.safetensors"}},
        "2": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt + ", " + STYLE, "clip": ["1", 1]}},
        "3": {"class_type": "CLIPTextEncode", "inputs": {"text": NEG, "clip": ["1", 1]}},
        "4": {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "5": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["2", 0], "negative": ["3", 0], "latent_image": ["4", 0],
              "seed": seed, "steps": 28, "cfg": 7.0, "sampler_name": "dpmpp_2m", "scheduler": "karras", "denoise": 1.0}},
        "6": {"class_type": "VAELoader", "inputs": {"vae_name": "vae-ft-mse-840000-ema-pruned.safetensors"}},
        "7": {"class_type": "VAEDecode", "inputs": {"samples": ["5", 0], "vae": ["6", 0]}},
        "8": {"class_type": "SaveImage", "inputs": {"images": ["7", 0], "filename_prefix": "darkcastle"}},
    }

def render(name, prompt, seed):
    pid = post("/prompt", {"prompt": workflow(prompt, seed)})["prompt_id"]
    while True:
        time.sleep(3)
        hist = get(f"/history/{pid}")
        if pid in hist:
            out = hist[pid]["outputs"]["8"]["images"][0]
            url = f"{API}/view?filename={out['filename']}&subfolder={out['subfolder']}&type=output"
            dest = RAW / f"{name}_{seed}.png"
            dest.write_bytes(urllib.request.urlopen(url).read())
            return dest

# the chosen render for each scene
PICKS = {"vale": 711223528, "archmage": 387537189, "curse": 172554168, "wanderer": 294723787, "gate": 622309628}
# the game's ramps (painter.js): purple, grey, green, bone, plus near-black
PALETTE = ["#0e0a16", "#1d1430", "#2a1f3d", "#3a2b55", "#4b3a6b", "#614c8a", "#7a64a3", "#9a86c4", "#beb0e0",
           "#121218", "#22222a", "#33333e", "#45454f", "#5e5e6e", "#7c7c8c", "#9a9aa8", "#bcbcc8", "#e4e4ec",
           "#04200f", "#0d5e2a", "#168a3a", "#1fae45", "#2ed65a", "#39ff6a", "#8dffaa", "#d8ffe2",
           "#2b2a26", "#4e4c45", "#7b786c", "#a8a495", "#cfcbbb", "#ecead9"]

def finish(name, seed):
    """Pixel art in the palette: shrink to 480x270, boost a little, map to the ramps with ordered dithering."""
    from PIL import Image, ImageEnhance
    import numpy as np
    im = Image.open(RAW / f"{name}_{seed}.png").convert("RGB").resize((480, 270), Image.LANCZOS)
    im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.15)).enhance(1.12)
    a = np.asarray(im).astype(np.float32)
    pal = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in PALETTE], np.float32)
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16 - 0.5
    h, w, _ = a.shape
    a = a + np.tile(bayer, (h // 4 + 1, w // 4 + 1))[:h, :w, None] * 22
    d = ((a[:, :, None, :] - pal[None, None]) ** 2 * np.array([0.35, 0.45, 0.2])).sum(-1)
    out = pal[d.argmin(-1)].astype(np.uint8)
    dest = ROOT / "art" / "cutscene" / f"{name}.png"
    Image.fromarray(out).save(dest, optimize=True)
    return dest

if __name__ == "__main__":
    if sys.argv[1:2] == ["--finish"]:
        for n, sd in PICKS.items(): print(finish(n, sd))
        sys.exit()
    names = sys.argv[1:] or list(SCENES)
    for name in names:
        for k in range(2):
            seed = random.randint(1, 2**31)
            t = time.time()
            p = render(name, SCENES[name], seed)
            print(f"{name}: {p.name} ({time.time() - t:.0f}s)", flush=True)
