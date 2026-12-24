# Ascent to Madness: the story

The opening tells it the way the hero tells it: a clear good man and a clear bad one (the "modern" telling Dustin asked
for on Dec 22). Then, chapter by chapter as you climb, painted cutscenes in the same Witcher 3 storybook style give the
backstory back, one piece at a time, until his version doesn't stand up any more. He never says it plainly. He only
stops being able to avoid it.

## What really happened (never told outright)

- He was a gardener of small things in Brackenhollow, the last wizard of an old Order. He and Elowen lived in the oak.
- She fell ill: tired, then weak, her heart slow.
- **Morvane was a healer.** The castle three days through the forest was a house of healing, and he was its master.
  The first autumn she was ill, he came to their door with his satchel. The hero, proud and distrustful of him,
  sent him away.
- **The hero treated her himself**: willow bark, foxglove for her heart, and a little nightshade to let her sleep. He
  measured the foxglove with the kitchen spoon. His master had used a little silver one. He was slowly poisoning her.
- In the first snow she got worse. He went up to the castle and begged, and Morvane came down in the night. Morvane saw
  the cup and knew. He sent the hero out of the room and fought for her with everything he had (the violet light).
  She died anyway.
- Morvane told him: *it was not the sickness, it was the cup.* The hero threw him out of the house, and by spring
  he had made himself believe the sickness came from the castle.
- The night they buried her, he spoke the words the Order forbids over her grave. Every dead thing in the vale
  stood up with **his** colour in their eyes. One of them was her. He struck it down without knowing it: the skeleton
  in the old hero film, with the pink flower in its bones.
- Morvane came down to lay the dead to rest. The villagers ran from the wood. The hero came up the hill behind him and
  named him their master. Morvane took a pink flower to her grave and wept there.
- The tower is the shape of his guilt. He needed someone to climb toward.

## How it's told

| When | Chapter | Panels | What it gives you |
|---|---|---|---|
| Title | **The opening** (5 panels) | garden, bedside, grave, workshop, castle | His version: she fell ill, *the sickness came from the castle*, revenge. Clear good and evil |
| Arriving on floor 2 | **The Stranger** | door, lantern | A stranger from the castle came to the door; "he said he was a healer"; *I knew what he was. I sent him away* |
| Arriving on floor 5 (after the kraken) | **Remedies** | remedies, bedside (the opening's, again), gate | He treated her himself: willow bark, foxglove, nightshade. She slept more. He went up to the castle and begged |
| Arriving on floor 12 (Morvane's) | **The Night She Died** | vigil, violet | Still his version: Morvane sent him out; when he came back the room was full of violet light and she was gone. *That is how I remember it* |
| Morvane falls | **His Last Words** | fallen, flower | Morvane, dying: *It was not the sickness, gardener. It was the cup. I told you then.* A pressed pink flower in his hand. *He would have said anything* |
| Arriving on floor 13 | **The Cup** | spoon, cup, chair | It comes out: the kitchen spoon, her trust, the morning after. *I called the sickness his, and I believed it by spring* |
| Arriving on floor 16 | **What I Woke** | grave (the opening's, again), rising, hill | The words over her grave, the dead rising with his colour in their eyes, Morvane laying them to rest, *I needed a tower to climb* |

The two reprised paintings are the point: the same bedside and the same grave from the opening, seen again with what
you now know.

## The words

First person, plain and short, one line or two per panel, as in the opening. Morvane's words are in quotation marks.

**The Stranger**
1. *door:* "The first autumn she was ill, a stranger came to our door from the castle. He said he was a healer."
2. *lantern:* "I knew what he was. I sent him away. She watched from the window until his lantern was gone."

**Remedies**
1. *remedies:* "I made her remedies myself, the way my master taught me. Willow bark for the pain. Foxglove for her heart. Nightshade, a little, so she could sleep."
2. *bedside:* "She slept more, and longer, and woke less."
3. *gate:* "In the first snow I went up to the castle. I had never begged anyone for anything."

**The Night She Died**
1. *vigil:* "He came down in the night. He sent me out of the room."
2. *violet:* "When I came back, the room was full of his light, and she was gone. That is how I remember it."

**His Last Words**
1. *fallen:* "“It was not the sickness, gardener. It was the cup. I told you then.”"
2. *flower:* "“I took a flower to her grave. I hope you didn't mind.” He would have said anything."

**The Cup**
1. *spoon:* "Foxglove, for her heart. My master measured it with a little silver spoon. I used the one from the kitchen."
2. *cup:* "She drank it because I made it. She would have drunk anything I made."
3. *chair:* "He told me what was in the cup. I put him out of the house. I called the sickness his, and I believed it by spring."

**What I Woke**
1. *grave:* "The night we buried her, I said the words the Order forbids over her grave."
2. *rising:* "Everything in the vale that had died stood up again, with my colour in their eyes."
3. *hill:* "He came down from his castle to lay them to rest. I came up the hill behind him, and called him their master. I needed a tower to climb."

## The look

As the opening (`docs/OPENING-STORY.md`): Victorian storybook, ink and watercolour, painted by `tools/sd_story.py`
from drawn depth layers and played by `shared/story-cut.js` with parallax, live touches and ink-wash dissolves.

- **His colour is dusty blue, hers dusty rose and the pink flower, Morvane's violet.** In the true scenes Morvane is
  the same man as the villain (long grey hair and beard, a dark hooded robe with violet trim) with kind tired eyes, a
  lantern and a healer's satchel. In *The Night She Died*, told the hero's way, his light fills the room.
- **The lie keeps the opening's shapes; the truth softens them.** The door and the lantern are dusk in the round oak
  house; the remedies are warm and careful (the danger is only in the names); the gate is a small blue figure in snow
  under a huge wall; the throne room is cold stone with the violet going out; the cup scenes are lit like the
  bedside, by one small candle; the rising is the grave's blue-grey turned to night, with *his* blue in the eyes.

## Placement in the code

`LADDER` entries carry `story: "<chapter>"` (madness.js); game.html plays it on arrival (once per run). His Last
Words plays from the `morvanedown` event before the victory page. The old memory films (`shared/memory-cut.js`) are
kept but no longer on the ladder: their best lines are folded into these chapters (Morvane at the grave with a flower,
the dead with the hero's colour in their eyes, the flower in the bones). `film.html?film=story&ch=<chapter>` plays a
chapter on its own; the title screen's demos have **story** (all of them, in order).

## Painting notes (Dec 23)

- **Moods must describe the air, not the people.** `sd_story.py` puts the scene's mood line into every painting pass,
  the empty backdrop's too, so a mood that mentions people gets strangers painted into the walls (it happened in
  remedies, violet, spoon and cup on the first run). People go in their own layer's description only.
- **Big close-ups of hands paint flat.** The first violet, flower and spoon were close-ups and came out as cut-out
  gloves; they're medium shots now. The flower's open hand is still the weakest thing in the set.
- **The hero needs a man's shirt, waistcoat and trousers drawn**, or a flaring shape paints as a dress (remedies, chair).
- On the hill, the dead slumping round Morvane painted as small glowing shapes, more lights than bones: they read as
  souls laid to rest, so they were kept.
- Every panel: `python tools/sd_story.py paint <name> [seed=N]` (about 90 s a pass on the GTX 970), `cut` to re-cut;
  stills with `CH=<chapter> node tools/shot-story.mjs <seconds ...>`.
