# HK POP! — Hong Kong Interactive Events Calendar

A Roy Lichtenstein pop-art comic-book events calendar for Hong Kong. Built to run **100% free ($0/month)** with zero paid services or build steps.

## Files
- `index.html` — Main app shell (Calendar, Strip List, and Leaflet HK Map views)
- `styles.css` — Pop-art Ben-Day halftone & comic-panel design system
- `app.js` — Filtering, search, `localStorage` bookmarks, Leaflet map pins, and `.ics` calendar export
- `data/events.json` — Canonical Hong Kong events dataset (ready for automated GitHub Actions scrapers)
- `data/events-fallback.js` — Auto-generated fallback so `index.html` also works if opened directly via `file://`

## Free $0/Month Deploy (Cloudflare Pages or GitHub Pages)
1. Push this folder to a GitHub repository.
2. Connect the repo in **Cloudflare Pages** (Framework preset: `None`, Build command: *(blank)*, Output directory: `/`) — or enable **GitHub Pages** on `main`.
3. Later, add a free GitHub Action on a daily `cron` schedule to scrape HK venues (WestK, Tai Kwun, PMQ, LCSD, Eventbrite) and commit fresh `data/events.json` updates automatically.
