# Safety sources

The server reads these every hour and needs no keys. Each fails on its own: the page then says "could not be loaded" with a link, and uses the copy saved at build time if there is one.

| Source | What it adds | Set in `countries` |
|---|---|---|
| [State Department advisories](https://travel.state.gov/_res/rss/TAsTWs.xml) | Level 1 to 4 and why | `advisory`: the country's name exactly as in the feed |
| US embassy alerts (`https://pt.usembassy.gov/category/alert/feed/`) | Security, demonstration, strike and weather alerts from the last 60 days, for the whole country, along with routine messages such as holiday hours. STEP emails these | `embassyCode`: the first part of the embassy's address |
| [UK Foreign Office](https://www.gov.uk/foreign-travel-advice) | Its terrorism section for the country | `ukSlug`: the last part of the page's address |
| [DHS NTAS](https://www.dhs.gov/national-terrorism-advisory-system) | US national terrorism alerts and bulletins | automatic |
| [CDC travel notices](https://wwwnc.cdc.gov/travel/notices) | Health notices naming the country | automatic |

The page also links [Worldwide Caution](https://travel.state.gov/en/international-travel/travel-advisories/global-events/worldwide-caution.html) and [STEP enrollment](https://step.state.gov/).

## Filling in a country

1. **`advisory`**: open the feed and copy the name before " - Level". Watch for "The Bahamas", or "Mexico Travel Advisory" (use "Mexico").
2. **`embassyCode`**: find the embassy on [usembassy.gov](https://www.usembassy.gov/). Most codes are the country's internet ending, but the United Kingdom is `uk`. Some countries share an embassy: use the one that covers yours.
3. **`ukSlug`**: open the country on gov.uk and copy the end of the address.
4. Use `null` only when the source really does not cover the place, such as `advisory` and `embassyCode` for the United States on a US passport.
5. Run `npm run build`. It names any source it could not read. A wrong name here looks the same as an outage, so check the spelling first.

## Embassies and consulates

List the embassy, plus any consulate closer to a place on the route. Consulates nowhere near it can be left out. The page shows the nearest one in the same country, by distance. Set `post` on an area if a different one is right.

Take each address, phone, after-hours number and email from the **embassy's own contact page**, and put that page in `url` and today's date in `checked`. Do not use directory sites. Embassy pages often refuse scripts, so open them in a browser. The checker warns when `checked` is more than 90 days before departure; read the page again then.

If a country has no US embassy, list the one responsible for it and say so in `note`.

## Local emergency numbers

Take them from the embassy's contact page, the State Department's country page (which may refuse automated browsers), or the government itself. Some countries have separate numbers for police, ambulance and fire; list each.

## Other passports

Set `"passport"` to your country and fill `posts` with your own embassies. The advisories, embassy alerts and UK terrorism advice still show, because they are useful to anyone, but your own government's advice comes first: add its link to `safety`.

## Limits

This is a reading aid. It does not replace STEP, your embassy, or rules from an employer or the military about foreign travel.
