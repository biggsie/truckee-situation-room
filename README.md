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
| National Weather Service | Reno forecast discussion, summarized |
| Radar | National Weather Service, loaded by the page itself |
| Traffic | Google, loaded by the page itself using the key saved on the iPad |

## Keys

| Key | Where it goes | What it does |
|---|---|---|
| Google Maps key | Board settings on the iPad (tap the clock) | Traffic maps |
| House address | Board settings on the iPad | Start and end of the drive |
| Claude API key | Board settings on the iPad | The Ask button |
| Claude API key | Repository secret `ANTHROPIC_API_KEY` | Writes the two forecast summaries |

This repository and page are public. Never commit a key or the house address.

## Changing things

`config.json` holds the lifts to hide, the road checkpoints and the weather grid square.
