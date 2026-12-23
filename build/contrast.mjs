// npm run contrast: measures every text and map color pair in each theme of src/page.html (WCAG 2 contrast).
// Text needs 4.5:1. Marks you must be able to tell apart (routes, rings, outlines of controls) need 3:1.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rgb = (h) => { h = h.slice(1); if (h.length === 3) h = [...h].map((c) => c + c).join(""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lum = (h) => rgb(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Each theme is one block: "/* theme: light */ :root { --bg: #…; … }"
export function themes(css) {
  const out = {};
  for (const m of css.matchAll(/\/\* theme: (\w+)[^*]*\*\/[^{]*\{([^}]*)\}/g)) out[m[1]] = Object.fromEntries([...m[2].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((x) => [x[1], x[2]]));
  return out;
}
const GROUNDS = ["bg", "surface", "surface-2"], LV = ["l1", "l2", "l3", "l4"];
const TEXT = [
  ...["ink", "muted", "accent"].flatMap((f) => GROUNDS.map((g) => [f, g])),
  ...LV.flatMap((f) => [[f, "surface"], [f, "surface-2"], [f, "bg"], ["surface", f], ["pin", f]]), // labels, then numbers on level-colored dots
  ...["adv1", "adv2", "adv3", "adv4"].map((f) => [f, "surface"]),
  ["ink", "accent-soft"], ["accent", "accent-soft"], ["accent-ink", "accent"], ["bg", "ink"], ["surface", "ink"], ["me-ink", "me"], ["pin-ink", "pin"],
];
const MARKS = [
  ...["ink", "accent", ...LV, "pick"].flatMap((f) => [[f, "land"], [f, "sea"]]), // rings, rides, routes and chosen walks on the map
  ["track", "sea"], ["me", "surface"], ["ctl", "surface"], ["ctl", "bg"],
];
export function measure(t) {
  return [...TEXT.map((p) => [...p, 4.5]), ...MARKS.map((p) => [...p, 3])].map(([f, g, need]) => ({ f, g, need, r: t[f] && t[g] ? ratio(t[f], t[g]) : 0 }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2] || path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "src", "page.html");
  let bad = 0;
  for (const [name, t] of Object.entries(themes(fs.readFileSync(file, "utf8")))) {
    const rows = measure(t), low = rows.filter((x) => x.r < x.need), min = (n) => Math.min(...rows.filter((x) => x.need === n).map((x) => x.r)).toFixed(2);
    bad += low.length;
    console.log(`${name}: ${rows.length} pairs, lowest text ${min(4.5)}, lowest map or control mark ${min(3)}, ${low.length} too low`);
    low.forEach((x) => console.log(`  ${x.f} on ${x.g}: ${x.r.toFixed(2)}, needs ${x.need}`));
  }
  process.exit(bad ? 1 : 0);
}
