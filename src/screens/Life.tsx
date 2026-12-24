import { useState } from "react";
import type { Nav } from "../App";
import { setState, today, useStore } from "../lib/store";

const MOODS = ["😊 Peaceful", "😟 Worried", "😤 Angry", "😔 Low", "🙏 Grateful", "😵 Stressed", "💪 Motivated"];

export default function Life({ nav }: { nav: Nav }) {
  const s = useStore((x) => x);
  const [text, setText] = useState("");
  const [mood, setMood] = useState<string | undefined>();
  const [editProfile, setEditProfile] = useState(false);
  const [profile, setProfile] = useState(s.profile);

  const add = () => {
    if (!text.trim()) return;
    setState((x) => ({ life: [...x.life, { id: crypto.randomUUID(), date: today(), text: text.trim(), mood }] }));
    setText(""); setMood(undefined);
  };

  return (
    <div className="pad">
      <h1 className="h1">My Life</h1>
      <p className="muted small">🔒 Private journal, stored only on this phone. When you ask a question, your recent notes are sent along (not saved on the server) so answers fit your life.</p>

      <section className="card">
        <div className="between"><p className="eyebrow">About me</p><button className="link" onClick={() => { if (editProfile) setState({ profile }); setEditProfile(!editProfile); }}>{editProfile ? "Save" : "Edit"}</button></div>
        {editProfile
          ? <textarea className="input" rows={3} value={profile} onChange={(e) => setProfile(e.target.value)} placeholder="Who you are, what you do, your goals" />
          : <p className={s.profile ? "" : "muted"}>{s.profile || "Add a few lines about yourself."}</p>}
      </section>

      <section className="card">
        <p className="eyebrow">What's going on today?</p>
        <div className="chips">{MOODS.map((m) => <button key={m} className={`chip ${mood === m ? "on" : ""}`} onClick={() => setMood(mood === m ? undefined : m)}>{m}</button>)}</div>
        <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Big deadline this week, not sleeping well, fought with my brother…" />
        <div className="between">
          <label className="toggle"><input type="checkbox" checked={s.useLife} onChange={(e) => setState({ useLife: e.target.checked })} /> Use my notes in answers</label>
          <button className="btn primary" onClick={add} disabled={!text.trim()}>Save note</button>
        </div>
      </section>

      {[...s.life].reverse().map((e) => (
        <div key={e.id} className="card entry">
          <div className="between"><span className="muted small">{e.date} {e.mood ?? ""}</span>
            <span>
              <button className="link" onClick={() => nav.askAbout(`Here's what's happening: "${e.text}"${e.mood ? ` I feel ${e.mood.split(" ")[1].toLowerCase()}.` : ""} What does the Vachanamrut say, and what should I do?`)}>Ask 🪔</button>
              <button className="link danger" onClick={() => setState((x) => ({ life: x.life.filter((y) => y.id !== e.id) }))}>Delete</button>
            </span>
          </div>
          <p>{e.text}</p>
        </div>
      ))}
    </div>
  );
}
