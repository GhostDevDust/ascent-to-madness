// Ascent to madness: the higher you climb Morvane's tower, the less the tower (and you) can be trusted.
// madnessOf(floor) goes 0 -> 1 from floor 2 to floor 12. Each floor rolls its own set of disturbances (seeded, so a
// floor is the same until you leave it), subtle at first: a style flickers for a frame, a room name is not quite what
// it was. Later the views slip, the pause menu forgets its words, the stairs never end, and you walk on the ceiling.
// Pure rules and words; game.html and the views read s.mad and draw it.

export const madnessOf = (floor) => (floor <= 1 ? 0 : Math.min(1, (floor - 2) / 10 + 0.05));
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s ^ (s << 13)) >>> 0, s = (s ^ (s >>> 17)) >>> 0, s = (s ^ (s << 5)) >>> 0) / 4294967296); }

// the looks a floor can slip into
export const STYLES = ["hd", "retro", "cga", "film", "acid"];
export const STYLE_NAMES = { hd: "as it should be", retro: "a handheld, long ago", cga: "four colours", film: "too real", acid: "melting" };

// Every effect, with the floor it can start on and how likely it is (scaled by madness). The structural ones change
// the floor plan (floorgen + madfloors); the rest are only how the floor is shown, so they can never break it.
export const EFFECTS = {
  style:   { from: 4, p: (m) => m * 0.9, desc: "the world slips into another look (handheld, four colours, film, melting)" },
  flicker: { from: 2, p: (m) => 0.5 + m * 0.5, desc: "for a frame, another look shows through" },
  acid:    { from: 6, p: (m) => (m - 0.4) * 1.2, desc: "colours breathe, walls swim, everything leaves trails" },
  ceiling: { from: 5, p: (m) => (m - 0.3) * 0.6, desc: "you walk on the ceiling" },
  doubles: { from: 4, p: (m) => m * 0.5, desc: "other yous: a reflection, an echo of where you were, one that won't stop walking" },
  bigger:  { from: 3, p: (m) => 0.25 + m * 0.3, desc: "a shed that is much bigger on the inside" },
  stairs:  { from: 3, p: (m) => 0.12 + m * 0.25, desc: "the stairs up never end (look at the map: it doesn't lie)" },
  winter:  { from: 3, p: (m) => 0.1 + m * 0.15, desc: "the stairs lead outside, into a winter that already happened" },
  side:    { from: 4, p: (m) => 0.1 + m * 0.22, desc: "the tower turns on its side: a painted floor, side-scrolling, like an old ink print" },
  mobius:  { from: 4, p: (m) => 0.08 + m * 0.2, desc: "a corridor with one side: go round once and you're upside down" },
  garble:  { from: 4, p: (m) => m, desc: "the pause menu forgets its words, then starts to talk" },
  narrate: { from: 2, p: (m) => 0.6 + m * 0.4, desc: "someone remembers this floor for you, not quite right" },
  slip:    { from: 6, p: (m) => (m - 0.4) * 0.9, desc: "the view changes by itself" },
  names:   { from: 3, p: (m) => m, desc: "rooms are never called the same thing twice" },
  maplies: { from: 5, p: (m) => m * 0.6, desc: "the scrying map shows rooms that aren't there" },
};
export const PLAN_EFFECTS = ["stairs", "winter", "mobius", "side"]; // at most one of these per floor (they're whole floor plans)

// The tower, floor by floor. Every floor has one way of being seen (its view: you don't get to change it) and one thing
// wrong with it (its plan), and the wrongness grows as you climb: first the rooms won't stay put, then the stairs won't
// end, then there are a thousand of everything, then the throne; past it the castle comes back in winter, other yous walk
// beside you, the floor turns over, the tower turns on its side, and at the top your eyes stop listening to you.
//   view: "hd" explore · "fp" first person · "top" the old handheld map · "side" the castle side-on · "painted" the ink-print platformer
export const LADDER = {
  1: { view: "hd", plan: null, effects: [] },                                              // the castle: torches, the wyrm, the key
  2: { view: "fp", plan: "shift", effects: ["narrate"] },                                  // rooms change behind your back
  3: { view: "fp", plan: "stair", effects: ["narrate", "flicker"] },                       // the stair without end: the only way on is off
  4: { view: "hd", plan: "mirror", effects: ["narrate", "flicker"] },                      // a thousand pillars, a hundred yous, one liar
  5: { view: "hd", plan: "throne", effects: ["narrate"] },                                 // Morvane
  6: { view: "top", plan: "winter", effects: ["narrate", "maplies", "flicker"] },          // the castle again, years later, seen like an old handheld game
  7: { view: "side", plan: null, effects: ["narrate", "doubles", "garble", "flicker"] },   // side-on, and you're not the only you
  8: { view: "fp", plan: "mobius", effects: ["narrate", "garble", "style", "flicker"] },   // a corridor with one side
  9: { view: "painted", plan: "side", effects: ["narrate", "garble"] },                    // the tower turns on its side
  10: { view: "hd", plan: "shed", effects: ["narrate", "acid", "slip", "doubles", "garble"] }, // bigger inside, melting, and your eyes slip
  11: { view: "fp", plan: "deep", effects: [] },                                           // everything at once
};
const RANDOM_PLANS = [["shift", "fp"], ["stair", "fp"], ["mirror", "hd"], ["mirror", "fp"], ["winter", "top"], ["mobius", "fp"], ["side", "painted"], ["shed", "hd"], [null, "side"], [null, "top"], [null, "hd"], [null, "fp"]];
// floors past the ladder: a plan and a view picked by the floor's seed, and the usual rolls on top
export function ladderStep(floor, seed) {
  if (LADDER[floor]) return LADDER[floor];
  const r = rng(seed ^ 0x1add3), [plan, view] = RANDOM_PLANS[Math.floor(r() * RANDOM_PLANS.length)];
  return { view, plan, effects: null };
}
const PLAN_ON = { stair: "stairs", winter: "winter", mobius: "mobius", side: "side", shed: "bigger" };

// what happens on this floor. demo: force one effect (and a madness level) for the demo menu; step: the floor's
// place on the ladder (its effects are fixed; past the ladder they're rolled)
export function rollMadness(floor, seed, demo = null, step = null) {
  const m = demo ? Math.max(madnessOf(floor), 0.75) : madnessOf(floor), r = rng(seed ^ 0x5eed);
  const on = {};
  if (demo) on[demo] = true;
  else if (step?.plan === "deep") { for (const e of Object.keys(EFFECTS)) if (!["stairs", "winter", "mobius", "ceiling", "side", "bigger", "slip", "names"].includes(e)) on[e] = true; }
  else if (step?.effects) { for (const e of step.effects) on[e] = true; if (PLAN_ON[step.plan]) on[PLAN_ON[step.plan]] = true; }
  else if (floor > 1) {
    for (const [k, e] of Object.entries(EFFECTS)) if (!PLAN_EFFECTS.includes(k) && k !== "bigger" && k !== "names" && floor >= e.from && r() < e.p(m)) on[k] = true;
    if (step && PLAN_ON[step.plan]) on[PLAN_ON[step.plan]] = true;
    if (floor === 5) { delete on.ceiling; delete on.slip; delete on.doubles; } // the boss fight stays readable
  }
  if (["shift", "stair", "mirror"].includes(step?.plan)) { delete on.slip; delete on.ceiling; } // those tricks need your eyes where they are
  const styles = STYLES.filter((s) => s !== "acid" || on.acid);
  const style = on.style ? styles[1 + Math.floor(r() * (styles.length - 1))] : on.acid ? "acid" : "hd";
  return { m, floor, seed, on, style, styleSchedule: on.style && m > 0.55 ? styles : null, demo };
}

// ---------- words ----------
const GLYPHS = "ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ∆∇∂∫≈≠⊕⊗¤§¶†‡";
const ZALGO = ["̀", "́", "̂", "̃", "̈", "̊", "̖", "̗", "̣", "̤", "̰", "̴", "̶", "̸"];
// garble a string: k = 0 leaves it alone; 1 replaces nearly every letter. Stable per (seed, string) so it doesn't jitter
export function garble(str, k, seed = 1) {
  if (k <= 0) return str;
  const r = rng(seed + [...str].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  let out = "";
  for (const ch of str) {
    if (!/\p{L}/u.test(ch)) { out += ch; continue; }
    const x = r();
    if (x < k * 0.35) out += GLYPHS[Math.floor(r() * GLYPHS.length)];
    else if (x < k * 0.6) out += String.fromCharCode(97 + Math.floor(r() * 26));
    else if (x < k * 0.75) out += ch + ZALGO[Math.floor(r() * ZALGO.length)] + (k > 0.7 ? ZALGO[Math.floor(r() * ZALGO.length)] : "");
    else out += ch;
  }
  return out;
}
// the menu's words, slowly replaced by the tower's
const WRONG = { Paused: ["Stopped?", "Held", "Remembered", "Still"], Move: ["Be moved", "Drift"], "Staff strike": ["Strike yourself", "Strike"], "Your colour": ["Their colour", "His colour", "Your color", "My colour"], Views: ["Eyes", "Lies"], Controls: ["Controlled", "Controls you"], "Spell builder": ["Spell unbuilder", "What you were taught"] };
export function wrongWord(str, k, seed) { const opts = WRONG[str]; if (!opts || k < 0.35) return str; const r = rng(seed + str.length); return r() < k ? opts[Math.floor(r() * opts.length)] : str; }

// a rant that leaks into the pause menu, the way a footnote takes over a page. "tower" is always in violet
const RANT = [
  "I have counted the steps of this tower three times and arrived at three numbers.¹ The second was the largest. The third was smaller than the first, which is not possible, because I was climbing.",
  "There is a room on this floor that I have walked through twice and that has two doors and one wall.² I have written its dimensions down. The inside is larger than the outside by a little more than the width of my hand, and growing.",
  "Morvane did not build the tower. I am nearly sure of this. The tower was here before the vale and the vale grew up around it the way grass grows up around a stone.³",
  "When I pause, the tower does not.⁴",
  "I remember everything. I remember that I remember everything.⁵ I do not remember coming in.",
];
const NOTES = [
  "¹ 113, 7,212, and 96. See also the stair that does not end, and the note on counting, which I have lost.",
  "² If you are reading this in the menu, you have stopped. ~~Do not stop.~~ It is fine to stop.",
  "³ This is what the Order taught. The Order also taught that the dead stay dead.",
  "⁴ Check. Count the torches before you pause and after. ~~There are more.~~ There are the same number. There are more.",
  "⁵ A man who remembers everything cannot forget a lie he was told, and so he carries it like a true thing, and climbs with it.",
];
export function rant(m, seed) {
  const r = rng(seed + 99), n = Math.min(RANT.length, 1 + Math.floor(m * RANT.length));
  const picks = RANT.map((t, i) => [t, NOTES[i], r()]).sort((a, b) => a[2] - b[2]).slice(0, n);
  const tower = (s) => s.replace(/\btower\b/g, '<span class="tower">tower</span>').replace(/~~(.+?)~~/g, "<s>$1</s>");
  return `<div class="rant">${picks.map(([t]) => `<p>${tower(t)}</p>`).join("")}<div class="notes">${picks.map(([, n]) => `<p>${tower(n)}</p>`).join("")}</div>`
    + (m > 0.85 ? `<p class="sideways">${tower("the tower is listening the tower is listening the tower is")}</p><p class="mirror">${tower("you were always going up")}</p>` : "") + "</div>";
}

// narration: a voice that remembers this climb, looking back on it, perfectly and wrongly (after the Book of the New Sun:
// a narrator who swears he forgets nothing, and who is not telling you everything)
const LINES = {
  floor: [
    "I have said that I forget nothing. I remember this floor, and I remember that I had not yet come to it.",
    "Here, I think, is where I first began to doubt the stairs.",
    "I set down what happened on this floor as I remember it, which is to say exactly. Others who were there remember it differently. There were no others.",
    "It was on this floor that I first heard the tower breathing. I have since decided that it was me.",
    "My reader will ask why I did not turn back. I did. This is where I arrived.",
    "I counted the floors as I climbed. I have the numbers still. They do not agree with one another.",
    "The Order taught me that a tower has a top. I record that here, so that it is recorded somewhere.",
  ],
  room: [
    "I had been in this room before. Not on this climb.",
    "This room I do not remember, though I am standing in it.",
    "Here, a torch I had lit was burning before I lit it.",
    "I remember this room as smaller.",
    "I remember Elowen here. She was never here.",
    "Someone had written my name on the wall in a hand I knew. It was mine.",
  ],
  stairs: [
    "The stairs went on. I have said that I remember everything; I do not remember the top.",
    "I counted the steps. Then I counted them again, because the first number was too large to be true.",
    "Somewhere above me, someone was coming down. Their footsteps matched mine exactly.",
    "Up, the tower said, in my voice. Up is the only way it knows how to lie.",
    "On either side of the stair there was nothing at all, and the nothing was patient.",
  ],
  winter: ["It was winter. It had been autumn on the stairs a moment before. I remember the snow as warm.", "I had been here before: the road, the gate, the graves. It was the first night. It was years later."],
  side: ["The tower lay down on its side, and I walked along it like a man walking along a painting.", "Two suns. I remember there being two suns, and that neither of them was the moon.", "Everything was red, and I was not, and the dead were the colour of the sea."],
  mobius: ["The corridor had one side. I walked the length of it twice before I understood that I was walking on the inside of the outside."],
  doubles: ["I was not alone on this floor. I was there several times.", "One of me looked back. I did not."],
  bigger: ["The shed was no bigger than a wardrobe. I walked inside it for a long time."],
};
export function line(kind, seed) { const L = LINES[kind] || LINES.floor, r = rng(seed + kind.length * 13); return L[Math.floor(r() * L.length)]; }

// room names drift: the same room, renamed by a mind that is losing its grip on it
const DRIFT = [(n) => n.replace(/^The /, "The Other "), (n) => n.replace(/^The (\w+) (\w+)/, "The $2 That Was $1"), (n) => n + " (again)", (n) => n.replace(/^The /, "My "), (n) => `The ${n.split(" ").pop()} I Was Never In`, (n) => [...n].reverse().join(""), (n) => n.replace(/[aeiou]/g, "")];
export function driftName(name, m, visits, seed) {
  if (m < 0.25 || visits < 1) return name;
  const r = rng(seed + visits * 7 + name.length);
  return r() < m ? DRIFT[Math.floor(r() * DRIFT.length)](name) : name;
}
