import type { AskResult, LifeEntry, ChatTurn, Lang } from "./store";

const URL = import.meta.env.VITE_SUPABASE_URL as string;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL}/functions/v1/amrut`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}`, apikey: KEY },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Server error ${r.status}`);
  return data as T;
}

export const ask = (p: { question: string; lang: Lang; life?: LifeEntry[]; profile?: string; history: ChatTurn[] }) =>
  call<AskResult>({ action: "ask", ...p, history: p.history.map(({ role, text }) => ({ role, text })) });

export const translate = (id: number, lang: "en" | "hi") => call<{ text: string }>({ action: "translate", id, lang });

export type Daily = {
  headline: string; line_gujarati: string; line_translation: string; prasang: string;
  meaning: string; challenge: string; quiz: { q: string; options: string[]; answer: number };
};
export const daily = (id: number, lang: Lang) => call<Daily>({ action: "daily", id, lang });

export type Reel = {
  key: string; id: number; name: string; title: string;
  hook: string; gujarati: string; translation: string; explain: string; action: string; emoji: string; theme: string;
};
export const reels = (ids: number[], lang: Lang) => call<{ reels: Reel[] }>({ action: "reels", ids, lang });
