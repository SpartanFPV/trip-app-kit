# Hosting

Both ways use the same login. Until a passphrase and signing key are set, the site answers "Locked" and shows nothing.

## Cloudflare Workers (free plan)

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up). No card is needed.

1. In `wrangler.jsonc`, change `"name"` to something that does not give the trip away. It becomes the address: `https://NAME.YOUR-ACCOUNT.workers.dev`.
2. Sign in. **The person does this**; it opens their browser.
   ```bash
   npx wrangler login
   ```
3. Publish. The site is locked until step 4.
   ```bash
   npm run deploy
   ```
4. Set the passphrase. **The person runs this in their own terminal.** It asks without showing what is typed, and makes the signing key by itself.
   ```bash
   npm run secrets -- cloudflare
   ```
   For a separate passphrase for Sam:
   ```bash
   npm run secrets -- cloudflare SAM
   ```
5. Check the lock. This must print `401`.
   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' https://NAME.YOUR-ACCOUNT.workers.dev/
   ```

**To remove someone:** `npx wrangler secret delete SITE_PASSWORD_SAM`. They are signed out at once.
**To sign everyone out:** set a new shared passphrase with step 4.
**After the trip:** `npx wrangler delete` takes the site down.

## Docker, or Node on your own server

```bash
npm run build
npm run secrets
```

`npm run secrets` is again for the person to run. It writes `.env`, which git ignores.

With Docker:

```bash
docker build -t my-trip .
docker run -d --name my-trip --restart unless-stopped --env-file .env -p 127.0.0.1:8080:8080 my-trip
```

With Node 22 or newer (it reads `.env` by itself):

```bash
npm start
```

**Put HTTPS in front.** Sign-in only works over HTTPS, except on the same computer. [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy) does it with one line:

```
trip.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

Then add `TRUST_PROXY=1` to `.env` and restart, so the server sees HTTPS and each visitor's own address. Set it **only** when a proxy you control is in front; otherwise a visitor could fake their address and get around the limit on wrong guesses.

[Tailscale Serve](https://tailscale.com/kb/1312/serve) also works and keeps the site off the public internet, but every phone then needs Tailscale.

After changing the trip, run `npm run build` and rebuild the image, or restart Node.

## How the lock works

- Nothing is served without a signed cookie: not the page, the map, or the weather.
- Ten wrong tries from one address lock it out for 15 minutes.
- Signing in lasts 60 days per phone. Changing a passphrase signs out everyone who used it.
- Search engines are told not to list the site.
- Anyone with the passphrase sees everything, so leave out what a lost phone should not reveal.
