import { useEffect, useMemo, useState } from "react";
import type { Nav } from "../App";
import ScratchCard from "../components/ScratchCard";
import Stories, { type Slide } from "../components/Stories";
import { daily, loadIndex, reels as fetchReels, type Daily, type Reel } from "../lib/api";
import { dailyIndex, label, type Vachanamrut } from "../lib/data";
import { confetti } from "../lib/fx";
import { shareReel } from "../lib/share";
import { award, level, setState, streak, today, useStore } from "../lib/store";
import { sb } from "../lib/supabase";
import { PATHS, score, topMatch, type Index } from "../lib/themes";

const dayNum = () => Math.floor(Date.now() / 86400000);
const seenKey = (k: string) => `amrut:story:${k}:${today()}`;

async function reelsForId(id: number, lang: string): Promise<Reel[]> {
  const key = `amrut:reels:${id}:${lang}`;
  const c = localStorage.getItem(key);
  if (c) return JSON.parse(c);
  const r = (await fetchReels([id], lang as never)).reels;
  try { localStorage.setItem(key, JSON.stringify(r)); } catch { /* full */ }
  return r;
}

export default function Today({ all, nav }: { all: Vachanamrut[]; nav: Nav }) {
  const s = useStore((x) => x);
  const p = s.profile;
  const tags = p?.tags ?? {};
  const v = all[dailyIndex(all.length)];
  const [card, setCard] = useState<Daily | null>(null);
  const [index, setIndex] = useState<Index>({});
  const [mine, setMine] = useState<Reel | null>(null);
  const [mineErr, setMineErr] = useState(false);
  const [retry, setRetry] = useState(0);
  const [forYou, setForYou] = useState<Reel[]>([]);
  const [story, setStory] = useState<"today" | "foryou" | null>(null);
  const [revealed, setRevealed] = useState(() => localStorage.getItem(`amrut:scratch:${today()}`) === "1");
  const [unread, setUnread] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [, bump] = useState(0);
  const done = s.dailyDone[today()] ?? {};
  const st = p ? (p.last_active && new Date(`${p.last_active}T00:00`) >= new Date(Date.now() - 2 * 86400000) ? p.streak : 0) : streak(s.activeDays);
  const lv = level(p?.xp ?? s.xp);
  const activeToday = s.activeDays.includes(today());
  const bestPath = useMemo(() => [...PATHS].sort((a, b) => score(tags, b.themes) - score(tags, a.themes))[0], [JSON.stringify(tags)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    sb.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      sb.from("shares").select("id", { count: "exact", head: true }).eq("seen", false).eq("to_user", data.user.id).then(({ count }) => setUnread(count ?? 0));
    });
  }, []);

  // Today's shared Vachanamrut card (for Stories)
  useEffect(() => {
    const key = `amrut:daily:${v.id}:${s.lang}`;
    const c = localStorage.getItem(key);
    if (c) { setCard(JSON.parse(c)); return; }
    daily(v.id, s.lang).then((d) => { localStorage.setItem(key, JSON.stringify(d)); setCard(d); }).catch(() => {});
  }, [v.id, s.lang, retry]);

  // "Your vachan today" (scratch card) + "For you" story: personal picks from the theme index
  useEffect(() => {
    (async () => {
      setMineErr(false);
      let idx: Index = {};
      try { idx = await loadIndex(); } catch { /* fallback below */ }
      setIndex(idx);
      const ranked = all.map((x) => x.id).map((id) => ({ id, s: idx[id] ? score(tags, idx[id].themes) : 0 })).sort((a, b) => b.s - a.s || a.id - b.id);
      const top = ranked.slice(0, 21);
      const pick = top[dayNum() % top.length]?.id ?? v.id;
      try {
        const rs = await reelsForId(pick, s.lang);
        const r = rs[dayNum() % rs.length];
        if (r) setMine({ ...r, forYou: idx[pick] ? topMatch(tags, idx[pick].themes) : null });
        const others = [top[(dayNum() + 1) % top.length]?.id, top[(dayNum() + 2) % top.length]?.id].filter((x): x is number => !!x && x !== pick);
        const extra = (await Promise.all(others.map((id) => reelsForId(id, s.lang).catch(() => [])))).map((a) => a[0]).filter(Boolean) as Reel[];
        setForYou([...(r ? [r] : []), ...extra]);
      } catch { setMineErr(true); }
    })();
  }, [s.lang, all, JSON.stringify(tags), retry]); // eslint-disable-line react-hooks/exhaustive-deps

  const mark = (k: "challenge" | "quiz", xp: number) => {
    if (done[k]) return;
    setState((x) => ({ dailyDone: { ...x.dailyDone, [today()]: { ...x.dailyDone[today()], [k]: true } } }));
    award(xp, k);
  };

  const todaySlides: Slide[] = card ? [
    { theme: "sunrise", duration: 5000, body: <div className="st-cover"><span className="st-emoji">🪔</span><p className="eyebrow">Today's Vachanamrut</p><h1>{card.headline}</h1><p className="gu">{label(v)} · {v.title}</p><p className="st-hint">Tap to continue →</p></div> },
    { theme: "night", duration: 9000, body: <div className="st-vachan"><p className="eyebrow">The vachan</p><p className="gu big-q">“{card.line_gujarati}”</p><p className="tr">{card.line_translation}</p></div> },
    { theme: "ocean", duration: 9000, body: <div><p className="eyebrow">📜 What happened in the sabha</p><p className="st-text">{card.prasang}</p></div> },
    { theme: "lotus", duration: 9000, body: <div><p className="eyebrow">💡 What Maharaj is teaching</p><p className="st-text">{card.meaning}</p></div> },
    { theme: "forest", duration: 20000, body: (
      <div><p className="eyebrow">🧠 Quick check</p><p className="st-text"><b>{card.quiz.q}</b></p>
        <div className="opts">{card.quiz.options.map((o, k) => {
          const show = picked !== null || done.quiz;
          return <button key={k} className={`opt ${show ? (k === card.quiz.answer ? "right" : k === picked ? "wrong" : "") : ""}`} disabled={show}
            onClick={() => { setPicked(k); if (k === card.quiz.answer) { mark("quiz", 15); confetti(60); } else setState((x) => ({ dailyDone: { ...x.dailyDone, [today()]: { ...x.dailyDone[today()], quiz: true } } })); }}>{o}</button>;
        })}</div></div>) },
    { theme: "ember", duration: 20000, body: (
      <div className="st-cover"><p className="eyebrow">🎯 Your challenge today</p><h2>{card.challenge}</h2>
        <button className="btn primary" disabled={done.challenge} onClick={() => { mark("challenge", 10); confetti(80); }}>{done.challenge ? "Accepted ✓" : "I'll do it  +10 XP"}</button>
        <button className="btn ghost" onClick={() => { setStory(null); nav.open(v.id); }}>💬 Watch the full Sabha Replay</button></div>) },
  ] : [];

  const foryouSlides: Slide[] = forYou.map((r) => ({
    theme: r.theme, duration: 11000, body: (
      <div className="st-vachan"><span className="st-emoji">{r.emoji}</span><h1>{r.hook}</h1><p className="gu big-q">“{r.gujarati}”</p><p className="tr">{r.translation}</p><div className="reel-action">🎯 {r.action}</div>
        <button className="btn ghost" onClick={() => { setStory(null); nav.tab("reels"); }}>More reels like this →</button></div>),
  }));

  const bubbles = [
    { k: "today", icon: "🪔", label: "Today", ready: true, open: () => { if (card) setStory("today"); else setRetry((n) => n + 1); } },
    { k: "foryou", icon: "✨", label: "For you", ready: forYou.length > 0, open: () => setStory("foryou") },
    { k: "path", icon: bestPath.emoji, label: "My path", ready: true, open: () => nav.go(`path:${bestPath.id}`) },
    { k: "sabha", icon: "💬", label: "Sabha", ready: true, open: () => nav.open(v.id) },
    { k: "reels", icon: "🎬", label: "Reels", ready: true, open: () => nav.tab("reels") },
  ];
  const seen = (k: string) => localStorage.getItem(seenKey(k)) === "1";
  const markSeen = (k: string) => { localStorage.setItem(seenKey(k), "1"); bump((n) => n + 1); };

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = (navigator as unknown as { standalone?: boolean }).standalone || matchMedia("(display-mode: standalone)").matches;
  const [hideInstall, setHideInstall] = useState(() => localStorage.getItem("amrut:install-hint") === "no");

  return (
    <div className="pad home">
      <header className="top">
        <div className="grow"><p className="muted small">{greet}{p?.name ? `, ${p.name}` : ""} 🙏</p><h1 className="h1 shine">Jay Swaminarayan</h1></div>
        <div className="row-actions">
          <button className="icon" aria-label="Inbox" onClick={() => nav.go("inbox")}>📨{unread > 0 && <i className="dotbadge">{unread}</i>}</button>
          <button className={`streak ${activeToday ? "lit" : ""}`} onClick={() => nav.go("me")}><span className="flame">🔥</span> {st}</button>
        </div>
      </header>

      {!activeToday && st > 0 && hour >= 17 && (
        <button className="card risk" onClick={() => nav.tab("reels")}>⏳ <b>Your {st}-day streak ends at midnight.</b> Watch one reel to keep it alive →</button>
      )}

      <div className="bubbles">
        {bubbles.map((b) => (
          <button key={b.k} className={`bubble ${seen(b.k) ? "seen" : ""} ${b.ready ? "" : "wait"}`} disabled={!b.ready}
            onClick={() => { markSeen(b.k); b.open(); }}>
            <span className="ring"><span className="in">{b.icon}</span></span><small>{b.label}</small>
          </button>
        ))}
      </div>

      {isIOS && !standalone && !hideInstall && (
        <div className="card install">
          <img src="apple-touch-icon.png" alt="" />
          <div><b>Add Vachanamrut Sathi to your Home Screen</b><p className="muted small">Tap <b>Share ⬆︎</b>, then <b>Add to Home Screen</b>.</p></div>
          <button className="x" onClick={() => { localStorage.setItem("amrut:install-hint", "no"); setHideInstall(true); }}>✕</button>
        </div>
      )}

      <p className="eyebrow sec">Your vachan today</p>
      {!mine ? (
        <div className="scratch"><div className="mine t-night center">
          {mineErr ? <><p>Couldn't load your vachan.</p><button className="btn primary" onClick={() => setRetry((n) => n + 1)}>Try again</button></>
            : <><div className="logo big">🪔</div><p className="muted small">Choosing your vachan for today…</p><div className="shimmer" /></>}
        </div></div>
      ) : (
      <ScratchCard revealed={revealed} onReveal={() => { localStorage.setItem(`amrut:scratch:${today()}`, "1"); setRevealed(true); award(5, "scratch"); }}>
        {mine ? (
          <div className={`mine t-${mine.theme}`}>
            {mine.forYou && <div className="foryou">✨ For you · {mine.forYou}</div>}
            <span className="st-emoji">{mine.emoji}</span>
            <h2>{mine.hook}</h2>
            <p className="gu q">“{mine.gujarati}”</p>
            <p className="tr">{mine.translation}</p>
            <div className="reel-action">🎯 {mine.action}</div>
            <div className="mine-actions">
              <button className="btn sm" onClick={() => shareReel(mine)}>↗️ Share to story</button>
              <button className="btn sm" onClick={() => nav.open(mine.id)}>📖 {mine.name}</button>
            </div>
          </div>
        ) : null}
      </ScratchCard>
      )}

      <div className="stats">
        <div className="stat"><b>Lv {lv.lvl}</b><span>{lv.title}</span><div className="bar"><i style={{ width: `${lv.pct * 100}%` }} /></div></div>
        <div className="stat"><b>{p?.xp ?? s.xp}</b><span>XP</span></div>
        <div className="stat"><b>{Object.keys(s.read).length}/273</b><span>read</span></div>
      </div>

      <button className={`card path-card t-${bestPath.color}`} onClick={() => nav.go(`path:${bestPath.id}`)}>
        <span className="big">{bestPath.emoji}</span>
        <div className="grow"><span className="badge-pill">Your path</span><b>{bestPath.title}</b><p className="small">{bestPath.blurb}</p></div><span className="chev">›</span>
      </button>

      <div className="quick">
        <button className="card" onClick={() => nav.go("paths")}>🧭<b>All paths</b></button>
        <button className="card" onClick={() => nav.go("library")}>📖<b>Read all 273</b></button>
        <button className="card" onClick={() => nav.go("life")}>📝<b>Journal</b></button>
      </div>

      <button className="card ask-cta" onClick={() => nav.tab("ask")}>
        <span className="big">🎙️</span>
        <div><b>Something on your mind?</b><p className="muted small">Ask by voice. Get an answer from the Vachanamrut{index && Object.keys(index).length ? "" : ""}.</p></div>
      </button>

      {story === "today" && todaySlides.length > 0 && <Stories title={`Today · ${label(v)}`} slides={todaySlides} onClose={() => setStory(null)} onDone={() => award(5, "story")} />}
      {story === "foryou" && foryouSlides.length > 0 && <Stories title="For you" slides={foryouSlides} onClose={() => setStory(null)} onDone={() => award(5, "story")} />}
    </div>
  );
}
