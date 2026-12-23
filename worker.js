// Cloudflare Workers adapter. The app itself is in core/app.mjs.
import CONFIG from "./generated/config.json";
import { DurableObject } from "cloudflare:workers";
import { handle, FAIL_LIMIT, FAIL_WINDOW_MS } from "./core/app.mjs";

// One instance per visitor IP. Each try is recorded and judged in ONE call, before the passphrase is checked:
// a separate check-then-record would let a parallel burst through.
export class LoginGuard extends DurableObject {
  async attempt() {
    const now = Date.now();
    const tries = ((await this.ctx.storage.get("tries")) || []).filter((t) => t > now - FAIL_WINDOW_MS);
    if (tries.length >= FAIL_LIMIT) return false;
    tries.push(now);
    await this.ctx.storage.put("tries", tries);
    await this.ctx.storage.setAlarm(now + FAIL_WINDOW_MS);
    return true;
  }
  async reset() { await this.ctx.storage.deleteAll(); }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

// The edge cache outlives a deploy, so the key carries the trip's own version: a changed trip never reads old answers.
const cacheKey = (k) => new Request("https://trip.cache.invalid/" + CONFIG.version + "/" + k);

export default {
  fetch(request, env, ctx) {
    const guard = (ip) => env.LOGIN_GUARD.get(env.LOGIN_GUARD.idFromName(ip));
    return handle(request, env, CONFIG, {
      ip: request.headers.get("CF-Connecting-IP") || "unknown",
      fetch: (...a) => fetch(...a),
      waitUntil: (p) => ctx.waitUntil(p),
      assets: (r) => env.ASSETS.fetch(r),
      guard: { attempt: (ip) => guard(ip).attempt(), reset: (ip) => guard(ip).reset() },
      cache: {
        get: async (k) => { const hit = await caches.default.match(cacheKey(k)); return hit ? hit.text() : null; },
        put: (k, body, s) => caches.default.put(cacheKey(k), new Response(body, { headers: { "Cache-Control": "public, max-age=" + s } })),
      },
    });
  },
};
