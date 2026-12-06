// Your colour: it tints your robe and every spell you cast. (Each player gets their own when multiplayer comes.)
// A colour is two shade ramps made from a hue: the robe (9 steps, dark to light) and the spell glow (7 steps).
// The ramps are written straight into RAMP.robe / RAMP.spell (the painter) and PAL S/U/V/W + J/K/N (the 16px sprites),
// so everything that draws you reads the current colour; caches register a reset with onTheme().
import { RAMP } from "./painter.js";
import { PAL } from "./art.js";

export const COLORS = [
  { id: "verdant", name: "Verdant", spell: [135, 1.0], robe: [265, 0.32] }, // the default: green magic, purple robe
  { id: "amethyst", name: "Amethyst", spell: [280, 1.0], robe: [285, 0.38] },
  { id: "crimson", name: "Crimson", spell: [355, 1.0], robe: [350, 0.42] },
  { id: "azure", name: "Azure", spell: [205, 1.0], robe: [220, 0.42] },
  { id: "gold", name: "Gold", spell: [45, 1.0], robe: [30, 0.32] },
  { id: "frost", name: "Frost", spell: [185, 0.9], robe: [200, 0.2] },
  { id: "ember", name: "Ember", spell: [22, 1.0], robe: [15, 0.18] },
  { id: "ivory", name: "Ivory", spell: [60, 0.15], robe: [240, 0.06] },
];

const hsl = (h, s, l) => {
  const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
};
const robeRamp = ([h, s]) => [0.05, 0.1, 0.15, 0.22, 0.32, 0.42, 0.52, 0.65, 0.8].map((l, i) => hsl(h, Math.min(1, s * (0.7 + i * 0.06)), l));
const spellRamp = ([h, s]) => [[0.07, 0.8], [0.2, 0.8], [0.3, 0.8], [0.4, 0.8], [0.5, 0.9], [0.6, 1], [0.78, 1], [0.9, 1]].map(([l, ss]) => hsl(h, s * ss, l));

// the two colours of a swatch (robe, spell), without switching to it
export function swatch(id) {
  const c = COLORS.find((x) => x.id === id) || COLORS[0];
  return c.id === "verdant" ? ["#4b3a6b", "#39ff6a"] : [robeRamp(c.robe)[4], spellRamp(c.spell)[5]];
}
const listeners = new Set();
export const onTheme = (fn) => { listeners.add(fn); return fn; };

export const theme = { id: "", name: "", robe: [], spell: [], hex: 0, css: "", glow: "" };
export function setTheme(id) {
  const c = COLORS.find((x) => x.id === id) || COLORS[0];
  const robe = c.id === "verdant" ? ["#0e0a16", "#1d1430", "#2a1f3d", "#3a2b55", "#4b3a6b", "#614c8a", "#7a64a3", "#9a86c4", "#beb0e0"] : robeRamp(c.robe);
  const spell = c.id === "verdant" ? ["#04200f", "#0d5e2a", "#168a3a", "#1fae45", "#2ed65a", "#39ff6a", "#8dffaa", "#d8ffe2"] : spellRamp(c.spell);
  RAMP.robe.splice(0, RAMP.robe.length, ...robe);
  RAMP.spell.splice(0, RAMP.spell.length, ...spell);
  Object.assign(PAL, { S: spell[5], U: spell[3], V: spell[1], W: spell[6], J: robe[2], K: robe[4], N: robe[6] });
  Object.assign(theme, { id: c.id, name: c.name, robe, spell, hex: parseInt(spell[5].slice(1), 16), css: spell[5], glow: spell[6] });
  try { localStorage.setItem("dc-color", c.id); } catch {}
  for (const fn of listeners) fn(theme);
  return theme;
}
let saved = "verdant";
try { saved = localStorage.getItem("dc-color") || saved; } catch {}
setTheme(saved);
