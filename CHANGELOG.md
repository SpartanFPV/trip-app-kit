# What changed

Newest first. Each heading gives the version, the date and what kind of update it is:

- **Security**: update now.
- **Fix**: update if it touches something you use.
- **Feature**: your choice.

A new first number (2.0.0) means your trip file needs changes; the entry says which. To bring a copy up to date, follow [docs/UPDATING.md](docs/UPDATING.md).

## 1.3.0 (2026-12-29) Feature

What a real trip taught us.

- **When the wind picks up, not just how strong it gets.** Strong gusts show hour by hour, the weather card says when they start and stop, and 💨 marks each stop you would reach in them. The wind figure now covers the hours you are out, not the middle of the night.
- **Fixed times.** Put `"due"` on a stop where being late matters: a coach that leaves, a timed ticket, the last boat. The app shows it and warns when a plan, or a change on your phone, would miss it. The checker refuses a plan that cannot make it.
- **"This page has been updated"** with a Reload button, when a newer build has been published. An app on the home screen has no reload button of its own.
- **Days already behind you keep their real weather.** They used to fall back to the ten-year average.
- On a cruise, the warning about getting back too close to sailing now shows on every plan, not only changed ones.
- The passphrase command says how many characters it saved, so a typing slip shows. [HOSTING.md](docs/HOSTING.md) has a list for when someone cannot sign in.
- For agents: how to handle changes while people are traveling, what to agree before they leave, and what to do after the trip.

After updating: add `"due"` to stops with a fixed time (see [docs/TRIP-DATA.md](docs/TRIP-DATA.md), "Fixed times"). Nothing else needs changing. Reload each phone once; after that the app offers it.

## 1.2.0 (2026-12-26) Feature

- **Add places to a plan on your phone.** On the map page, tap a sight or restaurant that is not in the plan, then "Add to plan". It goes in after the first stop, where it adds the least distance; restaurants go near lunchtime. Later stops move to make room. Drag it if you want it elsewhere.
- **Take a stop out** with "Remove from plan". Undo brings the original plan back.
- On a cruise, a changed plan warns when it gets you back less than an hour before the ship leaves.
- **Google Maps opens the place itself**, with its hours and reviews, instead of a dropped pin. This uses a new optional field, `"g"`, on each place.
- **The version shows on every page**, in the header and at the foot, with a code that changes on every edit to the page, trip or map. Put it in any problem report; a screenshot of the top of the page is enough. The build stops if it is missing.
- Fix: the arrow keys keep working on a stop's handle when a new forecast arrives.

After updating: add `"g"` to your restaurants and sights (see [docs/TRIP-DATA.md](docs/TRIP-DATA.md)) and check that each one opens the right place. Places without it still open as a pin. Hotels, stations and terminals marked `"hub": true` at the start and end of a plan cannot be removed.

## 1.1.0 (2026-12-25) Feature

- **Change the order of the stops on your phone.** Drag a stop by its handle. The stops exchange times, the walk and directions are redrawn, and each stop's temperature is looked up for its new time. No agent needed. Changes stay on that phone, and Undo brings the original plan back.
- **Times on every stop.** Arrive, leave and the temperature, on the stop's existing line. Tap a stop on the map page to type in the real time; later stops shift to match. A ⚠️ marks two stops too far apart for the time between them.
- **Weather for both places on a day trip**: where you are going, and where you started.
- **Update check.** Ask your agent to "check the original repo for any major updates or fixes".

After updating: add `"start"` to each plan and `"stay"` to its stops so times appear (docs/TRIP-DATA.md, "Times"). Without them everything else still works. Also mark hotels, stations and terminals with `"hub": true` so they stay first and last.

## 1.0.0 (2026-12-23) Feature

- First release: day plans by effort, live weather, official safety information, places to eat by price, packing, the phone map with Google Maps walks, a private login, and hosting on Cloudflare or your own server.
