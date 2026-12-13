// Tells the app what is set up, without revealing any keys.
export function GET() {
  return Response.json(
    {
      needCode: !!process.env.ACCESS_CODE,
      chat: !!process.env.ANTHROPIC_API_KEY,
      tts: !!process.env.ELEVENLABS_API_KEY && !!process.env.VOICE_ABHAY,
    },
    { headers: { "cache-control": "no-store" } }
  );
}
