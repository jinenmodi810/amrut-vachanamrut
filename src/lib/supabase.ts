import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

// Public by design (Row Level Security protects the data). .env can override for other projects.
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string) || "https://lkhkbipqkkvhvheiulaa.supabase.co";
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxraGtiaXBxa2t2aHZoZWl1bGFhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMjE0MDQsImV4cCI6MjExMzY5NzQwNH0.ATlr74E9FXYq4AfsAyNd8vAaqPkV-XNZE9AZ_WZcymI";

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "amrut-auth" },
});

export type Profile = {
  id: string; name: string; username: string | null; age_range: string | null; role: string | null;
  life_stage: string | null; struggles: string[]; goals: string[]; about: string; lang: string; mandir: string | null;
  tags: Record<string, number>; xp: number; streak: number; last_active: string | null;
};

export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session; // undefined = still loading
}

export async function loadProfile(): Promise<Profile | null> {
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return null;
  const { data } = await sb.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
  return data as Profile | null;
}

/** Friendly message for Supabase/Postgres errors. */
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (m.includes("profiles_username_key")) return "That username is taken — try another.";
  if (m.includes("username_check") || m.includes("profiles_username_check")) return "Username: 3–20 letters, numbers or _ (lowercase).";
  return m;
}
