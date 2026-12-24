// Speech-to-text, text-to-speech and daily notifications.
// Native iOS uses Capacitor plugins; the web uses browser APIs.
import { Capacitor } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { LocalNotifications } from "@capacitor/local-notifications";

const native = Capacitor.isNativePlatform();
const LOCALE: Record<string, string> = { en: "en-IN", hinglish: "en-IN", hi: "hi-IN", gu: "gu-IN" };

type WebRec = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onerror: () => void; onend: () => void; start: () => void; stop: () => void };
const WebSR = (window as unknown as { SpeechRecognition?: new () => WebRec; webkitSpeechRecognition?: new () => WebRec });

export const canListen = () => native || !!(WebSR.SpeechRecognition || WebSR.webkitSpeechRecognition);

/** Listens once; calls onText with partial results, resolves with the final transcript. */
export async function listen(lang: string, onText: (t: string) => void): Promise<string> {
  const locale = LOCALE[lang] ?? "en-IN";
  if (native) {
    const perm = await SpeechRecognition.requestPermissions();
    if (perm.speechRecognition !== "granted") throw new Error("Microphone permission denied");
    let last = "";
    await SpeechRecognition.addListener("partialResults", (d: { matches: string[] }) => { last = d.matches[0] ?? last; onText(last); });
    await SpeechRecognition.start({ language: locale, partialResults: true, popup: false });
    return new Promise((res) => {
      SpeechRecognition.addListener("listeningState", (s: { status: string }) => {
        if (s.status === "stopped") { SpeechRecognition.removeAllListeners(); res(last); }
      });
    });
  }
  const Ctor = WebSR.SpeechRecognition || WebSR.webkitSpeechRecognition;
  if (!Ctor) throw new Error("Voice input isn't supported in this browser");
  const rec = new Ctor();
  rec.lang = locale; rec.interimResults = true;
  return new Promise((res, rej) => {
    let text = "";
    rec.onresult = (e) => { text = Array.from(e.results).map((r) => r[0].transcript).join(""); onText(text); };
    rec.onerror = () => rej(new Error("Couldn't hear you — try again"));
    rec.onend = () => res(text);
    rec.start();
    stopWeb = () => rec.stop();
  });
}
let stopWeb: (() => void) | null = null;
export async function stopListening() {
  if (native) await SpeechRecognition.stop(); else stopWeb?.();
}

export async function speak(text: string, lang: string) {
  const locale = LOCALE[lang] ?? "en-IN";
  if (native) return TextToSpeech.speak({ text, lang: locale, rate: 1.0 });
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = locale;
  speechSynthesis.speak(u);
}
export async function stopSpeaking() {
  if (native) await TextToSpeech.stop(); else speechSynthesis.cancel();
}

/** Schedules (or cancels) the daily reminder. Returns false if not possible here. */
export async function scheduleReminder(on: boolean, hour: number, minute: number): Promise<boolean> {
  if (!native) {
    if (!on) return true;
    if (!("Notification" in window)) return false;
    return (await Notification.requestPermission()) === "granted"; // web: shown when app is open (see App.tsx)
  }
  await LocalNotifications.cancel({ notifications: [{ id: 1 }] });
  if (!on) return true;
  const p = await LocalNotifications.requestPermissions();
  if (p.display !== "granted") return false;
  await LocalNotifications.schedule({
    notifications: [{
      id: 1,
      title: "Today's Vachanamrut is ready 🪔",
      body: "2 minutes: a new vachan, prasang and challenge. Keep your streak alive 🔥",
      schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
    }],
  });
  return true;
}
