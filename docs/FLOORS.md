# Ascent to Madness: the floors, one by one

A pacing brief: what each floor is, its mechanic, and every film, speech, narration line or hint that plays on it. The
story the films tell (and why) is in `docs/STORY.md`. The order comes from `LADDER` in `shared/madness.js`, so moving a floor means moving its line there. Memory films are tied to ladder entries (`film: 1` / `film: 2`), and Morvane's floor is whichever entry has `plan: "throne"` (`THRONE`), so both follow you if you reorder.

**How text reaches the screen:**
- **Banners:** big centred titles (about 2.6 s).
- **Toasts:** one box at the top, and a new one replaces the old.
- **Hints:** a toast that shows once per page load.
- **Narration:** italic lines at the bottom.
- **Films:** full screen. Esc skips them.

## At a glance

| # | View | Floor | Mechanic | Films and words |
|---|---|---|---|---|
| — | | Title | | **Opening film** the first time (58 s, Esc skips). I replays it, N opens the demos |
| 1 | first person | **The Lower Halls** | the road, the lost wood, the castle; dark rooms you light; button and gate; the bookcase Levitate moves; cracked walls; Vorthrax and his key | Vorthrax banner (no speech); "The halls are cleared" page at the stairs |
| 2 | first person | castle (generated) | rooms, a gated nook whose button is next door, a bookcase doorway, cracked walls, chests; the first shades in dark rooms | **The Stranger** (chapter, 24 s) on arrival |
| 3 | first person | **The Chasms** *(new)* | five halls cut by chasms: float over with Levitate, lift a fallen walkway, light a pillar torch in the dark, the long fall with an island; fall in and you're back on a fresh floor 2 | room hints only |
| 4 | first person | **The Drowned Floor** *(new)* | halls standing in water that slows you; the first armoured knights, a mourner, cinders; the cistern, where Ulmoth the kraken waits in the pool and seals the stairs | Ulmoth banner; fight hints; "Ulmoth Sinks" |
| 5 | first person | the shifting rooms, the Crossing | a gallery swaps behind your back; snuff every torch and the dark takes you elsewhere | **Remedies** (chapter, 34 s) on arrival; three narration lines (the first of the game) |
| 6 | explore | the Lower Halls, remembered | floor 1 again, colour drained, everything already opened | "remembered" banner |
| 7 | first person | the stair without end | the loop; the only way on is off the side | stair narration at loops 2, 4, 6, 9, 10, 12; a line when you land |
| 8 | first person | the hall of mirrors | a mirror maze; break the reflection that's late | "The mirrors break" banner |
| 9 | first person | **The Narrowing** *(new)* | a maze whose walls and ceiling close in; follow the leaning flames | hints: the gate dropping; after a first crush, the draught; "the walls meet" as you escape |
| 10 | old handheld | winter, remembered again | floor 1's road years later in snow; the map lies | "remembered" banner |
| 11 | painted platformer | the tower on its side | ink-print side-scroller (Dust); braziers; the door east | control toast; a narration line at the door |
| 12 | explore | **Morvane** | the throne room fight | **The Night She Died** (chapter, 24 s) on arrival; banner, two spoken lines, "Enough!"; **His Last Words** (chapter, 25 s) when he falls, then the victory page |
| 13 | first person | after him | other yous | **The Cup** (chapter, 37 s) on arrival; narration from here on |
| 14 | first person | **The Breathing Halls** *(new)* | a castle floor whose walls and ceiling breathe and groan | narration (breath lines) |
| 15 | first person | the shed | bigger on the inside; your view starts to slip | narration; the pause menu's words go wrong and the rant begins |
| 16 | first person | colours melt | melting colours, garble, slips | **What I Woke** (chapter, 37 s) on arrival; the rant grows |
| 17+ | rolled | random | plan and view picked by the floor's seed (the new four included) | narration from a pool, more as madness climbs |

**Three acts:**
- **Act 1 (1–4): learning.** Spells, puzzles, Levitate, and two bosses: the wyrm and the kraken.
- **Act 2 (5–11): the tricks.** Seven floors before Morvane.
- **Act 3 (13–16 and up): doubt.** It begins with The Cup, the chapter after his last words.

## Floor by floor

**Title and opening.** The first time, any key plays the opening:
- **What it is:** five painted, parallax panels told by the hero. Garden, bedside, grave, workshop, then the castle and the title.
- **Lines:** one line each, ending "The few who came back from it were never the same."
- **Afterwards:** I replays it from the title. N lists the demos, now including chasm, narrow, breathe and sunken.

**1. The Lower Halls.** Graveyard road, the lost wood, the castle. Dark rooms you light with fire, then:
- **Hall of Pillars** (hollows).
- **Silent Library:** a cracked wall with the Ember Tome behind it, and the bookcase Levitate moves.
- **Ossuary:** skeletons, and the caged chest you open with a pressure plate.
- **Folded Stair:** a heart on the balcony.
- **Chapel of Bones:** Vorthrax.

What you hear and see:
- **Arrival:** the road's room hint ("…The few who came back were never the same."). The controls toast follows 3.6 s later and covers it after about a second.
- **Vorthrax:** a banner, "The Gloom Wyrm wakes", and "The portcullis slams shut behind you!". He never speaks. Fight hints cover the bite ring, the fire stream and head hits.
- **His death:** banner "The Wyrm Falls", slow motion. He now drops the key **and your first ring** (Ring of the Oak).
- **The stairs:** the full-screen "The halls are cleared" page, then on up.

**2. A castle floor (generated).** 8–10 rooms with dark rooms to light, a gated nook with its button in a neighbouring room, a bookcase doorway, and maybe a cracked-wall alcove. Chests now often hold rings. There's no scripted text, only one-time puzzle hints.

**3. The Chasms (new).** A learning floor for Levitate. Five halls going north:
- **The Brink:** you arrive here. A Scroll of Levitate lies here if you skipped it on floor 1.
- **The First Gap:** a 3-tile chasm, wall to wall.
- **The Fallen Bridge:** a 14-tile chasm with a walkway's stones scattered far below. Levitate or Updraft cast near it lifts them for 9 s, and you walk across. Floating alone won't reach unless you recast mid-air.
- **The Wide Dark:** unlit. A torch on a pillar stands out over the drop; light it with a fireball, then float over. A potion floats out over the chasm.
- **The Long Fall:** 21 tiles with an island halfway. You can land there, or recast in the air. Two hollows wait on the island, and a chest with a ring sits by the stairs.

Rules and feel:
- **Falling:** nothing stops you at the edge. Walk off it, or run out of Levitate over the drop, and you fall a whole floor. You land on floor 2, made fresh with new rooms and hallways every time, and climb back up from there. The landing doesn't cost a heart; the lost climb is the cost. The dead won't follow you in.
- **The Levitate meter:** a bar under the crosshair shows how much is left, and turns red near the end.
- **The drop itself:** stone walls falling away into black, two drifting mist layers far down, a faint violet light below, and wind louder near the edge.
- **Text:** a room hint in each hall, plus one hint if Levitate isn't on a spell button.

**4. The Drowned Floor (new).** A generated castle floor, half under water, and the end of the first act.
- **The flood:** some rooms and stretches of hallway stand in shallow water (rippling, catching the torchlight). Wading slows you to three quarters, and everything that walks through it too (hollows float over it). Deep pools are black water: fall in and you haul yourself out a heart lighter, as with slime. Frost Shard freezes them over to walk on.
- **The first armoured knights:** one or two of them walk these halls (see *The armoured knight* below). Floor 4 is where you learn them.
- **The Drowned Cistern:** always the room furthest from where you arrive. A great pool fills it, with a walkway two wide round it, the inner side awash, and every torch out. The stairs on are across the walkway, under a sheet of black water while the thing in the pool lives.
- **Ulmoth, the Drowned:** step to the pool's edge and it wakes. Torches flare, the banner "Ulmoth / The Drowned rises", and six arms come up out of the water. Its blows alternate:
  - **The slam:** an arm rises over where you stand (a pale ring tightens on the stone) and comes down. It then lies across the walkway for a second or so. Strike it then and it recoils into the deep.
  - **The sweep:** an arm close by draws back low along the water and sweeps across the walkway.
  - **The head:** after three blows (or two arms beaten back) the arms hold off, and the head surfaces a staff's reach out from the edge nearest you, its lamp eyes on you. A hit to it does 1.6 times as much. You get a moment to strike before it spits; then its beak gapes (with a gurgle) and a fan of ink comes, slow enough to step out of, twice while it's up. Ink in your face costs a heart and blacks the screen out for a moment. Once it has taken 9 damage, or after about 3.5 s, it goes under again.
  - **How long:** a simulated fight (`node tools/kraken-sim.mjs [staff level]`, no browser) takes a careful player 40–50 s with the first staff and 20–40 s with the runed one; the bot that plays it dodges rings, sweeps and gapes, and mostly hits the head.
  - **Angry:** below half its life it's quicker, and three arms come at once.
- **Its death:** "Ulmoth Sinks / The water falls still, and the stairs are clear". It leaves a heart container and a ring or amulet by the stairs.
- **Text:** a room hint on entering the cistern ("Something is under the water. The torches have all gone out."); one-time hints for wading, the ring, the arm lying on the stone, the sweep, the recoil, the head and the ink; the seal message at the stairs.

**5. The shifting rooms and the Crossing.** The gallery swaps for its twin while your back is turned. In the Crossing (a dead end with every torch burning), Disenchant puts the torches out; when the last one goes, the dark takes you to a quiet room that was never joined to anything.

This floor has the game's **first narration**:
- **The swap:** "Behind me, something settled…"
- **The blackout:** "The last of the green went out…"
- **The lights coming back:** "When there was light again…". It cuts the blackout line short.

The Crossing also has its room hint.

**6. The Lower Halls, remembered.** Floor 1 seen from outside yourself (the explore view), with the colour going out of it. Everything you opened is still open, and the wyrm is gone. The banner says "remembered". There is no other text.

**7. The stair without end.** A steep stair of floating slabs over a void that loops seamlessly. The only way on is to step off the side and land softly; a column of light marks the stairs.
- **Narration:** at loops 2, 4, 6, 9 and 12.
- **Hint:** at loop 4, "What's either side of you?"
- **Loop 10:** "The only way off a stair that never ends is off the side."
- **Landing:** a line as you land.

**8. The hall of mirrors.** A first-person mirror maze. The reflection that runs a beat late was a doorway; strike it and the way on is behind it. Its banner reads "The mirrors break / and the stairs were there all along". The "One of them has stopped copying you" toast exists in the code but nothing ever triggers it.

**9. The Narrowing (new).** A quiet antechamber, a portcullis, a maze, and a far hall with the stairs.
- **The trap:** a step inside, the gate drops behind you and the walls start closing in. Corridors narrow, the ceiling comes down as a block of stone, dust falls, and the grinding gets louder and harder. You slow as they squeeze.
- **The time:** about 42–47 s to get through; it scales with the maze's path. Dead ends cost the time it takes to back out.
- **The clue:** a sconce burns at every turning, and every flame leans toward the way out (with the draught). Embers drift the same way.
- **Caught:** a crunch, black, a heart lost. You wake in the antechamber while the walls draw back. The maze stays the same, so the next run is informed.
- **Getting out:** the far gate drops behind you and the walls slam shut.
- **Text:** a hint as the gate drops; after the first crush, the draught hint ("Every flame in that maze leaned the same way…"); "Behind you, the walls meet." as you escape.

**10. Winter, remembered again.** Floor 1's road and castle, years later, in snow, seen like an old handheld game. The map forgets places and invents others. The stairs are just inside the gate. Text: the "remembered" banner, and a one-time toast about the view.

**11. The painted floor.** The tower turns on its side: an ink-print platformer along a battlement, played as Dust.
- **Braziers:** they take your flame and become your checkpoint.
- **Falling off:** costs a heart.
- **The door east:** a narration line, "The stair beyond the door went up…", which carries over into floor 12's arrival.

**12. Morvane.** The throne room, in explore view.
- **The trigger:** stepping past the pillars.
- **His entrance:** a banner, then two spoken lines, about four seconds apart. The first is "So the Order sends its last. A child, with a stick from my wood." The second is "Come then. Let me show you what the books taught me."
- **The fight:** he blinks, throws violet fire in rings, fans and spirals, raises the dead, and shouts "Enough!" at half health.
- **His death:** "Morvane Falls", slow motion, then the victory page "The Vale is Free". He now also drops **an amulet**, the Amulet of Might if you don't have it. The stairs then lead on up.

**13. After him.** A castle floor where other yous appear: a reflection, an echo, one walking a path you took long ago.
- **On arrival:** **The Cup** (chapter, 37 s): the spoon, her trust, the morning after. "I called the sickness his, and I believed it by spring."
- **Narration:** turns on here. The arrival line plays behind the film, so it's never seen, and room lines follow.

**14. The Breathing Halls (new).** A generated castle floor that is alive.
- **The walls:** they swell in and draw back, strongest halfway up, rolling through the building as a slow wave about 6.4 s long.
- **The ceiling:** sags as they swell.
- **Your view:** widens and narrows a little with each breath.
- **The sound:** a long, low groan each time the walls start to come in.
- **Lights:** torches and wall buttons ride on the walls.
- **Narration:** breath lines, for example "Something very large was asleep, and I was inside it."
- **Gameplay:** there's no puzzle in it yet; it's mood. It would be easy to add "throats", narrow gaps that only open on the in-breath, if you want a mechanic.

**15. The shed.** A stone shed in a room that is a great hall inside, and the same shed in the middle of that hall. Your view starts switching on its own ("Your eyes slip."). The pause menu's words go wrong, and the House of Leaves rant starts leaking in (madness passes 0.55 here). Narration and the shed line play here.

**16. Colours melt.** **What I Woke** (chapter, 37 s) plays on arrival: the words he said over her grave, the dead rising with his colour in their eyes, Morvane laying them to rest while he came up the hill behind and called him their master. "I needed a tower to climb." Colours drift and trail, the view slips, and the rant in the pause menu gets longer.

**17 and up: rolled.** Each floor gets a plan and a view from its seed (shift, stair, mirror, winter, painted, shed, memory, chasm, narrow, breathe, sunken, or plain) and rolled disturbances. Madness keeps climbing to 1. There are no more films, no boss and no ending.

## The armoured knight, and the Blade spells

**The knight** is an empty suit of plate with a green light behind the visor, painted with six walking frames, three attacks and the heap it falls to. Generated floors carry it from floor 4: one or two a floor at first, three or four past floor 16. It's quicker than the dead (2.3 against a skeleton's 1.75) and takes about four times a skeleton's beating.
- **Its attacks:** a quick slash up close; an overhead smash that lands a step in front of it (a wide ring shows where); and, from further off, it lowers its shield and charges. It can't turn once it's running, and if it hits a wall it reels.
- **What doesn't work:** spells glance off its armour (a fifth as much, less into the shield). The staff, from the front, does a third.
- **What does:**
  - Get behind it: the staff does full damage there.
  - Make it helpless: Lift it, freeze it, or catch it reeling after a charge into a wall. The staff then does double. A Lifted knight crashes down and reels.
  - Armour up: Ice Armor takes its blows and freezes it where it stands.
  - Put an edge on the staff (below): a blade breaks its guard.
- **Preset:** "Knight-Breaker" in the spell builder: Lift, Storm Sword, Ice Armor.

**Blade spells.** A fourth shape for every element, 3 mana. The staff above your hand is gone in a flash and a sword stands in its place for 9 s, glowing in the element. It strikes heavier (+2), reaches further and knocks back harder, and it flickers as it runs out.
- **Flame Sword:** sets what it hits burning, burns bones and lights torches.
- **Frost Blade:** freezes what it hits.
- **Storm Sword:** stuns, and leaps to the next enemy.
- **Gale Blade:** throws what it hits up into the air.

## The story's chapters

Painted like the opening (Witcher 3 storybook panels), told by the hero, each opening on its title. They give the
backstory back a piece at a time (`docs/STORY.md` has the truth they circle, and every line):

| Where | Chapter | It gives you |
|---|---|---|
| Floor 2, arriving | The Stranger | a healer from the castle at the door; "I knew what he was. I sent him away." |
| Floor 5, arriving | Remedies | he treated her himself (foxglove, nightshade); the opening's bedside again; he begged at the castle gate |
| Floor 12, arriving | The Night She Died | his version: Morvane's violet light, and she was gone. "That is how I remember it." |
| Morvane falls | His Last Words | "It was not the sickness, gardener. It was the cup." A pink flower in his hand |
| Floor 13, arriving | The Cup | the kitchen spoon, her trust, the morning after |
| Floor 16, arriving | What I Woke | the words over her grave, the dead with his colour in their eyes, the hill. "I needed a tower to climb." |

Once The Cup has played, a mourner's keening sometimes carries words ("…the little silver spoon…").

## The newer enemies

Each one asks for a mechanic the game already has:

- **The shade** (from floor 2, in rooms that start dark): your own outline, his eyes burning in your colour. In the dark
  your blows pass through it and it's quick; in light it's solid and slower. Light a torch near it, hold a flame on your
  staff, or wear an Ember Cloak.
- **The cinder** (from floor 3): a charred corpse walking in green fire. Fire feeds it, and the staff and lightning go
  through it; ice hurts it half again, a frozen one is quenched and the staff breaks it. Its touch burns, it throws
  green fire, and shallow water eats at it.
- **The mourner** (from floor 4; one always on the drowned floor): a veiled widow with a pink flower at her breast. She
  keeps her distance and keens: a rising wail, then a keen that goes through stone and can't be outrun. Ice Armor takes
  it, and she freezes. Lightning cuts the keen off. She's frail otherwise.
- **The armoured knight** (from floor 4), above.

## Films that never play in the game

- **Morvane's entrance** (villain-cut.js, 28 s) and **The last wizard** (hero-cut.js, 36.5 s): both are only reachable at `film.html`.
- **The memory films** (memory-cut.js, 51 s and 45 s, pixel style) used to play on 13 and 16. The story's chapters replace them; their best lines live on in The Cup and What I Woke. Still at `film.html?film=memory1` and `memory2`.
- **The old five-slide pixel intro** in game.html: dead code, but its images still load.

## Pacing notes, for your call

- **Chapters now come at 2, 5, 12 (twice), 13 and 16.** Act 2 runs from Remedies (5) to The Night She Died (12) on banners and a little narration: a long stretch with no new piece of the story, which you may want to break with one more chapter mid-act (the stair or the mirrors would suit it).
- **Morvane is on 12 now.** He moved to 11 when the Narrowing went in, and to 12 when the drowned floor went in at 4. To bring him back down, move a floor after him or drop one, by editing the `LADDER`. The level select's crown and the madness curve follow automatically.
- **The drowned floor took 4.** Act 1 now ends on a boss, as act 2 does: the wyrm on 1, the kraken on 4, Morvane on 12. The tricks (and the madness) start on 5.
- **The chasms took floor 3**, which was a second generated castle floor. Act 1 now teaches Levitate on its own floor instead of a second round of the floor-2 puzzles.
- **Narration starts on floor 5**, not after Morvane as the notes say. Those lines are tied to the trick events.
- **The arrival chapters hide the arrival narration line** that fires 4 s after you arrive (as the memory films did).
- **Continuity:**
  - She's buried under the *oak* in the opening and the chapters; only the retired memory films said *willow*.
  - Morvane calls the hero "A child", though the opening shows a grown widower.
  - The victory page said the stairs lead *down*. That's fixed: they lead up now.
- **Pickups:** rings and amulets replace levels. Floor 1 gives one (from the wyrm), most later floors have one or two in chests and behind puzzles, the kraken leaves one with a heart, knights sometimes drop one, and Morvane leaves an amulet.
