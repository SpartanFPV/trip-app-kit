// npm run geocheck: looks every place up in OpenStreetMap by name and measures how far your coordinates are from it.
// This is the check that catches invented or misplaced coordinates, and restaurants that do not exist.
// It sends place names (not traveler details) to nominatim.openstreetmap.org, one a second, and caches the answers.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT, loadTrip, hav } from "./load.mjs";

const { trip, file } = loadTrip(), cache = path.join(ROOT, "cache");
fs.mkdirSync(cache, { recursive: true });
let bad = 0, unknown = 0, ok = 0, loose = 0;
const words = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !/^(cafe|restaurante?|mercado|market|bar|casa|the|taqueria|cervejaria|cantinho)$/.test(w));
console.log("Checking coordinates in " + file);
for (const [aid, a] of Object.entries(trip.areas)) for (const [pid, p] of Object.entries(a.places)) {
  if (p.q === false) continue; // private or unmappable places can opt out
  const q = p.q || `${p.n}, ${p.zone || a.name}, ${a.country}`;
  const f = path.join(cache, "osm-" + crypto.createHash("sha1").update(q).digest("hex").slice(0, 12) + ".json");
  let r = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
  if (!r) {
    const res = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=5&q=" + encodeURIComponent(q), { headers: { "User-Agent": "trip-app-kit-geocheck/1.0" }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) { console.log(`  could not check ${aid}.${pid}: OpenStreetMap answered ${res.status}`); unknown++; continue; }
    r = await res.json(); if (r.length) fs.writeFileSync(f, JSON.stringify(r)); // an empty answer is asked again next time
    await new Promise((x) => setTimeout(x, 1100));
  }
  if (!r.length) { console.log(`  NOT FOUND ${aid}.${pid}: "${q}". Set "q" to its name and street, or confirm it on a map yourself`); unknown++; continue; }
  const hit = r.map((x) => ({ x, m: hav(p.ll, [+x.lat, +x.lon]) })).sort((u, v) => u.m - v.m)[0];
  if (hit.m > 300) { bad++; console.log(`  ${Math.round(hit.m)} m OFF ${aid}.${pid}: yours ${p.ll}, OpenStreetMap ${(+hit.x.lat).toFixed(5)},${(+hit.x.lon).toFixed(5)} (${hit.x.display_name.slice(0, 70)})`); }
  // A restaurant matched only by its street proves the street exists, not the restaurant.
  else if (p.food && !words(p.n).some((w) => words(hit.x.display_name.split(",")[0]).includes(w))) { loose++; console.log(`  ADDRESS ONLY ${aid}.${pid}: found "${hit.x.display_name.slice(0, 50)}", not "${p.n}". Confirm it is open there from another source`); }
  else ok++;
}
console.log(`${ok} within 300 m, ${loose} by address only, ${bad} too far off, ${unknown} not confirmed`);
process.exit(bad ? 1 : 0);
