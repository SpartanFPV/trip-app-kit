# trip.json

One file describes the trip. `examples/lisbon-porto/trip.json` is a full example. `npm run check` explains anything that is missing or wrong.

Coordinates are always `[latitude, longitude]`. Dates are `YYYY-MM-DD`. Web links must be `https`.

## Top level

| Field | Needed | Notes |
|---|---|---|
| `title`, `subtitle` | yes | Shown at the top |
| `slug` | yes | Lowercase letters, digits, hyphens. Names this trip's saved ticks and walks on each phone |
| `kind` | yes | `"trip"` or `"cruise"`. Changes the wording ("place" or "port", "Rest day" or "At sea") |
| `start`, `end` | yes | One entry in `days` for every date |
| `units` | yes | `{ "temp": "F" or "C", "distance": "mi" or "km", "clock": 12 or 24 }` |
| `travelers` | yes | `[{ "name", "age" }]`. Age is a number under 18, or `"teen"`, `"adult"`, `"senior"`. Children switch on the "For the kids" notes and child packing counts |
| `priceGuide` | yes | What tiers `"1"` to `"4"` cost per person, in local money. If the budget was given in dollars, show both: "under 160 pesos ($8)" |
| `countries`, `areas`, `days` | yes | Below |
| `passport` | | `"US"` by default. Anything else hides STEP and the State Department phone line |
| `stroller` | | `true` adds stroller advice |
| `safety` | | Extra safety lines for the whole trip |
| `packing` | | Packing lists. Leave out to hide the tab |
| `tagline`, `intro` | | Overview heading and text |
| `track` | | A ship's course or driving route: `[{ "from": day, "to": day, "pts": [[lat, lon], …] }]`. Without it, straight lines join the areas |
| `words`, `levels`, `notes` | | Override wording, effort levels, and add footer lines |

## countries

Keyed by the name you want shown. See [SAFETY.md](SAFETY.md) for how to fill it.

```json
"Portugal": {
  "advisory": "Portugal", "embassyCode": "pt", "ukSlug": "portugal",
  "emergency": [{ "l": "Police, fire, ambulance", "n": "112" }],
  "note": "Shown under the emergency numbers",
  "posts": [{ "name": "U.S. Embassy Lisbon", "ll": [38.74364, -9.16236], "addr": "…", "tel": "+351 …", "after": "+351 …", "email": "…", "note": "…", "url": "https://…", "checked": "2026-12-23" }]
}
```

## areas

A city, port or region, keyed by a short id.

| Field | Needed | Notes |
|---|---|---|
| `name`, `country`, `center`, `tz` | yes | `country` is a key in `countries`; `tz` is a name such as `"Europe/Lisbon"` |
| `places` | yes | Below |
| `stay` | | Id of the place you sleep. Its name is used in "Back to…" and in the STEP details, so write the hotel's or square's name, not "Where we are staying" |
| `tips` | | Local safety tips |
| `post` | | Name of the embassy or consulate to show, if not the nearest in the country |
| `labelLeft`, `gateway` | | Label side on the overview map; a chip such as "Port for Rome" |

### places

| Field | Needed | Notes |
|---|---|---|
| `n`, `i`, `d`, `ll` | yes | Name, one emoji, one-line description, coordinates |
| `g` | food | What Google Maps should open: name, street and city, such as `"Cervejaria Ramiro, Avenida Almirante Reis, Lisboa"`. Links then open the place's own listing, with its hours and reviews. Leave it out only when Google has no clear listing (a shuttle stop, a pier); the link then drops a pin at `ll` |
| `k` | | Tip for the children, or for everyone if there are none |
| `closed` | food | Days it is shut: `["mon"]`, dates such as `["2027-01-01"]`, or `[]` for open daily. The checker refuses a plan or meal pick on a closed day |
| `book`, `url` | | Booking and opening-hours note; official website |
| `hub` | | `true` for hotels, stations, airports and terminals |
| `park` | | Minutes on foot from where a coach, shuttle or car has to stop |
| `zone` | | Name of a day-trip town, **or a neighborhood too far to walk to**. Its restaurants then show only on days that go there. Needed over 25 km from the area's center; use a second area only if you also sleep there |
| `q` | | What `npm run geocheck` searches for. `false` skips a private address |
| `food` | | Makes it a place to eat |

`food`: `{ "meals": ["lunch","dinner"], "price": 1–4, "cuisine", "dish", "top": true, "why", "diet": ["vegetarian options"], "reserve": "no" | "advised" | "required" }`. Meals are `breakfast`, `lunch`, `dinner`, `snack`. `top` marks it highly recommended and needs `why`. Each `diet` text becomes a filter button, so word it the same way everywhere and use it only when the restaurant says so.

## days

A day has either `options` (a day out) or `ideas` (a rest, travel or sea day). An arrival or departure day with time for sightseeing uses `options`.

| Field | Needed | Notes |
|---|---|---|
| `date`, `headline`, `intro` | yes | |
| `area` | with options | Leave out for a day at sea |
| `hours` | with options | "9 AM – 6 PM", or the ship's times in port. Free text, as are `timeline` times: write them in the trip's clock ("09:00 – 18:00") |
| `options`, `pick` | day out | Plans, and the level you recommend |
| `must` | with options | `{ "place", "title", "text" }` |
| `ideas` | rest day | List of suggestions |
| `restName` | | Label for a rest day, such as "Train to Porto" |
| `meals` | | Today's picks: `{ "lunch": ["place_id"], "note": "…" }` |
| `booked` | | `[{ "title", "text" }]`. Times yes, confirmation codes no |
| `timeline` | | `[["8:30", "Breakfast"], …]` |
| `kids`, `heads`, `dress` | | Highlights, warnings, a clothing note |
| `weather` | | `{ "from": 9, "to": 18 }` limits the hours. Add `ll` and `name` for a day trip, and over 20 km out the page shows both places' weather; add `tz` and `"sea": true` at sea |
| `extraWeather` | | Another place that day: `[{ "label": "Leaving home", "name", "ll", "tz", "from", "to" }]` |

An option: `{ "level": 1–4, "title", "sum", "time", "steps": [{ "p": place_id, "by": mode, "t": what to do }] }`. Levels run from easiest to biggest. `by` is how you get **to** that stop (required on the first step too, though not shown there): `walk`, `taxi`, `ride` (Uber and similar), `car`, `shuttle`, `bus`, `tram`, `metro`, `train`, `ferry`, `bike`, `lift`, `ship`.

**Times.** Give each option a `"start"` ("09:00", always 24-hour here) and each step a `"stay"` in minutes: how long you are there. The app adds the travel between stops and shows arrive, leave and the temperature on each stop's own line. Where you know how long a leg takes, put it on the step it leads **to** as `"ride": 25`. On the first step, `"stay"` is the wait before setting off; on the last, leave it out. Check the result against bookings and opening hours in the preview.

**Fixed times.** Where being late matters (a coach that leaves, a timed ticket, the last boat back), put `"due": "14:00"` on that stop: be there by then, always 24-hour. The app shows "by 2:00" and warns when the plan, or a change made on the phone, gets there later. The checker refuses a plan that cannot make it. Set it to when they need to be **at the stop**, not when the coach leaves.

**A shuttle with no exact times** ("about every 30 minutes"): put the wait into the `stay` at its stop, set `due` to the latest bus you would trust rather than the last one of the day, and write "about" in the text. The same goes for a day the weather cuts short.

On their phone, people can drag stops into a new order, add any other place on that day's map, take stops out, and type in real times without you. An added place borrows its words and minutes from another plan that day that visits it, so list good extras in `places` even when no plan uses them. Stops exchange times when they move, so the timetable holds and the weather is looked up again. The first and last stops stay put if they are `hub`s, so mark hotels, stations and terminals.

## packing

`[{ "id", "name", "groups": [{ "h": heading, "note", "items": [{ "id", "t": text, "when", "why" }] }] }]`

`when` lists the weather that makes an item worth packing. Any one is enough: `coldBelow` and `warmAbove` (feels-like, always °F), `wetDays`, `windyDays` (at least this many), `uvAbove` (sun strength; 5 suits a sun hat).
