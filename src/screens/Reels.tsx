import Icon from "../components/Icon";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Nav } from "../App";
import ReelCard from "../components/ReelCard";
import SendSheet from "../components/SendSheet";
import { loadIndex, reels as fetchReels, type Reel } from "../lib/api";
import type { Vachanamrut } from "../lib/data";
import { narrate, stopNarration, unlockAudio } from "../lib/narration";
import { toggleSave } from "../lib/saves";
import { ambientOn, toggleAmbient } from "../lib/fx";
import { shareReel } from "../lib/share";
import { award, getState, setState, today, useStore } from "../lib/store";
import { rankFor, topMatch, type Index } from "../lib/themes";

const BATCH = 3; // Vachanamruts per request → ~9 reels
const CACHE = "amrut:reels:";
const SEEN = "amrut:reels-seen";

export default function Reels({ all, nav }: { all: Vachanamrut[]; nav: Nav }) {
  const lang = useStore((s) => s.lang);
  const savedKeys = useStore((s) => s.savedKeys);
  const tags = useStore((s) => s.profile?.tags ?? {});
  const [items, setItems] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [active, setActive] = useState(0);
  const [voice, setVoice] = useState(() => localStorage.getItem("amrut:voice") === "1");
  const [sending, setSending] = useState<Reel | null>(null);
  const [toast, setToast] = useState("");
  const [amb, setAmb] = useState(ambientOn());
  const loadingRef = useRef(false);
  const feed = useRef<HTMLDivElement>(null);
  const seenReels = useRef(new Set<string>());
  const order = useRef<number[]>([]);
  const pos = useRef(0);
  const index = useRef<Index>({});
  const tagsKey = JSON.stringify(tags);

  // Build this person's ranked walk through the Vachanamrut (best matches first, some discovery).
  const buildOrder = useCallback(async () => {
    try { index.current = await loadIndex(); } catch { index.current = {}; }
    const seen = new Set<number>(JSON.parse(localStorage.getItem(SEEN) || "[]"));
    order.current = rankFor(JSON.parse(tagsKey), index.current, all.map((v) => v.id), seen);
    pos.current = 0;
  }, [all, tagsKey]);

  const loadMore = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true; setLoading(true); setErr("");
    try {
      if (!order.current.length || pos.current >= order.current.length) await buildOrder();
      const ids = order.current.slice(pos.current, pos.current + BATCH);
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
          if (mine.length) try { localStorage.setItem(`${CACHE}${id}:${lang}`, JSON.stringify(mine)); } catch { /* storage full */ }
        }
      }
      const t = JSON.parse(tagsKey);
      // keep the ranked order; tag each reel with why it's for you
      const batch = ids.flatMap((id) => [...cached, ...fresh].filter((r) => r.id === id))
        .map((r) => ({ ...r, forYou: index.current[r.id] ? topMatch(t, index.current[r.id].themes) : null }));
      if (!batch.length) throw new Error("No reels came back. Tap to try again.");
      pos.current += BATCH;
      setItems((prev) => [...prev, ...batch.filter((r) => !prev.some((p) => p.key === r.key))]);
    } catch (e) { setErr((e as Error).message); }
    finally { loadingRef.current = false; setLoading(false); }
  }, [lang, buildOrder, tagsKey]);

  useEffect(() => { setItems([]); setActive(0); order.current = []; }, [lang, tagsKey]);
  useEffect(() => { if (!items.length) loadMore(); }, [items.length, loadMore]);
  useEffect(() => () => { stopNarration(); if (ambientOn()) toggleAmbient(); }, []);

  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const i = Number((e.target as HTMLElement).dataset.i);
        if (Number.isNaN(i)) continue;
        setActive(i);
        const r = items[i];
        if (r && !seenReels.current.has(r.key)) {
          seenReels.current.add(r.key);
          const seen = new Set<number>(JSON.parse(localStorage.getItem(SEEN) || "[]")); seen.add(r.id);
          localStorage.setItem(SEEN, JSON.stringify([...seen]));
          const d = getState().reelXpDay[today()] ?? 0;
          if (d < 20) { award(2, "reel"); setState((s) => ({ reelXpDay: { [today()]: (s.reelXpDay[today()] ?? 0) + 2 } })); }
        }
        if (i >= items.length - 3) loadMore();
      }
    }, { root: el, threshold: 0.6 });
    el.querySelectorAll(".reel[data-i]").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [items, loadMore]);

  useEffect(() => {
    stopNarration();
    const r = items[active];
    if (voice && r) narrate(r, lang);
  }, [active, voice]); // eslint-disable-line react-hooks/exhaustive-deps

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 1800); };
  const share = async (r: Reel) => {
    const res = await shareReel(r);
    if (res === "copied") flash("Link copied ✓");
    if (res !== "cancelled") award(5, "share");
  };

  return (
    <div className="reels" ref={feed}>
      <div className="reels-top">
        <b>For You</b>
        <div className="row-actions">
          <button className="pill ic-pill" onClick={() => nav.go("saved")} aria-label="Saved"><Icon name="bookmark" size={19} /></button>
          <button className={`pill ic-pill ${amb ? "on" : ""}`} onClick={() => setAmb(toggleAmbient())} aria-label="Ambient tanpura"><Icon name="music" size={19} /></button>
          <button className={`pill ${voice ? "on" : ""}`} aria-label="Narrator"
            onClick={() => { const v = !voice; if (v) unlockAudio(); else stopNarration(); localStorage.setItem("amrut:voice", v ? "1" : "0"); setVoice(v); }}><Icon name={voice ? "volume" : "mute"} size={19} /><span>Voice</span></button>
        </div>
      </div>

      {items.map((r, i) => (
        <ReelCard key={r.key} r={r} index={i} active={i === active} saved={savedKeys.includes(r.key)}
          onSave={() => { if (!savedKeys.includes(r.key)) flash("Saved 🔖"); toggleSave(r); }}
          onSend={() => setSending(r)} onShare={() => share(r)}
          onAsk={() => nav.askAbout(`Explain this from ${r.name} and how I can live it: "${r.gujarati}"`)}
          onRead={() => nav.open(r.id)} />
      ))}

      {(loading || err || !items.length) && (
        <section className="reel t-night loading-reel">
          <div className="reel-body center">
            {err ? <><p>Couldn't load reels</p><p className="muted small">{err}</p><button className="btn primary" onClick={loadMore}>Try again</button></>
              : <><div className="logo big">🪔</div><p className="muted">Finding the vachans meant for you…</p></>}
          </div>
        </section>
      )}
      {sending && <SendSheet reel={sending} onClose={() => setSending(null)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
