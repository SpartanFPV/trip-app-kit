// What each trip date has really been like over the last ten complete years (Open-Meteo archive, ERA5), using the date
// plus or minus three days. The page shows this until the live forecast reaches the date. Kept next to trip.json.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./load.mjs";
import { clockShift, shiftTime } from "../core/weather.mjs";

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; };
const doy = (md) => Math.round((Date.UTC(2001, +md.slice(0, 2) - 1, +md.slice(3)) - Date.UTC(2001, 0, 1)) / 864e5); // Feb 29 counts as Mar 1
const gap = (a, b) => { const g = Math.abs(a - b); return Math.min(g, 365 - g); }; // so New Year trips see both sides

async function archive(s, y0, y1) {
  const file = path.join(ROOT, "cache", `clim-${s.ll[0]}_${s.ll[1]}-${y1}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${s.ll[0]}&longitude=${s.ll[1]}&start_date=${y0}-01-01&end_date=${y1}-12-31` +
    "&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset" +
    "&timezone=" + encodeURIComponent(s.tz) + "&temperature_unit=fahrenheit&wind_speed_unit=mph";
  let res;
  for (let a = 0; a < 6; a++) {
    res = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (res.status !== 429) break;
    console.log("  weather archive is busy, waiting 65 s");
    await new Promise((r) => setTimeout(r, 65000));
  }
  if (!res.ok) throw new Error(`weather archive for ${s.name}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const body = await res.json();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(body));
  await new Promise((r) => setTimeout(r, 800));
  return body;
}

export function summarize(s, body) {
  const d = body.daily, want = doy(s.date.slice(5)), rows = [];
  let sun = null;
  d.time.forEach((t, i) => {
    const g = gap(doy(t.slice(5)), want);
    if (g === 0 && d.sunrise[i]) {
      // The sun moves by the date, the clock by the trip's own year: use that year's daylight-saving rule.
      const h = clockShift(s.tz, s.date, body.utc_offset_seconds);
      sun = { rise: shiftTime(d.sunrise[i], h).slice(11, 16), set: shiftTime(d.sunset[i], h).slice(11, 16) };
    }
    if (g > 3 || d.temperature_2m_max[i] == null) return;
    rows.push({ hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i], fhi: d.apparent_temperature_max[i], flo: d.apparent_temperature_min[i], rain: d.precipitation_sum[i], wind: d.wind_speed_10m_max[i], gust: d.wind_gusts_10m_max[i] });
  });
  if (rows.length < 50) throw new Error(`climate ${s.k}: only ${rows.length} sample days`);
  const col = (k) => rows.map((x) => x[k]), r = Math.round;
  return {
    n: rows.length, hi: r(mean(col("hi"))), lo: r(mean(col("lo"))), fhi: r(mean(col("fhi"))), flo: r(mean(col("flo"))),
    hiWarm: r(pct(col("hi"), 0.9)), loCold: r(pct(col("lo"), 0.1)), floCold: r(pct(col("flo"), 0.1)),
    pp: r(100 * rows.filter((x) => x.rain >= 1).length / rows.length),
    wind: r(mean(col("wind"))), gust: r(mean(col("gust"))), gustHigh: r(pct(col("gust"), 0.9)), rise: sun.rise, set: sun.set,
  };
}

export async function climate(spots, dir) {
  const file = path.join(dir, "climate.json"), old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { spots: {} };
  const y1 = new Date().getUTCFullYear() - 1, out = { years: `${y1 - 9}–${y1}`, spots: {} };
  let fresh = 0;
  for (const s of spots) {
    const sig = s.date + "@" + s.ll.join();
    if (old.years === out.years && old.spots[s.k]?.sig === sig) { out.spots[s.k] = old.spots[s.k]; continue; }
    out.spots[s.k] = { sig, ...summarize(s, await archive(s, y1 - 9, y1)) }; fresh++;
  }
  if (fresh || Object.keys(old.spots).length !== spots.length) fs.writeFileSync(file, JSON.stringify(out, null, 1) + "\n");
  console.log(`climate: ${spots.length} days, ${fresh} newly worked out from ${out.years}`);
  return out;
}
