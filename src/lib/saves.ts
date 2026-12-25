import type { Reel } from "./api";
import { getState, setState } from "./store";
import { sb } from "./supabase";

export async function loadSavedKeys() {
  const { data } = await sb.from("saved_reels").select("reel_key");
  setState({ savedKeys: (data ?? []).map((r) => r.reel_key) });
}

export async function toggleSave(r: Reel) {
  const has = getState().savedKeys.includes(r.key);
  setState((s) => ({ savedKeys: has ? s.savedKeys.filter((k) => k !== r.key) : [...s.savedKeys, r.key] })); // optimistic
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return;
  const { forYou: _f, ...reel } = r;
  const { error } = has
    ? await sb.from("saved_reels").delete().eq("user_id", u.user.id).eq("reel_key", r.key)
    : await sb.from("saved_reels").insert({ user_id: u.user.id, reel_key: r.key, vid: r.id, reel });
  if (error) setState((s) => ({ savedKeys: has ? [...s.savedKeys, r.key] : s.savedKeys.filter((k) => k !== r.key) })); // roll back
}
