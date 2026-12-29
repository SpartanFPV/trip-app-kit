// npm run check: finds mistakes in the trip file. Errors stop the build. Warnings are things a traveler would regret.
import { loadTrip, isDate, addDays, hav } from "./load.mjs";
import { pathToFileURL } from "node:url";

export const MODES = ["walk", "taxi", "ride", "car", "shuttle", "bus", "tram", "metro", "train", "ferry", "bike", "lift", "ship"];
export const MEALS = ["breakfast", "lunch", "dinner", "snack"];
const isLL = (x) => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite) && Math.abs(x[0]) <= 90 && Math.abs(x[1]) <= 180 && !(x[0] === 0 && x[1] === 0);
const isTz = (z) => { try { new Intl.DateTimeFormat("en", { timeZone: z }); return typeof z === "string"; } catch { return false; } };
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const shut = (p, date) => !!p?.closed?.length && isDate(date) && (p.closed.includes(date) || p.closed.includes(DAYS[new Date(date + "T12:00:00Z").getUTCDay()]));
const isUrl = (u) => typeof u === "string" && /^https:\/\/\S+$/.test(u);

export function validate(trip) {
  const errors = [], warnings = [], E = (m) => errors.push(m), W = (m) => warnings.push(m);
  const str = (o, k, at) => { if (typeof o?.[k] !== "string" || !o[k].trim()) E(`${at}: "${k}" is missing`); };
  for (const k of ["title", "subtitle", "slug", "start", "end"]) str(trip, k, "trip");
  if (!/^[a-z0-9-]{3,60}$/.test(trip.slug || "")) E('trip: "slug" must be 3 to 60 lowercase letters, digits or hyphens');
  if (!isDate(trip.start) || !isDate(trip.end) || trip.end < trip.start) E("trip: start and end must be real dates (YYYY-MM-DD), in order");
  if (!["cruise", "trip"].includes(trip.kind)) E('trip: "kind" must be "cruise" or "trip"');
  if (!["F", "C"].includes(trip.units?.temp) || !["mi", "km"].includes(trip.units?.distance) || ![12, 24].includes(trip.units?.clock)) E('trip.units: need temp "F"/"C", distance "mi"/"km", clock 12/24');
  if (!Array.isArray(trip.travelers) || !trip.travelers.length) E("trip.travelers: list at least one traveler");
  (trip.travelers || []).forEach((t, i) => { str(t, "name", `travelers[${i}]`); if (!["adult", "teen", "senior"].includes(t.age) && !(Number.isInteger(t.age) && t.age >= 0 && t.age < 18)) E(`travelers[${i}].age: "adult", "teen", "senior", or a number under 18`); });
  for (const n of [1, 2, 3, 4]) if (typeof trip.priceGuide?.[n] !== "string") E(`trip.priceGuide: say what tier ${n} costs per person, in the local currency`);
  if (!trip.countries || !trip.areas || !Array.isArray(trip.days)) { E("trip: countries, areas and days are all required"); return { errors, warnings }; }

  for (const [name, c] of Object.entries(trip.countries)) {
    const at = `countries.${name}`;
    for (const k of ["advisory", "embassyCode", "ukSlug"]) if (!(k in c)) E(`${at}.${k}: required. Use null only when the source does not cover this place (docs/SAFETY.md)`);
    if (c.embassyCode && !/^[a-z]{2}$/.test(c.embassyCode)) E(`${at}.embassyCode: two letters, from the embassy's web address (pt.usembassy.gov is "pt")`);
    if (c.ukSlug && !/^[a-z-]+$/.test(c.ukSlug)) E(`${at}.ukSlug: the last part of the gov.uk/foreign-travel-advice address`);
    if (!c.emergency?.length || c.emergency.some((e) => !e.l || !/\d/.test(e.n || ""))) E(`${at}.emergency: list local emergency numbers as { "l": "Police", "n": "112" }`);
    if (!Array.isArray(c.posts)) E(`${at}.posts: list the embassies and consulates that can help here ([] only in the travelers' home country)`);
    else if (!c.posts.length && c.advisory) E(`${at}.posts: empty, but this country has a travel advisory. Add the nearest embassy or consulate`);
    (c.posts || []).forEach((p, i) => {
      const a = `${at}.posts[${i}]`;
      for (const k of ["name", "addr", "tel"]) str(p, k, a);
      if (!isLL(p.ll)) E(`${a}.ll: needs [latitude, longitude], used to pick the nearest post`);
      if (!isUrl(p.url)) E(`${a}.url: link the official page these details came from`);
      if (!isDate(p.checked)) E(`${a}.checked: the date someone read the official page`);
      else if (isDate(trip.start) && addDays(p.checked, 90) < trip.start) W(`${a}: checked ${p.checked}, over 90 days before the trip. Read the official page again before you leave`);
    });
  }

  for (const [id, a] of Object.entries(trip.areas)) {
    const at = `areas.${id}`;
    if (!/^[a-z][a-z0-9_]*$/.test(id)) E(`${at}: ids are lowercase letters, digits and underscores`);
    str(a, "name", at);
    if (!trip.countries[a.country]) E(`${at}.country: "${a.country}" is not in countries`);
    if (!isLL(a.center)) E(`${at}.center: needs [latitude, longitude]`);
    if (!isTz(a.tz)) E(`${at}.tz: needs a time zone such as "Europe/Lisbon"`);
    if (!a.places || !Object.keys(a.places).length) { E(`${at}.places: empty`); continue; }
    if (a.stay && !a.places[a.stay]) E(`${at}.stay: "${a.stay}" is not one of its places`);
    if (!a.tips?.length) W(`${at}.tips: no local safety tips`);
    const got = {}, tiers = new Set(), unsure = [], pinned = [];
    for (const [pid, p] of Object.entries(a.places)) {
      const pa = `${at}.places.${pid}`;
      if (!/^[a-z][a-z0-9_]*$/.test(pid)) E(`${pa}: ids are lowercase letters, digits and underscores`);
      for (const k of ["n", "i", "d"]) str(p, k, pa);
      if (!isLL(p.ll)) { E(`${pa}.ll: needs [latitude, longitude]`); continue; }
      if (isLL(a.center) && hav(p.ll, a.center) > 25000 && !p.zone) E(`${pa}: ${Math.round(hav(p.ll, a.center) / 1000)} km from ${a.name}. If that is right, give it a "zone" name; if not, fix "ll"`);
      if (p.park != null && !(Number.isInteger(p.park) && p.park >= 0 && p.park <= 120)) E(`${pa}.park: whole minutes, 0 to 120`);
      if (p.g != null && (typeof p.g !== "string" || !/[^\s\d.,-]/.test(p.g))) E(`${pa}.g: the place's name, street and city as Google Maps knows it, not coordinates`);
      if (p.food && !p.g) pinned.push(pid);
      if (p.url && !isUrl(p.url)) E(`${pa}.url: must start with https://`);
      if (p.closed && (!Array.isArray(p.closed) || p.closed.some((x) => !DAYS.includes(x) && !isDate(x)))) E(`${pa}.closed: a list of weekdays ("mon") or dates`);
      if (p.food && !p.closed) unsure.push(pid);
      if (p.food) {
        const f = p.food;
        if (![1, 2, 3, 4].includes(f.price)) E(`${pa}.food.price: 1 to 4 ($ to $$$$)`);
        else tiers.add(f.price);
        if (!f.meals?.length || f.meals.some((m) => !MEALS.includes(m))) E(`${pa}.food.meals: one or more of ${MEALS.join(", ")}`);
        else f.meals.forEach((m) => (got[m] = (got[m] || 0) + 1));
        if (!f.dish) W(`${pa}.food.dish: say what to order`);
        if (f.top && !f.why) E(`${pa}.food.why: a highly recommended pick needs its reason (who recommends it, or what makes it stand out)`);
        if (f.reserve && !["no", "advised", "required"].includes(f.reserve)) E(`${pa}.food.reserve: "no", "advised" or "required"`);
      }
    }
    if (pinned.length) W(`${at}: Google Maps opens a dropped pin, not the restaurant, for ${pinned.join(", ")}. Set "g" to its name, street and city if Google lists it`);
    if (unsure.length) W(`${at}: closing days not confirmed for ${unsure.join(", ")}. Set "closed" to the days, or [] if open daily`);
    if (trip.days.some((d) => d.area === id && d.options)) {
      for (const m of ["breakfast", "lunch", "dinner"]) if (!got[m]) W(`${at}: nowhere to eat ${m}`);
      if (tiers.size < 2) W(`${at}: restaurants cover ${tiers.size} price tier(s); offer a cheaper and a dearer choice`);
      if (!Object.values(a.places).some((p) => p.food?.top)) W(`${at}: no highly recommended place to eat ("top": true)`);
    }
  }

  if (isDate(trip.start) && isDate(trip.end)) {
    const want = Math.round((Date.parse(trip.end) - Date.parse(trip.start)) / 864e5) + 1;
    if (trip.days.length !== want) E(`days: ${trip.days.length} entries for ${want} dates`);
  }
  trip.days.forEach((d, i) => {
    const at = `day ${i + 1}`, a = d.area && trip.areas[d.area];
    if (isDate(trip.start) && d.date !== addDays(trip.start, i)) E(`${at}: date is ${d.date}, expected ${addDays(trip.start, i)}`);
    str(d, "headline", at); str(d, "intro", at);
    if (d.area && !a) return E(`${at}: area "${d.area}" is not in areas`);
    const has = (p, what) => { if (!a?.places[p]) E(`${at}: ${what} "${p}" is not a place in ${d.area || "any area"}`); };
    if (!a && !d.weather?.ll) W(`${at}: no weather, because it has no area and no weather.ll`);
    if (d.weather?.ll && (!isLL(d.weather.ll) || !(d.weather.tz || a?.tz) || !(d.weather.name || a?.name))) E(`${at}.weather: needs ll, and tz and name if the day has no area`);
    (d.extraWeather || []).forEach((x, j) => { if (!isLL(x.ll) || !isTz(x.tz) || !x.name || !x.label) E(`${at}.extraWeather[${j}]: needs label, name, ll and tz`); });
    (d.booked || []).forEach((b, j) => str(b, "title", `${at}.booked[${j}]`));
    (d.timeline || []).forEach((r, j) => { if (!Array.isArray(r) || r.length !== 2) E(`${at}.timeline[${j}]: ["9:30", "what happens"]`); });
    for (const m of Object.keys(d.meals || {})) {
      if (m === "note") continue;
      if (!MEALS.includes(m)) { E(`${at}.meals: "${m}" is not a meal`); continue; }
      d.meals[m].forEach((p) => { has(p, m); if (a?.places[p] && !a.places[p].food) E(`${at}: ${m} "${p}" has no food details`); if (shut(a?.places[p], d.date)) E(`${at}: ${m} pick "${p}" is closed that day`); });
    }
    if (!d.options) { if (!d.ideas?.length) E(`${at}: give it "options" (plans) or, for a rest or travel day, "ideas"`); return; }
    if (!a) return E(`${at}: a day with options needs an area`);
    str(d, "hours", at);
    if (!d.must?.title || !d.must?.text) E(`${at}.must: needs place, title and text`); else { has(d.must.place, "must-see"); if (shut(a.places[d.must.place], d.date)) E(`${at}: the must-see "${d.must.place}" is closed that day`); }
    const levels = d.options.map((o) => o.level);
    if (levels.some((n, j) => ![1, 2, 3, 4].includes(n) || (j && n <= levels[j - 1]))) E(`${at}: option levels must be 1 to 4, easiest first, no repeats`);
    if (!levels.includes(d.pick)) E(`${at}.pick: ${d.pick} is not one of its option levels`);
    if (levels.length < 2) W(`${at}: only one plan. A lighter one helps when someone is tired or it rains`);
    d.options.forEach((o) => {
      const oa = `${at} level ${o.level}`;
      for (const k of ["title", "sum", "time"]) str(o, k, oa);
      if (!o.steps?.length) return E(`${oa}: no steps`);
      const mins = (x) => Number.isInteger(x) && x >= 0 && x <= 1440;
      if (o.start != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(o.start)) E(`${oa}.start: a 24-hour time such as "09:00"`);
      if (!o.start) { if (o.steps.length > 1) W(`${oa}: no "start", so its stops show no times`); }
      else o.steps.slice(1, -1).forEach((s, j) => { if (s.stay == null) W(`${oa} step ${j + 2}: no "stay" (minutes there)`); });
      o.steps.forEach((s, j) => {
        has(s.p, "step"); if (shut(a.places[s.p], d.date)) E(`${oa} step ${j + 1}: "${s.p}" is closed that day`); str(s, "t", `${oa} step ${j + 1}`);
        for (const k of ["stay", "ride"]) if (s[k] != null && !mins(s[k])) E(`${oa} step ${j + 1}.${k}: whole minutes, 0 to 1440`);
        if (s.due != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.due)) E(`${oa} step ${j + 1}.due: a 24-hour time such as "14:00"`);
        else if (s.due && !o.start) W(`${oa} step ${j + 1}: "due" only works when the plan has a "start"`);
        if (!MODES.includes(s.by)) E(`${oa} step ${j + 1}: "by" must be one of ${MODES.join(", ")}`);
        const p = a.places[o.steps[j - 1]?.p], q = a.places[s.p];
        if (j && s.by === "walk" && isLL(p?.ll) && isLL(q?.ll) && hav(p.ll, q.ll) > 3500) W(`${oa} step ${j + 1}: a ${(hav(p.ll, q.ll) / 1000).toFixed(1)} km walk in a straight line`);
      });
    });
  });
  // The soonest each plan could reach a fixed time, with fast walking and no traffic. Missing it even then is a mistake.
  trip.days.forEach((d, i) => (d.options || []).forEach((o) => {
    const P = trip.areas[d.area]?.places, m = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
    if (!P || !/^\d\d:\d\d$/.test(o.start || "")) return;
    let t = m(o.start);
    (o.steps || []).forEach((s, j) => {
      const a = P[o.steps[j - 1]?.p]?.ll, b = P[s.p]?.ll;
      if (j && isLL(a) && isLL(b)) t += Number.isInteger(s.ride) ? s.ride : hav(a, b) / (s.by === "walk" ? 90 : 1500);
      if (/^\d\d:\d\d$/.test(s.due || "") && t > m(s.due)) E(`day ${i + 1} level ${o.level} step ${j + 1}: cannot reach "${s.p}" by ${s.due}; the plan gets there ${Math.ceil(t - m(s.due))} minutes late at best`);
      t += Number.isInteger(s.stay) ? s.stay : 0;
    });
  }));
  (trip.track || []).forEach((t, i) => { if (!(t.from < t.to) || !t.pts?.every(isLL)) E(`track[${i}]: needs from, to and pts`); });
  (trip.packing || []).forEach((p) => {
    str(p, "name", "packing"); if (!/^[a-z0-9]+$/.test(p.id || "")) E(`packing ${p.name}: id must be lowercase letters or digits`);
    const seen = new Set();
    (p.groups || []).forEach((g) => (g.items || []).forEach((it) => {
      if (!it.id || !it.t) E(`packing ${p.name} / ${g.h}: every item needs id and t`);
      if (seen.has(it.id)) E(`packing ${p.name}: item id "${it.id}" is used twice`); seen.add(it.id);
      for (const k of Object.keys(it.when || {})) if (!["coldBelow", "warmAbove", "wetDays", "windyDays", "uvAbove"].includes(k)) E(`packing ${p.name} / ${it.id}: unknown condition "${k}"`);
    }));
  });
  if (!trip.packing?.length) W("packing: no packing lists, so the Packing tab is hidden");
  if (/\b(TODO|TBD|FIXME|lorem ipsum)\b/i.test(JSON.stringify(trip))) E("trip: a TODO or TBD is still in the text");
  // Things that should never be stored in a web page, even behind a login.
  const s = JSON.stringify(trip);
  if (/\b(passport|passaporte)\s*(no|number|#|:)[^"]{0,12}[A-Z0-9]{6,}/i.test(s)) E("trip: looks like a passport number. Take it out");
  if (/\b(?:\d[ -]?){15,16}\b/.test(s.replace(/"ll":\[[^\]]*\]/g, ""))) E("trip: looks like a payment card number. Take it out");
  return { errors, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { trip, file, sample } = loadTrip(), { errors, warnings } = validate(trip);
  console.log(`Checking ${file}${sample ? "  (the bundled sample: copy it to trip/trip.json to start yours)" : ""}`);
  warnings.forEach((m) => console.log("  warning  " + m));
  errors.forEach((m) => console.log("  ERROR    " + m));
  console.log(`${errors.length} errors, ${warnings.length} warnings`);
  process.exit(errors.length ? 1 : 0);
}
