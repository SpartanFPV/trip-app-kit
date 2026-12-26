# trip-app-kit — phase plan
Reconciled-at: first commit
Reconciled-on: 2026-12-23

## 1. What this is
A template for a private, phone-first trip app. A person points their coding agent at it; the agent interviews them, writes `trip/trip.json`, and publishes to a host they choose. Agents building a trip need `AGENTS.md`, not this file.

## 2. Phases
| # | Phase | Goal | State | Evidence |
|---|---|---|---|---|
| 1 | Kit | Data-driven app, sample trip, agent instructions, Cloudflare and Docker hosts | shipped | A fresh agent built a Mexico City trip from AGENTS.md alone on 2026-12-23; its findings are fixed in "Fixes from the first outside build". Not yet run on a live Cloudflare address |
| 1.1 | Change it on the phone | Reorder stops, times and weather per stop, versions and an update procedure | shipped | Tag `v1.1.0`; browser-tested at 393 and 360 px, update procedure run on two kinds of 1.0.0 copy |
| 1.2 | Add and remove stops on the phone | Any place on the day's map can join a plan; links open Google Maps listings; version shown on every page | shipped | Tag `v1.2.0`; browser-tested at 393, 360 and 1200 px; sample's place links opened in Google Maps |
| 2 | First outside trips | Two people build their own and report what confused their agent | planned | |

## 3. Current phase
Phase 2: get two real trips built, collect what confused their agents, and fix it here.

## 4. Decisions
- **2026-12-23, trip data is one JSON file.** An agent can write and check it without touching code, and kit updates never collide with it.
- **2026-12-23, a failed safety source is never shown as "none".** `null` and `[]` stay separate from the feed to the screen.
- **2026-12-23, template, not fork.** Forks of a public repository cannot be made private; `build/guard.mjs` refuses to deploy a real trip from a public one.
- **2026-12-25, times belong to the position, not the stop.** Moving a stop exchanges times, so the day's timetable holds.
- **2026-12-25, `main` is the released version.** Every merge that copies should pick up raises `version`, adds a changelog entry, and gets a matching tag (`v1.1.0`); the update procedure applies the difference between two tags. A pushed tag never moves.

## 5. NOT doing
Accounts, booking or payments, offline storage of trip details, and hosting without a login.
