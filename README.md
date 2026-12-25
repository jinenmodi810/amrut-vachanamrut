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

## Build the iOS app (needs a Mac with Xcode)
```bash
npm run build
npx cap add ios        # first time only
npx cap sync ios
npx cap open ios       # opens Xcode
```
In Xcode: set your Team (Apple Developer account, $99/yr), and add to `Info.plist`:
- `NSMicrophoneUsageDescription` – "Amrut listens when you tap the mic so you can ask by voice."
- `NSSpeechRecognitionUsageDescription` – "Amrut turns your voice into text to answer your question."

Then Product → Archive → Distribute → App Store Connect → TestFlight → App Store review.
No Mac? Cloud builders such as Codemagic or Ionic Appflow can build and upload the Capacitor iOS project.

## Disclaimer shown in the app
English/Hindi are AI translations; answers are AI explanations of the Vachanamrut, not the words of a sant. Not affiliated with BAPS or any sanstha.
