// Tells the app what is set up, without revealing any keys.
export function GET() {
  return Response.json(
    {
      needCode: !!process.env.ACCESS_CODE,
      chat: !!process.env.ANTHROPIC_API_KEY || !!process.env.GEMINI_API_KEY,
      brain: process.env.ANTHROPIC_API_KEY ? "Claude" : process.env.GEMINI_API_KEY ? "Gemini" : "",
      tts: (!!process.env.ELEVENLABS_API_KEY && !!process.env.VOICE_ABHAY) || !!process.env.GEMINI_API_KEY,
      // Safe hints only (never the key itself): helps spot a bad paste.
      elevenKeyCheck: (() => { const k = String(process.env.ELEVENLABS_API_KEY || "").replace(/\s+/g, "").replace(/^["']+|["']+$/g, ""); return { length: k.length, startsWith: k.slice(0, 3) }; })(),
    },
    { headers: { "cache-control": "no-store" } }
  );
}
