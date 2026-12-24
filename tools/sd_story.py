"""The opening story's five painted panels (docs/OPENING-STORY.md), Witcher-style: each panel is drawn here in code as
depth layers (shape and colour from the art direction), then Stable Diffusion paints it, held to the drawing's own
line art. Each layer is painted with everything behind it, so nothing is missing when the layers slide apart.

  python tools/sd_story.py src [scene ...]            draw the sources only -> art/story/src/<scene>.png (+ layers)
  python tools/sd_story.py paint [scene ...] [seed=N] paint (ComfyUI on 127.0.0.1:8188) and cut -> art/story/<scene>/
  python tools/sd_story.py cut [scene ...]            re-cut the last paintings without repainting

Scenes: garden, bedside, grave, workshop, castle (the opening), and the chapters' panels from tools/sd_story_more.py (door, lantern,
remedies, gate, vigil, violet, fallen, flower, spoon, cup, chair, rising, hill). shared/story-cut.js plays them from art/story/story.json.
"""
import sys, json, math, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sd_painted as sd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "art" / "story"; SRC = OUT / "src"; RAW = OUT / "raw"
for d in (OUT, SRC, RAW): d.mkdir(parents=True, exist_ok=True)
W, H, SS = 1024, 576, 2
INK = (40, 32, 36)

# the colours of the art direction
BLUE = (110, 140, 168); BLUE_L = (158, 182, 202); BLUE_D = (62, 82, 104)
ROSE = (196, 134, 136); ROSE_L = (226, 176, 172); PINK = (236, 128, 160)
VIOLET = (138, 43, 226); SKIN = (232, 196, 170); HAIR = (28, 24, 28); HAIR_W = (104, 66, 44)

def mix(a, b, k): return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))
def shade(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)

def catmull(pts, n=6, closed=True):
    """a smooth curve through the points (closed shapes wrap round)"""
    p = list(pts); out = []
    m = len(p) if closed else len(p) - 1
    for i in range(m):
        p0 = p[(i - 1) % len(p)] if closed or i > 0 else p[0]; p1 = p[i]; p2 = p[(i + 1) % len(p)]
        p3 = p[(i + 2) % len(p)] if closed or i + 2 < len(p) else p[-1]
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in range(2)))
    if not closed: out.append(p[-1])
    return out

def blob(cx, cy, rx, ry, seed, n=14, jit=0.14):
    r = random.Random(seed)
    return [(cx + math.cos(a) * rx * (1 + r.uniform(-jit, jit)), cy + math.sin(a) * ry * (1 + r.uniform(-jit, jit))) for a in [i / n * math.tau for i in range(n)]]

def ridge(y0, amp, seed, x0=-20, x1=W + 20, n=14, waves=((1, 1.0), (2.3, 0.4), (5.1, 0.15))):
    r = random.Random(seed); ph = [r.uniform(0, 6.3) for _ in waves]
    return [(x, y0 - amp * sum(a * math.sin(x / W * math.pi * f + p) for (f, a), p in zip(waves, ph))) for x in np.linspace(x0, x1, n * 4)]

class Layer:
    """one depth layer: its colour picture and its line art, drawn at 2x and brought down for antialiasing"""
    def __init__(s, name, depth, desc, people=False, paint=True, neg=""):
        s.name, s.depth, s.desc, s.people, s.paint, s.neg = name, depth, desc, people, paint, neg   # paint=False: used as drawn (a shadow), never painted
        s.im = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0)); s.ln = Image.new("L", (W * SS, H * SS), 0)
        s.g = ImageDraw.Draw(s.im); s.gl = ImageDraw.Draw(s.ln)
    def _p(s, pts): return [(x * SS, y * SS) for x, y in pts]
    def _stroke(s, p, w, ink, lines, closed=True):
        if not w: return
        q = p + [p[0]] if closed else p; wi = max(1, round(w * SS))
        s.g.line(q, fill=ink, width=wi, joint="curve")
        if lines: s.gl.line(q, fill=255, width=wi, joint="curve")
    def poly(s, pts, fill, w=1.5, ink=INK, smooth=0, lines=True):
        if smooth: pts = catmull(pts, smooth)
        p = s._p(pts)
        if fill is not None:
            s.g.polygon(p, fill=fill)
            if lines and (len(fill) < 4 or fill[3] > 200): s.gl.polygon(p, fill=0)   # what's drawn on top hides the lines beneath it
        s._stroke(p, w, ink, lines)
    def ell(s, cx, cy, rx, ry, fill, w=1.5, ink=INK, lines=True):
        n = max(16, int((rx + ry) * 0.8))
        s.poly([(cx + math.cos(a) * rx, cy + math.sin(a) * ry) for a in np.linspace(0, math.tau, n, endpoint=False)], fill, w, ink, 0, lines)
    def line(s, pts, col=INK, w=1.5, smooth=0, lines=True):
        if smooth: pts = catmull(pts, smooth, closed=False)
        p = s._p(pts); s.g.line(p, fill=col, width=max(1, round(w * SS)), joint="curve")
        if lines: s.gl.line(p, fill=255, width=max(1, round(w * SS)), joint="curve")
    def limb(s, a, b, w0, w1, fill, w=1.3, ink=INK):
        """a tapered limb from a to b, rounded at both ends"""
        dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1; nx, ny = -dy / L, dx / L
        s.poly([(a[0] + nx * w0, a[1] + ny * w0), (b[0] + nx * w1, b[1] + ny * w1), (b[0] - nx * w1, b[1] - ny * w1), (a[0] - nx * w0, a[1] - ny * w0)], fill, w, ink)
        s.ell(b[0], b[1], w1, w1, fill, 0); s.ell(a[0], a[1], w0, w0, fill, 0)
    def grad(s, pts, stops, y0=0, y1=H, smooth=0, w=0, ink=INK, horizontal=False):
        """fill a shape with a gradient (stops: [(0..1, colour)])"""
        if smooth: pts = catmull(pts, smooth)
        m = Image.new("L", s.im.size, 0); ImageDraw.Draw(m).polygon(s._p(pts), fill=255)
        n = s.im.size[0] if horizontal else s.im.size[1]; t = (np.arange(n) / SS - y0) / max(1, y1 - y0)
        cols = np.stack([np.interp(t, [a for a, _ in stops], [c[i] for _, c in stops]) for i in range(3)], -1)
        arr = np.broadcast_to(cols[None, :, :], (s.im.size[1], n, 3)) if horizontal else np.broadcast_to(cols[:, None, :], (n, s.im.size[0], 3))
        g = Image.fromarray(arr.astype(np.uint8)).convert("RGBA"); g.putalpha(m); s.im.alpha_composite(g)
        if w: s._stroke(s._p(pts), w, ink, True)
    def glow(s, cx, cy, r, col, a=0.8):
        """a soft light (painted in: SD keeps it; the film adds its own live glow on top)"""
        m = Image.new("L", s.im.size, 0); ImageDraw.Draw(m).ellipse([(cx - r * 0.35) * SS, (cy - r * 0.35) * SS, (cx + r * 0.35) * SS, (cy + r * 0.35) * SS], fill=int(255 * a))
        m = m.filter(ImageFilter.GaussianBlur(r * SS * 0.33)); g = Image.new("RGBA", s.im.size, col + (0,)); g.putalpha(m)
        if s.im.getbbox() is None: s.im.alpha_composite(g); return
        # light only where the layer already has paint, so a glow doesn't grow a halo-shaped hole into the cut-out
        base_a = s.im.split()[3]; g.putalpha(ImageChops.multiply(m, base_a)); s.im.alpha_composite(g)
    def hatch(s, pts, col, gap=5, ang=-0.6, w=0.8):
        """engraving-style hatching clipped to a shape (shadows)"""
        m = Image.new("L", s.im.size, 0); ImageDraw.Draw(m).polygon(s._p(pts), fill=255)
        h = Image.new("RGBA", s.im.size, (0, 0, 0, 0)); hg = ImageDraw.Draw(h)
        xs = [x for x, _ in pts]; ys = [y for _, y in pts]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        L = (x1 - x0) + (y1 - y0); dx, dy = math.cos(ang), math.sin(ang)
        for k in np.arange(-L, L, gap):
            cx, cy = (x0 + x1) / 2 + k * -dy, (y0 + y1) / 2 + k * dx
            hg.line([((cx - dx * L) * SS, (cy - dy * L) * SS), ((cx + dx * L) * SS, (cy + dy * L) * SS)], fill=col + (255,), width=max(1, round(w * SS)))
        a = ImageChops.multiply(h.split()[3], m); h.putalpha(a); s.im.alpha_composite(h)
    def cluster(s, shapes, fill, w=1.5, ink=INK):
        """overlapping round shapes as one mass, outlined only round the outside (a crown, a cloud)"""
        m = Image.new("L", s.im.size, 0); md = ImageDraw.Draw(m)
        for pts in shapes: md.polygon(s._p(catmull(pts, 2)), fill=255)
        f = Image.new("RGBA", s.im.size, fill + (255,)); f.putalpha(m); s.im.alpha_composite(f)
        if w:
            wi = max(1, round(w * SS)); edge = ImageChops.subtract(m.filter(ImageFilter.MaxFilter(wi * 2 + 1)), m)
            e = Image.new("RGBA", s.im.size, ink + (255,)); e.putalpha(edge); s.im.alpha_composite(e); s.ln.paste(255, mask=edge)
    def decal(s, fn):
        """something SD tends to paint away (her pink flower): drawn again on top after the painting"""
        if not hasattr(s, "dec"): s.dec = Layer("_", 0, "")
        fn(s.dec); fn(s)
    def small(s):
        im = s.im.resize((W, H), Image.LANCZOS); ln = s.ln.resize((W, H), Image.LANCZOS)
        return im, ln

def face_marks(L, cx, cy, r, f=1, worried=False, closed=False):
    ey = cy - r * 0.04
    if closed: L.line([(cx + f * r * 0.3, ey), (cx + f * r * 0.56, ey + r * 0.03)], INK, max(0.9, r * 0.05), lines=False)
    else: L.ell(cx + f * r * 0.46, ey, r * 0.07, r * 0.08, (30, 24, 26), 0, lines=False)
    b = r * (0.1 if worried else 0.0)
    L.line([(cx + f * r * 0.28, cy - r * 0.2 - b), (cx + f * r * 0.62, cy - r * 0.24 + b * 0.4)], (40, 30, 28), max(0.9, r * 0.06), lines=False)
    L.line([(cx + f * r * 0.5, cy + r * 0.55), (cx + f * r * 0.7, cy + r * 0.52 + (r * 0.04 if worried else -r * 0.02))], (120, 64, 64), max(0.8, r * 0.04), lines=False)

def his_hair(L, cx, cy, r, f=1, hair=HAIR, skin=SKIN, ear=True):
    """black, tousled, falling over the brow (a spiky edge, so it doesn't read as a cap)"""
    pts = [(cx - f * r * 0.9, cy + r * 0.5), (cx - f * r * 1.12, cy + r * 0.05), (cx - f * r * 1.0, cy - r * 0.45), (cx - f * r * 1.2, cy - r * 0.7), (cx - f * r * 0.7, cy - r * 0.95),
           (cx - f * r * 0.6, cy - r * 1.3), (cx - f * r * 0.15, cy - r * 1.08), (cx + f * r * 0.2, cy - r * 1.32), (cx + f * r * 0.45, cy - r * 1.0), (cx + f * r * 0.95, cy - r * 1.02),
           (cx + f * r * 0.8, cy - r * 0.7), (cx + f * r * 1.02, cy - r * 0.45), (cx + f * r * 0.62, cy - r * 0.42), (cx + f * r * 0.5, cy - r * 0.2), (cx + f * r * 0.22, cy - r * 0.5),
           (cx - f * r * 0.1, cy - r * 0.3), (cx - f * r * 0.25, cy + r * 0.1), (cx - f * r * 0.45, cy + r * 0.2), (cx - f * r * 0.6, cy + r * 0.55)]
    L.poly(pts, hair, 1.0)
    for k in range(5):   # a few lighter strands so it paints as hair
        a = -0.6 + k * 0.32; L.line([(cx - f * r * 0.5 + k * f * r * 0.2, cy - r * 0.9), (cx - f * r * 0.2 + k * f * r * 0.22 + f * math.cos(a) * r * 0.3, cy - r * 0.45)], (70, 64, 72), 0.8, lines=False)
    if ear: L.ell(cx - f * r * 0.2, cy + r * 0.15, r * 0.18, r * 0.26, skin, 1.0)   # the ear (left to the painting when put back on: it reads as an earring)

def head(L, cx, cy, r, facing=1, hair=HAIR, skin=SKIN, tilt=0, hairstyle="short", eye=True):
    """a head in three-quarter profile, looking toward `facing` (+1 right, -1 left)"""
    f = facing
    L.ell(cx, cy, r * 0.86, r, skin, 1.3)
    nose = [(cx + f * r * 0.78, cy - r * 0.1), (cx + f * r * 1.0, cy + r * 0.22 + tilt), (cx + f * r * 0.76, cy + r * 0.3 + tilt)]
    L.poly(nose, skin, 1.1)
    if eye: L.line([(cx + f * r * 0.34, cy - r * 0.02), (cx + f * r * 0.56, cy - r * 0.04)], INK, 1.3)
    L.line([(cx + f * r * 0.5, cy + r * 0.56 + tilt), (cx + f * r * 0.68, cy + r * 0.52 + tilt)], (150, 80, 80), 1.0)
    if hairstyle == "short":   # his: black, tousled, falling over the brow
        his_hair(L, cx, cy, r, f, hair, skin)
    elif hairstyle == "bun":   # hers: warm brown, pinned up
        L.poly([(cx - f * r * 0.95, cy + r * 0.45), (cx - f * r * 1.0, cy - r * 0.5), (cx - f * r * 0.3, cy - r * 1.1), (cx + f * r * 0.6, cy - r * 1.0),
                (cx + f * r * 0.92, cy - r * 0.45), (cx + f * r * 0.3, cy - r * 0.62), (cx - f * r * 0.35, cy - r * 0.2), (cx - f * r * 0.55, cy + r * 0.45)], hair, 1.3, smooth=3)
        L.ell(cx - f * r * 0.95, cy - r * 0.35, r * 0.42, r * 0.4, hair, 1.3)
    elif hairstyle == "loose": # hers, lying down: spread over the pillow
        L.poly([(cx - r * 1.6, cy + r * 0.6), (cx - r * 1.4, cy - r * 0.9), (cx - r * 0.2, cy - r * 1.2), (cx + r * 0.8, cy - r * 0.9), (cx + r * 0.7, cy - r * 0.3),
                (cx - r * 0.3, cy - r * 0.55), (cx - r * 0.7, cy + r * 0.2), (cx - r * 0.9, cy + r * 1.0)], hair, 1.3, smooth=3)

def flower(L, x, y, r, col=PINK, w=0.9):
    for k in range(5):
        a = k / 5 * math.tau - 0.3; L.ell(x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62, r * 0.48, r * 0.48, col, w)
    L.ell(x, y, r * 0.3, r * 0.3, (250, 214, 120), w)

def pine(L, x, base, h, w, col, ink=INK, lw=1.0, seed=0):
    """a fir as stacked jagged triangles"""
    r = random.Random(seed); tiers = 4; pts_l, pts_r = [], []
    for i in range(tiers + 1):
        t = i / tiers; y = base - h * t; ww = w * (1 - t) * (0.55 + 0.45 * ((i + 1) % 2)) + 1
        pts_l.append((x - ww * r.uniform(0.9, 1.1), y)); pts_r.append((x + ww * r.uniform(0.9, 1.1), y))
    pts = [(x, base - h - 4)] + pts_r[::-1][1:] + [(x + 2, base)] + [(x - 2, base)] + pts_l[:-1]
    # zig-zag outline: alternate in/out
    zz = []
    for i in range(tiers):
        y0 = base - h * i / tiers; y1 = base - h * (i + 1) / tiers; ww0 = w * (1 - i / tiers); ww1 = w * (1 - (i + 1) / tiers) * 0.5
        zz.append(((x + ww0, y0), (x + ww1, y1 + h / tiers * 0.35)))
    right = []; left = []
    for (a, b) in zz: right += [a, b]; left += [(2 * x - a[0], a[1]), (2 * x - b[0], b[1])]
    L.poly(right + [(x, base - h)] + left[::-1], col, lw, ink)

# ---------------------------------------------------------------- 1. the garden: happiness, innocence, joy (circles)
def garden():
    far = Layer("sky", 0.0, "a soft golden afternoon sky with a pale round sun, round cream clouds, gentle rolling green hills far away")
    mid = Layer("garden", 0.45, "a cosy round wooden door and a round glowing window built into the trunk of a huge old oak tree, its great round green crown, "
                "a cottage vegetable garden with round cabbages, tall sunflowers and pink hollyhocks, a curving dirt path, a sunny meadow")
    near = Layer("couple", 0.8, "a young black-haired man in a dusty blue linen tunic kneeling in the garden bed holding up a small pink flower "
                 "to his laughing wife, a young woman in a long dusty rose dress, cream apron and wide straw sun hat, holding a basket of vegetables", True)
    fg = Layer("flowers", 1.25, "out of focus daisies, round leaves and dandelion clocks in the foreground corners")
    # sky: warm cream to honey, the sun high on the left
    far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (226, 196, 136)), (0.42, (244, 222, 172)), (0.6, (250, 236, 198)), (1, (238, 218, 168))])
    far.glow(250, 150, 360, (255, 244, 206), 0.9); far.ell(250, 150, 42, 42, (255, 249, 226), 1.0, (226, 196, 140))
    for grp in ([(70, 96, 30), (112, 84, 44), (160, 92, 34), (196, 100, 22)], [(470, 74, 26), (512, 64, 38), (556, 72, 30), (590, 80, 18)]):
        far.cluster([blob(x, y, r * 1.2, r * 0.8, x, 12, 0.05) for x, y, r in grp], (252, 240, 214), 1.0, (214, 186, 140))
    far.poly(ridge(318, 10, 3) + [(W + 20, H), (-20, H)], (186, 190, 152), 1.1)
    for x, y, r in [(60, 322, 16), (96, 326, 11), (180, 316, 14), (880, 318, 15), (920, 324, 10), (990, 316, 13)]:
        far.line([(x, y + r * 0.6), (x, y + r * 1.6)], (110, 100, 80), 1.6); far.ell(x, y, r * 1.1, r, (140, 158, 110), 1.0)
    far.poly(ridge(348, 12, 8) + [(W + 20, H), (-20, H)], (164, 180, 128), 1.1)
    # the meadow
    mid.grad([(-20, 360)] + ridge(368, 8, 11)[1:-1] + [(W + 20, 360), (W + 20, H), (-20, H)], [(0, (156, 176, 96)), (1, (118, 144, 70))], 360, H, w=1.2)
    # the path from the round door down toward the couple
    mid.poly([(694, 440), (722, 440), (700, 470), (640, 500), (560, 540), (520, 576), (430, 576), (500, 528), (600, 488), (668, 458)], (216, 192, 142), 1.2, smooth=3)
    # the oak: a fat trunk with roots, a round door and a round window
    trunk = [(612, 448), (640, 420), (652, 330), (646, 200), (668, 150), (740, 150), (760, 210), (758, 330), (772, 420), (808, 450), (770, 452), (740, 440), (700, 446), (660, 440)]
    mid.poly(trunk, (124, 92, 62), 1.6, smooth=3)
    mid.hatch([(616, 446), (648, 330), (646, 200), (676, 160), (668, 330), (660, 440)], (92, 66, 44), gap=4.5)
    for k in range(6): mid.line([(660 + k * 16, 430), (662 + k * 15, 330 - k * 8), (668 + k * 12, 200)], (96, 70, 46), 0.9, smooth=4)
    mid.poly([(684, 442), (684, 398), (703, 378), (722, 398), (722, 442)], (162, 108, 62), 1.5, smooth=2)   # the door (arched)
    mid.ell(703, 380, 19, 20, None, 1.5); mid.ell(714, 414, 2.4, 2.4, (230, 196, 110), 0.8)
    mid.ell(724, 300, 15, 15, (252, 214, 140), 1.6); mid.line([(709, 300), (739, 300)], INK, 1.2); mid.line([(724, 285), (724, 315)], INK, 1.2)
    mid.glow(724, 300, 40, (255, 220, 150), 0.6)
    # the crown: a cluster of round masses, lit from the sun on the left
    crown = [(700, 60, 150, 96, 1), (560, 110, 90, 64, 2), (840, 110, 110, 70, 3), (640, 0, 120, 80, 4), (800, 10, 140, 80, 5), (930, 60, 100, 80, 6), (520, 40, 70, 54, 7), (980, 160, 60, 50, 8)]
    mid.cluster([blob(cx, cy, rx, ry, sd_, 18, 0.1) for cx, cy, rx, ry, sd_ in crown], (98, 132, 72), 1.4)
    mid.cluster([blob(cx - rx * 0.25, cy - ry * 0.2, rx * 0.6, ry * 0.55, sd_ + 50, 14, 0.12) for cx, cy, rx, ry, sd_ in crown], (136, 166, 92), 0)
    for i in range(70):
        r = random.Random(i); cx, cy, rx, ry, _ = crown[i % len(crown)]
        a = r.uniform(0, math.tau); d = r.uniform(0.2, 0.95); x, y = cx + math.cos(a) * rx * d, cy + math.sin(a) * ry * d
        mid.ell(x, y, r.uniform(5, 11), r.uniform(4, 8), (168, 190, 110) if math.cos(a) < 0 else (82, 112, 60), 0.8)
    # hollyhocks against the trunk, sunflowers, rows of round cabbages
    for i, x in enumerate([596, 616, 790, 812]):
        top = 300 + (i % 2) * 22; mid.line([(x, 446), (x + 2, top)], (88, 120, 60), 2)
        for k in range(7): mid.ell(x + (k % 2) * 4 - 2, top + 6 + k * 18, 8 - k * 0.5, 7, mix(PINK, (250, 200, 210), (k % 3) * 0.2), 1.0)
    for i, x in enumerate([536, 562, 588]):
        top = 312 + i * 12; mid.line([(x, 452), (x - 4, top)], (90, 124, 60), 2.2, smooth=3)
        mid.poly([(x - 2, top + 40), (x - 22, top + 30), (x - 6, top + 50)], (110, 146, 70), 1.0)
        mid.ell(x - 4, top, 17, 17, (240, 196, 64), 1.3); mid.ell(x - 4, top, 7, 7, (120, 80, 40), 1.0)
    for row, (y, x0, x1, r) in enumerate([(430, 390, 530, 11), (452, 410, 560, 13), (478, 440, 600, 15)]):
        for k, x in enumerate(np.linspace(x0, x1, 5)):
            mid.ell(x, y, r * 1.25, r, (118, 154, 82), 1.2); mid.ell(x - 2, y - 2, r * 0.6, r * 0.48, (170, 198, 120), 0.9)
    mid.poly([(340, 470), (380, 440), (520, 440), (600, 470), (620, 500), (380, 500)], None, 0)
    # the couple: him kneeling in the bed (left third), giving her a pink flower; her laughing (dusty rose)
    n = near
    n.limb((300, 466), (270, 472), 8, 7, (70, 52, 44))                       # back shin on the ground
    n.limb((318, 420), (300, 466), 11, 8, (74, 58, 50))                      # back thigh
    n.limb((318, 420), (354, 430), 12, 9, (74, 58, 50)); n.limb((354, 430), (358, 470), 9, 7, (74, 58, 50))   # front leg
    n.poly([(350, 466), (372, 470), (372, 476), (346, 476)], (58, 40, 32), 1.2); n.poly([(258, 466), (276, 466), (278, 476), (254, 476)], (58, 40, 32), 1.2)
    n.poly([(304, 428), (300, 380), (312, 350), (342, 346), (352, 372), (346, 430), (326, 436)], BLUE, 1.5, smooth=2)   # his tunic
    n.hatch([(304, 428), (300, 380), (312, 352), (318, 400), (322, 434)], BLUE_D, gap=3.5)
    n.limb((338, 356), (362, 338), 6, 5, BLUE); n.limb((362, 338), (384, 318), 5, 4, SKIN)                    # arm up, with the flower
    n.ell(386, 315, 5, 5, SKIN, 1.0); n.line([(388, 312), (396, 294)], (90, 130, 60), 1.6)
    n.decal(lambda L: flower(L, 398, 286, 10))
    n.limb((316, 358), (334, 392), 6, 5, BLUE); n.limb((334, 392), (350, 418), 5, 4, SKIN); n.ell(351, 420, 5, 4, SKIN, 1.0)
    n.limb((326, 346), (334, 334), 5, 5, SKIN, 1.0)                                                            # neck
    head(n, 340, 322, 15, 1, tilt=-2); n.decal(lambda L: (his_hair(L, 340, 322, 15, 1, ear=False), face_marks(L, 340, 322, 15, 1)))
    # her: long dress, apron, straw hat with a pink flower, basket on her hip, leaning toward him
    n.poly([(436, 366), (450, 366), (470, 420), (488, 482), (396, 482), (412, 420)], ROSE, 1.5, smooth=2)
    n.hatch([(450, 366), (470, 420), (488, 482), (456, 482), (452, 420)], shade(ROSE, 0.78), gap=3.5, ang=-1.2)
    n.poly([(424, 372), (440, 372), (446, 440), (420, 444), (414, 420)], (238, 228, 204), 1.2, smooth=2)          # apron
    n.poly([(428, 300), (452, 302), (454, 340), (450, 368), (432, 370), (426, 340)], ROSE, 1.5, smooth=2)         # bodice
    n.limb((446, 308), (464, 342), 5.5, 4.5, ROSE); n.limb((464, 342), (468, 366), 4.5, 4, SKIN)
    n.poly(blob(472, 376, 22, 13, 21, 12, 0.06), (176, 136, 82), 1.3); n.hatch(blob(472, 376, 22, 13, 21, 12, 0.06), (130, 96, 56), gap=3, ang=0.7)
    for k, c in enumerate([(220, 120, 60), (110, 150, 70), (230, 196, 90), (170, 60, 60)]): n.ell(460 + k * 8, 364 - (k % 2) * 5, 6, 5, c, 1.0)
    n.limb((430, 308), (418, 330), 5.5, 4.5, ROSE); n.limb((418, 330), (420, 296), 4.5, 4, SKIN)                 # hand up at her hat brim (laughing)
    n.limb((438, 300), (434, 290), 4.5, 4.5, SKIN, 1.0)
    head(n, 430, 276, 14, -1, hair=HAIR_W, hairstyle="bun", tilt=2)
    n.poly([(398, 268), (430, 258), (466, 264), (452, 272), (430, 270), (408, 274)], (226, 196, 128), 1.3, smooth=2)  # hat brim
    n.poly([(418, 266), (420, 250), (440, 248), (446, 264)], (226, 196, 128), 1.3, smooth=2); n.line([(419, 262), (445, 261)], (196, 120, 130), 2.2)
    flower(n, 446, 258, 5)
    # foreground: soft leaves, daisies, dandelion clocks in the corners
    for i in range(9):
        r = random.Random(100 + i); x = r.uniform(-20, 170); y = r.uniform(500, 590)
        fg.poly(blob(x, y, r.uniform(30, 55), r.uniform(14, 22), i, 12, 0.1), (96, 124, 66), 1.2, smooth=2)
    for x, y in [(60, 506), (120, 530), (30, 548), (168, 556)]: flower(fg, x, y, 13, (246, 240, 226), 1.0)
    for i in range(7):
        r = random.Random(200 + i); x = r.uniform(880, 1040); fg.line([(x, 590), (x + r.uniform(-10, 10), r.uniform(470, 530))], (100, 130, 70), 2.2)
    for x, y in [(896, 474), (958, 492), (1012, 470)]: fg.ell(x, y, 16, 16, (246, 242, 230), 1.0)
    return [far, mid, near, fg], "a warm happy summer afternoon, golden hour, joyful, innocent, idyllic"

# ---------------------------------------------------------------- 2. bedside: confusion (rectangles, two lights that disagree)
def damask(L, x, y, s, col, ink):
    """one damask motif: a mirrored leafy flourish round a diamond"""
    for f in (-1, 1):
        L.poly([(x, y - 22 * s), (x + f * 9 * s, y - 12 * s), (x + f * 14 * s, y), (x + f * 9 * s, y + 12 * s), (x, y + 22 * s), (x + f * 4 * s, y + 6 * s), (x + f * 6 * s, y - 6 * s)], col, 0.7, ink, smooth=2, lines=False)
        L.line([(x + f * 3 * s, y + 20 * s), (x + f * 14 * s, y + 26 * s), (x + f * 18 * s, y + 16 * s)], ink, 0.7, smooth=3, lines=False)
        L.line([(x + f * 3 * s, y - 20 * s), (x + f * 14 * s, y - 26 * s), (x + f * 18 * s, y - 16 * s)], ink, 0.7, smooth=3, lines=False)
    L.poly([(x, y - 6 * s), (x + 4 * s, y), (x, y + 6 * s), (x - 4 * s, y)], ink, 0, lines=False)

def bedside():
    far = Layer("room", 0.0, "the bare wall of a dim victorian bedroom, faded mauve floral wallpaper, a tall window with heavy mauve curtains, "
                "a cold grey evening outside the window, and far away the dark silhouette of a castle with a faint violet light, a bare wooden floor",
                neg="bed, furniture, pillow, blanket, sheets")
    mid = Layer("bed", 0.42, "a pale gravely ill young woman lying asleep in a wooden bed, eyes closed, dark hair spread on the white pillow, under a faded rose quilt, "
                "her thin hand lying on the quilt, a bedside table crowded with many small medicine bottles and a guttering candle", True)
    near = Layer("him", 0.75, "a young black-haired man in a greyish dusty blue shirt sitting at her bedside, leaning toward her, holding her hand, "
                 "his other hand pressed to his forehead, worried and bewildered", True)
    fg = Layer("drape", 1.25, "a heavy dark curtain edge in the dark foreground")
    far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (86, 76, 90)), (0.7, (112, 100, 112)), (1, (70, 60, 66))])
    for k in range(-12, 24):
        far.line([(k * 64 - 300, -10), (k * 64 + 300, H + 10)], (100, 88, 102), 0.9, lines=False); far.line([(k * 64 + 300, -10), (k * 64 - 300, H + 10)], (100, 88, 102), 0.9, lines=False)
    for j in range(-1, 12):
        for i in range(-1, 20):
            x = i * 64 + (j % 2) * 32 - 10; y = j * 55 + 6
            for a in range(4): far.ell(x + math.cos(a * 1.571) * 5, y + math.sin(a * 1.571) * 5, 3.6, 3.6, (128, 112, 128), 0.6, (98, 86, 100), lines=False)
    # the window behind him (left): cold outside, hills, the castle's violet speck
    wx0, wy0, wx1, wy1 = 96, 40, 316, 330
    far.grad([(wx0, wy0), (wx1, wy0), (wx1, wy1), (wx0, wy1)], [(0, (92, 106, 130)), (0.7, (150, 158, 170)), (1, (126, 134, 144))], wy0, wy1)
    far.poly([(wx0, 280), (150, 262), (210, 270), (260, 256), (wx1, 266), (wx1, wy1), (wx0, wy1)], (78, 86, 98), 1.0)
    far.poly([(248, 258), (250, 232), (255, 232), (257, 220), (260, 232), (265, 232), (266, 256)], (54, 50, 66), 0.9); far.glow(258, 224, 20, (180, 110, 255), 0.7)
    far.poly([(wx0 - 10, wy0 - 10), (wx1 + 10, wy0 - 10), (wx1 + 10, wy1 + 14), (wx0 - 10, wy1 + 14)], None, 2.4)
    far.line([((wx0 + wx1) / 2, wy0), ((wx0 + wx1) / 2, wy1)], (70, 58, 56), 4); far.line([(wx0, 180), (wx1, 180)], (70, 58, 56), 4)
    far.poly([(wx0 - 40, 20), (wx0 + 16, 20), (wx0 + 4, 180), (wx0 + 14, 400), (wx0 - 52, 404)], (124, 96, 118), 1.4, smooth=2)
    far.poly([(wx1 - 16, 20), (wx1 + 40, 20), (wx1 + 52, 404), (wx1 - 14, 400), (wx1 - 4, 180)], (124, 96, 118), 1.4, smooth=2)
    for x in (wx0 - 26, wx0 - 8, wx1 + 6, wx1 + 26): far.line([(x, 30), (x + 2, 398)], (96, 72, 92), 1.0)
    far.grad([(0, 470), (W, 470), (W, H), (0, H)], [(0, (70, 58, 58)), (1, (48, 40, 42))], 470, H, w=1.2)
    lm = Layer("_", 0, ""); lm.poly([(wx0, wy1 + 14), (wx1, wy1 + 14), (520, H), (160, H)], (170, 184, 200, 60), 0); far.im.alpha_composite(lm.im)
    # the bed on the right: headboard, pillow, her lying with her eyes closed, her hand out toward him
    mid.poly([(590, 150), (604, 128), (930, 128), (944, 150), (944, 470), (590, 470)], (88, 56, 44), 1.6)
    mid.poly([(612, 158), (922, 158), (922, 300), (612, 300)], (104, 68, 52), 1.2)
    for x in (586, 948): mid.poly([(x - 10, 110), (x + 10, 110), (x + 10, 480), (x - 10, 480)], (76, 48, 38), 1.4); mid.ell(x, 104, 13, 13, (90, 58, 44), 1.3)
    mid.poly([(640, 292), (760, 272), (900, 286), (906, 352), (780, 364), (640, 356)], (238, 234, 226), 1.4, smooth=2)     # pillow
    quilt = [(470, 576), (480, 470), (560, 420), (700, 380), (860, 372), (960, 380), (980, 576)]
    mid.poly(quilt, (176, 140, 146), 1.5, smooth=2); mid.hatch(quilt, (150, 116, 124), gap=7, ang=0.4, w=0.7)
    mid.poly([(560, 424), (700, 384), (860, 376), (960, 384), (960, 404), (700, 404), (570, 444)], (232, 226, 214), 1.2, smooth=2)  # the sheet's turned edge
    pale = (226, 212, 206)
    mid.poly([(690, 360), (680, 320), (700, 290), (750, 280), (800, 290), (826, 318), (840, 352), (812, 356), (796, 330), (712, 332), (704, 360)], (44, 32, 30), 1.2, smooth=2)  # her hair, spread on the pillow
    mid.ell(752, 330, 28, 30, pale, 1.4)                                                                                   # her face, turned up
    mid.poly([(724, 316), (734, 300), (756, 296), (778, 302), (782, 316), (766, 306), (742, 306)], (44, 32, 30), 1.0, smooth=2)    # hairline
    for ex in (740, 768): mid.line([(ex - 7, 328), (ex + 7, 329)], INK, 1.3)                                              # eyes closed
    mid.line([(754, 332), (757, 342)], (150, 120, 120), 1.0); mid.line([(746, 350), (762, 350)], (160, 110, 110), 1.1)
    gown = (196, 184, 204)
    mid.limb((700, 392), (622, 418), 11, 9, gown); mid.limb((622, 418), (590, 428), 7, 6, pale); mid.ell(584, 430, 9, 7, pale, 1.2)   # her arm out on the quilt, in her nightgown
    # the bedside table at the far right edge: too many bottles, the candle
    mid.poly([(950, 300), (1040, 300), (1040, 314), (950, 314)], (92, 60, 46), 1.4); mid.poly([(958, 314), (1040, 314), (1040, 470), (958, 470)], (80, 52, 40), 1.4)
    for i, (x, h_, c) in enumerate([(962, 40, (90, 120, 110)), (980, 26, (130, 90, 60)), (1000, 48, (70, 90, 120)), (1018, 30, (120, 110, 70))]):
        mid.poly([(x - 7, 300), (x + 7, 300), (x + 7, 300 - h_ + 10), (x + 2, 300 - h_ + 5), (x + 2, 300 - h_), (x - 2, 300 - h_), (x - 2, 300 - h_ + 5), (x - 7, 300 - h_ + 10)], c, 1.1)
    mid.poly([(990, 300), (1004, 300), (1004, 250), (990, 250)], (236, 226, 200), 1.1)
    mid.glow(997, 236, 90, (255, 196, 120), 0.85); mid.ell(997, 236, 4.5, 8, (255, 230, 160), 0.6, (200, 140, 60))
    # him on the left third, close: leaning in, his hand round hers, the other hand at his brow, lit cold from the window behind
    n = near; shirt = mix(BLUE, (130, 130, 136), 0.3); shirt_d = shade(shirt, 0.68); r = 34
    n.poly([(224, 590), (228, 440), (250, 358), (296, 318), (372, 314), (412, 338), (430, 400), (436, 590)], shirt, 1.6, smooth=2)
    n.hatch([(224, 590), (228, 440), (250, 360), (272, 338), (280, 450), (290, 590)], shirt_d, gap=4)
    for x0 in (310, 350, 390): n.line([(x0, 336), (x0 + 6, 440), (x0 - 4, 580)], shirt_d, 1.0, smooth=3)
    n.limb((404, 346), (466, 420), 16, 13, shirt); n.limb((466, 420), (548, 436), 13, 10, shirt)                    # his arm to her
    n.poly([(540, 420), (574, 418), (590, 434), (576, 452), (544, 450)], SKIN, 1.3, smooth=2)                       # his hand round hers
    for k in range(3): n.line([(556 + k * 8, 424), (560 + k * 8, 446)], (190, 150, 130), 0.9)
    n.limb((264, 356), (266, 290), 16, 13, shirt)                                                                    # arm up to the brow
    r = 40; hx, hy = 344, 262
    n.limb((326, 312), (334, 294), 15, 15, SKIN, 1.0)                                                                # neck
    head(n, hx, hy, r, 1, tilt=5)
    n.limb((262, 290), (296, 238), 14, 11, SKIN)
    n.poly([(290, 226), (318, 214), (342, 222), (336, 242), (296, 246)], SKIN, 1.2, smooth=2)                       # fingers spread on his brow
    for k in range(3): n.line([(300 + k * 11, 222), (302 + k * 11, 242)], (190, 150, 130), 0.9)
    n.decal(lambda L: (his_hair(L, hx, hy, r, 1, ear=False), face_marks(L, hx, hy, r, 1, worried=True)))
    fg.poly([(-20, -10), (70, -10), (52, 200), (64, 400), (40, H + 10), (-20, H + 10)], (54, 36, 50), 1.6, smooth=2)
    for x in (16, 38): fg.line([(x, -10), (x + 10, 200), (x + 4, 400), (x + 12, H + 10)], (40, 26, 38), 1.2, smooth=3)
    return [far, mid, near, fg], "a quiet sickroom at dusk, uneasy, confusing, muted desaturated colours, cold window light against warm candlelight"

# ---------------------------------------------------------------- 3. the grave: sadness, mourning, despair (verticals, empty space)
def grave():
    far = Layer("sky", 0.0, "a vast heavy overcast grey-blue sky, rain, low distant hills, and very far away on a hill the tiny dark silhouette of a castle")
    mid = Layer("oak", 0.45, "a huge bare dead oak tree with a dark round door in its trunk, cold wet grass, a fresh grave mound with a plain wooden cross "
                "with no name, a single small pink flower lying on the grave, a black crow perched on the cross")
    near = Layer("him", 0.78, "a lone young black-haired man in a long dusty blue cloak kneeling in the rain at the grave, head bowed, seen from behind, grieving", True)
    fg = Layer("weeds", 1.25, "dark wet tall grass and thistles in the foreground")
    far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (58, 66, 78)), (0.45, (104, 112, 122)), (0.68, (150, 154, 158)), (1, (110, 114, 116))])
    for i, (y, a) in enumerate([(70, 22), (130, 16), (196, 14), (250, 10)]):
        far.poly(ridge(y, a, 30 + i, n=10) + [(W + 20, y + 40 + a), (-20, y + 40 + a)], mix((70, 78, 90), (130, 136, 144), i / 4), 0, smooth=0)
    far.poly(ridge(372, 10, 41) + [(W + 20, H), (-20, H)], (96, 102, 108), 1.0)
    cx = 890; far.poly([(cx - 26, 366), (cx - 26, 340), (cx - 18, 340), (cx - 18, 330), (cx - 12, 316), (cx - 6, 330), (cx - 6, 344), (cx + 4, 344), (cx + 8, 322), (cx + 12, 300),
                        (cx + 16, 322), (cx + 20, 344), (cx + 28, 350), (cx + 28, 366)], (70, 72, 84), 0.9)
    far.glow(cx + 12, 300, 14, (170, 110, 240), 0.55)
    mid.grad([(-20, 410)] + ridge(418, 6, 50)[1:-1] + [(W + 20, 410), (W + 20, H), (-20, H)], [(0, (78, 86, 82)), (1, (50, 56, 54))], 400, H, w=1.2)
    # the bare oak on the right third, branches spread over the empty sky like veins
    trunk = [(660, 470), (690, 430), (700, 330), (690, 220), (716, 190), (770, 190), (786, 240), (780, 340), (792, 430), (836, 470)]
    mid.poly(trunk, (58, 50, 50), 1.6, smooth=3); mid.hatch(trunk, (40, 34, 36), gap=4)
    mid.poly([(722, 462), (722, 424), (738, 408), (754, 424), (754, 462)], (34, 28, 30), 1.4, smooth=2); mid.ell(760, 330, 12, 12, (30, 26, 30), 1.4)
    def branch(x, y, ang, ln, w, depth, seed):
        if depth == 0 or w < 0.8: return
        r = random.Random(seed); x2 = x + math.cos(ang) * ln; y2 = y + math.sin(ang) * ln
        mid.line([(x, y), ((x + x2) / 2 + r.uniform(-8, 8), (y + y2) / 2 + r.uniform(-8, 8)), (x2, y2)], (52, 46, 48), w, smooth=3)
        for k in range(2 if depth > 2 else 3):
            branch(x2, y2, ang + r.uniform(-0.7, 0.7) + (k - 0.5) * 0.4, ln * r.uniform(0.58, 0.75), w * 0.62, depth - 1, seed * 3 + k + 1)
    for k, (a, ln) in enumerate([(-2.3, 150), (-1.9, 140), (-1.5, 130), (-1.1, 140), (-0.7, 150), (-0.3, 130), (-2.7, 110)]):
        branch(740 + (k - 3) * 8, 200, a, ln, 13, 5, k + 7)
    # the grave: a fresh mound, a plain cross (no name), the pink flower, the crow
    mound = [(520, 478), (548, 456), (620, 450), (664, 460), (680, 480), (600, 488)]
    mid.poly(mound, (74, 62, 56), 1.4, smooth=2); mid.hatch(mound, (58, 48, 44), gap=4, ang=0.3)
    mid.poly([(606, 470), (614, 470), (616, 380), (608, 380)], (96, 82, 70), 1.4); mid.poly([(588, 400), (634, 398), (634, 408), (588, 410)], (96, 82, 70), 1.4)
    mid.line([(605, 386), (606, 466)], (74, 62, 54), 0.9)
    mid.line([(584, 470), (598, 460)], (70, 100, 60), 1.6); mid.decal(lambda L: flower(L, 580, 468, 8))
    mid.poly([(604, 380), (610, 368), (620, 362), (630, 364), (640, 360), (636, 368), (626, 372), (624, 380)], (22, 20, 26), 1.2, smooth=2)   # the crow
    mid.poly([(604, 372), (596, 366), (606, 368)], (22, 20, 26), 1.0); mid.ell(620, 366, 1.6, 1.6, (190, 120, 255), 0)
    # him: kneeling left of the grave, head bowed, one hand on the mound; seen from behind, cloak spread
    n = near; cloak = mix(BLUE, (96, 104, 112), 0.3); cloak_d = shade(cloak, 0.68)
    cl = [(452, 480), (430, 476), (432, 440), (446, 404), (466, 384), (490, 382), (510, 396), (520, 430), (532, 470), (514, 482)]
    n.poly(cl, cloak, 1.5, smooth=2); n.hatch([(452, 480), (430, 476), (434, 440), (450, 404), (466, 420), (470, 478)], cloak_d, gap=3.5)
    for x in (460, 480, 500): n.line([(x, 400), (x - 4, 440), (x + 2, 478)], cloak_d, 1.0, smooth=3)
    n.limb((506, 404), (530, 438), 6, 5, cloak); n.limb((530, 438), (546, 456), 5, 4, (220, 196, 176)); n.ell(548, 458, 5, 4, (220, 196, 176), 1.0)
    n.ell(486, 376, 13, 14, HAIR, 1.4); n.poly([(474, 384), (500, 384), (498, 392), (476, 392)], cloak_d, 1.0)     # bowed head, from behind
    for i in range(46):
        r = random.Random(300 + i); x = r.uniform(-10, 1040); h_ = r.uniform(30, 80) * (1.4 if x < 200 or x > 860 else 0.8); lean = r.uniform(-16, 16)
        fg.poly([(x - 3, 590), (x + lean * 0.5, 576 - h_ * 0.5), (x + lean, 576 - h_), (x + lean * 0.5 + 2, 576 - h_ * 0.5), (x + 3, 590)], (36, 42, 40), 0.9, smooth=0)
    for x in (60, 130, 960):
        fg.line([(x, 590), (x + 6, 500)], (40, 44, 42), 2); fg.poly(blob(x + 6, 494, 10, 9, x, 10, 0.2), (60, 54, 66), 1.0)
    return [far, mid, near, fg], "a cold rainy grey day, mournful, despair, desaturated blue-grey, quiet and empty"

# ---------------------------------------------------------------- 4. the workshop: darkness, malevolence (triangles, light from below)
def workshop():
    far = Layer("wall", 0.0, "a dark stone cellar wall with shelves of jars and bottles, and the huge looming shadow of a wizard in a pointed hat cast across the wall")
    mid = Layer("bench", 0.42, "a heavy dark wooden alchemist's workbench, a large glowing conical glass flask of swirling blue-violet potion, small flasks of sickly green liquid, "
                "a mortar and pestle, an open grimoire of strange diagrams, a raven skull, a knife, scattered herbs")
    near = Layer("him", 0.75, "a young black-haired wizard in a dark dusty blue robe and a tall pointed hat leaning over the workbench, his face lit from below "
                 "by the eerie glow of the flask, pouring a vial into it, cold and grim", True)
    fg = Layer("herbs", 1.25, "bundles of dried thorny herbs hanging from the ceiling in the dark foreground corners")
    far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (18, 16, 26)), (0.6, (36, 30, 46)), (1, (24, 20, 30))])
    for row in range(0, 420, 38):
        off = 0 if (row // 38) % 2 else 36
        for x in range(-40 + off, W + 40, 74): far.poly([(x + 2, row + 2), (x + 70, row + 2), (x + 70, row + 34), (x + 2, row + 34)], (40, 34, 50), 1.0, (20, 16, 26))
    LX, LY = 683, 372                                    # the flask: the only light, on the lower-right third crossing
    far.glow(LX, LY, 700, (70, 60, 130), 0.75)
    for sy in (150, 250):                                # shelves on the right, lit by the flask
        far.poly([(760, sy), (1000, sy), (1000, sy + 10), (760, sy + 10)], (54, 38, 34), 1.2)
        for i, x in enumerate(range(772, 990, 26)):
            h_ = 26 + (i * 13) % 24; c = [(70, 90, 80), (90, 70, 60), (60, 70, 100), (100, 90, 60)][i % 4]
            far.poly([(x, sy), (x + 16, sy), (x + 12, sy - h_ + 9), (x + 10, sy - h_), (x + 6, sy - h_), (x + 4, sy - h_ + 9)], c, 1.0)
    # the bench across the lower third
    mid.poly([(-20, 420), (W + 20, 404), (W + 20, 440), (-20, 456)], (60, 40, 30), 1.6); mid.hatch([(-20, 440), (W + 20, 424), (W + 20, 440), (-20, 456)], (40, 26, 20), gap=4)
    mid.poly([(-20, 456), (W + 20, 440), (W + 20, H + 10), (-20, H + 10)], (34, 24, 20), 1.4)
    fx, fy = LX, 412
    mid.poly([(fx - 54, fy), (fx + 54, fy), (fx + 12, fy - 110), (fx + 12, fy - 150), (fx - 12, fy - 150), (fx - 12, fy - 110)], (120, 110, 210), 1.6)
    mid.poly([(fx - 44, fy - 6), (fx + 44, fy - 6), (fx + 20, fy - 56), (fx - 20, fy - 56)], (170, 150, 255), 0)
    mid.glow(fx, fy - 40, 300, (150, 120, 255), 0.95); mid.glow(fx, fy - 30, 90, (220, 210, 255), 0.9)
    for i, (x, h_) in enumerate([(790, 60), (836, 44), (590, 50), (880, 70)]):
        mid.poly([(x - 16, fy + 2), (x + 16, fy + 2), (x + 5, fy - h_ * 0.7), (x + 5, fy - h_), (x - 5, fy - h_), (x - 5, fy - h_ * 0.7)], (90, 200, 120) if i % 2 == 0 else (80, 170, 150), 1.2)
        mid.glow(x, fy - 12, 50, (120, 255, 150), 0.5)
    mid.poly([(100, 426), (210, 418), (216, 432), (100, 440)], (200, 186, 150), 1.2); mid.line([(158, 418), (159, 436)], INK, 1.0)   # grimoire
    for k in range(5): mid.line([(108 + k * 7, 426), (146 + k * 2, 424)], (120, 100, 90), 0.7)
    mid.poly([(230, 424), (274, 422), (268, 400), (238, 400)], (90, 84, 80), 1.3); mid.line([(254, 404), (284, 376)], (110, 100, 96), 3)  # mortar
    mid.poly([(940, 412), (962, 398), (984, 402), (990, 414), (970, 418)], (210, 200, 180), 1.2); mid.poly([(984, 404), (1004, 408), (988, 412)], (40, 34, 30), 1.0)  # raven skull
    mid.line([(500, 424), (566, 418)], (160, 160, 170), 2); mid.poly([(566, 416), (582, 416), (582, 422), (566, 422)], (50, 34, 26), 1.0)
    for x in (60, 330): mid.poly([(x, 424), (x + 12, 424), (x + 12, 390), (x, 390)], (210, 200, 170), 1.0); mid.glow(x + 6, 380, 30, (255, 190, 110), 0.45)
    # him, left of centre, leaning over toward the flask: tall pointed hat, robe, the vial held over the flask, lit from below right
    n = near; robe = shade(BLUE, 0.55); robe_d = shade(BLUE, 0.32); skin = (176, 168, 214)
    body = [(400, 440), (404, 360), (420, 300), (456, 266), (500, 258), (536, 276), (552, 320), (560, 440)]
    n.poly(body, robe, 1.6, smooth=2); n.hatch([(400, 440), (404, 360), (420, 300), (452, 280), (446, 360), (450, 440)], robe_d, gap=3.5, ang=-1.0)
    for x0 in (430, 470, 510): n.line([(x0 + 10, 290), (x0, 360), (x0 + 4, 438)], robe_d, 1.0, smooth=3)
    n.limb((520, 278), (574, 318), 10, 8, robe); n.limb((574, 318), (640, 290), 8, 6, robe)               # the reaching arm
    n.limb((640, 290), (662, 282), 5.5, 5, skin); n.poly([(660, 262), (674, 262), (676, 292), (658, 292)], (170, 240, 200), 1.2)   # the vial
    n.line([(668, 292), (676, 300), (682, 262 + 60)], (190, 220, 255), 2.4, smooth=3)
    n.limb((470, 290), (500, 360), 9, 7, robe); n.limb((500, 360), (560, 400), 7, 5, robe); n.ell(566, 404, 6, 5, skin, 1.0)   # hand on the bench
    head(n, 520, 236, 18, 1, skin=skin, tilt=2)
    n.poly([(470, 224), (520, 206), (576, 206), (604, 224), (566, 222), (520, 224)], (28, 32, 46), 1.6, smooth=2)               # brim
    n.poly([(494, 214), (560, 212), (548, 160), (556, 100), (586, 46), (530, 110), (508, 168)], (36, 42, 58), 1.6, smooth=2)    # the hat's point, bent
    n.glow(536, 246, 46, (150, 130, 255), 0.55)
    # his shadow on the wall: his own outline, thrown up and to the left by the flask, near twice his size
    na = n.im.split()[3]; k = 1.85
    inv = (1 / k, 0, LX * SS * (1 - 1 / k), 0, 1 / k, LY * SS * (1 - 1 / k) - 30 * SS)
    shadow = na.transform(na.size, Image.AFFINE, inv, resample=Image.BILINEAR).filter(ImageFilter.GaussianBlur(5 * SS))
    shl = Layer("shadow", 0.02, "", paint=False)   # its own layer, so the film can make it breathe with the flask (SD paints it away anyway)
    sh = Image.new("RGBA", na.size, (8, 6, 12, 0)); sh.putalpha(shadow.point(lambda v: int(v * 0.9))); shl.im.alpha_composite(sh)
    # hanging herbs in the top corners only (kept off the hat): thorny, uneven
    for i, x in enumerate([20, 60, 96, 140, 880, 924, 970, 1010]):
        ln = 50 + (i * 37) % 80; fg.line([(x, -10), (x + 2, ln - 30)], (40, 30, 26), 1.4)
        fg.poly([(x - 10, ln - 34), (x - 4, ln - 20), (x - 14, ln), (x - 2, ln - 6), (x + 2, ln + 26 + (i % 3) * 12), (x + 6, ln - 4), (x + 16, ln + 4), (x + 8, ln - 22), (x + 12, ln - 34)],
                (34, 30, 28) if i % 3 else (24, 20, 24), 1.2)
    return [far, shl, mid, near, fg], "a dark cellar at night, sinister, malevolent, deep shadows, dramatic chiaroscuro lit from below by an eerie glow"

# ---------------------------------------------------------------- 5. the castle in the forest: revenge, adventure (triangles, a leading line)
def castle():
    far = Layer("sky", 0.0, "a deep navy night sky with stars, a huge pale full moon, and on a crag a towering gothic castle of sharp spires, "
                "its windows lit violet, a violet glow at the tallest spire, distant mountains")
    mid = Layer("forest", 0.35, "a vast dark forest of pointed fir trees filling the valleys, bands of mist, a pale winding road through the forest up to the castle")
    near_f = Layer("pines", 0.6, "dark pine trees on the near slope")
    near = Layer("him", 0.82, "a lone tall wizard seen from behind standing on a rock, wide pointed hat, long tattered dusty blue cloak blowing in the wind, "
                 "a gnarled staff with a faint pale blue crystal, moonlight rim light, heroic", True)
    fg = Layer("boughs", 1.3, "dark pine boughs framing the top left corner")
    far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (16, 22, 40)), (0.55, (46, 62, 88)), (0.75, (70, 88, 112)), (1, (40, 52, 70))])
    for i in range(90):
        r = random.Random(900 + i); x, y = r.uniform(0, W), r.uniform(0, 260); far.ell(x, y, 0.9, 0.9, (220, 226, 240), 0)
    mx, my = 760, 150
    far.glow(mx, my, 420, (150, 170, 200), 0.6); far.ell(mx, my, 78, 78, (226, 230, 232), 1.0, (160, 170, 186))
    for k, (x, y, r) in enumerate([(732, 130, 14), (782, 176, 10), (750, 184, 7)]): far.ell(x, y, r, r * 0.8, (206, 212, 218), 0)
    far.poly(ridge(330, 30, 61, waves=((2, 1), (5, 0.4))) + [(W + 20, H), (-20, H)], (52, 66, 88), 1.0)
    # the castle on its crag (right third): spires against the moon
    cx = 716
    crag = [(560, 330), (620, 300), (660, 262), (700, 250), (760, 252), (800, 270), (850, 306), (900, 340)]
    far.poly(crag + [(900, 400), (560, 400)], (30, 36, 52), 1.2)
    parts = [(640, 262, 30, 70, 24), (676, 252, 26, 120, 22), (716, 252, 34, 170, 30), (756, 254, 28, 110, 24), (790, 266, 30, 80, 22), (600, 290, 22, 44, 16)]
    for x, base, w_, h_, sp in parts:
        far.poly([(x - w_ / 2, base), (x - w_ / 2, base - h_), (x + w_ / 2, base - h_), (x + w_ / 2, base)], (26, 28, 44), 1.2)
        far.poly([(x - w_ / 2 - 4, base - h_), (x, base - h_ - sp * 2.2), (x + w_ / 2 + 4, base - h_)], (22, 24, 40), 1.2)
        for k in range(int(h_ // 34)):
            wy = base - 20 - k * 30; far.poly([(x - 3, wy), (x + 3, wy), (x + 3, wy - 9), (x, wy - 12), (x - 3, wy - 9)], (190, 120, 255), 0.6)
    far.poly([(660, 252), (780, 252), (780, 230), (660, 230)], (26, 28, 44), 1.0)
    far.glow(716, 252 - 170 - 66, 60, (170, 90, 255), 0.9); far.glow(716, 220, 160, (120, 60, 200), 0.35)
    # the forest: far valleys of pines, mist, the road up to the gate
    mid.grad([(-20, 360), (W + 20, 340), (W + 20, H), (-20, H)], [(0, (34, 50, 60)), (1, (20, 30, 38))], 340, H)
    for row, (y0, h_, c) in enumerate([(372, 34, (44, 62, 74)), (396, 40, (36, 52, 64)), (424, 46, (30, 44, 54))]):
        for i, x in enumerate(np.arange(-10, W + 20, 17 + row * 3)):
            r = random.Random(row * 1000 + i); yy = y0 + r.uniform(-6, 6) + 20 * math.sin(x / 140 + row)
            pine(mid, x, yy, h_ * r.uniform(0.8, 1.2), 9 + row * 2, c, lw=0.8, seed=i)
    road = [(250, 576), (330, 520), (430, 480), (520, 450), (600, 420), (640, 392), (690, 360), (716, 330), (722, 300)]
    mid.line(road, (120, 128, 140), 5, smooth=4)
    for y, a in [(380, 0.35), (430, 0.3)]:
        lm = Layer("_", 0, ""); lm.poly(ridge(y, 8, int(y)) + [(W + 20, y + 26), (-20, y + 26)], (170, 186, 204, int(255 * a)), 0, smooth=0); mid.im.alpha_composite(lm.im.filter(ImageFilter.GaussianBlur(10)))
    # the near slope of pines
    near_f.poly([(-20, 470), (200, 450), (420, 470), (640, 500), (W + 20, 480), (W + 20, H + 10), (-20, H + 10)], (16, 24, 30), 1.2, smooth=2)
    for i, x in enumerate(np.arange(380, W + 40, 34)):
        r = random.Random(7000 + i); pine(near_f, x, 490 + r.uniform(-10, 20), r.uniform(80, 130), 22, (18, 28, 34), lw=1.0, seed=i)
    # him on a rock, lower left third, from behind, hat and cloak and staff
    n = near; cloak = BLUE; cloak_d = BLUE_D
    n.poly([(120, 576), (150, 520), (210, 496), (300, 490), (380, 512), (420, 576)], (36, 40, 50), 1.6, smooth=2)
    n.hatch([(120, 576), (150, 520), (210, 500), (230, 576)], (24, 26, 34), gap=4)
    n.poly([(250, 500), (238, 470), (246, 400), (262, 350), (292, 336), (318, 352), (330, 400), (344, 446), (370, 470), (410, 478), (360, 490), (320, 496)], cloak, 1.6, smooth=2)
    n.hatch([(250, 500), (240, 470), (246, 400), (262, 352), (276, 420), (282, 496)], cloak_d, gap=3.5)
    for x0 in (270, 296, 320): n.line([(x0, 360), (x0 - 2, 430), (x0 + 6, 494)], cloak_d, 1.0, smooth=3)
    n.poly([(372, 470), (404, 476), (420, 486), (398, 482), (380, 490), (362, 482)], cloak, 1.2)                 # tattered tail
    n.limb((318, 360), (340, 400), 8, 7, cloak_d)                                                                  # staff arm
    n.line([(352, 300), (344, 400), (338, 498)], (60, 44, 34), 4.5, smooth=2)
    n.poly([(344, 300), (352, 284), (362, 298), (356, 306)], (80, 60, 44), 1.2); n.ell(353, 292, 6, 7, (190, 214, 236), 1.0)
    n.glow(353, 292, 40, (180, 210, 255), 0.7)
    n.ell(290, 330, 15, 14, HAIR, 1.4)
    n.poly([(238, 328), (290, 312), (346, 326), (296, 336)], (34, 42, 56), 1.6, smooth=2)                           # wide brim
    n.poly([(266, 322), (314, 320), (304, 270), (320, 226), (290, 262), (276, 296)], (38, 46, 60), 1.6, smooth=2)   # the bent point
    for i, x in enumerate(range(-30, 260, 26)):
        y = 30 + 60 * math.sin(i * 0.5) + i * 6
        fg.line([(x, -10), (x + 40, y)], (14, 18, 22), 3)
        for k in range(6): fg.line([(x + k * 7, -10 + k * (y + 10) / 6), (x + k * 7 + 14, -10 + k * (y + 10) / 6 + 22)], (14, 20, 24), 2)
    fg.poly([(-20, -20), (260, -20), (200, 20), (120, 60), (40, 120), (-20, 170)], (12, 16, 20), 1.2, smooth=2)
    return [far, mid, near_f, near, fg], "a moonlit night, epic adventure, revenge, sweeping vista, cool blue night with violet light"

SCENES = {"garden": garden, "bedside": bedside, "grave": grave, "workshop": workshop, "castle": castle}

STYLE = ("victorian storybook illustration, ink and watercolour painting, fine pen and ink linework, soft watercolour washes, golden age book "
         "illustration in the style of arthur rackham, painterly, balanced composition, highly detailed, masterpiece")
NEG = ("photo, photograph, 3d render, cgi, anime, manga, cartoon, text, letters, words, watermark, signature, logo, frame, border, blurry, lowres, "
       "jpeg artifacts, deformed, disfigured, bad anatomy, extra limbs, extra fingers, ugly face, distorted face, cropped, modern")
NO_PEOPLE = ", person, people, man, woman, figure, human"
CONTROL = "control_v11p_sd15_lineart_fp16.safetensors"

def passes(layers):
    """which layers each painting holds: one per layer, each with everything behind it; the last two layers (the
    figure and the frame-edge foreground) share the full painting, since the foreground is kept off the figure.
    Layers that aren't painted (a cast shadow) are left out of the paintings and used as drawn."""
    P = [i for i, L in enumerate(layers) if L.paint]; n = len(P)
    out = [P[:k + 1] for k in range(n - 2)] + [P]
    owner = {i: min(k, n - 2) for k, i in enumerate(P)}
    return out, owner

def compose(layers, idx):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 255)); ln = Image.new("L", (W, H), 0)
    for i in idx:
        a, b = layers[i].small(); im.alpha_composite(a)
        ln = ImageChops.multiply(ln, ImageChops.invert(a.split()[3].point(lambda v: 255 if v > 90 else 0)))   # what's in front hides the lines behind it
        ln = ImageChops.lighter(ln, b)
    return im.convert("RGB"), ln

def draw_src(name):
    layers, mood = SCENES[name]()
    full, lines = compose(layers, range(len(layers)))
    full.save(SRC / f"{name}.png"); lines.save(SRC / f"{name}-lines.png")
    for i, L in enumerate(layers): L.small()[0].save(SRC / f"{name}-{i}-{L.name}.png")
    return layers, mood

def texture(im, seed, k=10):
    """a little grain so img2img has something to paint from (flat fills stay flat)"""
    a = np.asarray(im, np.float32); rng = np.random.default_rng(seed)
    n = rng.normal(0, 1, (H // 4, W // 4, 1)); n = np.asarray(Image.fromarray(((n * 40) + 128).clip(0, 255).astype(np.uint8)[..., 0]).resize((W, H), Image.BICUBIC), np.float32)[..., None] - 128
    return Image.fromarray((a + n * k / 40).clip(0, 255).astype(np.uint8))

def paint_pass(name, k, src, lines, prompt, people, seed, denoise, strength, neg=""):
    sd.ART = RAW; sd.NEG = NEG + ("" if people else NO_PEOPLE) + (", " + neg if neg else ""); sd.LOOK = dict(style=STYLE, neg="")
    n1, n2 = f"story_{name}_{k}.png", f"story_{name}_{k}_lines.png"
    texture(src, seed + k).save(sd.COMFY_IN / n1); lines.convert("RGB").save(sd.COMFY_IN / n2)
    extra = {
        "10": {"class_type": "LoadImage", "inputs": {"image": n1}},
        "11": {"class_type": "VAEEncode", "inputs": {"pixels": ["10", 0], "vae": ["6", 0]}},
        "12": {"class_type": "LoadImage", "inputs": {"image": n2}},
        "13": {"class_type": "ControlNetLoader", "inputs": {"control_net_name": CONTROL}},
        "14": {"class_type": "ControlNetApplyAdvanced", "inputs": {"positive": ["2", 0], "negative": ["3", 0], "control_net": ["13", 0], "image": ["12", 0],
               "strength": strength, "start_percent": 0.0, "end_percent": 0.85, "vae": ["6", 0]}},
    }
    wf = sd.base(prompt, seed, ["11", 0], denoise, extra)
    wf["7"]["inputs"]["positive"] = ["14", 0]; wf["7"]["inputs"]["negative"] = ["14", 1]
    wf["7"]["inputs"]["steps"] = 30
    out = sd.run(wf).resize((W, H), Image.LANCZOS)
    out.save(RAW / f"{name}-{k}-{seed}.png"); out.save(RAW / f"{name}-{k}.png")
    return out

def grade(p, src, keep=0.45):
    """SD's light and texture, but pulled back toward the drawing's colours (the colour script is the point)"""
    a = np.asarray(p.convert("YCbCr"), np.float32); b = np.asarray(src.filter(ImageFilter.GaussianBlur(3)).convert("YCbCr"), np.float32)
    out = a.copy(); out[..., 1:] = a[..., 1:] * (1 - keep) + b[..., 1:] * keep
    out[..., 0] = a[..., 0] * 0.85 + b[..., 0] * 0.15
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), "YCbCr").convert("RGB")

def cut(name, layers):
    groups, owner = passes(layers)
    meta = []; d = OUT / name; d.mkdir(exist_ok=True)
    for i, L in enumerate(layers):
        im, _ = L.small(); a = im.split()[3]
        if not L.paint: p = im.convert("RGB")
        else:
            k = owner[i]; p = Image.open(RAW / f"{name}-{k}.png").convert("RGB")
            src, _ = compose(layers, groups[k]); p = grade(p, src)
        if i == 0: a = Image.new("L", (W, H), 255)
        elif not L.paint: pass
        else: a = a.point(lambda v: 255 if v > 60 else 0).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.1))
        meta_extra = {"live": "shadow", "light": [683, 372]} if L.name == "shadow" else {}
        out = p.convert("RGBA")
        if hasattr(L, "dec"):
            dec = L.dec.small()[0].filter(ImageFilter.GaussianBlur(0.9)); dec.putalpha(dec.split()[3].point(lambda v: int(v * 0.82))); out.alpha_composite(dec)
        out.putalpha(a)
        bb = a.getbbox() or (0, 0, 1, 1); f = f"{i}-{L.name}.webp"
        out.crop(bb).save(d / f, quality=90, method=6)
        meta.append({"name": L.name, "depth": L.depth, "file": f"{name}/{f}", "x": bb[0], "y": bb[1], "w": bb[2] - bb[0], "h": bb[3] - bb[1], **meta_extra})
    full = Image.new("RGBA", (W, H))
    for m in meta: full.alpha_composite(Image.open(OUT / m["file"]).convert("RGBA"), (m["x"], m["y"]))
    full.convert("RGB").save(OUT / f"{name}-preview.jpg", quality=90)
    idx = OUT / "story.json"; allm = json.loads(idx.read_text()) if idx.exists() else {}
    allm[name] = {"w": W, "h": H, "layers": meta}; idx.write_text(json.dumps(allm, indent=1))
    return meta

DENOISE = {"garden": 0.62, "bedside": 0.6, "grave": 0.6, "workshop": 0.6, "castle": 0.6}

if __name__ == "__main__":
    import sd_story_more; SCENES.update(sd_story_more.scenes(sys.modules[__name__]))   # the chapters' panels (docs/STORY.md)
    args = sys.argv[1:]; cmd = args[0] if args else "src"
    seed = next((int(a[5:]) for a in args if a.startswith("seed=")), 4242)
    names = [a for a in args[1:] if a in SCENES] or list(SCENES)
    for name in names:
        layers, mood = draw_src(name)
        print(name, "source drawn", flush=True)
        if cmd == "paint":
            groups, _ = passes(layers)
            for k, idx in enumerate(groups):
                src, lines = compose(layers, idx)   # (unpainted layers aren't in any group)
                people = any(layers[i].people for i in idx)
                prompt = mood + ", " + ", ".join(layers[i].desc for i in reversed(idx))
                import time; t = time.time()
                neg = ", ".join(layers[i].neg for i in idx if layers[i].neg and len(idx) == 1)   # (only the backdrop's own pass: later passes do contain a bed)
                paint_pass(name, k, src, lines, prompt, people, seed, DENOISE.get(name, 0.6) + (0.04 if k < len(groups) - 1 else 0), 0.85, neg)
                print(f"  pass {k + 1}/{len(groups)} ({time.time() - t:.0f}s)", flush=True)
        if cmd in ("paint", "cut"): cut(name, layers); print("  cut ->", OUT / name, flush=True)
