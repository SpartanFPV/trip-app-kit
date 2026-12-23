// The login gate and the small API, with no host-specific code. worker.js (Cloudflare) and server.mjs (Node, Docker)
// each wrap this. Nothing in site/ is served without a valid session cookie.
//
// Secrets, read from the environment and never committed:
//   SITE_PASSWORD          the shared passphrase, 12 characters or more
//   SITE_PASSWORD_<NAME>   optional extra passphrases (letters only), one per person; removing one signs out only that person
//   SESSION_KEY            64 hex characters used to sign session cookies
// Fails closed: if SITE_PASSWORD or SESSION_KEY is missing or short, every request gets 503 and no content.
import { getForecast } from "./weather.mjs";
import { getSafety } from "./safety.mjs";

export const COOKIE = "trip_session";
const MAX_AGE = 60 * 60 * 24 * 60; // 60 days
export const FAIL_LIMIT = 10, FAIL_WINDOW_MS = 15 * 60 * 1000;
const enc = new TextEncoder();
const JSON_TYPE = { "Content-Type": "application/json; charset=utf-8" };
const HTML_TYPE = { "Content-Type": "text/html; charset=utf-8" };
const TEXT_TYPE = { "Content-Type": "text/plain; charset=utf-8" };

const BASE_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=31536000",
};
// Outside hosts the page may use: Google Fonts, and Esri satellite tiles (only while the Satellite switch is on).
const PAGE_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src https://fonts.gstatic.com; img-src 'self' data: https://server.arcgisonline.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'";

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
// Compare without leaking where two strings differ: HMAC both, then compare fixed-length digests.
async function sameSecret(key, a, b) {
  const [x, y] = await Promise.all([hmac(key, a), hmac(key, b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
function users(env) {
  const out = [{ id: "", pw: env.SITE_PASSWORD }];
  for (const k of Object.keys(env)) {
    const m = /^SITE_PASSWORD_([A-Z]{1,16})$/.exec(k);
    if (m && typeof env[k] === "string" && env[k].length >= 12) out.push({ id: m[1].toLowerCase(), pw: env[k] });
  }
  return out;
}
// Typed on a phone: ignore case and stray or doubled spaces, on both sides.
const norm = (s) => String(s).trim().replace(/\s+/g, " ").toLowerCase();
// A session signs its expiry, its user, and a fingerprint of that user's current passphrase.
async function sessionMsg(env, exp, u) { return "session:" + exp + ":" + u.id + ":" + (await hmac(env.SESSION_KEY, "pw:" + u.pw)); }
async function makeSession(env, u) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  return exp + "." + (u.id ? u.id + "." : "") + (await hmac(env.SESSION_KEY, await sessionMsg(env, exp, u)));
}
async function validSession(request, env) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=(\\d{1,12})\\.(?:([a-z]{1,16})\\.)?([0-9a-f]{64})(?:;|$)"));
  if (!m || Number(m[1]) < Date.now() / 1000) return false;
  const u = users(env).find((x) => x.id === (m[2] || ""));
  return !!u && sameSecret(env.SESSION_KEY, m[3], await hmac(env.SESSION_KEY, await sessionMsg(env, m[1], u)));
}
// Every user is compared, so timing does not say which one matched.
async function whoIs(env, pw) {
  let hit = null;
  for (const u of users(env)) if ((await sameSecret(env.SESSION_KEY, norm(pw), norm(u.pw))) && !hit) hit = u;
  return hit;
}
const respond = (body, status, extra) => new Response(body, { status, headers: { ...BASE_HEADERS, ...extra } });

function loginPage(error) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Sign in</title>
<script>(function(){var t="auto";try{t=localStorage.getItem("trip-theme")||t}catch(e){}if(!/^(light|medium|dark)$/.test(t))t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)})()</script>
<style>
:root{--bg:#edf2f5;--surface:#fff;--ink:#10233b;--muted:#526478;--line:#74879a;--accent:#b92a44;color-scheme:light}
:root[data-theme="medium"]{--bg:#34475c;--surface:#3e546b;--ink:#f7fafd;--muted:#d3deea;--line:#a3b6c9;--accent:#ffc4cd;color-scheme:dark}
:root[data-theme="dark"]{--bg:#0b1622;--surface:#132235;--ink:#e9eff6;--muted:#9fb1c5;--line:#5f7894;--accent:#ff7088;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
form{width:100%;max-width:360px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:24px;display:grid;gap:14px}
h1{margin:0;font-size:22px}p{margin:0;color:var(--muted);font-size:14px}.err{color:var(--accent);font-weight:600}
label{font-size:13px;font-weight:600}input{width:100%;font:inherit;font-size:17px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}
button{font:inherit;font-weight:600;padding:10px 16px;border:0;border-radius:999px;background:var(--ink);color:var(--bg);cursor:pointer}
.show{display:flex;gap:8px;align-items:center;font-weight:500;font-size:14px}.show input{width:auto;margin:0}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
</style></head><body><form method="post" action="/login" autocomplete="on">
<h1>Private page</h1><p>Enter your passphrase to continue. Capitals don't matter.</p>
${error ? '<p class="err" role="alert">That passphrase is not right.</p>' : ""}
<input type="text" name="username" autocomplete="username" hidden aria-hidden="true" tabindex="-1">
<div><label for="pw">Passphrase</label><input id="pw" name="password" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required autofocus></div>
<label class="show"><input type="checkbox" id="show"> Show passphrase</label>
<button type="submit">Sign in</button></form>
<script>document.getElementById("show").addEventListener("change",function(e){document.getElementById("pw").type=e.target.checked?"text":"password";});</script></body></html>`;
}

// Our Referrer-Policy makes browsers send `Origin: null` on the login form. Accept null or no Origin only when
// Sec-Fetch-Site (if sent) says the form came from this site.
function sameOrigin(request, url) {
  const origin = request.headers.get("Origin"), site = request.headers.get("Sec-Fetch-Site");
  if (origin && origin !== "null") { try { return new URL(origin).host === url.host; } catch { return false; } }
  return !site || site === "same-origin";
}

// host = {
//   cache: { get(key) -> string | null, put(key, body, seconds) }   optional; failures are ignored
//   guard: { attempt(ip) -> bool, reset(ip) }                       attempt() records the try AND judges it in one step
//   assets(request) -> Response                                     the built site/ folder
//   ip, fetch, waitUntil(promise)
// }
export async function handle(request, env, config, host) {
  const url = new URL(request.url);
  const ok = typeof env.SITE_PASSWORD === "string" && env.SITE_PASSWORD.length >= 12 && typeof env.SESSION_KEY === "string" && env.SESSION_KEY.length >= 32;
  if (!ok) return respond("Locked: this site has not been configured yet.", 503, TEXT_TYPE);
  // Browsers drop Secure cookies on plain http, so local testing (localhost only) goes without.
  const secure = url.protocol === "http:" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname) ? "" : " Secure;";
  const cookie = (v, age) => `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly;${secure} SameSite=Lax`;

  if (url.pathname === "/login") {
    if (request.method === "POST") {
      if (!(await host.guard.attempt(host.ip))) return respond("Too many wrong tries. Wait 15 minutes and try again.", 429, { ...TEXT_TYPE, "Retry-After": "900" });
      let pw = "";
      try { pw = String((await request.formData()).get("password") || ""); } catch { pw = ""; }
      const who = pw && pw.length <= 200 && sameOrigin(request, url) ? await whoIs(env, pw) : null;
      if (who) {
        await host.guard.reset(host.ip);
        return respond(null, 303, { Location: "/", "Set-Cookie": cookie(await makeSession(env, who), MAX_AGE) });
      }
      await new Promise((r) => setTimeout(r, 1500)); // slow down guessing
      return respond(loginPage(true), 401, HTML_TYPE);
    }
    if (await validSession(request, env)) return respond(null, 303, { Location: "/" });
    return respond(loginPage(false), 200, HTML_TYPE);
  }
  if (url.pathname === "/logout") return respond(null, 303, { Location: "/login", "Set-Cookie": cookie("", 0) });
  if (url.pathname === "/robots.txt") return respond("User-agent: *\nDisallow: /\n", 200, TEXT_TYPE);

  if (!(await validSession(request, env))) {
    const wantsHtml = request.method === "GET" && (request.headers.get("Accept") || "").includes("text/html");
    return wantsHtml ? respond(null, 303, { Location: "/login" }) : respond("Sign in required.", 401, TEXT_TYPE);
  }
  if (url.pathname === "/api/weather") return hourly("weather", () => getForecast(config.spots, host.fetch), host);
  if (url.pathname === "/api/safety") return hourly("safety", () => getSafety(config.countries, host.fetch), host);
  const res = await host.assets(request), out = new Response(res.body, res);
  for (const [k, v] of Object.entries(BASE_HEADERS)) out.headers.set(k, v);
  out.headers.set("Content-Security-Policy", PAGE_CSP);
  return out;
}

// One upstream read an hour, shared by everyone signed in. On failure the page falls back to its built-in snapshot.
async function hourly(name, load, host) {
  const key = name + "/" + Math.floor(Date.now() / 3600000);
  try { const hit = await host.cache.get(key); if (hit) return respond(hit, 200, JSON_TYPE); } catch { /* no cache: fetch */ }
  try {
    const data = await load(), body = JSON.stringify(data);
    // A partial safety answer is shown but not kept, so the missing source is tried again on the next visit.
    if (!data.partial) host.waitUntil(Promise.resolve(host.cache.put(key, body, 3600)).catch(() => {}));
    return respond(body, 200, JSON_TYPE);
  } catch { return respond(JSON.stringify({ error: name + " unavailable" }), 502, JSON_TYPE); }
}
