// Shared by the server (/api/weather) and the build snapshot. Asks Open-Meteo for every weather spot in one call
// and trims the answer to the trip dates. No API key; only place coordinates leave this code.

const DAILY = "weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset,uv_index_max";
const HOURLY = "temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m";

// ECMWF's 51-run ensemble (15 days). How far the runs disagree on a date is how far to trust that date's forecast.
export function ensembleUrl(spots) {
  return "https://ensemble-api.open-meteo.com/v1/ensemble?models=ecmwf_ifs025&latitude=" + spots.map((s) => s.ll[0]).join(",") +
    "&longitude=" + spots.map((s) => s.ll[1]).join(",") +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=16&timezone=" +
    spots.map((s) => encodeURIComponent(s.tz)).join(",") + "&temperature_unit=fahrenheit";
}

// Days of the trip already behind us, so they keep their real weather instead of falling back to averages.
// Counted a day long for time zones; the service allows 92.
export function daysBehind(spots, now) {
  const first = Math.min(...spots.map((s) => Date.parse(s.date + "T00:00:00Z")));
  return Math.min(92, Math.max(0, Math.ceil((now - first) / 864e5)));
}

export function forecastUrl(spots, now = Date.now()) {
  const past = daysBehind(spots, now);
  return "https://api.open-meteo.com/v1/forecast?latitude=" + spots.map((s) => s.ll[0]).join(",") +
    "&longitude=" + spots.map((s) => s.ll[1]).join(",") +
    "&daily=" + DAILY + "&hourly=" + HOURLY +
    (past ? "&past_days=" + past : "") + "&forecast_days=16&timezone=" + spots.map((s) => encodeURIComponent(s.tz)).join(",") + "&temperature_unit=fahrenheit&wind_speed_unit=mph";
}

// Open-Meteo labels every time in a reply with ONE clock offset (today's), even for dates past a daylight-saving change.
// This is how many hours to add to get the real local clock on a given date (checked at midday).
export function clockShift(tz, date, offsetSeconds) {
  const noon = new Date(date + "T12:00:00Z");
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(noon).map((x) => [x.type, +x.value]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - noon.getTime()) / 36e5 - (offsetSeconds || 0) / 3600;
}
// "2027-05-14T05:25" plus hours -> the same form.
export const shiftTime = (t, h) => (t ? new Date(Date.parse(t + ":00Z") + h * 36e5).toISOString().slice(0, 16) : "");

const r = (v) => (v == null ? null : Math.round(v));

const q = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))];
// One spot's ensemble for its date -> { n, hi: [p10, p90], lo: [p10, p90], wet: % of runs with 1 mm or more }, or null.
function spread(daily, date) {
  const i = daily && daily.time ? daily.time.indexOf(date) : -1;
  if (i < 0) return null;
  const col = (name) => Object.keys(daily).filter((k) => k === name || k.startsWith(name + "_member")).map((k) => daily[k][i]).filter((v) => v != null);
  const hi = col("temperature_2m_max").sort((a, b) => a - b), lo = col("temperature_2m_min").sort((a, b) => a - b), pr = col("precipitation_sum");
  if (hi.length < 20 || lo.length < 20) return null;
  return {
    n: hi.length,
    hi: [r(q(hi, 0.1)), r(q(hi, 0.9))], lo: [r(q(lo, 0.1)), r(q(lo, 0.9))],
    wet: pr.length ? Math.round(100 * pr.filter((v) => v >= 1).length / pr.length) : null,
  };
}

// Open-Meteo answer (array, one entry per spot) -> { updated, wx: { spotKey: {...} } }. Spots outside the forecast window are left out.
// ensBody (optional) adds each spot's ensemble spread as .ens.
export function trim(spots, body, nowIso, ensBody) {
  const ens = ensBody == null ? null : (Array.isArray(ensBody) ? ensBody : [ensBody]);
  if (ens && ens.length !== spots.length) throw new Error("ensemble: expected " + spots.length + " locations, got " + ens.length);
  const list = Array.isArray(body) ? body : [body];
  if (list.length !== spots.length) throw new Error("weather: expected " + spots.length + " locations, got " + list.length);
  const wx = {};
  spots.forEach((s, i) => {
    const d = list[i].daily, h = list[i].hourly;
    if (!d || !h) return;
    const di = d.time.indexOf(s.date);
    if (di < 0 || d.temperature_2m_max[di] == null) return;
    const hours = [], shift = clockShift(s.tz, s.date, list[i].utc_offset_seconds);
    h.time.forEach((raw, j) => {
      const t = shift ? shiftTime(raw, shift) : raw;
      if (t.slice(0, 10) !== s.date || h.temperature_2m[j] == null) return;
      const hr = +t.slice(11, 13);
      if (hr < s.from || hr > s.to) return;
      hours.push({ h: hr, t: r(h.temperature_2m[j]), f: r(h.apparent_temperature[j]), pp: h.precipitation_probability[j], c: h.weather_code[j], w: r(h.wind_speed_10m[j]), g: r(h.wind_gusts_10m?.[j]) });
    });
    wx[s.k] = {
      hi: r(d.temperature_2m_max[di]), lo: r(d.temperature_2m_min[di]),
      fhi: r(d.apparent_temperature_max[di]), flo: r(d.apparent_temperature_min[di]),
      pp: d.precipitation_probability_max[di], rain: d.precipitation_sum[di],
      wind: r(d.wind_speed_10m_max[di]), gust: r(d.wind_gusts_10m_max[di]),
      code: d.weather_code[di], uv: d.uv_index_max[di],
      rise: shiftTime(d.sunrise[di], shift).slice(11, 16), set: shiftTime(d.sunset[di], shift).slice(11, 16),
      hours,
      ens: ens ? spread(ens[i].daily, s.date) : null,
    };
  });
  return { updated: nowIso, wx };
}

// The ensemble is extra: if it fails, the forecast still loads without ranges.
export async function getForecast(spots, fetchFn) {
  const [res, ensBody] = await Promise.all([
    fetchFn(forecastUrl(spots), { signal: AbortSignal.timeout(8000) }),
    fetchFn(ensembleUrl(spots), { signal: AbortSignal.timeout(8000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null),
  ]);
  if (!res.ok) throw new Error("weather upstream " + res.status);
  const body = await res.json(), now = new Date().toISOString();
  try { return trim(spots, body, now, ensBody); }
  catch (e) { if (!ensBody) throw e; return trim(spots, body, now, null); } // a malformed ensemble must not cost the forecast
}
