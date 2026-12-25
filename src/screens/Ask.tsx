import Icon from "../components/Icon";
import { useEffect, useRef, useState } from "react";
import type { Nav } from "../App";
import { ask } from "../lib/api";
import { canListen, listen, speak, stopListening, stopSpeaking } from "../lib/device";
import { award, setState, useStore, type ChatTurn } from "../lib/store";

const STARTERS = [
  "I'm stressed about work. What does the Vachanamrut say?",
  "How do I control anger?",
  "Kal, karma, maya mujhe kya kar sakte hai?",
  "How do I stay focused during puja?",
  "I feel jealous of others' success",
];

export default function Ask({ nav, draft, clearDraft }: { nav: Nav; draft: string; clearDraft: () => void }) {
  const s = useStore((x) => x);
  const [input, setInput] = useState(draft);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { if (s.chat.length || busy) end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [s.chat.length, busy]);
  useEffect(() => { if (draft) clearDraft(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (q = input) => {
    q = q.trim();
    if (!q || busy) return;
    setErr(""); setInput(""); setBusy(true);
    const history = s.chat;
    setState((x) => ({ chat: [...x.chat, { role: "user", text: q }] }));
    try {
      const r = await ask({ question: q, lang: s.lang, history, profile: s.profile ? [s.profile.role, s.profile.age_range && `age ${s.profile.age_range}`, s.profile.struggles.length && `going through: ${s.profile.struggles.join(", ")}`, s.profile.goals.length && `wants: ${s.profile.goals.join(", ")}`, s.profile.about].filter(Boolean).join(". ") : s.about, life: s.useLife ? s.life : [] });
      setState((x) => ({ chat: [...x.chat, { role: "assistant", text: r.answer, data: r }] }));
      award(5);
      if (s.speakReplies) speak(r.answer, s.lang);
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  };

  const mic = async () => {
    if (listening) { await stopListening(); return; }
    setErr(""); setListening(true);
    try {
      const t = await listen(s.lang, setInput);
      setListening(false);
      if (t.trim()) send(t);
    } catch (e) { setErr((e as Error).message); setListening(false); }
  };

  return (
    <div className="ask">
      <header className="pad top">
        <div><h1 className="h1">Ask Sathi</h1><p className="muted small">Answers from the Vachanamrut{s.useLife && s.life.length ? ", shaped by your life notes" : ""}</p></div>
        <div className="row-actions">
          <button className={`icon ${s.speakReplies ? "on" : ""}`} onClick={() => { stopSpeaking(); setState({ speakReplies: !s.speakReplies }); }} aria-label="Read answers aloud"><Icon name={s.speakReplies ? "volume" : "mute"} size={20} /></button>
          {!!s.chat.length && <button className="icon" onClick={() => setState({ chat: [] })} aria-label="New chat"><Icon name="plus" size={20} /></button>}
        </div>
      </header>

      <div className="chat pad">
        {!s.chat.length && (
          <div className="empty">
            <div className="empty-ic"><Icon name="sparkles" size={34} stroke={1.6} /></div>
            <h2>What's on your mind?</h2>
            <p className="muted small">Speak or type. Sathi answers from the Vachanamrut, with the exact vachan and what to do today.</p>
            <div className="group starters">{STARTERS.map((t) => <button key={t} className="g-row" onClick={() => send(t)}><span className="g-ic c-soft"><Icon name="chat" size={17} /></span><span className="g-tx"><b>{t}</b></span><Icon name="chev" size={16} className="g-chev" /></button>)}</div>
          </div>
        )}
        {s.chat.map((t, i) => <Bubble key={i} t={t} nav={nav} lang={s.lang} />)}
        {busy && <div className="bubble bot"><span className="typing"><i /><i /><i /></span> <span className="muted small">Searching the Vachanamrut…</span></div>}
        {err && <p className="err">{err}</p>}
        <div ref={end} />
      </div>

      <div className="composer">
        {canListen() && <button className={`mic ${listening ? "live" : ""}`} onClick={mic} aria-label="Speak">{listening ? <Icon name="pause" size={20} /> : <Icon name="mic" size={21} />}</button>}
        <textarea rows={1} className="input" placeholder={listening ? "Listening…" : "Ask anything…"} value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="send" onClick={() => send()} disabled={!input.trim() || busy} aria-label="Send"><Icon name="send" size={20} stroke={2.4} /></button>
      </div>
    </div>
  );
}

function Bubble({ t, nav, lang }: { t: ChatTurn; nav: Nav; lang: string }) {
  if (t.role === "user") return <div className="bubble me">{t.text}</div>;
  const d = t.data;
  return (
    <div className="bubble bot">
      <p className="ans">{t.text}</p>
      {d?.quotes?.map((q, i) => (
        <button key={i} className="quote" onClick={() => nav.open(q.id)}>
          <span className="eyebrow">{q.name} ›</span>
          <span className="gu">“{q.gujarati}”</span>
          <span className="tr">{q.translation}</span>
        </button>
      ))}
      {!!d?.steps?.length && (
        <div className="steps"><p className="eyebrow">What to do</p><ol>{d.steps.map((x, i) => <li key={i}>{x}</li>)}</ol></div>
      )}
      {!!d?.refs?.length && (
        <div className="refs">{d.refs.map((r) => <button key={r.id} className="chip" onClick={() => nav.open(r.id)} title={r.why}>📖 {r.name}</button>)}</div>
      )}
      <button className="listen" onClick={() => speak(t.text, lang)}><Icon name="volume" size={15} /> Listen</button>
    </div>
  );
}
