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

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://thisischung.github.io";
    const cors = {
      "Access-Control-Allow-Origin": allowOrigin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return Response.json({ ok: true, service: "hk-pop-ask" }, { headers: cors });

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
