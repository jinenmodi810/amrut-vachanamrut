// App state. Journal, chats and reading progress stay on the device (localStorage, mirrored to
// Capacitor Preferences on iOS). Profile, XP, saves, shares and circles live in Supabase.
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { useSyncExternalStore } from "react";
import { sb, type Profile } from "./supabase";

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
  about: string; // local "about me" (legacy; server profile is canonical)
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
  profile: Profile | null;
  savedKeys: string[];
  learned: Record<number, { stars: number; day: string }>; // lessons finished
  mode: "kids" | "student" | "quick";
  dailyGoal: number;
};

const KEY = "amrut:v1";
const initial: State = {
  name: "",
  about: "",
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
  profile: null,
  savedKeys: [],
  learned: {},
  mode: "student",
  dailyGoal: 3,
};

let state: State = (() => {
  try {
    const s = { ...initial, ...JSON.parse(localStorage.getItem(KEY) || "{}") } as State;
    // Big caches live in their own keys so the main state never hits the storage limit.
    for (const [k, v] of Object.entries(s.translations ?? {})) { try { localStorage.setItem(`amrut:tr:${k}`, v); } catch { /* full */ } }
    s.translations = {};
    return s;
  } catch { return initial; }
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
  if (state.chat.length > 60) state = { ...state, chat: state.chat.slice(-60) };
  const raw = JSON.stringify(state);
  try { localStorage.setItem(KEY, raw); } catch {
    // storage full: drop disposable caches and retry once
    for (const k of Object.keys(localStorage)) if (/^amrut:(reels|daily|replay|tr|lesson):/.test(k)) localStorage.removeItem(k);
    try { localStorage.setItem(KEY, raw); } catch { /* give up quietly */ }
  }
  if (Capacitor.isNativePlatform()) Preferences.set({ key: KEY, value: raw });
  listeners.forEach((l) => l());
}
export function resetAll() { setState({ ...initial }); }

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => sel(state));
}

// ---------- streaks & XP ----------
export const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-mm-dd local

export function award(xp: number, reason = "") {
  const firstToday = !state.activeDays.includes(today());
  if (firstToday) setTimeout(() => window.dispatchEvent(new CustomEvent("amrut:streak")), 400);
  setState((s) => ({
    xp: s.xp + xp,
    activeDays: s.activeDays.includes(today()) ? s.activeDays : [...s.activeDays, today()],
  }));
  // Server is the source of truth for circle leaderboards.
  sb.rpc("add_xp", { p_amount: Math.min(50, Math.max(1, xp)), p_reason: reason, p_day: today() }).then(({ data }) => {
    const row = (data as { xp: number; streak: number }[] | null)?.[0];
    if (row && state.profile) setState({ profile: { ...state.profile, xp: row.xp, streak: row.streak } });
  });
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
