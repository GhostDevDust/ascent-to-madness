"""Painted enemies, by the local Stable Diffusion: the skeleton (a walk cycle, a throw and the bone heap) and the wraith
(the castle's hollows: a tall hooded thing in rags with nothing under the hood).

Each pose starts as a drawing made here (the skeleton from a little rig with real proportions, so SD paints a person's
bones and not a cartoon; the wraith from a silhouette), SD repaints it with the same seed and prompt (img2img + canny
ControlNet), and the drawing's own outline cuts it out. Frames face right, feet at the bottom middle.

  python tools/sd_enemies.py [skeleton|wraith] [--seed N]   -> art/enemies/<name>.png + <name>.json (+ raw/ and src/)
  python tools/sd_enemies.py [skeleton|wraith] --front [--seed N]   adds only the facing-you frames (fwalk0-3, fthrow0/1;
                                                          fdrift, freach) to the sheets already there
"""
import json, math, random, sys, time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import sd_painted as sd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "art" / "enemies"; SRC = OUT / "src"; RAW = OUT / "raw"
for d in (OUT, SRC, RAW): d.mkdir(parents=True, exist_ok=True)
sd.ART = RAW
W, H, GROUND = 384, 576, 548
BG = (42, 39, 51)
sd.NEG = ("text, letters, watermark, signature, frame, border, blurry, lowres, jpeg artifacts, cartoon, chibi, cute, anime, "
          "3d render, photo, background scenery, floor, multiple figures, extra limbs, colorful, red, orange, blood")

# ---------- the skeleton rig ----------
NEAR, FAR, INK = (214, 206, 186), (120, 114, 108), (16, 12, 18)
def rot(p, o, a): x, y = p[0] - o[0], p[1] - o[1]; c, s = math.cos(a), math.sin(a); return (o[0] + x * c - y * s, o[1] + x * s + y * c)
def limb(o, a, L): return (o[0] + math.sin(a) * L, o[1] + math.cos(a) * L)  # a = angle from straight down, + = forward (right)

def bone(d, a, b, w, col):
    d.line([a, b], fill=INK, width=int(w + 6)); d.line([a, b], fill=col, width=int(w))
    for p, r in ((a, w * 0.75), (b, w * 0.75)): d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=col, outline=INK, width=2)

def skull(d, c, lean, col):
    cx, cy = c
    P = lambda pts: [rot((cx + x, cy + y), (cx, cy), lean) for x, y in pts]
    d.polygon(P([(-26, -6), (-22, -30), (0, -40), (22, -32), (32, -14), (34, 2), (30, 10), (24, 14), (20, 22), (6, 22), (-6, 14), (-20, 10)]), fill=col, outline=INK, width=4)
    d.polygon(P([(6, 22), (24, 22), (28, 30), (22, 40), (6, 38), (0, 26)]), fill=col, outline=INK, width=4)  # the jaw
    ex, ey = rot((cx + 18, cy - 4), (cx, cy), lean); d.ellipse([ex - 8, ey - 9, ex + 8, ey + 9], fill=INK)  # eye socket
    d.polygon(P([(28, 6), (33, 14), (26, 14)]), fill=INK)  # nose
    for i in range(5): d.line(P([(8 + i * 4, 20), (8 + i * 4, 26)]), fill=INK, width=2)  # teeth
    d.line(P([(-14, 6), (2, 10)]), fill=INK, width=2)  # cheekbone

def ribcage(d, sh, hip, col):
    for k in range(7):
        t = 0.12 + k * 0.1; sx, sy = sh[0] + (hip[0] - sh[0]) * t, sh[1] + (hip[1] - sh[1]) * t
        w = 46 - abs(k - 2.5) * 5
        d.arc([sx - 6, sy - 8, sx + w, sy + 18], 200, 340, fill=INK, width=7); d.arc([sx - 6, sy - 8, sx + w, sy + 18], 200, 340, fill=col, width=3)
        d.arc([sx - 6, sy - 4, sx + w, sy + 22], 20, 160, fill=INK, width=7); d.arc([sx - 6, sy - 4, sx + w, sy + 22], 20, 160, fill=col, width=3)
    d.line([sh, hip], fill=INK, width=14); d.line([sh, hip], fill=col, width=8)  # spine
    for k in range(12): t = k / 11; d.ellipse([sh[0] + (hip[0] - sh[0]) * t - 6, sh[1] + (hip[1] - sh[1]) * t - 4, sh[0] + (hip[0] - sh[0]) * t + 6, sh[1] + (hip[1] - sh[1]) * t + 4], fill=col, outline=INK)

def skeleton_pose(phase=0.0, throw=None, heap=False):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    if heap:  # collapsed on the floor
        for a, b, w in [((70, 540), (190, 530), 12), ((150, 545), (290, 538), 12), ((110, 525), (230, 546), 10), ((200, 520), (300, 544), 9), ((90, 546), (150, 520), 9)]: bone(d, a, b, w, NEAR)
        ribcage(d, (130, 500), (230, 505), NEAR)
        skull(d, (300, 505), 0.9, NEAR)
        return im
    s = math.sin(phase * 2 * math.pi); c = math.cos(phase * 2 * math.pi)
    hip = (182, GROUND - 252 + abs(c) * 6); lean = 0.16
    sh = rot((hip[0], hip[1] - 150), hip, lean)
    head = rot((hip[0] + 8, hip[1] - 205), hip, lean)
    thigh, shin, foot, upper, fore = 124, 122, 34, 86, 78
    legs, arms = [], []
    for side, ph in (("far", phase + 0.5), ("near", phase)):
        ss = math.sin(ph * 2 * math.pi); cc = math.cos(ph * 2 * math.pi)
        ha = 0.42 * ss; knee_bend = 0.1 + 0.65 * max(0, -cc) * (1 if ss > -0.3 else 0.6)
        k = limb(hip, ha, thigh); a = limb(k, ha - knee_bend, shin); f = (a[0] + foot, a[1] + 2)
        legs.append((side, k, a, f))
        sa = -0.35 * ss + 0.15; e = limb(sh, sa, upper); w = limb(e, sa + 0.5, fore)
        arms.append((side, e, w, sa))
    if throw is not None:  # the near arm winds back over the head, then comes forward
        a0 = -2.4 if throw == 0 else 2.0
        e = limb(sh, a0, upper); w = limb(e, a0 + (0.7 if throw == 0 else -0.4), fore)
        arms[1] = ("near", e, w, a0)
    lo = min([p[3][1] for p in legs])
    dy = GROUND - max(p[3][1] for p in legs)  # keep the lower foot on the ground
    T = lambda p: (p[0], p[1] + dy)
    hip, sh, head = T(hip), T(sh), T(head)
    def draw_leg(side, k, a, f, col):
        bone(d, hip, T(k), 13, col); bone(d, T(k), T(a), 11, col); bone(d, T(a), T(f), 8, col)
    def draw_arm(side, e, w, col):
        bone(d, sh, T(e), 10, col); bone(d, T(e), T(w), 8, col)
        hx, hy = T(w); d.polygon([(hx - 4, hy), (hx + 12, hy + 4), (hx + 14, hy + 18), (hx + 2, hy + 22), (hx - 6, hy + 10)], fill=col, outline=INK, width=3)
    draw_arm(*arms[0][:3], FAR); draw_leg(*legs[0], FAR)
    d.polygon([(hip[0] - 34, hip[1] - 26), (hip[0] + 14, hip[1] - 34), (hip[0] + 26, hip[1] + 2), (hip[0] + 4, hip[1] + 20), (hip[0] - 26, hip[1] + 10)], fill=NEAR, outline=INK, width=4)  # pelvis
    ribcage(d, sh, (hip[0] + 6, hip[1] - 50), NEAR)
    d.polygon([(sh[0] - 30, sh[1] - 6), (sh[0] + 4, sh[1] - 12), (sh[0] - 6, sh[1] + 40), (sh[0] - 30, sh[1] + 30)], fill=FAR, outline=INK, width=3)  # shoulder blade
    bone(d, (sh[0] + 2, sh[1] - 6), (head[0] - 4, head[1] + 30), 9, NEAR)  # neck
    skull(d, head, lean * 0.5, NEAR)
    draw_leg(*legs[1], NEAR); draw_arm(*arms[1][:3], NEAR)
    if throw == 0:  # the bone it's about to throw
        e, w = arms[1][1], arms[1][2]; hx, hy = T(w); bone(d, (hx - 20, hy - 6), (hx + 26, hy + 8), 9, NEAR)
    return im

SKEL_PROMPT = ("a menacing undead skeleton walking, side view, full body, realistic human skeleton anatomy, aged yellowed "
               "cracked bones, dark eye socket with a faint green glint, gothic dark fantasy game sprite, highly detailed, "
               "ink outlines and painted shading, plain dark background")
WRAITH_PROMPT = ("a tall gaunt hooded wraith floating, side view, long tattered black and grey robes in shredded strips, "
                 "an empty black void under the hood, long skeletal grey hands with thin fingers reaching forward, "
                 "dark fantasy horror game sprite, highly detailed, ink outlines and painted shading, plain dark background")

def silhouette(im):
    a = np.abs(np.asarray(im, np.int16) - np.array(BG, np.int16)).sum(-1) > 18
    return Image.fromarray((a * 255).astype(np.uint8))

def tame(im):
    """no reds or oranges in the castle: strong warm colours become dark (the wraith's hood) or bone (the skeleton)"""
    a = np.asarray(im.convert("RGBA")).astype(np.float32); rgb = a[..., :3] / 255
    mx, mn = rgb.max(-1), rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-6)
    warm = (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 0] > rgb[..., 2] * 1.25) & (sat > 0.42)
    grey = rgb.mean(-1, keepdims=True); lum = 0.3 * rgb[..., :1] + 0.59 * rgb[..., 1:2] + 0.11 * rgb[..., 2:3]
    bone = np.concatenate([lum * 0.95, lum * 0.92, lum * 0.85], -1)
    out = np.where(warm[..., None], np.where(lum < 0.35, grey * 0.25, bone), rgb)
    a[..., :3] = out * 255
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")

def paint(name, src, prompt, seed, denoise, strength, grow=7):
    src.save(SRC / f"{name}.png")
    out = sd.img2img_canny(src, prompt, seed, denoise, strength).resize(src.size, Image.LANCZOS).convert("RGBA")
    mask = silhouette(src).filter(ImageFilter.MaxFilter(grow)).filter(ImageFilter.GaussianBlur(1.2))
    out.putalpha(mask); out = tame(out)
    out.save(RAW / f"{name}-{seed}.png")
    return out

def pack(name, frames, meta):
    """frames: list of (key, RGBA image W x H, feet at (W/2, GROUND)); trims each and packs into a sheet + json"""
    trimmed = []
    for key, im in frames:
        bb = im.getbbox() or (0, 0, 1, 1); trimmed.append((key, im.crop(bb), (W / 2 - bb[0], GROUND - bb[1])))
    sw = 2048; x = y = rowh = 0; rects = []
    for key, im, _ in trimmed:
        if x + im.width > sw: x = 0; y += rowh + 2; rowh = 0
        rects.append((x, y)); x += im.width + 2; rowh = max(rowh, im.height)
    sheet = Image.new("RGBA", (sw, y + rowh + 2))
    for (key, im, _), (x, y) in zip(trimmed, rects): sheet.paste(im, (x, y))
    sheet.save(OUT / f"{name}.png", optimize=True)
    data = {"file": f"{name}.png", "height": meta["height"], "frames": {key: [x, y, im.width, im.height, round(ax), round(ay)] for (key, im, (ax, ay)), (x, y) in zip(trimmed, rects)}, **{k: v for k, v in meta.items() if k != "height"}}
    (OUT / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")))
    return OUT / f"{name}.png"

def skeleton(seed):
    poses = [(f"walk{i}", skeleton_pose(i / 8)) for i in range(8)] + [("throw0", skeleton_pose(0.0, throw=0)), ("throw1", skeleton_pose(0.0, throw=1)), ("bones", skeleton_pose(heap=True))]
    frames = []
    for key, src in poses:
        t = time.time(); frames.append((key, paint(f"skel-{key}", src, SKEL_PROMPT, seed, 0.6, 0.75))); print(f"  skeleton {key} ({time.time() - t:.0f}s)", flush=True)
    return pack("skeleton", frames, {"height": 500, "walk": [f"walk{i}" for i in range(8)]})

# ---------- the wraith: a tall hooded silhouette with ragged strips and reaching hands ----------
ROBE, ROBE2, VOID, HAND = (58, 56, 66), (92, 90, 100), (8, 6, 10), (150, 146, 150)
def wraith_pose(reach=0.0):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    rng = random.Random(7)
    top, hood_x = 70, 170
    # the robe: hood, shoulders, a long body that thins into strips
    body = [(hood_x - 40, top + 60), (hood_x - 10, top), (hood_x + 40, top + 8), (hood_x + 58, top + 60), (hood_x + 60, top + 130), (hood_x + 52, 330), (hood_x + 30, 420)]
    strips = []
    for i in range(7):
        x = hood_x + 30 - i * 14; y = 420 + rng.randint(-20, 40); end = (x - 10 - rng.randint(0, 30), 470 + rng.randint(0, 70))
        strips += [(x, y), end, (x - 8, y + 10)]
    body += strips + [(hood_x - 70, 400), (hood_x - 74, 280), (hood_x - 60, 160)]
    d.polygon(body, fill=ROBE, outline=INK)
    for i in range(6): x = hood_x - 50 + i * 18; d.line([(x, 150), (x - 14 + rng.randint(-6, 6), 420)], fill=ROBE2, width=3)  # folds
    # the hood's opening: nothing inside
    d.polygon([(hood_x + 8, top + 24), (hood_x + 40, top + 28), (hood_x + 46, top + 80), (hood_x + 24, top + 96), (hood_x + 6, top + 70)], fill=VOID)
    # the arms and long hands, reaching forward (higher when it attacks)
    for k, (dy, col) in enumerate([(0, ROBE), (18, ROBE2)]):
        sx, sy = hood_x + 40, top + 110 + dy
        ex, ey = sx + 70, sy + 10 - reach * 60 - k * 6
        d.polygon([(sx - 14, sy - 10), (ex, ey - 14), (ex + 8, ey + 10), (sx - 6, sy + 26)], fill=col, outline=INK)  # sleeve
        hx, hy = ex + 6, ey
        d.polygon([(hx, hy - 8), (hx + 24, hy - 6), (hx + 26, hy + 8), (hx, hy + 10)], fill=HAND, outline=INK)
        for f in range(4): d.line([(hx + 22, hy - 4 + f * 4), (hx + 52 + f * 3, hy - 10 + f * 9 - reach * 10)], fill=HAND, width=4)  # long fingers
    return im

def wraith(seed):
    frames = []
    for key, r in (("drift", 0.0), ("reach", 1.0)):
        t = time.time(); frames.append((key, paint(f"wraith-{key}", wraith_pose(r), WRAITH_PROMPT, seed, 0.72, 0.6, grow=11))); print(f"  wraith {key} ({time.time() - t:.0f}s)", flush=True)
    return pack("wraith", frames, {"height": 470})

# ---------- facing you: the same two, walking (or drifting) straight at the viewer ----------
def skull_front(d, cx, cy, col):
    d.polygon([(cx - 34, cy + 4), (cx - 38, cy - 22), (cx - 24, cy - 44), (cx, cy - 50), (cx + 24, cy - 44), (cx + 38, cy - 22), (cx + 34, cy + 4),
               (cx + 26, cy + 20), (cx + 22, cy + 34), (cx - 22, cy + 34), (cx - 26, cy + 20)], fill=col, outline=INK, width=4)
    for sx in (-1, 1): d.ellipse([cx + sx * 15 - 11, cy - 12, cx + sx * 15 + 11, cy + 10], fill=INK)        # eye sockets
    d.polygon([(cx, cy + 8), (cx - 6, cy + 20), (cx + 6, cy + 20)], fill=INK)                                # nose
    for sx in (-1, 1): d.line([(cx + sx * 30, cy + 8), (cx + sx * 16, cy + 16)], fill=INK, width=2)         # cheekbones
    d.polygon([(cx - 20, cy + 32), (cx + 20, cy + 32), (cx + 16, cy + 50), (cx - 16, cy + 50)], fill=col, outline=INK, width=4)  # the jaw
    for i in range(7): x = cx - 15 + i * 5; d.line([(x, cy + 26), (x, cy + 38)], fill=INK, width=2)        # teeth

def ribcage_front(d, top, bot, col, cx):
    d.line([(cx, top), (cx, bot + 40)], fill=INK, width=14); d.line([(cx, top), (cx, bot + 40)], fill=col, width=8)  # spine
    d.polygon([(cx - 7, top + 4), (cx + 7, top + 4), (cx + 5, top + 70), (cx - 5, top + 70)], fill=col, outline=INK, width=3)  # sternum
    for k in range(7):
        y = top + 10 + k * (bot - top - 10) / 7; w = 44 - abs(k - 2) * 4
        for a0, a1 in ((150, 262), (278, 30)):  # each rib curves from the spine round to the front, both sides
            d.arc([cx - w, y - 4, cx + w, y + 40], a0, a1, fill=INK, width=7)
            d.arc([cx - w, y - 4, cx + w, y + 40], a0, a1, fill=col, width=3)

def skeleton_front(phase=0.0, strike=None):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    cx = W // 2; s = math.sin(phase * 2 * math.pi)
    bob = abs(math.cos(phase * 2 * math.pi)) * 6
    hip = (cx, GROUND - 250 + bob); sh_y = hip[1] - 150; head = (cx + s * 3, hip[1] - 212)
    # legs: the one coming toward you is a touch longer on screen; the other lifts, knee bent
    for side in (-1, 1):
        lift = max(0, s * side); fwd = -s * side
        hj = (cx + side * 26, hip[1] + 8)
        foot = (cx + side * 34, GROUND - lift * 44 + fwd * 6)
        knee = ((hj[0] + foot[0]) / 2 + side * (6 + lift * 16), (hj[1] + foot[1]) / 2 - lift * 10)
        col = NEAR if fwd >= 0 else FAR
        bone(d, hj, knee, 13, col); bone(d, knee, foot, 11, col)
        d.polygon([(foot[0] - 14, foot[1] - 4), (foot[0] + 14, foot[1] - 4), (foot[0] + 18, foot[1] + 8), (foot[0] - 18, foot[1] + 8)], fill=col, outline=INK, width=3)
    # pelvis: two wings and the hollow between
    d.polygon([(cx - 54, hip[1] - 30), (cx - 10, hip[1] - 14), (cx, hip[1] + 6), (cx + 10, hip[1] - 14), (cx + 54, hip[1] - 30), (cx + 44, hip[1] + 4),
               (cx + 22, hip[1] + 24), (cx - 22, hip[1] + 24), (cx - 44, hip[1] + 4)], fill=NEAR, outline=INK, width=4)
    d.ellipse([cx - 12, hip[1] - 4, cx + 12, hip[1] + 18], fill=BG, outline=INK, width=3)
    ribcage_front(d, sh_y + 8, hip[1] - 70, NEAR, cx)
    for sx in (-1, 1): bone(d, (cx + sx * 6, sh_y + 4), (cx + sx * 50, sh_y), 8, NEAR)                       # collarbones
    bone(d, (cx, sh_y), (head[0], head[1] + 44), 9, NEAR)                                                     # neck
    skull_front(d, head[0], head[1], NEAR)
    # arms: swinging opposite the legs (the forward one shorter on screen, its hand higher)
    for side in (-1, 1):
        shp = (cx + side * 52, sh_y + 2); fwd = s * side
        if strike is not None and side == 1:
            if strike == 0: e = (shp[0] + 30, shp[1] - 70); w = (shp[0] + 10, shp[1] - 140)     # wound back over the head
            else: e = (shp[0] - 4, shp[1] + 50); w = (cx + 20, shp[1] + 92)                     # brought down at you
        else:
            e = (shp[0] + side * 10, shp[1] + 84 - fwd * 14); w = (shp[0] + side * 8 - fwd * side * 6, e[1] + 76 - fwd * 22)
        col = NEAR if (strike is not None and side == 1) or fwd >= 0 else FAR
        bone(d, shp, e, 10, col); bone(d, e, w, 8, col)
        d.polygon([(w[0] - 10, w[1] - 2), (w[0] + 10, w[1] - 2), (w[0] + 12, w[1] + 18), (w[0] - 12, w[1] + 18)], fill=col, outline=INK, width=3)
        if strike == 0 and side == 1: bone(d, (w[0] - 26, w[1] - 10), (w[0] + 22, w[1] + 4), 9, NEAR)   # the bone it's about to throw
    return im

def wraith_front(reach=0.0):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    rng = random.Random(11); cx = W // 2
    # the robe: a pointed hood over broad shoulders, falling into strips
    body = [(cx, 58), (cx + 40, 92), (cx + 54, 150), (cx + 82, 196), (cx + 92, 300), (cx + 96, 420)]
    strips = []
    for i in range(9):
        x = cx + 96 - i * 24; y = 420 + rng.randint(-10, 30)
        strips += [(x, y), (x - 6 + rng.randint(-8, 8), 480 + rng.randint(0, 60)), (x - 14, y + 8)]
    body += strips + [(cx - 96, 420), (cx - 92, 300), (cx - 82, 196), (cx - 54, 150), (cx - 40, 92)]
    d.polygon(body, fill=ROBE, outline=INK)
    for i in range(7): x = cx - 66 + i * 22; d.line([(x, 210), (x + rng.randint(-10, 10), 430)], fill=ROBE2, width=3)  # folds
    d.ellipse([cx - 34, 100, cx + 34, 186], fill=VOID)                                                        # nothing under the hood
    d.arc([cx - 46, 86, cx + 46, 196], 180, 360, fill=ROBE2, width=6)                                         # the hood's rim
    # arms: hanging low as it drifts; raised and spread, hands toward you, when it reaches
    for side in (-1, 1):
        sx, sy = cx + side * 76, 206
        if reach:
            ex, ey = cx + side * 104, 236; hx, hy = cx + side * 70, 196
        else:
            ex, ey = cx + side * 74, 300; hx, hy = cx + side * 40, 352
        d.polygon([(sx - 14, sy - 8), (sx + 14, sy - 8), (ex + side * 16, ey), (hx + side * 12, hy + 14), (hx - side * 12, hy + 14), (ex - side * 16, ey + 10)], fill=ROBE, outline=INK)  # sleeve
        d.ellipse([hx - 16, hy - 10, hx + 16, hy + 18], fill=HAND, outline=INK)                               # the palm
        for f in range(5):  # long fingers: splayed up and out when it reaches, hanging down as it drifts
            a = side * (-0.2 + f * 0.3) if reach else (-0.5 + f * 0.25)
            L = 54 if reach else 46
            tip = (hx + math.sin(a) * L, hy + 4 - math.cos(a) * L) if reach else (hx + math.sin(a) * L * 0.6, hy + 10 + math.cos(a) * L)
            d.line([(hx, hy + 4), tip], fill=HAND, width=4)
    return im

SKEL_FRONT_PROMPT = ("a menacing undead skeleton walking straight toward the viewer, front view, facing the camera, symmetrical, "
                     "full body, realistic human skeleton anatomy, aged yellowed cracked bones, dark eye sockets with a faint green glint, "
                     "gothic dark fantasy game sprite, highly detailed, ink outlines and painted shading, plain dark background")
WRAITH_FRONT_PROMPT = ("a tall gaunt hooded wraith floating straight toward the viewer, front view, facing the camera, symmetrical, "
                       "long tattered black and grey robes in shredded strips, an empty black void under the hood, long skeletal grey "
                       "hands with thin fingers, dark fantasy horror game sprite, highly detailed, ink outlines and painted shading, "
                       "plain dark background")

def empty_hood(im):
    """SD likes to put a face (or a mask) under the hood; the wraith has none. Anything pale in the middle of the hood,
    from the top of the figure down past where a chin would be, goes to soft black (the hands are further out)."""
    cx = W // 2; a = np.asarray(im, np.float32)
    top = int(np.argmax((a[..., 3] > 40).any(1)))
    lum = (a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11) / 255
    m = np.zeros((H, W), np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    hood = (np.abs(xx - cx) < 36) & (yy >= top) & (yy < top + 150)
    m[hood & (lum > 0.16)] = 1
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(4)), np.float32) / 255
    m *= a[..., 3] / 255
    a[..., :3] = a[..., :3] * (1 - m[..., None]) + np.array(VOID, np.float32) * m[..., None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")

def unpack(name):
    """the frames already in art/enemies/<name>.png, back on full W x H canvases (feet at W/2, GROUND)"""
    data = json.loads((OUT / f"{name}.json").read_text()); sheet = Image.open(OUT / data["file"]).convert("RGBA")
    out = []
    for key, (x, y, w, h, ax, ay) in data["frames"].items():
        c = Image.new("RGBA", (W, H)); c.alpha_composite(sheet.crop((x, y, x + w, y + h)), (round(W / 2 - ax), round(GROUND - ay))); out.append((key, c))
    return data, out

def add_front(name, seed):
    """paint the facing-you frames and add them to the existing sheet (the side frames are kept as they are)"""
    data, frames = unpack(name); frames = [(k, im) for k, im in frames if not k.startswith("f")]
    if name == "skeleton":
        poses = [(f"fwalk{i}", skeleton_front(i / 4)) for i in range(4)] + [("fthrow0", skeleton_front(0.0, strike=0)), ("fthrow1", skeleton_front(0.0, strike=1))]
        prompt, den, st, grow = SKEL_FRONT_PROMPT, 0.6, 0.75, 7
    else:
        sd.NEG += ", face, eyes, mouth, mask, skin, person"
        poses = [("fdrift", wraith_front(0.0)), ("freach", wraith_front(1.0))]
        prompt, den, st, grow = WRAITH_FRONT_PROMPT, 0.72, 0.6, 11
    for key, src in poses:
        t = time.time(); im = paint(f"{name[:4] if name == 'skeleton' else name}-{key}", src, prompt, seed, den, st, grow)
        if name == "wraith": im = empty_hood(im)
        frames.append((key, im)); print(f"  {name} {key} ({time.time() - t:.0f}s)", flush=True)
    meta = {k: v for k, v in data.items() if k not in ("file", "frames")}
    if name == "skeleton": meta["fwalk"] = [f"fwalk{i}" for i in range(4)]
    return pack(name, frames, meta)

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else random.randint(1, 2**31)
    args = [a for a in args if a != str(seed)] or ["skeleton", "wraith"]
    if "--front" in sys.argv:  # only the facing-you frames, added to the sheets already there
        for n in args: print(n, add_front(n, seed), flush=True)
    else:
        for n in args: print(n, {"skeleton": skeleton, "wraith": wraith}[n](seed), flush=True)
