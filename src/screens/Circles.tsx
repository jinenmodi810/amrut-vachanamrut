import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import type { Nav } from "../App";
import { label, type Vachanamrut } from "../lib/data";
import { sb, errText } from "../lib/supabase";
import { inviteLink } from "../lib/share";

type Circle = { id: string; name: string; mandir: string | null; code: string; weekly_vid: number | null; created_by: string };
type Row = { user_id: string; name: string; username: string | null; week_xp: number; total_xp: number; streak: number; role: string };

/** Mandir Circles: groups with a shared weekly Vachanamrut and a friendly leaderboard. */
export default function Circles({ all, nav }: { all: Vachanamrut[]; nav: Nav }) {
  const [circles, setCircles] = useState<Circle[] | null>(null);
  const [open, setOpen] = useState<Circle | null>(null);
  const [mode, setMode] = useState<"none" | "create" | "join">("none");
  const [name, setName] = useState("");
  const [mandir, setMandir] = useState("");
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get("join") ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data, error } = await sb.from("circles").select("*").order("created_at");
    if (error) setErr(errText(error));
    setCircles((data ?? []) as Circle[]);
  };
  useEffect(() => { load(); if (code) setMode("join"); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async () => {
    setErr(""); setBusy(true);
    const { data, error } = await sb.rpc("create_circle", { p_name: name, p_mandir: mandir });
    setBusy(false);
    if (error) { setErr(errText(error)); return; }
    setMode("none"); setName(""); await load(); setOpen(data as Circle);
  };
  const join = async () => {
    setErr(""); setBusy(true);
    const { data, error } = await sb.rpc("join_circle", { p_code: code });
    setBusy(false);
    if (error) { setErr(errText(error)); return; }
    history.replaceState(null, "", location.pathname);
    setMode("none"); setCode(""); await load(); setOpen(data as Circle);
  };

  if (open) return <CircleView c={open} all={all} nav={nav} onBack={() => { setOpen(null); load(); }} />;

  return (
    <div className="pad">
      <h1 className="h1">Circles</h1>
      <p className="muted small">Your sabha, your friends. Read together, keep a group streak, and see who's growing this week.</p>
      {circles === null && <div className="shimmer" />}
      {circles?.map((c) => (
        <button key={c.id} className="card circle-card" onClick={() => setOpen(c)}>
          <span className="avatar big">{c.name[0].toUpperCase()}</span>
          <div className="grow"><b>{c.name}</b><p className="muted small">{c.mandir ?? "Circle"} · code {c.code}</p></div><span className="chev"><Icon name="chev" size={18} /></span>
        </button>
      ))}
      {circles && !circles.length && mode === "none" && <div className="card center"><p className="big">🫶</p><p>You're not in a circle yet.</p><p className="muted small">Start one for your sabha or join with a code from a friend.</p></div>}

      {mode === "none" && <div className="reader-actions"><button className="btn primary" onClick={() => setMode("create")}>＋ Create a circle</button><button className="btn" onClick={() => setMode("join")}>Join with code</button></div>}
      {mode === "create" && (
        <section className="card">
          <p className="eyebrow">New circle</p>
          <input className="input" placeholder="Circle name (e.g. Bartlett Yuvak Sabha)" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <input className="input" placeholder="Mandir (optional)" value={mandir} onChange={(e) => setMandir(e.target.value)} />
          <div className="reader-actions"><button className="btn primary" disabled={busy || name.trim().length < 2} onClick={create}>Create</button><button className="btn ghost" onClick={() => setMode("none")}>Cancel</button></div>
        </section>
      )}
      {mode === "join" && (
        <section className="card">
          <p className="eyebrow">Join a circle</p>
          <input className="input code-input" placeholder="ABC123" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} autoCapitalize="characters" />
          <div className="reader-actions"><button className="btn primary" disabled={busy || code.length !== 6} onClick={join}>Join</button><button className="btn ghost" onClick={() => setMode("none")}>Cancel</button></div>
        </section>
      )}
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function CircleView({ c, all, nav, onBack }: { c: Circle; all: Vachanamrut[]; nav: Nav; onBack: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [me, setMe] = useState<string>("");
  const [weekly, setWeekly] = useState<number | null>(c.weekly_vid);
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    sb.auth.getUser().then(({ data }) => setMe(data.user?.id ?? ""));
    sb.rpc("circle_leaderboard", { p_circle: c.id }).then(({ data }) => setRows((data ?? []) as Row[]));
  }, [c.id]);

  const leader = rows?.some((r) => r.user_id === me && r.role === "leader");
  const wv = weekly ? all.find((v) => v.id === weekly) : undefined;
  const invite = async () => {
    const url = inviteLink(c.code);
    const text = `Join "${c.name}" on Vachanamrut Sathi — we read the Vachanamrut together 🪔\nCode: ${c.code}\n${url}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setMsg("Invite copied ✓"); } } catch { /* cancelled */ }
  };
  const setWeek = async (vid: number) => {
    const { error } = await sb.from("circles").update({ weekly_vid: vid }).eq("id", c.id);
    if (error) setMsg(errText(error)); else { setWeekly(vid); setPicking(false); setMsg("Weekly Vachanamrut set ✓"); }
  };
  const leave = async () => {
    if (!confirm(`Leave ${c.name}?`)) return;
    await sb.from("circle_members").delete().eq("circle_id", c.id).eq("user_id", me);
    onBack();
  };

  return (
    <div className="pad">
      <header className="top"><button className="icon" onClick={onBack}><Icon name="back" /></button><div className="grow"><h1 className="h1">{c.name}</h1><p className="muted small">{c.mandir ?? "Circle"} · {rows?.length ?? "…"} members</p></div></header>
      <button className="card invite" onClick={invite}><span className="big">🔗</span><div className="grow"><b>Invite friends</b><p className="muted small">Code <b className="code">{c.code}</b> · tap to share</p></div></button>

      <section className="card hero">
        <p className="eyebrow">📖 This week's Vachanamrut</p>
        {wv ? (<><h2 className="gu">{wv.title}</h2><p className="muted small">{label(wv)}</p><button className="btn primary" onClick={() => nav.open(wv.id)}>Read & Sabha Replay →</button></>)
          : <p className="muted">{leader ? "Pick one for your circle to read together this week." : "Your circle leader hasn't picked one yet."}</p>}
        {leader && <button className="btn ghost" onClick={() => setPicking(!picking)}>{wv ? "Change" : "Pick Vachanamrut"}</button>}
        {picking && (
          <div>
            <input className="input" placeholder="Search: Gadhada I 37, Loya…" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="list short">
              {all.filter((v) => !q || label(v).toLowerCase().includes(q.toLowerCase()) || v.title.includes(q)).slice(0, 30).map((v) => (
                <li key={v.id}><button className="row" onClick={() => setWeek(v.id)}><span className="rt"><b>{label(v)}</b><span className="gu muted small">{v.title}</span></span></button></li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <p className="eyebrow">🏆 This week</p>
      {!rows && <div className="shimmer" />}
      <ol className="board">
        {rows?.map((r, i) => (
          <li key={r.user_id} className={r.user_id === me ? "me" : ""}>
            <span className="rank">{i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</span>
            <span className="avatar">{(r.name || "?")[0].toUpperCase()}</span>
            <span className="rt"><b>{r.name}{r.role === "leader" ? " 👑" : ""}</b><span className="muted small">@{r.username} · 🔥 {r.streak}</span></span>
            <b className="pts">{r.week_xp} XP</b>
          </li>
        ))}
      </ol>
      {msg && <p className="muted small">{msg}</p>}
      <button className="btn ghost danger" onClick={leave}>Leave circle</button>
    </div>
  );
}
