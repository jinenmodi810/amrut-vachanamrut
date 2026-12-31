import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../components/Icon";
import type { Nav } from "../App";
import { SECTIONS, label, type Vachanamrut } from "../lib/data";
import { cachedLesson, lessonList } from "../lib/api";
import { award, useStore } from "../lib/store";
import { chime, confetti } from "../lib/fx";
import { lessonLang, t } from "../lib/i18n";
import { today } from "../lib/store";

const UNIT_EMOJI: Record<string, string> = {
  "Gadhada I": "🛕", Sarangpur: "🌳", Kariyani: "🌼", Loya: "🔥", Panchala: "🏞️", "Gadhada II": "🪔",
  Vartal: "🌸", Amdavad: "🏛️", "Gadhada III": "🪷", Jetalpur: "🌙", Additional: "📿",
};

/** The Learn path: all 273 Vachanamruts as a journey, unit by unit. */
export default function Learn({ all, nav, openLesson }: { all: Vachanamrut[]; nav: Nav; openLesson: (id: number) => void }) {
  const learned = useStore((s) => s.learned);
  const lang = lessonLang(useStore((s) => s.lang));
  const T = t(lang);
  const goal = useStore((s) => s.dailyGoal);
  const [meta, setMeta] = useState<Record<number, { emoji: string; title: string }>>({});
  const next = all.find((v) => !learned[v.id]) ?? all[0];
  const [sec, setSec] = useState<string>(next?.section ?? "Gadhada I");
  const [review, setReview] = useState(false);
  const currentRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { lessonList(lang).then(setMeta); }, [lang]);
  useEffect(() => { currentRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [sec]);

  const done = Object.keys(learned).length;
  const starsTotal = Object.values(learned).reduce((a, b) => a + b.stars, 0);
  const list = useMemo(() => all.filter((v) => v.section === sec), [all, sec]);
  const unitDone = list.filter((v) => learned[v.id]).length;
  const reviewable = Object.keys(learned).map(Number).filter((id) => cachedLesson(id, lang));

  const doneToday = Object.values(learned).filter((x) => x.day === today()).length;
  const daysLeft = Math.ceil((all.length - done) / Math.max(1, goal));
  const finish = new Date(Date.now() + daysLeft * 864e5).toLocaleDateString(lang === "en" ? undefined : lang === "gu" ? "gu-IN" : "hi-IN", { month: "long", day: "numeric", year: "numeric" });
  if (review) return <Review ids={reviewable} lang={lang} onClose={() => setReview(false)} />;

  return (
    <div className="pad learn">
      <header className="ig-head">
        <h1 className="h1 grow">{T.learn}</h1>
        <button className="ig-btn" aria-label="Search all Vachanamruts" onClick={() => nav.go("library")}><Icon name="search" size={24} /></button>
      </header>

      <div className="lr-hero">
        <div className="lr-stats">
          <div><b>{done}</b><small>{T.of} {all.length} {T.learned}</small></div>
          <div><b>⭐ {starsTotal}</b><small>{T.stars}</small></div>
          <div><b>{Math.round((done / Math.max(1, all.length)) * 100)}%</b><small>Vachanamrut</small></div>
        </div>
        <div className="lr-goal">
          <span className="lr-goal-dots">{[...Array(goal)].map((_, n) => <i key={n} className={n < doneToday ? "on" : ""} />)}</span>
          <b>{doneToday >= goal ? T.goalDone : `${T.today}: ${Math.min(doneToday, goal)}/${goal}`}</b>
        </div>
        <div className="lr-bar"><i style={{ width: `${(done / Math.max(1, all.length)) * 100}%` }} /></div>
        {next && (
          <button className="lr-continue" onClick={() => openLesson(next.id)}>
            <span className="lr-c-emoji">{meta[next.id]?.emoji ?? "🪔"}</span>
            <span className="grow"><small>{done ? T.continue : T.startJourney} · {label(next)}</small><b>{meta[next.id]?.title ?? next.title}</b></span>
            <span className="lr-play">▶</span>
          </button>
        )}
      </div>

      {done < all.length && <p className="lr-finish">🗓️ {T.finishBy} <b>{finish}</b></p>}

      {reviewable.length >= 2 && (
        <button className="lr-review" onClick={() => setReview(true)}>
          <span>🧠</span><span className="grow"><b>{T.review}</b><small>{T.reviewSub}</small></span><Icon name="chev" size={18} />
        </button>
      )}

      <div className="lr-units">
        {SECTIONS.map((s) => {
          const n = all.filter((v) => v.section === s);
          const d = n.filter((v) => learned[v.id]).length;
          return <button key={s} className={`lr-unit ${s === sec ? "on" : ""}`} onClick={() => setSec(s)}><span>{UNIT_EMOJI[s]}</span>{s}<small>{d}/{n.length}</small></button>;
        })}
      </div>

      <div className="lr-banner">
        <span className="lr-b-emoji">{UNIT_EMOJI[sec]}</span>
        <div><small>{T.unit} {SECTIONS.indexOf(sec as never) + 1}</small><b>{sec}</b><small>{unitDone}/{list.length} {T.lessons}{unitDone === list.length && list.length ? ` · ${T.complete} 🎉` : ""}</small></div>
      </div>

      <div className="lr-path">
        {list.map((v, n) => {
          const st = learned[v.id];
          const isNext = v.id === next?.id;
          const x = Math.round(Math.sin(n * 0.9) * 72);
          return (
            <div key={v.id} className="lr-row" style={{ transform: `translateX(${x}px)` }}>
              <button ref={isNext ? currentRef : undefined} className={`lr-node ${st ? "done" : ""} ${isNext ? "next" : ""}`} onClick={() => openLesson(v.id)} aria-label={label(v)}>
                {isNext && <span className="lr-start">{done ? T.next : T.start}</span>}
                <span className="lr-ic">{meta[v.id]?.emoji ?? (st ? "✓" : v.number)}</span>
              </button>
              <small className="lr-name">{v.number}{st ? <i>{"★".repeat(st.stars)}</i> : null}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Quick review: one question from each of 5 learned lessons. Spaced recall keeps it in memory. */
function Review({ ids, lang, onClose }: { ids: number[]; lang: "en" | "hi" | "gu"; onClose: () => void }) {
  const T = t(lang);
  const qs = useMemo(() => {
    const pick = [...ids].sort(() => Math.random() - 0.5).slice(0, 5);
    return pick.map((id) => { const l = cachedLesson(id, lang)!; const q = l.quiz[Math.floor(Math.random() * l.quiz.length)]; return { ...q, emoji: l.emoji, title: l.kid_title }; });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const q = qs[i];
  if (!q) {
    return (
      <div className="lesson"><div className="ls-stage fwd"><div className="ls-card center">
        <div className="ls-big">🧠</div><h1 className="ls-title">{T.reviewDone}</h1><p className="ls-idea">{right}/{qs.length} {T.remembered}</p>
        <button className="ls-go" onClick={onClose}>{T.backToLearn}</button>
      </div></div></div>
    );
  }
  return (
    <div className="lesson">
      <header className="ls-top"><button className="ls-x" aria-label="Close" onClick={onClose}><Icon name="x" size={24} /></button><div className="ls-prog"><i style={{ width: `${Math.max(4, (i / qs.length) * 100)}%` }} /></div></header>
      <div className="ls-stage fwd" key={i}><div className="ls-card">
        <p className="ls-eyebrow">{q.emoji} {q.title}</p>
        <h2 className="ls-h2">{q.q}</h2>
        <div className="ls-opts">
          {q.options.map((o, n) => <button key={n} disabled={pick !== null} className={`ls-opt ${pick === null ? "" : n === q.answer ? "right" : n === pick ? "wrong" : "dim"}`} onClick={() => { setPick(n); const ok = n === q.answer; chime(ok); if (ok) setRight((r) => r + 1); }}>{o}</button>)}
        </div>
        {pick !== null && <div className={`ls-why ${pick === q.answer ? "ok" : "no"}`}><b>{pick === q.answer ? T.youRemembered : T.hereAnswer}</b><p>{q.why}</p></div>}
      </div></div>
      <footer className="ls-foot"><button className="ls-go" disabled={pick === null} onClick={() => { if (i === qs.length - 1) { award(5 + right * 2, "review"); confetti(80); } setPick(null); setI(i + 1); }}>{pick === null ? T.choose : T.continue}</button></footer>
    </div>
  );
}
