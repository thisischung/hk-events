# Grok Bot → HK POP! (`📌 My Radar`) Integration

Forward any Instagram restaurant link, Reel, or screenshot to your Grok bot → it POSTs to your live Cloudflare Worker → appears automatically on **https://thisischung.github.io/hk-events/** inside **`★ New Eats → 📌 My Radar`** in ~45 seconds!

---

## 1. One-Time Secrets on Cloudflare Worker (`hk-pop-ask`)

Open **https://dash.cloudflare.com/f490c56f0c2a1a38f4e0a69006e409f8/workers/services/view/hk-pop-ask/production/settings** → **Variables and Secrets** → add these two **Secrets**:

1. `RADAR_TOKEN`: any random secret password you invent (e.g. `hkpop-radar-2026-xyz`) — your Grok bot sends this in the `x-radar-token` header.
2. `GITHUB_TOKEN`: a GitHub Personal Access Token (Fine-grained token scoped ONLY to `thisischung/hk-events` with `Contents: Read and write` — create at https://github.com/settings/personal-access-tokens/new).

---

## 2. Endpoint for Your Grok Bot

- **Method & URL:** `POST https://hk-pop-ask.hkpop-thisischung.workers.dev/add-spot`
- **Headers:**
  - `Content-Type: application/json`
  - `x-radar-token: <YOUR_RADAR_TOKEN>`
- **JSON Body:**
```json
{
  "name": "Yakitori Torishiki",
  "name_zh": "鳥敷炭火燒鳥",
  "type": "dining",
  "cuisine": "Charcoal Yakitori",
  "price_tier": "$$",
  "district": "Causeway Bay",
  "mtr": "Causeway Bay Exit F1",
  "must_try": "Chicken oyster skewer + smoked egg rice",
  "our_take": "Spotted on IG — tiny 12-seat counter doing binchotan skewers till midnight.",
  "url": "https://www.instagram.com/p/EXAMPLE/",
  "date_spot": true,
  "late_night": true
}
```

Valid `district` values: `Central`, `Wan Chai`, `Causeway Bay`, `TST & Yau Ma Tei`, `West Kowloon`, `Sham Shui Po`, `Kennedy Town`, `Lantau & Islands`.

---

## 3. System Prompt / Tool Instruction for Your Grok Bot

> When the user sends a Hong Kong restaurant, café, or bar (Instagram link, screenshot, or note), extract `name`, `name_zh`, `type` (`dining`/`cafe`/`bar`), `cuisine`, `price_tier` (`$`/`$$`/`$$$`), `district`, `mtr`, `must_try`, `our_take` (dry Cool Insider 1-sentence take), and `url`, then POST it to `https://hk-pop-ask.hkpop-thisischung.workers.dev/add-spot` with header `x-radar-token: <YOUR_RADAR_TOKEN>` and reply with the returned `live_url`.

---

## 4. Quick Test Command (`curl`)

```bash
curl -X POST https://hk-pop-ask.hkpop-thisischung.workers.dev/add-spot \
  -H "Content-Type: application/json" \
  -H "x-radar-token: YOUR_RADAR_TOKEN" \
  -d '{"name":"Test Charcoal Ramen","district":"Central","cuisine":"Ramen","price_tier":"$$","must_try":"Black garlic tonkotsu","url":"https://www.instagram.com/"}'
```
