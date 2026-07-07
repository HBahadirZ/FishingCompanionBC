# BC Fishing Companion — Design Spec

## Overview

A **Progressive Web App (PWA)** — one URL, installable via "Add to Home Screen," works offline for the logbook. No accounts. No app stores.

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router)** | SSR for map SEO, API routes for backend, easy Vercel deploy |
| Styling | **Tailwind CSS + shadcn/ui** | Fast, consistent, mobile-first |
| Animation | **Framer Motion** | Spring physics, gesture support, shared layout transitions |
| Map | **Mapbox GL JS** | Vector tiles, smooth zoom/pan, offline tile caching |
| Local DB | **Dexie.js** (IndexedDB wrapper) | Logbook lives 100% in browser — no server needed |
| Backend | **Next.js API Routes** | Serverless, co-located, free on Vercel |
| Email | **Resend** | Simple API, generous free tier, great deliverability |
| Scheduler | **Vercel Cron Jobs** | Scrapes GoFishBC daily at no extra cost |
| Data | **BC Open Data + GoFishBC** | Fishable waters GeoJSON, regulations PDFs, stocking CSV |

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  Browser (PWA)                  │
│                                                 │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐ │
│  │   Map    │  │ Logbook  │  │  Notifications│ │
│  │ (Mapbox) │  │(IndexedDB│  │  (email form) │ │
│  └──────────┘  └──────────┘  └───────────────┘ │
└────────────────────┬────────────────────────────┘
                     │ API calls
┌────────────────────▼────────────────────────────┐
│              Next.js API Routes                 │
│                                                 │
│  POST /api/subscribe     ← save email+region    │
│  DELETE /api/unsubscribe ← token in email link  │
│  GET  /api/stocking      ← fresh stocking data  │
│  GET  /api/regulations   ← region regulations   │
└────────────────────┬────────────────────────────┘
                     │
         ┌───────────┴──────────────┐
         │                          │
┌────────▼────────┐      ┌──────────▼──────────┐
│  Vercel Cron    │      │    Resend (email)    │
│  Daily scrape   │      │  Stocking alerts     │
│  GoFishBC CSV   │      │  Unsubscribe tokens  │
└─────────────────┘      └─────────────────────┘
```

---

## Navigation

Bottom tab bar (mobile-first), 5 tabs:

```
┌─────────────────────────────────────────┐
│                                         │
│           [screen content]              │
│                                         │
├─────┬──────┬──────┬──────┬─────────────┤
│ Map │ Fish │ Log  │ Cond │   Alerts    │
│  🗺  │  🐟  │  📓  │  🌤  │     🔔      │
└─────┴──────┴──────┴──────┴─────────────┘
```

Tab transitions use **Framer Motion shared layout** with a sliding underline and a crossfade + slight vertical shift between screens.

---

## Screens

### 1. Map Tab (`/`)

**Purpose:** Explore fishable waters + regulations in one view.

**Map layers (toggleable chips at top):**
- `Fishable Waters` — lakes, ponds, rivers from BC Open Data GeoJSON
- `Stocking Activity` — heat/pin overlay from GoFishBC data
- `Regulation Zones` — colour-coded polygons (General, Special, No-kill, Closed)

**Interactions:**
- Tap a water body → **bottom sheet slides up** (Framer Motion spring) showing:
  - Water name, size, fish species present
  - Current regulation summary (season, limit, gear)
  - Last stocking event (species, count, date)
  - "Add to Logbook" shortcut button
- Long-press map → drop a pin with custom label (saved to logbook location)
- Pinch/zoom is smooth (Mapbox native)
- "Locate me" FAB in bottom-right

**Motion detail:** Bottom sheet uses `drag` prop with `dragConstraints` so users can flick it closed naturally.

---

### 2. Fish (Stocking) Tab (`/stocking`)

**Purpose:** Browse recent and upcoming stocking events.

**Layout:**
- Region filter chips at top (scroll horizontally)
- Stacked cards with **staggered Framer Motion entrance** (each card fades + slides up 20px with 40ms delay)
- Each card shows: lake name, region, species stocked, count, date
- Tap card → expands inline (layout animation) revealing directions + regulations link

**Data source:** Scraped from `gofishbc.com/stocked-fish/` and cached server-side, refreshed daily via Vercel Cron. Returned from `/api/stocking?region=X`.

---

### 3. Logbook Tab (`/logbook`)

**Purpose:** Personal offline fishing journal.

**No login. No sync. Purely IndexedDB.**

**Entry fields:**
- Date/time (defaults to now)
- Location (text + optional GPS coordinates from browser API)
- Water body (autocomplete from cached BC waters list)
- Species caught
- Count, size (cm), weight (g)
- Gear/method used
- Weather conditions (auto-filled from Open-Meteo API if location granted)
- Photo (stored as blob in IndexedDB)
- Notes

**List view:**
- Entries sorted by date, grouped by month
- Swipe left on entry → delete (with undo toast)
- Stats banner at top: total trips, total catch, top species

**Export:**
- "Export" button → generates and downloads a CSV or formatted PDF
- "Import" button → accepts previously exported JSON backup

**Motion:** New entry uses a **shared element transition** — the FAB morphs into the full form card.

---

### 4. Alerts Tab (`/alerts`)

**Purpose:** Subscribe to stocking notifications with just an email.

**Flow:**
1. User selects one or more BC regions (multi-select chip grid)
2. Optionally filters by species (rainbow trout, kokanee, etc.)
3. Enters email address
4. Taps "Notify Me" → POST to `/api/subscribe`
5. Confirmation message with animation (fish jumping)

**Backend:**
- Subscriptions stored in a simple Vercel KV store (key-value, no SQL needed): `email → { regions, species, token }`
- Every 24h, Vercel Cron scrapes GoFishBC stocking page, compares against last known state, finds new entries, matches against subscriber preferences, sends emails via Resend
- Each email contains an **unsubscribe link** with a signed token — no login required to unsubscribe

**Privacy:** Email is the only PII collected. Not shared. Stored only to send alerts.

---

## PWA / Mobile Config

**`manifest.json`:**
```json
{
  "name": "BC Fishing Companion",
  "short_name": "FishBC",
  "display": "standalone",
  "orientation": "portrait",
  "theme_color": "#0f4862",
  "background_color": "#f6f7fa",
  "icons": [...],
  "start_url": "/"
}
```

**Service Worker** (via `next-pwa`):
- Caches app shell + map tiles for offline use
- Logbook works 100% offline (IndexedDB)
- Map shows last cached tiles offline
- Stocking/regulations show stale data with "last updated" badge

**Install prompt:** On first visit, after 30s, a dismissible bottom banner says *"Add to your home screen for the best experience"* with the device's native install prompt.

---

## Motion Design System

All animations use **Framer Motion** with these conventions:

| Interaction | Animation |
|---|---|
| Page/tab switch | `x: ±20, opacity: 0→1`, 220ms ease-out |
| Bottom sheet open | `y: 100%→0`, spring `stiffness:400, damping:40` |
| Card list entrance | Stagger 40ms, `y: 20→0, opacity: 0→1` |
| FAB → form | Shared layout morph, 300ms |
| Button press | `scale: 0.96`, 100ms |
| Toast/snackbar | Slide up from bottom, auto-dismiss 3s |
| Loading state | Skeleton shimmer (CSS animation, no JS) |

Reduced motion: all animations respect `prefers-reduced-motion` — they fall back to `opacity` only.

---

## Data Sources

| Data | Source | Format | Update Frequency |
|---|---|---|---|
| Stocking events | [gofishbc.com/stocked-fish](https://www.gofishbc.com/stocked-fish/) | HTML scrape → JSON | Daily cron |
| Fishable waters | [BC Data Catalogue](https://catalogue.data.gov.bc.ca/) — `WHSE_BASEMAPPING.FWA_LAKES_POLY` etc. | GeoJSON | Static (yearly) |
| Fishing regulations | BC FFSBC PDF + regulations GeoJSON | GeoJSON + PDF links | Yearly |
| Map tiles | Mapbox free tier | Vector tiles | Live |
| Weather (logbook + conditions) | [Open-Meteo](https://open-meteo.com/) (free, no key) | JSON | On demand / 30 min cache |
| Tides | [Canadian Hydrographic Service](https://tides.gc.ca/) — DFO official BC stations | JSON | Daily cache |
| Solunar periods | Client-side SunCalc math | — | Computed locally |

---

## Deployment

```
git push → Vercel auto-deploys
```

- **Vercel free tier** handles: Next.js hosting, API routes, Cron jobs, KV storage (for subscriptions)
- **Mapbox free tier** — 50k map loads/month
- **Resend free tier** — 3k emails/month
- **Total monthly cost at low usage: $0**

Custom domain: point a domain at Vercel, get HTTPS automatically.

---

## Screen 5: Conditions Tab (`/conditions`)

**Purpose:** Tell the angler at a glance whether today (and the next 24 hours) is worth going fishing, and why.

---

### The Fishing Suitability Score

A composite **0–100 score** computed client-side from six weighted signals. Displayed as a large animated radial gauge at the top of the screen.

```
Score    Label       Gauge colour
80–100   Excellent   Green  (#22c55e)
60–79    Good        Teal   (#14b8a6)
40–59    Fair        Amber  (#f59e0b)
20–39    Poor        Orange (#f97316)
0–19     Stay Home   Red    (#ef4444)
```

**Score formula** (all factors normalised 0–100 before weighting):

| Factor | Weight | Best value | Worst value |
|---|---|---|---|
| Barometric pressure trend | 25% | Steady normal or rapid pre-storm drop | Sustained low / post-storm low |
| Tidal phase | 20% | Middle-third of incoming, first-third of outgoing | Slack at low tide |
| Cloud cover | 15% | 60–80% overcast | 0% (blazing sun) |
| Wind speed | 15% | 8–20 km/h onshore | > 35 km/h |
| Air/water temperature | 15% | 10–18 °C (BC trout/salmon sweet spot) | < 4 °C or > 24 °C |
| Solunar period | 10% | Active major period (moon overhead/underfoot) | No period |

> **Why these weights?**
> Barometric pressure has the strongest documented effect on fish swim-bladder behaviour — falling pressure triggers a brief feeding frenzy, sustained low pressure pushes fish deep. Tides drive baitfish movement ("Rule of Thirds" — middle third of incoming + first third of outgoing). Cloud cover suppresses light penetration, making fish bolder near the surface. Wind and temperature round out the picture. Solunar periods are included at a modest weight because peer-reviewed research (Springer Nature, 2023) found no significant correlation with catch rates — they are a useful *tiebreaker*, not a primary signal.

---

### Score sub-factor detail

**Barometric Pressure (25%)**
```
Trend             Score
Rising (post-front)   85   ← fish recovering, becoming active
Steady > 1013 hPa     80   ← stable high, good morning/evening
Rapidly falling       75   ← pre-storm feeding frenzy window
Slowly falling        50
Stable low            25   ← fish suspended deep, uninterested
Rapidly rising        40
```

**Tidal Phase (20%)** — coastal/tidal-river locations only; weight redistributed to pressure for inland lakes
```
Phase                              Score
Middle-third of incoming tide       100
First-third of outgoing tide         85
2–3 hrs before high tide             75
Slack at high                        55
Mid-ebb                              40
Slack at low                         20
```

**Cloud Cover (15%)**
```
60–80% overcast   100
80–100%            65   ← too dark, reduced visibility for casters
40–60%             80
20–40%             55
0–20% clear        30
```

**Wind (15%)**
```
8–20 km/h, onshore    100   ← creates ripple, pushes bait to shore
< 8 km/h calm          60   ← fish can see line; ok early AM
20–30 km/h             55
> 35 km/h               0
```

**Temperature (15%)**
```
10–18 °C    100   ← BC trout/salmon optimal
18–22 °C     70
7–10 °C      60
22–26 °C     35
< 4 °C        10
> 26 °C       10
```

**Solunar (10%)**
```
Active major period (moon overhead/underfoot)   100
Within 1 hr of major period                      70
Active minor period (moon on horizon)            60
No active period                                 30
```

---

### UI Layout

```
┌──────────────────────────────────────────────────┐
│  TODAY · Mon May 26 · Kelowna Region             │
│                                                  │
│         ╭──────────────────╮                     │
│         │    ████░░░░░░    │   72 / 100          │
│         │       GOOD       │                     │
│         ╰──────────────────╯                     │
│                                                  │
│  Best window today:  3 PM – 6 PM  (score: 88)   │
│                                                  │
├──────────────────────────────────────────────────┤
│  24-hr timeline (scrollable horizontal bar chart)│
│  [ 6am ][ 7am ][ 8am ]...[ 3pm ][ 4pm ]...      │
│   ▃▃      ▄▄      ▅▅         ██      ██           │
│                                                  │
├──────────────────────────────────────────────────┤
│  Factor cards (2-column grid)                    │
│  ┌────────────┐  ┌────────────┐                  │
│  │ Pressure ↗ │  │ Tide  ↑   │                  │
│  │ Rising     │  │ Incoming   │                  │
│  │   85/100   │  │   90/100  │                  │
│  └────────────┘  └────────────┘                  │
│  ┌────────────┐  ┌────────────┐                  │
│  │ Cloud  ⛅  │  │ Wind  💨  │                  │
│  │ 65% cover  │  │ 14 km/h NW │                  │
│  │   80/100   │  │   88/100  │                  │
│  └────────────┘  └────────────┘                  │
│  ┌────────────┐  ┌────────────┐                  │
│  │ Temp  🌡  │  │ Solunar 🌙 │                  │
│  │   14 °C    │  │ Major 2pm  │                  │
│  │   88/100   │  │   70/100  │                  │
│  └────────────┘  └────────────┘                  │
├──────────────────────────────────────────────────┤
│  Tide chart (SVG wave, 24hr)                     │
│  ___           ___                               │
│     \         /   \                              │
│      \_______/     \___                          │
│  6am        12pm        6pm                      │
├──────────────────────────────────────────────────┤
│  7-day outlook  (horizontal scroll)              │
│  Mon  Tue  Wed  Thu  Fri  Sat  Sun               │
│   72   45   88   91   60   55   70               │
└──────────────────────────────────────────────────┘
```

**Motion:**
- Radial gauge fills with a spring animation on mount (stiffness: 80, damping: 20)
- Score number counts up with a Framer Motion `useSpring`
- Factor cards stagger in (40ms delay each)
- 24-hr timeline bars animate up from zero height
- Tide wave chart draws as an SVG path animation on load

---

### Data APIs

| Data | Source | Cost |
|---|---|---|
| Weather (temp, wind, cloud, pressure, pressure trend) | **Open-Meteo** `/forecast` — `hourly=pressure_msl,temperature_2m,windspeed_10m,cloudcover,precipitation` | Free, no key |
| Tides | **Canadian Hydrographic Service** `tides.gc.ca` — official DFO tide tables for BC stations | Free, government |
| Solunar calculation | **Client-side math** — compute moon position from UTC time using the SunCalc algorithm (no API call needed) | Free |

Tides are fetched once per day and cached in `sessionStorage`. Weather is fetched on tab open and cached for 30 minutes.

---

### Location context

- Uses the same map region the user has selected on the Map tab
- Falls back to browser geolocation if no region selected
- Tide data is only shown if the selected location is within 50 km of a CHS tide station (coastal or tidal river); inland lake users see the tidal factor card replaced with a "Freshwater — no tide factor" notice and the 20% weight redistributes to barometric pressure (+10%) and temperature (+10%)

---

## What's NOT in scope (intentional simplifications)

- No user accounts (logbook is device-local; export/import for backup)
- No real-time data (stocking updates once daily)
- No social/sharing features

---

## Summary

| Feature | Approach |
|---|---|
| Stocking alerts | Email only, token-based unsubscribe, no account |
| Regulations | Mapbox layer with colour-coded zones + tap for detail |
| Fishable waters | BC Open Data GeoJSON overlaid on map |
| Logbook | 100% local (IndexedDB), exportable |
| Conditions dashboard | Composite 0–100 suitability score from pressure, tides, cloud, wind, temp, solunar |
| Deployment | One `git push` to Vercel, free tier |
| Mobile | PWA with service worker, "Add to Home Screen" |
