// npm run new: starts trip/trip.json (from the sample, to be rewritten) and trip/intake.md (the questions). Never overwrites.
import fs from "node:fs";
import path from "node:path";
import { ROOT, SAMPLE } from "./load.mjs";
for (const [from, to] of [[path.join(SAMPLE, "trip.json"), "trip/trip.json"], [path.join(ROOT, "docs", "INTAKE.md"), "trip/intake.md"]]) {
  const dest = path.join(ROOT, to);
  if (fs.existsSync(dest)) console.log(to + " already exists: left alone");
  else { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(from, dest); console.log("made " + to); }
}
console.log("Next: answer trip/intake.md, then replace everything in trip/trip.json. AGENTS.md has the steps.");
