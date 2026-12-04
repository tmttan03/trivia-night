# 🎤 Trivia Night

Jackbox-style trivia app — React + Vite + Tailwind + Lucide.

| Route | Who | What |
|---|---|---|
| `/#how` | Everyone | Instructions for players and the host |
| `/#submit` | Everyone (phones) | Submit name, baby photo (auto-compressed <200 KB), stories, a lie |
| `/#host` | Host (PIN `1234`) | Manage submissions, question bank, Halosoft lore, custom Qs & superlative awards, auto-generate rounds, JSON backup |
| `/#play` | Everyone (phones, during the event) | Join a team, write captions and vote in Jackbox-style **caption battles** |
| `/#stage` | Host (PIN) | Screen-share view: rounds, timer + sounds, blur/zoom baby photos, reveal + confetti, live scoreboard |

Stage shortcuts: `←/→` navigate · `Space` start/pause timer · `R` reveal.

## 🔑 Sessions (reuse for any group)
Opening the site shows **Enter Game Code** / **Host a Session**.
- **Create new session** (host PIN required): pick a name and a starter pack. **Halosoft PH pack** has all the lore, memes and inside jokes; **Generic pack** has warm-ups and party games only.
- You get a code like `T9YEVM`. Every link you share contains it (`/?s=T9YEVM#submit`), or people can type it on the home page.
- Each session has its own submissions, questions, teams, scores and players. Click the code chip in the header to switch sessions.

## Run locally
```bash
npm install
npm run dev
```
With no keys it runs in **Demo mode** (LocalStorage — data stays in that one browser). Use **“Load Demo Teammates”** at the bottom of the Submit page to test the whole game.

## 🔑 Where to paste API keys (shared storage)
Team submissions from different phones need **Firebase Firestore**:

1. Go to <https://console.firebase.google.com> → **Add project** (Analytics not needed).
2. **Build → Firestore Database → Create database** → production mode → region `asia-southeast1`.
3. **Rules** tab → paste the contents of `firestore.rules` → **Publish**.
4. **Project settings (⚙️) → General → Your apps → Web (`</>`)** → register an app → copy the `firebaseConfig` values.
5. Local: copy `.env.example` to `.env.local` and fill in the `VITE_FIREBASE_*` values. The header dot turns teal 🟢 when shared storage is on.

## 🚀 Deploy to Vercel
1. Push this folder to GitHub/GitLab:
   ```bash
   git add . && git commit -m "Halosoft trivia night" && git push
   ```
2. <https://vercel.com/new> → **Import** the repo. Vercel detects Vite (`vercel.json` is already set up: build `npm run build`, output `dist`).
3. Before clicking Deploy, open **Environment Variables** and add (all environments):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_HOST_PIN` (optional — **change it** from `1234` before sharing the link)
4. **Deploy.** If you add or change env vars later, go to **Deployments → ⋯ → Redeploy** (Vite bakes them in at build time).
5. In Firebase → **Authentication → Settings → Authorized domains**, add your `*.vercel.app` domain (only needed if you later add auth; Firestore alone works without it).
6. Share `https://<your-app>.vercel.app/#submit` with the team. Host opens `/#host` → **Auto-Generate Rounds** → **Go Live** and screen-shares `/#stage`.

Or with the CLI: `npm i -g vercel && vercel` then `vercel env add VITE_FIREBASE_API_KEY` (etc.) and `vercel --prod`.

## 🎤 Caption battles (phone voting)
1. Host Forge → **Teams & Backup → Share Links**: copy the Play link, a per-team link, or **“Copy all team links as a Slack message”**. The QR code also appears on the stage.
2. On a caption question (Mode = *Caption battle*, e.g. the Matt Mood Meter), click **Open captions** → players write on their phones.
3. **Start voting** → captions show anonymously; players vote from their phones (they can't vote for their own).
4. **Show results** → names revealed, +100 per vote to the writer's team, +200 bonus to the top caption (awarded once).

Any question can be turned into a caption battle in the editor (Mode dropdown). **Phone play needs Firebase** — in demo mode it only works between tabs on one device.

## Notes
- The host PIN is a light “no peeking” gate, not real security — anyone determined could read the data from the browser. Fine for a team game; don’t put anything sensitive in it.
- Firebase web config values are not secret (they ship to the browser anyway); the Firestore rules are what protect data. After the event, download a backup and tighten/delete.
- Stage position and scores sync through storage, so a second laptop on `/#stage` follows along.
- Backup: Host Forge → Teams & Backup → **Download backup** (.json, includes photos).
