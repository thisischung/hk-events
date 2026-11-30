#!/usr/bin/env python3
"""
HK POP! — $0/month Live Hong Kong Event & New Eats Fetcher + Curated Merger
Zero external dependencies (Python 3 stdlib only).

Sources:
  1. Resident Advisor GraphQL (area=71, Hong Kong) -> Real EDM, DJs & underground club nights
  2. HK Gov LCSD Open Data (events.xml + venues.xml) -> Real bilingual concerts, jazz, art & culture
  3. Foodie HK & Sassy HK WordPress RSS -> Real monthly dining openings, pop-ups & bar reviews
  4. data/curated.json -> Your hand-picked hidden gems & major festivals (never overwritten)

Outputs:
  - data/events.json + data/events-fallback.js
  - data/new-spots.json + data/new-spots-fallback.js
"""

import datetime as dt
import html
import json
import os
import re
import ssl
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

CTX = ssl.create_default_context()
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
}

# Known HK district coords & MTR hints for geocoding scraped venues
DISTRICT_GEO = {
    "Central":           (22.2819, 114.1556, "Central / Sheung Wan MTR"),
    "Wan Chai":          (22.2775, 114.1731, "Wan Chai MTR"),
    "Causeway Bay":      (22.2802, 114.1850, "Causeway Bay MTR"),
    "West Kowloon":      (22.3010, 114.1580, "Kowloon / Austin MTR"),
    "TST & Yau Ma Tei":  (22.2980, 114.1722, "Tsim Sha Tsui / Jordan MTR"),
    "Sham Shui Po":      (22.3285, 114.1620, "Sham Shui Po MTR"),
    "Kowloon East":      (22.3160, 114.2150, "Kwun Tong / Kai Tak MTR"),
    "Sai Kung & NT":     (22.3750, 114.1900, "Sha Tin / Tsuen Wan MTR"),
    "Lantau & Islands":  (22.3190, 113.9420, "Tung Chung / Airport Express"),
    "Southern":          (22.2480, 114.1680, "Wong Chuk Hang / Ocean Park MTR"),
}

UNDERGROUND_VENUES = (
    "mihn", "宀", "social room", "oma", "quality goods", "terrible baby", "fringe",
    "wanch", "aftermath", "eaton", "parallel space", "oi!", "para site", "yuet tung",
    "salon 10", "acadana", "fayy", "shady acres", "duddell", "rooftop", "halo", "bamboo",
    "8055", "portal", "casual", "tides"
)

NOISE_KEYWORDS = (
    "student", "students'", "recital", "children", "kids", "storytelling",
    "library", "seminar", "workshop for elderly", "school", "kindergarten",
    "annual concert", "graduation", "webinar", "real estate", "crypto",
    "masterclass for beginners", "parent-child", "networking mixer", "business",
    "investment", "mba", "church", "bible", "career", "startup pitch", "b2b",
    "trivia", "social meetup", "charity", "cocktails + convo", "bar hop", "speed dating"
)


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = html.unescape(re.sub(r"<[^>]+>", " ", text))
    return re.sub(r"\s+", " ", text).strip()


def infer_district(text: str) -> str:
    t = text.lower()
    if any(k in t for k in ("central", "sheung wan", "soho", "lan kwai", "lkf", "hollywood", "wyndham", "connaught", "city hall", "tai kwun", "pmq", "fringe", "mid-levels", "admiralty")):
        return "Central"
    if any(k in t for k in ("wan chai", "wanchai", "happy valley", "starstreet", "queen's road east", "lockhart")):
        return "Wan Chai"
    if any(k in t for k in ("causeway bay", "tin hau", "fortress hill", "north point", "tai hang", "victoria park")):
        return "Causeway Bay"
    if any(k in t for k in ("west kowloon", "westk", "xiqu", "m+", "freespace", "wonderland", "elements")):
        return "West Kowloon"
    if any(k in t for k in ("tsim sha tsui", "tst", "cultural centre", "jordan", "yau ma tei", "mong kok", "hung hom", "coliseum", "rosewood", "k11", "eaton")):
        return "TST & Yau Ma Tei"
    if any(k in t for k in ("sham shui po", "tai nan", "cheung sha wan", "lai chi kok")):
        return "Sham Shui Po"
    if any(k in t for k in ("kwun tong", "kai tak", "kowloon bay", "ngau tau kok", "san po kong")):
        return "Kowloon East"
    if any(k in t for k in ("wong chuk hang", "aberdeen", "stanley", "repulse bay", "ap lei chau")):
        return "Southern"
    if any(k in t for k in ("lantau", "asiaworld", "cheung chau", "mui wo", "tung chung", "discovery bay")):
        return "Lantau & Islands"
    if any(k in t for k in ("sha tin", "tsuen wan", "sai kung", "tai po", "tuen mun", "yuen long", "kwai tsing", "north district")):
        return "Sai Kung & NT"
    return "Central"


def fetch_ra_hk(start_date: str, end_date: str) -> list:
    """Fetch real upcoming Hong Kong EDM / DJ / club events from Resident Advisor (area 71)."""
    query = {
        "operationName": "GET_EVENT_LISTINGS",
        "variables": {
            "filters": {
                "areas": {"eq": 71},
                "listingDate": {"gte": start_date, "lte": end_date}
            },
            "pageSize": 40,
            "page": 1
        },
        "query": """query GET_EVENT_LISTINGS($filters: FilterInputDtoInput, $pageSize: Int, $page: Int) {
          eventListings(filters: $filters, pageSize: $pageSize, page: $page) {
            totalResults
            data {
              listingDate
              event {
                id title date startTime endTime contentUrl interestedCount
                venue { name address }
                artists { name }
              }
            }
          }
        }"""
    }
    req = urllib.request.Request(
        "https://ra.co/graphql",
        data=json.dumps(query).encode("utf-8"),
        headers={**HEADERS, "Content-Type": "application/json", "Referer": "https://ra.co/events/hk/hongkong"}
    )
    events = []
    try:
        with urllib.request.urlopen(req, timeout=12, context=CTX) as r:
            payload = json.loads(r.read().decode("utf-8"))
        items = payload.get("data", {}).get("eventListings", {}).get("data") or []
        for row in items:
            ev = row.get("event") or {}
            title = clean_text(ev.get("title", ""))
            date_iso = (ev.get("date") or row.get("listingDate") or "")[:10]
            if not title or not date_iso:
                continue
            venue_obj = ev.get("venue") or {}
            venue_name = clean_text(venue_obj.get("name") or "Hong Kong Club / TBA")
            venue_addr = clean_text(venue_obj.get("address") or "")
            district = infer_district(f"{venue_name} {venue_addr} {title}")
            lat, lng, mtr = DISTRICT_GEO[district]

            st = (ev.get("startTime") or "")[11:16] or "22:00"
            et = (ev.get("endTime") or "")[11:16] or "04:00"
            artists = [a["name"] for a in (ev.get("artists") or []) if a.get("name")]
            blurb = f"Lineup: {', '.join(artists[:6])}." if artists else "Electronic music & DJ night listed on Resident Advisor Hong Kong."
            if venue_addr:
                blurb += f" Venue: {venue_addr}."

            is_underground = any(u in venue_name.lower() for u in UNDERGROUND_VENUES) or (ev.get("interestedCount") or 0) < 120
            content_url = ev.get("contentUrl") or ""
            url = f"https://ra.co{content_url}" if content_url.startswith("/") else "https://ra.co/events/hk/hongkong"

            events.append({
                "id": f"ra-{ev.get('id')}",
                "title": title,
                "title_zh": f"{venue_name} 電音派對",
                "category": "edm",
                "date": date_iso,
                "end_date": date_iso,
                "time": f"{st} – {et}",
                "venue": venue_name,
                "district": district,
                "mtr": mtr,
                "price": "See RA",
                "is_free": "free" in title.lower(),
                "gem": is_underground,
                "source": "Resident Advisor HK",
                "lat": round(lat + (hash(title) % 15 - 7) * 0.0005, 5),
                "lng": round(lng + (hash(venue_name) % 15 - 7) * 0.0005, 5),
                "blurb": blurb,
                "url": url
            })
    except Exception as e:
        print(f"[WARN] RA HK fetch failed: {e}")
    return events


def fetch_lcsd_hk(start_date: str, end_date: str, max_items: int = 22) -> list:
    """Fetch real upcoming bilingual concerts & arts from HK Gov LCSD Open Data."""
    venues = {}
    try:
        req_v = urllib.request.Request("https://www.lcsd.gov.hk/datagovhk/event/venues.xml", headers=HEADERS)
        with urllib.request.urlopen(req_v, timeout=12, context=CTX) as r:
            vroot = ET.fromstring(r.read().decode("utf-8", errors="ignore"))
        for v in vroot:
            vid = v.attrib.get("id")
            if vid:
                venues[vid] = {
                    "en": clean_text(v.findtext("venuee") or ""),
                    "zh": clean_text(v.findtext("venuec") or ""),
                    "lat": v.findtext("latitude") or "",
                    "lng": v.findtext("longitude") or ""
                }
    except Exception as e:
        print(f"[WARN] LCSD venues fetch failed: {e}")

    events = []
    try:
        req = urllib.request.Request("https://www.lcsd.gov.hk/datagovhk/event/events.xml", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=15, context=CTX) as r:
            root = ET.fromstring(r.read().decode("utf-8", errors="ignore"))

        seen_titles = set()
        for idx, node in enumerate(root):
            title_en = clean_text(node.findtext("titlee") or "").strip('"')
            title_zh = clean_text(node.findtext("titlec") or "")
            if not title_en or title_en.lower() in seen_titles:
                continue

            # Noise killer: drop school recitals, library talks, kids classes
            check_str = f"{title_en} {clean_text(node.findtext('presenterorge') or '')}".lower()
            if any(bad in check_str for bad in NOISE_KEYWORDS):
                continue

            # Parse first valid DD/MM/YYYY date from predateE
            predate = node.findtext("predateE") or ""
            m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})(?:[^0-9]*?(\d{2}:\d{2}))?", predate)
            if not m:
                continue
            d_day, d_mon, d_yr, d_time = int(m.group(1)), int(m.group(2)), int(m.group(3)), m.group(4) or "19:30"
            date_iso = f"{d_yr:04d}-{d_mon:02d}-{d_day:02d}"
            if not (start_date <= date_iso <= end_date):
                continue

            vinfo = venues.get(node.findtext("venueid") or "", {})
            venue_name = vinfo.get("en") or "Hong Kong Cultural Venue"
            # Skip remote public libraries
            if "library" in venue_name.lower() or "sports centre" in venue_name.lower():
                continue

            district = infer_district(venue_name)
            lat, lng, mtr = DISTRICT_GEO[district]
            try:
                if vinfo.get("lat") and vinfo.get("lng"):
                    lat, lng = float(vinfo["lat"]), float(vinfo["lng"])
            except ValueError:
                pass

            price_raw = clean_text(node.findtext("pricee") or "")
            is_free = (not price_raw) or ("free" in price_raw.lower())
            price_str = "Free" if is_free else (price_raw.split(",")[0][:24])

            cat_hint = f"{title_en} {clean_text(node.findtext('desce') or '')}".lower()
            if any(k in cat_hint for k in ("concert", "symphony", "philharmonic", "jazz", "orchestra", "music", "opera", "piano", "choir", "guitar")):
                category = "concerts"
            else:
                category = "art"

            # Prefer high-signal central/cultural venues & interesting small shows
            is_gem = is_free or any(k in cat_hint for k in ("jazz", "chamber", "indie", "film", "cinema", "contemporary", "experimental", "print"))
            desc = clean_text(node.findtext("desce") or "")
            blurb = (desc[:190] + "…") if len(desc) > 190 else (desc or f"Presented at {venue_name}. Official Hong Kong LCSD cultural listing.")
            url = clean_text(node.findtext("urle") or "") or clean_text(node.findtext("tagenturle") or "") or "https://www.urbtix.hk"

            seen_titles.add(title_en.lower())
            events.append({
                "id": f"lcsd-{date_iso}-{idx}",
                "title": title_en,
                "title_zh": title_zh or vinfo.get("zh") or venue_name,
                "category": category,
                "date": date_iso,
                "end_date": date_iso,
                "time": d_time,
                "venue": venue_name,
                "district": district,
                "mtr": mtr,
                "price": price_str,
                "is_free": is_free,
                "gem": is_gem,
                "source": "LCSD Open Data",
                "lat": lat,
                "lng": lng,
                "blurb": blurb,
                "url": url
            })
            if len(events) >= max_items:
                break
    except Exception as e:
        print(f"[WARN] LCSD events fetch failed: {e}")
    return events


def fetch_eventbrite_hk(start_date: str, end_date: str) -> list:
    """
    Fetch real indie DJ/EDM nights, underground livehouses (The Aftermath, The Wanch,
    Terrible Baby), and food/drink pop-ups from Eventbrite HK's embedded JSON.
    """
    eb_feeds = [
        ("nightlife", "https://www.eventbrite.hk/d/hong-kong--hong-kong/nightlife--events/"),
        ("music",     "https://www.eventbrite.hk/d/hong-kong--hong-kong/music--events/"),
        ("food",      "https://www.eventbrite.hk/d/hong-kong--hong-kong/food-and-drink--events/"),
    ]
    events = []
    seen_ids = set()

    for feed_kind, url in eb_feeds:
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=12, context=CTX) as r:
                body = r.read().decode("utf-8", errors="ignore")
            m = re.search(r"window\.__SERVER_DATA__\s*=\s*(\{.*?\});", body, re.S)
            if not m:
                continue
            sd = json.loads(m.group(1))
            results = sd.get("search_data", {}).get("events", {}).get("results") or []

            for ev in results:
                eid = str(ev.get("id") or "")
                if not eid or eid in seen_ids or ev.get("is_online_event"):
                    continue
                date_iso = (ev.get("start_date") or "")[:10]
                if not date_iso or not (start_date <= date_iso <= end_date):
                    continue

                title = clean_text(ev.get("name") or "")
                summary = clean_text(ev.get("summary") or "")
                check = f"{title} {summary}".lower()
                if not title or any(bad in check for bad in NOISE_KEYWORDS):
                    continue

                vobj = ev.get("primary_venue") or {}
                venue_name = clean_text(vobj.get("name") or "Hong Kong Venue")
                addr = vobj.get("address") or {}
                addr_str = clean_text(addr.get("localized_address_display") or "")
                district = infer_district(f"{venue_name} {addr_str} {title}")
                lat, lng, mtr = DISTRICT_GEO[district]
                try:
                    if addr.get("latitude") and addr.get("longitude"):
                        lat, lng = float(addr["latitude"]), float(addr["longitude"])
                except (ValueError, TypeError):
                    pass

                # Classify into EDM & DJs, Concerts, Food, or Nightlife
                edm_words = ("dj", "edm", "techno", "house", "rave", "afro", "amapiano", "dnb", "drum", "bass", "vinyl", "electronic", "boiler", "afterparty", "after party", "listening", "no lights", "club", "disco", "trance")
                if any(w in check for w in edm_words):
                    category = "edm"
                elif feed_kind == "food":
                    category = "food"
                elif feed_kind == "music" or any(w in check for w in ("live", "band", "concert", "jazz", "rock", "indie", "acoustic", "cabaret")):
                    category = "concerts"
                else:
                    category = "nightlife"

                st = (ev.get("start_time") or "20:00")[:5]
                et = (ev.get("end_time") or "")[:5]
                time_str = f"{st} – {et}" if et else st

                is_free = bool(ev.get("is_free")) or ("free" in title.lower())
                price_str = "Free" if is_free else "Tickets on EB"
                is_gem = (
                    any(u in venue_name.lower() for u in UNDERGROUND_VENUES)
                    or category in ("edm", "nightlife")
                    or any(k in check for k in ("vinyl", "listening", "underground", "indie", "pop-up", "tasting", "no lights"))
                )

                seen_ids.add(eid)
                events.append({
                    "id": f"eb-{eid}",
                    "title": title,
                    "title_zh": f"{venue_name} · {district}",
                    "category": category,
                    "date": date_iso,
                    "end_date": date_iso,
                    "time": time_str,
                    "venue": venue_name,
                    "district": district,
                    "mtr": mtr,
                    "price": price_str,
                    "is_free": is_free,
                    "gem": is_gem,
                    "source": "Eventbrite HK",
                    "lat": lat,
                    "lng": lng,
                    "blurb": summary or f"Hosted at {venue_name} ({district}).",
                    "url": ev.get("url") or url
                })
        except Exception as e:
            print(f"[WARN] Eventbrite {feed_kind} failed: {e}")
    return events


def fetch_hkclubbing_hk(start_date: str, end_date: str) -> list:
    """
    Fetch real touring concerts, indie livehouses (MOM Livehouse, Chamame, TIDES),
    AsiaWorld-Expo / WestK shows, and festivals from HKClubbing.com.
    """
    feeds = [
        ("concerts",  "https://www.hkclubbing.com/events/categoryevents/4-concerts-live-music.html"),
        ("concerts",  "https://www.hkclubbing.com/events/categoryevents/27-festival.html"),
        ("nightlife", "https://www.hkclubbing.com/events/categoryevents/1-general.html"),
    ]
    month_map = {
        "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
        "july": 7, "august": 8, "september": 9, "october": 10, "november": 11, "december": 12
    }
    events = []
    seen = set()

    for default_cat, url in feeds:
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=12, context=CTX) as r:
                body = r.read().decode("utf-8", errors="ignore")
            rows = body.split('<div class="eventRow">')[1:]
            for row in rows:
                m_title = re.search(r'<h4>\s*<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', row, re.S)
                m_date = re.search(r'<span class="m">([^<]+)</span>\s*<span class="d">(\d+).*?</span>\s*<span class="y">(\d{4})</span>', row, re.S)
                if not m_title or not m_date:
                    continue
                href = m_title.group(1).strip()
                title = clean_text(m_title.group(2))
                mon = month_map.get(m_date.group(1).strip().lower())
                if not mon or not title:
                    continue
                date_iso = f"{int(m_date.group(3)):04d}-{mon:02d}-{int(m_date.group(2)):02d}"
                if not (start_date <= date_iso <= end_date):
                    continue
                if (date_iso, title.lower()) in seen:
                    continue
                seen.add((date_iso, title.lower()))

                lis = re.findall(r'<span class="estitle">([^<]+)</span>.*?<span class="esdesc">(.*?)</span>', row, re.S)
                kv = {k.strip(): clean_text(v) for k, v in lis}
                venue = kv.get("Venue") or "Hong Kong Venue"
                district_raw = kv.get("District") or ""
                if "macau" in f"{venue} {district_raw} {title}".lower():
                    continue
                district = infer_district(f"{venue} {district_raw} {title}")
                lat, lng, mtr = DISTRICT_GEO[district]

                t_low = f"{title} {venue}".lower()
                if "livehouse" in t_low:
                    cat = "concerts"
                elif any(w in t_low for w in (
                    "dj", "edm", "techno", "house", "rave", "club", "afterparty", "afterflap",
                    "kraviz", "van dyk", "aly & fila", "mau p", "argy", "van doorn", "omri",
                    "beauz", "baddieland", "kinetro", "kt-bridge", "massano", "lost frequencies", "levi"
                )):
                    cat = "edm"
                else:
                    cat = default_cat

                is_indie = any(v in venue.lower() for v in ("mom livehouse", "chamame", "tides", "fringe", "aftermath", "wanch"))
                slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:36]
                full_url = f"https://www.hkclubbing.com{href}" if href.startswith("/") else href

                events.append({
                    "id": f"hkc-{date_iso}-{slug}",
                    "title": title,
                    "title_zh": f"{venue} · 現場演出",
                    "category": cat,
                    "date": date_iso,
                    "end_date": date_iso,
                    "time": "20:00",
                    "venue": venue,
                    "district": district,
                    "mtr": "Airport Express → AsiaWorld-Expo" if "asiaworld" in venue.lower() else mtr,
                    "price": "Tickets",
                    "is_free": False,
                    "gem": is_indie,
                    "source": "HKClubbing",
                    "lat": lat,
                    "lng": lng,
                    "blurb": f"Live show at {venue} ({district}). Listed via HKClubbing.",
                    "url": full_url
                })
        except Exception as e:
            print(f"[WARN] HKClubbing {url} failed: {e}")
    return events


def fetch_rss_new_eats(month_key: str) -> list:
    """
    Parse real individual Hong Kong restaurants & bars from Sassy HK's live
    'Best New Restaurants' and 'Best New Bars' pages into:
      - section='new'    (Fresh This Month)
      - section='missed' (In Case You Missed Them)
    """
    pages = [
        ("dining", "https://www.sassyhongkong.com/eat-drink-best-new-restaurants-hong-kong/"),
        ("bar",    "https://www.sassyhongkong.com/eat-drink-best-new-bars-happy-hour-hong-kong/"),
    ]
    spots = []
    seen_slugs = set()
    skip_chains = ("dairy queen", "mcdonald", "starbucks", "silk.")

    for page_kind, url in pages:
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=12, context=CTX) as r:
                body = r.read().decode("utf-8", errors="ignore")

            chunks = re.split(r"(<h[23][^>]*>.*?</h[23]>)", body, flags=re.S)
            current_section = "new"

            for i in range(1, len(chunks), 2):
                heading = clean_text(chunks[i])
                if not heading:
                    continue
                if any(stop in heading.lower() for stop in ("all you need to know", "straight to your inbox", "trending", "things to do in hong kong")):
                    break
                if "in case you missed" in heading.lower():
                    current_section = "missed"
                    continue
                if " — " not in heading and " – " not in heading:
                    continue

                parts = re.split(r"\s+[—–]\s+", heading, maxsplit=1)
                name = parts[0].strip()
                subtitle = parts[1].strip() if len(parts) > 1 else ""
                if any(bad in name.lower() for bad in skip_chains):
                    continue

                slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:32]
                if not slug or slug in seen_slugs or "bar-camillo" in slug:
                    continue
                seen_slugs.add(slug)

                prev_chunk = chunks[i - 1] if i > 0 else ""
                next_chunk = chunks[i + 1] if i + 1 < len(chunks) else ""
                prev_imgs = re.findall(r'(?:data-src|src)="(https://[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"', prev_chunk, re.I)
                prev_imgs = [u for u in prev_imgs if "gravatar" not in u and "logo" not in u.lower() and "team-sassy" not in u.lower()]
                img_url = prev_imgs[-1] if prev_imgs else ""
                if not img_url:
                    c_low = f"{name} {subtitle}".lower()
                    if "pizza" in c_low:
                        img_url = "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=900&q=80"
                    elif "bagel" in c_low:
                        img_url = "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80"
                    elif any(w in c_low for w in ("whisky", "bar", "cocktail", "rooftop", "aoao")):
                        img_url = "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=900&q=80"
                    elif any(w in c_low for w in ("cafe", "café", "coffee", "matcha")):
                        img_url = "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80"
                    else:
                        img_url = "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80"

                ps = [clean_text(p) for p in re.findall(r"<p[^>]*>(.*?)</p>", next_chunk, re.S)]
                ps = [p for p in ps if len(p) > 35 and not p.lower().startswith("read more")]
                blurb = ps[0] if ps else subtitle
                if len(blurb) > 155:
                    blurb = blurb[:152].rsplit(" ", 1)[0] + "…"

                combined = f"{name} {subtitle} {blurb}".lower()
                if page_kind == "bar" or any(k in combined for k in ("bar", "pub", "cocktail", "wine", "rooftop", "whisky", "martini", "aperitivo")):
                    spot_type = "bar"
                elif any(k in combined for k in ("café", "cafe", "coffee", "bagel", "bakery", "dough", "tofufa", "tea", "matcha")):
                    spot_type = "cafe"
                else:
                    spot_type = "dining"

                district = infer_district(f"{name} {subtitle} {blurb}")
                lat, lng, mtr = DISTRICT_GEO[district]
                price_tier = "$" if any(k in combined for k in ("bagel", "tofufa", "basehall", "café", "cafe", "matcha")) else ("$$$" if any(k in combined for k in ("rosewood", "mandarin", "ozone", "omakase", "dining room", "peak", "whisky")) else "$$")

                spots.append({
                    "id": f"sassy-{slug}",
                    "month": month_key,
                    "section": current_section,
                    "name": name,
                    "name_zh": f"{district} 新開推介" if current_section == "new" else f"{district} 必試遺珠",
                    "type": spot_type,
                    "cuisine": subtitle[:48] if subtitle else "Hong Kong Dining",
                    "price_tier": price_tier,
                    "district": district,
                    "mtr": mtr,
                    "must_try": blurb,
                    "gem": current_section == "missed" or any(k in combined for k in ("hidden", "cult", "nagoya", "sai ying pun", "sheung wan", "guizhou", "dead poets", "mercury")),
                    "source": "Sassy HK",
                    "image": img_url,
                    "lat": round(lat + (hash(name) % 15 - 7) * 0.0005, 5),
                    "lng": round(lng + (hash(district) % 15 - 7) * 0.0005, 5),
                    "url": url
                })
        except Exception as e:
            print(f"[WARN] Sassy {page_kind} parse failed: {e}")
    return spots


def scan_hk_viral_mentions() -> list:
    """
    Pull live viral/queue Hong Kong food headlines from Google News HK (zh-HK)
    to log rising restaurant buzz in data/trend-history.json ($0/month).
    """
    import urllib.parse
    q = urllib.parse.quote("香港 餐廳 排隊 OR 爆紅 OR 人氣 when:14d")
    url = f"https://news.google.com/rss/search?q={q}&hl=zh-HK&gl=HK&ceid=HK:zh-Hant"
    hits = []
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=10, context=CTX) as r:
            rss = ET.fromstring(r.read())
        for it in rss.findall(".//item")[:15]:
            hits.append({
                "title": clean_text(it.findtext("title") or ""),
                "link": clean_text(it.findtext("link") or ""),
                "pubDate": clean_text(it.findtext("pubDate") or "")
            })
    except Exception as e:
        print(f"[WARN] Viral food radar fetch failed: {e}")
    return hits


def main():
    today = dt.date.today()
    # Target window: current month + next month (handles Nov 30 -> Dec 2026 & Jan 2027)
    start_date = today.isoformat()
    end_date = (today + dt.timedelta(days=62)).isoformat()
    next_month = (today.replace(day=1) + dt.timedelta(days=32)).strftime("%Y-%m")

    curated_path = DATA_DIR / "curated.json"
    curated = json.loads(curated_path.read_text(encoding="utf-8")) if curated_path.exists() else {"events": [], "spots": []}
    notes_path = DATA_DIR / "notes.json"
    notes = json.loads(notes_path.read_text(encoding="utf-8")) if notes_path.exists() else {}

    print(f"Fetching live HK data for {start_date} .. {end_date} ...")
    prev_events = json.loads((DATA_DIR / "events.json").read_text(encoding="utf-8")) if (DATA_DIR / "events.json").exists() else []

    ra_events = fetch_ra_hk(start_date, end_date)
    hkc_events = fetch_hkclubbing_hk(start_date, end_date)
    eb_events = fetch_eventbrite_hk(start_date, end_date)
    lcsd_events = fetch_lcsd_hk(start_date, end_date, max_items=18)
    rss_spots = fetch_rss_new_eats(next_month)

    # Resilience guard: if a live source has a transient timeout (0 results), keep its previous items
    if not hkc_events:
        hkc_events = [e for e in prev_events if e.get("source") == "HKClubbing" and start_date <= e.get("date", "") <= end_date]
    if not ra_events:
        ra_events = [e for e in prev_events if e.get("source") == "Resident Advisor HK" and start_date <= e.get("date", "") <= end_date]
    if not eb_events:
        eb_events = [e for e in prev_events if e.get("source") == "Eventbrite HK" and start_date <= e.get("date", "") <= end_date]

    # Auto-tag kid_friendly, pet_friendly & HK utility tags (indoor, cash_only, booking)
    def tag_flags(item, is_spot=False):
        txt = f"{item.get('title', item.get('name', ''))} {item.get('venue', '')} {item.get('district', '')} {item.get('blurb', item.get('must_try', ''))} {item.get('cuisine', '')}".lower()
        is_night = item.get("category") in ("edm", "nightlife") or item.get("type") == "bar"
        if "kid_friendly" not in item:
            item["kid_friendly"] = (not is_night) and any(k in txt for k in (
                "park", "lawn", "market", "carnival", "family", "kids", "museum", "courtyard",
                "mills", "stanley", "peak", "pizza", "bagel", "noodle", "tofufa", "bakery",
                "dim sum", "cafe", "café", "hotpot", "sushi", "dance", "ping pong", "oil street"
            ))
        if "pet_friendly" not in item:
            item["pet_friendly"] = (not is_night) and any(k in txt for k in (
                "pet", "dog", "lawn", "west kowloon", "art park", "stanley", "mills", "pmq",
                "sai kung", "tai nan", "lee tung", "terrace", "courtyard", "rooftop", "waterfront",
                "outdoor", "alley", "peel", "sai ying pun"
            ))
        if "indoor" not in item:
            outdoor_words = ("lawn", "harbourfront", "park", "waterfront", "promenade", "rooftop", "terrace", "courtyard", "alley", "street", "stanley plaza")
            item["indoor"] = not any(w in txt for w in outdoor_words)
        if "cash_only" not in item:
            item["cash_only"] = any(w in txt for w in ("bing kee", "sun hing", "dai pai dong", "cash-only", "cash only"))
        if "booking" not in item:
            if any(w in txt for w in ("tamaki", "camillo", "kuro", "rosewood", "dining room", "omakase", "bistro", "clockenflap", "coliseum")):
                item["booking"] = "Book Ahead"
            elif is_spot or item.get("is_free"):
                item["booking"] = "Walk-In OK"
        if is_spot:
            if "under_100" not in item:
                item["under_100"] = item.get("price_tier") == "$" or any(w in txt for w in ("bagel", "tofufa", "noodle", "dim sum", "dai pai dong", "toast", "focaccia", "tea"))
            if "late_night" not in item:
                item["late_night"] = item.get("type") == "bar" or any(w in txt for w in ("3am", "late-night", "yakitori", "dai pai dong", "pub", "hotpot", "supper", "whisky", "cocktail"))
            if "solo_counter" not in item:
                item["solo_counter"] = any(w in txt for w in ("counter", "noodle", "bagel", "tofufa", "coffee", "cafe", "café", "sushi", "basehall", "bar", "toast", "matcha"))
            if "date_spot" not in item:
                item["date_spot"] = item.get("type") == "bar" or any(w in txt for w in ("wine", "bistro", "rooftop", "pizza", "italian", "cocktail", "whisky", "dining room", "aperitivo"))
            if "hours" not in item:
                if "sun hing" in txt:
                    item["hours"] = "03:00–16:00"
                elif "bing kee" in txt:
                    item["hours"] = "07:00–15:30"
                elif item.get("type") == "bar":
                    item["hours"] = "17:00–02:00"
                    item["happy_hour"] = "17:00–20:00"
                elif item.get("type") == "cafe":
                    item["hours"] = "08:30–18:30"
                elif item.get("late_night"):
                    item["hours"] = "17:30–01:00"
                else:
                    item["hours"] = "12:00–22:30"
        return item

    # Merge curated (priority) + live scraped events, deduping by normalized title + date
    merged_events = []
    seen_ev = set()
    for ev in curated.get("events", []) + hkc_events + ra_events + eb_events + lcsd_events:
        key = (ev["date"], re.sub(r"[^a-z0-9]", "", ev["title"].lower())[:28])
        if key in seen_ev:
            continue
        seen_ev.add(key)
        if ev["id"] in notes:
            ev["our_take"] = notes[ev["id"]]
        merged_events.append(tag_flags(ev, is_spot=False))
    merged_events.sort(key=lambda x: (x["date"], x.get("time", "")))

    # Merge curated spots + live RSS dining openings, attaching editorial notes
    merged_spots = []
    for sp in list(curated.get("spots", [])) + rss_spots:
        if sp["id"] in notes:
            sp["our_take"] = notes[sp["id"]]
        merged_spots.append(tag_flags(sp, is_spot=True))

    # Write canonical JSON + file:// JS fallbacks
    (DATA_DIR / "events.json").write_text(json.dumps(merged_events, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (DATA_DIR / "events-fallback.js").write_text("window.HK_EVENTS_FALLBACK = " + json.dumps(merged_events, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")

    (DATA_DIR / "new-spots.json").write_text(json.dumps(merged_spots, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (DATA_DIR / "new-spots-fallback.js").write_text("window.HK_SPOTS_FALLBACK = " + json.dumps(merged_spots, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")

    # Write lightweight sync metadata for live freshness badge
    hkt_now = dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).strftime("%b %d · %H:%M HKT")
    meta_obj = {
        "updated_hkt": hkt_now,
        "events_count": len(merged_events),
        "spots_count": len(merged_spots)
    }
    (DATA_DIR / "meta.json").write_text(json.dumps(meta_obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Log live HK viral food radar snapshot to data/trend-history.json
    viral_hits = scan_hk_viral_mentions()
    trend_path = DATA_DIR / "trend-history.json"
    trend_log = json.loads(trend_path.read_text(encoding="utf-8")) if trend_path.exists() else {}
    trend_log[today.isoformat()] = viral_hits
    # Keep last 30 days of snapshots
    for old_k in sorted(trend_log.keys())[:-30]:
        del trend_log[old_k]
    trend_path.write_text(json.dumps(trend_log, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    edm_total = sum(1 for e in merged_events if e["category"] == "edm")
    gem_total = sum(1 for e in merged_events if e.get("gem"))
    print(f"DONE! Events: {len(merged_events)} total (Curated={len(curated.get('events', []))}, HKClubbing={len(hkc_events)}, RA_HK={len(ra_events)}, Eventbrite={len(eb_events)}, LCSD={len(lcsd_events)})")
    print(f"      -> EDM & DJs: {edm_total} | Hidden Gems: {gem_total}")
    print(f"DONE! New Eats: {len(merged_spots)} total (Curated={len(curated.get('spots', []))}, Live_Sassy={len(rss_spots)})")


if __name__ == "__main__":
    main()
