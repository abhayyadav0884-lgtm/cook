// Abhay's brain: sends the prompt to Claude (with web search) and streams the reply back as plain text.
import { allowed } from "./_shared.js";

const WEB_SEARCH = {
  type: "web_search_20250305",
  name: "web_search",
  max_uses: 2,
  user_location: { type: "approximate", country: "IN", timezone: "Asia/Kolkata" },
};

function callClaude(prompt, withSearch, signal) {
  const body = {
    model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
    max_tokens: 300,
    stream: true,
    messages: [{ role: "user", content: prompt }],
  };
  if (withSearch) body.tools = [WEB_SEARCH];
  return fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
}

export async function POST(request) {
  if (!allowed(request.headers.get("x-abhay-code") || "")) return new Response("Wrong access code", { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) return new Response("ANTHROPIC_API_KEY is not set", { status: 500 });

  let body = {};
  try { body = await request.json(); } catch {}
  const prompt = body.prompt;
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 14000) return new Response("Bad request", { status: 400 });

  // Web search is on unless WEB_SEARCH=off. If the account can't use it, fall back to a plain reply.
  const wantSearch = (process.env.WEB_SEARCH || "on") !== "off";
  let upstream = await callClaude(prompt, wantSearch, request.signal);
  if (wantSearch && upstream.status === 400) upstream = await callClaude(prompt, false, request.signal);
  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    return new Response("Claude API error: " + detail.slice(0, 300), { status: 502 });
  }

  // Turn Anthropic's server-sent events into a plain stream of the spoken text only.
  const enc = new TextEncoder(), dec = new TextDecoder();
  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstream.body.getReader();
      let buf = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const event = buf.slice(0, i); buf = buf.slice(i + 2);
            for (const line of event.split("\n")) {
              if (!line.startsWith("data:")) continue;
              try {
                const d = JSON.parse(line.slice(5));
                if (d.type === "content_block_delta" && d.delta?.type === "text_delta") controller.enqueue(enc.encode(d.delta.text));
              } catch {}
            }
          }
        }
      } catch {}
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
