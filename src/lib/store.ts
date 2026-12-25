// All personal data stays on the device. localStorage for speed, mirrored to
// Capacitor Preferences on iOS (which iOS won't purge under storage pressure).
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { useSyncExternalStore } from "react";

export type Lang = "en" | "hi" | "gu" | "hinglish";
export type LifeEntry = { id: string; date: string; text: string; mood?: string };
export type ChatTurn = { role: "user" | "assistant"; text: string; data?: AskResult };
export type AskResult = {
  answer: string;
  quotes: { id: number; name: string; gujarati: string; translation: string }[];
  steps: string[];
  refs: { id: number; name: string; why: string }[];
};

export type State = {
  name: string;
  profile: string; // "about me"
  lang: Lang;
  readLang: "gu" | "en" | "hi";
  useLife: boolean;
  speakReplies: boolean;
  reminder: { on: boolean; hour: number; minute: number };
  fontSize: number;
  life: LifeEntry[];
  chat: ChatTurn[];
  read: Record<number, string>; // vachanamrut id -> date read
  activeDays: string[]; // yyyy-mm-dd
  xp: number;
  dailyDone: Record<string, { challenge?: boolean; quiz?: boolean }>;
  translations: Record<string, string>; // `${id}:${lang}`
  bookmarks: number[];
  likedReels: string[];
  reelOrder: number[];
  reelPos: number;
  reelXpDay: Record<string, number>;
  onboarded: boolean;
};

const KEY = "amrut:v1";
const initial: State = {
  name: "",
  profile: "",
  lang: "en",
  readLang: "gu",
  useLife: true,
  speakReplies: false,
  reminder: { on: false, hour: 7, minute: 30 },
  fontSize: 18,
  life: [],
  chat: [],
  read: {},
  activeDays: [],
  xp: 0,
  dailyDone: {},
  translations: {},
  bookmarks: [],
  likedReels: [],
  reelOrder: [],
  reelPos: 0,
  reelXpDay: {},
  onboarded: false,
};

let state: State = (() => {
  try { return { ...initial, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return initial; }
})();
const listeners = new Set<() => void>();

export async function hydrate() {
  if (!Capacitor.isNativePlatform()) return;
  const { value } = await Preferences.get({ key: KEY });
  if (value) { state = { ...initial, ...JSON.parse(value) }; listeners.forEach((l) => l()); }
}

export function getState() { return state; }
export function setState(patch: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  const raw = JSON.stringify(state);
  try { localStorage.setItem(KEY, raw); } catch { /* storage full */ }
  if (Capacitor.isNativePlatform()) Preferences.set({ key: KEY, value: raw });
  listeners.forEach((l) => l());
}
export function resetAll() { setState({ ...initial }); }

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => sel(state));
}

// ---------- streaks & XP ----------
export const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-mm-dd local

export function award(xp: number) {
  setState((s) => ({
    xp: s.xp + xp,
    activeDays: s.activeDays.includes(today()) ? s.activeDays : [...s.activeDays, today()],
  }));
}

export function streak(days: string[]): number {
  const set = new Set(days);
  const d = new Date();
  if (!set.has(d.toLocaleDateString("en-CA"))) d.setDate(d.getDate() - 1); // today not done yet: streak still alive
  let n = 0;
  while (set.has(d.toLocaleDateString("en-CA"))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export const level = (xp: number) => {
  const names = ["Jignasu", "Sadhak", "Satsangi", "Bhakta", "Ekantik", "Mukta"];
  const lvl = Math.floor(Math.sqrt(xp / 50));
  const cur = 50 * lvl * lvl, next = 50 * (lvl + 1) * (lvl + 1);
  return { lvl: lvl + 1, title: names[Math.min(lvl, names.length - 1)], pct: (xp - cur) / (next - cur), toNext: next - xp };
};
