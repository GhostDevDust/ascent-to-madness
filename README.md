# Ascent to Madness

Morvane the Mad Archmage rules the Vale of Ashmere from his enchanted castle, and the dead won't stay buried. You are the last wizard of the Order, with a stick from the wood and a little fire. Go down through the castle and end him.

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
| Satchel | 7 8 9 0 use the item in that slot (controller: R3 / L3 the first two) |
| Opening | plays the first time you start; I on the title screen plays it again, Esc skips |
| Switch view | 1 2 3 / Tab |
| First person | ← → turn, PgUp / PgDn look up and down (Home levels out), A D strafe, click the view for mouse look (left = staff, right = spell button 1, middle = spell button 2) |
| Xbox controller | A staff · X / RT / RB the three spell buttons · LT cast rite · View next rite · B potion · Y explore/combat · LB map · left stick move · right stick look (swings the camera in HD-2D) · d-pad moves · Menu pause and spell builder. Rumbles when you're hit. |
| HD-2D | Q / E swing the camera, T tilt-shift on/off |
| Pixelate | P (per view) |
| Pause / spell builder / music | Esc / Esc / M |

## The opening

Two films play the first time you start (Esc skips each; I on the title screen plays them again), then you're on the road to the castle gate:

**1 · Morvane's entrance** (`shared/villain-cut.js`, 28 s): a skull in a graveyard, a violet pulse on the horizon, the skull's eyes catching fire, the dead rising, a rush across the land to Morvane floating over a ring of stones calling down lightning, villagers charging him and getting swatted away, his power turned on the camera, then the title.

**2 · The last wizard** (`shared/hero-cut.js`, 36.5 s): Brackenhollow, a warm storybook wood. The hero (black hair, your colour) lives in an old oak and coaxes a flower out of his garden. The pulse rolls over the hills, the birds go up, the gold drains away. Under the willow are his wife Elowen and their dog Pip (a flash of a golden evening with them); the violet gets into their graves and they climb out and come for him. He won't fight back... "Forgive me." He sets them free in his own colour (they go to warm light, not violet), kneels in the rain while two little lights circle him and rise, then his eyes open burning, the ground cracks with his power, "MORVANE.", and he walks out of the wood toward the castle.

Both are pure functions of time drawn with the shared toolkit `shared/cine.js` (lightning, glows, smears, two-tone impact frames, lettering, the frame player and a synth for the soundtracks), so they also export as video: `node tools/export-film.mjs villain|hero|prologue [v|h]` writes `exports/<name>-short.mp4` (1080×1920, text inside the Shorts/TikTok/Reels safe area) and `exports/<name>-16x9.mp4` (1920×1080), sound levelled for social apps. Watch them at http://localhost:8091/film.html?film=villain|hero|prologue (`&h` for 16:9). Backdrops: `tools/sd_villain.py` and `tools/sd_hero.py` (same SD setup as below; the hero's wood keeps its warm colours and the film darkens it in code).

The story panels below (`art/cutscene/`) are no longer part of the opening, but the code and art are kept.

## Growing stronger

**Levels.** Every kill gives experience (more for tougher things, and more on deeper floors; Vorthrax and Morvane give a lot). Each level fills your hearts and mana and offers **three gifts to choose from** (← → and Enter, 1 2 3, or click):

| | |
|---|---|
| Vigor | +1 heart (up to 5 times) |
| Deep Well | +2 mana (4) |
| Quick Mind | mana refills 25% faster (3) |
| Heavy Staff | staff strikes +1 damage (3) |
| Long Reach | staff reaches 20% further (2) |
| Spellblade | staff hits restore mana half the time |
| Might | all your damage +20% (3) |
| Swift Feet | move 8% faster (3) |
| Leech | a kill sometimes heals a heart (2) |
| Fortune | monsters drop items more often (3) |
| Thorns | whatever hurts you up close takes damage back (3) |
| Second Wind | once per floor, survive a killing blow |
| Herbalist | potions heal one more heart (2) |
| Echo | spells cost nothing one time in five |
| Far Sight | the scrying map drains half as much |
| Kindred | your familiar hits harder and fires faster (only once you have one) (3) |

**The satchel** holds four things, used with 7 8 9 0. Monsters drop them now and then, and so do urns (better things deeper down):

| | |
|---|---|
| Ether | refills your mana |
| Elixir | refills hearts and mana |
| Thunder Flask | lightning bursts out around you (3 damage and a stun to everything close) |
| Waystone | carries you straight to this floor's stairs |
| Seer's Eye | the whole floor appears on your map, secrets included |
| Phoenix Feather | works by itself: if you'd fall, you rise again where you stand, fully healed |
| Monster Egg | hatches a **familiar**: a little winged imp in your colours that hovers at your shoulder and spits bolts at whatever it can see. It grows (up to level 6) as it lands killing blows, and follows you down the stairs |

## Your colour

In the pause menu, the bottom row picks your colour (Verdant, Amethyst, Crimson, Azure, Gold, Frost, Ember, Ivory). It tints your robe, your staff's glow, every spell you cast and your familiar, in all three views. It's remembered, and it's set up so each player can have their own when multiplayer comes (`shared/theme.js`).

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

## Side view (B)

A fourth view of the castle, side-on like an old brawler (`shared/sideview.js`). It's only a camera: the game's own rules keep running, so enemies, spells, torches, doors and darkness all work as in the other views, and switching back (2 / Tab / B) puts you exactly where you were. ← → walk along the row you're in, ↑ ↓ step into and out of the depth of the room (that's how you go through a doorway in the back wall), and spells fly the way you face. Space hops (only how you're drawn: the castle's rules are flat) and the staff is J / Z here. You play Dust the wizard here (see the painted floor).

The picture is built from the map around you, column by column: the first wall north of you is the back wall (an archway where it opens onto a passage, the locked door, the portcullis, a torch sconce with its green flame when lit, now and then a window), pillars, bookshelves, urns, chests, items and creatures stand at their depth on the floor, and walls in your own row are the room's ends. Unlit rooms stay dark around your little light. The pieces (stone wall, archway, oak door, pillar, window, sconce) are painted by the local Stable Diffusion: `python tools/sd_castle_side.py [name ...] [--seed N]` draws a plain shape for each, has SD repaint it (img2img + canny ControlNet) and cuts it out with the shape's own mask, writing `art/castle-side/<name>.png`. `SIDEV=1 node tools/shot-side.mjs` takes screenshots of it in a few rooms (`SIDEV_ROOMS=1,3` picks them) and checks that walking and stepping into a room move you.

## Tricks with the views

- **Darkness:** most rooms start dark. Hit a wall torch with a fireball to light it, **hold a Fireball button** to raise a flame on your staff (a torch that lights the way and any torch it touches; it slowly uses mana), or wear an **Ember Cloak**. A tap still throws a fireball.
- **Heights:** ledges, stairs and a balcony. You can step down off an edge (a big fall hurts) but only climb by stairs.
- **The Folded Stair** (behind a second cracked wall in the Crypt Gate, south side): bridge 1 only exists in **HD-2D with the camera turned two steps left (Q Q)**; bridge 2 only exists **from above (top-down)**. Switch views while standing on one and you drop through. Or cast **Levitate** nearby: the stones of both walkways float into place for 7 seconds, in every view. A heart container waits on the balcony.
- **Gargoyles** perch up high. Shots in top-down and HD-2D fly under them; in **first person, look up** (mouse / PgUp / right stick) and your shots and lightning follow your aim. Thunderclap reaches them from any view, and Lift plucks them off the perch.

## The lost wood

The dead wood surrounds the castle on every side, and you can walk into it anywhere. Head away from the castle and the fog thickens, the sky goes dark and the trees all start to look the same. After 100 to 300 steps the wood quietly turns you around: you keep walking, the fog thins, and the castle rises out of it in front of you. The camera swings back to its usual angle when you step out of the trees.

How it works (`shared/game.js`, "the lost wood"): the wood is one 6x6 tile of trees (`WOOD` in `level1.js`) repeated everywhere and symmetric under quarter turns, and every tree is the same tree turned to face away from its tile's centre. Deep in (11+ tiles from the clearing or the castle) the fog hides everything further than that, so any two deep spots that match the pattern look identical. The game uses that two ways: while you wander it shifts you by whole tiles to keep you inside a "deep box" (so the wood never ends), and when your steps run out it jumps you, turned by a quarter turn if needed, to the rim of the deep wood facing the castle gate. Enemies near you and shots in flight come along, and the camera is moved by exactly the same amount, so nothing on screen jumps. The top-down map is always north-up, so there the jump never turns you.

## The deeper floors

The stairs at the end of the Lower Halls lead up into a tower that's never the same twice. Every floor below is generated fresh when you arrive (`shared/floorgen.js`): 8-10 rooms of different kinds (pillared halls, libraries, crypts full of urns, slime cisterns with a potion floating over them, chapels with a carpet runner, plain cells), joined by corridors. Most rooms start dark, with torches to light. There are urns, a chest or two (potions, heart containers, and the Runed Staff or Ember Tome if you skipped them), sometimes a cracked wall hiding an alcove (Disenchant it), and any scroll you missed turns up somewhere. The stairs down are in the room furthest from where you arrive. Walking onto them takes you straight down.

**Getting harder:** every 2-3 floors (floors 4, 6, 9, 11, 14…) the dead grow stronger: +40% health per tier, a little faster, more of them per room, skeletons get back up sooner, gargoyles start appearing from floor 4, and from floor 9 they hit for two hearts. A banner tells you when it happens.

**Floor 5: the Throne of Morvane.** The stairs lie behind his throne, sealed while he lives. Step in and he speaks, then fights: he blinks around the room (get close and he flicks away), throws rings of green fire (slip through a gap) and fans of it at you, raises skeletons and hollows to fight for him, and at half health shouts "Enough!" and adds a spinning spiral and faster everything. He can't be frozen, lifted or knocked back; ice and Lift only make him falter. When he falls the vale is free: an ending, and then the stairs open, and the castle goes on down, endless, for as long as you last.

If you fall on a deeper floor you rise again at the last room you entered on that floor. The top-left corner shows the floor you're on and the deepest you've reached (remembered between runs).

## Ascent to madness

Past the Lower Halls the stairs go **up**, into Morvane's tower, and the tower gets into your head. Every floor rolls its own disturbances (`shared/madness.js`), more and stronger the higher you climb: madness goes from 0 on floor 2 to 1 on floor 12. Subtle at first (a style flickers through for a frame, the narrator remembers the floor a little wrong), then the whole floor changes how it looks, the views slip by themselves, the scrying map forgets places and invents others, rooms are never called the same thing twice, you walk on the ceiling, colours melt and leave trails, and the pause menu forgets its words and starts writing footnotes. Only how a floor is *shown* is random in those; the floor plans themselves are checked so the stairs can always be reached (`reachable()` in `shared/madfloors.js`, fuzzed over thousands of floors).

| Disturbance | |
|---|---|
| Looks | the floor slips into another look: a handheld long ago (four greens), four colours (CGA), too real (film: no pixels, grain, washed colour), melting (acid). High up they switch while you play |
| Flicker | for a frame or two another look shows through |
| Acid | colours drift and breathe, the picture swims, everything leaves trails; at the top it folds into a kaleidoscope |
| Ceiling | you walk on the ceiling (first person rolls over, HD-2D and the map turn upside down; the controls follow the screen) |
| Other yous | a reflection across the room, an echo of where you were a moment ago, and one walking a path you took long ago |
| The shed | a little stone shed in a room. Step inside: a great hall, with a chest. In the middle of the hall stands the same little shed, and it opens onto the hall you're already in |
| The stair without end | the stairs up are a long climb in their own shaft, and after the third landing they quietly put you back a flight (the camera moves with you, so nothing jumps). They never end... except in the scrying map (1), which doesn't lie: walk them with the map open and you reach the top. After 13 loops they give up |
| Winter | the stairs come out on the road in front of the castle: the first night, years later, in snow. The stairs on are just inside the gate |
| The one-sided corridor | a Möbius ring: cross the rune-line seam and you're on the other side, on the ceiling. The portcullis to the stairs only exists from there |
| The painted floor | the tower turns on its side: a side-scrolling stage along a ruined battlement, drawn like an old ink print (see below) |
| The pause menu | its words go wrong ("Paused" becomes "Stopped?"), then garble, then a rant leaks in like House of Leaves: footnotes, crossings-out, the word *tower* always in violet, text running sideways |
| Narration | a voice remembering this climb, after Gene Wolfe's Book of the New Sun: he swears he forgets nothing, and he's not telling you everything |
| The memories | two short films (`shared/memory-cut.js`): at the foot of the tower, another telling of why you came; high up, a telling in which the dead had your colour in their eyes, the villagers were running from the wood, and Morvane wept at the willow. Lines that matter have variants, so no two climbs remember it the same way |

### The painted floor

From floor 4 up, a floor can turn on its side (`shared/sidescroll.js`): instead of the three views you get a side-scrolling stage, Castlevania-style, along a ruined battlement high on the tower. It's drawn like an old ink print (after the cover art it was modelled on): a red-orange world with two suns (sometimes they blink), yellow cloud banks, a ruined castle far off, every stone inked and hatched, the dead in mint teal, and grain over everything. You keep your colour, hearts, mana, level, perks, potions and spell builds.

| | |
|---|---|
| Walk · jump | ← → (A D) · Space / ↑ / W (hold for a higher jump; controller: stick or d-pad, A) |
| Drop through a ledge | ↓ + jump |
| Staff | J / Z (controller X). It reaches like a whip, knocks thrown bones out of the air and smashes candles (hearts, mana, sometimes a potion) |
| Spells | K L ; (controller RT RB Y): each button's build works here too. Bolts fly straight (fire burns bones, ice freezes, lightning jumps to a second enemy, lift floats them); Area hits everything round you; Self is Ember Cloak, Ice Armor, Quickening, or **Levitate, which lets you hover** (hold jump to rise) |
| Heal · potion | F · R |

Skeletons throw bones, and fall apart into twitching heaps that get back up unless you burn them (fire or lightning). Bats swoop, hollows drift through the walls. Falling off the edge costs a heart and puts you back where you last stood. Two braziers on the way take your flame and become where you rise if you fall. The door in the great wall at the east end goes on up the tower. Views 1-3 don't apply here.

**Afterimages.** When you jump (or hover, or run Quickened) a trail of coloured outlines of you follows behind, cycling round the colour wheel from your spell colour and fading over about 0.4 s (`createTrail()` in `shared/dust-sprite.js`; the castle's side view uses it too).

**Dust and the painted art.** The hero on this floor is Dust from Kritikal Hit: his digitized video body (`art/dust/body.png` + `body.json`, copied from the live game's `faces/dustin/`), made a wizard by `python tools/dust_wizard.py` (every frame keeps his real moves; a big, heavy, baggy robe (broad shoulders under a rounded mantle, wide bell sleeves, an A-line body flaring to the floor in deep uneven folds that sweep back when he walks or jumps, a rope belt), boots, a tall crooked wide-brimmed hat and a root-ball staff in his front fist, written in marker colours that `shared/dust-sprite.js` paints in your colour and repaints when you change it; it writes `art/dust/wizard.png` + `wizard.json` and a `wizard-preview.png`), drawn with an ink outline (idle, walk, jump, crouch, a heavy punch for the strike, the fireball push for spells, hit, fall). The wizard is the fallback while the sheet loads. The backdrop (ruined castle, two suns, clouds) and the stone in the blocks are painted by the local Stable Diffusion: `node tools/export-pano.mjs` saves the code-drawn backdrop, `python tools/sd_painted.py pano [seed] [denoise]` repaints it in four blended tiles (img2img + canny ControlNet), `python tools/sd_painted.py stone [seed]` paints the stone from a flat brick grid, and `python tools/sd_painted.py pick <file>` makes a candidate the one the game loads (`art/painted/backdrop.jpg`, `stone.jpg`). Without those files the floor falls back to the drawn layers.

**Other looks (look-dev).** `python tools/sd_painted.py pano 4242 <look>` paints the same backdrop as `watercolor` (dusk washes), `ember` (watercolor in the floor's reds) or `gothic` (a dark moonlit oil painting); each recolours the source first and has its own prompt. http://localhost:8091/paint-demo.html shows them under a live shader with Dust walking the battlement: the wash swirls slowly (a curl-noise drift, strongest in the sky, light on buildings), pigment bleeds along the swirl, wet edges darken, paper grain, drifting fog. 1-4 switch looks, sliders tune it; `node tools/shot-paint.mjs` screenshots each look. Not wired into the game yet.

The stage is made in chunks that are always crossable (a jump clears about 3.7 tiles up and 4 across); `BOT=1 node tools/shot-side.mjs` runs a bot that holds right and jumps at walls and edges across 12 random stages and reports whether it reached the door. `node tools/shot-side.mjs` takes screenshots (needs the server running), `KEYS=1` drives it with real key presses, death and rising included.

**Demos:** on the title screen press **N** for a list; each puts you on a floor with one disturbance on (plus "the top of the tower", everything at once, and the two memory films). Films: http://localhost:8091/film.html?film=memory1 (or memory2, `&seed=` picks the variants).

## The painted enemies

Skeletons and hollows are painted by the local Stable Diffusion (`python tools/sd_enemies.py [skeleton|wraith] [--seed N]`) and used in every view (`shared/enemy-art.js`; the old drawings are the fallback). The skeleton is a real sprite sheet: a little rig in the script draws a properly proportioned skeleton in each pose (8 walk frames, a wind-up and a throw, the bone heap), SD repaints every frame with the same seed and prompt (img2img + canny ControlNet), and the drawing's own outline cuts it out. The hollows became wraiths: tall hooded things in shredded robes with nothing under the hood and long bony hands, drifting and reaching; the game ripples the rags, bobs them, trails dark smoke behind them and gives them a faint cold rim so they show in dark rooms. Warm colours SD sneaks in are pulled out (`tame()`), keeping the castle's palette. On the painted floor they're tinted the floor's sea-green.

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
- `shared/theme.js`: your colour (robe and spell ramps written into the painter and the sprite palette).
- `art/cutscene/`: the opening's pixel-art paintings; `tools/sd_cutscene.py` makes them.
- `shared/floorgen.js`: makes the deeper floors (floor 5, `THRONE`, gets Morvane's throne room) (`generateFloor(floor, player)`) in the same shape as `level1.js`; `tierOf(floor)` is the difficulty step.
- `shared/game.js`: all game rules (player, levels and perks (`PERKS`), the satchel (`ITEMS`), the familiar, enemies, Vorthrax and Morvane, shots, spell builds and rites, items, doors, checkpoints). No drawing. `BUILDS` / `PRESETS` at the top list the twelve builds and the presets.
- `shared/painter.js`, `shared/hd-wizard.js`, `shared/dragon-art.js`, `shared/creatures.js`: the detailed shaded sprites (HD-2D wizard, the dragon, hollows, skeletons, spiders, slimes, bats). Preview them all at http://localhost:8091/tools/sheet.html
- `shared/art.js`: palette, every sprite and tile (drawn in code from character grids), sound effects and music.
- `shared/view-top.js`: the 160×144 top-down renderer.
- `shared/sidescroll.js`: the painted floor: stage generator, its own platformer rules and the ink-print drawing (backdrops painted once per stage, figures drawn live).
- `shared/world3d.js`: the three.js castle used by HD-2D and first person, plus the post-processing (tilt-shift, bloom, vignette).
- `shared/outdoors.js`: the grounds outside in 3D: night sky, moon and clouds, the castle's west face (battlements, glowing windows, gate towers, keep, spire), instanced dead trees, graveyard, fence, lamp posts, mist, bats, distant lightning. In HD-2D, trees and gate towers between the camera and you sink out of the way, and the upper castle hides once you're inside.
- `vendor/`: three.js 0.187.
