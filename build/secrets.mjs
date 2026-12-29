// npm run secrets: a person runs this in their own terminal. It asks for the passphrase without showing it and makes the
// signing key itself, so neither passes through a chat. Writes .env (Node, Docker) or, with "cloudflare", the Worker's secrets.
//   npm run secrets                     .env
//   npm run secrets -- cloudflare       Cloudflare (deploy once first)
//   npm run secrets -- cloudflare SAM   an extra passphrase for Sam
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT } from "./load.mjs";

const args = process.argv.slice(2), cloud = args.includes("cloudflare"), who = (args.find((a) => a !== "cloudflare") || "").toUpperCase();
if (who && !/^[A-Z]{1,16}$/.test(who)) { console.error("The name must be 1 to 16 letters."); process.exit(1); }
if (!process.stdin.isTTY) { console.error("Run this yourself in a terminal: it asks for a passphrase that should not be typed into a chat."); process.exit(1); }
// One line at a time from the keyboard, never echoed. Keys typed ahead of a prompt are kept for it.
let typed = "", waiting = null;
process.stdin.setRawMode(true); process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { typed += chunk; take(); });
function take() {
  if (typed.includes("\u0003")) { process.stdout.write("\n"); process.exit(130); }
  const m = waiting && typed.match(/\r\n?|\n/);
  if (!m) return;
  let line = "";
  for (const c of typed.slice(0, m.index)) line = c === "\u007f" || c === "\b" ? line.slice(0, -1) : line + c;
  typed = typed.slice(m.index + m[0].length);
  const done = waiting; waiting = null; process.stdout.write("\n"); done(line);
}
const hidden = (q) => new Promise((done) => { process.stdout.write(q); waiting = done; take(); });
const pw = (await hidden(`Passphrase${who ? " for " + who : ""} (12 or more characters, not shown): `)).trim();
if (pw.length < 12 || /["'\\\r\n#$`]/.test(pw)) { console.error("Use 12 or more characters, without quotes, backslashes, #, $ or backticks. Nothing was saved."); process.exit(1); }
if (pw !== (await hidden("Again: ")).trim()) { console.error("Those did not match. Nothing was saved."); process.exit(1); }
process.stdin.setRawMode(false); process.stdin.pause();
const set = { ["SITE_PASSWORD" + (who ? "_" + who : "")]: pw };
if (cloud) {
  const wr = (a, input) => spawnSync("npx", ["wrangler", "secret", ...a], { cwd: ROOT, input, stdio: [input == null ? "inherit" : "pipe", input == null ? "pipe" : "inherit", "inherit"], encoding: "utf8", shell: process.platform === "win32" });
  // Replacing the signing key would sign everyone out, so an existing one is kept.
  const have = wr(["list"]);
  if (have.status) { console.error("Could not read the Worker's secrets. Deploy once first: npm run deploy"); process.exit(1); }
  if (!/"SESSION_KEY"/.test(have.stdout)) set.SESSION_KEY = crypto.randomBytes(32).toString("hex");
  for (const [k, v] of Object.entries(set)) if (wr(["put", k], v + "\n").status) { console.error("Could not save " + k); process.exit(1); }
  console.log(`Saved to Cloudflare: ${Object.keys(set).join(", ")} (passphrase: ${pw.length} characters). Sign in now to test it.`);
} else {
  const f = path.join(ROOT, ".env");
  let lines = fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean) : [];
  if (!lines.some((l) => /^SESSION_KEY=[0-9a-f]{64}$/.test(l))) set.SESSION_KEY = crypto.randomBytes(32).toString("hex");
  lines = lines.filter((l) => !Object.keys(set).some((k) => l.startsWith(k + "="))).concat(Object.entries(set).map(([k, v]) => `${k}=${v}`));
  // Written without quotes: Docker's --env-file would keep them as part of the passphrase. Spaces are fine unquoted.
  fs.writeFileSync(f, lines.join("\n") + "\n", { mode: 0o600 });
  console.log(`Saved to .env: ${Object.keys(set).join(", ")} (passphrase: ${pw.length} characters). Restart the site, then sign in to test it.`);
}
