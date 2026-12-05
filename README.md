# Dark Castle

A wizard in a dark castle, seen three ways: top-down handheld, HD-2D, and first person. Press 1, 2 or 3 at any time to switch; you stay in the same spot, facing the same way.

**Play:** double-click `Play.cmd` (starts a tiny local server and opens http://localhost:8091). Module scripts need http, so opening `game.html` straight from disk won't work.

## Controls

| | |
|---|---|
| Move | Arrows / WASD |
| Staff strike | Space / J |
| Cast spell | K / X (mana refills on its own) |
| Change spell | L, mouse wheel, or 4 Fireball · 5 Lightning · 6 Heal · 7 Levitate |
| Drink a potion | R (+2 hearts; carry up to 3) |
| Switch view | 1 2 3 / Tab |
| First person | ← → turn, PgUp / PgDn look up and down (Home levels out), A D strafe, click the view for mouse look (left = staff, right = fireball) |
| Xbox controller | A staff · X or RT cast · RB next spell · B potion · Y next view · LB previous view · left stick move · right stick look (swings the camera in HD-2D) · d-pad moves · Menu pause · View pixelate. Rumbles when you're hit. |
| HD-2D | Q / E swing the camera, F tilt-shift on/off |
| Pixelate | P (per view) |
| Pause / music | Esc / M |

## Spells

| Spell | Mana | |
|---|---|---|
| Fireball | 1 | flies straight; the Ember Tome makes it explode |
| Lightning | 2 | instant; hits the nearest enemy in front and jumps to two more; stuns, burns bones, interrupts the dragon |
| Heal | 3 | +1 heart |
| Levitate | 2 | float for 4 s over slime pits; drop back to solid ground if it runs out over slime |
| Disenchant | 2 | a wave that unmakes magic in front of you: opens cracked walls (the only way now), hurts hollows, cracks gargoyles, undoes conjured stone |
| Enchant | 3 | conjures stone for 10 s, 1-2 tiles ahead: a wall across your path (blocks enemies and their fire), a slab path over slime, or a block on a pressure plate |

You start with Fireball, Heal and Disenchant. The Scroll of Enchant waits in the hidden passage behind the Crypt Gate's cracked wall. The Ossuary's chest is caged: put a conjured block on the pressure plate in the corner to lift the bars. The Scroll of Levitate is in the Hall of Pillars (a potion floats out in its slime pit) and the Scroll of Lightning is in the Silent Library.

## Views

- **1 · Scrying map** (the handheld view): only shows places you've explored, shows enemies through walls, and marks cracked walls you've walked past. The world slows to a crawl while it's open, but it draws on your mana, and you can't attack in it. Paths drawn on the map are real while you're looking at it.
- **2 · Explore** (HD-2D): looking around and solving puzzles.
- **3 · Combat** (first person): fighting, aiming up and down, reading runes.
- **Tab** switches explore / combat; **1** opens and closes the map.

## Weaving spells

Pick a spell (4-9), then **Shift + another spell's number** to weave it in, then cast. A weave costs one less mana than both spells. A plain number key goes back to a single spell. Controller: hold LT and press RB.

| Weave | |
|---|---|
| Fireball + Lightning | **Storm Orb**: a fireball that bursts into chain lightning |
| Fireball + Levitate | **Wisp**: a floating flame that lights the room (and torches) and burns what comes close, for 20 s |
| Fireball + Heal | **Purging Flame**: a ring of fire that sears the undead and heals you |
| Heal + Lightning | **Quickening**: +1 heart and a burst of speed |
| Heal + Levitate | **Ward**: a bubble that blocks the next two hits |
| Levitate + Lightning | **Skybolt**: lightning that arcs up to anything perched above you, in any view |
| Fireball + Enchant | **Flame Wall**: a line of fire on the floor that burns anything crossing it |

Discovered weaves are listed in the pause menu.

## Tricks with the views

- **Darkness:** most rooms start dark. Hit a wall torch with a fireball to light it, or **hold the cast button with Fireball selected** to raise a flame on your staff (a torch that lights the way and any torch it touches; it slowly uses mana). A tap still throws a fireball.
- **Heights:** ledges, stairs and a balcony. You can step down off an edge (a big fall hurts) but only climb by stairs.
- **The Folded Stair** (behind a second cracked wall in the Crypt Gate, south side): bridge 1 only exists in **HD-2D with the camera turned two steps left (Q Q)**; bridge 2 only exists **from above (top-down)**. Switch views while standing on one and you drop through. Or cast **Levitate** nearby: the stones of both walkways float into place for 7 seconds, in every view. A heart container waits on the balcony.
- **Gargoyles** perch up high. Shots in top-down and HD-2D fly under them; in **first person, look up** (mouse / PgUp / right stick) and your fireballs and lightning follow your aim.

## Level 1: The Lower Halls

Crypt Gate (start) → Hall of Pillars (hollows) → Silent Library (a cracked wall that only shows its rune in first person; break it for the **Ember Tome**) → Ossuary (skeletons; a chest with the **Runed Staff**) → Chapel of Bones (**Vorthrax the Gloom Wyrm**, a dragon; the portcullis drops behind you) → its key opens the iron door → Stair Vault (exit).

- **Hollows**: ghosts that drift at you and hurt on touch. 2 hits.
- **Skeletons**: wind up a strike (green ring on the floor = step back). Knocked apart by the staff, they get back up after 5 s unless you burn the bones with a fireball.
- **Vorthrax the Gloom Wyrm**: a slow, heavy body with a long neck that weaves like a snake. It coils and bites (a ring marks where; its head lingers low afterwards, so hit it then) and rears up to sweep green fire after you (run across the stream). The head takes 1.5x damage. Faster and wider fire at half health. Drops the key.
- **Upgrades**: Ember Tome (fireballs explode, 2 damage, splash). Runed Staff (2 damage, longer and wider swing). Both systems take more levels later.
- You come back at the last room you entered if you fall; a boss fight resets.

## Code

- `game.html`: the page: input, view switching and camera swoops, HUD, messages, the first-person staff.
- `shared/level1.js`: the map (one character per tile, legend at the top) and room names. Edit the strings to change the level.
- `shared/game.js`: all game rules (player, enemies, boss, shots, items, doors, checkpoints). No drawing.
- `shared/painter.js`, `shared/hd-wizard.js`, `shared/dragon-art.js`: the detailed shaded sprites (HD-2D wizard, the dragon). Preview them all at http://localhost:8091/tools/sheet.html
- `shared/art.js`: palette, every sprite and tile (drawn in code from character grids), sound effects and music.
- `shared/view-top.js`: the 160×144 top-down renderer.
- `shared/world3d.js`: the three.js castle used by HD-2D and first person, plus the post-processing (tilt-shift, bloom, vignette).
- `vendor/`: three.js 0.187.
