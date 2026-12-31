import { useCallback, useEffect, useRef, useState } from "react";
import type { Nav } from "../App";
import Icon from "../components/Icon";
import Scene from "../components/Scene";
import ShareSheet from "../components/ShareSheet";
import { loadIndex, reels as fetchReels, type Reel } from "../lib/api";
import type { Vachanamrut } from "../lib/data";
import { toggleSave } from "../lib/saves";
import { setState, useStore } from "../lib/store";
import { PATHS, rankFor, score, topMatch, type Index } from "../lib/themes";

const BATCH = 2; // Vachanamruts per load → 6 posts
const CACHE = "amrut:reels:";

/** Home feed: Instagram-style square posts, one vachan each, picked for this person. */
export default function Feed({ all, nav, skip }: { all: Vachanamrut[]; nav: Nav; skip?: number }) {
  const lang = useStore((s) => s.lang);
  const tags = useStore((s) => s.profile?.tags ?? {});
  const savedKeys = useStore((s) => s.savedKeys);
  const tagsKey = JSON.stringify(tags);
  const [posts, setPosts] = useState<Reel[]>([]);
  const [err, setErr] = useState("");
  const [sharing, setSharing] = useState<Reel | null>(null);
  const order = useRef<number[]>([]);
  const pos = useRef(0);
  const index = useRef<Index>({});
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true; setErr("");
    try {
      if (!order.current.length) {
        try { index.current = await loadIndex(); } catch { index.current = {}; }
        order.current = rankFor(JSON.parse(tagsKey), index.current, all.map((v) => v.id).filter((id) => id !== skip), new Set());
      }
      const ids = order.current.slice(pos.current, pos.current + BATCH);
      if (!ids.length) return;
      const out: Reel[] = [], missing: number[] = [];
      for (const id of ids) { const c = localStorage.getItem(`${CACHE}${id}:${lang}`); if (c) out.push(...JSON.parse(c)); else missing.push(id); }
      if (missing.length) {
        const fresh = (await fetchReels(missing, lang)).reels;
        for (const id of missing) { const mine = fresh.filter((r) => r.id === id); if (mine.length) try { localStorage.setItem(`${CACHE}${id}:${lang}`, JSON.stringify(mine)); } catch { /* full */ } }
        out.push(...fresh);
      }
      const t = JSON.parse(tagsKey);
      const batch = ids.flatMap((id) => out.filter((r) => r.id === id)).map((r) => ({ ...r, forYou: index.current[r.id] ? topMatch(t, index.current[r.id].themes) : null }));
      pos.current += BATCH;
      setPosts((p) => [...p, ...batch.filter((r) => !p.some((x) => x.key === r.key))]);
    } catch (e) { setErr((e as Error).message); }
    finally { busy.current = false; }
  }, [all, lang, tagsKey, skip]);

  useEffect(() => { setPosts([]); order.current = []; pos.current = 0; }, [lang, tagsKey]);
  useEffect(() => { if (!posts.length) loadMore(); }, [posts.length, loadMore]);
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) loadMore(); }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore]);

  const path = [...PATHS].sort((a, b) => score(tags, b.themes) - score(tags, a.themes));

  return (
    <div className="feed">
      {posts.map((r, i) => (
        <div key={r.key}>
          <Post r={r} saved={savedKeys.includes(r.key)} onShare={() => setSharing(r)}
            onAsk={() => nav.askAbout(`Explain this from ${r.name} and how I can live it: "${r.gujarati}"`)} onOpen={() => nav.open(r.id)} />
          {i % 6 === 5 && path[(i / 6) | 0] && (
            <button className="post-path" onClick={() => nav.go(`path:${path[(i / 6) | 0].id}`)}>
              <span className="pp-emoji">{path[(i / 6) | 0].emoji}</span>
              <span className="grow"><small>7-day path for you</small><b>{path[(i / 6) | 0].title}</b></span>
              <span className="pp-go">Start</span>
            </button>
          )}
        </div>
      ))}
      {err && <div className="feed-err"><p className="muted small">Couldn't load more ({err})</p><button className="btn sm" onClick={loadMore}>Try again</button></div>}
      <div ref={sentinel} className="feed-sentinel">{!err && <span className="spinner" />}</div>
      {sharing && <ShareSheet reel={sharing} onClose={() => setSharing(null)} />}
    </div>
  );
}

function Post({ r, saved, onShare, onAsk, onOpen }: { r: Reel; saved: boolean; onShare: () => void; onAsk: () => void; onOpen: () => void }) {
  const liked = useStore((s) => s.likedReels.includes(r.key));
  const [more, setMore] = useState(false);
  const [pop, setPop] = useState(0);
  const [live, setLive] = useState(false);
  const media = useRef<HTMLDivElement>(null);
  const lastTap = useRef(0);
  const like = (on = !liked) => setState((s) => ({ likedReels: on ? [...new Set([...s.likedReels, r.key])] : s.likedReels.filter((k) => k !== r.key) }));

  useEffect(() => { // only animate the scene while the post is on screen
    const el = media.current; if (!el) return;
    const io = new IntersectionObserver((e) => setLive(e[0].isIntersecting), { threshold: 0.3 });
    io.observe(el); return () => io.disconnect();
  }, []);

  return (
    <article className="post">
      <header className="post-head">
        <span className="rc-av dark">ॐ</span>
        <span className="grow"><b>vachanamrut</b><small>{r.name}</small></span>
        <button className="ig-btn sm" onClick={onOpen} aria-label="Open"><Icon name="book" size={20} /></button>
      </header>
      <div ref={media} className={`post-media t-${r.theme} ${live ? "live" : ""}`}
        onPointerUp={() => { const n = Date.now(); if (n - lastTap.current < 300) { like(true); setPop(n); lastTap.current = 0; } else lastTap.current = n; }}>
        <Scene theme={r.theme} seed={r.id * 3 + Number(r.key.split("-")[1] ?? 0)} />
        <div className="reel-shade" />
        <div className="pm-text">
          <h3>{r.hook}</h3>
          <p className="gu">“{r.gujarati}”</p>
        </div>
        {pop > 0 && <span key={pop} className="heart-pop center"><Icon name="heart" size={92} fill stroke={0} /></span>}
      </div>
      <div className="post-actions">
        <button onClick={() => like()} className={liked ? "on-like" : ""} aria-label="Like"><Icon name="heart" size={26} fill={liked} stroke={liked ? 0 : 1.9} /></button>
        <button onClick={onAsk} aria-label="Ask"><Icon name="chat" size={25} /></button>
        <button onClick={onShare} aria-label="Share"><Icon name="paper" size={24} /></button>
        <span className="grow" />
        <button onClick={() => toggleSave(r)} aria-label="Save"><Icon name="bookmark" size={25} fill={saved} /></button>
      </div>
      {r.forYou && <p className="post-tag">For you · {r.forYou}</p>}
      <p className={`post-cap ${more ? "open" : ""}`} onClick={() => setMore(true)}>
        <b>vachanamrut</b> {r.translation} {more ? <>{r.explain} <b>Try today:</b> {r.action}</> : <span className="muted">… more</span>}
      </p>
      <button className="post-link" onClick={onOpen}>Read {r.name} · Sabha Replay</button>
    </article>
  );
}
