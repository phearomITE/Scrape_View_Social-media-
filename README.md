# SocialPulse — TikTok, Facebook & YouTube Views & Engagement Scraper Dashboard

A full-stack social media engagement tracker and scraper dashboard built on **Cloudflare Workers** + **Cloudflare D1 (SQLite)**.

- **Live Hosted URL**: https://socialpulse-scraper.phearomkhra.workers.dev
- **Repository**: https://github.com/phearomITE/Scrape_View_Social-media-

---

## Features

- **Multi-Platform Link Extraction**: Supports **TikTok**, **YouTube** (Videos & Shorts), and **Facebook** (Reels, Video Posts, `fb.watch`).
- **Cloudflare Edge Scraper**: Extracts public creator handles, captions, views, likes, comments, shares, and saves directly from public pages (with oEmbed/OpenGraph fallback and optional YouTube Data API v3 or external Apify/RapidAPI webhook).
- **Cloudflare D1 Persistence**: Every scraped link and historical refresh snapshot is stored in D1 (`tracked_posts` & `scrape_history`).
- **Executive KPI Analytics**: Real-time totals for Tracked Links (by platform), Combined Views, Total Engagements, and Average Engagement Rate `(Likes + Comments + Shares) / Views`.
- **Manual Metric Editor**: Edit any row's metrics directly in the UI and save to D1 (useful when a platform restricts private/login-walled posts).
- **12-Column Excel-Ready CSV Export**: Includes UTF-8 BOM so Khmer & Unicode captions open cleanly in Microsoft Excel:
  `Platform`, `Content Type`, `Creator`, `URL`, `Caption`, `Views`, `Likes`, `Comments`, `Shares`, `Saves`, `Engagement Rate (%)`, `Scraped At (ISO)`.

---

## Project Structure

```text
├── migrations/
│   └── 0001_init.sql          # Cloudflare D1 schema + sample seed records
├── public/
│   └── index.html             # Source HTML dashboard UI
├── scripts/
│   └── sync-ui.mjs            # Syncs public/index.html -> src/ui.js
├── src/
│   ├── index.js               # Cloudflare Worker HTTP router & REST API
│   ├── scraper.js             # Edge scrapers for YouTube, TikTok & Facebook
│   ├── db.js                  # Cloudflare D1 queries & CSV builder
│   └── ui.js                  # Bundled dashboard HTML served at GET /
├── tests/
│   └── scraper.test.mjs       # Unit tests (Node.js native test runner)
├── package.json
└── wrangler.jsonc             # Cloudflare Workers + D1 binding config
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Serves the SocialPulse Dashboard UI |
| `GET` | `/api/health` | Health check + D1 connection status |
| `GET` | `/api/posts` | List tracked posts (`?platform=`, `?q=`, `?sort=`) |
| `POST` | `/api/scrape` | Batch scrape `{ "urls": [...], "mode": "live" \| "demo" }` and upsert into D1 |
| `POST` | `/api/posts/:id/refresh` | Re-scrape a single tracked post and record view delta + history |
| `POST` | `/api/posts/refresh-all` | Re-scrape tracked posts in batch |
| `PATCH` | `/api/posts/:id` | Manually update metrics/metadata in D1 |
| `DELETE` | `/api/posts/:id` | Delete a tracked post and its history |
| `GET` | `/api/posts/:id/history` | Fetch historical scrape snapshots for a post |
| `GET` | `/api/export/csv` | Download filtered 12-column CSV report |

---

## Local Development & Deployment

```bash
# 1. Install Wrangler
npm install

# 2. Run unit tests
npm test

# 3. Sync UI after editing public/index.html
node scripts/sync-ui.mjs

# 4. Run local dev server with local D1
npm run db:migrate:local
npm run dev

# 5. Deploy to Cloudflare Workers
npm run db:migrate:remote
npm run deploy
```

### Optional: Official YouTube Data API v3 Key
For 100% guaranteed YouTube counts without HTML rate limits, you can optionally set a secret:

```bash
npx wrangler secret put YOUTUBE_API_KEY
```
