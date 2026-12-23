// Plain Node adapter: any VPS, home server, container host or Raspberry Pi. No npm packages needed at run time.
//   npm run build && npm start
// Started another way, pass --max-http-header-size=65536: embassy sites send headers over Node's default limit.
// PORT (default 8080), HOST (default 127.0.0.1; the Dockerfile sets 0.0.0.0).
// TRUST_PROXY=1 only when a reverse proxy you control is in front: it believes X-Forwarded-For and X-Forwarded-Proto.
// Put HTTPS in front of it (Caddy, Tailscale, your host's own). Over plain http only localhost can sign in.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { handle, FAIL_LIMIT, FAIL_WINDOW_MS } from "./core/app.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8" };

export function createServer(env, { root = ROOT, fetchFn = fetch } = {}) {
  const site = path.join(root, "site");
  const config = JSON.parse(fs.readFileSync(path.join(root, "generated", "config.json"), "utf8"));
  // Only files that exist in site/ at start-up can ever be served, so there is no path to escape from.
  const files = new Map(fs.readdirSync(site).map((f) => ["/" + f, f]));
  files.set("/", "index.html");
  const tries = new Map(), cache = new Map(), trust = env.TRUST_PROXY === "1";
  const guard = {
    attempt(ip) {
      const now = Date.now();
      if (tries.size > 5000) for (const [k, v] of tries) if (v.at(-1) < now - FAIL_WINDOW_MS) tries.delete(k);
      const t = (tries.get(ip) || []).filter((x) => x > now - FAIL_WINDOW_MS);
      if (t.length >= FAIL_LIMIT) return false;
      t.push(now); tries.set(ip, t);
      return true;
    },
    reset(ip) { tries.delete(ip); },
  };
  const store = {
    get(k) { const e = cache.get(k); return e && e.until > Date.now() ? e.body : null; },
    put(k, body, s) { for (const [x, e] of cache) if (e.until <= Date.now()) cache.delete(x); cache.set(k, { body, until: Date.now() + s * 1000 }); },
  };
  const assets = (request) => {
    const f = files.get(new URL(request.url).pathname);
    if (!f || (request.method !== "GET" && request.method !== "HEAD")) return new Response("Not found", { status: 404 });
    return new Response(fs.readFileSync(path.join(site, f)), { headers: { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" } });
  };
  return http.createServer(async (req, res) => {
    try {
      // The proxy appends the address it saw, so the LAST entry is the one a visitor cannot forge.
      const ip = (trust && String(req.headers["x-forwarded-for"] || "").split(",").at(-1).trim()) || req.socket.remoteAddress || "unknown";
      const proto = trust && req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
      if (req.method === "POST" && Number(req.headers["content-length"] || 1e9) > 10000) { res.writeHead(413).end(); return; }
      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      const request = new Request(new URL(req.url, proto + "://" + (req.headers.host || "localhost")), {
        method: req.method, headers: new Headers(Object.entries(req.headers).filter(([, v]) => typeof v === "string")),
        ...(hasBody ? { body: Readable.toWeb(req), duplex: "half" } : {}),
      });
      const out = await handle(request, env, config, { ip, fetch: fetchFn, waitUntil: () => {}, assets, guard, cache: store });
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(req.method === "HEAD" || !out.body ? undefined : Buffer.from(await out.arrayBuffer()));
    } catch (e) {
      console.error(e);
      if (!res.headersSent) res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Something went wrong.");
    }
  });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.env.SITE_PASSWORD || !process.env.SESSION_KEY) console.warn("SITE_PASSWORD and SESSION_KEY are not both set: the site will answer 503 (locked). See docs/HOSTING.md.");
  if (http.maxHeaderSize < 65536) console.warn("Started without --max-http-header-size=65536: US embassy alerts may not load. Use npm start.");
  const port = Number(process.env.PORT || 8080), host = process.env.HOST || "127.0.0.1";
  createServer(process.env).listen(port, host, () => console.log(`Trip site on http://${host}:${port}`));
}
