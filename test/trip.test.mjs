import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadTrip, SAMPLE, ROOT, mapKey, spotsOf } from "../build/load.mjs";
import { validate } from "../build/validate.mjs";
import { createServer } from "../server.mjs";

const fresh = () => loadTrip(SAMPLE).trip;
const breaks = (change, re) => { const t = fresh(); change(t); const { errors } = validate(t); assert.ok(errors.some((e) => re.test(e)), `expected ${re}, got: ${errors.join(" | ") || "no errors"}`); };

test("the sample trip is valid and its map is current", () => {
  assert.deepEqual(validate(fresh()).errors, []);
  assert.equal(JSON.parse(fs.readFileSync(path.join(SAMPLE, "geo.json"), "utf8")).key, mapKey(fresh()));
  assert.equal(spotsOf(fresh()).length, 6); // one a day, and Lisbon as well on the Sintra day
  assert.deepEqual(spotsOf(fresh()).filter((s) => s.day === 3).map((s) => [s.name, !!s.away, !!s.base]), [["Sintra", true, false], ["Lisbon", false, true]]);
});
test("the checker catches the mistakes that matter", () => {
  breaks((t) => { t.days[1].options[0].steps[1].p = "nowhere"; }, /"nowhere" is not a place/);
  breaks((t) => { t.areas.lisbon.places.castle.ll = [-9.13348, 38.71392]; }, /km from Lisbon/); // latitude and longitude swapped
  breaks((t) => { t.areas.lisbon.places.ramiro.food.price = 5; }, /1 to 4/);
  breaks((t) => { t.areas.lisbon.places.ramiro.g = "38.7202,-9.13571"; }, /not coordinates/);
  breaks((t) => { delete t.areas.lisbon.places.ramiro.food.why; }, /needs its reason/);
  breaks((t) => { t.countries.Portugal.posts = []; }, /nearest embassy/);
  breaks((t) => { delete t.countries.Portugal.embassyCode; }, /embassyCode: required/);
  breaks((t) => { t.countries.Portugal.embassyCode = "evil.com/"; }, /two letters/);
  breaks((t) => { t.countries.Portugal.posts[0].url = "http://x"; }, /official page/);
  breaks((t) => { t.countries.Portugal.emergency = []; }, /emergency/);
  breaks((t) => { t.days.pop(); }, /entries for 5 dates/);
  breaks((t) => { t.days[2].date = "2027-05-20"; }, /expected 2027-05-14/);
  breaks((t) => { t.days[1].options[0].start = "9 AM"; }, /24-hour time/);
  breaks((t) => { t.days[1].options[0].steps[1].stay = "90"; }, /stay: whole minutes/);
  breaks((t) => { t.days[2].options[1].steps[2].due = "10:30 AM"; }, /due: a 24-hour time/);
  breaks((t) => { t.days[2].options[1].start = "10:00"; }, /cannot reach "pena" by 10:30/);
  breaks((t) => { t.areas.lisbon.places.castle.park = -5; }, /park: whole minutes/);
  breaks((t) => { t.days[0].intro = "TODO"; }, /TODO/);
  breaks((t) => { t.days[4].meals.lunch = ["santiago"]; }, /"santiago" is closed that day/); // a Sunday
  breaks((t) => { t.areas.porto.places.bridge.closed = ["2027-05-16"]; }, /must-see "bridge" is closed/);
  breaks((t) => { t.areas.porto.places.bridge.closed = ["Sunday"]; }, /list of weekdays/);
  breaks((t) => { t.days[0].intro = "Passport no: X1234567"; }, /passport/);
  breaks((t) => { t.days[0].intro = "Card 4111 1111 1111 1111"; }, /card number/);
});
test("the Node server serves only site/ files, only after sign-in", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "trip-"));
  fs.mkdirSync(path.join(root, "site")); fs.mkdirSync(path.join(root, "generated"));
  fs.writeFileSync(path.join(root, "site", "index.html"), "SECRET TRIP"); fs.writeFileSync(path.join(root, "private.txt"), "OUTSIDE");
  fs.writeFileSync(path.join(root, "generated", "config.json"), '{"version":"x","spots":[],"countries":[]}');
  const env = { SITE_PASSWORD: "correct horse battery", SESSION_KEY: "b".repeat(64) }, s = createServer(env, { root });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  const at = "http://localhost:" + s.address().port;
  try {
    assert.equal((await fetch(at + "/")).status, 401);
    const r = await fetch(at + "/login", { method: "POST", redirect: "manual", body: new URLSearchParams({ password: env.SITE_PASSWORD }) });
    assert.equal(r.status, 303);
    const Cookie = r.headers.get("set-cookie").split(";")[0];
    assert.equal(await (await fetch(at + "/", { headers: { Cookie } })).text(), "SECRET TRIP");
    for (const p of ["/../private.txt", "/%2e%2e/private.txt", "/..%2fprivate.txt", "/generated/config.json"]) assert.equal((await fetch(at + p, { headers: { Cookie } })).status, 404, p);
  } finally { s.close(); fs.rmSync(root, { recursive: true }); }
});
test("no text in the page source belongs to one particular trip", () => {
  const page = fs.readFileSync(path.join(ROOT, "src", "page.html"), "utf8");
  for (const name of [...Object.values(fresh().areas).map((a) => a.name), ...fresh().travelers.map((t) => t.name), "Portugal"]) assert.doesNotMatch(page, new RegExp("\\b" + name + "\\b"), name);
});
