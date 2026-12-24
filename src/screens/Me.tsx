import { useState } from "react";
import type { Nav } from "../App";
import type { Vachanamrut } from "../lib/data";
import { scheduleReminder } from "../lib/device";
import { level, resetAll, setState, streak, useStore, type Lang } from "../lib/store";

const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" }, { id: "hinglish", label: "Hinglish" }, { id: "hi", label: "हिन्दी" }, { id: "gu", label: "ગુજરાતી" },
];

export default function Me({ all }: { all: Vachanamrut[]; nav: Nav }) {
  const s = useStore((x) => x);
  const [msg, setMsg] = useState("");
  const st = streak(s.activeDays);
  const lv = level(s.xp);
  const readN = Object.keys(s.read).length;
  const secDone = (sec: string) => all.filter((v) => v.section === sec).every((v) => s.read[v.id]);

  const badges = [
    { icon: "🌱", name: "First step", got: readN >= 1, hint: "Read 1 Vachanamrut" },
    { icon: "🔥", name: "7-day streak", got: st >= 7 || longest(s.activeDays) >= 7, hint: "7 days in a row" },
    { icon: "🌕", name: "30-day streak", got: longest(s.activeDays) >= 30, hint: "30 days in a row" },
    { icon: "📚", name: "25 read", got: readN >= 25, hint: "Read 25" },
    { icon: "🏔️", name: "Gadhada I", got: secDone("Gadhada I"), hint: "Finish Gadhada I" },
    { icon: "💯", name: "100 read", got: readN >= 100, hint: "Read 100" },
    { icon: "👑", name: "All 273", got: readN >= all.length, hint: "Read the whole Vachanamrut" },
    { icon: "🪔", name: "Seeker", got: s.chat.filter((c) => c.role === "user").length >= 10, hint: "Ask 10 questions" },
  ];

  const last14 = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d.toLocaleDateString("en-CA"); });

  const reminder = async (on: boolean, hour = s.reminder.hour, minute = s.reminder.minute) => {
    const ok = await scheduleReminder(on, hour, minute);
    if (!ok && on) { setMsg("Notifications aren't allowed. Turn them on in Settings."); return; }
    setState({ reminder: { on, hour, minute } });
    setMsg(on ? `Daily reminder set for ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` : "Reminder off");
  };

  return (
    <div className="pad">
      <h1 className="h1">{s.name || "Me"}</h1>
      <section className="card level">
        <div className="between"><b>Level {lv.lvl} · {lv.title}</b><span className="muted small">{lv.toNext} XP to next</span></div>
        <div className="bar big"><i style={{ width: `${lv.pct * 100}%` }} /></div>
        <div className="stats">
          <div className="stat"><b>🔥 {st}</b><span>streak</span></div>
          <div className="stat"><b>{longest(s.activeDays)}</b><span>best</span></div>
          <div className="stat"><b>{Math.round((readN / all.length) * 100)}%</b><span>of 273</span></div>
        </div>
        <div className="days">{last14.map((d) => <i key={d} className={s.activeDays.includes(d) ? "on" : ""} title={d} />)}</div>
      </section>

      <p className="eyebrow">Badges</p>
      <div className="badges">{badges.map((b) => <div key={b.name} className={`badge ${b.got ? "got" : ""}`} title={b.hint}><span>{b.icon}</span><b>{b.name}</b><small>{b.hint}</small></div>)}</div>

      <p className="eyebrow">Settings</p>
      <section className="card settings">
        <label>Answer language</label>
        <div className="chips">{LANGS.map((l) => <button key={l.id} className={`chip ${s.lang === l.id ? "on" : ""}`} onClick={() => setState({ lang: l.id })}>{l.label}</button>)}</div>

        <label className="toggle"><input type="checkbox" checked={s.reminder.on} onChange={(e) => reminder(e.target.checked)} /> Daily Vachanamrut reminder</label>
        {s.reminder.on && (
          <input type="time" className="input" value={`${String(s.reminder.hour).padStart(2, "0")}:${String(s.reminder.minute).padStart(2, "0")}`}
            onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); reminder(true, h, m); }} />
        )}
        {msg && <p className="muted small">{msg}</p>}

        <label className="toggle"><input type="checkbox" checked={s.speakReplies} onChange={(e) => setState({ speakReplies: e.target.checked })} /> Read answers aloud</label>

        <div className="between">
          <button className="btn ghost" onClick={() => { const blob = new Blob([JSON.stringify({ ...s, translations: undefined }, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "amrut-backup.json"; a.click(); }}>Export my data</button>
          <button className="btn ghost danger" onClick={() => { if (confirm("Delete all your notes, chats and progress from this phone?")) resetAll(); }}>Delete everything</button>
        </div>
      </section>
      <p className="muted tiny center">Vachanamrut text: original Gujarati (1819–1829). English and Hindi are AI translations. Answers are AI explanations — for important decisions, also speak with your sants and elders.</p>
    </div>
  );
}

function longest(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0, run = 0, prev = "";
  for (const d of sorted) {
    const p = new Date(`${d}T00:00`); p.setDate(p.getDate() - 1);
    run = prev === p.toLocaleDateString("en-CA") ? run + 1 : 1;
    best = Math.max(best, run); prev = d;
  }
  return best;
}
