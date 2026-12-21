"""The hero, redesigned: a tall wizard in a wide-brimmed bent hat that shadows his eyes, long black hair, a short
shoulder mantle with steel pauldrons, layered robes with a runed front panel, a wide belt, a long tattered cloak with the
Order's tree sigil on its back, and a staff taller than he is: gnarled wood whose roots clutch a crystal.

He's a paper doll, not a sheet of poses: Stable Diffusion paints each PART once (three bodies: front, back, side; the
cloak; one sleeve and fist; the staff), and the game poses and animates them (shared/hero-rig.js): the cloak sways and
billows, the arm and staff swing through a real arc, the staff's crystal and his eyes glow in the player's colour.
So every frame is the same painting, and nothing flickers between poses.

Each part starts as a drawing made here (units: 1 u = 1/71 of his height, x to the right, h up from his feet), SD repaints
it (img2img + canny, as tools/sd_painted.py), and the drawing's own masks cut the layers apart.

  python tools/sd_hero_rig.py src                 just the source drawings -> art/hero-rig/src/ (to look at)
  python tools/sd_hero_rig.py [part ...] [--seed N]   paint (front back side arm staff; all if none named) and build
  python tools/sd_hero_rig.py build               rebuild the layers and rig.json from the paintings already in raw/
"""
import json, math, random, sys, time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "art" / "hero-rig"; SRC = OUT / "src"; RAW = OUT / "raw"
for d in (OUT, SRC, RAW): d.mkdir(parents=True, exist_ok=True)

SS = 3                      # supersampling for the source drawings
PPU = 8                     # pixels per unit in the finished layers
BG, INK = (42, 39, 51), (14, 10, 20)
ROBE = [(24, 18, 38), (36, 27, 56), (51, 38, 77), (75, 58, 107), (97, 76, 138), (126, 104, 168), (160, 140, 200)]  # dark -> light
STEEL = [(38, 38, 48), (62, 62, 76), (96, 96, 112), (138, 138, 154), (192, 192, 206)]
LEATHER = [(30, 22, 18), (54, 40, 30), (84, 62, 44)]
WOOD = [(40, 26, 15), (66, 45, 25), (94, 66, 38), (126, 92, 54)]
SKIN, SKIN_SH = (212, 194, 186), (140, 120, 124)
HAIR, HAIR_HI = (16, 12, 22), (52, 44, 68)
GREEN, GREEN_D, GREEN_L = (57, 255, 106), (20, 130, 56), (170, 255, 196)
SILVER = (178, 178, 194)

# ---------- drawing helpers ----------
def smooth(pts, it=2, closed=True):
    for _ in range(it):
        out, n = [], len(pts)
        if not closed: out.append(pts[0])
        for i in (range(n) if closed else range(n - 1)):
            a, b = pts[i], pts[(i + 1) % n]
            out += [(a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25), (a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75)]
        if not closed: out.append(pts[-1])
        pts = out
    return pts

def ribbon(center, widths):
    """a shape from a centreline and its half-width at each point"""
    left, right = [], []
    for i, (x, y) in enumerate(center):
        a, b = center[max(0, i - 1)], center[min(len(center) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1; nx, ny = -dy / l, dx / l; w = widths[i]
        left.append((x + nx * w, y + ny * w)); right.append((x - nx * w, y - ny * w))
    return left + right[::-1]

def tatter(x0, x1, lo, hi, n, seed):
    """a ragged hem from x0 to x1: points alternating between hi and (about) lo"""
    r = random.Random(seed); pts = []
    for i in range(n + 1):
        pts.append((x0 + (x1 - x0) * i / n + (r.random() - 0.5) * 0.5, hi + r.random() * 0.6 if i % 2 == 0 else lo + r.random() * 1.6))
    return pts

def taper(center, w0, w1):
    """a ribbon along a centreline that thins evenly from w0 to w1"""
    n = len(center); return ribbon(center, [w0 + (w1 - w0) * i / (n - 1) for i in range(n)])

def squeeze(h):
    """heroic proportions: everything below the chin is drawn narrower than the numbers say (the head and hat nearly as written)"""
    t = min(1, max(0, (h - 42) / 5)); t = t * t * (3 - 2 * t)
    return 0.74 + (0.9 - 0.74) * t

class Art:
    """a drawing in units, with a mask per named part, its line art (for SD to follow), and what should glow"""
    def __init__(s, wu, hu, ppu, cx, base, xs=None):
        s.ppu, s.cx, s.base, s.S, s.xs = ppu, cx, base, ppu * SS, xs
        s.size = (round(wu * ppu), round(hu * ppu)); big = (s.size[0] * SS, s.size[1] * SS)
        s.im = Image.new("RGB", big, BG); s.d = ImageDraw.Draw(s.im); s.masks = {}; s.md = None; s.big = big
        s.ln = Image.new("L", big, 0); s.ld = ImageDraw.Draw(s.ln); s.lw = max(1, round(0.13 * ppu * SS * 8 / ppu))
        s.gl = Image.new("RGBA", big, (0, 0, 0, 0)); s.gd = ImageDraw.Draw(s.gl); s.glowing = False
    def part(s, name):
        if name not in s.masks: s.masks[name] = Image.new("L", s.big, 0)
        s.md = ImageDraw.Draw(s.masks[name]); return s
    def pt(s, x, h): return ((s.cx + x * (s.xs(h) if s.xs else 1)) * s.S, (s.base - h) * s.S)
    def poly(s, pts, fill, outline=INK, w=0.32, sm=0):
        if sm: pts = smooth(pts, sm)
        P = [s.pt(*p) for p in pts]
        if fill: s.d.polygon(P, fill=fill)
        if s.md: s.md.polygon(P, fill=255)
        if s.glowing and fill: s.gd.polygon(P, fill=fill + (255,))
        if outline:
            s.d.line(P + [P[0]], fill=outline, width=max(1, round(w * s.S)), joint="curve"); s.ld.line(P + [P[0]], fill=255, width=s.lw, joint="curve")
            if s.md: s.md.line(P + [P[0]], fill=255, width=max(1, round(w * s.S)), joint="curve")
    def line(s, pts, fill=INK, w=0.22, sm=0, mask=False):
        if sm: pts = smooth(pts, sm, closed=False)
        P = [s.pt(*p) for p in pts]; s.d.line(P, fill=fill, width=max(1, round(w * s.S)), joint="curve"); s.ld.line(P, fill=255, width=s.lw, joint="curve")
        if s.glowing: s.gd.line(P, fill=fill + (255,), width=max(1, round(w * s.S)), joint="curve")
        if mask and s.md: s.md.line(P, fill=255, width=max(1, round(w * s.S)), joint="curve")
    def ell(s, x, h, rx, ry, fill, outline=INK, w=0.3):
        k = s.xs(h) if s.xs else 1
        (x0, y0), (x1, y1) = ((s.cx + x * k - rx * k) * s.S, (s.base - h - ry) * s.S), ((s.cx + x * k + rx * k) * s.S, (s.base - h + ry) * s.S)
        s.d.ellipse([x0, y0, x1, y1], fill=fill, outline=outline, width=max(1, round(w * s.S)) if outline else 0)
        if outline: s.ld.ellipse([x0, y0, x1, y1], outline=255, width=s.lw)
        if s.glowing: s.gd.ellipse([x0, y0, x1, y1], fill=(fill + (255,)) if fill else None, outline=(outline + (255,)) if outline and not fill else None, width=max(1, round(w * s.S)))
        if s.md: s.md.ellipse([x0, y0, x1, y1], fill=255)
    def glow(s, on=True): s.glowing = on; return s
    def done(s):
        s.lines = s.ln.resize(s.size, Image.LANCZOS).point(lambda v: 255 if v > 60 else 0)
        s.glows = s.gl.resize(s.size, Image.LANCZOS)
        im = s.im.resize(s.size, Image.LANCZOS)
        masks = {k: m.resize(s.size, Image.LANCZOS) for k, m in s.masks.items()}
        masks["_lines"], masks["_glow"] = s.lines, s.glows
        return im, masks

def union(masks, names=None):
    out = None
    for k, m in masks.items():
        if k.startswith("_") or (names and k not in names): continue
        out = m if out is None else ImageChops.lighter(out, m)
    return out

def shade(im, mask):
    """light from the upper left, the hem falling into shadow, and a cold rim of light down his left edge:
    SD keeps the init picture's light, so this is where the drama comes from"""
    a = np.asarray(im, np.float32); m = np.asarray(mask, np.float32) / 255
    H, W = m.shape; ys, xs = np.nonzero(m > 0.5)
    if not len(xs): return im
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); yy, xx = np.mgrid[0:H, 0:W]
    nx = (xx - (x0 + x1) / 2) / max(1, (x1 - x0) / 2); ny = (yy - y0) / max(1, y1 - y0)
    k = 1.0 - 0.17 * nx - 0.26 * np.clip(ny - 0.4, 0, 1)
    blur = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), np.float32) / 255
    rim = np.clip(blur - np.roll(blur, 7, axis=1), 0, 1) * m
    out = a * k[..., None] + rim[..., None] * np.array([58, 50, 84], np.float32)
    out = np.where(m[..., None] > 0.02, out, a)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))

# ---------- the pieces of him that several views share ----------
HAT_C = [(0, 51.4), (0, 56), (-0.6, 60.5), (-2.6, 64.5), (-6, 68), (-10, 70.4), (-13.2, 69.8)]  # the crown's centreline: it bends and droops
HAT_W = [6.3, 5.1, 4.0, 3.0, 2.1, 1.2, 0.25]

def hat(A, flip=1, buckle=True, side=False):
    f = lambda pts: [(x * flip, h) for x, h in pts]
    # the brim: a wide disc, tipped up so you look under its front edge; its underside is the shadow his eyes live in
    A.ell(0.3 * flip if side else 0, 50.5, 13.6, 2.3, ROBE[1])
    A.ell(0.3 * flip if side else 0, 51.1, 12.4, 1.5, ROBE[2], outline=ROBE[0], w=0.2)
    crown = smooth(f(ribbon(HAT_C, HAT_W)), 2)
    A.poly(crown, ROBE[2])
    # the lit side of the crown, and creases where it bends
    A.poly(smooth(f(ribbon([(-1.6, 52.5), (-1.8, 57), (-2.6, 61), (-4.4, 64.4)], [2.4, 2.0, 1.4, 0.6])), 2), ROBE[3], outline=None)
    for a, b in [((-4.6, 62.5), (1.2, 63.6)), ((-5.6, 64.6), (-0.6, 66.2)), ((-4.4, 58.5), (-0.5, 58.2)), ((1, 56.6), (4.2, 56))]:
        A.line(f([a, b]), fill=ROBE[0], w=0.25)
    A.line(f([(2.2, 59), (3.4, 59.6), (2.6, 60.4)]), fill=ROBE[0], w=0.2)  # a stitched patch
    # the band, in his colour, and its buckle
    A.poly(f([(-6.3, 51.3), (6.3, 51.3), (5.7, 54.1), (-5.7, 54.1)]), LEATHER[1], w=0.28)
    A.line(f([(-5.8, 53.5), (5.8, 53.5)]), fill=SILVER, w=0.16); A.line(f([(-6.1, 51.9), (6.1, 51.9)]), fill=LEATHER[0], w=0.16)
    if buckle:
        bx = 5.2 * flip if side else 0
        A.poly([(bx - 1.5, 51.1), (bx + 1.5, 51.1), (bx + 1.5, 54.3), (bx - 1.5, 54.3)], STEEL[3], w=0.25)
        A.glow(); A.poly([(bx, 52), (bx + 0.6, 52.7), (bx, 53.4), (bx - 0.6, 52.7)], GREEN, w=0.14); A.glow(False)

def pauldron(A, sx):
    """layered steel on the shoulder (sx = +1 or -1: which side), a short spike, a rune"""
    f = lambda pts: [(x * sx, h) for x, h in pts]
    A.poly(f([(8.4, 43.6), (13.8, 43.2), (15.8, 40.6), (15, 38.4), (9.4, 39.8)]), STEEL[1])
    A.poly(f([(7.2, 44.8), (12.6, 44.8), (14.4, 42.5), (8.6, 42)]), STEEL[2])
    A.poly(f([(10.6, 44.8), (12.2, 47.6), (13, 44.6)]), STEEL[3], w=0.25)
    A.line(f([(8.2, 43.4), (13.6, 43.5)]), fill=STEEL[4], w=0.22)
    A.line(f([(10, 41.4), (14.6, 40.6)]), fill=STEEL[3], w=0.2)
    A.glow(); A.poly(f([(12.3, 41.9), (13.1, 40.9), (12.3, 39.9), (11.5, 40.9)]), GREEN, w=0.16); A.glow(False)
    for p in f([(9.4, 43.6), (11.6, 43.6), (10.4, 40.8)]): A.ell(p[0], p[1], 0.28, 0.28, STEEL[4], outline=None)

def runes(A, x, hs, s=1.0):
    """three little glyphs down the front panel, in his colour"""
    h0, h1, h2 = hs; A.glow()
    A.poly([(x, h0 + 1.2 * s), (x + 0.95 * s, h0), (x, h0 - 1.2 * s), (x - 0.95 * s, h0)], GREEN, w=0.14)
    A.line([(x, h1 - 1.2 * s), (x, h1 + 0.2 * s)], fill=GREEN, w=0.42); A.line([(x - 0.9 * s, h1 + 1.2 * s), (x, h1 + 0.2 * s), (x + 0.9 * s, h1 + 1.2 * s)], fill=GREEN, w=0.42)
    A.ell(x, h2, 0.85 * s, 0.85 * s, None, outline=GREEN, w=0.4); A.glow(False)

def sigil(A, x, h, r):
    """the Order's mark: a tree in a ring (he was a tree wizard before he was anything else)"""
    A.glow(); A.ell(x, h, r, r, None, outline=GREEN, w=0.42)
    A.line([(x, h - r * 0.72), (x, h + r * 0.55)], fill=GREEN, w=0.6)
    for k, (dy, dx, up) in enumerate([(-0.05, 0.5, 0.36), (0.2, 0.42, 0.32), (0.4, 0.28, 0.24)]):
        for sx in (-1, 1): A.line([(x, h + r * dy), (x + sx * r * dx, h + r * (dy + up))], fill=GREEN, w=0.42)
    for sx in (-1, 1): A.line([(x, h - r * 0.5), (x + sx * r * 0.34, h - r * 0.74)], fill=GREEN, w=0.4)  # roots
    A.glow(False)

# ---------- front ----------
def front():
    A = Art(64, 96, PPU, 32, 92, squeeze)
    # the cloak, behind everything
    A.part("cape")
    cape = [(-11.5, 43), (11.5, 43), (15.2, 30), (18.2, 15), (20.4, 5)] + tatter(20.4, -20.4, 2.4, 5.2, 14, 3) + [(-20.4, 5), (-18.2, 15), (-15.2, 30)]
    A.poly(cape, ROBE[0])
    for x0, x1 in [(-13, -17.4), (13, 17.4), (-11.4, -14.6), (11.4, 14.6)]: A.line([(x0, 38), ((x0 + x1) / 2 * 1.02, 20), (x1, 6)], fill=ROBE[2], w=0.26, sm=1)
    A.part("body")
    # boots, peeking from under the hem
    for sx in (-1, 1): A.poly([(sx * 2.2, 2.4), (sx * 6.6, 2.4), (sx * 7.2, 0.5), (sx * 2, 0.3)], LEATHER[0], sm=1)
    # the robe's skirts: dark folds and lit folds
    skirt = [(-7.7, 30.6), (7.7, 30.6), (9.6, 20), (11.6, 10), (13.2, 1.7), (8, 0.9), (0, 1.3), (-8, 0.9), (-13.2, 1.7), (-11.6, 10), (-9.6, 20)]
    A.poly(skirt, ROBE[3], sm=1)
    for sx in (-1, 1):
        A.poly([(sx * 5.2, 30.4), (sx * 7.5, 30.4), (sx * 12.6, 2.2), (sx * 9.4, 1.4)], ROBE[2], outline=None)
        A.line([(sx * 5.2, 30.2), (sx * 7.2, 15), (sx * 9.2, 2)], fill=ROBE[1], w=0.24, sm=1)
        A.line([(sx * 6.6, 29), (sx * 9.6, 14), (sx * 11.4, 4)], fill=ROBE[1], w=0.2, sm=1)
        A.line([(sx * 4.2, 24), (sx * 5.4, 12), (sx * 6.2, 3)], fill=ROBE[4], w=0.2, sm=1)
    # the hem: a paler band with a silver line
    A.poly([(-13.2, 3.6), (-8, 2.9), (0, 3.3), (8, 2.9), (13.2, 3.6), (13.2, 1.7), (8, 0.9), (0, 1.3), (-8, 0.9), (-13.2, 1.7)], ROBE[5], w=0.24)
    A.line([(-13, 2.7), (-8, 2), (0, 2.4), (8, 2), (13, 2.7)], fill=SILVER, w=0.2)
    # the front panel: deep cloth, silver edged, three runes
    A.poly([(-3.5, 30.6), (3.5, 30.6), (4, 10.4), (0, 6.4), (-4, 10.4)], ROBE[1])
    A.line([(-2.7, 30), (-3.1, 11), (0, 7.8), (3.1, 11), (2.7, 30)], fill=SILVER, w=0.24)
    runes(A, 0, (24.6, 19, 13.4))
    # torso and the coat's V
    A.poly([(-8.1, 42.4), (8.1, 42.4), (8.5, 36), (7.8, 32.2), (-7.8, 32.2), (-8.5, 36)], ROBE[3], sm=1)
    A.poly([(-2.3, 44), (2.3, 44), (0.7, 33), (-0.7, 33)], ROBE[0], w=0.24)
    for sx in (-1, 1):
        A.line([(sx * 2.5, 44), (sx * 0.9, 33)], fill=SILVER, w=0.26)
        A.line([(sx * 5, 41.5), (sx * 4.4, 33)], fill=ROBE[1], w=0.22)
        A.line([(sx * 6.9, 40), (sx * 6.6, 33.4)], fill=ROBE[4], w=0.18)
    for h in (40.6, 38.4, 36.2): A.line([(-1.5, h + 0.5), (1.5, h - 0.5)], fill=SILVER, w=0.16); A.line([(-1.5, h - 0.5), (1.5, h + 0.5)], fill=SILVER, w=0.16)  # lacing
    # the belt, its buckle, a pouch, a vial on a cord
    A.poly([(-8, 29.2), (8, 29.2), (8, 32.6), (-8, 32.6)], LEATHER[1])
    A.line([(-7.8, 31.9), (7.8, 31.9)], fill=LEATHER[2], w=0.16); A.line([(-7.8, 29.9), (7.8, 29.9)], fill=LEATHER[0], w=0.16)
    A.poly([(0, 33.6), (2.1, 30.9), (0, 28.2), (-2.1, 30.9)], STEEL[3], w=0.26); A.glow(); A.poly([(0, 32.2), (1, 30.9), (0, 29.6), (-1, 30.9)], GREEN, w=0.16); A.glow(False)
    A.poly([(-7.6, 29.6), (-4.4, 29.6), (-4.2, 25.6), (-7.8, 25.6)], LEATHER[1], sm=1); A.line([(-7.6, 28), (-4.4, 28)], fill=LEATHER[0], w=0.2); A.ell(-6, 27.2, 0.35, 0.35, STEEL[4], outline=None)
    A.line([(5.6, 29.2), (5.9, 26.6)], fill=LEATHER[2], w=0.18, mask=True); A.poly([(5.1, 26.6), (6.7, 26.6), (7, 23.6), (5.9, 22.8), (4.8, 23.6)], GREEN_D, w=0.2); A.ell(5.9, 24.6, 0.6, 0.9, GREEN, outline=None)
    # his free arm (your right): a wide sleeve, a steel bracer, a gloved hand
    A.poly([(8.4, 42), (12.6, 41), (14.4, 33), (15.4, 26), (10.2, 25.4), (9.8, 33)], ROBE[3], sm=1)
    A.line([(11.6, 40), (12.6, 33), (13.2, 27)], fill=ROBE[1], w=0.22, sm=1); A.line([(10.2, 38), (10.6, 31)], fill=ROBE[4], w=0.18)
    A.poly([(10.2, 27), (15.3, 27.6), (15.4, 26), (10.2, 25.4)], ROBE[5], w=0.22); A.line([(10.4, 26.2), (15.2, 26.8)], fill=SILVER, w=0.16)
    A.poly([(11, 25.6), (14.6, 26), (14.2, 22.4), (11.4, 22.2)], STEEL[1]); A.line([(11.3, 24.3), (14.4, 24.5)], fill=STEEL[3], w=0.2)
    A.poly([(11.3, 22.4), (14.2, 22.5), (14.4, 20.2), (13.2, 18.9), (11.8, 19.2), (11, 20.6)], LEATHER[0], sm=1)
    for dx in (-0.6, 0.3, 1.1): A.line([(12.5 + dx, 20.6), (12.5 + dx, 19.2)], fill=LEATHER[2], w=0.12)
    # the mantle: two halves over the shoulders, clasped at the throat
    for sx in (-1, 1):
        half = [(sx * 0.8, 44.3), (sx * 4.8, 45.6), (sx * 12.8, 42.6), (sx * 14.4, 38.4), (sx * 11.2, 35.8), (sx * 7.6, 37.2), (sx * 4.4, 39.2), (sx * 1.4, 42)]
        A.poly(half, ROBE[2], sm=1)
        A.line([(sx * 13.4, 38.6), (sx * 11, 36.8), (sx * 7.6, 38.2), (sx * 4.6, 40.2), (sx * 1.8, 42.8)], fill=SILVER, w=0.24, sm=1)
        A.line([(sx * 5.2, 44.6), (sx * 7, 39.6)], fill=ROBE[0], w=0.2); A.line([(sx * 8.6, 43.4), (sx * 10.2, 38)], fill=ROBE[4], w=0.16)
    A.part("pauldronR"); pauldron(A, 1)          # (on your right)
    A.part("pauldron"); pauldron(A, -1)          # the staff arm's shoulder (your left): drawn again over the sleeve
    A.part("body")
    A.poly([(0, 44.6), (1.5, 43.1), (0, 41.6), (-1.5, 43.1)], STEEL[3], w=0.24); A.glow(); A.ell(0, 43.1, 0.7, 0.7, GREEN, outline=None); A.glow(False)  # the clasp
    # neck, the high collar, the face: the jaw in the light, everything above it lost under the brim
    A.poly([(-1.7, 45.4), (1.7, 45.4), (1.5, 43.6), (-1.5, 43.6)], SKIN_SH, w=0.2)
    face = [(-3.4, 49.6), (3.4, 49.6), (3.35, 46.6), (2.3, 44.9), (0.9, 44.1), (-0.9, 44.1), (-2.3, 44.9), (-3.35, 46.6)]
    A.poly(face, SKIN, sm=1)
    A.poly([(-3.4, 49.7), (3.4, 49.7), (3.4, 48.0), (1.6, 47.5), (0, 47.8), (-1.6, 47.5), (-3.4, 48.0)], (22, 16, 28), outline=None)  # the brim's shadow: his eyes are in it
    A.poly([(1.2, 47.6), (3.3, 48), (3.3, 46.6), (2.3, 45), (1.5, 45.2)], SKIN_SH, outline=None)                                    # the far cheek, in half shadow
    A.line([(0, 47.6), (0.45, 46.2), (-0.35, 46.05)], fill=(120, 96, 100), w=0.2); A.line([(-1.1, 45.2), (1.1, 45.2)], fill=(92, 62, 70), w=0.24)   # nose, a hard mouth
    A.line([(-0.6, 44.75), (0.6, 44.75)], fill=SKIN_SH, w=0.14)
    for sx in (-1, 1):
        A.poly([(sx * 4.9, 45.6), (sx * 3.5, 48.4), (sx * 2.5, 46.4), (sx * 1.5, 44.5)], ROBE[1], w=0.26); A.line([(sx * 4.6, 45.9), (sx * 3.5, 48.1)], fill=SILVER, w=0.18)
        A.poly([(sx * 3, 49.6), (sx * 4.7, 49.5), (sx * 5.5, 45.4), (sx * 5.1, 41.4), (sx * 3.9, 40.2), (sx * 3.3, 43), (sx * 3.4, 46.4)], HAIR, sm=1)  # hair to the shoulders
        A.line([(sx * 4.2, 48.6), (sx * 4.7, 44.6), (sx * 4.3, 41.2)], fill=HAIR_HI, w=0.16, sm=1)
    hat(A)
    im, masks = A.done()
    return shade(im, union(masks)), masks

# ---------- back ----------
def back():
    A = Art(64, 96, PPU, 32, 92, squeeze)
    A.part("body")
    for sx in (-1, 1): A.poly([(sx * 2.2, 2.4), (sx * 6.2, 2.4), (sx * 6.4, 0.4), (sx * 2, 0.3)], LEATHER[0], sm=1)
    A.poly([(-8, 30), (8, 30), (12.8, 1.7), (0, 1.2), (-12.8, 1.7)], ROBE[2], sm=1)      # the robe, seen between the cloak's rags
    A.line([(-12.4, 2.8), (0, 2.3), (12.4, 2.8)], fill=SILVER, w=0.2)
    # the cloak: the whole of his back
    cape = [(-12.2, 41), (12.2, 41), (15.2, 28), (17.6, 14), (19.4, 5)] + tatter(19.4, -19.4, 2.2, 5, 14, 7) + [(-19.4, 5), (-17.6, 14), (-15.2, 28)]
    A.poly(cape, ROBE[2])
    for x0, x1, c in [(-9.5, -15.4, ROBE[0]), (9.5, 15.4, ROBE[0]), (-5.5, -9.6, ROBE[1]), (5.5, 9.6, ROBE[1]), (-12, -18, ROBE[3]), (12, 18, ROBE[1])]:
        A.line([(x0, 38), ((x0 + x1) / 2, 21), (x1, 5.6)], fill=c, w=0.3, sm=1)
    A.poly([(-12, 40), (-9.6, 40), (-15.4, 5.4), (-18.6, 5)], ROBE[3], outline=None); A.poly([(9.6, 40), (12, 40), (18.6, 5), (15.4, 5.4)], ROBE[1], outline=None)
    sigil(A, 0, 19.5, 8.2)
    # the mantle's back: a pointed yoke with a silver edge and a bead at its point
    A.poly([(-12.8, 42.6), (-4.8, 45.8), (4.8, 45.8), (12.8, 42.6), (14.4, 38.4), (9, 36), (4.5, 33.8), (0, 31), (-4.5, 33.8), (-9, 36), (-14.4, 38.4)], ROBE[1], sm=1)
    A.line([(-13.4, 38.8), (-9, 37), (-4.5, 34.9), (0, 32.2), (4.5, 34.9), (9, 37), (13.4, 38.8)], fill=SILVER, w=0.26, sm=1)
    A.line([(-6, 44.6), (-5, 36.6)], fill=ROBE[3], w=0.18); A.line([(6, 44.6), (5, 36.6)], fill=ROBE[0], w=0.2)
    A.glow(); A.ell(0, 30.4, 0.8, 0.8, GREEN, w=0.2); A.glow(False)
    pauldron(A, 1); pauldron(A, -1)
    A.poly([(-4.9, 45.6), (4.9, 45.6), (3.7, 48.4), (-3.7, 48.4)], ROBE[1], w=0.26); A.line([(-3.6, 48), (3.6, 48)], fill=SILVER, w=0.18)   # the collar's back
    hair = [(-4.7, 50), (4.7, 50), (5.4, 46), (4.4, 42.2), (2.2, 40.6), (0, 41.6), (-2.2, 40.6), (-4.4, 42.2), (-5.4, 46)]
    A.poly(hair, HAIR, sm=1)
    for x in (-3, -1.2, 0.8, 2.8): A.line([(x, 49.4), (x * 1.1, 45), (x * 0.9, 41.8)], fill=HAIR_HI, w=0.16, sm=1)
    hat(A, flip=-1, buckle=False)
    im, masks = A.done()
    return shade(im, union(masks)), masks

# ---------- side (facing right) ----------
SIDE_HAT_C = [(0, 51.4), (-0.2, 56), (-1.2, 60.5), (-3.4, 64.5), (-7, 67.6), (-11, 69.4), (-13.8, 68.4)]
def side():
    global HAT_C
    A = Art(64, 96, PPU, 32, 92, lambda h: 0.9)
    A.part("cape")
    cape = [(1.2, 43.6), (-4.2, 43.2), (-7.6, 36), (-11.4, 26), (-15.4, 15), (-20, 5)] + tatter(-20, -6.4, 2.4, 5.2, 8, 11) + [(-6.2, 6), (-5.4, 20), (-4.6, 34), (0, 40)]
    A.poly(cape, ROBE[1])
    for pts in [[(-4.6, 41), (-9.6, 24), (-16.4, 6)], [(-3.6, 38), (-7.4, 22), (-12, 6)], [(-2.4, 34), (-5.6, 20), (-8.4, 6.4)]]: A.line(pts, fill=ROBE[0], w=0.28, sm=1)
    A.line([(-6, 39), (-11.6, 23), (-18, 6)], fill=ROBE[3], w=0.2, sm=1)
    A.part("body")
    A.poly([(4, 2.4), (8.6, 2.4), (11.6, 0.9), (11.4, 0.2), (4, 0.2)], LEATHER[0], sm=1); A.poly([(-4.6, 2.2), (0, 2.2), (0.6, 0.3), (-4.8, 0.3)], LEATHER[0], sm=1)
    skirt = [(-5.1, 30.6), (5.7, 30.6), (7.1, 20), (8.5, 10), (9.8, 1.7), (2, 1), (-6.6, 1.4), (-8.2, 1.8), (-7.1, 10), (-6.1, 20)]
    A.poly(skirt, ROBE[3], sm=1)
    A.poly([(-5, 30.4), (-2.4, 30.4), (-4.4, 1.6), (-8, 1.9)], ROBE[2], outline=None)
    for pts, c in [([(-2.4, 30), (-3.4, 15), (-4.4, 2)], ROBE[1]), ([(1, 29.6), (1.4, 15), (2, 2)], ROBE[1]), ([(3.4, 26), (4.4, 12), (5.4, 3)], ROBE[4])]: A.line(pts, fill=c, w=0.22, sm=1)
    A.poly([(-8.2, 3.7), (-6.6, 3.3), (2, 2.9), (9.8, 3.6), (9.8, 1.7), (2, 1), (-6.6, 1.4), (-8.2, 1.8)], ROBE[5], w=0.24); A.line([(-8, 2.8), (2, 2), (9.6, 2.7)], fill=SILVER, w=0.2)
    A.poly([(4.1, 30.6), (5.7, 30.6), (9.8, 3.6), (8.2, 3.5), (6.3, 10.6)], ROBE[1], w=0.24); A.line([(4.8, 29.6), (7, 11), (8.8, 4)], fill=SILVER, w=0.2, sm=1)   # the front panel's edge
    A.poly([(-4.7, 42.4), (4.5, 42.6), (5.8, 38.4), (5.9, 32.2), (-5.3, 32.2), (-5.3, 37)], ROBE[3], sm=1)
    A.line([(3.6, 42), (4.4, 33)], fill=SILVER, w=0.22); A.line([(-2.6, 41), (-3, 33)], fill=ROBE[1], w=0.22)
    A.poly([(-5.4, 29.2), (6, 29.2), (6, 32.6), (-5.4, 32.6)], LEATHER[1]); A.line([(-5.2, 31.9), (5.8, 31.9)], fill=LEATHER[2], w=0.16)
    A.poly([(5.2, 33.2), (6.6, 30.9), (5.2, 28.6), (4.2, 30.9)], STEEL[3], w=0.24)
    A.poly([(-2, 29.6), (1.8, 29.6), (2, 25.4), (-2.2, 25.4)], LEATHER[1], sm=1); A.line([(-2, 28), (1.8, 28)], fill=LEATHER[0], w=0.2); A.ell(-0.1, 27.2, 0.35, 0.35, STEEL[4], outline=None)
    # the mantle over the near shoulder
    A.poly([(2.8, 45.4), (-3.6, 45.8), (-6.4, 41), (-6.2, 37.4), (-3, 35.8), (0.6, 37.2), (4.2, 35.8), (6.8, 38.6), (5.6, 42.8)], ROBE[2], sm=1)
    A.line([(-5.6, 37.8), (-3, 36.8), (0.6, 38.2), (4.2, 36.8), (6.2, 38.8)], fill=SILVER, w=0.24, sm=1)
    A.part("pauldron")
    A.poly([(-4, 43.8), (4, 43.8), (5.2, 40.6), (3.4, 38.4), (-3.4, 38.4), (-5.2, 40.6)], STEEL[1], sm=1)
    A.poly([(-3.2, 45.2), (3.2, 45.2), (4.4, 43), (-4.4, 43)], STEEL[2]); A.poly([(-0.9, 45.2), (0.3, 48.2), (1.2, 45.2)], STEEL[3], w=0.25)
    A.line([(-4, 43.5), (4, 43.5)], fill=STEEL[4], w=0.22); A.glow(); A.poly([(0, 42), (0.9, 40.9), (0, 39.8), (-0.9, 40.9)], GREEN, w=0.16); A.glow(False)
    for x in (-2.8, 2.8): A.ell(x, 41.6, 0.28, 0.28, STEEL[4], outline=None)
    A.part("body")
    A.poly([(0.4, 45.6), (3.2, 45.2), (3.3, 43.8), (0.6, 43.8)], SKIN_SH, w=0.2)   # neck
    face = [(-0.8, 49.2), (3.3, 49.2), (3.55, 47.9), (3.95, 47.6), (4.6, 46.7), (3.9, 46.3), (4, 45.8), (3.75, 45.3), (3.4, 44.6), (1.7, 44.1), (0.2, 44.9), (-0.7, 46.4)]
    A.poly(face, SKIN)
    A.poly([(-0.8, 49.3), (3.4, 49.3), (3.6, 48.1), (3.8, 47.9), (2.4, 47.6), (0.6, 47.8), (-0.8, 47.6)], (22, 16, 28), outline=None)
    A.line([(3.9, 45.55), (2.9, 45.5)], fill=(96, 70, 76), w=0.2); A.line([(0.6, 45.6), (2.2, 44.5)], fill=SKIN_SH, w=0.18)
    A.poly([(0.6, 45.2), (3.3, 45.6), (3.5, 48), (1.7, 46.5)], ROBE[1], w=0.26); A.poly([(-3.8, 45.8), (0.2, 45.4), (-0.5, 48.6), (-3.4, 48.2)], ROBE[1], w=0.26)   # collar
    A.poly([(-3.8, 50), (0.9, 50), (0.5, 47), (-0.3, 44.6), (-1.1, 42), (-3.5, 40.4), (-5.2, 42.6), (-5, 47)], HAIR, sm=1)
    for x in (-3.6, -2, -0.6): A.line([(x, 49.2), (x - 0.4, 45.4), (x - 0.2, 42.2)], fill=HAIR_HI, w=0.16, sm=1)
    old = HAT_C; HAT_C = SIDE_HAT_C; hat(A, buckle=True, side=True); HAT_C = old
    im, masks = A.done()
    return shade(im, union(masks)), masks

# ---------- the staff arm: a sleeve, a bracer, a fist (pointing straight down from the shoulder at 0, 0) ----------
ARM_PPU, ARM_LEN = 22, 19.2
def arm():
    A = Art(512 / ARM_PPU, 640 / ARM_PPU, ARM_PPU, 256 / ARM_PPU, 4, lambda h: 0.82)
    A.part("sleeve")
    A.poly([(-2.7, 1), (2.7, 1), (3.3, -7), (4.1, -14.4), (-3.9, -14), (-3.1, -7)], ROBE[3], sm=1)
    A.line([(1.2, 0), (1.9, -7), (2.6, -13.4)], fill=ROBE[1], w=0.22, sm=1); A.line([(-1.3, -1), (-1.6, -8), (-2, -13)], fill=ROBE[4], w=0.18, sm=1)
    A.line([(-0.2, -3), (0.1, -12)], fill=ROBE[2], w=0.2)
    A.poly([(-3.9, -12.4), (4.05, -12.8), (4.1, -14.4), (-3.9, -14)], ROBE[5], w=0.22); A.line([(-3.7, -13.2), (3.9, -13.6)], fill=SILVER, w=0.16)
    A.poly([(-2.4, -14), (2.6, -14.3), (2.2, -17.8), (-2, -17.6)], STEEL[1]); A.line([(-2.2, -15.8), (2.4, -16)], fill=STEEL[3], w=0.2)
    A.glow(); A.poly([(0.1, -15), (0.7, -15.8), (0.1, -16.6), (-0.5, -15.8)], GREEN, w=0.12); A.glow(False)
    A.part("fist")
    A.poly([(-2, -17.5), (2.2, -17.7), (2.5, -19.6), (1.9, -21.2), (-1.6, -21.2), (-2.3, -19.6)], LEATHER[0], sm=1)
    for h in (-18.6, -19.5, -20.4): A.line([(-1.9, h), (2.1, h - 0.1)], fill=LEATHER[2], w=0.13)
    A.line([(-2.1, -18), (-2.2, -20.4)], fill=LEATHER[1], w=0.3)   # the thumb, across
    im, masks = A.done()
    return shade(im, union(masks)), masks

# ---------- the staff (standing on 0, 0, 66 u tall): crooked wood, a bound grip, roots that clutch a crystal, charms ----------
STAFF_PPU, STAFF_LEN, STAFF_GRIP, STAFF_ORB = 11, 66, 24, 59.4
def staff():
    A = Art(512 / STAFF_PPU, 768 / STAFF_PPU, STAFF_PPU, 256 / STAFF_PPU, 68)
    A.part("staff")
    cx = lambda h: math.sin(h * 0.11) * 0.55 + math.sin(h * 0.31 + 1) * 0.2
    shaft = [(cx(h), h) for h in range(0, 54, 3)] + [(cx(53), 53.6)]
    A.poly(ribbon(shaft, [0.95 - i * 0.012 for i in range(len(shaft))]), WOOD[2], sm=1)
    A.line([(cx(h) - 0.35, h) for h in range(2, 52, 4)], fill=WOOD[3], w=0.22, sm=1)
    A.line([(cx(h) + 0.4, h) for h in range(1, 52, 5)], fill=WOOD[0], w=0.2, sm=1)
    for h in (9, 33, 44): A.ell(cx(h) + 0.1, h, 0.42, 0.6, WOOD[0], outline=None)                 # knots
    A.poly([(cx(38) + 0.7, 38), (cx(38) + 2.5, 40.6), (cx(38) + 0.8, 39.4)], WOOD[1], w=0.2)        # a broken twig
    A.poly(ribbon([(cx(h), h) for h in (20, 22, 24, 26, 28)], [1.25] * 5), LEATHER[1], w=0.26)    # the grip, bound in leather
    for h in (20.8, 22.4, 24, 25.6, 27.2): A.line([(cx(h) - 1.2, h - 0.5), (cx(h) + 1.2, h + 0.5)], fill=LEATHER[0], w=0.2)
    A.poly(ribbon([(cx(1), 0), (cx(1), 2.2)], [1.15, 1.15]), STEEL[1], w=0.24)                     # an iron shoe
    # the head: four roots splitting off the shaft, bowing out round the crystal and clawing back in over it
    oc = (0.2, STAFF_ORB)
    for sx, ph, col in [(-1, 0, WOOD[1]), (1, 0, WOOD[2])]:
        A.poly(taper(smooth([(cx(52), 52), (sx * 2.2, 54.4), (sx * 4.9, 58.6), (sx * 4.5, 62.6), (sx * 2.2, 65.2), (sx * 0.5, 64.2)], 2, closed=False), 0.9, 0.3), col, w=0.28)
    # the crystal: a faceted shard, pale with his colour inside
    A.poly([(oc[0], oc[1] + 4.1), (oc[0] + 2.5, oc[1] + 1.3), (oc[0] + 1.9, oc[1] - 2.4), (oc[0], oc[1] - 3.9), (oc[0] - 1.9, oc[1] - 2.4), (oc[0] - 2.5, oc[1] + 1.3)], GREEN, w=0.26)
    A.poly([(oc[0], oc[1] + 4.1), (oc[0] + 2.5, oc[1] + 1.3), (oc[0] + 0.2, oc[1] + 0.4)], GREEN_L, outline=None)
    A.poly([(oc[0] - 1.9, oc[1] - 2.4), (oc[0], oc[1] - 3.9), (oc[0] + 0.2, oc[1] + 0.4)], GREEN_D, outline=None)
    for a, b in [((oc[0], oc[1] + 4.1), (oc[0] + 0.2, oc[1] + 0.4)), ((oc[0] - 2.5, oc[1] + 1.3), (oc[0] + 0.2, oc[1] + 0.4)), ((oc[0] + 1.9, oc[1] - 2.4), (oc[0] + 0.2, oc[1] + 0.4))]: A.line([a, b], fill=GREEN_D, w=0.14)
    for sx, col in [(-1, WOOD[2]), (1, WOOD[3])]:                                                  # the two roots in front of it
        A.poly(taper(smooth([(cx(53), 53), (sx * 1.1, 55.6), (sx * 2.7, 58.8), (sx * 2.4, 62.2), (sx * 0.9, 65.6), (0.1, 66)], 2, closed=False), 0.75, 0.22), col, w=0.26)
    A.ell(cx(53), 53, 1.25, 1.05, WOOD[1], w=0.26)                                                 # the knot they grow from
    # charms on cords: a bone bead, a crystal sliver, a feather
    A.line([(cx(51) - 0.7, 51.6), (-2.4, 48.6), (-2.2, 45.4)], fill=LEATHER[2], w=0.16, sm=1, mask=True); A.ell(-2.2, 44.8, 0.55, 0.7, (214, 206, 186), w=0.16)
    A.line([(cx(51) + 0.7, 51.2), (2.2, 48.8), (2.5, 46.4)], fill=LEATHER[2], w=0.16, sm=1, mask=True); A.poly([(2.5, 46.6), (3.1, 45.2), (2.5, 43.4), (1.9, 45.2)], GREEN, w=0.16)
    A.line([(-2.2, 44.2), (-2.6, 42.4)], fill=LEATHER[2], w=0.14, mask=True); A.poly([(-2.6, 42.6), (-1.7, 41), (-2.5, 38.2), (-3.4, 40.6)], STEEL[4], w=0.16, sm=1); A.line([(-2.6, 42.4), (-2.5, 38.6)], fill=STEEL[2], w=0.12)
    im, masks = A.done()
    return shade(im, union(masks)), masks

PARTS = {"front": front, "back": back, "side": side, "arm": arm, "staff": staff}

# ---------- painting ----------
CONTROL = "control_v11p_sd15_canny_fp16.safetensors"
STYLE = ("epic fantasy character concept art, digital painting, painterly brushwork, rich detailed folds of heavy cloth, "
         "dramatic rim lighting from the upper left, intricate, highly detailed, sharp focus, masterpiece, plain dark grey background")
NEGATIVE = ("text, letters, watermark, signature, frame, border, blurry, lowres, jpeg artifacts, photo, 3d render, cartoon, chibi, cute, anime, "
            "beard, moustache, old man, white hair, grey hair, extra limbs, extra arms, multiple figures, background scenery, floor, ground, "
            "red, orange, yellow, brown robe, sword, bright background, crossed arms, hands on chest, mask, helmet, glowing face, armor on chest")
HERO = ("a tall imposing wizard hero standing, full body, {view}, a wide-brimmed tall pointed wizard hat with a bent drooping tip and a green band, "
        "his eyes hidden in shadow under the hat brim, a pale clean-shaven face with a stern mouth, long black hair to his shoulders, "
        "arms at his sides, layered rich purple cloth robes with silver trim, a short cloth mantle over the shoulders with steel pauldrons, {extra}")
PROMPT = {
    "front": (HERO.format(view="front view, facing the viewer, symmetrical", extra="a wide leather belt with a steel buckle and pouches, a dark panel down the front of the robe, a long tattered dark cloak behind him"), 0.52, 1.0),
    "back": (HERO.format(view="back view, seen from behind", extra="a long tattered purple cloak covering his whole back in heavy folds, a silver-edged pointed yoke over the shoulders"), 0.52, 1.0),
    "side": (HERO.format(view="side view, profile, facing right", extra="a wide leather belt with a pouch, a long tattered dark cloak streaming out behind him"), 0.52, 1.0),
    "arm": ("a wizard's arm hanging straight down, a wide deep purple cloth sleeve with a paler silver-trimmed cuff, a dark steel bracer with a small green gem, a black leather gloved fist", 0.55, 0.85),
    "staff": ("a tall gnarled wooden wizard staff standing upright, twisted roots at its top clutching a glowing green crystal, a leather-bound grip, small charms hanging on cords, an iron-shod foot, fantasy game item", 0.6, 0.85),
}

def paint(name, seed):
    """img2img from the drawing, held to the drawing's own line art (a ControlNet fed the lines directly: against a dark
    background a Canny pass loses the dark outlines, and with them the hat's bent tip)"""
    import sd_painted as sd
    sd.ART = RAW; sd.NEG = NEGATIVE; sd.LOOK = dict(style=STYLE, neg="")
    src, m = PARTS[name](); src.save(SRC / f"{name}.png"); m["_lines"].save(SRC / f"{name}-lines.png")
    text, dn, st = PROMPT[name]
    n1, n2 = f"hero_init_{name}.png", f"hero_lines_{name}.png"; src.save(sd.COMFY_IN / n1); m["_lines"].convert("RGB").save(sd.COMFY_IN / n2)
    extra = {
        "10": {"class_type": "LoadImage", "inputs": {"image": n1}},
        "11": {"class_type": "VAEEncode", "inputs": {"pixels": ["10", 0], "vae": ["6", 0]}},
        "12": {"class_type": "LoadImage", "inputs": {"image": n2}},
        "13": {"class_type": "ControlNetLoader", "inputs": {"control_net_name": CONTROL}},
        "14": {"class_type": "ControlNetApplyAdvanced", "inputs": {"positive": ["2", 0], "negative": ["3", 0], "control_net": ["13", 0], "image": ["12", 0],
               "strength": st, "start_percent": 0.0, "end_percent": 0.9, "vae": ["6", 0]}},
    }
    wf = sd.base(text, seed, ["11", 0], dn, extra)
    wf["7"]["inputs"]["positive"] = ["14", 0]; wf["7"]["inputs"]["negative"] = ["14", 1]
    out = sd.run(wf).resize(src.size, Image.LANCZOS)
    out.save(RAW / f"{name}-{seed}.png"); out.save(RAW / f"{name}.png")
    return out

def grade(p, src, mask):
    """keep the design's colours, take SD's light: the painting's brightness (lifted a little: SD paints him too dark) with
    the drawing's own hue and saturation, so the robe stays purple, steel stays steel, and the game can recolour by hue"""
    a = np.asarray(p.convert("YCbCr"), np.float32); b = np.asarray(src.filter(ImageFilter.GaussianBlur(1.2)).convert("YCbCr"), np.float32)
    m = np.asarray(mask.filter(ImageFilter.GaussianBlur(2)), np.float32)[..., None] / 255
    y = a[..., :1] / 255; ys = b[..., :1] / 255
    y = np.clip(np.power(y, 0.88) * 1.12, 0, 1)                       # lift
    y = y * 0.9 + ys * 0.1                                            # and lean on the drawing's own values a little (dark hair, pale face)
    out = np.concatenate([y * 255, b[..., 1:] * 0.65 + a[..., 1:] * 0.35], -1)
    out = out * m + a * (1 - m)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), "YCbCr").convert("RGB")

def lit(p, glow):
    """the painting with what should glow put back on top, crisp, with a soft halo: runes, gems, the sigil (SD paints them
    away; the game recolours this green to the player's colour)"""
    halo = glow.filter(ImageFilter.GaussianBlur(2.6)); ha = halo.split()[3].point(lambda v: int(v * 0.55))
    out = p.convert("RGBA"); h2 = halo.copy(); h2.putalpha(ha)
    out.alpha_composite(h2); out.alpha_composite(glow)
    core = glow.filter(ImageFilter.GaussianBlur(0.6)); ca = core.split()[3].point(lambda v: int(v * 0.5))
    white = Image.new("RGBA", p.size, (225, 255, 235, 0)); white.putalpha(ImageChops.multiply(ca, glow.split()[3].filter(ImageFilter.MinFilter(3))))
    out.alpha_composite(white)
    return out.convert("RGB")

# ---------- cutting the paintings into layers ----------
def alpha_of(mask, grow=5, blur=1.2):
    return mask.filter(ImageFilter.MaxFilter(grow)).filter(ImageFilter.GaussianBlur(blur))

def fill_hidden(rgb, visible, whole, axis_inward=None):
    """the part of a layer that's hidden behind another (the cloak behind the body) gets filled in from what shows on the
    same row, a little darker, so nothing is missing when it sways"""
    a = np.asarray(rgb, np.float32).copy(); v = np.asarray(visible) > 128; w = np.asarray(whole) > 40
    for y in range(a.shape[0]):
        xs = np.nonzero(v[y])[0]; hid = np.nonzero(w[y] & ~v[y])[0]
        if not len(hid): continue
        if not len(xs):
            ys = [yy for yy in (y - 1, y + 1) if 0 <= yy < a.shape[0]]
            a[y, hid] = a[ys[0], hid] if ys else a[y, hid]; continue
        for c in range(3): a[y, hid, c] = np.interp(hid, xs, a[y, xs, c]) * 0.72
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))

def layer(rgb, alpha, name, ppu_src, origin, layers):
    """save a cut-out layer at PPU px/unit, cropped; origin = (cx, base) of the unit origin in the source picture (units)"""
    im = rgb.convert("RGBA"); im.putalpha(alpha)
    if ppu_src != PPU: im = im.resize((round(im.width * PPU / ppu_src), round(im.height * PPU / ppu_src)), Image.LANCZOS)
    bb = im.getbbox(); im = im.crop(bb); im.save(OUT / f"{name}.png", optimize=True)
    # where the crop's left/top edge is, in units from the origin (x right, h up)
    layers[name] = {"file": f"{name}.png", "x": round(bb[0] / PPU - origin[0], 3), "top": round(origin[1] - bb[1] / PPU, 3), "w": im.width, "h": im.height}

def build():
    layers = {}
    def P(n, src, m): return lit(grade(Image.open(RAW / f"{n}.png").convert("RGB"), src, union(m)), m["_glow"])  # the painting, in the design's colours, glows back on
    # front: the cloak (filled in behind him), the body, the staff arm's pauldron
    src, m = front(); p = P("front", src, m); body = union(m, ["body", "pauldron", "pauldronR"])
    vis = ImageChops.subtract(m["cape"], body.filter(ImageFilter.MaxFilter(7)))
    layer(fill_hidden(p, vis, m["cape"]), alpha_of(m["cape"]), "front_cape", PPU, (32, 92), layers)
    layer(p, alpha_of(body), "front", PPU, (32, 92), layers)
    layer(p, alpha_of(m["pauldron"], 3, 0.8), "front_pauldron", PPU, (32, 92), layers)
    # back: one layer (the cloak is most of it)
    src, m = back(); p = P("back", src, m); layer(p, alpha_of(union(m)), "back", PPU, (32, 92), layers)
    # side: the cloak streaming behind, the body, the near pauldron
    src, m = side(); p = P("side", src, m); body = union(m, ["body", "pauldron"])
    vis = ImageChops.subtract(m["cape"], body.filter(ImageFilter.MaxFilter(7)))
    layer(fill_hidden(p, vis, m["cape"]), alpha_of(m["cape"]), "side_cape", PPU, (32, 92), layers)
    layer(p, alpha_of(body), "side", PPU, (32, 92), layers)
    layer(p, alpha_of(m["pauldron"], 3, 0.8), "side_pauldron", PPU, (32, 92), layers)
    # the arm (sleeve, and the fist that goes in front of the staff) and the staff
    src, m = arm(); p = P("arm", src, m); o = (256 / ARM_PPU, 4)
    layer(p, alpha_of(m["sleeve"], 7, 1.6), "sleeve", ARM_PPU, o, layers); layer(p, alpha_of(m["fist"], 7, 1.6), "fist", ARM_PPU, o, layers)
    src, m = staff(); p = P("staff", src, m); layer(p, alpha_of(m["staff"], 5, 1.4), "staff", STAFF_PPU, (256 / STAFF_PPU, 68), layers)
    q = lambda x, h, k=None: [round(x * (k if k else squeeze(h)), 2), h]
    rig = {
        "ppu": PPU, "layers": layers, "height": 71,
        # the shoulder the staff arm turns about, where that hand rests, where his eyes and mouth are (x right, h up from his feet)
        "front": {"shoulder": q(-10.6, 41.6), "hand": [-12.2, 23.4], "eyes": [q(-1.4, 47.8), q(1.4, 47.8)], "mouth": [0, 46.0]},     # (measured on the painting: SD set the brim's shadow a little lower than the drawing)
        "back": {"shoulder": q(10.6, 41.6), "hand": [12.2, 23.4], "eyes": []},
        "side": {"shoulder": q(0.4, 41.2, 0.9), "hand": [8, 24], "eyes": [q(2.7, 47.9, 0.9)], "mouth": [3.4, 45.8], "capePivot": q(-1.5, 43, 0.9)},
        "arm": {"len": ARM_LEN}, "staff": {"len": STAFF_LEN, "grip": STAFF_GRIP, "orb": STAFF_ORB},
    }
    (OUT / "rig.json").write_text(json.dumps(rig, indent=1))
    return rig

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 2024
    args = [a for a in args if a != str(seed)]
    if args == ["src"]:
        for n, fn in PARTS.items(): fn()[0].save(SRC / f"{n}.png"); print("drew", n)
    elif args == ["build"]: build(); print("built")
    else:
        for n in args or list(PARTS):
            t = time.time(); paint(n, seed); print(f"  {n} ({time.time() - t:.0f}s)", flush=True)
        build(); print("built")
