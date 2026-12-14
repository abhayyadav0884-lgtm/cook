// Abhay's voice: turns one sentence into speech.
// 1st choice: ElevenLabs (custom Abhay voice). If it fails or its credits run out,
// 2nd choice: Google Gemini text-to-speech, using the same GEMINI_API_KEY as the chat.
// If both fail, the app speaks with the device's own voice.
import { allowed, VOICES, cleanKey } from "./_shared.js";

// Gemini voice for each character (prebuilt Gemini voices).
const GEMINI_VOICES = { abhay: "Puck", dadi: "Sulafat", chotu: "Fenrir", prof: "Iapetus", laddoo: "Achird", didi: "Leda" };
const GEMINI_MODELS = () =>
  [process.env.GEMINI_TTS_MODEL, "gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"].filter(Boolean);

let elevenOffUntil = 0; // after "credits used up", skip ElevenLabs for a while so replies stay fast
let goodModel = null; // remember the Gemini model that worked

async function eleven(text, who, speed) {
  const key = cleanKey(process.env.ELEVENLABS_API_KEY);
  const voices = VOICES();
  const voiceId = cleanKey(voices[who] || voices.abhay);
  if (!key || !voiceId) return { ok: false, why: "ElevenLabs not set up" };
  if (Date.now() < elevenOffUntil) return { ok: false, why: "ElevenLabs credits used up" };
  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_64`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({
        text,
        model_id: process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5",
        voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true, speed },
      }),
    }
  );
  if (r.ok && r.body) return { ok: true, res: new Response(r.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store", "x-voice": "elevenlabs" } }) };
  const detail = await r.text().catch(() => "");
  if (/quota|credit|limit|payment/i.test(detail) || r.status === 401 || r.status === 402) elevenOffUntil = Date.now() + 30 * 60 * 1000;
  return { ok: false, why: "ElevenLabs: " + detail.slice(0, 200) };
}

// Wrap raw 16-bit PCM in a WAV header so every browser can play it.
function wav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function gemini(text, who, speed) {
  const key = cleanKey(process.env.GEMINI_API_KEY);
  if (!key) return { ok: false, why: "GEMINI_API_KEY not set" };
  const pace = speed > 1.05 ? "quickly and excitedly" : speed < 0.95 ? "slowly and warmly" : "cheerfully";
  const prompt = `Say ${pace}, like a playful young Indian chef talking to a child, with a warm Indian accent: ${text}`;
  const voiceName = process.env.GEMINI_VOICE && who === "abhay" ? process.env.GEMINI_VOICE : GEMINI_VOICES[who] || "Puck";
  const models = goodModel ? [goodModel, ...GEMINI_MODELS().filter((m) => m !== goodModel)] : GEMINI_MODELS();
  let last = "";
  for (const model of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } },
      }),
    });
    if (r.status === 404 || r.status === 400) { last = model + ": " + (await r.text().catch(() => "")).slice(0, 150); continue; }
    if (!r.ok) return { ok: false, why: "Gemini voice " + r.status + ": " + (await r.text().catch(() => "")).slice(0, 200) };
    const j = await r.json().catch(() => null);
    const part = j?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
    const data = part && (part.inlineData || part.inline_data);
    if (!data?.data) { last = model + ": no audio"; continue; }
    goodModel = model;
    const rate = parseInt((/rate=(\d+)/.exec(data.mimeType || data.mime_type || "") || [])[1]) || 24000;
    const body = wav(Buffer.from(data.data, "base64"), rate);
    return { ok: true, res: new Response(body, { headers: { "content-type": "audio/wav", "content-length": String(body.length), "cache-control": "no-store", "x-voice": "gemini" } }) };
  }
  return { ok: false, why: "Gemini voice: " + last };
}

export async function GET(request) {
  const url = new URL(request.url);
  if (!allowed(url.searchParams.get("k") || "")) return new Response("Wrong access code", { status: 401 });
  const text = (url.searchParams.get("t") || "").replace(/\s+/g, " ").trim().slice(0, 400);
  if (!text) return new Response("No text", { status: 400 });
  const who = url.searchParams.get("v") || "abhay";
  const speed = Math.min(1.2, Math.max(0.7, parseFloat(url.searchParams.get("s")) || 1));

  const a = await eleven(text, who, speed).catch((e) => ({ ok: false, why: "ElevenLabs: " + e.message }));
  if (a.ok) return a.res;
  const b = await gemini(text, who, speed).catch((e) => ({ ok: false, why: "Gemini voice: " + e.message }));
  if (b.ok) return b.res;
  return new Response(a.why + " | " + b.why, { status: 502 });
}
