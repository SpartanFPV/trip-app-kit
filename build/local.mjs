// npm run local: preview on this computer. Makes a throwaway passphrase and signs the browser in through a one-time link,
// so nobody has to type or share anything. Not for hosting.
import crypto from "node:crypto";
import http from "node:http";
import { createServer } from "../server.mjs";

const env = { SITE_PASSWORD: crypto.randomBytes(18).toString("hex"), SESSION_KEY: crypto.randomBytes(32).toString("hex") };
const app = createServer(env), port = Number(process.env.PORT || 8788), once = crypto.randomBytes(12).toString("hex");
let used = false;
http.createServer(async (req, res) => {
  if (req.url === "/preview-" + once && !used) {
    used = true;
    const r = await fetch(`http://127.0.0.1:${port}/login`, { method: "POST", redirect: "manual", body: new URLSearchParams({ password: env.SITE_PASSWORD }) });
    res.writeHead(303, { Location: "/", "Set-Cookie": r.headers.get("set-cookie") }); return res.end();
  }
  app.emit("request", req, res);
}).listen(port, "127.0.0.1", () => console.log(`Preview (link works once): http://localhost:${port}/preview-${once}`));
