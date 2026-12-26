import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../build/load.mjs";
import { stamp } from "../build/stamp.mjs";
import { compare, entries, newer } from "../build/update-check.mjs";

const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const LOG = "# x\n\n## 2.0.0 (2027-02-01) Feature\n\n- c\n\n## 1.10.0 (2027-01-02) Security\n\n- b\n\n## 1.9.0 (2027-01-01) Fix\n\n- a\n";

test("versions compare as numbers, not text", () => {
  assert.equal(newer("1.10.0", "1.9.0"), true);
  assert.equal(newer("1.9.0", "1.10.0"), false);
  assert.equal(newer("1.9.0", "1.9.0"), false);
  assert.throws(() => newer("latest", "1.0.0"));
});
test("the check lists every update a copy has missed, and flags the serious ones", () => {
  const u = compare("1.9.0", "2.0.0", LOG);
  assert.deepEqual([u.behind, u.major, u.urgent, u.missed.map((e) => e.version)], [true, true, true, ["2.0.0", "1.10.0"]]);
  const v = compare("1.10.0", "1.10.0", LOG);
  assert.deepEqual([v.behind, v.major, v.urgent, v.missed.length], [false, false, false, 0]);
  assert.throws(() => entries("## next version\n"));
});
test("this version is in the changelog, on top, and matches the lock file", () => {
  const v = JSON.parse(read("package.json")).version, all = entries(read("CHANGELOG.md"));
  assert.equal(all[0].version, v);
  all.slice(1).forEach((e, i) => assert.ok(newer(all[i].version, e.version), e.version));
  const lock = JSON.parse(read("package-lock.json"));
  assert.deepEqual([lock.version, lock.packages[""].version], [v, v]);
});
test("every copy shows its version, in the header and the footer, without needing a script", () => {
  const page = read("src/page.html"), at = new Date("2027-01-02T03:04:00Z"), v = stamp(page, "1.2.3", "map", at);
  const plain = v.page.replace(/<script[\s\S]*?<\/script>/g, "");
  assert.match(v.label, /^v1\.2\.3 \([0-9a-f]{6}\)$/);
  assert.ok(plain.match(/<header[\s\S]*?<\/header>/)[0].includes(v.label));
  assert.ok(plain.match(/<footer[\s\S]*?<\/footer>/)[0].includes("Version 1.2.3, build " + v.label.slice(8, 14) + ", made 2027-01-02 03:04 UTC"));
  assert.equal(stamp(page, "1.2.3", "map", new Date()).label, v.label); // same content, same code
  for (const [p, x] of [[page + " ", "map"], [page, "map 2"]]) assert.notEqual(stamp(p, "1.2.3", x, at).label, v.label);
  assert.throws(() => stamp(page.replace("<!--VERSION-->", ""), "1.2.3", "", at), /header/);
  assert.throws(() => stamp(page.replace("<!--BUILD-->", ""), "1.2.3", "", at), /footer/);
  assert.throws(() => stamp(page, undefined, "", at), /needs a version/);
});
