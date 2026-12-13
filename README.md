# ABHAY – hosted version (Claude + ElevenLabs)

This is ABHAY running on your own website, so it can use:

- **ElevenLabs** for Abhay's voice: human-sounding, about 0.1 s to start speaking
- **Claude** for Abhay's replies, streamed so he starts talking quickly
- **Always-on listening**: the child taps once at the start, then just talks, and can interrupt Abhay at any time

Your API keys stay on the server (Vercel). They are never put inside the web page.

```
abhay-vercel/
├── index.html        ← the app (screens, Abhay, chef crew, games, recipes)
├── api/
│   ├── chat.js       ← sends the conversation to Claude and streams the reply
│   ├── tts.js        ← turns each sentence into speech with ElevenLabs
│   ├── config.js     ← tells the app which services are set up
│   └── _shared.js
├── package.json
└── .env.example      ← list of the settings you'll add in Vercel
```

---

## Step 1: Set up ElevenLabs (free plan is fine to start)

1. Sign up at **elevenlabs.io**.
2. **Create Abhay's voice:** open **Voices → Voice Design** and describe an original voice, for example:
   > A warm, confident young Indian man in his late twenties, playful and dramatic, light Indian-English accent, energetic storyteller, very clear for young children.

   Generate a few options, pick the best one and save it as "Abhay".
3. **Copy the Voice ID:** open the saved voice and copy its ID (a long string of letters and numbers).
4. **Create an API key:** go to **Profile → API Keys → Create**. You can limit it to *Text to Speech* only. Copy the key; it starts with `sk_`.
5. *(Optional)* Design voices for Dadi Masala, Chotu Chop, Professor Pakoda, Laddoo Bhaiya and Didi Dosa, and copy their IDs too. On the free plan you get 3 custom voice slots; any chef without a voice uses Abhay's.

> **Free plan rules:** about 20,000 characters a month with the Flash model (roughly 100 Abhay replies), non-commercial use only, and ElevenLabs must be credited. The app already shows "Voice by ElevenLabs". Before your jury, you can upgrade to **Starter** ($1 for the first month) for about 750 replies.

## Step 2: Get a Claude API key

1. Go to **console.anthropic.com** and sign in.
2. Add a small amount of prepaid credit under **Billing**. Abhay's replies are short (220 tokens at most), so they cost very little; check the console's pricing page for current rates.
3. Go to **API Keys → Create key** and copy it (it starts with `sk-ant-`).

If you skip this step, the app still works with Abhay's built-in offline lines.

## Step 3: Put it online with Vercel

**Easiest: GitHub + Vercel website**

1. Create a new repository on **github.com** (it can be private).
2. Click **Add file → Upload files** and drag in everything from this folder: `index.html`, the `api` folder, `package.json`, `.gitignore`, `.env.example` and `README.md`. Commit.
3. On **vercel.com**, click **Add New → Project**, import that repository and keep the default settings (Framework: *Other*).
4. Before you click **Deploy**, open **Environment Variables** and add the settings from Step 4.
5. Click **Deploy**. You'll get a link like `abhay-yourname.vercel.app`.

**Or from the command line**

```bash
npm i -g vercel
cd abhay-vercel
vercel            # first deploy (answers: link to your account, keep defaults)
vercel env add ANTHROPIC_API_KEY
vercel env add ELEVENLABS_API_KEY
vercel env add VOICE_ABHAY
vercel --prod     # deploy again with the keys
```

## Step 4: Environment variables

Add these in **Vercel → your project → Settings → Environment Variables**. After changing them, redeploy: **Deployments → ⋯ → Redeploy**.

| Name | Required? | What to put |
|---|---|---|
| `ELEVENLABS_API_KEY` | Yes, for the voice | Your ElevenLabs key (`sk_…`) |
| `VOICE_ABHAY` | Yes, for the voice | Abhay's Voice ID from Step 1 |
| `ANTHROPIC_API_KEY` | Yes, for live replies | Your Claude key (`sk-ant-…`) |
| `ACCESS_CODE` | **Strongly recommended** | Any code, e.g. `chef2026`. The app asks for it once, so strangers with your link can't use up your credits. |
| `VOICE_DADI`, `VOICE_CHOTU`, `VOICE_PROF`, `VOICE_LADDOO`, `VOICE_DIDI` | Optional | Voice IDs for the chef crew |
| `ANTHROPIC_MODEL` | Optional | Defaults to `claude-haiku-5-5` (fast) |
| `ELEVENLABS_MODEL` | Optional | Defaults to `eleven_flash_v2_5` (lowest delay, cheapest) |

## Step 5: Use it

1. Open your Vercel link in **Chrome or Edge**, on a laptop or an Android tablet held sideways.
2. Type the child's name and the access code (if you set one), then tap **Let's cook!**
3. Allow the microphone when the browser asks.
4. Just talk. The label above Abhay shows "Listening…". He answers by himself and you can interrupt him anytime.
5. In **Parent corner → Abhay's voice → Test voice** you can hear the ElevenLabs voice. The small label above Abhay should say **"Claude + ElevenLabs"**.

Safari on iPad/iPhone has weaker speech recognition, so for demos use Chrome or Edge.

## Troubleshooting

| What you see | Fix |
|---|---|
| Label says "Offline jokes + device voice" | The keys aren't set or you didn't redeploy after adding them. |
| "Voice error: check ElevenLabs key and voice ID" | Wrong key, wrong Voice ID, or your monthly ElevenLabs characters ran out. |
| "Wrong access code" | Clear the site's data in the browser and enter the code again, or check `ACCESS_CODE` in Vercel. |
| Abhay hears himself | Lower the tablet volume a little, or use a headset for the demo. |
| No mic prompt | Make sure the link starts with `https://`, then allow the microphone in the browser's site settings. |

## Safety notes

- Never put API keys in `index.html` or share them in screenshots. They live only in Vercel's settings.
- Set `ACCESS_CODE` before sharing the link.
- The safety rules are unchanged from the prototype: messages about knives, the stove, getting hurt or feeling sad get a fixed "go get a grown-up" reply without going to the AI.
