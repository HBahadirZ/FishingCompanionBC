# BC Fishing Companion

Progressive Web App for BC anglers: interactive map, stocking events, fishing conditions score, offline logbook, and email alerts.

## Stack

- Next.js 16 (App Router), Tailwind CSS, Framer Motion
- Mapbox GL JS, Dexie (IndexedDB), Open-Meteo, CHS IWLS tides
- Upstash Redis (Vercel), Resend, Vercel Cron

## Setup

1. Copy `.env.example` to `.env.local` and fill in values:

   - `NEXT_PUBLIC_MAPBOX_TOKEN` — [Mapbox](https://account.mapbox.com/)
   - `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — Vercel → Storage → Upstash Redis
   - `RESEND_API_KEY` / `RESEND_FROM_EMAIL` — [Resend](https://resend.com/)
   - `CRON_SECRET` — random string for cron auth
   - `UNSUBSCRIBE_SIGNING_SECRET` — random string for email unsubscribe links
   - `NEXT_PUBLIC_APP_URL` — e.g. `https://your-app.vercel.app`

2. Install and build data:

   ```bash
   npm install
   npm run build:data
   ```

   For full province lake fetch (slow, large):

   ```bash
   set FULL_BC_FETCH=1
   npm run build:data
   ```

3. Run dev server:

   ```bash
   npm run dev
   ```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build:data` | Fetch BC waters, regulations sample, tide stations |
| `npm run build` | Data build + production Next.js build |
| `npm test` | Vitest (scoring engine) |

## Cron (stocking scrape)

Manual trigger:

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-app.vercel.app/api/cron/stocking
```

Vercel runs this daily at 14:00 UTC via `vercel.json`.

## PWA

Production builds register a Serwist service worker (`public/sw.js`). The app is installable via “Add to Home Screen”. Logbook works fully offline after first load.

## License

Data from BC Open Data and GoFishBC is subject to their respective terms. CHS tide API use requires acceptance of [CHS terms](https://www.chs-shc.gc.ca/).
