# Ask relay (Cloudflare Worker)

Holds the Claude API key so the public board never contains it. It answers only
`https://biggsie.github.io`, only for the board's models, and caps each answer's length.

## Put it live

From this folder, signed in to your Cloudflare account:

```
npx wrangler deploy
npx wrangler secret put ANTHROPIC_API_KEY
```

The first command prints the Worker's address, like `https://truckee-ask.<your-subdomain>.workers.dev`.
Put that address in `config.json` under `"site": {"ask_url": "..."}` and push. Within 10 minutes
every device's Ask uses the relay, and no device needs a Claude key in Settings.

Anyone can copy the board's address into their own requests, so the allowed-origin check
stops other web pages, not determined scripts. The model and length limits keep any misuse
small; set a monthly spend limit on the key in the Claude Console too.
