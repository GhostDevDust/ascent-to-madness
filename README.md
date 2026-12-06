# Dark Castle

A wizard in a dark castle, seen three ways: top-down handheld, HD-2D, and first person. Press 1, 2 or 3 at any time to switch; you stay in the same spot, facing the same way.

**Play:** double-click `Play.cmd` (starts a tiny local server and opens http://localhost:8091). Module scripts need http, so opening `game.html` straight from disk won't work.

## Controls

| | |
|---|---|
| Move | Arrows / WASD |
| Staff strike | Space / J / Z (a frozen enemy shatters for double damage) |
| Spell buttons | K · L · ; (or X · C · V). Each holds a spell build; set them in the pause menu |
| Rites | F casts the chosen rite · 4 Heal · 5 Disenchant · 6 Enchant · G / mouse wheel next |
| Drink a potion | R (+2 hearts; carry up to 3) |
| Switch view | 1 2 3 / Tab |
| First person | ← → turn, PgUp / PgDn look up and down (Home levels out), A D strafe, click the view for mouse look (left = staff, right = spell button 1, middle = spell button 2) |
| Xbox controller | A staff · X / RT / RB the three spell buttons · LT cast rite · View next rite · B potion · Y explore/combat · LB map · left stick move · right stick look (swings the camera in HD-2D) · d-pad moves · Menu pause and spell builder. Rumbles when you're hit. |
| HD-2D | Q / E swing the camera, T tilt-shift on/off |
| Pixelate | P (per view) |
| Pause / spell builder / music | Esc / Esc / M |

## Spell builds

Every spell is an **element** plus a **shape**, and each of the three spell buttons holds one. Open the pause menu (Esc / Menu) to change them: ↑ ↓ pick a row, ← → change it (or click the arrows). Presets (Pyromancer, Frost Warden, Spellblade, Stormcaller, Skywalker) fill all three buttons at once. Your builds are remembered between runs.

You start with **Fire** and **Ice**. The Scroll of Lightning (Silent Library) and the Scroll of Levitate (Hall of Pillars) add those elements; Levitate goes straight onto the third button, because it's how you cross things.

| | Projectile | Area (around you) | Self |
|---|---|---|---|
| **Fire** | **Fireball** (1): flies straight, lights torches, smashes urns; the Ember Tome makes it explode. Hold the button for a staff flame (a torch that slowly uses mana) | **Fire Ring** (3): 2 damage to everything close, burns bones, lights torches | **Ember Cloak** (2): 8 s ablaze: you light the way like a torch, catch torches you pass, and burn whatever touches you |
| **Ice** | **Frost Shard** (1): freezes what it hits; slime it flies over turns to ice you can walk on (10 s) | **Frost Nova** (3): freezes everything around you and the slime at your feet | **Ice Armor** (3): blocks the next two hits and freezes whoever struck you |
| **Lightning** | **Chain Lightning** (2): instant, leaps between enemies, stuns, burns bones | **Thunderclap** (3): strikes up to four enemies around you, high or low (gargoyles too) | **Quickening** (2): 6 s of speed; staff strikes shock (+1 damage, stun) |
| **Levitate** | **Lift** (2): an orb that leaves its target floating helpless for 3 s, then drops it; plucks gargoyles off their perches (they shatter) | **Updraft** (3): lifts every enemy around you, and floats broken walkways into place | **Levitate** (2): float for 4 s over slime; lifts broken walkways nearby |

Combos: freeze something, then hit it with the staff to shatter it. Fire thaws frozen enemies. The dragon is too big to freeze or lift: those just make it stagger.

## Rites

| Rite | Mana | |
|---|---|---|
| Heal | 3 | +1 heart |
| Disenchant | 2 | a wave that unmakes magic in front of you: opens cracked walls (the only way), hurts hollows, cracks gargoyles, undoes conjured stone |
| Enchant | 3 | conjures stone for 10 s, 1-2 tiles ahead: a wall across your path (blocks enemies and their fire), a slab path over slime, or a block on a pressure plate |

You start with Heal and Disenchant. The Scroll of Enchant waits in the hidden passage behind the Crypt Gate's cracked wall. The Ossuary's chest is caged: put a conjured block on the pressure plate in the corner to lift the bars. A potion floats over the Hall of Pillars' slime pit, and another over the bog outside: freeze it, or levitate.

## Views

- **1 · Scrying map** (the handheld view): only shows places you've explored, shows enemies through walls, and marks cracked walls you've walked past. The world slows to a crawl while it's open, but it draws on your mana, and you can't attack in it. Paths drawn on the map are real while you're looking at it.
- **2 · Explore** (HD-2D): looking around and solving puzzles.
- **3 · Combat** (first person): fighting, aiming up and down, reading runes.
- **Tab** switches explore / combat; **1** opens and closes the map.

## Tricks with the views

- **Darkness:** most rooms start dark. Hit a wall torch with a fireball to light it, **hold a Fireball button** to raise a flame on your staff (a torch that lights the way and any torch it touches; it slowly uses mana), or wear an **Ember Cloak**. A tap still throws a fireball.
- **Heights:** ledges, stairs and a balcony. You can step down off an edge (a big fall hurts) but only climb by stairs.
- **The Folded Stair** (behind a second cracked wall in the Crypt Gate, south side): bridge 1 only exists in **HD-2D with the camera turned two steps left (Q Q)**; bridge 2 only exists **from above (top-down)**. Switch views while standing on one and you drop through. Or cast **Levitate** nearby: the stones of both walkways float into place for 7 seconds, in every view. A heart container waits on the balcony.
- **Gargoyles** perch up high. Shots in top-down and HD-2D fly under them; in **first person, look up** (mouse / PgUp / right stick) and your shots and lightning follow your aim. Thunderclap reaches them from any view, and Lift plucks them off the perch.

## The lost wood

The dead wood surrounds the castle on every side, and you can walk into it anywhere. Head away from the castle and the fog thickens, the sky goes dark and the trees all start to look the same. After 100 to 300 steps the wood quietly turns you around: you keep walking, the fog thins, and the castle rises out of it in front of you. The camera swings back to its usual angle when you step out of the trees.

How it works (`shared/game.js`, "the lost wood"): the wood is one 6x6 tile of trees (`WOOD` in `level1.js`) repeated everywhere and symmetric under quarter turns, and every tree is the same tree turned to face away from its tile's centre. Deep in (11+ tiles from the clearing or the castle) the fog hides everything further than that, so any two deep spots that match the pattern look identical. The game uses that two ways: while you wander it shifts you by whole tiles to keep you inside a "deep box" (so the wood never ends), and when your steps run out it jumps you, turned by a quarter turn if needed, to the rim of the deep wood facing the castle gate. Enemies near you and shots in flight come along, and the camera is moved by exactly the same amount, so nothing on screen jumps. The top-down map is always north-up, so there the jump never turns you.

## The deeper floors

The stairs at the bottom of the Lower Halls lead down into a castle that's never the same twice. Every floor below is generated fresh when you arrive (`shared/floorgen.js`): 8-10 rooms of different kinds (pillared halls, libraries, crypts full of urns, slime cisterns with a potion floating over them, chapels with a carpet runner, plain cells), joined by corridors. Most rooms start dark, with torches to light. There are urns, a chest or two (potions, heart containers, and the Runed Staff or Ember Tome if you skipped them), sometimes a cracked wall hiding an alcove (Disenchant it), and any scroll you missed turns up somewhere. The stairs down are in the room furthest from where you arrive. Walking onto them takes you straight down.

**Getting harder:** every 2-3 floors (floors 4, 6, 9, 11, 14…) the dead grow stronger: +40% health per tier, a little faster, more of them per room, skeletons get back up sooner, gargoyles start appearing from floor 4, and from floor 9 they hit for two hearts. A banner tells you when it happens.

If you fall on a deeper floor you rise again at the last room you entered on that floor. The top-left corner shows the floor you're on and the deepest you've reached (remembered between runs).

## Level 1: The Lower Halls

The Graveyard Road (start, outside: a moonlit road through a dead wood and a fenced graveyard, a bog with a potion in it, lamp posts, and the castle's west face towering over you, with gate towers, a keep and a needle spire) → the castle gate → Crypt Gate → Hall of Pillars (hollows) → Silent Library (a cracked wall that only shows its rune in first person; break it for the **Ember Tome**) → Ossuary (skeletons; a chest with the **Runed Staff**) → Chapel of Bones (**Vorthrax the Gloom Wyrm**, a dragon; the portcullis drops behind you) → its key opens the iron door → Stair Vault (exit).

- **Hollows**: ghosts that drift at you and hurt on touch. 2 hits.
- **Skeletons**: wind up a strike (green ring on the floor = step back). Knocked apart by the staff, they get back up after 5 s unless you burn the bones with a fireball.
- **Spiders**: hang from the ceiling on a silk thread and drop when you come close, then skitter at you in zig-zags. When one crouches (a wide ring on the floor) it's about to pounce: get out of the ring. 2 hits. Lurk in libraries and crypts.
- **Slimes**: hop toward you and hurt on touch. Kill a big one and it bursts into two quick little ones. 3 hits (the little ones 1). Ooze out of slime pits.
- **Bats** (harmless): roost under the ceiling (look up in first person) and burst into flight when you walk under them. Cobwebs hang in the corners of rooms.
- **Vorthrax the Gloom Wyrm**: a slow, heavy body with a long neck that weaves like a snake. It coils and bites (a ring marks where; its head lingers low afterwards, so hit it then) and rears up to sweep green fire after you (run across the stream). The head takes 1.5x damage. Faster and wider fire at half health. Drops the key.
- **Upgrades**: Ember Tome (fireballs explode, 2 damage, splash). Runed Staff (2 damage, longer and wider swing). Both systems take more levels later.
- You come back at the last room you entered if you fall; a boss fight resets.

## Code

- `game.html`: the page: input, view switching and camera swoops, HUD, messages, the first-person staff.
- `shared/level1.js`: the map (one character per tile, legend at the top) and room names. The map is built from blocks: the lost wood (generated from `WOOD`), the grounds outside (`OUTSIDE`), the castle (`CASTLE`), and more wood around all of it. Castle rooms and structures are written in castle coordinates and shifted by `OX` / `OY`. Edit the strings to change the level.
- `shared/floorgen.js`: makes the deeper floors (`generateFloor(floor, player)`) in the same shape as `level1.js`; `tierOf(floor)` is the difficulty step.
- `shared/game.js`: all game rules (player, enemies, boss, shots, spell builds and rites, items, doors, checkpoints). No drawing. `BUILDS` / `PRESETS` at the top list the twelve builds and the presets.
- `shared/painter.js`, `shared/hd-wizard.js`, `shared/dragon-art.js`, `shared/creatures.js`: the detailed shaded sprites (HD-2D wizard, the dragon, hollows, skeletons, spiders, slimes, bats). Preview them all at http://localhost:8091/tools/sheet.html
- `shared/art.js`: palette, every sprite and tile (drawn in code from character grids), sound effects and music.
- `shared/view-top.js`: the 160×144 top-down renderer.
- `shared/world3d.js`: the three.js castle used by HD-2D and first person, plus the post-processing (tilt-shift, bloom, vignette).
- `shared/outdoors.js`: the grounds outside in 3D: night sky, moon and clouds, the castle's west face (battlements, glowing windows, gate towers, keep, spire), instanced dead trees, graveyard, fence, lamp posts, mist, bats, distant lightning. In HD-2D, trees and gate towers between the camera and you sink out of the way, and the upper castle hides once you're inside.
- `vendor/`: three.js 0.187.
