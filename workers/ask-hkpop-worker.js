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

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "https://thisischung.github.io",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: cors });

    // Lightweight per-IP rate limit (5 requests per hour)
    const ip = request.headers.get("CF-Connecting-IP") || "anon";
    const now = Date.now();
    const history = (RATE_MAP.get(ip) || []).filter(t => now - t < 3600_000);
    if (history.length >= 5) {
      return Response.json({ error: "Rate limit reached (5 asks/hour)." }, { status: 429, headers: cors });
    }
    history.push(now);
    RATE_MAP.set(ip, history);

    const { query, context } = await request.json();
    const res = await fetch(`${(env.AI_BASE_URL || "https://inference-api.nousresearch.com/v1").replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.AI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.AI_MODEL || "Hermes-4-70B",
        temperature: 0.5,
        max_tokens: 320,
        messages: [
          {
            role: "system",
            content: "You are HK POP!, a dry Cool Insider Hong Kong concierge. Pick 2-3 specific matches ONLY from the provided JSON list and explain why in 3 crisp sentences."
          },
          { role: "user", content: `Request: ${query}\n\nAvailable HK items:\n${JSON.stringify(context).slice(0, 6000)}` }
        ]
      })
    });
    const data = await res.json();
    return Response.json({ reply: data?.choices?.[0]?.message?.content || "" }, { headers: cors });
  }
};
