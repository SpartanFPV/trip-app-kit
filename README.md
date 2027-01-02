# Trip App Kit

A private, phone-first web app for one trip: yours. Point your coding agent at this repository, answer its questions, and it builds a version around your dates, your people and your budget. You host it yourself, behind a passphrase. There are no accounts and no API keys, and it runs on free tiers.

| Map with your own walk | Places to eat by price | Official safety information |
|---|---|---|
| <img src="docs/screens/map.jpg" width="240" alt="Phone map of Porto with four chosen stops numbered in blue and a Google Maps button"> | <img src="docs/screens/food.jpg" width="240" alt="Restaurant cards with price tiers and a Highly recommended badge"> | <img src="docs/screens/safety.jpg" width="240" alt="Safety card with the State Department level, emergency number and embassy contacts"> |

## Build yours: copy, paste, answer questions

You don't need to code or have a GitHub account. On a computer, open Claude Code (or another agent that can run commands) in a new, empty folder. Then click the **copy button** in the top-right corner of this box and paste it in:

```text
Build me my own custom travel app for my trip, and put it online so I can use it on my
phone. Use this framework as the starting point: https://github.com/SpartanFPV/trip-app-kit

I'm not technical. Use plain language, do the technical work yourself, and give me one step
at a time when you need me. Explain what I'll see before I see it. If something fails, fix
it yourself before asking me.

SET UP
1. Check whether this computer has Git, Node.js 22 or newer, and Python 3.9 or newer. If
    something is missing, tell me what it is and why, then install it from its official
    source once I say yes. Python is only for the drawn street map, so carry on without it
    if it's a problem.
2. Download the kit into a new folder called my-trip-app in my home folder, not in a synced
    folder like iCloud, OneDrive or Dropbox. Tell me where it is.
3. Right away, run "git remote remove origin" in that folder. My trip must never be
    connected to the public project. I may not have a GitHub account and don't need one.
    Keeping my copy only on this computer meets the kit's private-repository rule. Never put
    my trip anywhere public.
4. Read AGENTS.md and the files in docs, and follow them from start to finish.

PLAN MY TRIP
5. Interview me first using the kit's question list. Ask 4 or 5 questions at a time and
    suggest an answer for each, so I can just say "yes" or "you pick". If I paste in
    bookings, use those instead of asking again.
6. Tell me the plan back in a few sentences and wait for my OK.
7. Do real research and check it: opening and closing days on my dates, places that have
    shut, restaurants in each price range, and embassy contacts from the embassy's own
    website. Never guess. Tell me what you couldn't confirm.

MAKE IT MINE
8. Give it my own name and wording. Keep all the standard features (weather, safety and
    embassy info, STEP, restaurants from $ to $$$$, packing, the phone map, and Google Maps
    walking routes) unless I ask you to remove one. Then ask what I'd like to add or change.
9. Run all the kit's checks and fix the problems. Look at every page yourself at phone size.
    Then open the preview for me and keep changing it until I say I'm happy.

PUT IT ONLINE
10. Use Cloudflare's free plan unless I say otherwise. Walk me through creating the account
    myself. Then have me open "Workers & Pages" in the Cloudflare dashboard once, because
    that sets up my free web address. Change the app's name in wrangler.jsonc to something
    that doesn't reveal my trip.
11. Ask me before you publish. When I need to sign in to Cloudflare, start it and tell me
    what to click.
12. Never ask me to type a password or passphrase into this chat. When it's time to set
    mine, tell me how to open a terminal window and give me one exact line to paste that
    goes to my folder and runs the kit's passphrase command. Warn me that nothing shows on
    screen while I type.
13. Prove it's private: check that someone who isn't signed in gets a 401 and can't see
    anything.

FINISH
14. Give me my web address, how to add it to my phone's home screen, how to share it with
    the people traveling with me, what I still need to book and by when, and the link to
    enroll in STEP. Have everyone sign in on their own phone before we leave, and agree with
    me how changes will work while I'm away.
15. Tell me how to come back for changes, how to ask for updates to the kit, and help me make a private backup of my folder.

Never put passport numbers, card numbers, confirmation codes, door codes or medical details
in the app. Don't buy or book anything for me.

Start now with step 1.
```

It asks about your trip, builds the app, shows it to you, and puts it online when you say so. "Not sure, you pick" is a fine answer to any question.

**Only you should do three things:** create your free Cloudflare account, sign in to it, and choose your passphrase. Never type a password into the chat.

<details>
<summary><b>Rather keep your copy on GitHub?</b></summary>

Choose **Use this template → Create a new repository → Private**, open it in your agent, and say: "Read AGENTS.md and build this for my trip. Ask me the questions first."

**Do not fork it.** A fork of a public repository can never be made private, and your copy will hold your dates and hotel.
</details>

## Get updates later

Open your trip's folder in your agent and say:

```text
Check the original repo for any major updates or fixes:
https://github.com/SpartanFPV/trip-app-kit
Follow its docs/UPDATING.md. Tell me what's new before you change anything.
```

It compares your version with this one, explains what is new, and asks before it changes or publishes anything. Your trip and your own changes are kept. The version is at the top and foot of every page of the app, and [CHANGELOG.md](CHANGELOG.md) lists what changed.

## What every trip gets

- **Day plans** in up to four effort levels, so there is always a lighter version for a tired or rainy day.
- **Plans you can change on your phone.** Drag the stops into a new order and their times and temperatures update by themselves. Add a sight or restaurant from the map page, or take a stop out. Tap a stop to type in the real time.
- **Fixed times that are watched.** Mark when a coach leaves or a ticket starts, and the app warns you if a change to your plan would miss it.
- **Live weather**, hour by hour, with a confidence rating, what to wear, and when strong wind starts and stops. Until the forecast reaches your dates it shows the ten-year average.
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
- **Tells you when there is a newer version**, with a Reload button, so everyone sees the same plan.
- **Light, medium and dark** colors, or match the phone. Each person's choice is remembered on their device.
- **A private login**, with an optional passphrase per person.

It works for city breaks, multi-stop trips and cruises. The app it comes from has been used every day on a real trip, and what that taught us is in [version 1.3.0](CHANGELOG.md). Units, clock and words follow your settings.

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
| `npm run update-check` | Tells you if this kit has a newer version than your copy |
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
