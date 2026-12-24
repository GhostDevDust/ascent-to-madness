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

SHADE = False  # the second look: bones drawn with a shadowed underside, so SD paints them round and grimy, not flat
def bone(d, a, b, w, col):
    d.line([a, b], fill=INK, width=int(w + 6)); d.line([a, b], fill=col, width=int(w))
    if SHADE:  # the shadow side: a darker stroke along the bone, offset away from the light (up-left)
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; nx, ny = -(b[1] - a[1]) / L, (b[0] - a[0]) / L
        if nx + ny < 0: nx, ny = -nx, -ny
        o = w * 0.22; d.line([(a[0] + nx * o, a[1] + ny * o), (b[0] + nx * o, b[1] + ny * o)], fill=tuple(int(c * 0.55) for c in col), width=max(2, int(w * 0.45)))
    for p, r in ((a, w * 0.75), (b, w * 0.75)): d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=col, outline=INK, width=2)

# grave rags (the second look): a torn burial wrap at the waist with strips that trail behind the walk, and a shred of
# shroud hanging off the far shoulder, in the wraith's cloth colours, so the two read as the same castle's dead
RAG, RAG2 = (54, 50, 60), (86, 82, 94)
def rags(d, hip, sh, phase=0.0, front=False, sway=0.0):
    rng = random.Random(3); s = math.sin(phase * 2 * math.pi)
    if front:
        top = hip[1] - 20; pts = [(hip[0] - 60, top), (hip[0] + 60, top)]
        for i in range(8):
            x = hip[0] + 60 - i * 17; y = top + 40 + rng.randint(-8, 14)
            pts += [(x, y), (x - 8 + s * 6 + sway * 8, y + 46 + rng.randint(0, 40)), (x - 14, y + 4)]
        pts += [(hip[0] - 60, top + 44)]
        d.polygon(pts, fill=RAG, outline=INK)
        for i in range(5): x = hip[0] - 44 + i * 22; d.line([(x, top + 6), (x + rng.randint(-6, 6), top + 60)], fill=RAG2, width=3)
        return
    top = hip[1] - 22; back = -1  # (strips trail behind: to the left, the way it came)
    pts = [(hip[0] - 40, top), (hip[0] + 34, top - 4), (hip[0] + 38, top + 34)]
    for i in range(6):
        x = hip[0] + 32 - i * 14; y = top + 36 + rng.randint(-6, 12)
        pts += [(x, y), (x + back * (10 + i * 3) + s * 8 + sway * 10, y + 50 + rng.randint(0, 46)), (x - 10, y + 6)]
    pts += [(hip[0] - 44, top + 40)]
    d.polygon(pts, fill=RAG, outline=INK)
    for i in range(4): x = hip[0] - 28 + i * 18; d.line([(x, top + 6), (x - 8 + rng.randint(-4, 4), top + 64)], fill=RAG2, width=3)
    # the shred over the shoulder, hanging down the back
    sp = [(sh[0] - 6, sh[1] - 14), (sh[0] + 14, sh[1] - 4), (sh[0] - 4, sh[1] + 70)]
    for i in range(3): sp += [(sh[0] - 14 - i * 10, sh[1] + 90 + rng.randint(0, 50) + s * 6), (sh[0] - 18 - i * 10, sh[1] + 66)]
    sp += [(sh[0] - 46, sh[1] + 40), (sh[0] - 30, sh[1] - 6)]
    d.polygon(sp, fill=RAG, outline=INK)

def skull(d, c, lean, col, jaw=0.0):
    cx, cy = c
    P = lambda pts: [rot((cx + x, cy + y), (cx, cy), lean) for x, y in pts]
    if jaw: d.polygon(P([(8, 20), (24, 20), (24, 26), (8, 26)]), fill=INK)  # the dark of the open mouth
    J = lambda pts: [rot(p, P([(2, 22)])[0], lean + jaw * 0.45) for p in P(pts)]  # the jaw swings open about its hinge
    d.polygon(P([(-26, -6), (-22, -30), (0, -40), (22, -32), (32, -14), (34, 2), (30, 10), (24, 14), (20, 22), (6, 22), (-6, 14), (-20, 10)]), fill=col, outline=INK, width=4)
    d.polygon(J([(6, 22), (24, 22), (28, 30), (22, 40), (6, 38), (0, 26)]), fill=col, outline=INK, width=4)  # the jaw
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
        if SHADE: d.polygon([(60, 548), (90, 520), (160, 512), (230, 522), (280, 516), (320, 548), (250, 546), (200, 550), (120, 546)], fill=RAG, outline=INK)  # its rags, under it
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

def skel_pose(hip, lean=0.16, legs=((0, 0.1), (0, 0.1)), arms=((0.15, 0.5), (0.15, 0.5)), tilt=0.0, jaw=0.0, held=False, phase=0.0, sway=0.0):
    """a skeleton from joint angles (the second look). hip: (x, y) before it's set on the ground; lean: the spine's tilt
    (+ forward); legs: (thigh angle, knee bend) far then near (angles from straight down, + forward); arms: (upper arm,
    forearm relative to it) far then near; tilt: the skull's; jaw: how open; held: a bone in the near hand. Whatever
    reaches lowest (a foot, a knee, a hand) is set on the ground."""
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    thigh, shin, foot, upper, fore = 124, 122, 34, 86, 78
    sh = rot((hip[0], hip[1] - 150), hip, lean); head = rot((hip[0] + 8, hip[1] - 205), hip, lean)
    L = []
    for ha, kb in legs: k = limb(hip, ha, thigh); a = limb(k, ha - kb, shin); L.append((k, a, (a[0] + foot * math.cos(ha - kb - 0.0), a[1] + 2)))
    A = []
    for sa, ea in arms: e = limb(sh, sa, upper); w = limb(e, sa + ea, fore); A.append((e, w))
    low = max([p[1] for k, a, f in L for p in (k, a, f)] + [w[1] + 20 for e, w in A])
    dy = GROUND - low; T = lambda p: (p[0], p[1] + dy)
    hip, sh, head = T(hip), T(sh), T(head)
    def leg(k, a, f, col): bone(d, hip, T(k), 13, col); bone(d, T(k), T(a), 11, col); bone(d, T(a), T(f), 8, col)
    def arm(e, w, col):
        bone(d, sh, T(e), 10, col); bone(d, T(e), T(w), 8, col)
        hx, hy = T(w); d.polygon([(hx - 4, hy), (hx + 12, hy + 4), (hx + 14, hy + 18), (hx + 2, hy + 22), (hx - 6, hy + 10)], fill=col, outline=INK, width=3)
    arm(*A[0], FAR); leg(*L[0], FAR)
    d.polygon([(hip[0] - 34, hip[1] - 26), (hip[0] + 14, hip[1] - 34), (hip[0] + 26, hip[1] + 2), (hip[0] + 4, hip[1] + 20), (hip[0] - 26, hip[1] + 10)], fill=NEAR, outline=INK, width=4)  # pelvis
    ribcage(d, sh, rot((hip[0] + 6, hip[1] - 50), hip, lean * 0.3), NEAR)
    d.polygon([(sh[0] - 30, sh[1] - 6), (sh[0] + 4, sh[1] - 12), (sh[0] - 6, sh[1] + 40), (sh[0] - 30, sh[1] + 30)], fill=FAR, outline=INK, width=3)  # shoulder blade
    if SHADE: rags(d, hip, sh, phase, sway=sway)
    bone(d, (sh[0] + 2, sh[1] - 6), (head[0] - 4, head[1] + 30), 9, NEAR)  # neck
    skull(d, head, lean * 0.5 + tilt, NEAR, jaw)
    leg(*L[1], NEAR); arm(*A[1], NEAR)
    if held: hx, hy = T(A[1][1]); bone(d, (hx - 20, hy - 6), (hx + 26, hy + 8), 9, NEAR)  # the bone it's about to throw
    return im

def walk_spec(phase):
    """the walk cycle's joint angles (as the first rig had them)"""
    legs, arms = [], []
    for ph in (phase + 0.5, phase):
        ss = math.sin(ph * 2 * math.pi); cc = math.cos(ph * 2 * math.pi)
        legs.append((0.42 * ss, 0.1 + 0.65 * max(0, -cc) * (1 if ss > -0.3 else 0.6)))
        arms.append((-0.35 * ss + 0.15, 0.5))
    c = math.cos(phase * 2 * math.pi)
    return dict(hip=(182, GROUND - 252 + abs(c) * 6), legs=legs, arms=arms, phase=phase)

# every side-on pose of the second look: walk 0-7, the throw (wind-up, release), idle (a creak of the jaw and a sway),
# hurt (knocked back), and rising from the heap in three steps (crawling up, on one knee, nearly standing)
def skel_poses_side():
    out = [(f"walk{i}", skel_pose(**walk_spec(i / 8), sway=math.sin(i / 8 * 2 * math.pi))) for i in range(8)]
    out.append(("throw0", skel_pose((182, GROUND - 252), lean=0.05, legs=((-0.25, 0.25), (0.3, 0.15)), arms=((0.4, 0.6), (-2.4, 0.7)), tilt=-0.15, jaw=0.6, held=True)))
    out.append(("throw1", skel_pose((182, GROUND - 252), lean=0.3, legs=((-0.35, 0.2), (0.35, 0.35)), arms=((-0.3, 0.5), (2.0, -0.4)), tilt=0.1, jaw=0.3)))
    out.append(("idle0", skel_pose((182, GROUND - 252), lean=0.1, legs=((-0.08, 0.06), (0.08, 0.06)), arms=((0.05, 0.25), (0.12, 0.3)), tilt=0.0, jaw=0.0)))
    out.append(("idle1", skel_pose((182, GROUND - 252), lean=0.16, legs=((-0.08, 0.1), (0.08, 0.1)), arms=((0.1, 0.35), (0.2, 0.45)), tilt=0.22, jaw=0.9, sway=0.6)))
    out.append(("hurt", skel_pose((182, GROUND - 252), lean=-0.22, legs=((-0.3, 0.3), (0.25, 0.05)), arms=((-0.9, 0.9), (0.9, 1.1)), tilt=-0.45, jaw=0.8, sway=-1)))
    out.append(("rise0", skel_pose((112, GROUND - 150), lean=1.3, legs=((0.0, 1.6), (0.15, 1.7)), arms=((0.05, -0.15), (0.2, -0.1)), tilt=-0.9, jaw=0.5)))  # on hands and knees
    out.append(("rise1", skel_pose((160, GROUND - 170), lean=0.5, legs=((0.25, 1.85), (1.3, 1.3)), arms=((0.55, 0.5), (0.95, 0.3)), tilt=-0.3, jaw=0.3)))  # up on one knee
    out.append(("rise2", skel_pose((180, GROUND - 236), lean=0.34, legs=((-0.15, 0.35), (0.3, 0.45)), arms=((0.35, 0.6), (0.5, 0.6)), tilt=-0.1, jaw=0.2)))
    return out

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
def wraith_pose(reach=0.0, phase=0.0):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    rng = random.Random(7); s = math.sin(phase * 2 * math.pi); c = math.cos(phase * 2 * math.pi)
    top, hood_x = 70 + round(c * 4), 170 + round(s * 3)
    # the robe: hood, shoulders, a long body that thins into strips
    body = [(hood_x - 40, top + 60), (hood_x - 10, top), (hood_x + 40, top + 8), (hood_x + 58, top + 60), (hood_x + 60, top + 130), (hood_x + 52, 330), (hood_x + 30, 420)]
    strips = []
    for i in range(7):  # the strips trail back, swinging as it drifts (each a little after the one before)
        x = hood_x + 30 - i * 14; y = 420 + rng.randint(-20, 40); sw = math.sin(phase * 2 * math.pi - i * 0.6) * (10 + i * 3)
        end = (x - 10 - rng.randint(0, 30) + sw, 470 + rng.randint(0, 70) - abs(sw) * 0.3)
        strips += [(x, y), end, (x - 8, y + 10)]
    body += strips + [(hood_x - 70, 400), (hood_x - 74, 280), (hood_x - 60, 160)]
    d.polygon(body, fill=ROBE, outline=INK)
    for i in range(6): x = hood_x - 50 + i * 18; d.line([(x, 150), (x - 14 + rng.randint(-6, 6), 420)], fill=ROBE2, width=3)  # folds
    # the hood's opening: nothing inside
    d.polygon([(hood_x + 8, top + 24), (hood_x + 40, top + 28), (hood_x + 46, top + 80), (hood_x + 24, top + 96), (hood_x + 6, top + 70)], fill=VOID)
    # the arms and long hands, reaching forward (higher when it attacks)
    for k, (dy, col) in enumerate([(0, ROBE), (18, ROBE2)]):
        sx, sy = hood_x + 40, top + 110 + dy
        ex, ey = sx + 70 - (1 - reach) * 6 * s, sy + 10 - reach * 60 - k * 6 + (1 - reach) * (8 * c + 4 * k)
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

def skeleton_front(phase=0.0, strike=None, pose="walk"):
    """facing you: walking (phase), the strike (0 wind-up, 1 down at you), or pose "idle0" / "idle1" / "hurt" """
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    cx = W // 2; s = 0.0 if pose != "walk" else math.sin(phase * 2 * math.pi)
    bob = 0 if pose != "walk" else abs(math.cos(phase * 2 * math.pi)) * 6
    hurt = pose == "hurt"; tilt = {"idle1": 8, "hurt": -10}.get(pose, 0)
    hip = (cx, GROUND - 250 + bob); sh_y = hip[1] - 150 + (8 if hurt else 0); head = (cx + s * 3 + tilt, hip[1] - 212 + (14 if hurt else 0))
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
    if SHADE: rags(d, hip, (cx, sh_y), phase, front=True, sway=s)
    ribcage_front(d, sh_y + 8, hip[1] - 70, NEAR, cx)
    for sx in (-1, 1): bone(d, (cx + sx * 6, sh_y + 4), (cx + sx * 50, sh_y), 8, NEAR)                       # collarbones
    bone(d, (cx, sh_y), (head[0], head[1] + 44), 9, NEAR)                                                     # neck
    skull_front(d, head[0], head[1], NEAR)
    if pose in ("idle1", "hurt"): d.polygon([(head[0] - 18, head[1] + 34), (head[0] + 18, head[1] + 34), (head[0] + 14, head[1] + 56), (head[0] - 14, head[1] + 56)], fill=INK)  # the jaw hangs open
    # arms: swinging opposite the legs (the forward one shorter on screen, its hand higher)
    for side in (-1, 1):
        shp = (cx + side * 52, sh_y + 2); fwd = s * side
        if hurt: e = (shp[0] + side * 46, shp[1] + 30); w = (shp[0] + side * 84, shp[1] - 10)          # flung out as it's struck
        elif strike is not None and side == 1:
            if strike == 0: e = (shp[0] + 30, shp[1] - 70); w = (shp[0] + 10, shp[1] - 140)     # wound back over the head
            else: e = (shp[0] - 4, shp[1] + 50); w = (cx + 20, shp[1] + 92)                     # brought down at you
        elif pose == "idle1": e = (shp[0] + side * 14, shp[1] + 84); w = (shp[0] + side * 18, e[1] + 76)  # hanging loose
        else:
            e = (shp[0] + side * 10, shp[1] + 84 - fwd * 14); w = (shp[0] + side * 8 - fwd * side * 6, e[1] + 76 - fwd * 22)
        col = NEAR if (strike is not None and side == 1) or fwd >= 0 else FAR
        bone(d, shp, e, 10, col); bone(d, e, w, 8, col)
        d.polygon([(w[0] - 10, w[1] - 2), (w[0] + 10, w[1] - 2), (w[0] + 12, w[1] + 18), (w[0] - 12, w[1] + 18)], fill=col, outline=INK, width=3)
        if strike == 0 and side == 1: bone(d, (w[0] - 26, w[1] - 10), (w[0] + 22, w[1] + 4), 9, NEAR)   # the bone it's about to throw
    return im

def wraith_front(reach=0.0, phase=0.0):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    rng = random.Random(11); s = math.sin(phase * 2 * math.pi); c = math.cos(phase * 2 * math.pi); cx = W // 2 + round(s * 3)
    # the robe: a pointed hood over broad shoulders, falling into strips
    body = [(cx, 58), (cx + 40, 92), (cx + 54, 150), (cx + 82, 196), (cx + 92, 300), (cx + 96, 420)]
    strips = []
    for i in range(9):  # the hem's strips sway, a ripple running across them
        x = cx + 96 - i * 24; y = 420 + rng.randint(-10, 30); sw = math.sin(phase * 2 * math.pi + i * 0.7) * 9
        strips += [(x, y), (x - 6 + rng.randint(-8, 8) + sw, 480 + rng.randint(0, 60) - abs(sw) * 0.4), (x - 14, y + 8)]
    body += strips + [(cx - 96, 420), (cx - 92, 300), (cx - 82, 196), (cx - 54, 150), (cx - 40, 92)]
    d.polygon(body, fill=ROBE, outline=INK)
    for i in range(7): x = cx - 66 + i * 22; d.line([(x, 210), (x + rng.randint(-10, 10), 430)], fill=ROBE2, width=3)  # folds
    d.ellipse([cx - 34, 100, cx + 34, 186], fill=VOID)                                                        # nothing under the hood
    d.arc([cx - 46, 86, cx + 46, 196], 180, 360, fill=ROBE2, width=6)                                         # the hood's rim
    # arms: hanging low as it drifts; raised and spread, hands toward you, when it reaches
    for side in (-1, 1):
        sx, sy = cx + side * 76, 206
        if reach >= 1:
            ex, ey = cx + side * 104, 236; hx, hy = cx + side * 70, 196
        elif reach > 0:  # rising: the hands coming up off the robe, fingers starting to open
            ex, ey = cx + side * 96, 262; hx, hy = cx + side * 62, 262
        else:  # drifting: the hands hang and float a little, one after the other
            f = math.sin(phase * 2 * math.pi + side * 1.2)
            ex, ey = cx + side * 74, 300 + f * 6; hx, hy = cx + side * (40 + f * 3), 352 + f * 10
        d.polygon([(sx - 14, sy - 8), (sx + 14, sy - 8), (ex + side * 16, ey), (hx + side * 12, hy + 14), (hx - side * 12, hy + 14), (ex - side * 16, ey + 10)], fill=ROBE, outline=INK)  # sleeve
        d.polygon([(hx - 13, hy - 8), (hx + 13, hy - 8), (hx + 15, hy + 12), (hx, hy + 20), (hx - 15, hy + 12)], fill=HAND, outline=INK)  # a bony palm
        for f in range(5):  # long fingers, jointed: splayed up and out when it reaches, hanging down as it drifts
            a = side * (-0.2 + f * 0.3) if reach else (-0.5 + f * 0.25)
            L = 54 if reach else 46
            tip = (hx + math.sin(a) * L, hy + 4 - math.cos(a) * L) if reach else (hx + math.sin(a) * L * 0.6, hy + 10 + math.cos(a) * L)
            base = (hx + (f - 2) * 5, hy + 6); mid = ((base[0] + tip[0]) / 2 + side * 2, (base[1] + tip[1]) / 2)
            d.line([base, mid, tip], fill=INK, width=7); d.line([base, mid, tip], fill=HAND, width=4)
            for j in (mid, tip): d.ellipse([j[0] - 3, j[1] - 3, j[0] + 3, j[1] + 3], fill=HAND, outline=INK)  # knuckles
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

def empty_hood_side(im, src):
    """the side-on wraith: SD paints an old man's face (and his beard) into the hood. Where the drawing marked the hood's
    opening as void, and anything pale just below it (a beard), goes to soft black"""
    a = np.asarray(im, np.float32); sa = np.asarray(src.convert("RGB"), np.int16)
    void = (np.abs(sa - np.array(VOID, np.int16)).sum(-1) < 10)
    ys, xs = np.nonzero(void)
    m = np.zeros((H, W), np.float32)
    if len(ys):
        m[void] = 1
        x0, x1, y0, y1 = xs.min() - 14, xs.max() + 14, ys.min() - 6, ys.max() + 110
        lum = (a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11) / 255
        yy, xx = np.mgrid[0:H, 0:W]
        m[(xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1) & (lum > 0.26)] = 1
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4)), np.float32) / 255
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

# ---------- the second pass (Dec 23): the skeleton painted like the wraith (dark, grimy, its grave rags), more frames
# for both: the wraith's drift cycle and two-step reach, the skeleton's idle, hurt and rising ----------
SKEL_PROMPT2 = ("a menacing undead skeleton, side view, full body, realistic human skeleton anatomy, grimy aged grey-ivory bones "
                "with dark dirt in the cracks, tattered black grave rags hanging from its hips, dark eye socket with a faint green "
                "glint, dark fantasy horror game sprite, highly detailed, ink outlines and painted shading, plain dark background")
SKEL_FRONT_PROMPT2 = ("a menacing undead skeleton facing the viewer, front view, symmetrical, full body, realistic human skeleton "
                      "anatomy, grimy aged grey-ivory bones with dark dirt in the cracks, tattered black grave rags hanging from its "
                      "hips, dark eye sockets with a faint green glint, dark fantasy horror game sprite, highly detailed, ink outlines "
                      "and painted shading, plain dark background")
# the look the wraith was painted in, without its warm poster palette (which is what turned the old skeleton yellow)
COLD_INK = dict(style=("ink and wash illustration, heavy black ink outlines, crosshatching, painted shading, desaturated cold greys, "
                       "grim, gothic horror, highly detailed, masterpiece"), neg="yellow, orange, golden, warm colors, cartoon, flat colors")

def second_look():
    global SHADE, NEAR, FAR
    SHADE = True; NEAR, FAR = (172, 166, 152), (92, 88, 92)

def skel_front_poses():
    return ([(f"fwalk{i}", skeleton_front(i / 4)) for i in range(4)] + [("fthrow0", skeleton_front(0.0, strike=0)), ("fthrow1", skeleton_front(0.0, strike=1))]
            + [("fidle0", skeleton_front(0.0, pose="idle0")), ("fidle1", skeleton_front(0.0, pose="idle1")), ("fhurt", skeleton_front(0.0, pose="hurt"))])

def wraith_poses():
    return ([(f"drift{i}", wraith_pose(0.0, i / 4)) for i in range(4)] + [("reach0", wraith_pose(0.5, 0.0)), ("reach1", wraith_pose(1.0, 0.0))],
            [(f"fdrift{i}", wraith_front(0.0, i / 4)) for i in range(4)] + [("freach0", wraith_front(0.5, 0.0)), ("freach1", wraith_front(1.0, 0.0))])

def preview():
    """the source drawings of the second pass on one sheet (no painting), to check the poses"""
    second_look()
    side = skel_poses_side() + [("bones", skeleton_pose(heap=True))]; ws, wf = wraith_poses()
    allp = side + skel_front_poses() + ws + wf
    cols = 9; sheet = Image.new("RGB", (W // 2 * cols, H // 2 * ((len(allp) + cols - 1) // cols)), BG)
    for i, (k, im) in enumerate(allp):
        t = im.resize((W // 2, H // 2)); ImageDraw.Draw(t).text((4, 4), k, fill=(255, 255, 255)); sheet.paste(t, ((i % cols) * W // 2, (i // cols) * H // 2))
    sheet.save(RAW / "preview-second.png"); return RAW / "preview-second.png"

def test_skel(variant, seed):
    second_look()
    if variant == "B": sd.LOOK = COLD_INK
    src = skel_pose(**walk_spec(2 / 8), sway=1.0)
    return paint(f"test-skel-{variant}", src, SKEL_PROMPT2, seed, 0.7, 0.62)

def skeleton2(seed):
    """the skeleton again, painted like the wraith (cold ink, grime, grave rags), with idle, hurt and rising frames"""
    second_look(); sd.LOOK = COLD_INK
    frames = []
    jobs = [(k, im, SKEL_PROMPT2) for k, im in skel_poses_side() + [("bones", skeleton_pose(heap=True))]] + [(k, im, SKEL_FRONT_PROMPT2) for k, im in skel_front_poses()]
    for key, src, prompt in jobs:
        t = time.time(); frames.append((key, paint(f"skel2-{key}", src, prompt, seed, 0.7, 0.62))); print(f"  skeleton {key} ({time.time() - t:.0f}s)", flush=True)
    return pack("skeleton", frames, {"height": 500, "walk": [f"walk{i}" for i in range(8)], "fwalk": [f"fwalk{i}" for i in range(4)], "look": 2})

def wraith2(seed):
    """the wraith's drift cycle and two-step reach, side and front, in the look (and seed) it was first painted in"""
    side, front = wraith_poses(); frames = []
    sd.NEG += ", face, eyes, mouth, beard, hair, old man, mask, skin, person"
    for key, src in side:
        t = time.time(); frames.append((key, empty_hood_side(paint(f"wraith2-{key}", src, WRAITH_PROMPT, seed, 0.72, 0.6, grow=11), src))); print(f"  wraith {key} ({time.time() - t:.0f}s)", flush=True)
    for key, src in front:
        t = time.time(); frames.append((key, empty_hood(paint(f"wraith2-{key}", src, WRAITH_FRONT_PROMPT, seed, 0.72, 0.6, grow=11)))); print(f"  wraith {key} ({time.time() - t:.0f}s)", flush=True)
    return pack("wraith", frames, {"height": 470, "drift": [f"drift{i}" for i in range(4)], "fdrift": [f"fdrift{i}" for i in range(4)], "look": 2})

def wraith2front(seed):
    """only the facing-you wraith frames again, held closer to the drawing (their hands came out different every frame)"""
    data, frames = unpack("wraith"); frames = [(k, im) for k, im in frames if not k.startswith("f")]
    sd.NEG += ", face, eyes, mouth, beard, hair, old man, mask, skin, person"
    for key, src in wraith_poses()[1]:
        t = time.time(); frames.append((key, empty_hood(paint(f"wraith2-{key}", src, WRAITH_FRONT_PROMPT, seed, 0.62, 0.72, grow=11)))); print(f"  wraith {key} ({time.time() - t:.0f}s)", flush=True)
    return pack("wraith", frames, {k: v for k, v in data.items() if k not in ("file", "frames")})

# ---------- the armoured knight (Dec 23): an enchanted suit of plate with nobody in it ----------
# Drawn from joint angles like the second skeleton: dark plate with pale edges, a great helm whose eye slit glows green,
# a longsword in the near hand and a kite shield (Morvane's eye on it) on the far arm. Side-on frames face right.
PLATE, PLATE_D, PLATE_L, GLOW, SHIELD = (112, 114, 128), (64, 66, 80), (176, 178, 194), (57, 255, 106), (52, 46, 66)
def plate(d, a, b, w, col=PLATE):
    """a limb in plate: a thick bar with an outline and a pale edge along its top"""
    d.line([a, b], fill=INK, width=int(w + 7)); d.line([a, b], fill=col, width=int(w))
    L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L
    if ny > 0: nx, ny = -nx, -ny
    o = w * 0.25; d.line([(a[0] + nx * o, a[1] + ny * o), (b[0] + nx * o, b[1] + ny * o)], fill=PLATE_L, width=max(2, int(w * 0.18)))
def cop(d, c, r, col=PLATE):
    d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=col, outline=INK, width=3); d.arc([c[0] - r * 0.6, c[1] - r * 0.6, c[0] + r * 0.6, c[1] + r * 0.6], 200, 300, fill=PLATE_L, width=2)
def sabaton(d, ankle, toward=1, col=PLATE):
    x, y = ankle; d.polygon([(x - 14 * toward, y - 10), (x + 10 * toward, y - 12), (x + 40 * toward, y + 6), (x + 36 * toward, y + 12), (x - 16 * toward, y + 12)], fill=col, outline=INK, width=3)
def helm(d, c, tilt=0.0, front=False):
    cx, cy = c
    P = lambda pts: [rot((cx + x, cy + y), (cx, cy), tilt) for x, y in pts]
    if front:
        d.polygon(P([(-30, 34), (-32, -10), (-24, -36), (0, -44), (24, -36), (32, -10), (30, 34)]), fill=PLATE, outline=INK, width=4)
        d.line(P([(0, -44), (0, 30)]), fill=PLATE_L, width=3)                                          # the ridge down the middle
        d.polygon(P([(-24, -4), (24, -4), (24, 4), (-24, 4)]), fill=INK); d.line(P([(-20, 0), (20, 0)]), fill=GLOW, width=3)  # the eye slit, lit
        for i in range(5): d.ellipse([*P([(-14 + i * 7, 14)])[0], *[v + 3 for v in P([(-14 + i * 7, 14)])[0]]], fill=INK)  # breaths
        return
    d.polygon(P([(-28, 34), (-30, -12), (-20, -38), (6, -44), (26, -34), (34, -8), (32, 34)]), fill=PLATE, outline=INK, width=4)
    d.line(P([(6, -44), (-26, -6)]), fill=PLATE_L, width=3)
    d.polygon(P([(10, -6), (34, -8), (34, 2), (10, 4)]), fill=INK); d.line(P([(14, -2), (33, -3)]), fill=GLOW, width=3)   # the eye slit, lit
    for i in range(4): x, y = P([(22, 12 + i * 6)])[0]; d.ellipse([x, y, x + 3, y + 3], fill=INK)
def kite(d, c, ang, scale=1.0, face=1.0):
    """a kite shield centred at c, tilted ang (0 = point down), face 0..1 how much of its front shows"""
    w, h = 34 * scale * (0.35 + 0.65 * face), 58 * scale
    pts = [(-w, -h * 0.75), (w, -h * 0.75), (w * 0.9, -h * 0.1), (0, h), (-w * 0.9, -h * 0.1)]
    P = [rot((c[0] + x, c[1] + y), c, ang) for x, y in pts]
    d.polygon(P, fill=SHIELD, outline=INK, width=4)
    d.line(P + [P[0]], fill=PLATE_L, width=3)
    if face > 0.4:  # Morvane's eye on it
        ex, ey = rot((c[0], c[1] - h * 0.3), c, ang); d.ellipse([ex - 13 * face, ey - 7, ex + 13 * face, ey + 7], outline=GLOW, width=3); d.ellipse([ex - 4, ey - 4, ex + 4, ey + 4], fill=GLOW)
def longsword(d, hand, ang, L=128):
    """a longsword held at hand, the blade pointing along ang (from straight down, + forward)"""
    tip = limb(hand, ang, L); back = limb(hand, ang + math.pi, 22)
    d.line([back, hand], fill=INK, width=11); d.line([back, hand], fill=(60, 44, 34), width=6)                     # the grip
    gx, gy = math.cos(ang) * 22, -math.sin(ang) * 22; d.line([(hand[0] - gx, hand[1] - gy), (hand[0] + gx, hand[1] + gy)], fill=INK, width=10); d.line([(hand[0] - gx, hand[1] - gy), (hand[0] + gx, hand[1] + gy)], fill=PLATE_L, width=5)  # crossguard
    d.line([hand, tip], fill=INK, width=12); d.line([hand, tip], fill=(196, 198, 212), width=7); d.line([hand, tip], fill=(232, 232, 240), width=2)
    d.ellipse([back[0] - 7, back[1] - 7, back[0] + 7, back[1] + 7], fill=PLATE_L, outline=INK, width=2)              # pommel

def knight_side(hip=(176, GROUND - 268), lean=0.08, legs=((0, 0.1), (0, 0.1)), arms=((0.3, 0.6), (0.2, 0.5)), sword=1.2, shield=(0.0, 0.6), tilt=0.0, blade=128):
    """the knight side-on from joint angles; sword: the blade's angle; shield: (tilt, how much of its face shows)"""
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    thigh, shin, upper, fore = 120, 118, 80, 74
    sh = rot((hip[0], hip[1] - 158), hip, lean); head = rot((hip[0] + 6, hip[1] - 214), hip, lean)
    Lg = []
    for ha, kb in legs: k = limb(hip, ha, thigh); a = limb(k, ha - kb, shin); Lg.append((k, a))
    A = []
    for sa, ea in arms: e = limb(sh, sa, upper); w = limb(e, sa + ea, fore); A.append((e, w))
    low = max([a[1] + 12 for k, a in Lg] + [k[1] for k, a in Lg])
    dy = GROUND - low; T = lambda p: (p[0], p[1] + dy)
    hip, sh, head = T(hip), T(sh), T(head)
    def leg(k, a, col):
        plate(d, hip, T(k), 30, col); plate(d, T(k), T(a), 24, col); cop(d, T(k), 15, col); sabaton(d, T(a), 1, col)
    def arm(e, w, col): plate(d, sh, T(e), 24, col); plate(d, T(e), T(w), 21, col); cop(d, T(e), 12, col); hx, hy = T(w); d.rectangle([hx - 11, hy - 11, hx + 11, hy + 11], fill=col, outline=INK, width=3)
    # the far side: arm and shield, leg
    arm(*A[0], PLATE_D); kite(d, T(A[0][1]), shield[0], 1.05, shield[1]); leg(*Lg[0], PLATE_D)
    # the body: faulds, breastplate (a lean wedge), the gorget, the helm
    for i in range(3):
        y0 = hip[1] - 26 + i * 16; d.polygon([(hip[0] - 34 - i * 3, y0), (hip[0] + 30 + i * 3, y0 - 2), (hip[0] + 34 + i * 4, y0 + 18), (hip[0] - 36 - i * 4, y0 + 20)], fill=PLATE if i % 2 == 0 else PLATE_D, outline=INK)
    B = [rot(p, hip, lean) for p in [(hip[0] - 34, hip[1] - 150), (hip[0] + 32, hip[1] - 152), (hip[0] + 40, hip[1] - 100), (hip[0] + 28, hip[1] - 30), (hip[0] - 30, hip[1] - 30), (hip[0] - 40, hip[1] - 100)]]
    d.polygon(B, fill=PLATE, outline=INK, width=4); d.line([B[1], B[2], B[3]], fill=PLATE_L, width=4)
    d.ellipse([sh[0] - 26, sh[1] - 4, sh[0] + 26, sh[1] + 12], fill=PLATE_D, outline=INK, width=3)                    # gorget
    helm(d, head, lean * 0.5 + tilt)
    # the near side: leg, pauldron, arm and sword
    leg(*Lg[1], PLATE)
    d.ellipse([sh[0] - 34, sh[1] - 18, sh[0] + 30, sh[1] + 34], fill=PLATE, outline=INK, width=4); d.arc([sh[0] - 26, sh[1] - 10, sh[0] + 22, sh[1] + 28], 190, 320, fill=PLATE_L, width=3)
    longsword(d, T(A[1][1]), sword, blade); arm(*A[1], PLATE)
    return im

def knight_front(pose="walk", phase=0.0):
    """the knight facing you: walking (phase), or pose slash0/slash1, charge, block, hurt, smash0/smash1"""
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    cx = W // 2; s = math.sin(phase * 2 * math.pi) if pose == "walk" else 0.0
    crouch = {"smash1": 26, "charge": 10, "hurt": 0}.get(pose, 0)
    hip = (cx, GROUND - 262 + crouch + abs(math.cos(phase * 2 * math.pi)) * 5 * (pose == "walk")); sh_y = hip[1] - 152
    head = (cx + (-14 if pose == "hurt" else 0), hip[1] - 210 + (10 if pose == "hurt" else 0))
    # legs: the one coming toward you a touch lower on screen; the other lifts
    for side in (-1, 1):
        lift = max(0, s * side) if pose == "walk" else 0; hj = (cx + side * 28, hip[1] + 6)
        wide = 1.5 if pose in ("smash1", "charge", "block") else 1.0
        foot = (cx + side * 36 * wide, GROUND - 12 - lift * 40); knee = ((hj[0] + foot[0]) / 2 + side * (6 + lift * 10), (hj[1] + foot[1]) / 2 - lift * 8)
        col = PLATE if s * side <= 0 else PLATE_D
        plate(d, hj, knee, 30, col); plate(d, knee, foot, 24, col); cop(d, knee, 15, col)
        d.polygon([(foot[0] - 18, foot[1] - 8), (foot[0] + 18, foot[1] - 8), (foot[0] + 20, foot[1] + 12), (foot[0] - 20, foot[1] + 12)], fill=col, outline=INK, width=3)
    for i in range(3): y0 = hip[1] - 24 + i * 16; d.polygon([(cx - 50 - i * 4, y0), (cx + 50 + i * 4, y0), (cx + 54 + i * 5, y0 + 18), (cx - 54 - i * 5, y0 + 18)], fill=PLATE if i % 2 == 0 else PLATE_D, outline=INK)
    d.polygon([(cx - 56, sh_y + 4), (cx + 56, sh_y + 4), (cx + 48, hip[1] - 60), (cx + 34, hip[1] - 26), (cx - 34, hip[1] - 26), (cx - 48, hip[1] - 60)], fill=PLATE, outline=INK, width=4)   # breastplate
    d.line([(cx, sh_y + 8), (cx, hip[1] - 30)], fill=PLATE_L, width=3)
    d.ellipse([cx - 30, sh_y - 10, cx + 30, sh_y + 12], fill=PLATE_D, outline=INK, width=3)
    helm(d, head, 0.12 if pose == "hurt" else 0.0, front=True)
    for side in (-1, 1): d.ellipse([cx + side * 54 - 30, sh_y - 14, cx + side * 54 + 30, sh_y + 34], fill=PLATE, outline=INK, width=4)  # pauldrons
    # arms: right (sword, on your left) and left (shield, on your right)
    R = (cx - 62, sh_y + 10); Lf = (cx + 62, sh_y + 10)
    if pose == "slash0": re, rw, sa = (cx - 86, sh_y - 30), (cx - 70, sh_y - 96), 3.5          # sword raised high to its side
    elif pose == "slash1": re, rw, sa = (cx - 30, sh_y + 60), (cx + 40, sh_y + 96), 1.1        # swung across and down
    elif pose == "smash0": re, rw, sa = (cx - 30, sh_y - 66), (cx - 4, sh_y - 128), 3.1        # overhead in both hands
    elif pose == "smash1": re, rw, sa = (cx - 24, sh_y + 64), (cx - 4, sh_y + 120), 0.05       # brought down in front
    elif pose == "hurt": re, rw, sa = (cx - 100, sh_y + 20), (cx - 136, sh_y - 20), 2.6        # flung out
    else: re, rw, sa = (cx - 70 - s * 4, sh_y + 76), (cx - 66, sh_y + 146 + s * 10), 0.25       # at its side, point low
    plate(d, R, re, 24); plate(d, re, rw, 21); cop(d, re, 12); d.rectangle([rw[0] - 12, rw[1] - 12, rw[0] + 12, rw[1] + 12], fill=PLATE, outline=INK, width=3)
    if pose in ("smash0", "smash1"):  # both hands on the grip
        plate(d, Lf, (cx + 20, (sh_y + rw[1]) / 2), 24); plate(d, (cx + 20, (sh_y + rw[1]) / 2), (rw[0] + 14, rw[1]), 21)
    longsword(d, rw, sa, 134)
    if pose not in ("smash0", "smash1"):
        if pose in ("charge", "block"): le, lw, sc, at = (cx + 40, sh_y + 30), (cx + 10, sh_y + (10 if pose == "block" else 70)), 1.5, (cx + 6, sh_y + (-6 if pose == "block" else 64))
        elif pose == "hurt": le, lw, sc, at = (cx + 96, sh_y + 30), (cx + 120, sh_y + 90), 1.0, (cx + 124, sh_y + 96)
        else: le, lw, sc, at = (cx + 70, sh_y + 70), (cx + 72, sh_y + 128 - s * 8), 1.1, (cx + 76, sh_y + 128 - s * 8)
        plate(d, Lf, le, 24); plate(d, le, lw, 21); cop(d, le, 12)
        kite(d, at, 0.0, sc, 1.0)
    return im

def knight_poses():
    side = [(f"walk{i}", knight_side(legs=[(0.38 * math.sin((i / 6 + 0.5) * 2 * math.pi), 0.08 + 0.5 * max(0, -math.cos((i / 6 + 0.5) * 2 * math.pi))),
                                           (0.38 * math.sin(i / 6 * 2 * math.pi), 0.08 + 0.5 * max(0, -math.cos(i / 6 * 2 * math.pi)))],
                                     arms=[(0.35 - 0.15 * math.sin(i / 6 * 2 * math.pi), 0.9), (0.2 + 0.2 * math.sin(i / 6 * 2 * math.pi), 0.55)], sword=1.25, shield=(-0.1, 0.55))) for i in range(6)]
    side += [
        ("slash0", knight_side(hip=(232, GROUND - 268), lean=-0.05, legs=((-0.3, 0.2), (0.3, 0.15)), arms=((0.5, 1.0), (-2.2, 0.6)), sword=-2.6, shield=(0.15, 0.7), tilt=-0.1)),
        ("slash1", knight_side(hip=(110, GROUND - 268), lean=0.22, legs=((-0.4, 0.15), (0.45, 0.4)), arms=((0.1, 0.8), (1.05, 0.05)), sword=0.85, shield=(-0.3, 0.5), tilt=0.15, blade=116)),  # the follow-through: low and forward
        ("charge", knight_side(hip=(122, GROUND - 268), lean=0.42, legs=((-0.55, 0.1), (0.5, 0.6)), arms=((1.25, 0.25), (0.1, 0.4)), sword=0.55, shield=(-0.2, 1.0), tilt=0.1)),
        ("smash0", knight_side(hip=(206, GROUND - 268), lean=-0.12, legs=((-0.25, 0.1), (0.25, 0.1)), arms=((-2.5, 0.3), (-2.7, 0.4)), sword=-2.75, shield=(0.0, 0.3), tilt=-0.2)),
        ("smash1", knight_side(hip=(120, GROUND - 268), lean=0.42, legs=((-0.3, 0.25), (0.45, 0.7)), arms=((0.95, 0.15), (0.9, 0.12)), sword=0.6, shield=(0.2, 0.4), tilt=0.25, blade=116)),  # brought down: the point at the floor in front
        ("block", knight_side(lean=0.12, legs=((-0.35, 0.15), (0.35, 0.3)), arms=((1.45, -0.7), (0.3, 0.6)), sword=0.8, shield=(0.05, 1.0), tilt=0.05)),
        ("hurt", knight_side(lean=-0.3, legs=((-0.3, 0.3), (0.25, 0.05)), arms=((-0.6, 0.6), (1.1, 0.9)), sword=2.4, shield=(0.6, 0.6), tilt=-0.4)),
    ]
    front = [(f"fwalk{i}", knight_front("walk", i / 4)) for i in range(4)] + [(f"f{k}", knight_front(k)) for k in ("slash0", "slash1", "charge", "block", "hurt", "smash0", "smash1")]
    return side, front

def knight_heap():
    """what's left: the plates fallen in a heap, the helm on its side, the sword across them, the light gone out"""
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    for a, b, w in [((60, 532), (170, 538), 30), ((150, 540), (270, 530), 26), ((110, 522), (210, 545), 24)]: plate(d, a, b, w, PLATE_D)
    d.polygon([(130, 500), (230, 496), (244, 536), (120, 540)], fill=PLATE, outline=INK, width=4)
    kite(d, (90, 520), 1.4, 0.8, 0.6); longsword(d, (210, 536), 1.62, 140)
    hx, hy = 300, 520; d.polygon([(hx - 30, hy + 26), (hx - 34, hy - 10), (hx - 20, hy - 34), (hx + 8, hy - 38), (hx + 30, hy - 26), (hx + 34, hy + 22)], fill=PLATE, outline=INK, width=4); d.line([(hx - 4, hy - 6), (hx + 26, hy - 8)], fill=INK, width=6)
    return im

KNIGHT_PROMPT = ("an animated suit of dark iron plate armor with no one inside, a great helm with a narrow eye slit glowing green, "
                 "side view, full body, a longsword and a kite shield, battered dented steel, dark fantasy horror game sprite, "
                 "highly detailed, ink outlines and painted shading, plain dark background")
KNIGHT_FRONT_PROMPT = ("an animated suit of dark iron plate armor with no one inside facing the viewer, front view, symmetrical, a great "
                       "helm with a narrow eye slit glowing green, a longsword and a kite shield, battered dented steel, dark fantasy "
                       "horror game sprite, highly detailed, ink outlines and painted shading, plain dark background")

def knight(seed):
    sd.LOOK = COLD_INK; sd.NEG += ", face, skin, person inside, man, woman"
    side, front = knight_poses(); frames = []
    for key, src in side + [("heap", knight_heap())]:
        t = time.time(); frames.append((key, paint(f"knight-{key}", src, KNIGHT_PROMPT, seed, 0.66, 0.66))); print(f"  knight {key} ({time.time() - t:.0f}s)", flush=True)
    for key, src in front:
        t = time.time(); frames.append((key, paint(f"knight-{key}", src, KNIGHT_FRONT_PROMPT, seed, 0.66, 0.66))); print(f"  knight {key} ({time.time() - t:.0f}s)", flush=True)
    return pack("knight", frames, {"height": 520, "walk": [f"walk{i}" for i in range(6)], "fwalk": [f"fwalk{i}" for i in range(4)], "look": 2})

def knight_try(key, seed, denoise=0.66, strength=0.66):
    """paint one knight frame again (another seed, or more held to its drawing); it lands in raw/ beside the others"""
    sd.LOOK = COLD_INK; sd.NEG += ", face, skin, person inside, man, woman"
    side, front = knight_poses(); allp = dict(side + [("heap", knight_heap())] + front)
    return paint(f"knight-{key}", allp[key], KNIGHT_FRONT_PROMPT if key.startswith("f") else KNIGHT_PROMPT, seed, denoise, strength) and RAW / f"knight-{key}-{seed}.png"

def knight_pack(picks, seed=6061):
    """pack the sheet from the painted frames in raw/: seed's, except where picks says which seed (key -> seed)"""
    side, front = knight_poses(); keys = [k for k, _ in side] + ["heap"] + [k for k, _ in front]
    frames = [(k, Image.open(RAW / f"knight-{k}-{picks.get(k, seed)}.png").convert("RGBA")) for k in keys]
    return pack("knight", frames, {"height": 520, "walk": [f"walk{i}" for i in range(6)], "fwalk": [f"fwalk{i}" for i in range(4)], "look": 2})

def knight_preview():
    side, front = knight_poses(); allp = side + [("heap", knight_heap())] + front
    cols = 9; sheet = Image.new("RGB", (W // 2 * cols, H // 2 * ((len(allp) + cols - 1) // cols)), BG)
    for i, (k, im) in enumerate(allp):
        t = im.resize((W // 2, H // 2)); ImageDraw.Draw(t).text((4, 4), k, fill=(255, 255, 255)); sheet.paste(t, ((i % cols) * W // 2, (i // cols) * H // 2))
    sheet.save(RAW / "preview-knight.png"); return RAW / "preview-knight.png"

# ---------- the cinder: a corpse that walks burning, drawn on the skeleton rig, charred, cracked with green light ----------
CHAR, EMBER, FLAME = (54, 48, 46), (110, 236, 140), (40, 150, 80)
def cinder_burn(im, seed, k=1.0):
    """char a drawn skeleton (the bones go black-brown, the ink stays), crack it with green light, and set green flames
    licking up off its top edges (leaning back: it walks forward and the fire trails)"""
    a = np.asarray(im, np.float32); sil = np.abs(a - np.array(BG, np.float32)).sum(-1) > 18
    lum = (a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11) / 255
    char = np.array(CHAR, np.float32) * (0.55 + lum[..., None] * 0.75)
    out = np.where((sil & (lum > 0.2))[..., None], char, a)
    img = Image.fromarray(out.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
    rng = random.Random(seed); ys, xs = np.nonzero(sil)
    if not len(xs): return img
    for _ in range(int(30 * k)):   # cracks: short glowing zig-zags inside the body
        i = rng.randrange(len(xs)); x, y = int(xs[i]), int(ys[i]); pts = [(x, y)]
        for _ in range(3): x += rng.randint(-9, 9); y += rng.randint(-12, 12); pts.append((x, y))
        d.line(pts, fill=EMBER, width=2)
    top, bot = int(ys.min()), int(ys.max()); upper = top + (bot - top) * 0.48   # flames only off the upper body (head, shoulders, arms)
    def tongue(x, y, h, lean, w):
        """a curling tongue of flame: widest at its root, an S-bend, a thin tip"""
        pts = [(x - w, y + 6), (x - w * 0.8 + lean * 0.2, y - h * 0.3), (x - w * 0.2 + lean * 0.6, y - h * 0.62), (x + lean, y - h),
               (x + w * 0.35 + lean * 0.5, y - h * 0.55), (x + w * 0.75 + lean * 0.15, y - h * 0.25), (x + w, y + 6)]
        d.polygon(catmull_open(pts), fill=FLAME, outline=INK)
        d.polygon(catmull_open([(x - w * 0.45, y + 3), (x - w * 0.2 + lean * 0.4, y - h * 0.4), (x + lean * 0.55, y - h * 0.62), (x + w * 0.3 + lean * 0.2, y - h * 0.3), (x + w * 0.45, y + 3)]), fill=EMBER)
    for x in range(int(xs.min()), int(xs.max()), 9):
        col = np.nonzero(sil[:, x])[0]
        if not len(col) or col.min() > upper or rng.random() < 0.25: continue
        tongue(x, int(col.min()) + 6, rng.randint(36, 92) * k, rng.uniform(-22, 8), rng.uniform(8, 13))
    return img

def catmull_open(pts, n=5):
    """a smooth closed outline through the points (for flame tongues)"""
    out = []; m = len(pts)
    for i in range(m):
        p0, p1, p2, p3 = pts[(i - 1) % m], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]
        for j in range(n):
            t = j / n; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3) for c in range(2)))
    return out

def cinder_ash():
    """what's left: a low heap of ash and a few charred bones, embers in it"""
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    d.polygon([(50, 548), (90, 526), (150, 512), (220, 516), (290, 528), (330, 548)], fill=(70, 66, 66), outline=INK)
    for a_, b_, w_ in [((90, 540), (200, 530), 11), ((170, 544), (290, 536), 11), ((130, 524), (236, 544), 9)]: bone(d, a_, b_, w_, CHAR)
    skull(d, (286, 512), 0.9, CHAR)
    return cinder_burn(im, 99, 0.45)

def cinder_poses():
    global SHADE
    second_look(); SHADE = False                      # (the shaded bones; their grave rags have burnt away)
    side = [(f"walk{i}", skel_pose(**walk_spec(i / 4))) for i in range(4)]
    side += [("throw0", skel_pose((182, GROUND - 252), lean=0.05, legs=((-0.25, 0.25), (0.3, 0.15)), arms=((0.4, 0.6), (-2.4, 0.7)), tilt=-0.15, jaw=0.6)),
             ("throw1", skel_pose((182, GROUND - 252), lean=0.3, legs=((-0.35, 0.2), (0.35, 0.35)), arms=((-0.3, 0.5), (2.0, -0.4)), tilt=0.1, jaw=0.3)),
             ("hurt", skel_pose((182, GROUND - 252), lean=-0.22, legs=((-0.3, 0.3), (0.25, 0.05)), arms=((-0.9, 0.9), (0.9, 1.1)), tilt=-0.45, jaw=0.8))]
    front = [(f"fwalk{i}", skeleton_front(i / 4)) for i in range(4)] + [("fthrow0", skeleton_front(0.0, strike=0)), ("fthrow1", skeleton_front(0.0, strike=1)), ("fhurt", skeleton_front(0.0, pose="hurt"))]
    return [(k, cinder_burn(im, i)) for i, (k, im) in enumerate(side)] + [("ash", cinder_ash())], [(k, cinder_burn(im, 50 + i)) for i, (k, im) in enumerate(front)]

CINDER_PROMPT = ("a burning undead corpse, side view, full body, a charred blackened skeleton with cracked smouldering bones, glowing green "
                 "embers in the cracks, wreathed in ghostly green flames, dark fantasy horror game sprite, highly detailed, ink outlines and "
                 "painted shading, plain dark background")
CINDER_FRONT_PROMPT = ("a burning undead corpse walking straight toward the viewer, front view, facing the camera, symmetrical, full body, a charred "
                       "blackened skeleton with cracked smouldering bones, glowing green embers in the cracks, wreathed in ghostly green flames, dark "
                       "fantasy horror game sprite, highly detailed, ink outlines and painted shading, plain dark background")
EMBER_INK = dict(style=("ink and wash illustration, heavy black ink outlines, painted shading, charred blacks and ashen greys, ghostly bright green fire, "
                        "grim, gothic horror, highly detailed, masterpiece"), neg="yellow, orange, red fire, warm colors, cartoon, flat colors")

# ---------- the mourner: a veiled widow in black, floating, her face always under the veil ----------
GOWN, GOWN_L, VEIL, LACE, GLOVE = (36, 34, 42), (70, 66, 78), (20, 18, 24), (98, 94, 106), (128, 124, 134)
def _mourner_arm(d, sh, el, ha, col):
    """a long black sleeve (upper arm, forearm widening to a bell cuff) and a gloved hand"""
    d.line([sh, el], fill=INK, width=30); d.line([sh, el], fill=col, width=24)
    dx, dy = ha[0] - el[0], ha[1] - el[1]; L = math.hypot(dx, dy) or 1; nx, ny = -dy / L, dx / L; cx_, cy_ = el[0] + dx * 0.78, el[1] + dy * 0.78
    d.polygon([(el[0] + nx * 12, el[1] + ny * 12), (cx_ + nx * 19, cy_ + ny * 19), (cx_ - nx * 19, cy_ - ny * 19), (el[0] - nx * 12, el[1] - ny * 12)], fill=col, outline=INK)
    d.ellipse([el[0] - 13, el[1] - 13, el[0] + 13, el[1] + 13], fill=col)
    ux, uy = dx / L, dy / L
    d.polygon([(cx_ + nx * 9, cy_ + ny * 9), (ha[0] + ux * 14 + nx * 7, ha[1] + uy * 14 + ny * 7), (ha[0] + ux * 22, ha[1] + uy * 22), (ha[0] + ux * 14 - nx * 8, ha[1] + uy * 14 - ny * 8), (cx_ - nx * 9, cy_ - ny * 9)], fill=GLOVE, outline=INK)
def mourner_side(phase=0.0, wail=0, hurt=False):
    """side-on, facing right: a fitted bodice, a full skirt trailing back into strips, a veil over her whole head falling
    to her waist. wail 0: drifting, head bowed, hands clasped at her breast; 1: rising, arms lifting, head tilting back;
    2: the keen, arms flung wide, head thrown back. Returns the drawing, where her flower goes, and her head (centre, radii)"""
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im); rng = random.Random(23)
    sp = math.sin(phase * 2 * math.pi); cp = math.cos(phase * 2 * math.pi)
    cx = 178 + round(sp * 3); top = 74 + round(cp * 5) + (12 if hurt else 0)
    back = -0.3 if hurt else (0.0, -0.1, -0.22)[wail]   # leaning back as she keens (or is struck)
    W0 = (cx + 2, top + 216)
    R = lambda p: rot(p, W0, back)
    # the skirt, trailing back into strips that sway as she drifts
    strips = []
    for i in range(8):
        x = cx + 66 - i * 21; y = 432 + rng.randint(-10, 20); sw = math.sin(phase * 2 * math.pi - i * 0.6) * (8 + i * 2.5)
        strips += [(x, y), (x - 12 - rng.randint(0, 22) + sw, 492 + rng.randint(0, 50) - abs(sw) * 0.3), (x - 9, y + 8)]
    d.polygon([(cx - 26, top + 208), (cx + 30, top + 208), (cx + 60, top + 320), (cx + 72, 432)] + strips + [(cx - 100, 424), (cx - 78, top + 320)], fill=GOWN, outline=INK)
    for i in range(6): x = cx - 54 + i * 20; d.line([(x + 18, top + 232), (x - 10 + rng.randint(-6, 6), 424)], fill=GOWN_L, width=3)   # folds
    # the bodice and a high collar
    d.polygon([R(p) for p in [(cx - 28, top + 100), (cx + 30, top + 104), (cx + 24, top + 214), (cx - 22, top + 214)]], fill=GOWN, outline=INK)
    sh = R((cx + 4, top + 108)); neck = R((cx + 8, top + 94)); breast = R((cx + 24, top + 128))
    # the far arm, then the near (gloved hands)
    if hurt: arms = [((cx - 40, top + 150), (cx - 70, top + 110)), ((cx + 50, top + 140), (cx + 80, top + 96))]
    elif wail == 0: arms = [((cx + 20, top + 168), (cx + 34, top + 134)), ((cx + 24, top + 172), (cx + 40, top + 140))]
    elif wail == 1: arms = [((cx + 34, top + 140), (cx + 74, top + 96)), ((cx + 44, top + 146), (cx + 86, top + 108))]
    else: arms = [((cx - 36, top + 110), (cx - 62, top + 44)), ((cx + 54, top + 112), (cx + 98, top + 50))]
    _mourner_arm(d, sh, R(arms[0][0]), R(arms[0][1]), GOWN_L)
    # the head under its veil (bowed when she drifts, thrown back when she keens), the veil falling down her back
    hc = R((cx + 16 - (6 if wail == 0 else 0), top + 46 + (6 if wail == 0 else 0)))
    tilt = (0.35, -0.2, -0.55)[wail] if not hurt else -0.6
    veil = [rot(p, hc, tilt) for p in [(hc[0] - 6, hc[1] - 34), (hc[0] + 22, hc[1] - 24), (hc[0] + 30, hc[1] + 10), (hc[0] + 18, hc[1] + 40)]] + \
           [R((cx + 4, top + 120)), R((cx - 40, top + 220)), R((cx - 56, top + 214)), R((cx - 44, top + 120)), rot((hc[0] - 30, hc[1] - 6), hc, tilt)]
    d.polygon(veil, fill=VEIL, outline=INK)
    d.line(veil[3:6], fill=LACE, width=3)                                                  # the lace hem of the veil
    d.ellipse([hc[0] - 24, hc[1] - 30, hc[0] + 24, hc[1] + 30], fill=VEIL, outline=INK, width=3)
    d.arc([hc[0] - 21, hc[1] - 27, hc[0] + 21, hc[1] + 27], 300, 80, fill=LACE, width=2)   # only the veil's edge catches the light
    d.line([neck, (neck[0] + 2, neck[1] + 12)], fill=INK, width=22); d.line([neck, (neck[0] + 2, neck[1] + 12)], fill=GOWN, width=16)  # the high collar
    _mourner_arm(d, sh, R(arms[1][0]), R(arms[1][1]), GOWN)
    return im, breast, (hc, 30, 36)

def mourner_front(phase=0.0, wail=0, hurt=False):
    """facing you: the same widow, symmetrical; hands clasped at her breast (drifting), lifting, or flung wide (the keen)"""
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im); rng = random.Random(29)
    sp = math.sin(phase * 2 * math.pi); cp = math.cos(phase * 2 * math.pi)
    cx = W // 2 + round(sp * 3); top = 74 + round(cp * 5) + (12 if hurt else 0)
    strips = []
    for i in range(10):
        x = cx + 100 - i * 22; y = 430 + rng.randint(-10, 24); sw = math.sin(phase * 2 * math.pi + i * 0.7) * 9
        strips += [(x, y), (x - 6 + rng.randint(-8, 8) + sw, 492 + rng.randint(0, 50) - abs(sw) * 0.4), (x - 14, y + 8)]
    d.polygon([(cx - 30, top + 206), (cx + 30, top + 206), (cx + 70, top + 300), (cx + 100, 430)] + strips + [(cx - 100, 430), (cx - 70, top + 300)], fill=GOWN, outline=INK)
    for i in range(7): x = cx - 66 + i * 22; d.line([(x * 0.6 + cx * 0.4, top + 226), (x + rng.randint(-10, 10), 426)], fill=GOWN_L, width=3)
    d.polygon([(cx - 36, top + 100), (cx + 36, top + 100), (cx + 26, top + 212), (cx - 26, top + 212)], fill=GOWN, outline=INK)   # bodice
    # the veil: over the whole head and down past the shoulders
    up = (0, 8, 18)[wail] if not hurt else 14                                  # her head goes back: less of the veil's crown shows
    hc = (cx + (6 if hurt else 0), top + 44 + (8 if wail == 0 else 0) + up * 0.3)
    d.polygon([(hc[0] - 30, hc[1] - 20), (hc[0], hc[1] - 38 + up), (hc[0] + 30, hc[1] - 20), (cx + 62, top + 160), (cx + 52, top + 210), (cx - 52, top + 210), (cx - 62, top + 160)], fill=VEIL, outline=INK)
    d.line([(cx + 52, top + 210), (cx - 52, top + 210)], fill=LACE, width=3)
    d.ellipse([hc[0] - 26, hc[1] - 32 + up * 0.5, hc[0] + 26, hc[1] + 30], fill=VEIL, outline=INK, width=3)
    d.arc([hc[0] - 23, hc[1] - 29 + up * 0.5, hc[0] + 23, hc[1] + 27], 200, 340, fill=LACE, width=2)
    for side in (-1, 1):
        sh = (cx + side * 40, top + 110)
        if hurt: el, ha = (cx + side * 76, top + 150), (cx + side * 104, top + 110)
        elif wail == 0: el, ha = (cx + side * 46, top + 176), (cx + side * 10, top + 146)          # clasped at her breast
        elif wail == 1: el, ha = (cx + side * 74, top + 150), (cx + side * 90, top + 98)
        else: el, ha = (cx + side * 92, top + 108), (cx + side * 128, top + 50)                  # flung wide
        _mourner_arm(d, sh, el, ha, GOWN_L if side < 0 else GOWN)
    return im, (cx + 20, top + 126), (hc, 30, 36)

def flower_decal(im, xy, r=8):
    """her pink flower (Elowen's), pinned at her breast: SD paints it away and tame() would grey it, so it goes on after"""
    d = ImageDraw.Draw(im); x, y = xy
    for k in range(5):
        a = k / 5 * math.tau - math.pi / 2; px, py = x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62
        d.ellipse([px - r * 0.52, py - r * 0.52, px + r * 0.52, py + r * 0.52], fill=(236, 128, 160, 255), outline=(120, 50, 70, 255))
    d.ellipse([x - r * 0.3, y - r * 0.3, x + r * 0.3, y + r * 0.3], fill=(250, 214, 120, 255))
    return im

def veil_face(im, head):
    """whatever SD put under the veil goes back to dark lace: she has no face to see"""
    (hx, hy), rx, ry = head; a = np.asarray(im, np.float32)
    yy, xx = np.mgrid[0:H, 0:W]; m = (((xx - hx) / rx) ** 2 + ((yy - hy) / ry) ** 2 < 1).astype(np.float32)
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), np.float32) / 255 * 0.82
    m *= a[..., 3] / 255
    a[..., :3] = a[..., :3] * (1 - m[..., None]) + np.array(VEIL, np.float32) * m[..., None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")

def mourner_poses():
    side = [(f"drift{i}", *mourner_side(i / 4)) for i in range(4)] + [("wail0", *mourner_side(0.0, 1)), ("wail1", *mourner_side(0.0, 2)), ("hurt", *mourner_side(0.0, 0, True))]
    front = [(f"fdrift{i}", *mourner_front(i / 4)) for i in range(4)] + [("fwail0", *mourner_front(0.0, 1)), ("fwail1", *mourner_front(0.0, 2)), ("fhurt", *mourner_front(0.0, 0, True))]
    return side, front

MOURNER_PROMPT = ("a ghostly veiled widow floating, side view, full body, a long black victorian mourning gown with a high collar, a black lace "
                  "veil covering her whole head and face, long black sleeves, pale grey gloved hands, the hem of the gown trailing away into "
                  "tattered strips, grief, dark fantasy horror game sprite, highly detailed, ink outlines and painted shading, plain dark background")
MOURNER_FRONT_PROMPT = ("a ghostly veiled widow floating straight toward the viewer, front view, facing the camera, symmetrical, full body, a long "
                        "black victorian mourning gown with a high collar, a black lace veil covering her whole head and face, long black sleeves, "
                        "pale grey gloved hands, the hem trailing away into tattered strips, grief, dark fantasy horror game sprite, highly detailed, "
                        "ink outlines and painted shading, plain dark background")

# ---------- painting any of the newer enemies by name (frames, prompts, look, how hard SD is held to the drawing) ----------
def _poses(kind):
    if kind == "cinder":
        side, front = cinder_poses(); return [(k, im, None, None) for k, im in side], [(k, im, None, None) for k, im in front]
    if kind == "mourner":
        side, front = mourner_poses(); return side, front
    raise SystemExit(f"unknown kind {kind}")
KINDS = {
    "cinder": dict(prompt=CINDER_PROMPT, front=CINDER_FRONT_PROMPT, look=EMBER_INK, denoise=0.62, strength=0.7, neg="", meta={"height": 500, "walk": [f"walk{i}" for i in range(4)], "fwalk": [f"fwalk{i}" for i in range(4)], "look": 2}),
    "mourner": dict(prompt=MOURNER_PROMPT, front=MOURNER_FRONT_PROMPT, look=COLD_INK, denoise=0.64, strength=0.68, neg=", face, eyes, mouth, skin, lips, nose, beautiful woman, portrait, hair",
                    meta={"height": 500, "drift": [f"drift{i}" for i in range(4)], "fdrift": [f"fdrift{i}" for i in range(4)], "look": 2}),
}
def _finish(kind, im, flower, head):
    if kind == "mourner": im = flower_decal(veil_face(im, head), flower)
    return im
def enemy_paint(kind, seed=6061, only=None, resume=False):
    K = KINDS[kind]; sd.LOOK = K["look"]; sd.NEG += K["neg"]
    side, front = _poses(kind); frames = []
    for (key, src, flower, head), prompt in [(x, K["prompt"]) for x in side] + [(x, K["front"]) for x in front]:
        if only and key not in only: continue
        done = RAW / f"{kind}-{key}-{seed}.png"
        if resume and done.exists(): frames.append((key, _finish(kind, Image.open(done).convert("RGBA"), flower, head))); continue   # (painted before: keep it)
        t = time.time(); im = paint(f"{kind}-{key}", src, prompt, seed, K["denoise"], K["strength"], grow=9)
        frames.append((key, _finish(kind, im, flower, head))); print(f"  {kind} {key} ({time.time() - t:.0f}s)", flush=True)
    if only: return frames
    return pack(kind, frames, K["meta"])
def enemy_pack(kind, picks, seed=6061):
    """rebuild a sheet from the painted frames in raw/ (picks: frame -> seed), putting the decals back on"""
    side, front = _poses(kind)
    frames = [(k, _finish(kind, Image.open(RAW / f"{kind}-{k}-{picks.get(k, seed)}.png").convert("RGBA"), fl, hd)) for k, _, fl, hd in side + front]
    return pack(kind, frames, KINDS[kind]["meta"])
def enemy_preview(kind):
    side, front = _poses(kind); allp = side + front
    cols = 8; sheet = Image.new("RGB", (W // 2 * cols, H // 2 * ((len(allp) + cols - 1) // cols)), BG)
    for i, (k, im, fl, hd) in enumerate(allp):
        im = im.convert("RGBA")
        if fl: flower_decal(im, fl)
        t = im.convert("RGB").resize((W // 2, H // 2)); ImageDraw.Draw(t).text((4, 4), k, fill=(255, 255, 255)); sheet.paste(t, ((i % cols) * W // 2, (i // cols) * H // 2))
    sheet.save(RAW / f"preview-{kind}.png"); return RAW / f"preview-{kind}.png"

if __name__ == "__main__":
    if sys.argv[1:2] == ["knight-preview"]: print(knight_preview()); sys.exit()
    if sys.argv[1:2] == ["preview"] and len(sys.argv) > 2 and sys.argv[2] in KINDS: print(enemy_preview(sys.argv[2])); sys.exit()          # preview cinder|mourner
    if sys.argv[1:2] == ["paint"]: print(sys.argv[2], enemy_paint(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 6061, resume="resume" in sys.argv)); sys.exit()   # paint cinder|mourner [seed] [resume]
    if sys.argv[1:2] == ["pack"]: print(enemy_pack(sys.argv[2], {k: int(v) for k, v in (a.split("=") for a in sys.argv[3:])})); sys.exit()  # pack mourner wail1=6062
    if sys.argv[1:2] == ["knight-try"]: print(knight_try(sys.argv[2], int(sys.argv[3]), *map(float, sys.argv[4:6]))); sys.exit()   # knight-try slash1 6062 [0.6 0.8]
    if sys.argv[1:2] == ["knight-pack"]: print(knight_pack({k: int(v) for k, v in (a.split("=") for a in sys.argv[2:])})); sys.exit()  # knight-pack slash1=6062
    if sys.argv[1:2] == ["knight"]: print("knight", knight(int(sys.argv[2]) if len(sys.argv) > 2 else 6061)); sys.exit()
    if sys.argv[1:2] == ["preview"]: print(preview()); sys.exit()
    if sys.argv[1:2] == ["wraith2front"]: print(wraith2front(int(sys.argv[2]) if len(sys.argv) > 2 else 6061)); sys.exit()
    if sys.argv[1:2] in (["skeleton2"], ["wraith2"]):  # the second pass (backs up the sheets it replaces into raw/)
        n = sys.argv[1][:-1]; seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 6061
        for ext in ("png", "json"):
            old = OUT / f"{n}.{ext}"
            if old.exists() and not (RAW / f"{n}-first.{ext}").exists(): (RAW / f"{n}-first.{ext}").write_bytes(old.read_bytes())
        print(n, (skeleton2 if n == "skeleton" else wraith2)(seed), flush=True); sys.exit()
    if sys.argv[1:2] == ["test"]: print(test_skel(sys.argv[2], int(sys.argv[3]))); sys.exit()
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else random.randint(1, 2**31)
    args = [a for a in args if a != str(seed)] or ["skeleton", "wraith"]
    if "--front" in sys.argv:  # only the facing-you frames, added to the sheets already there
        for n in args: print(n, add_front(n, seed), flush=True)
    else:
        for n in args: print(n, {"skeleton": skeleton, "wraith": wraith}[n](seed), flush=True)
