import type React from "react";
import { useEffect, useMemo, useState } from "react";
import Icon from "../components/Icon";
import { lesson as fetchLesson, type Lesson as L } from "../lib/api";
import { label, type Vachanamrut } from "../lib/data";
import { award, getState, setState, today, useStore } from "../lib/store";
import { speak, stopSpeaking } from "../lib/device";
import { chime, confetti } from "../lib/fx";
import { sb } from "../lib/supabase";
import { lessonLang, t } from "../lib/i18n";

type Step =
  | { k: "intro" } | { k: "question" } | { k: "story"; i: number } | { k: "teach"; i: number }
  | { k: "line" } | { k: "words" } | { k: "example" } | { k: "memory" } | { k: "quiz"; i: number } | { k: "done" };

/** A Duolingo-style lesson: story → teachings → line → memory hook → quiz → stars. */
export default function Lesson({ v, next, onClose, onNext, onRead }: { v: Vachanamrut; next?: Vachanamrut; onClose: () => void; onNext: () => void; onRead: () => void }) {
  const appLang = useStore((s) => s.lang);
  const mode = useStore((s) => s.mode);
  const lang = lessonLang(appLang);
  const T = t(lang);
  const quick = mode === "quick";
  const [data, setData] = useState<L | null>(null);
  const [err, setErr] = useState("");
  const [try_, setTry] = useState(0);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [deeper, setDeeper] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const [flip, setFlip] = useState<number[]>([]);
  const [gain, setGain] = useState(0);

  useEffect(() => { setErr(""); fetchLesson(v.id, lang).then(setData).catch((e) => setErr(e.message || "Couldn't load")); }, [v.id, lang, try_]);
  useEffect(() => () => { stopSpeaking(); }, []);

  const steps: Step[] = useMemo(() => {
    if (!data) return [];
    const s: Step[] = [{ k: "intro" }];
    if (!quick) { s.push({ k: "question" }); data.story.forEach((_, n) => s.push({ k: "story", i: n })); }
    data.teachings.forEach((_, n) => s.push({ k: "teach", i: n }));
    if (data.gujarati) s.push({ k: "line" });
    if (!quick && data.words?.length) s.push({ k: "words" });
    if (!quick && data.example) s.push({ k: "example" });
    s.push({ k: "memory" });
    data.quiz.slice(0, quick ? 2 : 4).forEach((_, n) => s.push({ k: "quiz", i: n }));
    s.push({ k: "done" });
    return s;
  }, [data, quick]);

  const step = steps[i];
  const nq = data ? Math.min(data.quiz.length, quick ? 2 : 4) : 0;
  const stars = data ? (right >= nq ? 3 : right >= nq - 1 ? 2 : 1) : 0;

  const go = (d: 1 | -1) => {
    stopSpeaking(); setDir(d); setDeeper(false); setPick(null);
    const n = Math.max(0, Math.min(steps.length - 1, i + d));
    if (steps[n]?.k === "done" && d === 1) finish();
    setI(n);
  };
  const finish = () => {
    const prev = getState().learned[v.id]?.stars ?? 0;
    const best = Math.max(prev, stars);
    setState((s) => ({ learned: { ...s.learned, [v.id]: { stars: best, day: today() } }, read: { ...s.read, [v.id]: s.read[v.id] ?? today() } }));
    const xp = prev ? 5 : 20 + right * 5; setGain(xp);
    award(xp, "lesson");
    sb.auth.getUser().then(({ data: u }) => { if (u.user) sb.from("lesson_progress").upsert({ user_id: u.user.id, vid: v.id, stars: best, updated_at: new Date().toISOString() }); });
    setTimeout(() => confetti(stars === 3 ? 160 : 90), 250);
  };
  const read = (t: string) => speak(t, lang);

  if (err) return <div className="lesson"><Top onClose={onClose} p={0} /><div className="ls-center"><div className="ls-big">🙏</div><h2>{T.couldnt}</h2><p className="muted">{err}</p><button className="btn primary" onClick={() => setTry((n) => n + 1)}>{T.tryAgain}</button></div></div>;
  if (!data || !step) return <div className="lesson"><Top onClose={onClose} p={0} /><div className="ls-center"><div className="ls-big diya-pulse">🪔</div><p className="muted">{T.preparing} {label(v)}…</p><p className="muted tiny">{T.firstTime}</p></div></div>;

  const q = step.k === "quiz" ? data.quiz[step.i] : null;
  const answered = pick !== null;
  const canGo = step.k !== "quiz" || answered;

  let body: React.ReactNode = null;
  switch (step.k) {
    case "intro": body = (
      <div className="ls-card center">
        <div className="ls-big">{data.emoji}</div>
        <p className="ls-eyebrow">{label(v)}</p>
        <h1 className="ls-title">{data.kid_title}</h1>
        <p className="ls-idea">{data.big_idea}</p>
        <div className="ls-meta"><span>📍 {data.setting.place}</span><span>🗓️ {data.setting.when}</span></div>
        <p className="ls-scene">{data.setting.scene}</p>
      </div>); break;
    case "question": body = (
      <div className="ls-card">
        <p className="ls-eyebrow">{T.question}</p>
        <div className="ls-chat"><span className="ls-av">{data.question.asker === "Shriji Maharaj" ? "🙏" : "🙋"}</span><div><b>{data.question.asker}</b><p>{data.question.question}</p></div></div>
        <p className="muted small ls-hint">{T.hear}</p>
      </div>); break;
    case "story": { const st = data.story[step.i]; body = (
      <div className="ls-card center">
        <p className="ls-eyebrow">{T.story} · {step.i + 1}/{data.story.length}</p>
        <div className="ls-big">{st.emoji}</div>
        <p className="ls-story">{st.text}</p>
        <button className="ls-listen" onClick={() => read(st.text)}><Icon name="volume" size={18} /> {T.readToMe}</button>
      </div>); break; }
    case "teach": { const t = data.teachings[step.i]; body = (
      <div className="ls-card">
        <p className="ls-eyebrow">{T.teaching} {step.i + 1}</p>
        <div className="ls-teach-ic">{t.emoji}</div>
        <h2 className="ls-h2">{t.title}</h2>
        <p className="ls-story">{t.simple}</p>
        {deeper || quick ? <div className="ls-deeper"><b>{T.goDeeper}</b><p>{t.deeper}</p></div>
          : mode !== "kids" && <button className="ls-more" onClick={() => setDeeper(true)}>{T.goDeeperBtn}</button>}
      </div>); break; }
    case "line": body = (
      <div className="ls-card">
        <p className="ls-eyebrow">{T.words}</p>
        <blockquote className="ls-gu">“{data.gujarati}”</blockquote>
        <p className="ls-story">{data.translation}</p>
        <button className="ls-listen" onClick={() => read(data.translation)}><Icon name="volume" size={18} /> {T.listen}</button>
      </div>); break;
    case "words": body = (
      <div className="ls-card">
        <p className="ls-eyebrow">{T.satsangWords}</p>
        <div className="ls-words">
          {data.words.map((w, n) => (
            <button key={n} className={`ls-word ${flip.includes(n) ? "flipped" : ""}`} onClick={() => setFlip((f) => f.includes(n) ? f.filter((x) => x !== n) : [...f, n])}>
              <span className="front"><b>{w.word}</b><small>{T.tap}</small></span><span className="back">{w.meaning}</span>
            </button>
          ))}
        </div>
      </div>); break;
    case "example": body = (
      <div className="ls-card">
        <p className="ls-eyebrow">{T.inLife}</p>
        <div className="ls-big">🏫</div>
        <p className="ls-story">{data.example}</p>
        <p className="muted tiny">{T.exampleNote}</p>
      </div>); break;
    case "memory": body = (
      <div className="ls-card center memory">
        <p className="ls-eyebrow">{T.remember}</p>
        <div className="ls-key">{data.memory.keyword}</div>
        <p className="ls-rhyme">{data.memory.rhyme.split(/\n|; /).map((l, n) => <span key={n}>{l}</span>)}</p>
        <button className="ls-listen" onClick={() => read(`${data.memory.keyword}. ${data.memory.rhyme}`)}><Icon name="volume" size={18} /> {T.sayWithMe}</button>
        <p className="muted tiny">{T.say3}</p>
      </div>); break;
    case "quiz": body = (
      <div className="ls-card">
        <p className="ls-eyebrow">{T.quiz} · {step.i + 1}/{nq}</p>
        <h2 className="ls-h2">{q!.q}</h2>
        <div className="ls-opts">
          {q!.options.map((o, n) => {
            const cls = !answered ? "" : n === q!.answer ? "right" : n === pick ? "wrong" : "dim";
            return <button key={n} className={`ls-opt ${cls}`} disabled={answered} onClick={() => { setPick(n); const ok = n === q!.answer; chime(ok); if (ok) setRight((r) => r + 1); }}>{o}</button>;
          })}
        </div>
        {answered && <div className={`ls-why ${pick === q!.answer ? "ok" : "no"}`}><b>{pick === q!.answer ? T.correct : T.notQuite}</b><p>{q!.why}</p></div>}
      </div>); break;
    case "done": body = (
      <div className="ls-card center">
        <div className="ls-stars">{[0, 1, 2].map((n) => <span key={n} className={n < stars ? "on" : ""} style={{ animationDelay: `${0.25 + n * 0.22}s` }}>★</span>)}</div>
        <h1 className="ls-title">{T.lessonDone}</h1>
        <p className="ls-idea">{right} {T.of} {nq} {T.right} · +{gain} XP</p>
        <div className="ls-try"><b>{T.tryToday}</b><p>{data.try_today}</p></div>
        <button className="ls-more" onClick={onRead}>{T.readFull}</button>
      </div>); break;
  }

  return (
    <div className="lesson">
      <Top onClose={onClose} p={(i / (steps.length - 1)) * 100} />
      <div className={`ls-stage ${dir > 0 ? "fwd" : "back"}`} key={i}
        onClick={(e) => { if (step.k === "story" && (e.target as HTMLElement).tagName !== "BUTTON") go(1); }}>
        {body}
      </div>
      <footer className="ls-foot">
        {i > 0 && step.k !== "done" && step.k !== "quiz" && <button className="ls-backbtn" aria-label="Back" onClick={() => go(-1)}><Icon name="back" size={22} /></button>}
        {step.k === "done"
          ? next ? <button className="ls-go" onClick={onNext}>Next: {label(next)} →</button> : <button className="ls-go" onClick={onClose}>{T.done}</button>
          : <button className="ls-go" disabled={!canGo} onClick={() => go(1)}>{step.k === "quiz" ? (answered ? T.continue : T.choose) : step.k === "memory" ? T.startQuiz : T.continue}</button>}
      </footer>
    </div>
  );
}

function Top({ onClose, p }: { onClose: () => void; p: number }) {
  return (
    <header className="ls-top">
      <button className="ls-x" aria-label="Close" onClick={onClose}><Icon name="x" size={24} /></button>
      <div className="ls-prog"><i style={{ width: `${Math.max(4, p)}%` }} /></div>
    </header>
  );
}
