#!/usr/bin/env python3
"""
HK POP! — Instagram Flyer Screenshot -> Curated Event Importer (#2)
Usage:
  AI_API_KEY=... python3 scripts/import_flyer.py /path/to/ig-story-flyer.jpg

Extracts title, title_zh, date, time, venue, district, category, price, and a
Cool Insider HK POP! TAKE from any Hong Kong IG flyer screenshot and appends it
straight to data/curated.json!
"""

import base64
import json
import mimetypes
import os
import re
import ssl
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CURATED_PATH = ROOT / "data" / "curated.json"
CTX = ssl.create_default_context()


def main():
    if len(sys.argv) < 2:
        print("Usage: AI_API_KEY=... python3 scripts/import_flyer.py <flyer-image-path>")
        sys.exit(1)

    img_path = Path(sys.argv[1]).expanduser().resolve()
    if not img_path.exists():
        print(f"File not found: {img_path}")
        sys.exit(1)

    api_key = os.environ.get("AI_API_KEY", "").strip()
    base_url = os.environ.get("AI_BASE_URL", "https://inference-api.nousresearch.com/v1").rstrip("/")
    model = os.environ.get("AI_VISION_MODEL", "google/gemini-2.5-flash")
    if not api_key:
        print("Set AI_API_KEY first (e.g. export AI_API_KEY=your_key).")
        sys.exit(1)

    mime = mimetypes.guess_type(str(img_path))[0] or "image/jpeg"
    b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")

    prompt = (
        "Extract this Hong Kong event flyer into ONLY valid JSON with keys: "
        "title, title_zh, category (one of: concerts, edm, food, markets, art, nightlife), "
        "date (YYYY-MM-DD), time (HH:MM - HH:MM), venue, district (e.g. Central, Wan Chai, TST & Yau Ma Tei, West Kowloon, Sham Shui Po, Causeway Bay), "
        "mtr, price, is_free (bool), blurb, our_take (1-2 dry Cool Insider sentences)."
    )
    payload = {
        "model": model,
        "temperature": 0.2,
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}}
            ]
        }]
    }
    req = urllib.request.Request(
        f"{base_url}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=45, context=CTX) as r:
        txt = json.loads(r.read().decode("utf-8"))["choices"][0]["message"]["content"].strip()

    if txt.startswith("```"):
        txt = txt.split("\n", 1)[1].rstrip("`").strip()
    ev = json.loads(txt)
    slug = re.sub(r"[^a-z0-9]+", "-", ev.get("title", "flyer").lower()).strip("-")[:32]
    ev["id"] = f"flyer-{ev.get('date', '2026-12-01')}-{slug}"
    ev["end_date"] = ev.get("date", "2026-12-01")
    ev["gem"] = True
    ev["source"] = "IG Flyer"
    ev.setdefault("lat", 22.2819)
    ev.setdefault("lng", 114.1556)
    ev.setdefault("url", "https://www.instagram.com")

    curated = json.loads(CURATED_PATH.read_text(encoding="utf-8"))
    curated.setdefault("events", []).append(ev)
    CURATED_PATH.write_text(json.dumps(curated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Added IG flyer event to data/curated.json: {ev['id']} ({ev['title']})")


if __name__ == "__main__":
    main()
