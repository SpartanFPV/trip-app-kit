# Trip App Kit

A private, phone-first web app for one trip: yours. Point your coding agent at this repository, answer its questions, and it builds a version around your dates, your people and your budget. You host it yourself, behind a passphrase. There are no accounts and no API keys, and it runs on free tiers.

| Map with your own walk | Places to eat by price | Official safety information |
|---|---|---|
| <img src="docs/screens/map.jpg" width="240" alt="Phone map of Porto with four chosen stops numbered in blue and a Google Maps button"> | <img src="docs/screens/food.jpg" width="240" alt="Restaurant cards with price tiers and a Highly recommended badge"> | <img src="docs/screens/safety.jpg" width="240" alt="Safety card with the State Department level, emergency number and embassy contacts"> |

## Build yours with an agent

1. On GitHub choose **Use this template → Create a new repository → Private**.
   **Do not fork it.** A fork of a public repository can never be made private, and your repository will hold your dates and hotel.
2. Open your new repository in Claude Code, Codex, Cursor or any agent that can run commands.
3. Say:

   > Read AGENTS.md and build this for my trip. Ask me the questions first.

It will ask who is going, where you are staying, what is booked, how far people can walk, what you eat and what you want to spend. Have your booking confirmations handy. You can skip any question.

**You do two things yourself:** choose the passphrase, in your own terminal, and sign in to your hosting account. An agent should never ask you for a password.

## What every trip gets

- **Day plans** in up to four effort levels, so there is always a lighter version for a tired or rainy day.
- **Live weather**, hour by hour, with a confidence rating and what to wear. Until the forecast reaches your dates it shows the ten-year average.
- **Where to eat** for breakfast, lunch, dinner and snacks, from **$ to $$$$**, with highly recommended picks, what to order, whether to book, diet filters, and a clear tag on anything closed that day.
- **Official safety information**, re-read every hour:
  - US State Department advisory level for each country
  - US embassy alerts, the same ones STEP members are emailed
  - UK Foreign Office terrorism advice
  - US National Terrorism Advisory System
  - CDC health notices
  - the nearest US embassy or consulate, with day and after-hours numbers
  - local emergency numbers, and a STEP panel with your trip details ready to copy
- **A phone map** with your location, a direction beam, satellite view and restaurant pins. Tap stops in any order and open the whole walk in **Google Maps**.
- **Packing lists** per person, checked against the forecast.
- **Light, medium and dark** colors, or match the phone. Each person's choice is remembered on their device.
- **A private login**, with an optional passphrase per person.

It works for city breaks, multi-stop trips and cruises. Units, clock and words follow your settings.

## Try the sample first

Needs [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run build
npm run local
```

Open the link it prints. You will see a made-up family's five days in Lisbon and Porto.

## Hosting

| | Cost | Good for |
|---|---|---|
| **Cloudflare Workers** | Free plan | Most people. An address that works anywhere. |
| **Docker or Node** on a server, NAS or Raspberry Pi | Your hardware | People who already run one. Needs HTTPS in front. |

Steps for both are in [docs/HOSTING.md](docs/HOSTING.md). Do not put a real trip on a plain static host such as GitHub Pages: there is no login there, and anyone could see when your home is empty.

## Commands

| Command | What it does |
|---|---|
| `npm run new` | Starts your trip file and question sheet in `trip/` |
| `npm run check` | Finds mistakes and gaps in your trip |
| `npm run geocheck` | Compares every place's coordinates with OpenStreetMap |
| `npm run map` | Draws the street map (needs Python 3.9 or newer) |
| `npm run build` | Builds the site |
| `npm run local` | Previews it on your computer |
| `npm run deploy` | Publishes to Cloudflare; refuses if your trip is in a public repository |

Without Python you can skip `npm run map`. You still get pins, the satellite view and Google Maps, but not the drawn streets.

## Good to know

- **It needs a connection.** Nothing is stored for offline use, so save tickets and passport photos separately.
- **What leaves your site:** the server asks the weather and safety services about places and countries, never about you. Drawing the map and checking coordinates sends place names and coordinates, your hotel's included, to OpenStreetMap services. The page loads fonts from Google, and satellite pictures from Esri when switched on. Tapping a directions button opens Google Maps.
- **Safety information is a summary.** The linked official pages are the authority. If a source cannot be read, the page says so; it never shows that as "all clear".
- **Restaurants close and prices change.** Your agent researches them once. Check anything you are relying on.

## Credits

Code under the [MIT License](LICENSE). Data and map sources are listed in [NOTICE.md](NOTICE.md).
