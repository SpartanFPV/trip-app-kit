import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { themes, measure, ratio } from "../build/contrast.mjs";

const page = fs.readFileSync(new URL("../src/page.html", import.meta.url), "utf8"), T = themes(page);
test("light, medium and dark all exist, with the same tokens", () => {
  assert.deepEqual(Object.keys(T).sort(), ["dark", "light", "medium"]);
  for (const n of ["medium", "dark"]) assert.deepEqual(Object.keys(T[n]).sort(), Object.keys(T.light).sort(), n);
});
test("every color pair is readable in every theme", () => {
  assert.equal(ratio("#000000", "#ffffff"), 21); // the measure itself
  for (const [name, t] of Object.entries(T)) assert.deepEqual(measure(t).filter((x) => x.r < x.need).map((x) => `${x.f} on ${x.g} ${x.r.toFixed(2)}`), [], name);
});
test("the status bar color is each theme's background", () => {
  const m = page.match(/m\.content = \{ light: "(#\w+)", medium: "(#\w+)", dark: "(#\w+)" \}/);
  assert.deepEqual([m[1], m[2], m[3]], [T.light.bg, T.medium.bg, T.dark.bg]);
});
