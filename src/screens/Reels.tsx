import { useCallback, useEffect, useRef, useState } from "react";
import type { Nav } from "../App";
import { reels as fetchReels, type Reel } from "../lib/api";
import type { Vachanamrut } from "../lib/data";
import { speak, stopSpeaking } from "../lib/device";
import { award, getState, setState, today, useStore } from "../lib/store";

const BATCH = 3; // Vachanamruts per request → ~9 reels
const CACHE = "amrut:reels:";

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export default function Reels({ all, nav }: { all: Vachanamrut[]; nav: Nav }) {
  const lang = useStore((s) => s.lang);
  const liked = useStore((s) => s.likedReels);
  const [items, setItems] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [active, setActive] = useState(0);
  const [narrate, setNarrate] = useState(false);
  const loadingRef = useRef(false);
  const feed = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<string>());

  // Everyone gets their own shuffled walk through all 273 Vachanamruts.
  useEffect(() => {
    const ids = all.map((v) => v.id);
    if (getState().reelOrder.length !== ids.length) setState({ reelOrder: shuffled(ids.length).map((i) => ids[i - 1]), reelPos: 0 });
  }, [all]);

  const loadMore = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true; setLoading(true); setErr("");
    const { reelOrder, reelPos } = getState();
    const ids = [...Array(BATCH)].map((_, i) => reelOrder[(reelPos + i) % reelOrder.length]);
    try {
      const cached: Reel[] = [], missing: number[] = [];
      for (const id of ids) {
        const c = localStorage.getItem(`${CACHE}${id}:${lang}`);
        if (c) cached.push(...JSON.parse(c)); else missing.push(id);
      }
      let fresh: Reel[] = [];
      if (missing.length) {
        fresh = (await fetchReels(missing, lang)).reels;
        for (const id of missing) {
          const mine = fresh.filter((r) => r.id === id);
          if (mine.length) localStorage.setItem(`${CACHE}${id}:${lang}`, JSON.stringify(mine));
        }
      }
      const batch = [...cached, ...fresh].sort(() => Math.random() - 0.5);
      if (!batch.length) throw new Error("No reels came back. Tap to try again.");
      setItems((prev) => [...prev, ...batch.filter((r) => !prev.some((p) => p.key === r.key))]);
      setState({ reelPos: (reelPos + BATCH) % reelOrder.length });
    } catch (e) { setErr((e as Error).message); }
    finally { loadingRef.current = false; setLoading(false); }
  }, [lang]);

  useEffect(() => { setItems([]); setActive(0); }, [lang]);
  useEffect(() => { if (!items.length && getState().reelOrder.length) loadMore(); }, [items.length, loadMore]);
  useEffect(() => () => { stopSpeaking(); }, []);

  // Track which reel is on screen; prefetch near the end; XP for watching (max 20/day).
  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const i = Number((e.target as HTMLElement).dataset.i);
        setActive(i);
        const r = items[i];
        if (r && !seen.current.has(r.key)) {
          seen.current.add(r.key);
          const d = getState().reelXpDay[today()] ?? 0;
          if (d < 20) { award(2); setState((s) => ({ reelXpDay: { [today()]: (s.reelXpDay[today()] ?? 0) + 2 } })); }
        }
        if (i >= items.length - 3) loadMore();
      }
    }, { root: el, threshold: 0.6 });
    el.querySelectorAll(".reel").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [items, loadMore]);

  useEffect(() => {
    stopSpeaking();
    const r = items[active];
    if (narrate && r) speak(`${r.hook}. ${r.translation}. ${r.explain}. ${r.action}`, lang);
  }, [active, narrate]); // eslint-disable-line react-hooks/exhaustive-deps

  const like = (r: Reel) => setState((s) => ({ likedReels: s.likedReels.includes(r.key) ? s.likedReels.filter((k) => k !== r.key) : [...s.likedReels, r.key] }));
  const share = async (r: Reel) => {
    const text = `${r.hook}\n\n“${r.gujarati}”\n${r.translation}\n\n— Vachanamrut, ${r.name}`;
    try { if (navigator.share) await navigator.share({ text, url: location.href }); else { await navigator.clipboard.writeText(text); alert("Copied!"); } } catch { /* cancelled */ }
  };

  return (
    <div className="reels" ref={feed}>
      <div className="reels-top">
        <b>Reels</b>
        <button className={`pill ${narrate ? "on" : ""}`} onClick={() => setNarrate(!narrate)}>{narrate ? "🔊 Voice on" : "🔈 Voice off"}</button>
      </div>

      {items.map((r, i) => (
        <section key={r.key} data-i={i} className={`reel t-${r.theme} ${i === active ? "active" : ""}`} onDoubleClick={() => !liked.includes(r.key) && like(r)}>
          <div className="orb a" /><div className="orb b" />
          <div className="reel-body">
            <div className="reel-emoji">{r.emoji}</div>
            <h2 className="reel-hook">{r.hook}</h2>
            <blockquote className="reel-vachan"><p className="gu">“{r.gujarati}”</p><p>{r.translation}</p></blockquote>
            <p className="reel-explain">{r.explain}</p>
            <div className="reel-action">🎯 {r.action}</div>
          </div>
          <div className="reel-rail">
            <button onClick={() => like(r)}><span className={liked.includes(r.key) ? "liked" : ""}>{liked.includes(r.key) ? "❤️" : "🤍"}</span><small>Like</small></button>
            <button onClick={() => nav.askAbout(`Explain this from ${r.name} and how I can live it: "${r.gujarati}"`)}><span>🪔</span><small>Ask</small></button>
            <button onClick={() => nav.open(r.id)}><span>📖</span><small>Read</small></button>
            <button onClick={() => share(r)}><span>↗️</span><small>Share</small></button>
          </div>
          <div className="reel-foot"><b>{r.name}</b> · <span className="gu">{r.title}</span></div>
        </section>
      ))}

      {(loading || err || !items.length) && (
        <section className="reel t-night loading-reel">
          <div className="reel-body center">
            {err ? <><p>Couldn't load reels</p><p className="muted small">{err}</p><button className="btn primary" onClick={loadMore}>Try again</button></>
              : <><div className="logo big">🪔</div><p className="muted">Making fresh reels from the Vachanamrut…</p></>}
          </div>
        </section>
      )}
    </div>
  );
}
