# Amazon UK Trend Radar

A private dashboard for checking which products look popular in the UK, how long that interest has lasted, and whether a discount-store buy could still leave a profit on Amazon.co.uk.

It is built for sourcing from shops such as B&M, Home Bargains, Poundland, The Range and TK Maxx, then reselling on Amazon UK.

## What you see

- A phone-friendly radar of watched products: score, category, first seen, days trending, direction, and a small history line.
- Filters for category, status (new, rising, peaking, fading) and minimum days trending. Sort by score, growth or days trending.
- A product page with the history chart, source signals, an Amazon.co.uk search link, and a profit calculator.
- A seasonal strip for upcoming UK dates, including Leicester school holidays.
- A watchlist you can add to or remove from.

The calculator uses a 15% referral fee, a £2.70 FBA fee and the 75p Individual plan fee by default. You can switch on 20% VAT on those fees. The verdict asks for at least £3 profit and 30% ROI.

## How the daily refresh works

The app stores a daily snapshot in its database, so charts and "days trending" keep a history.

A refresh runs when:

- you open the radar and the last good update is more than 20 hours old
- you tap **Refresh now**
- the server's hourly check finds the data is stale

Because the published app is private, an outside scheduler cannot open it without signing in. Opening the app is what keeps the daily update moving.

If a live source fails, the last good numbers stay on screen with their updated time. The app does not invent replacement figures.

## Data sources

| Source | What it is used for | Needs a key? |
| --- | --- | --- |
| Google Trends UK trending RSS | Today's UK trending searches | No |
| Google Trends UK suggestions | Related keyword ideas | No |
| Google Trends UK interest over time | Search-interest history and rising related queries, region GB | No. The official Trends API is still alpha-only, so this uses the public Trends chart endpoints. Some networks block those endpoints. |
| Wikipedia pageviews | Real daily history when a watched keyword closely matches an article | No |
| Keepa API | Amazon.co.uk price and sales rank | Yes, optional |

The app does not scrape Amazon.co.uk. Amazon's Conditions of Use do not allow that.

Wikipedia pageviews are worldwide article reads, not UK Google searches. Some watchlist items use a related article when there is no exact page, and the product card says so. A few product names have no close article and no Google Trends chart yet; those cards stay blank rather than showing invented history. The product page names the article and the source used for the chart. Google Trends interest is preferred when that history is available. If Google blocks the interest chart from the server, the last saved chart stays visible and the UK trending feed keeps updating.

## Add a Keepa key

1. Create a Keepa account and copy the API key from the Keepa API page.
2. In Grok Build, open **Apps → App Secrets** and add a secret named `KEEPA_API_KEY`.
3. The next refresh will look up each keyword on Amazon UK through Keepa (domain 2) and store the top match's price and sales rank.

Until that key is added, the price box stays empty and you can still type a selling price into the calculator.

## Run locally

```bash
npm install
npm test
env -u DATABASE_URL npm run dev
```

Local data is stored in `.pglite/`. Do not commit that folder.

## Publish

The hosted app declares a Postgres database in `cursor-app.json`. The host sets `DATABASE_URL`. Never put that URL, or a Keepa key, in the repository.
