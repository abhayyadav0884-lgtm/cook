// Abhay's voice: turns one sentence into speech with ElevenLabs and streams the MP3 back.
import { allowed, VOICES, cleanKey } from "./_shared.js";

export async function GET(request) {
  const url = new URL(request.url);
  if (!allowed(url.searchParams.get("k") || "")) return new Response("Wrong access code", { status: 401 });
  if (!process.env.ELEVENLABS_API_KEY) return new Response("ELEVENLABS_API_KEY is not set", { status: 500 });

  const text = (url.searchParams.get("t") || "").replace(/\s+/g, " ").trim().slice(0, 400);
  if (!text) return new Response("No text", { status: 400 });
  const voices = VOICES();
  const who = url.searchParams.get("v") || "abhay";
  const voiceId = cleanKey(voices[who] || voices.abhay);
  if (!voiceId) return new Response("VOICE_ABHAY is not set", { status: 500 });
  const speed = Math.min(1.2, Math.max(0.7, parseFloat(url.searchParams.get("s")) || 1));

  const upstream = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_64`,
    {
      method: "POST",
      headers: { "xi-api-key": cleanKey(process.env.ELEVENLABS_API_KEY), "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({
        text,
        model_id: process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5",
        voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true, speed },
      }),
    }
  );
  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    return new Response("ElevenLabs error: " + detail.slice(0, 300), { status: 502 });
  }
  return new Response(upstream.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
}
