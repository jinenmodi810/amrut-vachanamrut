import type { AskResult, LifeEntry, ChatTurn, Lang } from "./store";
import { sb, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase";
import type { Index } from "./themes";

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data } = await sb.auth.getSession();
  const token = data.session?.access_token ?? SUPABASE_ANON_KEY;
  const r = await fetch(`${SUPABASE_URL}/functions/v1/amrut`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify(body),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(out.error || `Server error ${r.status}`);
  return out as T;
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
  forYou?: string | null;
};
export const reels = (ids: number[], lang: Lang) => call<{ reels: Reel[] }>({ action: "reels", ids, lang });

export type Replay = { setting: string; messages: { speaker: string; kind: "maharaj" | "sant" | "devotee" | "narrator"; text: string }[]; takeaway: string };
export const replay = (id: number, lang: Lang) => call<Replay>({ action: "replay", id, lang });

export const profileTags = () => call<{ tags: Record<string, number> }>({ action: "profile_tags" });

let indexCache: Promise<Index> | null = null;
export function loadIndex(): Promise<Index> {
  indexCache ??= (async () => {
    const { data, error } = await sb.from("vachanamrut_index").select("vid, themes, situations, summary");
    if (error) { indexCache = null; throw error; }
    const out: Index = {};
    for (const r of data ?? []) out[r.vid] = { themes: r.themes, situations: r.situations, summary: r.summary };
    return out;
  })();
  return indexCache;
}

/** A single reel by key ("37-1"), for shared links. Reads the public cache first. */
export async function reelByKey(key: string, lang: Lang, names: (id: number) => { name: string; title: string }): Promise<Reel | null> {
  const [vid, i] = key.split("-").map(Number);
  if (!vid || Number.isNaN(i)) return null;
  for (const l of [lang, "en", "hinglish", "hi", "gu"]) {
    const { data } = await sb.from("reels").select("data").eq("vid", vid).eq("lang", l).maybeSingle();
    const r = (data?.data as Reel[] | undefined)?.[i];
    if (r) return { ...r, key, id: vid, ...names(vid) };
  }
  const fresh = (await reels([vid], lang)).reels.find((r) => r.key === key);
  return fresh ?? null;
}
