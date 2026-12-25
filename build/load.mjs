// Finds the trip (yours in trip/, else the bundled sample) and works out everything the page and server derive from it.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const SAMPLE = path.join(ROOT, "examples", "lisbon-porto");
// TRIP_DIR points the build at another folder (used by the tests, and handy for keeping several trips).
export function tripDir() {
  if (process.env.TRIP_DIR) return path.resolve(process.env.TRIP_DIR);
  const mine = path.join(ROOT, "trip");
  return fs.existsSync(path.join(mine, "trip.json")) ? mine : SAMPLE;
}
export function loadTrip(dir = tripDir()) {
  const file = path.join(dir, "trip.json");
  let trip;
  try { trip = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { throw new Error(file + ": " + e.message); }
  return { dir, file, trip, sample: path.resolve(dir) === SAMPLE };
}

export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
export function addDays(iso, n) { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function hav(a, b) {
  const R = 6371000, r = Math.PI / 180, p1 = a[0] * r, p2 = b[0] * r;
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((b[1] - a[1]) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// One weather spot per day (its area's center unless the day says otherwise), plus any extra spots the day lists.
export function spotsOf(trip) {
  const out = [];
  trip.days.forEach((d, i) => {
    const a = d.area ? trip.areas[d.area] : null, w = d.weather || {};
    const ll = w.ll || a?.center, tz = w.tz || a?.tz;
    // A day trip more than 20 km out: weather for there first, and for where you started.
    const away = !!(w.ll && a && !w.sea && hav(w.ll, a.center) > 20000);
    if (ll && tz) out.push({ k: "d" + (i + 1), day: i + 1, date: d.date, name: w.name || a.name, ll, tz, from: w.from ?? 8, to: w.to ?? 21, ...(w.sea ? { sea: true } : {}), ...(away ? { away: true } : {}) });
    if (away) out.push({ k: `d${i + 1}b`, day: i + 1, date: d.date, name: a.name, ll: a.center, tz: a.tz, from: w.from ?? 8, to: w.to ?? 21, base: true, extra: "Where you start" });
    (d.extraWeather || []).forEach((x, j) => out.push({ k: `d${i + 1}x${j + 1}`, day: i + 1, date: d.date, name: x.name, ll: x.ll, tz: x.tz, from: x.from ?? 6, to: x.to ?? 21, extra: x.label }));
  });
  return out;
}
export function configOf(trip) {
  const c = {
    spots: spotsOf(trip),
    countries: Object.entries(trip.countries).map(([name, x]) => ({ name, advisory: x.advisory ?? null, embassyCode: x.embassyCode ?? null, ukSlug: x.ukSlug ?? null })),
  };
  return { version: crypto.createHash("sha1").update(JSON.stringify(c)).digest("hex").slice(0, 10), ...c };
}
// Changes when a place moves or a walking leg changes, so the build can say the drawn map is out of date.
export function mapKey(trip) {
  const legs = trip.days.flatMap((d) => (d.options || []).flatMap((o) => o.steps.slice(1).map((s, i) => [d.area, o.steps[i].p, s.p, s.by])));
  const places = Object.entries(trip.areas).map(([k, a]) => [k, Object.entries(a.places).filter(([, p]) => !p.food).map(([id, p]) => [id, p.ll])]);
  return crypto.createHash("sha1").update(JSON.stringify([places, legs])).digest("hex").slice(0, 10);
}
