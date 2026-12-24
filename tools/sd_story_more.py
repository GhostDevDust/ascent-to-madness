"""The story's chapters (docs/STORY.md): the panels that give the backstory back as you climb, drawn the way the opening's
are (tools/sd_story.py: depth layers drawn in code, then painted by Stable Diffusion held to their own line art). Each
scene returns (layers, mood). Positions match the live touches in shared/story-cut.js (lanterns, candles, the violet
light, the eyes of the dead).

  scenes(sd_story_module) -> {name: fn}     (sd_story.py adds these to its SCENES: python tools/sd_story.py src door ...)
"""
import math, random


def scenes(S):
    Layer, head, his_hair, face_marks, flower, pine, blob, ridge, mix, shade = S.Layer, S.head, S.his_hair, S.face_marks, S.flower, S.pine, S.blob, S.ridge, S.mix, S.shade
    W, H, INK = S.W, S.H, S.INK
    BLUE, BLUE_L, BLUE_D, ROSE, ROSE_L, PINK, VIOLET, SKIN, HAIR, HAIR_W = S.BLUE, S.BLUE_L, S.BLUE_D, S.ROSE, S.ROSE_L, S.PINK, S.VIOLET, S.SKIN, S.HAIR, S.HAIR_W
    ROBE_M, TRIM, GREY, OLD = (42, 38, 52), (118, 72, 176), (204, 202, 206), (214, 192, 180)   # Morvane: a dark robe with violet trim, grey hair and beard, an old face
    PALE = (226, 212, 206)

    # ---------------------------------------------------------------- the people
    def robe(L, x, y, h, w, col, lean=0.0, flare=1.0, folds=True):
        """a standing robed body, hem at y, shoulders at y - 0.78 h; returns the neck and the two shoulders (left, right)"""
        sh = y - h * 0.78; nx = x + lean * h * 0.15
        pts = [(x - w * 0.55 * flare, y), (x - w * 0.44, y - h * 0.36), (nx - w * 0.32, sh + h * 0.05), (nx - w * 0.12, sh - h * 0.01), (nx + w * 0.12, sh - h * 0.01), (nx + w * 0.32, sh + h * 0.05), (x + w * 0.44, y - h * 0.36), (x + w * 0.55 * flare, y)]
        L.poly(pts, col, 1.5, smooth=2); dk = shade(col, 0.68)
        L.hatch([pts[0], pts[1], pts[2], (nx - w * 0.05, sh + h * 0.1), (x - w * 0.1, y)], dk, gap=4)
        if folds:
            for k in (-0.22, 0.04, 0.28): L.line([(nx + w * k * 0.6, sh + h * 0.12), (x + w * k * 1.1, y - 3)], dk, 1.0)
        return (nx, sh - h * 0.01), (nx - w * 0.3, sh + h * 0.05), (nx + w * 0.3, sh + h * 0.05)

    def morvane_head(L, cx, cy, r, f=1, hood=True, look="kind", lit=None):
        """an old man in three-quarter view: long grey hair and beard, under a dark hood (look: kind | grim)"""
        if hood: L.poly([(cx - f * r * 1.25, cy + r * 1.3), (cx - f * r * 1.35, cy - r * 0.3), (cx - f * r * 0.7, cy - r * 1.35), (cx + f * r * 0.4, cy - r * 1.45), (cx + f * r * 1.15, cy - r * 0.6), (cx + f * r * 1.05, cy + r * 0.2), (cx + f * r * 0.7, cy - r * 0.6), (cx - f * r * 0.2, cy - r * 0.95), (cx - f * r * 0.75, cy - r * 0.2), (cx - f * r * 0.6, cy + r * 1.1)], ROBE_M, 1.4, smooth=2)
        L.ell(cx, cy, r * 0.8, r, OLD, 1.3)
        L.poly([(cx + f * r * 0.74, cy - r * 0.12), (cx + f * r * 0.98, cy + r * 0.26), (cx + f * r * 0.72, cy + r * 0.32)], OLD, 1.1)                      # nose
        L.poly([(cx - f * r * 0.7, cy - r * 0.55), (cx - f * r * 0.95, cy + r * 0.6), (cx - f * r * 0.7, cy + r * 1.3), (cx - f * r * 0.45, cy + r * 0.2), (cx - f * r * 0.4, cy - r * 0.5)], GREY, 1.0, smooth=2)  # hair at the side
        L.poly([(cx - f * r * 0.45, cy + r * 0.25), (cx + f * r * 0.85, cy + r * 0.3), (cx + f * r * 0.7, cy + r * 1.3), (cx + f * r * 0.25, cy + r * 2.3), (cx - f * r * 0.05, cy + r * 2.4), (cx - f * r * 0.35, cy + r * 1.3)], GREY, 1.2, smooth=3)  # the beard
        for k in range(4): L.line([(cx + f * r * (-0.2 + k * 0.25), cy + r * 0.6), (cx + f * r * (-0.05 + k * 0.18), cy + r * 1.9)], (160, 158, 164), 0.8, lines=False)
        L.line([(cx + f * r * 0.22, cy - r * 0.3), (cx + f * r * 0.66, cy - r * 0.36 + (r * 0.1 if look == "grim" else 0))], (120, 118, 122), max(1, r * 0.1))   # brow
        if look == "grim": L.ell(cx + f * r * 0.44, cy - r * 0.08, r * 0.1, r * 0.08, lit or (200, 140, 255), 0)
        else: L.line([(cx + f * r * 0.32, cy - r * 0.06), (cx + f * r * 0.56, cy - r * 0.04)], INK, 1.1); L.line([(cx + f * r * 0.3, cy + r * 0.06), (cx + f * r * 0.5, cy + r * 0.12)], (150, 120, 110), 0.7, lines=False)

    def morvane_standing(L, x, y, s, f=1, lantern=True, satchel=True, raise_=0.0):
        """tall, hooded, a lantern held out in his near hand (raise_ lifts it), a healer's satchel at his hip"""
        neck, shl, shr = robe(L, x, y, 300 * s, 120 * s, ROBE_M, lean=0.04 * f)
        shn = shr if f > 0 else shl; shf = shl if f > 0 else shr
        L.poly([(neck[0] - 30 * s, neck[1] + 8 * s), (neck[0] + 30 * s, neck[1] + 8 * s), (neck[0] + 22 * s, neck[1] + 40 * s), (neck[0] - 22 * s, neck[1] + 40 * s)], TRIM, 1.2)   # the violet-trimmed mantle at his throat
        L.line([(x - 58 * s, y - 4), (x - 50 * s, y - 120 * s)], TRIM, 3 * s); L.line([(x + 58 * s, y - 4), (x + 50 * s, y - 120 * s)], TRIM, 3 * s)    # trim down the robe's edges
        if satchel:
            sx = x - f * 34 * s; L.line([(shf[0], shf[1]), (sx + f * 10 * s, y - 120 * s)], (90, 62, 40), 3 * s)
            L.poly([(sx - 24 * s, y - 130 * s), (sx + 24 * s, y - 130 * s), (sx + 26 * s, y - 84 * s), (sx - 26 * s, y - 84 * s)], (110, 76, 48), 1.3); L.poly([(sx - 24 * s, y - 130 * s), (sx + 24 * s, y - 130 * s), (sx + 20 * s, y - 112 * s), (sx - 20 * s, y - 112 * s)], (130, 92, 60), 1.0)
            L.ell(sx, y - 114 * s, 4 * s, 4 * s, (210, 190, 120), 0.8)
        el = (shn[0] + f * 24 * s, shn[1] + (70 - raise_ * 60) * s); hand = (el[0] + f * 30 * s, el[1] + (40 - raise_ * 110) * s)
        L.limb(shn, el, 16 * s, 14 * s, ROBE_M); L.limb(el, hand, 14 * s, 12 * s, ROBE_M); L.ell(hand[0], hand[1], 9 * s, 8 * s, OLD, 1.0)
        if lantern:
            lx, ly = hand[0] + f * 2 * s, hand[1] + 30 * s
            L.line([hand, (lx, ly - 16 * s)], INK, 1.6)
            L.poly([(lx - 13 * s, ly - 16 * s), (lx + 13 * s, ly - 16 * s), (lx + 15 * s, ly + 18 * s), (lx - 15 * s, ly + 18 * s)], (255, 226, 160), 1.6)
            L.poly([(lx - 16 * s, ly - 22 * s), (lx + 16 * s, ly - 22 * s), (lx + 12 * s, ly - 16 * s), (lx - 12 * s, ly - 16 * s)], (60, 50, 40), 1.2); L.glow(lx, ly, 70 * s, (255, 214, 150), 0.6)
        morvane_head(L, neck[0] + f * 4 * s, neck[1] - 30 * s, 26 * s, f)
        return hand

    def hero_body(L, x, y, s, f=1, col=None, hat=False, pose="stand"):
        """the hero (dusty blue, black hair): stand | knock (fist raised) | point (staff up, accusing). Returns the head centre."""
        col = col or mix(BLUE, (110, 116, 126), 0.25)
        neck, shl, shr = robe(L, x, y, 240 * s, 96 * s, col, lean=(0.12 if pose != "stand" else 0) * f)
        shn = shr if f > 0 else shl; shf = shl if f > 0 else shr
        if pose == "knock":   # his near fist up against the gate, his far arm hanging
            el = (shn[0] + f * 40 * s, shn[1] - 6 * s); hand = (el[0] + f * 16 * s, el[1] - 50 * s)
        elif pose == "point":  # the staff raised at the man on the hill
            el = (shn[0] + f * 46 * s, shn[1] - 16 * s); hand = (el[0] + f * 40 * s, el[1] - 30 * s)
        else: el = (shn[0] + f * 8 * s, shn[1] + 60 * s); hand = (el[0] + f * 4 * s, el[1] + 54 * s)
        L.limb(shf, (shf[0] - f * 6 * s, shf[1] + 64 * s), 13 * s, 11 * s, col); L.limb((shf[0] - f * 6 * s, shf[1] + 64 * s), (shf[0] - f * 2 * s, shf[1] + 116 * s), 11 * s, 9 * s, col)
        L.limb(shn, el, 13 * s, 11 * s, col); L.limb(el, hand, 11 * s, 9 * s, col); L.ell(hand[0], hand[1], 8 * s, 8 * s, SKIN, 1.0)
        if pose == "point":   # his staff, the crystal at its head (lit blue by the film)
            top = (hand[0] + f * 30 * s, hand[1] - 70 * s); bot = (hand[0] - f * 36 * s, hand[1] + 84 * s)
            L.line([bot, top], (92, 70, 52), 5 * s); L.ell(top[0], top[1], 10 * s, 14 * s, (170, 200, 240), 1.2); L.glow(top[0], top[1], 50 * s, (140, 180, 240), 0.7)
        hx, hy = neck[0] + f * 3 * s, neck[1] - 26 * s
        L.limb((neck[0], neck[1] + 4 * s), (hx, hy + 18 * s), 9 * s, 9 * s, SKIN, 1.0)
        head(L, hx, hy, 24 * s, f)
        if hat:
            L.poly([(hx - 46 * s, hy - 14 * s), (hx + 46 * s, hy - 16 * s), (hx + 30 * s, hy - 24 * s), (hx - 30 * s, hy - 22 * s)], (34, 40, 56), 1.4)
            L.poly([(hx - 26 * s, hy - 22 * s), (hx + 26 * s, hy - 24 * s), (hx + 6 * s, hy - 90 * s), (hx - 4 * s, hy - 96 * s)], (40, 46, 62), 1.4, smooth=2)
        return hx, hy

    def bed_and_her(L, x0, top, x1, bottom, face, asleep=True, quilt=(176, 140, 146), sitting=False):
        """a wooden bed (headboard at x0's side), her lying in it with her face at `face`; sitting: propped up on the pillows"""
        L.poly([(x0, top - 20), (x0 + 14, top - 40), (x0 + 120, top - 40), (x0 + 134, top - 20), (x0 + 134, bottom), (x0, bottom)], (88, 56, 44), 1.6)
        L.poly([(x0, top + 80), (x1, top + 80), (x1, bottom), (x0, bottom)], (80, 52, 40), 1.5)
        fx, fy = face
        L.poly([(fx - 70, fy + 30), (fx - 60, fy - 30), (fx + 40, fy - 40), (fx + 70, fy + 10), (fx + 30, fy + 40)], (238, 234, 226), 1.4, smooth=2)      # pillow
        L.poly([(fx - 44, fy + 10), (fx - 40, fy - 26), (fx - 8, fy - 40), (fx + 26, fy - 32), (fx + 40, fy - 6), (fx + 20, fy - 16), (fx - 20, fy - 14), (fx - 30, fy + 18)], HAIR_W, 1.2, smooth=2)   # her hair
        L.ell(fx, fy, 22, 25, PALE, 1.3)
        if asleep:
            for ex in (fx - 9, fx + 10): L.line([(ex - 6, fy - 2), (ex + 6, fy - 1)], INK, 1.2)
        else:
            for ex in (fx - 9, fx + 10): L.ell(ex, fy - 2, 2.2, 2.6, (40, 30, 30), 0)
            L.line([(fx - 7, fy + 12), (fx + 7, fy + 11)], (170, 100, 100), 1.2)                                               # a smile, just
        qy = fy + (44 if sitting else 34)
        q = [(fx - 90, bottom + 10), (fx - 80, qy + 30), (fx - 10, qy), (x1 - 20, qy + 6), (x1 + 10, bottom + 10)]
        L.poly(q, quilt, 1.5, smooth=2); L.hatch(q, shade(quilt, 0.86), gap=7, ang=0.4, w=0.7)
        L.poly([(fx - 60, qy + 14), (x1 - 30, qy + 10), (x1 - 30, qy + 26), (fx - 50, qy + 30)], (232, 226, 214), 1.0, smooth=2)

    def room_wall(L, col=(86, 76, 90), col2=(112, 100, 112), paper=(100, 88, 102)):
        L.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, col), (0.7, col2), (1, shade(col, 0.82))])
        for k in range(-12, 24):
            L.line([(k * 64 - 300, -10), (k * 64 + 300, H + 10)], paper, 0.9, lines=False); L.line([(k * 64 + 300, -10), (k * 64 - 300, H + 10)], paper, 0.9, lines=False)

    def candle(L, x, y, h=44):
        L.poly([(x - 7, y), (x + 7, y), (x + 7, y - h), (x - 7, y - h)], (236, 226, 200), 1.1); L.poly([(x - 16, y), (x + 16, y), (x + 12, y + 8), (x - 12, y + 8)], (150, 120, 70), 1.0)
        L.glow(x, y - h - 12, 90, (255, 196, 120), 0.85); L.ell(x, y - h - 12, 4.5, 8, (255, 230, 160), 0.6, (200, 140, 60))

    def teacup(L, x, y, s=1.0, tipped=False, full=True):
        if tipped:
            L.poly([(x - 18 * s, y), (x + 14 * s, y - 14 * s), (x + 22 * s, y + 4 * s), (x - 8 * s, y + 14 * s)], (236, 232, 224), 1.2)
            L.poly([(x + 18 * s, y + 6 * s), (x + 80 * s, y + 18 * s), (x + 110 * s, y + 12 * s), (x + 60 * s, y + 4 * s)], (70, 120, 70), 1.0, smooth=2)   # spilled: green
            return
        L.ell(x, y + 8 * s, 30 * s, 7 * s, (226, 222, 214), 1.1)                                                                   # saucer
        L.poly([(x - 20 * s, y - 16 * s), (x + 20 * s, y - 16 * s), (x + 15 * s, y + 6 * s), (x - 15 * s, y + 6 * s)], (238, 234, 226), 1.2)
        L.line([(x + 20 * s, y - 10 * s), (x + 28 * s, y - 6 * s), (x + 22 * s, y + 1 * s)], INK, 1.2)
        if full: L.ell(x, y - 16 * s, 19 * s, 4 * s, (60, 100, 66), 0.8)

    def foxglove(L, x, y, h, s=1.0):
        """a spike of foxglove: purple-pink bells hanging down one side of a stem"""
        L.line([(x, y), (x + 4 * s, y - h)], (80, 110, 70), 2.2 * s)
        for k in range(6):
            yy = y - h * (0.25 + k * 0.12); L.poly([(x + 2, yy), (x + 16 * s, yy + 4 * s), (x + 18 * s, yy + 14 * s), (x + 8 * s, yy + 16 * s)], (176, 90, 150), 1.0)
        L.poly([(x - 10 * s, y - 6), (x - 30 * s, y - 30 * s), (x - 4 * s, y - 20 * s)], (70, 110, 70), 1.0)

    BONE, SOCKET = (206, 200, 186), (22, 26, 44)
    def skull(L, x, y, r, f=1, gape=0.0):
        """a skull, three-quarter: cranium, cheekbone, deep sockets, the nose's hole, a jaw (gape opens it), teeth"""
        L.poly([(x - r * 0.9, y + r * 0.1), (x - r * 0.95, y - r * 0.55), (x - r * 0.4, y - r), (x + r * 0.45, y - r * 0.95), (x + r * 0.95, y - r * 0.45), (x + r * 0.9, y + r * 0.15),
                (x + r * 0.6, y + r * 0.45), (x - r * 0.55, y + r * 0.45)], BONE, 1.4, smooth=2)
        for ex in (-0.38, 0.36): L.ell(x + ex * r * f, y - r * 0.05, r * 0.28, r * 0.24, SOCKET, 1.2)
        L.poly([(x + 0.02 * r * f, y + r * 0.12), (x - 0.1 * r * f, y + r * 0.34), (x + 0.12 * r * f, y + r * 0.34)], SOCKET, 1.0)
        jy = y + r * (0.5 + gape)
        L.poly([(x - r * 0.55, y + r * 0.42), (x + r * 0.6, y + r * 0.42), (x + r * 0.5, jy + r * 0.3), (x - r * 0.45, jy + r * 0.3)], BONE, 1.3, smooth=1)
        for k in range(6): L.line([(x - r * 0.4 + k * r * 0.16, y + r * 0.42), (x - r * 0.4 + k * r * 0.16, y + r * 0.56)], (120, 112, 100), 1.0)
    def ribcage(L, x, y, w, h):
        """a spine, a breastbone and curved ribs, as bone"""
        L.line([(x, y - 10), (x, y + h)], BONE, 9)
        L.poly([(x - 6, y), (x + 6, y), (x + 5, y + h * 0.55), (x - 5, y + h * 0.55)], BONE, 1.2)
        for k in range(6):
            yy = y + k * h / 7; ww = w * (0.55 + 0.45 * math.sin(math.pi * (k + 1) / 8))
            for sgn in (-1, 1): L.line([(x + sgn * 6, yy), (x + sgn * ww * 0.8, yy + h * 0.04), (x + sgn * ww, yy + h * 0.14)], BONE, 4.5, smooth=3)
    def armbones(L, a, b, c, w=7):
        L.line([a, b], BONE, w); L.line([b, c], BONE, w * 0.8); L.ell(b[0], b[1], w * 0.8, w * 0.8, BONE, 1.0)
        for k in range(4): L.line([c, (c[0] + (k - 1.5) * w * 0.7, c[1] - w * 3)], BONE, w * 0.4)

    # ================================================================= The Stranger
    def door():
        far = Layer("sky", 0.0, "a dusk sky in autumn, amber and rose fading into a cold slate blue, low autumn hills, a few bare trees")
        mid = Layer("oak", 0.45, "a huge old oak tree with autumn leaves, a round wooden door in its trunk standing open with warm golden firelight spilling out, "
                    "a round glowing window above it, a garden path of stones curving up to the door, fallen leaves")
        near = Layer("figures", 0.8, "a tall old man in a dark hooded travelling cloak trimmed with violet, a long grey beard, a leather healer's satchel at his hip, "
                     "holding up a lantern, standing on the path facing the door; in the bright doorway a young black-haired man in dusty blue blocks the way, "
                     "one hand on the door frame", True)
        fg = Layer("fern", 1.25, "dark bracken and autumn ferns in the foreground corners")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (70, 82, 110)), (0.45, (190, 130, 110)), (0.62, (226, 170, 120)), (1, (120, 96, 90))])
        far.poly(ridge(330, 14, 61) + [(W + 20, H), (-20, H)], (96, 84, 86), 1.0)
        for x in (90, 160, 930): far.line([(x, 336), (x + 4, 270)], (60, 50, 50), 3); far.line([(x + 2, 290), (x + 26, 262)], (60, 50, 50), 2); far.line([(x + 2, 300), (x - 20, 276)], (60, 50, 50), 2)
        # the oak on the right third: trunk, its crown in autumn, the round door open (warm), the round window
        mid.cluster([blob(x, y, r * 1.1, r * 0.8, x + y, 12, 0.1) for x, y, r in [(560, 80, 110), (700, 40, 140), (860, 70, 120), (960, 120, 90), (640, 150, 90), (800, 150, 100)]], (150, 96, 50), 1.4)
        for i in range(40):
            r_ = random.Random(i); x, y = r_.uniform(470, 1030), r_.uniform(0, 200); mid.ell(x, y, r_.uniform(6, 14), r_.uniform(4, 9), [(176, 110, 54), (196, 140, 70), (130, 80, 46)][i % 3], 0.6)
        trunk = [(590, 470), (612, 400), (606, 200), (640, 150), (800, 150), (840, 210), (830, 400), (860, 470)]
        mid.poly(trunk, (92, 72, 58), 1.6, smooth=2); mid.hatch(trunk, (70, 54, 44), gap=5)
        mid.ell(712, 350, 66, 92, (255, 206, 130), 1.6); mid.glow(712, 340, 170, (255, 190, 110), 0.8)                  # the open doorway: firelight
        mid.poly([(756, 270), (790, 262), (800, 440), (764, 440)], (120, 86, 56), 1.4)                                    # the door, swung open
        mid.ell(842, 232, 30, 30, (255, 210, 140), 1.6); mid.line([(812, 232), (872, 232)], (70, 52, 40), 3); mid.line([(842, 202), (842, 262)], (70, 52, 40), 3)
        mid.grad([(-20, 470), (W + 20, 456), (W + 20, H), (-20, H)], [(0, (92, 80, 60)), (1, (60, 52, 44))], 456, H, w=1.2)
        for i, (x, y) in enumerate([(640, 470), (590, 492), (520, 512), (440, 532), (350, 556)]): mid.ell(x, y, 30 - i * 2, 10, (130, 120, 108), 1.0)   # stepping stones
        # Morvane on the path (left of the door), the lantern held toward the door; the hero in the doorway
        morvane_standing(near, 470, 548, 0.95, f=1, raise_=0.25)
        near.poly([(690, 444), (686, 300), (700, 270), (728, 266), (742, 300), (740, 444)], mix(BLUE, (70, 76, 90), 0.5), 1.4, smooth=2)   # him, a dark shape against the firelight
        near.limb((734, 300), (770, 290), 8, 7, mix(BLUE, (70, 76, 90), 0.5)); near.ell(774, 290, 6, 6, SKIN, 1.0)                       # his hand on the frame
        near.ell(712, 250, 18, 21, (70, 60, 60), 1.3); his_hair(near, 712, 250, 18, -1, ear=False)
        for i in range(26):
            r_ = random.Random(80 + i); x = r_.choice([r_.uniform(-20, 160), r_.uniform(880, 1040)]); h_ = r_.uniform(40, 110); lean = r_.uniform(-24, 24)
            fg.poly([(x - 4, 590), (x + lean * 0.5 - 6, 576 - h_ * 0.6), (x + lean, 576 - h_), (x + lean * 0.5 + 6, 576 - h_ * 0.5), (x + 4, 590)], (70, 52, 36) if i % 2 else (90, 66, 40), 1.0)
        return [far, mid, near, fg], "autumn dusk, warm firelight against the cold blue evening, long shadows, unease"

    def lantern():
        far = Layer("dusk", 0.0, "a deep blue night falling over a dark pine forest, the first stars, far away on a ridge the tiny silhouette of a castle with a violet light", neg="person, figure, face")
        mid = Layer("path", 0.45, "a garden fence and gate, a pale path winding down from the garden into the dark pine forest, "
                    "far down the path a tiny figure in a dark cloak walking away carrying a small lantern")
        near = Layer("her", 0.8, "a round cottage window glowing with warm candlelight, inside it a pale young woman with brown hair pinned up, "
                     "in a dusty rose shawl, her hand pressed to the glass, watching sadly out into the night", True)
        fg = Layer("ivy", 1.25, "dark ivy leaves trailing over the top left corner")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (22, 28, 52)), (0.55, (50, 58, 92)), (1, (36, 40, 60))])
        for i in range(60): r_ = random.Random(i); far.ell(r_.uniform(0, W), r_.uniform(0, 220), 1.2, 1.2, (230, 230, 240), 0, lines=False)
        far.poly(ridge(220, 20, 71) + [(W + 20, 330), (-20, 330)], (30, 34, 56), 0.9)
        cx = 904; far.poly([(cx - 14, 214), (cx - 14, 196), (cx - 8, 196), (cx - 4, 176), (cx, 196), (cx + 6, 186), (cx + 10, 150), (cx + 14, 186), (cx + 18, 196), (cx + 22, 214)], (24, 24, 40), 0.9)
        for k in range(14): pine(far, 420 + k * 46, 340, 120 + (k % 3) * 30, 34, (22, 30, 38), seed=k)
        mid.grad([(-20, 300), (W + 20, 290), (W + 20, H), (-20, H)], [(0, (46, 56, 58)), (1, (28, 34, 36))], 290, H, w=1.0)
        path = [(470, H + 10), (560, 420), (610, 360), (650, 316), (672, 300), (680, 302), (640, 340), (600, 410), (560, H + 10)]
        mid.poly(path, (120, 118, 110), 1.2, smooth=2)
        for x in range(380, 1040, 46): mid.line([(x, 452), (x + 2, 398)], (70, 60, 50), 4); mid.line([(x - 23, 414), (x + 23, 410)], (70, 60, 50), 3)   # the fence
        mid.poly([(642, 318), (648, 296), (654, 296), (658, 318)], (30, 28, 36), 1.0); mid.ell(650, 292, 4, 4, (30, 28, 36), 0.8)                         # him, small, going
        for k in range(10): pine(mid, 700 + k * 40, 330, 110 + (k % 4) * 30, 30, (18, 26, 30), seed=20 + k)
        # the round window on the left third: thick frame, warm inside, her at the glass
        n = near
        n.ell(210, 290, 168, 168, (76, 58, 44), 1.8); n.ell(210, 290, 144, 144, (120, 84, 56), 1.4)
        n.grad([(210 + math.cos(a) * 144, 290 + math.sin(a) * 144) for a in [i / 48 * math.tau for i in range(48)]], [(0, (150, 96, 60)), (1, (90, 56, 40))], 146, 434)   # (round, like its frame)
        n.glow(160, 330, 200, (255, 180, 100), 0.55)
        n.poly([(150, 470), (152, 380), (176, 340), (240, 330), (282, 350), (300, 400), (300, 470)], ROSE, 1.4, smooth=2)       # her shoulders in the rose shawl
        n.limb((280, 360), (300, 300), 10, 8, ROSE); n.poly([(292, 262), (316, 262), (320, 300), (296, 304)], PALE, 1.2, smooth=2)   # her hand on the glass
        head(n, 236, 290, 30, 1, hair=HAIR_W, skin=PALE, hairstyle="bun")
        n.decal(lambda L: face_marks(L, 236, 290, 30, 1, worried=True))
        n.line([(66, 290), (354, 290)], (60, 44, 34), 4); n.line([(210, 146), (210, 434)], (60, 44, 34), 4)                       # the window's cross
        n.poly([(66, 290), (354, 290), (354, 296), (66, 296)], (200, 220, 240, 50), 0)
        for i in range(30):
            r_ = random.Random(140 + i); x, y = r_.uniform(-20, 300), r_.uniform(-20, 140) if i % 3 else r_.uniform(-20, 330) * (1 if x < 60 else 0.3)
            fg.poly(blob(x, y, r_.uniform(10, 18), r_.uniform(8, 13), i, 7, 0.2), (30, 46, 34) if i % 2 else (40, 58, 40), 1.0)
        return [far, mid, near, fg], "nightfall, a deep blue dusk, loneliness, warm candlelight in the dark, sorrow"

    # ================================================================= Remedies
    def remedies():
        far = Layer("room", 0.0, "a cosy cottage workroom with wooden beams, shelves of jars and bottles, bundles of herbs drying, a small leaded window with soft afternoon light",
                    neg="person, woman, girl, bed, sleeping figure, ghost, face")
        mid = Layer("bench", 0.42, "a wooden workbench: tall stems of foxglove with purple bells, sprigs of black nightshade berries, curls of willow bark, a brass scale, "
                    "a mortar and pestle, an open herbal book, a white china teacup on a saucer, a lit candle")
        near = Layer("him", 0.75, "a tired young black-haired man with short hair in a dusty blue linen shirt with rolled sleeves, a dark waistcoat and brown trousers, "
                     "sitting on a stool at the bench, carefully pouring a spoonful of dark green tincture into the teacup, gentle, careful", True)
        fg = Layer("herbs", 1.25, "bundles of dried herbs hanging in the top corners")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (120, 96, 74)), (0.6, (150, 120, 90)), (1, (100, 78, 60))])
        for x in (0, 260, 520, 780, 1040): far.poly([(x - 12, 0), (x + 12, 0), (x + 12, H), (x - 12, H)], (92, 66, 46), 1.2)
        far.poly([(60, 70), (330, 70), (330, 250), (60, 250)], (220, 214, 190), 1.6); far.glow(200, 160, 260, (255, 240, 200), 0.7)    # the window
        far.line([(195, 70), (195, 250)], (90, 70, 50), 3); far.line([(60, 160), (330, 160)], (90, 70, 50), 3)
        for sy in (120, 210):
            far.poly([(620, sy), (1000, sy), (1000, sy + 10), (620, sy)], (92, 66, 46), 1.2)
            for i, x in enumerate(range(634, 990, 30)):
                h_ = 22 + (i * 11) % 26; c = [(110, 140, 120), (150, 120, 80), (100, 110, 140), (160, 150, 100)][i % 4]
                far.poly([(x, sy), (x + 18, sy), (x + 14, sy - h_ + 8), (x + 12, sy - h_), (x + 6, sy - h_), (x + 4, sy - h_ + 8)], c, 1.0)
        mid.poly([(-20, 430), (W + 20, 420), (W + 20, H + 10), (-20, H + 10)], (110, 80, 56), 1.6); mid.hatch([(-20, 440), (W + 20, 430), (W + 20, 446), (-20, 456)], (86, 62, 44), gap=4)
        for k, x in enumerate((380, 420, 460)): foxglove(mid, x, 430, 170 - k * 14)
        for k in range(7): mid.ell(250 + (k % 3) * 10, 410 - k * 4, 6, 6, (30, 26, 34), 0.9)                                         # nightshade berries
        mid.line([(236, 420), (276, 390)], (70, 100, 60), 1.5)
        for k in range(3): mid.poly([(520 + k * 14, 424), (560 + k * 14, 420), (556 + k * 14, 414), (518 + k * 14, 418)], (150, 110, 80), 0.9)   # willow bark
        mid.poly([(140, 428), (260, 424), (262, 440), (140, 444)], (220, 206, 170), 1.2); mid.line([(200, 424), (201, 440)], INK, 1.0)   # the herbal, open
        teacup(mid, 560, 404, 1.0)
        candle(mid, 330, 420, 48)
        mid.poly([(700, 424), (760, 424), (756, 410), (704, 410)], (180, 150, 80), 1.2); mid.line([(730, 410), (730, 370)], (180, 150, 80), 2); mid.line([(700, 372), (760, 372)], (180, 150, 80), 2)   # the scale
        n = near; shirt = mix(BLUE, (130, 130, 136), 0.2); sd_ = shade(shirt, 0.7); vest = (58, 62, 74); trousers = (92, 72, 56)
        n.poly([(880, 576), (930, 576), (926, 560), (884, 560)], (80, 60, 44), 1.3); n.line([(890, 576), (884, H + 10)], (80, 60, 44), 5); n.line([(922, 576), (928, H + 10)], (80, 60, 44), 5)   # the stool
        n.limb((870, 540), (790, 560), 26, 22, trousers); n.limb((790, 560), (800, H + 20), 20, 16, trousers)        # his legs, bent under the bench
        n.limb((900, 546), (820, 576), 24, 20, shade(trousers, 0.85))
        n.poly([(800, 560), (806, 440), (814, 380), (840, 348), (884, 344), (910, 372), (918, 450), (912, 560)], shirt, 1.6, smooth=2)   # the shirt, a man's: straight down to the belt
        n.poly([(812, 450), (818, 384), (846, 360), (864, 362), (862, 470), (836, 520), (808, 520)], vest, 1.4, smooth=2); n.poly([(868, 362), (900, 376), (906, 450), (896, 520), (866, 520), (870, 470)], vest, 1.4, smooth=2)   # the waistcoat, open
        for k in range(3): n.ell(866, 400 + k * 30, 2.4, 2.4, (200, 190, 150), 0.6)
        n.poly([(804, 520), (912, 520), (912, 536), (804, 536)], (60, 44, 34), 1.2)                                      # belt
        n.hatch([(880, 560), (900, 380), (910, 372), (918, 450), (912, 560)], sd_, gap=4)
        n.limb((800, 380), (700, 400), 14, 12, shirt); n.limb((700, 400), (620, 380), 12, 10, shirt); n.ell(612, 378, 9, 8, SKIN, 1.0)     # the arm out over the cup
        n.line([(606, 376), (572, 392)], (150, 110, 70), 4); n.ell(568, 394, 8, 5, (150, 110, 70), 1.0)                                  # the wooden spoon
        n.limb((790, 400), (760, 460), 13, 11, shirt); n.ell(752, 466, 9, 8, SKIN, 1.0)
        n.limb((846, 352), (846, 330), 12, 12, SKIN, 1.0)
        head(n, 840, 300, 34, -1, tilt=4)
        n.decal(lambda L: (his_hair(L, 840, 300, 34, -1, ear=False), face_marks(L, 840, 300, 34, -1)))
        for i, x in enumerate([20, 60, 100, 920, 970, 1010]):
            ln = 60 + (i * 31) % 60; fg.line([(x, -10), (x + 2, ln - 30)], (70, 54, 40), 1.4)
            fg.poly([(x - 12, ln - 34), (x - 6, ln), (x + 2, ln + 16), (x + 8, ln), (x + 14, ln - 34)], (90, 110, 70) if i % 2 else (110, 100, 60), 1.2, smooth=2)
        return [far, mid, near, fg], "a warm quiet afternoon, soft golden light, tender, careful, tired"

    def gate():
        far = Layer("wall", 0.0, "an immense dark castle wall and gate towers rising into a snowstorm at night, small high windows glowing violet, swirling snow")
        mid = Layer("gate", 0.4, "a huge arched castle gate of black iron-bound oak, closed, snow drifted against it, iron studs, a great ring knocker")
        near = Layer("him", 0.8, "a small lonely figure of a young man in a dusty blue cloak dusted with snow, standing at the foot of the huge gate, knocking with his fist, "
                     "seen from behind, footprints in the snow behind him", True)
        fg = Layer("boughs", 1.2, "snow-laden pine branches in the bottom left corner")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (60, 62, 80)), (0.5, (110, 112, 128)), (1, (150, 152, 164))])
        far.poly([(380, H), (380, 150), (420, 110), (420, 40), (470, 0), (930, 0), (980, 40), (980, 120), (1030, 150), (1030, H)], (44, 42, 56), 1.6)
        for x in range(380, 1040, 40): far.line([(x, 150), (x, H)], (36, 34, 46), 1.0, lines=False)
        for y in range(160, H, 36): far.line([(380, y), (1030, y)], (36, 34, 46), 1.0, lines=False)
        for x, y in [(600, 82), (700, 118), (826, 64), (480, 120)]: far.poly([(x - 7, y + 14), (x - 7, y - 6), (x, y - 14), (x + 7, y - 6), (x + 7, y + 14)], (190, 120, 255), 1.0); far.glow(x, y, 40, (170, 100, 255), 0.6)
        mid.poly([(560, 520), (560, 270), (600, 200), (650, 170), (700, 170), (750, 200), (790, 270), (790, 520)], (52, 40, 34), 1.8, smooth=2)
        mid.line([(675, 170), (675, 520)], (30, 24, 22), 3)
        for y in (250, 330, 410, 480): mid.line([(560, y), (790, y)], (30, 28, 30), 4)
        for x in (580, 620, 660, 690, 730, 770):
            for y in (270, 350, 430): mid.ell(x, y, 3.5, 3.5, (90, 86, 90), 0.8)
        mid.ell(640, 360, 14, 14, None, 2.4); mid.ell(710, 360, 14, 14, None, 2.4)
        mid.grad([(-20, 500), (W + 20, 490), (W + 20, H), (-20, H)], [(0, (210, 214, 224)), (1, (170, 176, 190))], 490, H, w=1.0)
        mid.poly([(540, 520), (560, 490), (600, 500), (640, 520)], (230, 232, 240), 1.0, smooth=2); mid.poly([(720, 520), (760, 496), (800, 492), (820, 520)], (230, 232, 240), 1.0, smooth=2)
        n = near; cl = mix(BLUE, (120, 128, 140), 0.2)
        n.poly([(616, 540), (620, 470), (634, 432), (656, 418), (676, 424), (690, 452), (694, 540)], cl, 1.5, smooth=2)
        n.hatch([(616, 540), (620, 470), (634, 432), (650, 440), (648, 540)], shade(cl, 0.7), gap=3.5)
        n.limb((676, 430), (690, 400), 7, 6, cl); n.limb((690, 400), (694, 372), 6, 5, cl); n.ell(695, 368, 6, 6, SKIN, 1.0)              # the fist raised to the gate
        n.ell(656, 410, 13, 14, HAIR, 1.3); n.poly([(640, 418), (672, 418), (676, 430), (636, 430)], (236, 238, 244), 1.0)                 # head bowed, snow on his shoulders
        for i in range(9): n.ell(600 - i * 40, 548 + i * 4, 8, 4, (150, 156, 170), 0.8)                                                     # his footprints
        for k in range(3):
            fg.poly([(-20, 470 + k * 40), (60 + k * 50, 430 + k * 34), (180 + k * 40, 470 + k * 30), (120 + k * 40, 500 + k * 30), (-20, 520 + k * 30)], (34, 50, 46), 1.2, smooth=2)
            fg.poly([(-20, 466 + k * 40), (60 + k * 50, 426 + k * 34), (170 + k * 40, 462 + k * 30), (60 + k * 50, 446 + k * 34)], (232, 236, 244), 1.0, smooth=2)
        return [far, mid, near, fg], "a bitter snowstorm at night, desperate and humbled, cold blue and grey with violet windows"

    # ================================================================= The Night She Died (his version)
    def vigil():
        # seen from the doorway (his place, sent out): the door's edge in the foreground, the old man standing over her bed
        far = Layer("room", 0.0, "the bare wall of a dark victorian bedroom at night, faded mauve damask wallpaper, a tall window with heavy curtains, a black night and a few stars outside",
                    neg="bed, furniture, person, woman, man, figure, pillow")
        mid = Layer("bed", 0.42, "a pale dying young woman lying asleep in a wooden bed, eyes closed, dark hair spread on the white pillow, under a faded rose quilt, "
                    "a bedside table with a guttering candle and a white teacup", True)
        near = Layer("morvane", 0.75, "a tall old man in a long dark hooded robe trimmed with violet, a long grey beard, standing at the bedside and leaning over the dying woman, "
                     "both hands spread over her, an eerie violet light pouring from his hands and lighting his face from below, sinister", True)
        fg = Layer("drape", 1.25, "the dark edge of a half-open door in the foreground, seen from the dark hallway")
        room_wall(far, (46, 40, 56), (64, 56, 74), (56, 48, 64))
        far.poly([(640, 40), (840, 40), (840, 260), (640, 260)], (16, 18, 34), 1.6); far.line([(740, 40), (740, 260)], (40, 34, 40), 3); far.line([(640, 150), (840, 150)], (40, 34, 40), 3)
        for i in range(12): r_ = random.Random(700 + i); far.ell(r_.uniform(650, 830), r_.uniform(50, 250), 1.2, 1.2, (220, 220, 236), 0, lines=False)
        far.poly([(600, 20), (650, 20), (640, 300), (592, 304)], (80, 60, 84), 1.4, smooth=2); far.poly([(830, 20), (880, 20), (888, 304), (840, 300)], (80, 60, 84), 1.4, smooth=2)
        far.grad([(0, 470), (W, 470), (W, H), (0, H)], [(0, (50, 40, 42)), (1, (34, 28, 30))], 470, H, w=1.2)
        # the bed, as at her bedside in the opening: headboard right, her face turned up on the pillow
        m = mid
        m.poly([(560, 330), (574, 308), (930, 308), (944, 330), (944, 480), (560, 480)], (80, 52, 40), 1.6)
        m.poly([(600, 336), (920, 336), (920, 380), (600, 380)], (96, 64, 50), 1.2)
        m.poly([(640, 372), (760, 356), (900, 366), (906, 420), (780, 430), (640, 424)], (238, 234, 226), 1.4, smooth=2)                     # pillow
        quilt = [(470, 576), (480, 480), (560, 440), (700, 420), (860, 414), (960, 420), (980, 576)]
        m.poly(quilt, (150, 116, 126), 1.5, smooth=2); m.hatch(quilt, (126, 96, 108), gap=7, ang=0.4, w=0.7)
        m.poly([(560, 444), (700, 424), (860, 418), (960, 424), (960, 442), (700, 444), (570, 462)], (226, 220, 210), 1.2, smooth=2)
        m.poly([(690, 424), (680, 392), (700, 366), (750, 358), (800, 366), (826, 390), (840, 420), (812, 424), (796, 402), (712, 404), (704, 426)], (44, 32, 30), 1.2, smooth=2)  # her hair
        m.ell(752, 400, 26, 28, PALE, 1.4)
        m.poly([(726, 388), (736, 372), (756, 368), (778, 374), (782, 388), (766, 378), (742, 378)], (44, 32, 30), 1.0, smooth=2)
        for ex in (741, 765): m.line([(ex - 7, 398), (ex + 7, 399)], INK, 1.3)
        m.line([(746, 418), (760, 418)], (150, 110, 110), 1.1)
        m.poly([(950, 330), (1040, 330), (1040, 344), (950, 344)], (82, 54, 42), 1.4); m.poly([(958, 344), (1040, 344), (1040, 480), (958, 480)], (70, 46, 36), 1.4)
        candle(m, 975, 330, 44); teacup(m, 1012, 326, 0.7)
        # Morvane, standing at the near side of the bed, leaning over her; both hands spread over her face and breast, the light pouring down
        n = near
        neck, shl, shr = robe(n, 470, 560, 330, 130, ROBE_M, lean=0.35)
        n.poly([(neck[0] - 32, neck[1] + 8), (neck[0] + 32, neck[1] + 8), (neck[0] + 24, neck[1] + 44), (neck[0] - 24, neck[1] + 44)], TRIM, 1.2)
        n.line([(410, 556), (420, 430)], TRIM, 3); n.line([(534, 556), (526, 430)], TRIM, 3)
        for sh_, el, hd in [(shr, (600, 330), (676, 356)), (shl, (560, 350), (640, 384))]:
            n.limb(sh_, el, 17, 15, ROBE_M); n.limb(el, hd, 15, 12, ROBE_M)
            n.poly([(hd[0] - 6, hd[1] - 12), (hd[0] + 26, hd[1] - 8), (hd[0] + 30, hd[1] + 6), (hd[0] + 4, hd[1] + 14)], OLD, 1.2, smooth=2)    # an old hand, spread
            for k in range(4): n.line([(hd[0] + 10 + k * 5, hd[1] - 8), (hd[0] + 34 + k * 3, hd[1] - 2 + k * 4)], OLD, 2.4)
        n.glow(690, 384, 150, (170, 100, 255), 0.9)
        morvane_head(n, neck[0] + 14, neck[1] - 30, 30, 1, look="grim")
        n.glow(neck[0] + 30, neck[1] - 20, 60, (170, 110, 255), 0.45)                                                                       # his face lit from below
        fg.poly([(-20, -10), (120, -10), (110, H + 10), (-20, H + 10)], (30, 22, 24), 1.6); fg.poly([(120, -10), (150, -10), (142, H + 10), (110, H + 10)], (52, 38, 34), 1.2)
        fg.ell(132, 330, 8, 8, (120, 100, 70), 1.0)                                                                                          # the door's handle
        return [far, mid, near, fg], "a dark room at night, an eerie violet glow, sinister, ominous, menacing"

    def violet():
        # the same room from the same doorway, after: flooded with his light, a sheet drawn over her, him standing back,
        # head bowed; the cup tipped over on the threshold at your feet
        far = Layer("room", 0.0, "the bare wall of a victorian bedroom at night flooded with an eerie violet light, damask wallpaper, a tall window with curtains",
                    neg="bed, furniture, person, woman, man, figure, face, pillow")
        mid = Layer("bed", 0.42, "a wooden bed with a white sheet drawn up over the still shape of a body, a faded rose quilt, a bedside table with a candle gone out")
        near = Layer("morvane", 0.75, "a tall old man in a long dark hooded robe trimmed with violet, a long grey beard, standing back from the bed with his head bowed, "
                     "hands hanging, sorrowful, violet light all around him", True)
        fg = Layer("drape", 1.25, "the dark edge of a half-open door in the foreground, and on the floorboards a white teacup tipped over with dark green liquid spilled")
        room_wall(far, (70, 44, 104), (96, 62, 140), (84, 54, 120))
        far.glow(640, 300, 700, (170, 110, 255), 0.65)
        far.poly([(640, 40), (840, 40), (840, 260), (640, 260)], (40, 30, 70), 1.6); far.line([(740, 40), (740, 260)], (60, 40, 70), 3); far.line([(640, 150), (840, 150)], (60, 40, 70), 3)
        far.poly([(600, 20), (650, 20), (640, 300), (592, 304)], (110, 76, 140), 1.4, smooth=2); far.poly([(830, 20), (880, 20), (888, 304), (840, 300)], (110, 76, 140), 1.4, smooth=2)
        far.grad([(0, 470), (W, 470), (W, H), (0, H)], [(0, (76, 52, 90)), (1, (46, 32, 56))], 470, H, w=1.2)
        m = mid
        m.poly([(560, 330), (574, 308), (930, 308), (944, 330), (944, 480), (560, 480)], (96, 64, 70), 1.6)
        m.poly([(600, 336), (920, 336), (920, 380), (600, 380)], (110, 76, 86), 1.2)
        sheet = [(560, 470), (600, 430), (660, 400), (720, 378), (790, 372), (850, 380), (900, 400), (940, 430), (960, 470)]
        m.poly(sheet + [(960, 480), (560, 480)], (224, 218, 236), 1.5, smooth=2)                                                              # the sheet, over all of her
        m.ell(770, 392, 34, 22, (232, 226, 242), 1.2)                                                                                         # her head under it
        for k in range(5): m.line([(640 + k * 60, 410 - k * 4), (620 + k * 64, 470)], (190, 182, 206), 1.0)
        m.poly([(470, 576), (480, 476), (960, 470), (980, 576)], (160, 122, 150), 1.5, smooth=2)
        m.poly([(950, 330), (1040, 330), (1040, 344), (950, 344)], (96, 64, 70), 1.4); m.poly([(958, 344), (1040, 344), (1040, 480), (958, 480)], (80, 54, 62), 1.4)
        m.poly([(968, 330), (982, 330), (982, 296), (968, 296)], (226, 220, 236), 1.1)                                                       # the candle, out
        n = near
        neck, shl, shr = robe(n, 430, 556, 330, 130, ROBE_M, lean=-0.05)
        n.poly([(neck[0] - 32, neck[1] + 8), (neck[0] + 32, neck[1] + 8), (neck[0] + 24, neck[1] + 44), (neck[0] - 24, neck[1] + 44)], TRIM, 1.2)
        n.line([(370, 552), (380, 430)], TRIM, 3); n.line([(494, 552), (486, 430)], TRIM, 3)
        for sh_, el, hd in [(shr, (474, 330), (478, 390)), (shl, (390, 330), (388, 390))]:
            n.limb(sh_, el, 16, 14, ROBE_M); n.limb(el, hd, 14, 12, ROBE_M); n.ell(hd[0], hd[1] + 6, 10, 9, OLD, 1.0)                           # hands hanging
        morvane_head(n, neck[0] + 6, neck[1] - 24, 28, 1, look="kind")                                                                        # bowed
        n.glow(430, 360, 260, (190, 140, 255), 0.55)
        fg.poly([(-20, -10), (120, -10), (110, H + 10), (-20, H + 10)], (36, 24, 40), 1.6); fg.poly([(120, -10), (150, -10), (142, H + 10), (110, H + 10)], (60, 42, 60), 1.2)
        fg.ell(132, 330, 8, 8, (130, 110, 90), 1.0)
        teacup(fg, 250, 540, 1.6, tipped=True)
        return [far, mid, near, fg], "a room flooded with eerie violet light at night, stillness, death, sorrow"

    # ================================================================= His Last Words
    def fallen():
        far = Layer("hall", 0.0, "a vast cold gothic throne room, tall stone arches and pillars fading into darkness, an empty throne with violet cushions at the top of the steps")
        mid = Layer("steps", 0.42, "wide grey stone steps leading up to the throne, cold, worn")
        near = Layer("morvane", 0.8, "an old dying wizard lying on the cold stone steps, propped on one elbow, his hood fallen back, long grey hair and beard, "
                     "a kind sorrowful old face looking up, a broken staff beside him, his dark robe with violet trim, his violet light fading", True)
        fg = Layer("staff", 1.2, "the tip of a gnarled wooden staff with a pale blue crystal entering from the bottom left corner")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (34, 32, 44)), (0.6, (60, 58, 72)), (1, (40, 38, 48))])
        for x in (120, 300, 724, 904):
            far.poly([(x - 24, H), (x - 24, 120), (x, 90), (x + 24, 120), (x + 24, H)], (70, 68, 82), 1.4)
        for x0, x1 in [(120, 300), (724, 904)]: far.line([(x0, 120), ((x0 + x1) / 2, 30), (x1, 120)], (80, 78, 92), 8, smooth=3)
        far.poly([(470, 210), (470, 90), (490, 60), (512, 44), (534, 60), (554, 90), (554, 210)], (56, 44, 64), 1.6, smooth=2)          # the throne
        far.poly([(480, 180), (544, 180), (544, 210), (480, 210)], (110, 60, 150), 1.2)
        for k in range(8):
            y = 210 + k * 34; w = 200 + k * 60
            mid.poly([(512 - w, y), (512 + w, y), (512 + w, y + 34), (512 - w, y + 34)], mix((96, 94, 104), (70, 68, 78), k / 8), 1.2)
            mid.line([(512 - w, y + 34), (512 + w, y + 34)], (50, 48, 58), 1.6)
        n = near
        body = [(330, 520), (380, 446), (480, 410), (600, 400), (700, 430), (760, 480), (780, 540), (560, 548)]
        n.poly(body, ROBE_M, 1.6, smooth=2); n.hatch(body[4:] + [body[0]], shade(ROBE_M, 0.7), gap=4); n.line([(380, 446), (480, 410), (600, 400)], TRIM, 3, smooth=2)
        n.limb((480, 420), (450, 470), 16, 14, ROBE_M); n.ell(446, 476, 11, 9, OLD, 1.0)                                                       # propped on his elbow
        n.limb((600, 420), (660, 460), 14, 12, ROBE_M); n.ell(666, 464, 10, 9, OLD, 1.0)
        morvane_head(n, 470, 380, 34, -1, hood=False, look="kind")
        n.line([(600, 520), (760, 470)], (92, 70, 52), 5); n.line([(770, 466), (830, 440)], (92, 70, 52), 5); n.ell(838, 436, 10, 13, (150, 110, 220), 1.2)   # his staff, broken
        fg.line([(-20, 600), (200, 430)], (92, 70, 52), 9); fg.ell(206, 424, 14, 18, (170, 200, 240), 1.4); fg.glow(206, 424, 60, (140, 180, 240), 0.6)
        return [far, mid, near, fg], "a cold dark hall of stone, a fading violet light, quiet sorrow"

    def flower_panel():
        # closer on him than "fallen": lying on the steps, his face on the right third, holding his open hand out to you
        # with a pressed pink flower in the palm
        far = Layer("stone", 0.0, "dark worn stone steps of a gothic hall, cold, dim violet light", neg="person, man, woman, figure, face, hand, statue")
        mid = Layer("morvane", 0.55, "a dying old wizard with long grey hair and a long grey beard lying on cold stone steps, his dark robe with violet trim, a kind sad old face, "
                    "holding his open wrinkled hand out toward the viewer, a small pressed pink flower in his palm, gentle, sorrowful", True)
        near = Layer("staff", 1.15, "the tip of a gnarled wooden staff with a pale blue crystal at the left edge")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (36, 34, 46)), (0.6, (58, 56, 70)), (1, (40, 38, 50))])
        for k in range(7): y = 60 + k * 74; far.poly([(-20, y), (W + 20, y - 10), (W + 20, y + 16), (-20, y + 26)], (66, 64, 78), 1.2); far.line([(-20, y + 26), (W + 20, y + 16)], (44, 42, 54), 2)
        far.glow(760, 200, 400, (120, 80, 190), 0.4)
        m = mid
        body = [(560, 600), (600, 420), (680, 340), (800, 320), (940, 360), (1040, 420), (1040, 600)]
        m.poly(body, ROBE_M, 1.6, smooth=2); m.hatch([(560, 600), (600, 420), (680, 340), (700, 600)], shade(ROBE_M, 0.7), gap=4)
        m.line([(600, 420), (680, 340), (800, 320)], TRIM, 4, smooth=2)
        m.limb((680, 380), (560, 420), 26, 22, ROBE_M); m.limb((560, 420), (440, 400), 22, 18, ROBE_M); m.line([(470, 386), (470, 418)], TRIM, 5)   # his arm out to you
        palm = [(330, 360), (380, 330), (430, 340), (452, 380), (420, 420), (360, 424), (330, 400)]
        m.poly(palm, OLD, 1.4, smooth=2)
        for k, (a, b) in enumerate([((350, 346), (318, 300)), ((372, 336), (352, 286)), ((396, 334), (390, 284)), ((418, 340), (428, 296))]): m.limb(a, b, 9 - k * 0.6, 7 - k * 0.5, OLD)   # fingers, open
        m.limb((440, 396), (470, 360), 10, 8, OLD)
        for k in range(3): m.line([(360 + k * 22, 360), (366 + k * 20, 410)], (180, 150, 140), 0.8, lines=False)
        m.decal(lambda L: (flower(L, 392, 378, 20), L.line([(392, 394), (380, 430)], (70, 110, 60), 3)))
        morvane_head(m, 790, 250, 50, -1, hood=False, look="kind")
        near.line([(-20, 600), (150, 420)], (92, 70, 52), 9); near.ell(156, 412, 14, 18, (170, 200, 240), 1.4); near.glow(156, 412, 60, (140, 180, 240), 0.6)
        return [far, mid, near], "cold stone light, a faint violet glow, gentle, sorrowful"

    # ================================================================= The Cup
    def spoon():
        # the bench at night, closer than the remedies: him on the right, the big wooden spoon over the cup, the herbal open on
        # the left with his master's little silver spoon lying on the page, one candle
        far = Layer("room", 0.0, "a dark cottage workroom wall at night, wooden beams, shelves of jars in shadow, a dark window", neg="person, woman, man, figure, face")
        mid = Layer("bench", 0.42, "a heavy wooden workbench by candlelight: an old open herbal book with a drawing of foxglove and a tiny delicate silver spoon lying on its page, "
                    "a jar of foxglove stems, a white china teacup on a saucer, a dark green bottle, a lit candle")
        near = Layer("him", 0.75, "a tired young black-haired man with short hair in a dusty blue linen shirt and a dark waistcoat, sitting at the bench at night, "
                     "carefully pouring dark green tincture from a large wooden kitchen spoon into the teacup, lit by the candle", True)
        fg = Layer("herbs", 1.25, "dark bundles of dried herbs hanging in the top corners")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (34, 28, 30)), (0.6, (52, 42, 40)), (1, (30, 24, 24))])
        for x in (0, 300, 620, 940): far.poly([(x - 12, 0), (x + 12, 0), (x + 12, H), (x - 12, H)], (44, 32, 26), 1.2)
        far.poly([(400, 60), (580, 60), (580, 220), (400, 220)], (26, 30, 52), 1.6); far.line([(490, 60), (490, 220)], (40, 30, 26), 3); far.line([(400, 140), (580, 140)], (40, 30, 26), 3)
        for sy in (110, 200):
            far.poly([(650, sy), (1000, sy), (1000, sy + 10), (650, sy)], (50, 36, 28), 1.2)
            for k, x in enumerate(range(664, 990, 30)): h_ = 22 + (k * 11) % 26; far.poly([(x, sy), (x + 18, sy), (x + 14, sy - h_ + 8), (x + 12, sy - h_), (x + 6, sy - h_), (x + 4, sy - h_ + 8)], (60, 64, 60) if k % 2 else (70, 58, 50), 1.0)
        m = mid
        m.poly([(-20, 430), (W + 20, 420), (W + 20, H + 10), (-20, H + 10)], (90, 64, 44), 1.6); m.hatch([(-20, 440), (W + 20, 430), (W + 20, 446), (-20, 456)], (70, 50, 36), gap=4)
        m.poly([(230, 426), (360, 420), (362, 440), (232, 446)], (226, 210, 172), 1.4); m.poly([(360, 420), (490, 424), (488, 444), (362, 440)], (220, 204, 168), 1.4); m.line([(360, 420), (362, 440)], INK, 1.0)   # the herbal
        for k in range(4): m.line([(380, 426 + k * 4), (470, 428 + k * 4)], (120, 100, 80), 0.7, lines=False)
        m.line([(250, 436), (300, 424)], (80, 110, 70), 1.4); [m.ell(262 + k * 8, 432 - k * 2.4, 3, 2, (176, 90, 150), 0.6) for k in range(5)]   # the foxglove drawn on the page
        m.ell(430, 436, 7, 3, (214, 218, 228), 0.9); m.line([(424, 437), (398, 440)], (214, 218, 228), 1.4)                               # the tiny silver spoon
        m.poly([(560, 426), (580, 426), (578, 380), (562, 380)], (200, 220, 210, 160), 1.0)
        for k in range(3): foxglove(m, 566 + k * 6, 382, 120 - k * 20, 0.7)                                                                 # foxglove in a jar
        m.poly([(640, 426), (660, 426), (660, 380), (654, 372), (646, 372), (640, 380)], (40, 70, 50), 1.2)                              # the dark green bottle
        teacup(m, 520, 410, 1.0)
        candle(m, 180, 430, 60)
        n = near; shirt = mix(BLUE, (120, 124, 134), 0.2); vest = (52, 56, 68)
        n.poly([(700, 600), (706, 470), (716, 400), (744, 364), (800, 358), (830, 390), (838, 470), (840, 600)], shirt, 1.6, smooth=2)
        n.poly([(712, 470), (720, 404), (748, 378), (766, 380), (764, 480), (740, 560), (712, 560)], vest, 1.4, smooth=2); n.poly([(770, 380), (812, 384), (826, 450), (822, 560), (768, 560), (772, 480)], vest, 1.4, smooth=2)
        n.hatch([(800, 600), (820, 390), (830, 390), (838, 470), (840, 600)], shade(shirt, 0.7), gap=4)
        n.limb((730, 396), (650, 410), 14, 12, shirt); n.limb((650, 410), (588, 392), 12, 10, shirt); n.ell(582, 390, 9, 8, SKIN, 1.0)   # the arm with the spoon
        n.line([(578, 388), (536, 396)], (150, 110, 70), 4); n.ell(530, 398, 9, 5, (150, 110, 70), 1.0); n.ell(530, 397, 6, 3, (60, 100, 66), 0)
        n.limb((790, 410), (700, 440), 13, 11, shirt); n.ell(694, 440, 9, 8, SKIN, 1.0)
        n.limb((770, 366), (770, 344), 12, 12, SKIN, 1.0)
        head(n, 764, 312, 34, -1, tilt=6)
        n.decal(lambda L: (his_hair(L, 764, 312, 34, -1, ear=False), face_marks(L, 764, 312, 34, -1, worried=True)))
        for i, x in enumerate([20, 60, 960, 1010]):
            ln = 60 + (i * 31) % 60; fg.line([(x, -10), (x + 2, ln - 30)], (40, 30, 24), 1.4)
            fg.poly([(x - 12, ln - 34), (x - 6, ln), (x + 2, ln + 16), (x + 8, ln), (x + 14, ln - 34)], (40, 50, 34) if i % 2 else (50, 46, 30), 1.2, smooth=2)
        return [far, mid, near, fg], "late at night by a single candle, warm darkness, quiet dread"

    def cup():
        far = Layer("room", 0.0, "a dim bedroom wall at night, faded mauve damask wallpaper, a dark window", neg="bed, person, woman, man, figure, face, hat")
        mid = Layer("her", 0.42, "a pale sick young woman propped up on pillows in bed, brown hair loose, smiling weakly and trustingly, holding a white teacup in both hands, a rose quilt, "
                    "a bedside table with a single candle", True)
        near = Layer("him", 0.75, "a young man's hand and dusty blue sleeve reaching in from the right, letting go of the teacup", True)
        room_wall(far, (60, 52, 66), (84, 74, 88), (74, 64, 80))
        far.poly([(120, 60), (300, 60), (300, 280), (120, 280)], (24, 26, 44), 1.6); far.line([(210, 60), (210, 280)], (40, 34, 40), 3); far.line([(120, 170), (300, 170)], (40, 34, 40), 3)
        far.ell(258, 236, 4, 4, (180, 110, 255), 0); far.glow(258, 236, 16, (180, 110, 255), 0.6)                                               # the castle, far off
        bed_and_her(mid, 380, 330, 860, 560, (560, 320), asleep=False, sitting=True)
        mid.limb((520, 380), (600, 360), 12, 10, (200, 186, 204)); mid.limb((610, 390), (626, 360), 12, 10, (200, 186, 204))
        teacup(mid, 628, 340, 1.0)
        mid.poly([(870, 300), (1000, 300), (1000, 314), (870, 314)], (82, 54, 42), 1.4); mid.poly([(878, 314), (1000, 314), (1000, 560), (878, 560)], (70, 46, 36), 1.4)
        candle(mid, 880, 300, 50)
        n = near; sl = mix(BLUE, (120, 124, 134), 0.2)
        n.limb((1040, 470), (760, 400), 30, 24, sl); n.hatch([(1040, 470), (760, 400), (770, 424), (1040, 500)], shade(sl, 0.72), gap=3.5)
        n.poly([(700, 380), (760, 372), (770, 410), (720, 420)], SKIN, 1.3, smooth=2); n.hatch([(720, 410), (770, 404), (770, 410), (720, 420)], (200, 160, 140), gap=2.5)
        for k in range(3): n.line([(708 + k * 14, 384), (712 + k * 14, 414)], (190, 150, 130), 0.9)
        return [far, mid, near], "a dim sickroom at night by a single candle, tender, trusting, ominous"

    def chair():
        far = Layer("kitchen", 0.0, "a cottage kitchen in the trunk of an oak, a round window with grey morning light, far away on the horizon a castle, a cold hearth, copper pots",
                    neg="person, woman, man, figure, face")
        mid = Layer("table", 0.45, "a wooden kitchen table with two chairs, one chair empty with a dusty rose shawl hanging on it, an empty white teacup on the table")
        near = Layer("him", 0.8, "a young black-haired man with short hair in a dusty blue linen shirt, a dark waistcoat and brown trousers, sitting alone on a chair at the table, "
                     "staring at the empty teacup, grief, guilt, numb", True)
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (110, 96, 84)), (0.6, (140, 124, 108)), (1, (90, 78, 68))])
        far.ell(300, 200, 120, 120, (70, 54, 40), 1.8); far.grad([(184, 84), (416, 84), (416, 316), (184, 316)], [(0, (200, 206, 214)), (1, (170, 176, 186))], 84, 316)
        far.poly(ridge(270, 6, 81, x0=184, x1=416, n=6) + [(416, 316), (184, 316)], (140, 146, 156), 0.9)
        far.ell(360, 262, 3, 6, (90, 80, 110), 0); far.glow(360, 258, 10, (180, 120, 240), 0.5)
        far.line([(184, 200), (416, 200)], (70, 54, 40), 4); far.line([(300, 84), (300, 316)], (70, 54, 40), 4)
        for x in (640, 700, 760): far.ell(x, 140, 22, 22, (170, 100, 60), 1.3); far.line([(x, 118), (x, 90)], (60, 50, 40), 1.4)
        far.poly([(820, 300), (1000, 300), (1000, 470), (820, 470)], (60, 50, 44), 1.6); far.poly([(840, 380), (980, 380), (980, 470), (840, 470)], (30, 26, 24), 1.2)
        m = mid
        m.poly([(300, 400), (900, 390), (920, 420), (280, 432)], (130, 96, 64), 1.6); m.poly([(300, 432), (320, 432), (318, 560), (300, 560)], (100, 72, 48), 1.2); m.poly([(880, 422), (900, 422), (900, 560), (882, 560)], (100, 72, 48), 1.2)
        teacup(m, 560, 392, 1.1, full=False)
        m.poly([(700, 250), (790, 250), (796, 420), (704, 420)], (110, 80, 54), 1.6); m.poly([(700, 420), (800, 420), (800, 436), (700, 436)], (100, 72, 48), 1.2)   # her chair
        m.poly([(700, 252), (792, 252), (800, 330), (770, 380), (730, 370), (700, 330)], ROSE, 1.3, smooth=2); m.hatch([(700, 252), (792, 252), (800, 330), (770, 380), (730, 370), (700, 330)], shade(ROSE, 0.85), gap=6)   # her shawl
        n = near; shirt = mix(BLUE, (120, 124, 134), 0.25); vest = (58, 62, 74); trousers = (92, 72, 56)
        n.poly([(160, 470), (180, 470), (186, 590), (166, 590)], (100, 72, 48), 1.2); n.poly([(150, 300), (176, 300), (180, 480), (156, 480)], (110, 80, 54), 1.4)   # his chair's back
        n.limb((250, 500), (330, 520), 30, 26, trousers); n.limb((330, 520), (338, 600), 24, 20, trousers)                          # seated: thigh along, shin down
        n.poly([(200, 520), (206, 420), (226, 376), (260, 352), (320, 354), (346, 384), (352, 450), (346, 520)], shirt, 1.6, smooth=2)   # shirt, down to the belt
        n.poly([(210, 450), (218, 392), (248, 366), (268, 368), (266, 470), (240, 510), (212, 510)], vest, 1.4, smooth=2); n.poly([(272, 368), (322, 372), (336, 440), (330, 510), (270, 510), (274, 470)], vest, 1.4, smooth=2)
        n.poly([(204, 506), (348, 506), (348, 522), (204, 522)], (60, 44, 34), 1.2)
        n.hatch([(200, 520), (206, 420), (226, 376), (240, 380), (236, 520)], shade(shirt, 0.7), gap=4)
        n.limb((330, 380), (430, 410), 16, 13, shirt); n.limb((430, 410), (500, 400), 13, 11, shirt); n.ell(506, 400, 10, 9, SKIN, 1.0)   # his arm on the table, toward the cup
        n.limb((290, 362), (290, 340), 14, 14, SKIN, 1.0)
        head(n, 292, 312, 34, 1, tilt=6)
        n.decal(lambda L: (his_hair(L, 292, 312, 34, 1, ear=False), face_marks(L, 292, 312, 34, 1, worried=True)))
        return [far, mid, near], "a grey still morning, cold flat light, quiet, grief, guilt"

    # ================================================================= What I Woke
    def rising():
        far = Layer("sky", 0.0, "a night sky with a pale moon behind torn clouds over a hill, a huge bare oak tree on the right", neg="person, skeleton, figure, face")
        mid = Layer("graves", 0.45, "a moonlit graveyard on a hillside, leaning crosses and headstones, the earth breaking open, rotting skeletons clawing up out of their graves "
                    "with glowing pale blue eyes")
        near = Layer("dead", 0.8, "a horrifying rotting skeleton rising out of a grave in the foreground, realistic human skull and ribs, reaching up with one bony clawed hand, "
                     "its eye sockets glowing pale blue, a small pink flower tangled in its ribs, rags of a rose coloured dress", True)
        fg = Layer("weeds", 1.25, "dark tall grass and a fallen wooden cross in the foreground")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (16, 20, 34)), (0.5, (40, 46, 66)), (1, (28, 30, 40))])
        far.ell(260, 110, 44, 44, (220, 224, 232), 1.2); far.glow(260, 110, 160, (180, 190, 220), 0.6)
        far.cluster([blob(x, y, r * 1.4, r * 0.5, x, 10, 0.1) for x, y, r in [(200, 140, 60), (330, 126, 70), (480, 90, 50)]], (40, 44, 62), 1.0)
        far.poly(ridge(330, 22, 91) + [(W + 20, H), (-20, H)], (36, 40, 46), 1.0)
        trunk = [(820, 400), (840, 340), (836, 220), (860, 180), (900, 180), (910, 230), (906, 340), (930, 400)]
        far.poly(trunk, (30, 28, 32), 1.4, smooth=3)
        for k, (a, ln) in enumerate([(-2.2, 130), (-1.6, 120), (-1.0, 140), (-0.5, 110)]): far.line([(870, 190), (870 + math.cos(a) * ln, 190 + math.sin(a) * ln)], (30, 28, 32), 8 - k, smooth=0)
        m = mid
        m.grad([(-20, 360), (W + 20, 340), (W + 20, H), (-20, H)], [(0, (50, 56, 54)), (1, (30, 34, 32))], 340, H, w=1.0)
        for x, y, h_ in [(160, 380, 60), (260, 370, 70), (560, 360, 64), (700, 372, 58), (880, 380, 66)]:
            m.poly([(x - 6, y), (x + 6, y), (x + 6, y - h_), (x - 6, y - h_)], (90, 84, 80), 1.2); m.poly([(x - 22, y - h_ + 16), (x + 22, y - h_ + 16), (x + 22, y - h_ + 26), (x - 22, y - h_ + 26)], (90, 84, 80), 1.2)
        for k, (x, y) in enumerate([(316, 372), (468, 352), (636, 386), (756, 346)]):   # the dead coming up: a skull, the ribs, an arm clawing at the earth
            m.poly([(x - 46, y + 56), (x - 34, y + 30), (x + 34, y + 28), (x + 50, y + 58)], (60, 52, 46), 1.2, smooth=2)
            ribcage(m, x, y + 26, 26, 30); skull(m, x, y, 16, 1 if k % 2 else -1, gape=0.15 * (k % 2))
            armbones(m, (x + 18, y + 28), (x + 36, y + 6), (x + 40, y - 22), 4)
        n = near   # her: half out of the earth, one arm reaching up, the flower in her ribs, rags of her rose dress
        n.poly([(370, 576), (410, 476), (500, 440), (630, 440), (710, 476), (750, 576)], (56, 46, 40), 1.6, smooth=2); n.hatch([(370, 576), (410, 476), (500, 440), (520, 576)], (40, 32, 28), gap=4)
        ribcage(n, 560, 330, 58, 110)
        n.poly([(490, 452), (520, 420), (548, 454), (576, 416), (610, 446), (640, 470), (600, 490), (520, 490)], ROSE, 1.2, smooth=2); n.hatch([(490, 452), (520, 420), (548, 454), (576, 416), (610, 446), (640, 470), (600, 490), (520, 490)], shade(ROSE, 0.8), gap=5)   # rags of her dress
        n.line([(520, 330), (600, 330)], BONE, 6)                                                                                            # collarbones
        skull(n, 560, 268, 34, 1, gape=0.2)
        armbones(n, (600, 334), (660, 270), (690, 196), 8)
        armbones(n, (520, 336), (478, 400), (450, 440), 8)
        n.decal(lambda L: flower(L, 574, 372, 12))
        for i in range(40):
            r_ = random.Random(400 + i); x = r_.uniform(-20, 1040); h_ = r_.uniform(30, 90) * (1.3 if x < 260 or x > 800 else 0.6); lean = r_.uniform(-18, 18)
            fg.poly([(x - 3, 590), (x + lean * 0.5, 576 - h_ * 0.5), (x + lean, 576 - h_), (x + lean * 0.5 + 2, 576 - h_ * 0.5), (x + 3, 590)], (26, 30, 30), 0.9)
        fg.poly([(860, 560), (1000, 520), (1006, 532), (866, 572)], (70, 60, 52), 1.2); fg.poly([(920, 520), (930, 500), (940, 560), (930, 566)], (70, 60, 52), 1.2)
        return [far, mid, near, fg], "a moonlit night, horror, dread, cold blue and black"

    def hill():
        far = Layer("vale", 0.0, "a night sky over a wide valley, a small village far below with lit windows, a dark forest, on a far mountain a castle with a violet light", neg="person, figure, face")
        mid = Layer("hillside", 0.35, "a grassy hillside at night, the dead crumbling into dust and falling still in the grass, small figures of villagers with torches fleeing down the hill")
        near = Layer("morvane", 0.8, "a tall old man in a dark hooded robe trimmed with violet, a long grey beard, standing on the hilltop holding up a lantern, "
                     "his other hand open toward the crumbling dead, calm and sad", True)
        hero = Layer("him", 0.88, "a young black-haired man in a dusty blue cloak climbing the hill behind him in the dark, his staff raised and pointing, a pale blue light at its tip, accusing", True)
        fg = Layer("thistles", 1.25, "dark thistles and grass in the foreground corners")
        far.grad([(0, 0), (W, 0), (W, H), (0, H)], [(0, (18, 22, 40)), (0.55, (44, 50, 76)), (1, (30, 34, 48))])
        for i in range(50): r_ = random.Random(500 + i); far.ell(r_.uniform(0, W), r_.uniform(0, 180), 1.1, 1.1, (230, 230, 240), 0, lines=False)
        far.poly(ridge(240, 30, 101) + [(W + 20, 400), (-20, 400)], (30, 36, 52), 1.0)
        cx = 930; far.poly([(cx - 16, 238), (cx - 16, 214), (cx - 6, 214), (cx, 186), (cx + 8, 214), (cx + 18, 214), (cx + 18, 238)], (24, 24, 40), 0.9); far.glow(cx, 190, 16, (180, 110, 255), 0.6)
        far.poly(ridge(380, 14, 103) + [(W + 20, H), (-20, H)], (36, 44, 46), 1.0)
        for x, y in [(80, 400), (110, 396), (140, 404), (170, 398)]: far.poly([(x - 10, y + 12), (x - 10, y), (x, y - 10), (x + 10, y), (x + 10, y + 12)], (40, 36, 40), 0.9); far.ell(x, y + 4, 2.5, 2.5, (255, 200, 120), 0)
        m = mid
        m.poly([(-20, H + 10), (-20, 440), (300, 380), (560, 300), (760, 250), (1040, 250), (1040, H + 10)], (52, 62, 56), 1.4, smooth=2)
        for i, (x, y) in enumerate([(560, 340), (624, 318), (690, 306), (862, 308), (930, 330), (976, 372)]):   # the dead, slumping to the ground, falling apart
            sink = (i % 3) * 10
            m.poly([(x - 26, y + 34), (x - 16, y + 20), (x + 18, y + 18), (x + 30, y + 34)], (120, 112, 100), 1.0, smooth=2)                # a heap of what's fallen off
            ribcage(m, x, y - 14 + sink, 13, 30 - sink * 0.6); skull(m, x + (4 if i % 2 else -4), y - 30 + sink, 9, 1 if i % 2 else -1, gape=0.2)
            armbones(m, (x + 10, y - 10 + sink), (x + 22, y + 6), (x + 18, y + 24), 3)
        for x, y in [(330, 420), (290, 440), (250, 452), (210, 470)]: m.poly([(x - 6, y + 20), (x - 4, y - 6), (x + 4, y - 6), (x + 6, y + 20)], (40, 36, 34), 0.9)   # villagers running
        morvane_standing(near, 760, 470, 0.95, f=-1, raise_=1.0, satchel=True)
        near.limb((786, 300), (816, 352), 13, 11, ROBE_M); near.limb((816, 352), (850, 372), 11, 9, ROBE_M)                                       # his other arm lowered, the hand open to the dead
        near.poly([(846, 364), (872, 366), (878, 380), (850, 386)], OLD, 1.1, smooth=2)
        hero_body(hero, 230, 560, 0.95, f=1, col=mix(BLUE, (60, 66, 80), 0.35), pose="point")
        for i in range(30):
            r_ = random.Random(600 + i); x = r_.choice([r_.uniform(-20, 160), r_.uniform(900, 1040)]); h_ = r_.uniform(40, 100)
            fg.line([(x, 590), (x + r_.uniform(-10, 10), 590 - h_)], (40, 46, 40), 2); fg.poly(blob(x, 590 - h_, 9, 8, i, 9, 0.3), (60, 50, 70), 1.0)
        return [far, mid, near, hero, fg], "a moonlit night above a valley, tragic, cold blue with a pale lantern light"

    return {"door": door, "lantern": lantern, "remedies": remedies, "gate": gate, "vigil": vigil, "violet": violet, "fallen": fallen,
            "flower": flower_panel, "spoon": spoon, "cup": cup, "chair": chair, "rising": rising, "hill": hill}
