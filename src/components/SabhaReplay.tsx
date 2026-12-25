import { useEffect, useRef, useState } from "react";
import { replay as fetchReplay, type Replay } from "../lib/api";
import type { Lang } from "../lib/store";

const AVATAR: Record<string, string> = { maharaj: "🙏", sant: "🧡", devotee: "🙂", narrator: "📜" };

/** The Vachanamrut as a group chat. Messages appear one by one, like reading a live chat. */
export default function SabhaReplay({ id, lang }: { id: number; lang: Lang }) {
  const [data, setData] = useState<Replay | null>(null);
  const [err, setErr] = useState("");
  const [shown, setShown] = useState(1);
  const [auto, setAuto] = useState(true);
  const [tries, setTries] = useState(0);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const key = `amrut:replay:${id}:${lang}`;
    const c = localStorage.getItem(key);
    if (c) { setData(JSON.parse(c)); return; }
    setErr("");
    fetchReplay(id, lang).then((d) => { try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* full */ } setData(d); }).catch((e) => setErr(e.message));
  }, [id, lang, tries]);

  useEffect(() => {
    if (!data || !auto || shown >= data.messages.length) return;
    const next = data.messages[shown - 1]?.text.length ?? 40;
    const t = setTimeout(() => setShown((n) => n + 1), Math.min(2600, 700 + next * 18));
    return () => clearTimeout(t);
  }, [data, shown, auto]);

  useEffect(() => { if (shown > 1) end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [shown]);

  if (err) return <div className="replay"><p className="muted small">Couldn't load the Sabha Replay ({err}). Long discourses can take a minute the first time.</p><button className="btn sm" onClick={() => setTries((n) => n + 1)}>Try again</button></div>;
  if (!data) return <div className="replay"><p className="muted small">Setting up the sabha… (first time takes ~30s)</p><div className="shimmer" /><div className="shimmer" /><div className="shimmer" /></div>;

  const done = shown >= data.messages.length;
  return (
    <div className="replay">
      <div className="replay-head"><b>💬 Sabha · {data.messages.filter((m, i, a) => a.findIndex((x) => x.speaker === m.speaker) === i).length} people</b><span className="muted tiny">{data.setting}</span></div>
      {data.messages.slice(0, shown).map((m, i) => (
        m.kind === "narrator"
          ? <p key={i} className="narr">{m.text}</p>
          : <div key={i} className={`msg ${m.kind}`}>
              <span className="av">{AVATAR[m.kind]}</span>
              <div className="bub"><b>{m.speaker}</b><p>{m.text}</p></div>
            </div>
      ))}
      {!done && <div className="msg typing-row"><span className="typing"><i /><i /><i /></span></div>}
      <div className="replay-ctl">
        {!done && <button className="btn sm" onClick={() => setShown(data.messages.length)}>Show all</button>}
        {!done && <button className="btn sm ghost" onClick={() => setAuto(!auto)}>{auto ? "⏸ Pause" : "▶ Play"}</button>}
        {!auto && !done && <button className="btn sm" onClick={() => setShown((n) => n + 1)}>Next ›</button>}
      </div>
      {done && <div className="takeaway">✨ <b>Takeaway:</b> {data.takeaway}</div>}
      <p className="muted tiny">AI retelling of the original Gujarati as a chat. Tap ગુ above for the exact text.</p>
      <div ref={end} />
    </div>
  );
}
