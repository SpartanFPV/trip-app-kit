// npm run map: draws the street map. Needs Python 3.9 or newer; makes its own virtual environment in .venv the first time.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadTrip, mapKey } from "./load.mjs";

const { trip, dir, file } = loadTrip(), win = process.platform === "win32";
const py = path.join(ROOT, ".venv", win ? "Scripts/python.exe" : "bin/python");
const run = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: "inherit", cwd: ROOT }); if (r.error || r.status) { console.error(`map: "${cmd} ${args[0]}" failed${r.error ? ": " + r.error.message : ""}. The site still works without the drawn map (see README).`); process.exit(1); } };
if (!fs.existsSync(py)) {
  const sys = ["python3", "python", "py"].find((c) => spawnSync(c, ["--version"]).status === 0);
  if (!sys) { console.error("map: Python 3.9 or newer is needed. The site still works without the drawn map (see README)."); process.exit(1); }
  run(sys, ["-m", "venv", ".venv"]);
}
if (spawnSync(py, ["-c", "import shapely"]).status) run(py, ["-m", "pip", "install", "--quiet", "-r", "build/requirements.txt"]);
run(py, ["build/map.py", file, path.join(dir, "geo.json"), mapKey(trip)]);
