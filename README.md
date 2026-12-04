# 🎤 Trivia Night

A Jackbox-style trivia game: React + Vite + Tailwind + Lucide, with Supabase for live shared play.

| Route | Who | What |
|---|---|---|
| `/` | Everyone | Enter a game code, or host a new session |
| `/#how` | Everyone | Instructions for players and the host |
| `/#submit` | Everyone (before the event) | Name, baby photo, the Big 5 + bonus answers, memes to caption |
| `/#play` | Everyone (phones, during the event) | Answer questions, write captions / one-word answers, play Find the Impostor, vote |
| `/#host` | Host (PIN) | Submissions, question bank, Quick Show / full game, share links, test feed, backup |
| `/#stage` | Host (PIN) | The screen you share: instruction cards, timer, reveal, confetti, live scoreboard |

Stage shortcuts: `←/→` navigate · `Space` start/pause timer (or skip an instruction card) · `R` reveal.

## Run locally
```bash
npm install
npm run dev
```
Without Supabase keys the app runs in **demo mode** (yellow dot in the header): everything lives in one browser, so other phones can't join. Good for trying things out alone (use **🧪 Load Test Feed** in the Host Forge).

## 🔑 Shared storage: Supabase (where the keys go)
Phones and laptops only see the same game when Supabase is connected (the header dot turns 🟢 teal).

**Option A: through Vercel (easiest)**
1. Vercel project → **Storage** (or **Integrations / Marketplace**) → **Supabase** → create or connect a database to this project.
2. The integration adds `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` automatically. The app reads those as they are (see `vite.config.js`).
3. Open the Supabase dashboard (linked from Vercel → Storage) → **SQL Editor** → paste all of [`supabase.sql`](supabase.sql) → **Run**.
4. Redeploy.

**Option B: your own Supabase project**
1. <https://supabase.com> → **New project** (region: Southeast Asia / Singapore).
2. **SQL Editor** → paste [`supabase.sql`](supabase.sql) → **Run**.
3. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
4. Local: copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. On Vercel, add the same two under Environment Variables.

For local development with the Vercel integration, you can also run `vercel env pull .env.local`.

## 🚀 Deploy to Vercel
1. <https://vercel.com/new> → **Import** `tmttan03/trivia-night`. Vercel detects Vite (`vercel.json` is set up).
2. Connect Supabase (Option A), or add the two `VITE_SUPABASE_*` variables (Option B).
3. Optional: set `VITE_HOST_PIN` (**change it from 1234** before sharing).
4. **Deploy.** After changing env vars: **Deployments → ⋯ → Redeploy** (Vite bakes them in at build time).

## 🔑 Sessions (reuse for any group)
- **Host a Session** (needs the host PIN): pick a name and a starter pack. **Halosoft PH pack** has the lore, memes and inside jokes; **Generic pack** has warm-ups and party games only.
- You get a code like `T9YEVM`. Every shared link carries it (`/?s=T9YEVM#submit`), or players type it on the home page.
- Each session has its own submissions, questions, teams, scores and players. Click the code chip in the header to switch.

## Running the night
1. **Before:** Host Forge → Teams & Backup → **Share Links** → send the Submit link.
2. **Short on time?** Click **🎲 Quick Show · 5 min** or **10 min** for a random Jackbox-style lineup. Each game opens with an instruction card.
3. **During:** share the Play link / QR code, screen-share the Live Stage.
4. Multiple choice: players tap answers on their phones; every team with a correct answer scores on reveal.
5. Party games (Caption It, One Word, Find the Impostor): open → players write → vote → results. Points are added automatically.
6. **Before the real game:** remove the test bots and demo teammates (Teams & Backup).

## Notes
- The host PIN is a light "no peeking" gate, not real security. Fine for a team game; don't store anything sensitive.
- The Supabase anon key is meant to be public, and the table is open on purpose for a casual game. Download a backup after the event and delete the rows (`delete from trivia_docs where game_id = 'CODE';`).
- Backup: Host Forge → Teams & Backup → **Download backup** (.json, includes photos).
