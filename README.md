# Vachanamrut Sathi 🪔 — your daily companion for the Vachanamrut

A modern Vachanamrut app: read all 273 Vachanamruts, ask questions by voice, and get answers grounded in the text and in what's going on in your life.

## Features
- **Read**: all 273 Vachanamruts in the original Gujarati, with English and Hindi AI translations (translated once, cached for everyone). Search, bookmarks, font size, listen (text-to-speech), progress per section.
- **Ask** (🎙️ voice or text): a question → the server picks the 3 most relevant Vachanamruts → Claude answers *from those texts* with exact Gujarati lines, a translation, what to do today, and links to read more. Answers in English, Hinglish, Hindi or Gujarati.
- **My Life**: private journal with moods and an "about me" profile. Stored **only on the phone**; recent notes are sent with a question so answers fit your life (never saved on the server).
- **Today**: one Vachanamrut a day (everyone walks through all 273 in order): headline, key line, prasang, meaning, challenge, quiz.
- **Streaks, XP, levels, badges**, 14-day activity bar, daily reminder notification.

## Stack
- React + TypeScript + Vite → web app (GitHub Pages) and iOS app (Capacitor)
- Supabase Edge Function `amrut` (in `supabase/functions/amrut`) holds the Claude API key and caches translations + daily cards
- Text: original Gujarati (1819–1829, public domain), via the pinned `Rinil-Parmar/paramrut` corpus. `scripts/build-data.py` rebuilds `public/data/vachanamrut.json`.

## Run locally
```bash
cp .env.example .env   # put the Supabase anon key in it
npm install
npm run dev
```

## One-time backend setup
In Supabase → project **amrut-vachanamrut** → Edge Functions → Secrets, add `ANTHROPIC_API_KEY` (from console.anthropic.com). Optional: `CLAUDE_MODEL`, `DAILY_ASK_LIMIT` (default 40 questions/day per user).

## Run the iPhone app (Mac with Xcode 16+)
The Xcode project is in `ios/` and uses Swift Package Manager (no CocoaPods).

```bash
git clone https://github.com/jinenmodi810/amrut-vachanamrut.git
cd amrut-vachanamrut
npm install              # fetches the native plugins Xcode needs
open ios/App/App.xcodeproj
```
In Xcode: pick your iPhone (plug it in, or use a Simulator) → **Signing & Capabilities** → Team: your Apple ID → press ▶ Run.
A free Apple ID can run it on your own phone for 7 days; TestFlight / App Store needs the $99/yr Apple Developer Program.

After changing the web code: `npm run build && npx cap sync ios` (Capacitor CLI needs Node 24+).

### App Store checklist
- App name: **Vachanamrut Sathi** · bundle ID `com.jinenmodi.vachanamrutsathi`
- Privacy policy URL: https://jinenmodi810.github.io/amrut-vachanamrut/privacy.html
- In-app account deletion: Me → Delete my account ✓ · microphone/speech permission texts ✓ · no encryption export ✓
- Screenshots: 6.9" and 6.5" iPhone

## Disclaimer shown in the app
English/Hindi are AI translations; answers are AI explanations of the Vachanamrut, not the words of a sant. Not affiliated with BAPS or any sanstha.
