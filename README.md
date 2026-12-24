# Ascent to Madness

Morvane the Mad Archmage rules the Vale of Ashmere from his enchanted castle, and the dead won't stay buried. You are the last wizard of the Order, with a stick from the wood and a little fire. Go down through the castle and end him.

A wizard in a dark castle and up a tower that gets stranger as you climb. Each floor is seen its own way: HD-2D explore, first person, side-on, an old handheld map, or an ink-print platformer.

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
| First person | ← → turn, PgUp / PgDn look up and down (Home levels out), A D strafe, click the view for mouse look (left = staff, right = spell button 1, middle = spell button 2) |
| Xbox controller | A staff · X / RT / RB the three spell buttons · LT cast rite · View next rite · B potion · left stick move · right stick look (swings the camera in HD-2D) · d-pad moves · Menu pause and spell builder. Rumbles when you're hit. |
| HD-2D | Q / E swing the camera, T tilt-shift on/off |
| Pixelate | P (per view) |
| Pause / spell builder / music | Esc (or the pause button, top right) / Esc / M. In first person with mouse look on, the browser takes Esc to free the mouse; the game pauses when that happens, so one press always pauses |

## The opening

One film plays the first time you start (Esc skips; I on the title screen plays it again), told by the hero, then you're on the road to the castle gate. It's five painted panels in the manner of The Witcher 3's storybook cutscenes: each painting is cut into depth layers that drift apart as the camera pushes in slowly, with small live touches on top, ink-wash dissolves between panels, and one plain line of narration each (`shared/story-cut.js`, about 58 s):

1. **The garden** (happiness): he kneels in the garden under the old oak and gives his wife a pink flower. Pollen, butterflies.
2. **The bedside** (confusion): she lies ill; he holds her hand and can't make sense of it. Out of the window, far off, a castle with a violet light. A candle that won't sit still.
3. **The grave** (despair): rain, a bare oak, a grave with no name, the pink flower on it, a crow with a violet eye.
4. **The workshop** (malevolence): "The sickness came from the castle. From Morvane." Lit from below by a blue-violet flask, his shadow huge on the wall. Fumes.
5. **The castle** (revenge): from behind, on a rock, hat and cloak and staff; the road climbs through the forest to the castle against the moon. Mist, bats. Then the title.

The art direction (colour script, shape language, composition) is in `docs/OPENING-STORY.md`. His colour is dusty blue, hers dusty rose, Morvane's violet. The panels come from `tools/sd_story.py`: each is drawn in code as depth layers, then Stable Diffusion paints it held to the drawing's own line art (one painting per layer, each with everything behind it, so nothing is missing when the layers slide apart), pulled back toward the drawing's colours, with his hair, faces and the pink flower put back on after. `python tools/sd_story.py src|paint|cut [scene]`; stills with `node tools/shot-story.mjs 3 12.5 ...`; watch at http://localhost:8091/film.html?film=story; video with `node tools/export-film.mjs story` (exports/opening-16x9.mp4).

The older films still exist as demos and Shorts: **Morvane's entrance** (`shared/villain-cut.js`, 28 s) and **The last wizard** (`shared/hero-cut.js`, 36.5 s: the pixel-art version of the hero's story, with the skeleton battle). Both are pure functions of time drawn with `shared/cine.js`, and export as video: `node tools/export-film.mjs villain|hero|prologue [v|h]` writes `exports/<name>-short.mp4` (1080×1920) and `exports/<name>-16x9.mp4` (1920×1080). Watch them at http://localhost:8091/film.html?film=villain|hero|prologue (`&h` for 16:9). Backdrops: `tools/sd_villain.py` and `tools/sd_hero.py`.

The story panels below (`art/cutscene/`) are no longer part of the opening, but the code and art are kept.

## Growing stronger

There are no levels. You grow by what you find: heart containers, the Runed Staff and the Ember Tome, scrolls, and **rings and amulets** (in the spirit of Azure Dreams). You wear **two rings** (one on each hand) and **one amulet**; a ring you pick up goes straight on if a hand is free, otherwise it goes in your pack. The pause menu's **What you wear** row puts things on and takes them off (Enter or click; putting on a third ring takes off the one that went on first). Everything you've found stays with you, up to twelve things, and two of the same ring stack. Putting on a heart ring gives you an empty heart to fill; taking it off takes the heart away.

They turn up in chests (most floors have one or two, and the puzzles' little treasures are mostly rings), now and then where something died or an urn broke, and the bosses leave them: **Vorthrax drops your first ring** (the Ring of the Oak) beside his key, **the kraken leaves one** with a heart container, and **Morvane leaves an amulet**. Armoured knights drop things more often than the dead do. Deeper floors can give the rarer ones (`from` in `GEAR`, `shared/game.js`); you're mostly offered things you don't have yet.

| Ring | |
|---|---|
| Ring of the Oak | +1 heart |
| Ring of the Deep Well | +2 mana |
| Quickmind Ring | your mana refills half again as fast |
| Iron Knuckle | your staff strikes 1 harder |
| Hare's Ring | you move a sixth faster |
| Herbalist's Ring | potions heal one more heart |
| Magpie Ring | the dead and the urns leave more behind |
| Ring of Long Reach | your staff reaches a third further (floor 2 up) |
| Spellblade Ring | staff hits give back mana, half the time (2 up) |
| Bloodstone | a kill heals a heart, one time in four (2 up) |
| Thorn Ring | whatever hurts you up close is hurt back (2 up) |
| Ember Ring | your fire spells burn 1 harder (2 up) |
| Frost Ring | what you freeze stays frozen half again as long (2 up) |
| Feather Ring | Levitate lasts two seconds longer (2 up) |
| Storm Ring | your lightning strikes 1 harder and leaps further (3 up) |
| Echo Ring | a spell costs nothing, one time in five (3 up) |
| Kindred Ring | your familiar hits harder and spits faster (3 up) |

| Amulet | |
|---|---|
| Lantern Amulet | you carry a bright light of your own |
| Heartwood Amulet | +2 hearts (2 up) |
| Warden's Amulet | every floor, you arrive in Ice Armor (3 up) |
| Amulet of Might | all your damage +30% (3 up; Morvane's) |
| Amulet of Second Wind | once a floor, a blow that would kill you doesn't (3 up) |

The HUD shows what you wear under your hearts (two round slots and a square one). Rings are drawn smooth in code (`shared/gear-art.js`): a gold or iron band with a cut gem in the ring's colour; the old handheld views use small pixel ones. `node tools/gear-check.mjs` picks a few up, checks what they do and swaps them in the pause menu.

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

Below the colours is a **level select** for testing: floors 1 to 16 (1 is the castle, 12 is Morvane's throne, with a crown) and a row of the tower's special floors (the same list as the title screen's demos: winter, side, Möbius, stairs and so on). Click one, or ↓ into the rows, ← → and Enter. You keep your wizard and everything you carry. Rooms and areas don't show a title card when you walk in.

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
| Disenchant | 2 | a wave that unmakes magic in front of you: opens cracked walls (the only way), hurts hollows, cracks gargoyles, undoes conjured stone, and puts out torches (their green fire is his magic) on the wall ahead and beside you |
| Enchant | 3 | conjures stone for 10 s, 1-2 tiles ahead: a wall across your path (blocks enemies and their fire), a slab path over slime, or a block on a pressure plate |

You start with Heal and Disenchant. The Scroll of Enchant waits in the hidden passage behind the Crypt Gate's cracked wall. The Ossuary's chest is caged: put a conjured block on the pressure plate in the corner to lift the bars. A potion floats over the Hall of Pillars' slime pit, and another over the bog outside: freeze it, or levitate.

## Views

You don't switch views any more: **each floor has its own**, set by the tower (the `view` of each floor in `LADDER`, `shared/madness.js`). The keys that used to switch (1 2 3, Tab, B, controller Y / LB) only tell you so. The views are:

- **Explore** (HD-2D, tilt-shift; Q / E swing the camera)
- **First person** (← → turn, PgUp / PgDn look up and down, A D strafe, click for mouse look)
- **The old handheld map**, top-down (it used to be the scrying map; now it's how a whole floor looks, with no mana drain)
- **Side-on** (the castle side view, below)
- **The painted floor** (the ink-print platformer)

Only the madness can change your view, and only near the top (the *slip* effect).

## The floors

The tower in three acts, almost all of it in first person (`LADDER` in `shared/madness.js`, built by `makeFloor` in `shared/madfloors.js`). First a castle you learn: spells, simple puzzles, the chasms Levitate carries you over, the drowned floor and its kraken, exploring, no tricks and no narration. Then the tricks begin, quietly, and the first floor comes back as a memory, each one a copy a step further from what happened. Morvane is at the top of that. Only after him does the tower open up (the films that make you doubt the story, other yous, walls that breathe, views that switch by themselves, colours that melt). **`docs/FLOORS.md` is the floor-by-floor brief**: every floor's mechanic, and every film, speech and line that plays on it, for pacing.

| Floor | View | |
|---|---|---|
| 1 | first person | the Lower Halls: the road, the castle, the dark rooms you light, the wyrm and its key (and your first ring); a button that raises the Ossuary's gate, and a bookcase in the library that Levitate slides aside (the Reading Room, with a heart) |
| 2 | first person | a castle floor (generated, `plan: "castle"`): rooms, a gated nook whose button is in a neighbouring room, a bookcase hiding a doorway, cracked walls, scrolls you missed; the story's chapter **The Stranger** on arrival |
| 3 | first person | **the chasms** (below): Levitate carries you over, or lifts a fallen walkway |
| 4 | first person | **the drowned floor** (below): halls standing in water, the first armoured knights, and the kraken in the cistern |
| 5 | first person | **the rooms change behind you** (a gallery swapped while your back is turned), and **the Crossing**: a dead end with every torch burning; put them all out and the dark takes you to a quiet room that was never joined to anything (`shiftFloor`, `plan.shifts`, `plan.snuff`) |
| 6 | explore | **the Lower Halls, remembered**: the first floor again, seen from outside yourself, the colour gone out of it a little; what you opened stays open, the wyrm is gone (`memoryFloor`) |
| 7 | first person | **the stair without end** (below) |
| 8 | first person | **the hall of mirrors** |
| 9 | first person | **the narrowing** (below): a maze that closes on you |
| 10 | the old handheld map | remembered again, years later, in snow: the castle road like an old handheld game (`winterFloor`) |
| 11 | the painted floor | the tower turns on its side (the ink-print platformer) |
| 12 | explore | Morvane's throne (**The Night She Died** on arrival, **His Last Words** when he falls) |
| 13 | first person | after him: **The Cup**, and other yous |
| 14 | first person | **the breathing halls** (below) |
| 15 | first person | bigger on the inside, and your eyes start to switch views by themselves |
| 16 | first person | **What I Woke**; colours melt (no warping: that was unplayable) |
| 17 + | rolled | a plan and a view picked by the floor's seed (chasms, the narrowing, the breathing and the drowned floor included; no side view, no Möbius corridor; those stay in the demos) |

Floors don't announce their tricks, and narration mostly comes after Morvane, and says little. The story's chapters are tied to their ladder entries (`story: "stranger"` etc.; floor 5 has Remedies), and Morvane's floor is whichever entry has `plan: "throne"` (`THRONE`), so reordering the ladder takes them along.

**The story (`docs/STORY.md`).** The opening tells it the hero's way: a clear good man and a clear bad one. Then six painted chapters, in the opening's Witcher 3 storybook style (`shared/story-cut.js` `CHAPTERS`, panels drawn in `tools/sd_story_more.py` and painted by `tools/sd_story.py`), give the backstory back as you climb: **The Stranger** (floor 2: a healer from the castle came to the door, and he sent him away), **Remedies** (5: he treated her himself, foxglove and nightshade; the opening's bedside again; he begged at the castle gate), **The Night She Died** (12, before the fight: his version, Morvane's violet light), **His Last Words** (when Morvane falls: "It was not the sickness, gardener. It was the cup."), **The Cup** (13: the kitchen spoon, her trust) and **What I Woke** (16: the words over her grave, the dead with his colour in their eyes, "I needed a tower to climb"). Each opens on its title card. `film.html?film=story&ch=cup` plays one; the title's demos have **story** (all six in order); `CH=cup node tools/shot-story.mjs 5 12` takes stills. The older memory films (`shared/memory-cut.js`) are off the ladder now.

**The chasms (floor 3, `chasmFloor`).** A floor for learning Levitate: five halls going north, each cut across by a chasm (`_` in the map) too wide to jump and too deep to see the bottom of. Nothing stops you walking off the edge (the dead won't follow you), and Levitate on yourself floats you over. Walk off, or run out of Levitate over the drop, and you **fall a whole floor**: you drop out of the dark onto floor 2, made fresh with new rooms and hallways every time (`makeFloor(..., { fallen: true })`), and climb back up from there. The landing doesn't cost a heart; the climb you lost is the cost (`p.pit` in game.js, `fallTo` in game.html). A bar under the crosshair shows how much Levitate you have left. The First Gap is three tiles; the Fallen Bridge is fourteen, with a walkway's stones scattered far down in it that Levitate or Updraft lifts into place for nine seconds (a `bridge` structure with `view: "lev"`); the Wide Dark has no light but a torch on a pillar out over the drop (light it with a fireball first), and a potion floating out there; the Long Fall is twenty-one deep with an island halfway, where two hollows wait (you can land, or cast again in the air). If you came without Levitate its scroll is where you arrive, and a hint tells you if it isn't on a spell button. The drop is drawn as masonry falling away into black (bright at the lip), two layers of mist drifting far below, a faint violet light down there, and a draught you hear louder near the edge.

**The drowned floor (floor 4, `generateFloor(..., { sunken: true })`).** A generated castle floor half under water, and the end of the first act. Rooms and stretches of hallway stand in shallow water (`y` in the map: drawn as a rippling skin over the flagstones that catches the torchlight) that slows you and everything that walks to three quarters; deep pools (`~`, drawn as black water down a stone shaft when `plan.water`) put you back on the edge a heart lighter, as slime does, and Frost Shard freezes them over. The first armoured knights walk here. The **Drowned Cistern** is always the room furthest from where you arrive: a pool 13 by 9 with a walkway round it, every torch out, and the stairs across the walkway, sealed under black water while **Ulmoth, the Drowned** lives. Step to the pool's edge and it rises (the torches flare): six arms come up out of the water (`updateKraken`; each arm is a curve through `armPoints`, which the 3D model in `shared/kraken3d.js` is built along every frame, so what you see is what hits). Its blows alternate: an arm rises over where you stand (a pale ring tightens on the stone) and slams down, then lies across the walkway a moment (strike it then and it recoils into the deep); or an arm close by draws back low and sweeps the walkway. After three blows the arms hold off and its head surfaces a staff's reach out from the edge nearest you, lamp-eyed: you get a moment to strike, then its beak gapes and a slow fan of ink comes (ink in your face costs a heart and blacks out the screen a moment); the head takes 1.6 times as much, and goes under after 9 damage or about 3.5 seconds. Below half its life it's quicker and three arms come at once. It leaves a heart container and a ring or amulet by the stairs. `node tools/knight-check.mjs` plays it (and the knight) and screenshots it; `node tools/kraken-sim.mjs [staff level]` fights it with a bot in plain Node for balance numbers (kill times, what hurt it).

**The armoured knight (`E`, from floor 4).** An empty suit of plate with a green light behind the visor: quicker than the dead and about four times as hard to put down. It slashes up close, brings its sword down overhead (a wide ring shows where it lands), and from further off lowers its shield and charges (it can't turn once it's running; into a wall and it reels). Spells glance off its armour (a fifth as much), and its shield turns the staff from the front (a third). So: get behind it (full damage); make it helpless (Lift it, freeze it, or catch it reeling: the staff does double, and a Lifted knight crashes down and reels); armour up (Ice Armor takes its blows and freezes it); or put an edge on your staff. One or two a floor from floor 4, three or four past floor 16 (`knightTakes`, `updateKnight` in game.js).

**The shade, the cinder and the mourner.** Three more that each ask for something the game already has. The **shade** (`d`, from floor 2, only in rooms that start dark) is your own outline, drawn live from the hero's rig and filled with dark, only his eyes burning in your colour: in the dark your blows pass through it; in light (a lit torch near it, the flame held on your staff, an Ember Cloak, the Lantern Amulet) it's solid (`litAt`, `shadeTakes`). The **cinder** (`a`, from floor 3) is a charred corpse walking in green fire: fire feeds it (it heals), the staff and lightning go through the flames, ice does half again, a frozen one is quenched and the staff breaks it; its touch burns, it throws green fire, shallow water eats at it, and it burns down to a heap of ash (`cinderTakes`; every blow now carries its element, `s.dmgEl`). The **mourner** (`V`, from floor 4, always one on the drowned floor) is a veiled widow in black with a pink flower at her breast: she keeps her distance and keens, a rising wail and then a keen that goes through stone and can't be outrun; Ice Armor takes it and the cold goes back down her throat (she freezes); lightning cuts it off (`updateMourner`). Painted like the knight (`python tools/sd_enemies.py preview|paint cinder|mourner [seed] [resume]`, `pack <kind> frame=seed`). `node tools/enemies-check.mjs` plays all three.

**Blade spells.** A fourth shape for every element (3 mana): the staff above your hand is gone in a flash and a sword of the element's light stands in its place for 9 seconds (built in `shared/fp-staff3d.js`; the HUD names it). Heavier strikes (+2), longer reach, harder knockback, and through a knight's guard. **Flame Sword** sets what it hits burning (and burns bones, lights torches), **Frost Blade** freezes, **Storm Sword** stuns and leaps to the next enemy, **Gale Blade** throws what it hits into the air. It flickers as it runs out. The spell builder's **Knight-Breaker** preset is Lift, Storm Sword and Ice Armor.

**The narrowing (floor 9, `narrowFloor`).** A maze (a growing-tree carve, picked for a way through of 14 to 22 cells with plenty of turnings) between a quiet antechamber and a hall with the stairs. A step inside, the portcullis drops behind you and the walls close in: every wall facing into the maze moves in like a slab (`movingWalls` in world3d.js), a block of the ceiling comes down, dust falls, the grinding gets louder and harder, and you slow as they squeeze. You have about 42 to 47 seconds (it scales with the maze). Caught: a crunch, the dark, a heart, and you wake in the antechamber while the walls draw back; it's the same maze next time. Get out and the far gate drops behind you as the walls slam shut. The clue: a sconce burns at every turning, and **every flame leans toward the way out** (`plan.draft`, the draught from the exit; embers drift that way too). After your first crush a hint says so. `node tools/shot-draft.mjs` photographs the leaning flames.

**The breathing halls (floor 14, `plan.breathe`).** A castle floor that is alive: the walls swell in and draw back (strongest halfway up, a slow wave rolling through the building, about 6.4 seconds a breath), the ceiling sags with them, your view widens and narrows a little, and the place groans each time the walls start to come in. Torches and buttons ride on the walls. No puzzle yet (it's mood); it can also roll as a disturbance past floor 17. `node tools/floors-check.mjs` plays all three new floors and screenshots them.

**The stair without end (floor 7).** A steep stair (0.6 up for every tile, four steps to a tile, a landing every fourth) of floating stone slabs over a black void, a lamp on a post at each landing. It loops: after the seventh flight it puts you back one flight and down 1.8, camera and all, and everything you can see from it repeats exactly flight to flight (the slabs carry their own texture, nothing is lit far off), so the loop doesn't show. The only way on is off: step off the side, land softly, and a column of green light shows where the stairs are. You can walk under the high part of the stair (`stairFloor`; floating structures, `FLOAT_CLEAR` in game.js).

## Puzzles

- **Buttons** (`j` in a map: a rune-stone set into a wall). Strike it with the staff or hit it with any spell and the gate it works rises (`J`, a portcullis): the level's `LINKS` say which, or else the nearest shut gate. It glows until pressed.
- **Bookcases that hide doorways** (`K`). Levitate (cast as yourself, or Updraft, near it, or a Lift orb at it) lifts the case and slides it away into the wall beside the doorway. There are scrape marks in front of it.
- **Cracked walls** (`S`): Disenchant opens them. **Torches**: fire lights them, Disenchant puts them out (their green fire is Morvane's magic).
- On generated floors a gated nook and a bookcase lead to a little treasure (a chest or a scroll you lack), never to the way on, so they can't block a floor; the stairs are always reachable (fuzzed).

## Side view (B)

A fourth view of the castle, side-on like an old brawler (`shared/sideview.js`). It's only a camera: the game's own rules keep running, so enemies, spells, torches, doors and darkness all work as in the other views, and floor 7 is played in it. ← → walk along the row you're in, ↑ ↓ step into and out of the depth of the room (that's how you go through a doorway in the back wall), and spells fly the way you face. Space hops (only how you're drawn: the castle's rules are flat) and the staff is J / Z here. You play Dust the wizard here (see the painted floor).

The picture is built from the map around you, column by column: the first wall north of you is the back wall (an archway where it opens onto a passage, the locked door, the portcullis, a torch sconce with its green flame when lit, now and then a window), pillars, bookshelves, urns, chests, items and creatures stand at their depth on the floor, and walls in your own row are the room's ends. Unlit rooms stay dark around your little light. The pieces (stone wall, archway, oak door, pillar, window, sconce) are painted by the local Stable Diffusion: `python tools/sd_castle_side.py [name ...] [--seed N]` draws a plain shape for each, has SD repaint it (img2img + canny ControlNet) and cuts it out with the shape's own mask, writing `art/castle-side/<name>.png`. `SIDEV=1 node tools/shot-side.mjs` takes screenshots of it in a few rooms (`SIDEV_ROOMS=1,3` picks them) and checks that walking and stepping into a room move you.

## Tricks with the views

- **Darkness:** most rooms start dark. Hit a wall torch with a fireball to light it, **hold a Fireball button** to raise a flame on your staff (a torch that lights the way and any torch it touches; it slowly uses mana), or wear an **Ember Cloak**. A tap still throws a fireball.
- **Heights:** ledges, stairs and a balcony. You can step down off an edge (a big fall hurts) but only climb by stairs.
- **The Folded Stair** (behind a second cracked wall in the Crypt Gate, south side): bridge 1 only exists with the camera turned two steps left (Q Q); bridge 2 only ever existed from above, so now **Levitate** is the way: cast it nearby and the stones of both walkways float into place for 7 seconds. A heart container waits on the balcony.
- **Gargoyles** perch up high. Outside first person your spells find them up there; in first person, look up (mouse / PgUp / right stick) to aim. Thunderclap reaches them too, and Lift plucks them off the perch.
- **Runes** on cracked walls now show in every view.

## The lost wood

The dead wood surrounds the castle on every side, and you can walk into it anywhere. Head away from the castle and the fog thickens, the sky goes dark and the trees all start to look the same. After 100 to 300 steps the wood quietly turns you around: you keep walking, the fog thins, and the castle rises out of it in front of you. The camera swings back to its usual angle when you step out of the trees.

How it works (`shared/game.js`, "the lost wood"): the wood is one 6x6 tile of trees (`WOOD` in `level1.js`) repeated everywhere and symmetric under quarter turns, and every tree is the same tree turned to face away from its tile's centre. Deep in (11+ tiles from the clearing or the castle) the fog hides everything further than that, so any two deep spots that match the pattern look identical. The game uses that two ways: while you wander it shifts you by whole tiles to keep you inside a "deep box" (so the wood never ends), and when your steps run out it jumps you, turned by a quarter turn if needed, to the rim of the deep wood facing the castle gate. Enemies near you and shots in flight come along, and the camera is moved by exactly the same amount, so nothing on screen jumps. The top-down map is always north-up, so there the jump never turns you.

## The deeper floors

The stairs at the end of the Lower Halls lead up into a tower that's never the same twice. Every floor below is generated fresh when you arrive (`shared/floorgen.js`): 8-10 rooms of different kinds (pillared halls, libraries, crypts full of urns, slime cisterns with a potion floating over them, chapels with a carpet runner, plain cells), joined by corridors. Most rooms start dark, with torches to light. There are urns, a chest or two (potions, heart containers, and the Runed Staff or Ember Tome if you skipped them), sometimes a cracked wall hiding an alcove (Disenchant it), and any scroll you missed turns up somewhere. The stairs down are in the room furthest from where you arrive. Walking onto them takes you straight down.

**Getting harder:** every 2-3 floors (floors 4, 6, 9, 11, 14…) the dead grow stronger: +40% health per tier, a little faster, more of them per room, skeletons get back up sooner, gargoyles and armoured knights start appearing from floor 4, and from floor 9 they hit for two hearts. A banner tells you when it happens.

**Floor 12: the Throne of Morvane.** The stairs lie behind his throne, sealed while he lives. Step in and he speaks, then fights: he blinks around the room (get close and he flicks away), throws rings of green fire (slip through a gap) and fans of it at you, raises skeletons and hollows to fight for him, and at half health shouts "Enough!" and adds a spinning spiral and faster everything. He can't be frozen, lifted or knocked back; ice and Lift only make him falter. When he falls the vale is free (and he leaves an amulet): an ending, and then the stairs open, and the tower goes on up, endless, for as long as you last.

If you fall on a deeper floor you rise again at the last room you entered on that floor. The top-left corner shows the floor you're on and the deepest you've reached (remembered between runs).

## Ascent to madness

Past the Lower Halls the stairs go **up**, into Morvane's tower, and the tower gets into your head. Floors 2 to 16 are designed (see **The floors** above); past them every floor rolls its own disturbances (`shared/madness.js`), more and stronger the higher you climb: madness is 0 through floor 4, creeps up to Morvane, then climbs from 0.4 the floor after him to 1 a few floors later. Subtle at first (a style flickers through for a frame, the narrator remembers the floor a little wrong), then the whole floor changes how it looks, the views slip by themselves, the scrying map forgets places and invents others, rooms are never called the same thing twice, you walk on the ceiling, colours melt and leave trails, and the pause menu forgets its words and starts writing footnotes. Only how a floor is *shown* is random in those; the floor plans themselves are checked so the stairs can always be reached (`reachable()` in `shared/madfloors.js`, fuzzed over thousands of floors).

| Disturbance | |
|---|---|
| Looks | the floor slips into another look: a handheld long ago (four greens), four colours (CGA), too real (film: no pixels, grain, washed colour), melting (acid). High up they switch while you play |
| Flicker | for a frame or two another look shows through |
| Acid | colours drift and breathe, the picture swims, everything leaves trails; at the top it folds into a kaleidoscope |
| Ceiling | you walk on the ceiling (first person rolls over, HD-2D and the map turn upside down; the controls follow the screen) |
| Other yous | a reflection across the room, an echo of where you were a moment ago, and one walking a path you took long ago |
| The shed | a little stone shed in a room. Step inside: a great hall, with a chest. In the middle of the hall stands the same little shed, and it opens onto the hall you're already in |
| The stair without end | the stairs up are a long climb in their own shaft, and after the third landing they quietly put you back a flight (the camera moves with you, so nothing jumps). On floor 3 they never end at all, and the way on is to step off |
| Winter | the stairs come out on the road in front of the castle: the first night, years later, in snow. The stairs on are just inside the gate |
| The one-sided corridor | a Möbius ring: cross the rune-line seam and you're on the other side, on the ceiling. The portcullis to the stairs only exists from there |
| The painted floor | the tower turns on its side: a side-scrolling stage along a ruined battlement, drawn like an old ink print (see below) |
| Chasms · the narrowing · the drowned floor | whole floors (above), rolled now and then past the ladder |
| Breathing | the walls and the ceiling breathe and something groans (a castle floor's look and sound only) |
| The pause menu | its words go wrong ("Paused" becomes "Stopped?"), then garble, then a rant leaks in like House of Leaves: footnotes, crossings-out, the word *tower* always in violet, text running sideways |
| Narration | a voice remembering this climb, after Gene Wolfe's Book of the New Sun: he swears he forgets nothing, and he's not telling you everything |
| The memories | two short films (`shared/memory-cut.js`): at the foot of the tower, another telling of why you came; high up, a telling in which the dead had your colour in their eyes, the villagers were running from the wood, and Morvane wept at the willow. Lines that matter have variants, so no two climbs remember it the same way |

### The painted floor

From floor 4 up, a floor can turn on its side (`shared/sidescroll.js`): instead of the three views you get a side-scrolling stage, Castlevania-style, along a ruined battlement high on the tower. It's drawn like an old ink print (after the cover art it was modelled on): a red-orange world with two suns (sometimes they blink), yellow cloud banks, a ruined castle far off, every stone inked and hatched, the dead in mint teal, and grain over everything. You keep your colour, hearts, mana, rings, potions and spell builds.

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

**Demos:** on the title screen press **N** for a list; each puts you on a floor with one disturbance on (plus "the top of the tower", everything at once, and **story**, every chapter of the story in order). Films: http://localhost:8091/film.html?film=story&ch=stranger (or remedies, night, words, cup, woke); the retired memory films at `?film=memory1` / `memory2`.

## The painted wizard, the staff in your hand, and your fire

**The hero** (redesigned): a tall wizard in a wide, bent hat that shadows his eyes; long black hair; a short mantle with steel pauldrons; layered robes with a runed front panel and a wide belt; a long tattered cloak with the Order's tree sigil on its back; black gloves and a steel bracer; and a staff taller than he is, gnarled wood whose roots clutch a crystal, with charms on cords. His eyes and the crystal burn in the player's colour.

He's a painted paper doll, not a sheet of poses (`shared/hero-rig.js`, art in `art/hero-rig/`). `python tools/sd_hero_rig.py` draws each part in code (so the design is exact: `src` just writes the drawings), has Stable Diffusion repaint it held to the drawing's own line art, keeps the drawing's colours while taking SD's light and texture, puts the runes, gems and sigil back on top crisp, and cuts the layers apart with the drawing's masks: three bodies (front, back, side), the cloak, a sleeve and fist, the staff. The game poses and animates them: the cloak sways and streams out behind him when he walks, the arm and staff swing through a real arc with a crescent of his colour, a cast raises (or thrusts) the staff and the crystal flares, he bobs as he walks, and he can kneel holding himself up by the staff. One painting in every pose, so nothing flickers. Other colours are recoloured at load (purple to the robe's hue, green to the spell's). He stands 2 units tall to the tip of his hat (the pixel wizard was 1.65) and carries more of his own light; in explore the crystal also glows in the world and sheds motes.

`tools/hero.html` (http://localhost:8091/tools/hero.html, `?color=crimson`) is his design sheet: every direction and pose. The films use the same rig (`hero()` in `shared/hero-cut.js`: eyes dark and the crystal dim until his rage), so he's the same man in the opening, the memory films and the game; the pause menu's colour preview shows him too. The old handheld map (floor 6) keeps its 16 px wizard, and the side-on floors keep Dust. Until the paintings load, the pixel wizard (`shared/hd-wizard.js`) stands in. (An earlier painted sheet, `art/hero-sd/` with `tools/sd_wizard.py` and `shared/hd-wizard-art.js`, is no longer used.)

**The staff in first person** is real 3D (`shared/fp-staff3d.js`), matching the hero's design: a crooked bark-textured branch with a leather-bound grip, charms on cords, and a cage of roots clutching a crystal that's never quite dark (brighter when it's runed, when you cast, or when you carry flame); your gloved hand wrapped round it, a steel bracer with a gem, and your sleeve with its paler silver-edged cuff. It rides on the camera, built life-size and scaled toward the eye so it never pokes into walls, and it's shaded with a matcap (the lantern at your eye would otherwise burn it white). A swing winds back over your right shoulder, whips across and down through the middle of the view with a smear of your colour behind the head, and recovers; a cast thrusts it forward; walking bobs it. Carrying fire puts a real flame in the roots.

**Every flame** (`shared/flames.js`): the torches, the lamps on the road and the stair, the candles, your staff's flame and Ember Cloak, the wisps and conjured fire are no longer 8-pixel sprites. Each flame is four layers drawn by one instanced mesh with a noise shader: a soft glow behind, a big dim outer flame that rolls slowly, the body, and a small hot core low down that flickers fastest. Every layer of every flame has its own seed and pace, so no two torches ever burn alike; the tops break into licking tongues, the heart is pale rather than white, and torches shed an ember now and then. Morvane's castle burns green, Morvane himself violet, you in your colour. The wyrm's breath, a gargoyle's spit, Morvane's fire and your familiar's bolts now fly as real fire in the fireball's particles (`blob()` in fire-fx.js). http://localhost:8091/tools/flames.html is the look-dev page (`?t=3.2` freezes time, `&close` for a close-up; `node tools/shot-page.mjs "tools/flames.html?t=3.2" out.png` takes a picture).

**Your fireball** (`shared/fire-fx.js`, explore and first person): a white-hot heart in a body of your colour, tongues of flame streaming back, a trail of flame, sparks and smoke, lighting the walls as it flies. On impact it explodes: a flash and a light, a blossom of fire, a shockwave ring along the floor, sparks, smoke, and six (nine for the big one) little streams of fire flung out, mostly back off whatever it hit, that arc, fall and burn on the floor for a second or two. Particles are instanced camera-facing quads (four draw calls for all of it), coloured from your colour and bright enough to bloom.

**The rest of the 3D views, made to match** (the first-person pass, then explore):
- **Vorthrax** is a real 3D model now (`shared/dragon3d.js`): a scaled body on four walking legs, a swaying tail, veined wings that spread when he rears or breathes, a horned head with a jaw that drops to bite and burn, glowing eyes, and a neck that's one continuous tube through the game's own neck points. (The old billboard neck could draw over his head.)
- **Spider, slime, bat, gargoyle, every item and the chests and urns** are painted by Stable Diffusion from their pixel originals: `node tools/export-sprite-src.mjs`, then `python tools/sd_sprites.py` (`name ... --repack` redoes a few), into `art/sprites-sd/sheet.png`, drawn by `shared/sd-sprites.js` wherever the pixel sprite went (the pixel one until it loads). Warm colours are cooled to the castle palette (except the phoenix feather).
- **The other spells** use the same glowing particles as the fireball: the frost shard and its shatter, the lift orb, Fire Ring and Frost Nova racing out along the floor, Updraft, a glow along Chain Lightning, and glowing sparks for every hit (stone and bone still break into chips).
- **The locked door** is the side view's painted oak door set in stone; **the library shelves** are a painted bookcase (`tools/sd_castle_side.py bookcase`, also used in the side view); the portcullis has round iron bars with spikes; **the stairs out** are a slowly turning circle of runes in your colour with motes rising off it; the **runes on cracked walls** are smooth glowing strokes.
- Every sprite has a little light of its own (as the wizard does), so nothing goes muddy in a room's shadow, and a hit flashes the sprite near-white.

## The look, and how a fight feels (polish pass)

**Walls with some give** (Dec 23). Every corner that sticks out (a doorway's jamb, the end of a wall) is cut back on a small curve: the wall box (`cornerBox` in world3d.js) has a column of vertices 9 cm in from each vertical edge, and the walls' shader (`wallShader`) moves the edge in and turns its light halfway round wherever the wall's two sides both face open floor (`aOpen` per wall), so it shades like a rounded edge. And here and there a stone **stands proud** of the wall: about one in eight of the stones that could (clear of corners, torches and buttons; not on walls that move) is built as a thin box 3.5 to 7.5 cm deep, exactly over its own picture in the world-laid masonry (`stones` from `stoneWall`), its sides a shade darker so the edge catches the light. Each belongs to its wall and sinks with it in explore. `node tools/shot-walls2.mjs [floor]` takes close looks (a corner from a step away, a wall at a slant, along a wall).

**Light and stone.** The floor is laid with big worn flagstones in one seamless world-space tile (like the walls' masonry), bump-mapped, with the old pixel tiles kept only for carpets, the grounds outside and the void. Ambient occlusion is baked once per floor: the stone darkens softly at the foot of walls, pillars and shelves, most in corners. Explore has a soft cool key light from the north-west, so walls have a lit side and a shadowed side. Torch flames are still bright green, but the light they throw is a paler mint, so lit stone keeps its own greys and violets. A colour grade (exposure, contrast about mid-grey, a little saturation, a soft shoulder on glows) runs on the normal and winter looks; the madness looks keep theirs. Bloom is calmer. Outdoors the ambient is lower and the moon stronger, and the ground mist no longer stacks into a lilac wall in explore.

**Walls out of your way.** In explore, any wall between the camera and you sinks low (each eases down and back up on its own), not just the south walls of rooms, so a corridor wall or a block in front never hides you. The tops of cut walls are the floor's slabs, darker. A torch on a sunk wall is hidden with it (its light still burns). Bookcases have oak tops.

**Set dressing** (`shared/decor.js`, only to look at, deterministic per floor): grit and rubble along wall feet, moss in damp corners, bones, ribs and skulls in crypts (fewer elsewhere), cracks; clusters of candles with tiny green flames and a soft pool of light in chapels, crypts and the throne room; Morvane's violet banners with a green eye on the back walls of halls, chapels and the throne room, stirring slightly; and pale moonlight slanting down from high windows in the big rooms, with a patch where it lands. Floors whose trick needs every room to look the same (the shifting galleries, the hall of mirrors, the void stair) get none.

**Combat feedback** (`shared/combat-fx.js` + game.html):
- Damage numbers pop off whatever you hit and float up (white for the staff, your colour for spells, big with a "!" for a shatter); the damage you take shows over you in explore, and a heal shows +1.
- A thin health bar appears over anything you've hurt (not bosses: they have the top bar), with a pale chip that drains after the real bar so you see how much a hit took; it turns icy while the thing is frozen, and fades a few seconds after the last hit.
- Hit-pause: when a staff strike lands the world holds still for a few frames (longer for a kill, longest for a shatter); being hurt holds it briefly too. When a boss falls, the world slows to a crawl for a moment.
- A staff hit throws sparks at the point of contact; a killed creature flashes white and squashes down into the floor before it's gone. The first-person swing leaves a narrow blade of light instead of a slab.
- In a boss fight the tilt-shift focus opens up, so the boss isn't lost in the blur. Morvane's fire is violet now (as in the films), and lights the room violet.
- The wizard carries a faint cold rim of light, so he reads against dark stone.

**Menus and messages.** The title, pause and end screens use a gothic serif (Georgia) over the castle: an engraved-looking title with diamond ornaments, the controls as key caps, messages in a framed dark panel with diamonds in your colour, banners between rules. Messages wait behind open menus. The pixel HUD is unchanged.

**Fixes in the same pass.** A skeleton knocked apart now really does fall apart with its sound and its hint (the event had ended up inside a code comment). The acid floors (10, 11) were drawn nearly black (the trails pass skipped the colour-space step) and green turned violet lost its brightness; both fixed. Arriving on a floor with a wall in front of your face turns you to the longest way open (the Möbius corridor started nose to the wall). Generated floors: a chest could land in a doorway and cut you off from the stairs (about one floor in sixty); every floor is now checked and any chest that cuts the way is moved (10,000 floors fuzzed, none blocked). Rooms also vary more: big rooms often lose their corners, plain rooms get a ring of columns, a carpet dais or a few fallen columns.

**Tools for this:** `node tools/tour.mjs [dir]` screenshots the title, the road, every castle room and floors 2-11 (`FLOORS=` picks); `node tools/look.mjs <name>` shoots the same dozen places every time into `screenshots/look/<name>/` with a contact sheet (`SHOTS=` picks, `TILT=0` turns tilt-shift off); `node tools/fight.mjs [dir]` puts a monster in front of you and strikes it three times, shooting frames (`ENEMY=`, `VIEW=fp`, `ACT=fire`); `node tools/grade-sweep.mjs` compares colour grades. All use headless Chrome with the GPU (about 60 fps), so they need the server running. `globalThis.__noHurt = true` in the page makes you untouchable for screenshots.

## The painted enemies

Skeletons and hollows are painted by the local Stable Diffusion (`python tools/sd_enemies.py [skeleton|wraith] [--seed N]`) and used in every view (`shared/enemy-art.js`; the old drawings are the fallback). The skeleton is a real sprite sheet: a little rig in the script draws a properly proportioned skeleton in each pose (8 walk frames, a wind-up and a throw, the bone heap), SD repaints every frame with the same seed and prompt (img2img + canny ControlNet), and the drawing's own outline cuts it out. The hollows became wraiths: tall hooded things in shredded robes with nothing under the hood and long bony hands, drifting and reaching; the game ripples the rags, bobs them, trails dark smoke behind them and gives them a faint cold rim so they show in dark rooms. Warm colours SD sneaks in are pulled out (`tame()`), keeping the castle's palette. On the painted floor they're tinted the floor's sea-green.

**The second painting (Dec 23).** The wraiths move now: a **drift cycle** of four frames (the hem's strips swinging one after another, the hands floating, the hood nodding), side-on and facing you, each with its own ripple of the rags, and a **two-step reach** as one closes on you (hands rising, then lunging) (`python tools/sd_enemies.py wraith2`, same look and seed as the first frames). The skeletons were repainted **in the wraiths' look**: the old ones came out as flat cream cartoons because every SD tool here appends the red-and-gold poster style to its prompt (sd_painted.py's `LOOK`) and their source drawing was bright. Now the rig draws grimy shaded bones and **grave rags** (a torn wrap at the waist trailing behind the walk, a shred of shroud off the shoulder, in the wraith's cloth colours), and SD paints them in a cold ink-and-wash look (`COLD_INK`) with more freedom. They also got more to do: **idle** frames (a creak of the jaw, a sway) when standing about, a **flinch** when struck, and **rising from the heap** in three steps (on hands and knees, on one knee, nearly up) instead of flickering (`python tools/sd_enemies.py skeleton2`; `preview` draws all the source poses on one sheet). The first sheets are kept in `art/enemies/raw/*-first.*`. `skeletonKey` / `wraithKey` in enemy-art.js pick the frames and fall back to the first painting's.

**The armoured knight's painting (Dec 23).** The same rig-and-repaint, in the same cold ink look: a jointed suit of plate with a kite shield and a longsword (`knight_side` / `knight_front` in sd_enemies.py), 25 frames: a six-step walk side-on and four at you, a slash (wind-up and follow-through), an overhead smash (raised, and brought down), a shield charge, a block, a reel, and the empty heap it falls to (which stays where it fell). `python tools/sd_enemies.py knight-preview` draws the source poses; `knight [seed]` paints them all; `knight-try <frame> <seed> [denoise strength]` repaints one and `knight-pack frame=seed ...` rebuilds the sheet from the painted frames in `art/enemies/raw/`. `knightKey` in enemy-art.js picks the frame; in the 3D views the painting turns to face the way the knight is facing, as you see it.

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
- `shared/floorgen.js`: makes the deeper floors (`generateFloor(floor, player, seed, opts)`) in the same shape as `level1.js`: Morvane's floor (`THRONE`) gets his throne room, `opts.sunken` makes the drowned floor (the cistern and `plan.kraken`, the flood), and knights walk them from floor 3; `tierOf(floor)` is the difficulty step.
- `shared/game.js`: all game rules (player, rings and amulets (`GEAR`, `bonus()`), the satchel (`ITEMS`), the familiar, enemies, the armoured knight, Vorthrax, the kraken and Morvane, shots, the blade spells, spell builds and rites, items, doors, chasms, the narrowing, checkpoints). No drawing.
- `shared/kraken3d.js`: the kraken as a 3D model (head, eyes, beak, arms rebuilt along the rules' `armPoints`). `shared/dragon3d.js`: the wyrm.
- `shared/flames.js`: every flame (layered noise-shaded flames). `shared/gear-art.js`: rings and amulets, drawn smooth.
- `docs/STORY.md`: the story (what really happened, and how the chapters give it back). `docs/FLOORS.md`: the floor-by-floor brief (mechanics, films, lines, pacing notes). `docs/OPENING-STORY.md`: the opening's art direction. `BUILDS` / `PRESETS` at the top of game.js list the sixteen builds (four elements, four shapes: projectile, area, self, blade) and the presets.
- `shared/painter.js`, `shared/hd-wizard.js`, `shared/dragon-art.js`, `shared/creatures.js`: the detailed shaded sprites (HD-2D wizard, the dragon, hollows, skeletons, spiders, slimes, bats). Preview them all at http://localhost:8091/tools/sheet.html
- `shared/art.js`: palette, every sprite and tile (drawn in code from character grids), sound effects and music.
- `shared/view-top.js`: the 160×144 top-down renderer.
- `shared/sidescroll.js`: the painted floor: stage generator, its own platformer rules and the ink-print drawing (backdrops painted once per stage, figures drawn live).
- `shared/world3d.js`: the three.js castle used by HD-2D and first person, plus the post-processing (tilt-shift, bloom, grade, vignette).
- `shared/decor.js`: set dressing for the 3D castle (litter, candles, banners, moonlight). `shared/combat-fx.js`: damage numbers and enemy health bars over the 3D views.
- `shared/outdoors.js`: the grounds outside in 3D: night sky, moon and clouds, the castle's west face (battlements, glowing windows, gate towers, keep, spire), instanced dead trees, graveyard, fence, lamp posts, mist, bats, distant lightning. In HD-2D, trees and gate towers between the camera and you sink out of the way, and the upper castle hides once you're inside.
- `vendor/`: three.js 0.187.
