"""Dust the wizard: turns Dust's Kritikal Hit body sheet (art/dust/body.png + body.json) into a wizard, frame by frame,
keeping his real moves: the shorts and the body below the head become a robe (with a skirt down to the ankles), feet
become boots, and he gets a pointed hat and a root-ball staff in his front hand.

The robe and hat are written in marker colours, so the game can paint them in the player's colour at load
(shared/dust-sprite.js): grey (k*28, k*28, k*28) for k = 1..8 is robe shade k, (255, 0, k*28) is spell glow k.

  python tools/dust_wizard.py            -> art/dust/wizard.png + wizard.json (+ art/dust/wizard-preview.png)
"""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
DUST = ROOT / "art" / "dust"
PAD_T, PAD_S, PAD_B = 58, 34, 2

HAIR = {7, 11, 15}                                   # the warm darks: hair and beard
SKIN = {13, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26, 27, 29, 30, 31}
SHORTS = {2, 4, 6, 8, 9, 10, 12, 14, 22}
DARK = {1, 3, 5}                                     # shadows and outline
WOOD = [(46, 22, 12), (78, 40, 20), (112, 64, 34), (140, 88, 50)]
BOOT = [(30, 18, 14), (56, 34, 24)]

def robe(k): k = max(1, min(8, k)); return (k * 28, k * 28, k * 28, 255)
def spell(k): k = max(1, min(8, k)); return (255, 0, k * 28, 255)

def frame_wizard(idx, pal, anchor, clip=""):
    """idx: the frame's palette indices (0 = empty). Returns an RGBA image padded for the hat and the robe's flare.
    The robe is a big, heavy, baggy thing (a wanderer's robe): broad shoulders under a mantle, wide bell sleeves, an
    A-line body that flares to the floor in deep folds, a rope belt, and it trails behind when he walks or jumps."""
    h, w = idx.shape; ax, ay = anchor
    H, W = h + PAD_T + PAD_B, w + 2 * PAD_S
    rgb = pal[idx]; lum = rgb.mean(-1)
    mask = idx != 0
    ys, xs = np.nonzero(np.isin(idx, list(HAIR)))
    standing = len(ys) > 8 and ys.mean() < h * 0.45
    if len(ys) > 8: hy, hx = np.median(ys), np.median(xs)
    else: hy, hx = h * 0.12, w * 0.5
    yy, xx = np.mgrid[0:h, 0:w]
    # the head is the hair, the beard and the face between them, and nothing below the beard: the neck and
    # shoulders belong to the robe
    near = (np.abs(ys - hy) < 16) & (np.abs(xs - hx) < 16) if len(ys) else np.array([], bool)  # hair by the head, not brown shadows on the legs
    chin = int(np.percentile(ys[near], 97)) + 1 if near.sum() > 6 else int(hy + 10)
    chin = int(min(chin, hy + 16))
    head = mask & ((yy - hy) ** 2 + (xx - hx) ** 2 < 15 ** 2) & ((yy <= chin) | ~standing)
    body = mask & ~head
    shorts_y = np.nonzero(np.isin(idx, list(SHORTS)) & body)[0]
    waist = int(np.percentile(shorts_y, 5)) if len(shorts_y) > 10 else int(h * 0.5)
    shoulder = int(min(h - 1, chin + 1)) if standing else int(min(h - 1, hy + 12))
    # everything is drawn on the padded canvas
    O = np.zeros((H, W, 4), np.uint8)
    oy, ox = PAD_T, PAD_S
    def put(sel_h, col):  # sel_h: mask in frame coords
        yy2, xx2 = np.nonzero(sel_h); O[yy2 + oy, xx2 + ox] = col
    # the hands: skin at the end of the arms (the front fist, and fists up by the chin) stay bare
    skin = body & np.isin(idx, list(SKIN)) & (yy < waist - 2)
    hand = None; keep = np.zeros_like(mask)
    if skin.any():
        sy, sx = np.nonzero(skin); front = sx >= sx.max() - 5
        hand = (int(np.median(sx[front])), int(np.median(sy[front])))
        keep |= skin & ((xx - hand[0]) ** 2 + (yy - hand[1]) ** 2 < 6 ** 2)
        keep |= skin & (yy <= chin) & ((xx - hx) ** 2 + (yy - hy) ** 2 < 15 ** 2) & (xx > hx + 6)  # fists up in front of the face
    # the torso's middle, and the arms: body pixels above the waist well away from it
    tcols = np.nonzero(body[shoulder:waist].any(0))[0] if waist > shoulder else np.array([int(hx)])
    tx = float(np.median(np.nonzero(body[shoulder:waist])[1])) if body[shoulder:waist].any() else hx
    arms = body & (yy < waist + 2) & (np.abs(xx - tx) > 9)
    # ---- the robe's silhouette (on the padded canvas) ----
    R = np.zeros((H, W), bool)
    trail = 1.0 if clip.startswith("walk") or clip in ("jump", "jP", "jK", "dashF") else 0.0
    if standing:
        rows = range(shoulder, min(h, ay - 2))
        for y in rows:
            cols = np.nonzero(body[y] & ~arms[y])[0] if y < waist else np.nonzero(body[y])[0]
            if len(cols) < 1: cols = np.array([int(tx) - 6, int(tx) + 6])
            a0, b0 = cols.min(), cols.max()
            if b0 - a0 > w * 0.9: continue
            k = (y - shoulder) / max(1, (ay - shoulder))          # 0 at the shoulders, 1 at the hem
            flare = 7 + k ** 1.3 * 20                               # broad shoulders, a wide hem
            back, front = flare * (1 + 0.55 * trail * k), flare * (1 - 0.25 * trail * k)
            hem = ay - 2 - (2 if (y + int(a0)) % 7 < 3 else 0)
            if y > hem: continue
            R[y + oy, max(0, int(a0 - back) + ox):min(W, int(b0 + front) + ox + 1)] = True
        # the hem's ragged edge
        for x in range(W):
            if (x * 7919) % 5 == 0: R[min(H - 1, ay + oy - 3):, x] = False
    R[oy:oy + h, ox:ox + w] |= body & ~keep  # everything else he wears is cloth too
    # wide bell sleeves: the arms, grown, flaring toward the wrist
    from PIL import ImageFilter as F
    sl = Image.fromarray((arms & ~keep).astype(np.uint8) * 255).filter(F.GaussianBlur(4.5))
    slv = np.asarray(sl) > 40  # grown and rounded: soft, heavy sleeves
    if hand is not None: slv &= ~(((xx - hand[0]) ** 2 + (yy - hand[1]) ** 2) < 7 ** 2)
    slv &= ~head
    R[oy:oy + h, ox:ox + w] |= slv
    R[oy:oy + h, ox:ox + w] &= ~np.pad(keep, 0)[:h, :w]
    # ---- shading: a lit front, a dark back, deep folds below the belt, the arms keep their own light ----
    Ry, Rx = np.nonzero(R)
    fx_ = (Rx - ox - tx); fy_ = Ry - oy
    shade = np.full(len(Ry), 4)
    shade[fx_ < -6] = 3; shade[fx_ < -14] = 2; shade[fx_ > 6] = 5; shade[fx_ > 14] = 6
    # deep, uneven folds that open out toward the hem (and lean back when he moves)
    below = np.clip((fy_ - waist) / max(1, ay - waist), 0, 1)
    wave = np.sin((Rx - ox - tx) * (0.42 - 0.18 * below) + fy_ * 0.05 * (1 + trail) + np.sin(Rx * 0.13) * 1.6)
    fold = (wave > 0.72) & (fy_ > waist + 2)
    shade[fold] -= np.where(below[fold] > 0.4, 2, 1)
    shade[(wave < -0.8) & (fy_ > waist + 2)] += 1
    shade[(fy_ > waist) & (fy_ < waist + 5)] -= 1  # the cloth bunched under the belt
    inb = (fy_ >= 0) & (fy_ < h) & (Rx - ox >= 0) & (Rx - ox < w)
    onarm = np.zeros(len(Ry), bool); onarm[inb] = arms[fy_[inb], Rx[inb] - ox] | slv[fy_[inb], Rx[inb] - ox]
    lk = np.zeros(len(Ry)); lk[inb] = lum[fy_[inb], Rx[inb] - ox]
    shade[onarm] = np.clip((lk[onarm] / 255 * 7).astype(int) + 2, 2, 6)
    for k in range(1, 9):
        s = shade == k
        O[Ry[s], Rx[s]] = robe(k)
    O[Ry[shade < 1], Rx[shade < 1]] = robe(1)
    # the mantle: a heavier layer over the shoulders, darker, with a lit upper edge
    if standing:
        # (rounded over the shoulders: narrow at the neck, falling in a curve to its lower edge)
        top_row = shoulder - 4
        rows_m = list(range(top_row, min(h, shoulder + 20)))
        wide = [np.nonzero(R[y + oy])[0] for y in rows_m]
        wa = min((r.min() for r in wide if len(r)), default=None); wb = max((r.max() for r in wide if len(r)), default=None)
        if wa is not None:
            mcx, half = (wa + wb) / 2, (wb - wa) / 2 + 3
            for y in rows_m:
                k = (y - top_row) / (len(rows_m))
                hw = half * min(1, 0.45 + 1.6 * k) if k < 0.4 else half
                low = 20 * np.sqrt(np.maximum(0, 1 - ((np.arange(W) - mcx) / max(1, half)) ** 2))  # a curved lower edge
                for x in range(int(mcx - hw), int(mcx + hw) + 1):
                    if 0 <= x < W and y - top_row <= 4 + low[x]:
                        O[y + oy, x] = robe(5 if y - top_row < 3 else 3 if (x - mcx) < half * 0.4 else 4)
                    if 0 <= x < W and abs((y - top_row) - (4 + low[x])) < 1.2: O[y + oy, x] = robe(1)
        # a high collar closing round the throat under the beard
        for y in range(chin - 1, chin + 6):
            row = np.nonzero(R[y + oy])[0]
            if len(row):
                c0 = int(hx + ox - 9); c1 = int(hx + ox + 7)
                for x in range(c0, c1):
                    if 0 <= x < W and O[y + oy, x, 3] == 0 or (0 <= x < W and not head[min(h - 1, y), min(w - 1, max(0, x - ox))]): O[y + oy, x] = robe(2 if y < chin + 2 else 3)
        # a hood bunched behind the neck
        cy0, cx0 = int(shoulder + oy - 4), int(tx + ox - 10)
        for y in range(cy0 - 8, cy0 + 8):
            for x in range(cx0 - 9, cx0 + 6):
                if (x - cx0) ** 2 / 81 + (y - cy0) ** 2 / 64 < 1 and 0 <= y < H and 0 <= x < W: O[y, x] = robe(2 if (x + y) % 5 else 1)
        # a rope belt and its hanging ends
        for y in range(waist + oy, waist + oy + 3):
            row = np.nonzero(R[y])[0]
            if len(row): O[y, row.min():row.max() + 1] = (112, 88, 54, 255) if y != waist + oy + 1 else (150, 120, 76, 255)
        bx = int(tx + ox + 6)
        for y in range(waist + oy + 3, min(H, waist + oy + 22)):
            for x in (bx, bx + 1, bx + 4): O[y, x + (y - waist - oy) // 9] = (112, 88, 54, 255)
        # a band of your colour at the hem
        for y in range(ay + oy - 8, ay + oy - 6):
            row = np.nonzero(R[y])[0]
            if len(row): O[y, row.min():row.max() + 1][O[y, row.min():row.max() + 1, 3] > 0] = spell(5)
    # the head, the bare hands, and boots under the hem
    for sel in (head, keep):
        yy2, xx2 = np.nonzero(sel); O[yy2 + oy, xx2 + ox, :3] = rgb[yy2, xx2]; O[yy2 + oy, xx2 + ox, 3] = 255
    feet = mask & (yy >= ay - 4)
    yy2, xx2 = np.nonzero(feet)
    for y, x in zip(yy2, xx2): O[y + oy, x + ox] = BOOT[0] + (255,) if lum[y, x] < 120 else BOOT[1] + (255,)
    img = Image.fromarray(O, "RGBA"); d = ImageDraw.Draw(img)
    # the staff, behind the fist: a gnarled shaft and a root ball on top
    if hand is not None:
        hx2, hy2 = hand[0] + ox, hand[1] + oy
        top, bot = hy2 - 50, min(hy2 + 36, oy + ay - 2)
        lean = 0.1
        for y in range(top, bot):
            x = hx2 + (y - hy2) * -lean + math.sin(y * 0.5) * 0.6
            d.line([(x - 1.5, y), (x + 1.5, y)], fill=WOOD[1] + (255,))
            d.point((x + 1, y), fill=WOOD[3] + (255,))
        tx2 = hx2 + (top - hy2) * -lean
        for (dx, dy, r, c) in [(0, -4, 5.5, 0), (-4, -1, 4, 1), (4, -2, 4, 1), (-1, -9, 3.5, 2), (3, -7, 3, 2), (0, -3, 2, 3)]:
            d.ellipse([tx2 + dx - r, top + dy - r, tx2 + dx + r, top + dy + r], fill=WOOD[c] + (255,))
        arr = np.asarray(img).copy()
        fist = keep & ((xx - hand[0]) ** 2 + (yy - hand[1]) ** 2 < 5 ** 2)
        yy2, xx2 = np.nonzero(fist); arr[yy2 + oy, xx2 + ox, :3] = rgb[yy2, xx2]; arr[yy2 + oy, xx2 + ox, 3] = 255
        img = Image.fromarray(arr, "RGBA"); d = ImageDraw.Draw(img)
    # the hat: tall, a wide drooping brim, a crooked tip that bends back, a band of your colour
    top_y = int(np.nonzero(head.any(1))[0].min()) if head.any() else int(hy - 12)
    cx, by = hx + ox - 1, top_y + oy + 7
    if not standing: cx, by = hx + ox, hy + oy - 6
    tip = (cx - 15, by - 50); bend = (cx - 26, by - 40)
    d.polygon([(cx - 11, by), (cx + 11, by), (cx + 4, by - 22), (cx - 2, by - 38), tip, bend, (cx - 12, by - 36), (cx - 10, by - 18)], fill=robe(4))
    d.polygon([(cx + 11, by), (cx + 4, by - 22), (cx - 2, by - 38), tip, (cx - 5, by - 30), (cx + 2, by - 6)], fill=robe(5))  # the lit side
    d.line([(cx - 9, by - 20), (cx - 4, by - 8)], fill=robe(2), width=1)  # a crease
    d.rectangle([cx - 10, by - 7, cx + 10, by - 3], fill=spell(5))
    d.ellipse([cx - 22, by - 3, cx + 21, by + 4], fill=robe(2))  # the brim, wide and drooping
    d.ellipse([cx - 20, by - 3, cx + 19, by + 1], fill=robe(4))
    d.line([(cx - 22, by + 1), (cx - 24, by + 4)], fill=robe(2), width=2); d.line([(cx + 21, by + 1), (cx + 23, by + 4)], fill=robe(2), width=2)
    return img

def main():
    data = json.loads((DUST / "body.json").read_text())
    sheet = Image.open(DUST / data["file"])
    pal = np.array(sheet.getpalette()[:256 * 3], np.uint8).reshape(-1, 3)
    I = np.asarray(sheet)
    frames = []
    clip_of = {i: name for name, c in data["clips"].items() for i in c["frames"]}
    for n, (fx, fy, w, h, ax, ay) in enumerate(data["frames"]):
        frames.append(frame_wizard(I[fy:fy + h, fx:fx + w], pal, (round(ax), round(ay)), clip_of.get(n, "")))
    # pack into rows
    W = 2048; x = y = rowh = 0; rects = []
    for im in frames:
        if x + im.width > W: x = 0; y += rowh + 1; rowh = 0
        rects.append((x, y)); x += im.width + 1; rowh = max(rowh, im.height)
    out = Image.new("RGBA", (W, y + rowh + 1))
    for im, (x, y) in zip(frames, rects): out.paste(im, (x, y))
    out.save(DUST / "wizard.png", optimize=True)
    nd = dict(data); nd["file"] = "wizard.png"; nd["w"], nd["h"] = out.size
    nd["frames"] = [[x, y, im.width, im.height, ax + PAD_S, ay + PAD_T] for (im, (x, y), (_, _, _, _, ax, ay)) in zip(frames, rects, data["frames"])]
    nd["markers"] = {"robe": "grey k*28 (k 1..8)", "spell": "(255, 0, k*28)"}
    (DUST / "wizard.json").write_text(json.dumps(nd, separators=(",", ":")))
    # a preview of the key frames in the default colours
    keys = []
    for name in ["idle", "walkF", "jump", "crouch", "sHP", "fb", "hitHi", "fall"]:
        c = data["clips"][name]; keys.append(frames[c["frames"][c.get("key", len(c["frames"]) // 2)]])
    pv = Image.new("RGBA", (sum(k.width + 6 for k in keys), max(k.height for k in keys)), (90, 20, 30, 255)); x = 0
    for k in keys: pv.paste(k, (x, pv.height - k.height), k); x += k.width + 6
    pv.resize((pv.width * 2, pv.height * 2), Image.NEAREST).save(DUST / "wizard-preview.png")
    print("wrote", DUST / "wizard.png", out.size)

if __name__ == "__main__":
    main()
