import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import type { Nav } from "../App";
import { translate } from "../lib/api";
import { label, paragraphs, type Vachanamrut } from "../lib/data";
import { speak, stopSpeaking } from "../lib/device";
import { award, setState, today, useStore } from "../lib/store";
import SabhaReplay from "../components/SabhaReplay";

const LANGS = [{ id: "gu", l: "ગુ" }, { id: "en", l: "EN" }, { id: "hi", l: "हि" }] as const;

export default function Reader({ v, all, nav, onBack }: { v: Vachanamrut; all: Vachanamrut[]; nav: Nav; onBack: () => void }) {
  const s = useStore((x) => x);
  const lang = s.readLang;
  const key = `${v.id}:${lang}`;
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState<"replay" | "text">("replay");
  const [tr, setTr] = useState<string | null>(() => localStorage.getItem(`amrut:tr:${key}`));
  useEffect(() => { setTr(localStorage.getItem(`amrut:tr:${key}`)); }, [key]);
  const text = lang === "gu" ? v.text : tr;
  const isRead = !!s.read[v.id];
  const saved = s.bookmarks.includes(v.id);
  const idx = all.findIndex((x) => x.id === v.id);

  useEffect(() => {
    if (lang === "gu" || localStorage.getItem(`amrut:tr:${key}`) || mode !== "text") return;
    setLoading(true); setErr("");
    translate(v.id, lang)
      .then((r) => { try { localStorage.setItem(`amrut:tr:${key}`, r.text); } catch { /* full */ } setTr(r.text); })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [key, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { stopSpeaking(); }, []);

  const markRead = () => {
    if (isRead) return;
    setState((x) => ({ read: { ...x.read, [v.id]: today() } }));
    award(20, "read");
  };

  const toggleAudio = async () => {
    if (playing) { await stopSpeaking(); setPlaying(false); return; }
    if (!text) return;
    setPlaying(true);
    await speak(text, lang);
    setPlaying(false);
  };

  return (
    <div className="reader">
      <header className="rbar">
        <button className="icon" onClick={onBack}><Icon name="back" /></button>
        <div className="seg">{LANGS.map((l) => <button key={l.id} className={lang === l.id ? "on" : ""} onClick={() => setState({ readLang: l.id })}>{l.l}</button>)}</div>
        <button className="icon" onClick={toggleAudio} aria-label="Listen"><Icon name={playing ? "pause" : "volume"} size={20} /></button>
        <button className="icon" onClick={() => setState((x) => ({ bookmarks: saved ? x.bookmarks.filter((b) => b !== v.id) : [...x.bookmarks, v.id] }))}><Icon name="bookmark" size={20} fill={saved} /></button>
      </header>

      <div className="pad">
        <p className="eyebrow">{label(v)} · {v.date}</p>
        <h1 className="h1 gu">{v.title}</h1>
        <div className="seg mode">
          <button className={mode === "replay" ? "on" : ""} onClick={() => setMode("replay")}>💬 Sabha Replay</button>
          <button className={mode === "text" ? "on" : ""} onClick={() => setMode("text")}>📖 Full text</button>
        </div>
        {mode === "replay" && <SabhaReplay id={v.id} lang={s.lang} />}
        {mode === "text" && lang !== "gu" && <p className="muted tiny">AI translation of the original Gujarati. Tap ગુ to read the original.</p>}

        {mode === "text" && <><div className="font">
          <button onClick={() => setState({ fontSize: Math.max(14, s.fontSize - 2) })}>A−</button>
          <button onClick={() => setState({ fontSize: Math.min(28, s.fontSize + 2) })}>A+</button>
        </div>

        {loading && <><p className="muted small">Translating… (first time only, then it's instant)</p><div className="shimmer" /><div className="shimmer" /></>}
        {err && <p className="muted small">Couldn't translate right now: {err}</p>}
        {text && (
          <article className={`text ${lang === "gu" ? "gu" : ""}`} style={{ fontSize: s.fontSize }}>
            {paragraphs(text).map((p, i) => <p key={i}>{p}</p>)}
          </article>
        )}</>}

        <div className="reader-actions">
          <button className={`btn ${isRead ? "" : "primary"}`} onClick={markRead} disabled={isRead}>{isRead ? `Read ✓` : "Mark as read  +20 XP"}</button>
          <button className="btn" onClick={() => nav.askAbout(`Explain ${label(v)} simply. How can I apply it in my life today?`)}>🪔 Ask about this</button>
        </div>
        <div className="pager">
          {idx > 0 && <button className="btn ghost" onClick={() => nav.open(all[idx - 1].id)}>‹ {label(all[idx - 1])}</button>}
          {idx < all.length - 1 && <button className="btn ghost" onClick={() => { markRead(); nav.open(all[idx + 1].id); }}>{label(all[idx + 1])} ›</button>}
        </div>
      </div>
    </div>
  );
}
