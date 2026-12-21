// The painted versions of the little sprites the 3D views use (tools/sd_sprites.py -> art/sprites-sd/sheet.png + .json):
// spider, slime, bat, gargoyle, and the items and props. sdCanvas(name, flip) gives a canvas cut from the sheet (cached),
// or null until the sheet has loaded or if there's no painting of that name (then the views draw the pixel sprite).
let S = null, loading = null;
const cache = new Map();
export function loadSdSprites(base = "art/sprites-sd/") {
  if (!loading) loading = (async () => {
    try {
      const r = await fetch(base + "sheet.json"); if (!r.ok) return;
      const data = await r.json(), img = new Image(); img.src = base + data.file; await img.decode();
      S = { data, img };
    } catch {}
  })();
  return loading;
}
export function sdCanvas(name, flip = false) {
  if (!S) return null;
  const f = S.data.frames[name]; if (!f) return null;
  const key = name + (flip ? ":f" : "");
  let c = cache.get(key);
  if (!c) {
    const [x, y, w, h] = f; c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
    if (flip) { g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(S.img, x, y, w, h, 0, 0, w, h); cache.set(key, c);
  }
  return c;
}
