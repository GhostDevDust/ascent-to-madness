"""Morvane, painted: full-figure poses for the cutscenes, rendered with the local Stable Diffusion on a plain grey
backdrop, then cut out (rembg) so the films can float him, light him and put an aura round him.

Usage:  python tools/sd_morvane.py [pose ...]     render candidates into art/morvane/raw/
        python tools/sd_morvane.py --finish       cut out the picks (PICKS) into art/morvane/<pose>.png
"""
import sys, random, time, json, urllib.request
from pathlib import Path
import sd_cutscene as sd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "art" / "morvane" / "raw"; RAW.mkdir(parents=True, exist_ok=True)
WHO = ("an ancient mad archmage, gaunt pale face, long flowing grey beard, crown of black thorns, deep hood, "
       "tattered dark purple and black robes, glowing violet eyes, gnarled black staff topped with a caged glowing violet orb")
STYLE = ("dark fantasy digital painting, dramatic rim lighting, violet magic glow, highly detailed, sharp focus, "
         "concept art, masterpiece")
NEG = sd.NEG + ", background scenery, landscape, castle, trees, cropped, out of frame, multiple people, green"
POSES = {  # name: (prompt, width, height, how many)
    "cast": ("full body shot of " + WHO + ", levitating above the ground, both arms raised high, staff held up over his head, "
             "robes billowing upward, violet lightning crackling, simple plain flat grey background", 512, 768, 3),
    "idle": ("full body shot of " + WHO + ", floating calmly, holding the staff upright at his side, menacing, looking at the viewer, "
             "simple plain flat grey background", 512, 768, 3),
    "swing": ("full body shot of " + WHO + ", swinging his staff sideways in a powerful sweeping arc, dynamic action pose, robes whipping, "
              "simple plain flat grey background", 512, 768, 3),
    "kneel": ("full body shot of " + WHO + ", kneeling on one knee, head bowed in grief, laying a small flower on the ground, sorrowful, "
              "simple plain flat grey background", 512, 768, 2),
    "face": ("extreme close-up portrait of " + WHO + ", face filling the frame, glowing violet eyes staring at the viewer, "
             "menacing, dark shadowy background", 512, 768, 3),
}
PICKS = {"cast": 420059020, "idle": 1893508340, "swing": 964136051, "kneel": 201666355, "face": 1750776887}

def render(name, prompt, seed, w, h):
    wf = sd.workflow(prompt, seed, w, h)
    wf["2"]["inputs"]["text"] = prompt + ", " + STYLE
    wf["3"]["inputs"]["text"] = NEG
    pid = sd.post("/prompt", {"prompt": wf})["prompt_id"]
    while True:
        time.sleep(3)
        hist = sd.get(f"/history/{pid}")
        if pid in hist:
            out = hist[pid]["outputs"]["8"]["images"][0]
            dest = RAW / f"{name}_{seed}.png"
            dest.write_bytes(urllib.request.urlopen(f"{sd.API}/view?filename={out['filename']}&subfolder={out['subfolder']}&type=output").read())
            return dest

def finish(name, seed):
    from PIL import Image
    src = Image.open(RAW / f"{name}_{seed}.png").convert("RGB")
    out = ROOT / "art" / "morvane" / f"{name}.png"
    if name == "face":  # the close-up fills the frame: no cutout
        src.save(out, optimize=True); return out
    from rembg import remove
    cut = remove(src)  # RGBA
    bbox = cut.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
    cut = cut.crop(bbox)
    cut.save(out, optimize=True)
    return out

if __name__ == "__main__":
    if sys.argv[1:2] == ["--finish"]:
        for n, s in PICKS.items(): print(finish(n, s))
        sys.exit()
    for name in sys.argv[1:] or list(POSES):
        prompt, w, h, n = POSES[name]
        for k in range(n):
            seed = random.randint(1, 2**31); t = time.time()
            print(f"{name}: {render(name, prompt, seed, w, h).name} ({time.time() - t:.0f}s)", flush=True)
