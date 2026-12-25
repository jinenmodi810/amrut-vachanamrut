import { useEffect, useState } from "react";
import type { Reel } from "../lib/api";
import { sb, errText } from "../lib/supabase";

type Person = { user_id: string; name: string; username: string | null };

/** Bottom sheet: send a reel to a friend by @username or to someone in your circles. */
export default function SendSheet({ reel, onClose }: { reel: Reel; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [sent, setSent] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await sb.auth.getUser();
      const { data: circles } = await sb.from("circle_members").select("circle_id").eq("user_id", u.user?.id ?? "");
      const all: Person[] = [];
      for (const c of circles ?? []) {
        const { data } = await sb.rpc("circle_leaderboard", { p_circle: c.circle_id });
        for (const p of (data ?? []) as Person[]) if (p.user_id !== u.user?.id && !all.some((x) => x.user_id === p.user_id)) all.push(p);
      }
      setPeople(all);
    })();
  }, []);

  const send = async (to: Person) => {
    setErr(""); setBusy(true);
    try {
      const { data: u } = await sb.auth.getUser();
      const { error } = await sb.from("shares").insert({ from_user: u.user!.id, to_user: to.user_id, reel_key: reel.key, reel, note: note.trim() || null });
      if (error) throw error;
      setSent((s) => [...s, to.user_id]);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };

  const findAndSend = async () => {
    setErr("");
    const { data, error } = await sb.rpc("find_user", { p_username: q.replace(/^@/, "") });
    if (error) { setErr(errText(error)); return; }
    const p = (data as { id: string; name: string; username: string }[])[0];
    if (!p) { setErr(`No one with @${q.replace(/^@/, "")} yet — invite them with Share.`); return; }
    await send({ user_id: p.id, name: p.name, username: p.username });
    setQ("");
  };

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <h3>Send to a friend</h3>
        <div className="at"><span>@</span><input className="input" placeholder="username" value={q} autoCapitalize="none" autoCorrect="off"
          onChange={(e) => setQ(e.target.value.toLowerCase())} onKeyDown={(e) => e.key === "Enter" && q && findAndSend()} />
          <button className="btn primary sm" disabled={!q || busy} onClick={findAndSend}>Send</button></div>
        <input className="input" placeholder="Add a note (optional)" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
        {err && <p className="err">{err}</p>}
        {!!people.length && <p className="eyebrow" style={{ marginTop: 12 }}>From your circles</p>}
        <ul className="list">
          {people.map((p) => (
            <li key={p.user_id} className="row static">
              <span className="avatar">{(p.name || "?")[0].toUpperCase()}</span>
              <span className="rt"><b>{p.name}</b><span className="muted small">@{p.username}</span></span>
              <button className="btn sm" disabled={busy || sent.includes(p.user_id)} onClick={() => send(p)}>{sent.includes(p.user_id) ? "Sent ✓" : "Send"}</button>
            </li>
          ))}
        </ul>
        <button className="btn ghost wide" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
