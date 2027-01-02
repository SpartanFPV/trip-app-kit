// npm run build: trip.json + src/page.html -> site/ (what visitors get) and generated/config.json (what the server reads).
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadTrip, configOf, mapKey } from "./load.mjs";
import { validate } from "./validate.mjs";
import { stamp } from "./stamp.mjs";
import { climate } from "./climate.mjs";
import { getForecast } from "../core/weather.mjs";
import { getSafety } from "../core/safety.mjs";

const { trip, dir, file, sample } = loadTrip();
console.log("Building " + file + (sample ? " (the bundled sample)" : ""));
const { errors, warnings } = validate(trip);
warnings.forEach((m) => console.log("  warning  " + m));
if (errors.length) { errors.forEach((m) => console.error("  ERROR    " + m)); console.error(`${errors.length} errors: nothing built`); process.exit(1); }

const site = path.join(ROOT, "site"), config = configOf(trip);
const clim = await climate(config.spots, dir);
fs.rmSync(site, { recursive: true, force: true });
fs.mkdirSync(site); fs.mkdirSync(path.join(ROOT, "generated"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "generated", "config.json"), JSON.stringify(config, null, 1));

// Snapshots: what the page falls back to when a live source is down. A failed read keeps the last good copy, which
// carries its own date.
async function snapshot(name, load, empty) {
  const keep = path.join(ROOT, "cache", `${name}-${config.version}.json`);
  let body;
  try {
    body = JSON.stringify({ ...(await load()), snapshot: true });
    fs.mkdirSync(path.dirname(keep), { recursive: true }); fs.writeFileSync(keep, body);
    console.log(name + ": saved a copy of the live answer");
  } catch (e) {
    body = fs.existsSync(keep) ? fs.readFileSync(keep, "utf8") : JSON.stringify(empty);
    console.log(`${name}: could not read it (${e.message}); ${fs.existsSync(keep) ? "kept the previous copy" : "no saved copy yet"}`);
  }
  fs.writeFileSync(path.join(site, name + ".json"), body);
}
await snapshot("weather", () => getForecast(config.spots, fetch), { updated: null, wx: {}, snapshot: true });
await snapshot("safety", async () => {
  const s = await getSafety(config.countries, fetch);
  for (const [n, c] of Object.entries(s.countries)) for (const [k, v] of Object.entries(c)) if (v === null) console.log(`  warning  safety: ${n} ${k} could not be read. Check that name in countries (docs/SAFETY.md)`);
  return s;
}, null);

const geo = path.join(dir, "geo.json");
if (fs.existsSync(geo)) {
  if (JSON.parse(fs.readFileSync(geo, "utf8")).key !== mapKey(trip)) console.log("  warning  the drawn map is older than your places: run npm run map");
  fs.copyFileSync(geo, path.join(site, "geo.json"));
} else console.log("  warning  no drawn map yet: run npm run map. Until then the map shows pins, straight lines and the satellite view");

const css = fs.readFileSync(path.join(ROOT, "src", "leaflet.css"), "utf8").split("\n").filter((l) => !l.includes("url(")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
// "<" is escaped so no text in the trip file can close the script tag; the line separators are not valid in older JS strings.
const js = (x) => JSON.stringify(x).replace(/</g, "\\u003c").split(String.fromCharCode(0x2028)).join("\\u2028").split(String.fromCharCode(0x2029)).join("\\u2029");
const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const parts = {
  "/*LEAFLET_CSS*/": css, "/*TRIP_JS*/": `var TRIP = ${js({ ...trip, sample })};`,
  "/*WX_DATA*/": `var WX_SPOTS = ${js(config.spots)}, WX_CLIM = ${js(clim.spots)}, WX_YEARS = ${js(clim.years)};`,
  "<!--TITLE-->": html(trip.title), "<!--SUBTITLE-->": html(trip.subtitle),
};
let page = fs.readFileSync(path.join(ROOT, "src", "page.html"), "utf8");
for (const [k, v] of Object.entries(parts)) {
  if (!page.includes(k)) throw new Error("src/page.html has lost its marker " + k);
  page = page.split(k).join(v);
}
// The version is on every page, in the header and the footer, as plain HTML so it shows even when a script fails.
// The build code changes whenever the page, the trip or the drawn map does, so a screenshot says exactly what it shows.
const version = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
const stamped = stamp(page, version, fs.existsSync(geo) ? fs.readFileSync(geo) : "", new Date());
fs.writeFileSync(path.join(site, "index.html"), stamped.page);
fs.writeFileSync(path.join(site, "version.json"), JSON.stringify({ version: stamped.label })); // open pages compare this with their own
// Leaflet is served from this site, behind the login, instead of a public CDN; package-lock.json pins it by hash.
fs.copyFileSync(path.join(ROOT, "node_modules", "leaflet", "dist", "leaflet.js"), path.join(site, "leaflet.js"));
console.log("site/: " + fs.readdirSync(site).join(", "));
console.log("version: " + stamped.label);
