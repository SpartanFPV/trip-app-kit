// Runs before every deploy. Stops one mistake that cannot be undone: a real trip sitting in a public repository.
import { execFileSync } from "node:child_process";
import { loadTrip } from "./load.mjs";

const { sample } = loadTrip();
if (!sample) {
  let url = "";
  try { url = execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { /* no remote: nothing is published */ }
  const m = url.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
  if (m) {
    // Asked without signing in: a private repository answers 404, a public one 200.
    let status = 0;
    try { status = (await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}`, { headers: { "User-Agent": "trip-app-kit" }, signal: AbortSignal.timeout(10000) })).status; } catch { /* offline */ }
    if (status === 200) { console.error(`STOP: ${m[1]}/${m[2]} is a PUBLIC repository, and your trip is in this folder.\nMake it private (GitHub: Settings, Danger Zone), then deploy. A fork of a public repository cannot be made private:\ncreate a new private repository from the template instead.\nIf this folder is just a download of the kit, unlink it: git remote remove origin`); process.exit(1); }
    if (status !== 404) console.log(`warning  could not tell whether ${m[1]}/${m[2]} is private (GitHub answered ${status || "nothing"}). Check it yourself.`);
  }
}
