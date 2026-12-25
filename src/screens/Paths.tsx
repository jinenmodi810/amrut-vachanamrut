import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import type { Nav } from "../App";
import { daily, loadIndex, type Daily } from "../lib/api";
import { label, type Vachanamrut } from "../lib/data";
import { award, useStore } from "../lib/store";
import { confetti } from "../lib/fx";
import { sb } from "../lib/supabase";
import { PATHS, pathDays, score, type Index } from "../lib/themes";

type Progress = Record<string, number[]>;

async function loadProgress(): Promise<Progress> {
  const { data } = await sb.from("path_progress").select("path_id, days_done");
  return Object.fromEntries((data ?? []).map((r) => [r.path_id, r.days_done as number[]]));
}

/** 7-day guided journeys for a struggle, built from the theme index. */
export default function Paths({ all, nav, openId, onBack }: { all: Vachanamrut[]; nav: Nav; openId?: string; onBack: () => void }) {
  const tags = useStore((s) => s.profile?.tags ?? {});
  const lang = useStore((s) => s.lang);
  const [index, setIndex] = useState<Index | null>(null);
  const [progress, setProgress] = useState<Progress>({});
  const [pid, setPid] = useState<string | undefined>(openId);
  const [day, setDay] = useState<number | null>(null);
  const [card, setCard] = useState<Daily | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => { loadIndex().then(setIndex).catch((e) => setErr(e.message)); loadProgress().then(setProgress); }, []);
  const ids = all.map((v) => v.id);
  const path = PATHS.find((p) => p.id === pid);
  const days = path && index ? pathDays(path, index, ids) : [];
  const vid = day !== null ? days[day] : undefined;

  useEffect(() => {
    if (vid === undefined) return;
    setCard(null); setErr("");
    const key = `amrut:daily:${vid}:${lang}`;
    const c = localStorage.getItem(key);
    if (c) { setCard(JSON.parse(c)); return; }
    daily(vid, lang).then((d) => { localStorage.setItem(key, JSON.stringify(d)); setCard(d); }).catch((e) => setErr(e.message));
  }, [vid, lang]);

  const complete = async (d: number) => {
    if (!path) return;
    const cur = progress[path.id] ?? [];
    if (cur.includes(d)) return;
    const next = [...cur, d];
    setProgress({ ...progress, [path.id]: next });
    const { data: u } = await sb.auth.getUser();
    await sb.from("path_progress").upsert({ user_id: u.user!.id, path_id: path.id, days_done: next });
    award(next.length === 7 ? 50 : 15, "path");
    confetti(next.length === 7 ? 200 : 60);
  };

  // ----- one day -----
  if (path && day !== null && vid !== undefined) {
    const v = all.find((x) => x.id === vid)!;
    const done = (progress[path.id] ?? []).includes(day);
    return (
      <div className="pad">
        <header className="top"><button className="icon" onClick={() => setDay(null)}><Icon name="back" /></button><div className="grow"><p className="eyebrow">{path.emoji} {path.title} · Day {day + 1} of 7</p><h1 className="h1 gu">{v.title}</h1></div></header>
        <p className="muted small">{label(v)}{index?.[vid]?.summary ? ` — ${index[vid].summary}` : ""}</p>
        {!card && !err && <><div className="shimmer" /><div className="shimmer" /></>}
        {err && <p className="err">{err}</p>}
        {card && (
          <>
            <section className="card hero">
              <h3 className="headline">{card.headline}</h3>
              <blockquote className="vachan"><p className="gu">“{card.line_gujarati}”</p><p className="tr">{card.line_translation}</p></blockquote>
            </section>
            <section className="card"><p className="eyebrow">📜 Prasang</p><p>{card.prasang}</p><p className="eyebrow" style={{ marginTop: 14 }}>💡 For your path</p><p>{card.meaning}</p></section>
            <section className={`card challenge ${done ? "done" : ""}`}><p className="eyebrow">🎯 Today's step</p><p>{card.challenge}</p>
              <button className={`btn ${done ? "" : "primary"}`} disabled={done} onClick={() => complete(day)}>{done ? "Done ✓" : "I did it  +15 XP"}</button></section>
          </>
        )}
        <div className="reader-actions">
          <button className="btn" onClick={() => nav.open(vid)}>📖 Read / 💬 Sabha Replay</button>
          <button className="btn" onClick={() => nav.askAbout(`I'm on the "${path.title}" path. Help me apply ${label(v)} to my situation.`)}>🪔 Ask</button>
        </div>
      </div>
    );
  }

  // ----- one path -----
  if (path) {
    const done = progress[path.id] ?? [];
    return (
      <div className="pad">
        <header className="top"><button className="icon" onClick={() => { setPid(undefined); if (openId) onBack(); }}><Icon name="back" /></button><span /></header>
        <section className={`card path-hero t-${path.color}`}><span className="big">{path.emoji}</span><h1 className="h1">{path.title}</h1><p>{path.blurb}</p>
          <div className="bar big"><i style={{ width: `${(done.length / 7) * 100}%` }} /></div><small>{done.length}/7 days</small></section>
        {!index && <div className="shimmer" />}
        {index && days.length < 7 && <p className="muted small">Still preparing this path — the Vachanamrut index is being built. Check back in a few minutes.</p>}
        <ul className="list">
          {days.map((id, i) => {
            const v = all.find((x) => x.id === id)!;
            const unlocked = i === 0 || done.includes(i - 1) || done.includes(i);
            return (
              <li key={id}>
                <button className="row" disabled={!unlocked} onClick={() => setDay(i)}>
                  <span className={`dot ${done.includes(i) ? "on" : ""}`}>{done.includes(i) ? "✓" : unlocked ? i + 1 : "🔒"}</span>
                  <span className="rt"><b>Day {i + 1} · {label(v)}</b><span className="muted small">{index?.[id]?.situations?.[0] ?? v.title}</span></span>
                  <span className="chev"><Icon name="chev" size={18} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // ----- all paths, best fit first -----
  const sorted = [...PATHS].sort((a, b) => score(tags, b.themes) - score(tags, a.themes));
  return (
    <div className="pad">
      <header className="top"><button className="icon" onClick={onBack}><Icon name="back" /></button><h1 className="h1 grow">Struggle Paths</h1></header>
      <p className="muted small">7 days. One vachan, one prasang, one small step each day.</p>
      {sorted.map((p, i) => {
        const d = progress[p.id]?.length ?? 0;
        return (
          <button key={p.id} className={`card path-card t-${p.color}`} onClick={() => setPid(p.id)}>
            <span className="big">{p.emoji}</span>
            <div className="grow"><b>{p.title}</b>{i < 2 && Object.keys(tags).length > 0 && <span className="badge-pill">For you</span>}<p className="small">{p.blurb}</p>
              {d > 0 && <div className="bar"><i style={{ width: `${(d / 7) * 100}%` }} /></div>}</div>
          </button>
        );
      })}
    </div>
  );
}
