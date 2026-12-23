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
| `priceGuide` | yes | What tiers `"1"` to `"4"` cost per person, in local money |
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
| `stay` | | Id of the place you sleep. Adds a "Back to…" directions button |
| `tips` | | Local safety tips |
| `post` | | Name of the embassy or consulate to show, if not the nearest in the country |
| `labelLeft`, `gateway` | | Label side on the overview map; a chip such as "Port for Rome" |

### places

| Field | Needed | Notes |
|---|---|---|
| `n`, `i`, `d`, `ll` | yes | Name, one emoji, one-line description, coordinates |
| `k` | | Tip for the children, or for everyone if there are none |
| `book`, `url` | | Booking or closing-day note; official website |
| `hub` | | `true` for hotels, stations, airports and terminals |
| `zone` | | Day-trip town. Needed when a place is over 25 km from the area's center |
| `q` | | What `npm run geocheck` searches for. `false` skips a private address |
| `food` | | Makes it a place to eat |

`food`: `{ "meals": ["lunch","dinner"], "price": 1–4, "cuisine", "dish", "top": true, "why", "diet": ["vegetarian options"], "reserve": "no" | "advised" | "required" }`. Meals are `breakfast`, `lunch`, `dinner`, `snack`. `top` marks it highly recommended and needs `why`.

## days

A day has either `options` (a day out) or `ideas` (a rest, travel or sea day).

| Field | Needed | Notes |
|---|---|---|
| `date`, `headline`, `intro` | yes | |
| `area` | with options | Leave out for a day at sea |
| `hours` | with options | "9 AM – 6 PM", or the ship's times in port |
| `options`, `pick` | day out | Plans, and the level you recommend |
| `must` | with options | `{ "place", "title", "text" }` |
| `ideas` | rest day | List of suggestions |
| `restName` | | Label for a rest day, such as "Train to Porto" |
| `meals` | | Today's picks: `{ "lunch": ["place_id"], "note": "…" }` |
| `booked` | | `[{ "title", "text" }]`. Times yes, confirmation codes no |
| `timeline` | | `[["8:30", "Breakfast"], …]` |
| `kids`, `heads`, `dress` | | Highlights, warnings, a clothing note |
| `weather` | | `{ "from": 9, "to": 18 }` limits the hours. Add `ll` and `name` for a day trip; add `tz` and `"sea": true` at sea |
| `extraWeather` | | Another place that day: `[{ "label": "Leaving home", "name", "ll", "tz", "from", "to" }]` |

An option: `{ "level": 1–4, "title", "sum", "time", "steps": [{ "p": place_id, "by": mode, "t": what to do }] }`. Levels run from easiest to biggest. `by` is how you get **to** that stop: `walk`, `taxi`, `car`, `shuttle`, `bus`, `tram`, `metro`, `train`, `ferry`, `bike`, `lift`, `ship`.

## packing

`[{ "id", "name", "groups": [{ "h": heading, "note", "items": [{ "id", "t": text, "when", "why" }] }] }]`

`when` lists the weather that makes an item worth packing. Any one is enough: `coldBelow` and `warmAbove` (feels-like, always °F), `wetDays`, `windyDays` (at least this many).
