// Run: npm test. No network: every outside answer is a fixture.
import test from "node:test";
import assert from "node:assert/strict";
import { parseAdvisories, parseEmbassy, parseUk, parseNtas, getSafety, SOURCES } from "../core/safety.mjs";
import { clockShift, daysBehind, forecastUrl, trim } from "../core/weather.mjs";
import { handle, FAIL_LIMIT } from "../core/app.mjs";

const item = (title, desc, date = "Tue, 01 Dec 2026", link = "https://example.gov/x") => `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate><description><![CDATA[${desc}]]></description></item>`;
const NOW = Date.parse("2026-12-20T12:00:00Z");

test("advisories: both title styles, and bullet-only text is kept", () => {
  const xml = "<rss>" + item("Mexico Travel Advisory - Level 2: Exercise Increased Caution", "<p>Exercise increased caution due to crime. " + "More detail follows here. ".repeat(6) + "</p>") +
    item("Portugal - Level 1: Exercise Normal Precautions", "Exercise normal precaution<p>in <b>Portugal</b>.</p><ul><li>Watch for petty theft.</li></ul>") + "</rss>";
  const a = parseAdvisories(xml, ["Mexico", "Portugal"]);
  assert.equal(a.Mexico.level, 2);
  assert.equal(a.Portugal.level, 1);
  assert.match(a.Portugal.summary, /petty theft/);
  assert.equal(a.Portugal.date, "2026-12-01");
  assert.throws(() => parseAdvisories("<html>Are you a robot?</html>", ["Mexico"]));
});

test("embassy alerts: only the last 60 days, and a non-feed page is an error, not 'no alerts'", () => {
  const a = parseEmbassy("<rss >" + item("Old", "", "Tue, 01 Sep 2026") + item("Security Alert &#8211; Lisbon", "") + "</rss>", NOW);
  assert.deepEqual(a.map((x) => x.title), ["Security Alert – Lisbon"]);
  assert.throws(() => parseEmbassy("<html>403</html>", NOW));
});

test("UK terrorism: the country's own paragraphs win over the general ones", () => {
  const body = '<h2 id="terrorism">Terrorism</h2><p>Global text.</p><h3 id="t">Terrorism in Portugal</h3><p>Attacks cannot be ruled out.</p><h2 id="crime">Crime</h2><p>Theft.</p>';
  const j = (b) => ({ details: { parts: [{ slug: "safety-and-security", body: b }] }, public_updated_at: "2026-12-18T00:00:00Z" });
  assert.deepEqual(parseUk(j(body), "portugal").lines, ["Attacks cannot be ruled out."]);
  assert.throws(() => parseUk(j("<h2>Crime</h2>"), "portugal"));
});

test("NTAS: empty is a real answer, a wrong page is not", () => {
  assert.deepEqual(parseNtas('<?xml version="1.0"?><alerts>\n</alerts>'), []);
  assert.equal(parseNtas('<alerts><alert start="x" type="Bulletin Alert" link="https://www.dhs.gov/a"><summary><![CDATA[Heads up]]></summary></alert></alerts>')[0].title, "Heads up");
  assert.throws(() => parseNtas("<html></html>"));
});

test("safety: a failed source is null and marks the answer partial; it never becomes an empty list", async () => {
  const countries = [{ name: "Portugal", advisory: "Portugal", embassyCode: "pt", ukSlug: "portugal" }];
  const feeds = { [SOURCES.advisories]: "<rss>" + item("Portugal - Level 1: Exercise Normal Precautions", "Fine.") + "</rss>", [SOURCES.ntas]: "<alerts></alerts>", [SOURCES.cdc]: "<rss>" + item("Level 1 - Measles in Portugal", "") + item("Level 2 - Zika in Peru", "") + "</rss>" };
  const s = await getSafety(countries, async (u) => (feeds[u] ? new Response(feeds[u]) : new Response("", { status: 403 })), NOW);
  assert.equal(s.countries.Portugal.advisory.level, 1);
  assert.equal(s.countries.Portugal.alerts, null);
  assert.equal(s.countries.Portugal.uk, null);
  assert.equal(s.countries.Portugal.health.length, 1);
  assert.equal(s.partial, true);
  await assert.rejects(getSafety(countries, async () => { throw new Error("offline"); }, NOW));
});

test("clock: dates past a daylight-saving change get their own offset", () => {
  assert.equal(clockShift("Europe/Lisbon", "2027-05-14", 0), 1);
  assert.equal(clockShift("Europe/Lisbon", "2027-01-14", 0), 0);
  assert.equal(clockShift("America/New_York", "2027-03-20", -5 * 3600), 1);
  assert.equal(clockShift("Asia/Kolkata", "2027-03-20", 19800), 0);
  const day = "2027-03-29", hours = Array.from({ length: 24 }, (_, h) => `${day}T${String(h).padStart(2, "0")}:00`), fill = (n, v) => Array(n).fill(v);
  const daily = { time: [day], sunrise: [day + "T06:20"], sunset: [day + "T18:50"] };
  for (const k of ["temperature_2m_max", "temperature_2m_min", "apparent_temperature_max", "apparent_temperature_min", "precipitation_probability_max", "precipitation_sum", "wind_speed_10m_max", "wind_gusts_10m_max", "weather_code", "uv_index_max"]) daily[k] = [1];
  const hourly = { time: hours, temperature_2m: hours.map((_, h) => h) };
  for (const k of ["apparent_temperature", "precipitation_probability", "weather_code", "wind_speed_10m"]) hourly[k] = fill(24, 1);
  hourly.wind_gusts_10m = hours.map((_, h) => 30 + h);
  const w = trim([{ k: "d1", date: day, tz: "Europe/Lisbon", from: 9, to: 9 }], { utc_offset_seconds: 0, daily, hourly }, "now").wx.d1;
  assert.equal(w.rise, "07:20");
  assert.deepEqual(w.hours.map((x) => [x.h, x.t, x.g]), [[9, 8, 38]]); // 9 AM summer time is the hour the service calls 8
});

test("weather: days already behind are still asked for, up to the service's limit", () => {
  const spots = [{ ll: [1, 2], tz: "Europe/Lisbon", date: "2027-05-12" }, { ll: [1, 2], tz: "Europe/Lisbon", date: "2027-05-16" }], at = (d) => Date.parse(d + "T09:00:00Z");
  assert.equal(daysBehind(spots, at("2027-05-01")), 0);
  assert.equal(daysBehind(spots, at("2027-05-14")), 3);
  assert.equal(daysBehind(spots, at("2028-01-01")), 92);
  assert.doesNotMatch(forecastUrl(spots, at("2027-05-01")), /past_days/);
  assert.match(forecastUrl(spots, at("2027-05-14")), /&past_days=3&forecast_days=16/);
  assert.match(forecastUrl(spots, at("2027-05-14")), /wind_gusts_10m&/);
});

// ---- the login gate
const env = { SITE_PASSWORD: "Correct horse battery", SITE_PASSWORD_SAM: "another long phrase", SESSION_KEY: "a".repeat(64) };
function host() {
  const n = new Map();
  return { ip: "1.2.3.4", fetch: async () => { throw new Error("offline"); }, waitUntil() {}, cache: { get: () => null, put() {} }, assets: () => new Response("SECRET TRIP"),
    guard: { attempt: (ip) => { n.set(ip, (n.get(ip) || 0) + 1); return n.get(ip) <= FAIL_LIMIT; }, reset: (ip) => n.delete(ip) } };
}
const login = (pw, h = host(), headers = {}, e = env) => handle(new Request("https://trip.test/login", { method: "POST", body: new URLSearchParams({ password: pw }), headers }), e, { spots: [], countries: [] }, h);
const get = (path, cookie, e = env) => handle(new Request("https://trip.test" + path, { headers: cookie ? { Cookie: cookie } : {} }), e, { spots: [], countries: [] }, host());
const cookieOf = (r) => r.headers.get("set-cookie").split(";")[0];

test("gate: nothing is served without signing in", async () => {
  for (const p of ["/", "/index.html", "/geo.json", "/safety.json", "/weather.json", "/version.json", "/leaflet.js", "/api/weather", "/api/safety", "/nope"]) {
    const r = await get(p);
    assert.equal(r.status, 401, p);
    assert.doesNotMatch(await r.text(), /SECRET/);
  }
});
test("gate: locked until configured", async () => {
  assert.equal((await get("/", null, {})).status, 503);
  assert.equal((await get("/", null, { ...env, SITE_PASSWORD: "short" })).status, 503);
  assert.equal((await get("/", null, { ...env, SESSION_KEY: "" })).status, 503);
});
test("gate: the right passphrase opens it, whatever the capitals and spaces", async () => {
  const r = await login("  correct  HORSE battery ");
  assert.equal(r.status, 303);
  assert.match(r.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax/);
  assert.match(await (await get("/", cookieOf(r))).text(), /SECRET/);
});
test("gate: a real browser can sign in (it sends Origin: null, because of our own referrer rule)", async () => {
  assert.equal((await login(env.SITE_PASSWORD, host(), { Origin: "null", "Sec-Fetch-Site": "same-origin" })).status, 303);
  assert.equal((await login(env.SITE_PASSWORD, host(), { Origin: "https://trip.test", "Sec-Fetch-Site": "same-origin" })).status, 303);
});
test("gate: wrong passphrase, forged cookie and other sites are refused", async () => {
  assert.equal((await login("wrong wrong wrong")).status, 401);
  assert.equal((await login(env.SITE_PASSWORD, host(), { Origin: "https://evil.test" })).status, 401);
  assert.equal((await login(env.SITE_PASSWORD, host(), { Origin: "null", "Sec-Fetch-Site": "cross-site" })).status, 401);
  assert.equal((await get("/", `trip_session=9999999999.${"0".repeat(64)}`)).status, 401);
  const good = cookieOf(await login(env.SITE_PASSWORD));
  assert.equal((await get("/", good.replace(/=\d+/, "=9999999999"))).status, 401); // a longer expiry breaks the signature
});
test("gate: changing one person's passphrase signs out only that person", async () => {
  const mine = cookieOf(await login(env.SITE_PASSWORD)), sam = cookieOf(await login(env.SITE_PASSWORD_SAM)), after = { ...env, SITE_PASSWORD_SAM: "a brand new phrase" };
  assert.equal((await get("/", sam)).status, 200);
  assert.equal((await get("/", sam, after)).status, 401);
  assert.equal((await get("/", mine, after)).status, 200);
});
test("gate: guessing stops after ten tries", async () => {
  const h = host(); h.guard.attempt = ((n) => () => ++n <= FAIL_LIMIT)(FAIL_LIMIT);
  assert.equal((await login(env.SITE_PASSWORD, h)).status, 429);
});
