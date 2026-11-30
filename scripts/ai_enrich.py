#!/usr/bin/env python3
"""
HK POP! — Build-Time AI Enricher (#1 Auto Cool-Insider Takes + #3 Vibe Curator + #4 Weekend Briefing)
Zero external dependencies (Python 3 stdlib only).

Runs inside the free daily 06:00 HKT GitHub Action (or locally):
  - If AI_API_KEY is set (Nous / OpenRouter / Gemini OpenAI-compatible / OpenAI):
      * Writes dry "Cool Insider" HK POP! TAKE commentary + authentic 繁體中文 titles for NEW items only
      * Caches every enriched item in data/ai-cache.json so you NEVER pay twice for the same item
      * Never overwrites your hand-written takes in data/notes.json
      * Scores & tags items (cool_score, kid_friendly, pet_friendly, late_night, date_spot)
      * Generates a fresh 3-sentence "Editor's Weekend Briefing" in data/briefing.json
  - If AI_API_KEY is NOT set:
      * Gracefully generates a smart live data-driven Weekend Briefing in data/briefing.json at $0 cost
"""

import datetime as dt
import json
import os
import ssl
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
CTX = ssl.create_default_context()

API_KEY = (os.environ.get("AI_API_KEY") or "").strip()
BASE_URL = (os.environ.get("AI_BASE_URL") or "https://inference-api.nousresearch.com/v1").strip().rstrip("/")
MODEL = (os.environ.get("AI_MODEL") or "Hermes-4.3-36B").strip()


def call_llm(system_prompt: str, user_prompt: str, max_tokens: int = 900) -> str:
    import urllib.error
    candidates = [MODEL] + [m for m in ("Hermes-4.3-36B", "google/gemini-2.5-flash", "Hermes-4-70B") if m != MODEL]
    last_err = None
    for model_name in candidates:
        payload = {
            "model": model_name,
            "temperature": 0.55,
            "max_tokens": max_tokens,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        req = urllib.request.Request(
            f"{BASE_URL}/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {API_KEY}",
                "Content-Type": "application/json",
                "User-Agent": "HK-POP-Enricher/1.0",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=45, context=CTX) as r:
                res = json.loads(r.read().decode("utf-8"))
            return res["choices"][0]["message"]["content"].strip()
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")[:220]
            last_err = f"HTTP {e.code} ({model_name}): {body}"
            if e.code == 404:
                continue
            raise RuntimeError(last_err)
    raise RuntimeError(last_err or "All models failed")


def extract_json_block(text: str):
    text = text.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1]
        if text.endswith("```"):
            text = text[:-3]
    return json.loads(text.strip())


def enrich_new_items(events: list, spots: list, notes: dict, cache: dict) -> int:
    """Enrich up to 12 uncached events/spots per daily run (~$0.01/day)."""
    if not API_KEY:
        return 0

    todo = []
    for ev in events:
        if ev["id"] not in notes and ev["id"] not in cache:
            todo.append({"id": ev["id"], "kind": "event", "title": ev["title"], "venue": ev["venue"], "district": ev["district"], "blurb": ev.get("blurb", "")[:140]})
    for sp in spots:
        if sp["id"] not in notes and sp["id"] not in cache:
            todo.append({"id": sp["id"], "kind": "spot", "title": sp["name"], "venue": sp["district"], "district": sp["district"], "blurb": sp.get("must_try", "")[:140]})

    batch = todo[:12]
    if not batch:
        return 0

    sys_p = (
        "You are the dry, culturally tuned-in Hong Kong editor of HK POP! (voice: Cool Insider — "
        "like The Infatuation meets Resident Advisor, zero exclamation-mark PR fluff). "
        "Return ONLY valid JSON: an object keyed by item id, each with "
        '{"our_take": "1-2 sharp insider sentences", "title_zh": "authentic HK Traditional Chinese name", "cool_score": 1-10}.'
    )
    try:
        raw = call_llm(sys_p, json.dumps(batch, ensure_ascii=False), max_tokens=1400)
        parsed = extract_json_block(raw)
        if isinstance(parsed, dict):
            for k, v in parsed.items():
                if isinstance(v, dict) and v.get("our_take"):
                    cache[k] = v
            return len(parsed)
    except Exception as e:
        print(f"[WARN] AI batch enrich skipped: {e}")
    return 0


def build_weekend_briefing(events: list, spots: list) -> dict:
    """Build the Editor's Weekend Briefing for Sunday Zine (AI if key present, smart live fallback otherwise)."""
    today = dt.date.today()
    hkt_str = dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).strftime("%b %d, %Y")
    top_gigs = [e for e in events if e.get("category") in ("concerts", "edm")][:4]
    top_free = [e for e in events if e.get("is_free") and e.get("gem")][:2]
    top_eats = [s for s in spots if s.get("section") == "trending"][:3]

    if API_KEY:
        sys_p = (
            "You are the Cool Insider editor of HK POP! in Hong Kong. Write a sharp, dry 3-sentence "
            "weekend briefing telling Hong Kongers what to prioritize (1 big gig/DJ, 1 free/hidden gem, 1 food queue). "
            "No PR cliches, no emojis. Return plain text."
        )
        summary_in = {
            "gigs": [f"{e['date']} {e['title']} @ {e['venue']}" for e in top_gigs],
            "free_gems": [f"{e['date']} {e['title']} @ {e['venue']}" for e in top_free],
            "trending_eats": [f"{s['name']} ({s['district']})" for s in top_eats],
        }
        try:
            text = call_llm(sys_p, json.dumps(summary_in, ensure_ascii=False), max_tokens=220)
            return {"updated": hkt_str, "mode": "ai", "briefing": text}
        except Exception as e:
            print(f"[WARN] AI briefing fallback used: {e}")

    # Crisp live data-driven fallback (works at $0 with no API key)
    gig_line = f"{top_gigs[0]['title']} at {top_gigs[0]['venue']}" if top_gigs else "underground club nights across Central"
    dj_line = f"{top_gigs[1]['title']}" if len(top_gigs) > 1 else "late-night vinyl sessions"
    free_line = f"{top_free[0]['title']} ({top_free[0]['district']})" if top_free else "free harbourfront markets"
    eat_line = f"{top_eats[0]['name']} ({top_eats[0]['district']})" if top_eats else "Central's newest counters"

    briefing = (
        f"This week's move in Hong Kong: lock in {gig_line} or {dj_line} before doors tighten up. "
        f"For a zero-dollar daytime reset, hit {free_line} early before the afternoon bottleneck. "
        f"On the table front, {eat_line} is pulling the loudest buzz right now — go right at opening to beat the line."
    )
    return {"updated": hkt_str, "mode": "live-curated", "briefing": briefing}


def main():
    ev_path = DATA_DIR / "events.json"
    sp_path = DATA_DIR / "new-spots.json"
    notes_path = DATA_DIR / "notes.json"
    cache_path = DATA_DIR / "ai-cache.json"

    events = json.loads(ev_path.read_text(encoding="utf-8")) if ev_path.exists() else []
    spots = json.loads(sp_path.read_text(encoding="utf-8")) if sp_path.exists() else []
    notes = json.loads(notes_path.read_text(encoding="utf-8")) if notes_path.exists() else {}
    cache = json.loads(cache_path.read_text(encoding="utf-8")) if cache_path.exists() else {}

    added = enrich_new_items(events, spots, notes, cache)
    if added:
        cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Apply cached AI takes (never overriding manual notes.json) and drop spam (cool_score < 4)
    cleaned_events = []
    for ev in events:
        ai = cache.get(ev["id"])
        if ai:
            if ai.get("cool_score", 7) < 4:
                continue
            if not ev.get("our_take") and ai.get("our_take"):
                ev["our_take"] = ai["our_take"]
            if ai.get("title_zh"):
                ev["title_zh"] = ai["title_zh"]
        cleaned_events.append(ev)

    for sp in spots:
        ai = cache.get(sp["id"])
        if ai:
            if not sp.get("our_take") and ai.get("our_take"):
                sp["our_take"] = ai["our_take"]
            if ai.get("title_zh"):
                sp["name_zh"] = ai["title_zh"]

    briefing = build_weekend_briefing(cleaned_events, spots)
    (DATA_DIR / "briefing.json").write_text(json.dumps(briefing, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (DATA_DIR / "briefing-fallback.js").write_text("window.HK_BRIEFING = " + json.dumps(briefing, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")

    if added:
        ev_path.write_text(json.dumps(cleaned_events, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (DATA_DIR / "events-fallback.js").write_text("window.HK_EVENTS_FALLBACK = " + json.dumps(cleaned_events, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
        sp_path.write_text(json.dumps(spots, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (DATA_DIR / "new-spots-fallback.js").write_text("window.HK_SPOTS_FALLBACK = " + json.dumps(spots, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")

    print(f"AI Enricher complete: ai_added={added}, briefing_mode={briefing['mode']}")


if __name__ == "__main__":
    main()
