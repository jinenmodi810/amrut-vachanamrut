// Studio narrator for reels: MP3s made once on the server and cached for everyone.
// Falls back to the phone's own voice until a voice API key is added.
import type { Reel } from "./api";
import { speak, stopSpeaking } from "./device";
import { sb, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase";

const audio = typeof Audio !== "undefined" ? new Audio() : null;
if (audio) { audio.preload = "auto"; (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true; }
let current = "";

/** Call inside a tap so iOS lets us play audio later without another tap. */
export function unlockAudio() {
  if (!audio) return;
  audio.src = "data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4LjI5LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq";
  audio.play().catch(() => {});
}

export function stopNarration() { current = ""; audio?.pause(); stopSpeaking(); }

const cacheKey = (lang: string, key: string) => `amrut:narr:${lang}:${key}`;

async function narrationUrl(r: Reel, lang: string): Promise<string | null> {
  const k = cacheKey(lang, r.key);
  const c = localStorage.getItem(k);
  if (c) return c === "none" ? null : c;
  const { data } = await sb.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/amrut`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? SUPABASE_ANON_KEY}`, apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ action: "narrate", key: r.key, lang }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) return null;
  // Remember "no studio voice yet" only briefly so it switches on once the key is added.
  if (out.url) localStorage.setItem(k, out.url); else sessionStorage.setItem(k, "none");
  return out.url ?? null;
}

/** Narrate a reel; resolves when it starts. */
export async function narrate(r: Reel, lang: string, onEnd?: () => void) {
  stopNarration();
  current = r.key;
  const fallback = () => speak(`${r.hook}. ${r.translation}. ${r.explain}. Try this today: ${r.action}`, lang);
  if (sessionStorage.getItem(cacheKey(lang, r.key)) === "none") { fallback(); return; }
  const url = await narrationUrl(r, lang).catch(() => null);
  if (current !== r.key) return; // user already swiped on
  if (!url || !audio) { fallback(); return; }
  audio.src = url;
  audio.onended = () => onEnd?.();
  audio.play().catch(fallback);
}
