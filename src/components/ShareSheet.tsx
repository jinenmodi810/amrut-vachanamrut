import { useEffect, useMemo, useState } from "react";
import Icon from "./Icon";
import type { Reel } from "../lib/api";
import { reelLink, storyImage } from "../lib/share";
import { award } from "../lib/store";
import { sb, errText } from "../lib/supabase";

type Person = { user_id: string; name: string; username: string | null };

/** Instagram-style share sheet: friends to send to in-app, then Story / WhatsApp / Messages / Copy link / Save / More. */
export default function ShareSheet({ reel, onClose }: { reel: Reel; onClose: () => void }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const url = reelLink(reel);
  const text = `${reel.hook}\n\n“${reel.gujarati}”\n${reel.translation}\n\n— Vachanamrut, ${reel.name}`;

  // Prepare the story image right away so the share buttons work on the first tap (iOS needs that).
  useEffect(() => { storyImage(reel).then((b) => setFile(new File([b], `vachanamrut-${reel.key}.png`, { type: "image/png" }))).catch(() => {}); }, [reel]);

  useEffect(() => {
    (async () => {
      const { data: u } = await sb.auth.getUser();
      const me = u.user?.id;
      const { data: circles } = await sb.from("circle_members").select("circle_id").eq("user_id", me ?? "");
      const all: Person[] = [];
      for (const c of circles ?? []) {
        const { data } = await sb.rpc("circle_leaderboard", { p_circle: c.circle_id });
        for (const p of (data ?? []) as Person[]) if (p.user_id !== me && !all.some((x) => x.user_id === p.user_id)) all.push(p);
      }
      setPeople(all);
    })();
  }, []);

  const shown = useMemo(() => people.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || (p.username ?? "").includes(q.toLowerCase())), [people, q]);
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(""), 1600); };

  const findByUsername = async () => {
    const { data } = await sb.rpc("find_user", { p_username: q.replace(/^@/, "") });
    const p = (data as { id: string; name: string; username: string }[] | null)?.[0];
    if (!p) { flash(`No one called @${q.replace(/^@/, "")} yet`); return; }
    if (!people.some((x) => x.user_id === p.id)) setPeople((ps) => [{ user_id: p.id, name: p.name, username: p.username }, ...ps]);
    setPicked((s) => [...new Set([...s, p.id])]); setQ("");
  };

  const sendInApp = async () => {
    setBusy(true);
    try {
      const { data: u } = await sb.auth.getUser();
      const rows = picked.map((to) => ({ from_user: u.user!.id, to_user: to, reel_key: reel.key, reel, note: note.trim() || null }));
      const { error } = await sb.from("shares").insert(rows);
      if (error) throw error;
      award(5, "share"); flash(`Sent to ${picked.length} ✓`); setPicked([]); setNote("");
      setTimeout(onClose, 700);
    } catch (e) { flash(errText(e)); } finally { setBusy(false); }
  };

  const nativeShare = async (withFile: boolean) => {
    try {
      if (withFile && file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `${text}\n${url}` });
      else if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); flash("Link copied"); return; }
      award(5, "share");
    } catch { /* cancelled */ }
  };

  const actions = [
    { k: "story", label: "Add to story", icon: "plus", run: () => nativeShare(true) },
    { k: "wa", label: "WhatsApp", icon: "chat", run: () => { window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank"); award(5, "share"); } },
    { k: "sms", label: "Messages", icon: "paper", run: () => { location.href = `sms:&body=${encodeURIComponent(`${reel.hook} — ${url}`)}`; } },
    { k: "copy", label: "Copy link", icon: "link", run: async () => { await navigator.clipboard?.writeText(url); flash("Link copied"); } },
    { k: "save", label: "Save image", icon: "download", run: () => { if (!file) return; const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); } },
    { k: "more", label: "More", icon: "share", run: () => nativeShare(false) },
  ];

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet share" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <label className="search-box slim"><Icon name="search" size={17} /><input placeholder="Search friends or @username" value={q} autoCapitalize="none" autoCorrect="off"
          onChange={(e) => setQ(e.target.value.toLowerCase())} onKeyDown={(e) => e.key === "Enter" && q && findByUsername()} />
          {q && !shown.length && <button className="link" onClick={findByUsername}>Find</button>}</label>

        <div className="people">
          {shown.length ? shown.map((p) => {
            const on = picked.includes(p.user_id);
            return (
              <button key={p.user_id} className={`person ${on ? "on" : ""}`} onClick={() => setPicked((s) => on ? s.filter((x) => x !== p.user_id) : [...s, p.user_id])}>
                <span className="p-av">{(p.name || "?")[0].toUpperCase()}{on && <i><Icon name="check" size={12} stroke={3} /></i>}</span>
                <small>{p.name.split(" ")[0]}</small>
              </button>
            );
          }) : <p className="muted small people-empty">Friends from your circles show up here. Type a @username to find someone.</p>}
        </div>

        {picked.length > 0 ? (
          <div className="send-row">
            <input className="input" placeholder="Write a message…" value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} />
            <button className="btn primary" disabled={busy} onClick={sendInApp}>{busy ? "…" : picked.length > 1 ? `Send separately` : "Send"}</button>
          </div>
        ) : (
          <div className="actions">
            {actions.map((a) => (
              <button key={a.k} className="act" onClick={a.run}><span className={`act-ic a-${a.k}`}><Icon name={a.icon} size={22} /></span><small>{a.label}</small></button>
            ))}
          </div>
        )}
        {msg && <div className="toast in-sheet">{msg}</div>}
      </div>
    </div>
  );
}
