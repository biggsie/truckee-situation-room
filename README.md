# Truckee situation room

A one-page board for an iPad on the counter: traffic, chain control, I-80, lifts, radar,
forecast, avalanche danger and the written forecasts.

**Page:** https://biggsie.github.io/truckee-situation-room/

## How it updates

`.github/workflows/collect.yml` runs around the clock and refreshes `data/board.json` every
10 minutes. The page reloads that file every minute. If a source fails, its last reading stays
up and is marked with the time it was last checked.

| Box | Source |
|---|---|
| Lifts | Palisades Tahoe status, by way of the public log in `jacobschulman/ski-run-scraper` (every 15 minutes) |
| Daily forecast, current weather, alerts | National Weather Service, `api.weather.gov` |
| Highway 89 and I-80 | Caltrans chain control feed and written road conditions |
| Avalanche danger | Sierra Avalanche Center, `api.avalanche.org` |
| OpenSnow | Bryan Allegretto's daily post on the Palisades Tahoe blog, summarized with a link |
| Palisades notice | The Palisades operations blog, read by Claude whenever a post is added or rewritten, and again each morning. A notice shows above the lifts only when the resort announces a closure, a partial or delayed opening or an early close for today or later (Tahoe Donner view) |
| National Weather Service | Reno forecast discussion, summarized; tap for the full text |
| Radar | National Weather Service, loaded by the page itself |
| Traffic | Google, loaded by the page itself using the key saved on the iPad |

## Places

Tap the place name at top left to switch between **Tahoe Donner** (Palisades and Alpine) and
**Serene Lakes** (Sugar Bowl). The choice is in the address (`?loc=serene-lakes`), so a Home
Screen bookmark opens straight to it. Serene Lakes reads lifts and Old 40 from Sugar Bowl's
own conditions page, and its forecast and alerts from the NWS point for the beach club.

## Keys

| Key | Where it goes | What it does |
|---|---|---|
| Google Maps key | Repository secret `GOOGLE_MAPS_KEY` (copied into `data/site-config.json`, so it is public: restrict it to `https://biggsie.github.io/*` in Google Cloud) | Traffic maps |
| Claude API key | Cloudflare Worker secret, see `worker/README.md` | The Ask button |
| Claude API key | Repository secret `ANTHROPIC_API_KEY` | Writes the two forecast summaries |

A key typed into the board's settings on one device still works there and is used first.
This repository and page are public. Never commit the Claude key.

## Changing things

`config.json` holds the lifts to hide, the road checkpoints and the weather grid square.
