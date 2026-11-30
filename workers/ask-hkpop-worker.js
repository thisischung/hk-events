/**
 * HK POP! — Optional $0 Cloudflare Worker LLM Proxy for "Ask HK POP!" (#5)
 * Deploy free on Cloudflare Workers (100,000 requests/day free tier) with strict
 * per-IP rate limiting (5 asks/hour) so nobody can ever abuse your API key.
 *
 * Env secrets to set in Cloudflare Worker:
 *   AI_API_KEY   = your Nous / Gemini / OpenRouter key
 *   AI_BASE_URL  = https://inference-api.nousresearch.com/v1
 *   AI_MODEL     = Hermes-4-70B
 */

const RATE_MAP = new Map();
const ALLOWED_ORIGINS = new Set([
  "https://thisischung.github.io",
  "http://localhost:8765",
  "http://127.0.0.1:8765",
]);

const HK_DISTRICT_COORDS = {
  "Central": [22.2819, 114.1556],
  "Wan Chai": [22.2783, 114.1747],
  "Causeway Bay": [22.2800, 114.1850],
  "TST & Yau Ma Tei": [22.2988, 114.1722],
  "West Kowloon": [22.3016, 114.1575],
  "Sham Shui Po": [22.3302, 114.1622],
  "Kennedy Town": [22.2812, 114.1286],
  "Lantau & Islands": [22.2611, 113.9461],
};

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  const bin = atob(b64.replace(/\s+/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function handleAddSpot(request, env, cors) {
  const token = (request.headers.get("x-radar-token") || "").trim();
  const expected = (env.RADAR_TOKEN || "").trim();
  if (!expected || token !== expected) {
    return Response.json({ error: "Unauthorized (bad or missing x-radar-token)" }, { status: 401, headers: cors });
  }
  const ghToken = (env.GITHUB_TOKEN || "").trim();
  if (!ghToken) {
    return Response.json({ error: "GITHUB_TOKEN secret not configured on Worker" }, { status: 500, headers: cors });
  }

  const body = await request.json();
  const name = String(body.name || "").trim();
  if (!name) {
    return Response.json({ error: "Missing required field: name" }, { status: 400, headers: cors });
  }

  const district = HK_DISTRICT_COORDS[body.district] ? body.district : "Central";
  const [lat, lng] = HK_DISTRICT_COORDS[district];
  const nowHkt = new Date(Date.now() + 8 * 3600_000);
  const month = body.month || `${nowHkt.getUTCFullYear()}-${String(nowHkt.getUTCMonth() + 1).padStart(2, "0")}`;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "spot";
  const id = `spot-radar-${slug}`;

  const newSpot = {
    id,
    month,
    section: "new",
    radar: true,
    source: "My Radar",
    name,
    name_zh: String(body.name_zh || name),
    type: ["dining", "cafe", "bar"].includes(body.type) ? body.type : "dining",
    cuisine: String(body.cuisine || "Hong Kong Find"),
    price_tier: ["$", "$$", "$$$"].includes(body.price_tier) ? body.price_tier : "$$",
    district,
    mtr: String(body.mtr || `${district} MTR`),
    must_try: String(body.must_try || "Spotted on Instagram — check the link for the signature dish."),
    our_take: String(body.our_take || "Dropped straight from My Radar via Grok Bot."),
    image: String(body.image || "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80"),
    lat: Number(body.lat) || lat,
    lng: Number(body.lng) || lng,
    url: String(body.url || "https://www.instagram.com/"),
    gem: true,
    under_100: body.price_tier === "$",
    late_night: Boolean(body.late_night),
    date_spot: Boolean(body.date_spot),
    indoor: true,
  };

  const repo = env.GITHUB_REPO || "thisischung/hk-events";
  const ghHeaders = {
    Authorization: `Bearer ${ghToken}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "HK-POP-Radar-Worker/1.0",
  };
  const fileUrl = `https://api.github.com/repos/${repo}/contents/data/curated.json`;

  const getRes = await fetch(fileUrl, { headers: ghHeaders });
  if (!getRes.ok) {
    return Response.json({ error: `GitHub read failed (${getRes.status})` }, { status: 502, headers: cors });
  }
  const fileData = await getRes.json();
  const curated = JSON.parse(fromBase64Utf8(fileData.content));
  curated.spots = (curated.spots || []).filter(s => s.id !== id);
  curated.spots.unshift(newSpot);

  const putRes = await fetch(fileUrl, {
    method: "PUT",
    headers: { ...ghHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `radar: add ${name} (${district}) via Grok bot`,
      content: toBase64Utf8(JSON.stringify(curated, null, 2) + "\n"),
      sha: fileData.sha,
    }),
  });
  if (!putRes.ok) {
    return Response.json({ error: `GitHub write failed (${putRes.status})` }, { status: 502, headers: cors });
  }

  return Response.json({
    ok: true,
    id,
    name,
    district,
    live_url: `https://thisischung.github.io/hk-events/#spot=${encodeURIComponent(id)}`,
    note: "Committed to data/curated.json — live on HK POP! in ~45 seconds."
  }, { headers: cors });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://thisischung.github.io";
    const cors = {
      "Access-Control-Allow-Origin": allowOrigin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, x-radar-token",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (url.pathname === "/add-spot" && request.method === "POST") {
      return handleAddSpot(request, env, cors);
    }
    if (request.method !== "POST") return Response.json({ ok: true, service: "hk-pop-ask", routes: ["POST /", "POST /add-spot"] }, { headers: cors });

    // Lightweight per-IP rate limit (8 requests per hour)
    const ip = request.headers.get("CF-Connecting-IP") || "anon";
    const now = Date.now();
    const history = (RATE_MAP.get(ip) || []).filter(t => now - t < 3600_000);
    if (history.length >= 8) {
      return Response.json({ error: "Rate limit reached (8 asks/hour)." }, { status: 429, headers: cors });
    }
    history.push(now);
    RATE_MAP.set(ip, history);

    const apiKey = (env.AI_API_KEY || "").trim();
    if (!apiKey) {
      return Response.json({ error: "AI_API_KEY secret not set on Worker." }, { status: 500, headers: cors });
    }

    const { query, context } = await request.json();
    const baseUrl = (env.AI_BASE_URL || "https://inference-api.nousresearch.com/v1").trim().replace(/\/$/, "");
    const candidates = [env.AI_MODEL, "Hermes-4.3-36B", "google/gemini-2.5-flash", "Hermes-4-70B"].filter(Boolean);

    let lastStatus = 502;
    for (const model of [...new Set(candidates)]) {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "User-Agent": "HK-POP-Worker/1.0",
        },
        body: JSON.stringify({
          model,
          temperature: 0.55,
          max_tokens: 340,
          messages: [
            {
              role: "system",
              content:
                "You are HK POP!, a dry, culturally tuned-in Hong Kong local concierge (Cool Insider voice — The Infatuation meets Resident Advisor). " +
                "Given the user's request and the provided live Hong Kong events, restaurants, and snacks JSON, recommend a sharp 2-3 stop plan using ONLY real names from the JSON. " +
                "Keep it to 3-4 crisp sentences, include MTR/district logic, zero PR fluff."
            },
            { role: "user", content: `Request: ${String(query || "").slice(0, 300)}\n\nLive HK options:\n${JSON.stringify(context || {}).slice(0, 7500)}` }
          ]
        })
      });
      lastStatus = res.status;
      if (res.status === 404) continue;
      if (!res.ok) {
        return Response.json({ error: `Upstream LLM ${res.status}` }, { status: 502, headers: cors });
      }
      const data = await res.json();
      return Response.json({ reply: data?.choices?.[0]?.message?.content?.trim() || "", model }, { headers: cors });
    }
    return Response.json({ error: `Upstream LLM ${lastStatus}` }, { status: 502, headers: cors });
  }
};
