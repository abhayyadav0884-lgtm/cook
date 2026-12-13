// Shared helpers for the serverless functions.
export function allowed(code) {
  const need = process.env.ACCESS_CODE;
  return !need || code === need;
}
export const VOICES = () => ({
  abhay: process.env.VOICE_ABHAY,
  dadi: process.env.VOICE_DADI,
  chotu: process.env.VOICE_CHOTU,
  prof: process.env.VOICE_PROF,
  laddoo: process.env.VOICE_LADDOO,
  didi: process.env.VOICE_DIDI,
});

// Clean a pasted key: drop spaces, line breaks and surrounding quotes.
export function cleanKey(v) {
  return String(v || "").replace(/\s+/g, "").replace(/^["']+|["']+$/g, "");
}
