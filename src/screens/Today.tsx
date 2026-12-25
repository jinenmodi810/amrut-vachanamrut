import { useEffect, useState } from "react";
import type { Nav } from "../App";
import { daily, type Daily } from "../lib/api";
import { dailyIndex, label, type Vachanamrut } from "../lib/data";
import { award, level, setState, streak, today, useStore } from "../lib/store";

export default function Today({ all, nav }: { all: Vachanamrut[]; nav: Nav }) {
  const s = useStore((x) => x);
  const v = all[dailyIndex(all.length)];
  const [card, setCard] = useState<Daily | null>(null);
  const [err, setErr] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const done = s.dailyDone[today()] ?? {};
  const st = streak(s.activeDays);
  const lv = level(s.xp);
  const readCount = Object.keys(s.read).length;

  useEffect(() => {
    const key = `amrut:daily:${v.id}:${s.lang}`;
    const cached = localStorage.getItem(key);
    if (cached) { setCard(JSON.parse(cached)); return; }
    daily(v.id, s.lang).then((c) => { localStorage.setItem(key, JSON.stringify(c)); setCard(c); }).catch((e) => setErr(e.message));
  }, [v.id, s.lang]);

  const mark = (k: "challenge" | "quiz", xp: number) => {
    if (done[k]) return;
    setState((x) => ({ dailyDone: { ...x.dailyDone, [today()]: { ...x.dailyDone[today()], [k]: true } } }));
    award(xp);
  };

  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = (navigator as unknown as { standalone?: boolean }).standalone || matchMedia("(display-mode: standalone)").matches;
  const [hideInstall, setHideInstall] = useState(() => localStorage.getItem("amrut:install-hint") === "no");
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="pad">
      <header className="top">
        <div>
          <p className="muted small">{greet}{s.name ? `, ${s.name}` : ""} 🙏</p>
          <h1 className="h1">Jay Swaminarayan</h1>
        </div>
        <button className="streak" title="Your progress" onClick={() => nav.tab("me")}>🔥 {st}</button>
      </header>

      {isIOS && !standalone && !hideInstall && (
        <div className="card install">
          <img src="apple-touch-icon.png" alt="" />
          <div><b>Add Amrut to your Home Screen</b><p className="muted small">Tap <b>Share ⬆︎</b> below, then <b>Add to Home Screen</b>. Opens full-screen like a real app.</p></div>
          <button className="x" onClick={() => { localStorage.setItem("amrut:install-hint", "no"); setHideInstall(true); }}>✕</button>
        </div>
      )}

      <div className="stats">
        <div className="stat"><b>{lv.lvl}</b><span>{lv.title}</span><div className="bar"><i style={{ width: `${lv.pct * 100}%` }} /></div></div>
        <div className="stat"><b>{s.xp}</b><span>XP</span></div>
        <div className="stat"><b>{readCount}/273</b><span>read</span></div>
      </div>

      <section className="hero card">
        <p className="eyebrow">Today's Vachanamrut · {label(v)}</p>
        <h2 className="gu">{v.title}</h2>
        {!card && !err && <div className="shimmer" />}
        {err && <p className="muted small">Couldn't load today's card ({err}). You can still read it.</p>}
        {card && (
          <>
            <h3 className="headline">{card.headline}</h3>
            <blockquote className="vachan"><p className="gu">“{card.line_gujarati}”</p><p className="tr">{card.line_translation}</p></blockquote>
          </>
        )}
        <button className="btn primary" onClick={() => nav.open(v.id)}>Read full Vachanamrut →</button>
      </section>

      {card && (
        <>
          <section className="card">
            <p className="eyebrow">📜 Prasang</p>
            <p>{card.prasang}</p>
            <p className="eyebrow" style={{ marginTop: 14 }}>💡 What Maharaj teaches</p>
            <p>{card.meaning}</p>
          </section>

          <section className={`card challenge ${done.challenge ? "done" : ""}`}>
            <p className="eyebrow">🎯 Today's challenge</p>
            <p>{card.challenge}</p>
            <button className="btn" disabled={done.challenge} onClick={() => mark("challenge", 10)}>{done.challenge ? "Done ✓ +10 XP" : "I did it  +10 XP"}</button>
          </section>

          <section className="card">
            <p className="eyebrow">🧠 Quick quiz</p>
            <p><b>{card.quiz.q}</b></p>
            <div className="opts">
              {card.quiz.options.map((o, i) => {
                const show = picked !== null || done.quiz;
                const cls = show ? (i === card.quiz.answer ? "right" : i === picked ? "wrong" : "") : "";
                return <button key={i} className={`opt ${cls}`} disabled={show} onClick={() => { setPicked(i); if (i === card.quiz.answer) mark("quiz", 15); else setState((x) => ({ dailyDone: { ...x.dailyDone, [today()]: { ...x.dailyDone[today()], quiz: true } } })); }}>{o}</button>;
              })}
            </div>
          </section>
        </>
      )}

      <button className="card ask-cta" onClick={() => nav.tab("ask")}>
        <span className="big">🎙️</span>
        <div><b>Something on your mind?</b><p className="muted small">Ask by voice. Get an answer from the Vachanamrut.</p></div>
      </button>
    </div>
  );
}
