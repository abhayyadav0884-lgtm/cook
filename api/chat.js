// Abhay's brain: streams a reply as plain text.
// Uses Claude if ANTHROPIC_API_KEY is set, otherwise Google Gemini (free key) if GEMINI_API_KEY is set.
// Both can search the web for fresh facts; if search isn't allowed on the key, it answers without it.
import { allowed } from "./_shared.js";

const enc = new TextEncoder();

// Read a server-sent-events stream and forward only the text pieces that pick() finds.
function relay(upstream, pick) {
  const dec = new TextDecoder();
  return new ReadableStream({
    async start(controller) {
      const reader = upstream.body.getReader();
      let buf = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true }).replace(/\r\n/g, "\n");
          let i;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const event = buf.slice(0, i); buf = buf.slice(i + 2);
            for (const line of event.split("\n")) {
              if (!line.startsWith("data:")) continue;
              try { const t = pick(JSON.parse(line.slice(5))); if (t) controller.enqueue(enc.encode(t)); } catch {}
            }
          }
        }
      } catch {}
      controller.close();
    },
  });
}

function claude(prompt, withSearch, signal) {
  const body = {
    model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
    max_tokens: 300,
    stream: true,
    messages: [{ role: "user", content: prompt }],
  };
  if (withSearch) body.tools = [{ type: "web_search_20250305", name: "web_search", max_uses: 2, user_location: { type: "approximate", country: "IN", timezone: "Asia/Kolkata" } }];
  return fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}
const claudeText = d => (d.type === "content_block_delta" && d.delta?.type === "text_delta" ? d.delta.text : "");

function gemini(prompt, withSearch, signal, pickModel, audio) {
  const model = pickModel || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const body = {
    contents: [{ role: "user", parts: audio ? [{ text: prompt }, { inline_data: { mime_type: audio.mime || "audio/wav", data: audio.data } }] : [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: 800, temperature: 0.9 },
  };
  if (withSearch) body.tools = [{ google_search: {} }];
  return fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":streamGenerateContent?alt=sse", {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}
const geminiText = d => (d.candidates?.[0]?.content?.parts || []).map(p => (p.thought ? "" : p.text || "")).join("");

export async function POST(request) {
  if (!allowed(request.headers.get("x-abhay-code") || "")) return new Response("Wrong access code", { status: 401 });
  const useClaude = !!process.env.ANTHROPIC_API_KEY, useGemini = !useClaude && !!process.env.GEMINI_API_KEY;
  if (!useClaude && !useGemini) return new Response("No AI key set: add GEMINI_API_KEY or ANTHROPIC_API_KEY", { status: 500 });

  let body = {};
  try { body = await request.json(); } catch {}
  const prompt = body.prompt;
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 14000) return new Response("Bad request", { status: 400 });

  // Optional voice clip (base64 WAV) for Gemini to listen to directly.
  const audio = body.audio && typeof body.audio.data === "string" && body.audio.data.length < 4000000 ? { data: body.audio.data, mime: String(body.audio.mime || "audio/wav").slice(0, 40) } : null;
  if (audio && useClaude) return new Response("Voice clips need the Gemini brain", { status: 400 });
  let call = useClaude ? claude : (p, s, sig) => gemini(p, s, sig, undefined, audio);
  const wantSearch = (process.env.WEB_SEARCH || "on") !== "off";
  let upstream = await call(prompt, wantSearch, request.signal);
  // Google retires model names: if the chosen one is gone, use the always-current alias.
  if (!useClaude && upstream.status === 404) {
    call = (p, s, sig) => gemini(p, s, sig, "gemini-flash-lite-latest", audio);
    upstream = await call(prompt, wantSearch, request.signal);
  }
  // Search not allowed or out of free search quota: answer without it.
  if (wantSearch && (upstream.status === 400 || upstream.status === 429 || upstream.status === 403)) upstream = await call(prompt, false, request.signal);
  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    return new Response("AI error: " + detail.slice(0, 300), { status: 502 });
  }
  return new Response(relay(upstream, useClaude ? claudeText : geminiText), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
