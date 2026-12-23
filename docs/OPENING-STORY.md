# The opening: art direction

Five painted panels, told by the hero. Each panel is cut into depth layers that drift at different speeds (a slow
camera push with parallax), with small live touches: pollen, candle flicker, rain, rising fumes, mist, a breathing
figure. Ink-wash dissolves between panels. The plan is Victorian book illustration (pen line, watercolour wash,
balanced, framed) that moves only a little.

Built by `tools/sd_story.py` (code-drawn layers, then Stable Diffusion holds to the drawn line art) and played by
`shared/story-cut.js`.

## Colour

| Who | Colour | Why |
|---|---|---|
| The hero | **dusty blue** `#6E8CA8` | Calm, loyal, quietly sad. It reads as kind in the garden and as grief at the grave without changing hue. |
| His wife | dusty rose `#C48688`, the **pink flower** | Warm against his cool. The pink flower is hers: he gives it to her in the garden, it lies on her grave, and later it's in the bones. |
| Morvane | **violet** `#8A2BE2` | Next to blue on the wheel, so the hero can drift toward it. In the workshop his blue light goes violet: he's becoming what he hunts. |

The colour script runs from warm and light to cold and dark, then to a cool night with one violet light on the castle:

| Panel | Feeling | Light and palette | Value |
|---|---|---|---|
| 1. Garden | happiness, innocence, joy | golden-hour cream, honey, sage; his blue the only cool note | high key, soft contrast |
| 2. Bedside | confusion | two lights that disagree: cold grey window vs. a small warm candle; mauve-grey, colour drained | mid, muddy |
| 3. Grave | sadness, mourning, despair | blue-grey rain, almost no colour; the pink flower is the only warm thing | low key, flat |
| 4. Workshop | darkness, malevolence | near black; lit from below by a blue-violet flask, a sick green beside it | lowest key, hardest contrast |
| 5. Castle | revenge, adventure | moonlit navy and teal; violet windows; rim light on his cloak | night, clear silhouettes |

## Shape

- **Circles: safety, innocence.** Panel 1 is all round: the sun, the oak's crown, the round door and window,
  cabbages, sunflowers, round hills. His silhouette is round too (no hat, soft hair).
- **Rectangles: confinement, a world that stops making sense.** Panel 2: window, bed, wainscot, bottles, set on
  uneasy diagonals.
- **Verticals and empty space: grief.** Panel 3: a small kneeling figure, a tall bare tree, two thirds of the frame
  empty sky.
- **Triangles: threat.** Panel 4: conical flasks, hanging herbs like teeth, and now *his* pointed hat; his shadow on
  the wall is bigger than he is. Panel 5: spires and a sea of pines. The hero's silhouette has gone from a circle
  to a triangle.

## Composition

Rule of thirds on a 1024 x 576 frame (thirds at x 341/683, y 192/384); each panel balances a figure mass against
a setting mass across the frame:

1. The couple on the left third, the oak house on the right third, the sun high on the left.
2. Her face on the right third; him in front, between her and the cold window on the left third.
3. Him kneeling low on the left; grave and bare oak on the right; the sky left empty on purpose.
4. The glowing flask at the lower-left third crossing; him on the right third; his shadow filling the left wall.
5. Him from behind on a rock (lower left); the road leads the eye up through the forest to the castle on the right
   third, against the moon.

## Words

First person, plain, short, one line per panel. No names on screen except Morvane's.
