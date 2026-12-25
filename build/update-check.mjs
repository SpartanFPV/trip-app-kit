// npm run update-check: is there a newer version of the kit? Reads two public files. Sends nothing about the trip and changes nothing.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./load.mjs";

export const SOURCE = "https://raw.githubusercontent.com/SpartanFPV/trip-app-kit/main/";
const nums = (v) => { const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v || ""); if (!m) throw new Error(`"${v}" is not a version number`); return m.slice(1).map(Number); };
export function newer(a, b) { const x = nums(a), y = nums(b), i = x.findIndex((n, j) => n !== y[j]); return i >= 0 && x[i] > y[i]; }
// "## 1.2.0 (2027-01-31) Fix" and the lines under it.
export function entries(changelog) {
  return changelog.split(/^## /m).slice(1).map((s) => {
    const m = /^(\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\) (Security|Fix|Feature)\n([\s\S]*)$/.exec(s);
    if (!m) throw new Error("the changelog has a heading this check cannot read: " + s.split("\n")[0]);
    return { version: m[1], date: m[2], kind: m[3], text: m[4].trim() };
  });
}
export function compare(mine, latest, changelog) {
  const missed = entries(changelog).filter((e) => newer(e.version, mine) && !newer(e.version, latest));
  return { mine, latest, behind: newer(latest, mine), missed, major: nums(latest)[0] > nums(mine)[0], urgent: missed.some((e) => e.kind === "Security") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mine = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
  try {
    const get = async (f) => { const r = await fetch(SOURCE + f, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.text(); };
    const [pkg, log] = await Promise.all([get("package.json"), get("CHANGELOG.md")]);
    const u = compare(mine, JSON.parse(pkg).version, log);
    if (!u.behind) console.log(`Up to date: this copy is ${u.mine}, the original is ${u.latest}.`);
    else {
      console.log(`This copy is ${u.mine}. The original is ${u.latest}.${u.urgent ? " Includes a SECURITY update." : ""}${u.major ? " The trip file needs changes: see the entries." : ""}\n`);
      u.missed.forEach((e) => console.log(`${e.version} (${e.date}) ${e.kind}\n${e.text}\n`));
      console.log("To apply it, follow docs/UPDATING.md. Nothing has been changed.");
    }
  } catch (e) { console.error(`Could not check for updates (${e.message}). This copy is ${mine}. That does not mean it is up to date.`); process.exit(1); }
}
