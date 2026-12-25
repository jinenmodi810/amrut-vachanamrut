import { useEffect, useRef, useState, type ReactNode } from "react";

export type Slide = { theme: string; duration?: number; body: ReactNode };

/** Instagram-style stories: progress bars, tap left/right, hold to pause, swipe down to close. */
export default function Stories({ title, slides, onClose, onDone }: { title: string; slides: Slide[]; onClose: () => void; onDone?: () => void }) {
  const [i, setI] = useState(0);
  const [p, setP] = useState(0);
  const [paused, setPaused] = useState(false);
  const startY = useRef<number | null>(null);
  const holdT = useRef<number | null>(null);
  const held = useRef(false);
  const s = slides[i];
  const dur = s?.duration ?? 6500;

  useEffect(() => { setP(0); }, [i]);
  useEffect(() => {
    if (paused || !s) return;
    const t0 = performance.now() - p * dur;
    let raf = 0;
    const tick = (now: number) => {
      const np = (now - t0) / dur;
      if (np >= 1) { next(); return; }
      setP(np); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i, paused, dur]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => { if (i < slides.length - 1) setI(i + 1); else { onDone?.(); onClose(); } };
  const prev = () => { if (i > 0) setI(i - 1); else setP(0); };

  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    startY.current = e.clientY; held.current = false;
    holdT.current = window.setTimeout(() => { held.current = true; setPaused(true); }, 220);
  };
  const up = (e: React.PointerEvent) => {
    if (holdT.current) clearTimeout(holdT.current);
    if (startY.current === null) return;
    const dy = e.clientY - startY.current; startY.current = null;
    if (dy > 90) { onClose(); return; }
    if (held.current) { setPaused(false); return; }
    if (e.clientX < innerWidth * 0.33) prev(); else next();
  };

  if (!s) return null;
  return (
    <div className={`stories t-${s.theme}`} onPointerDown={down} onPointerUp={up} onPointerCancel={() => setPaused(false)}>
      <div className="orb a" /><div className="orb b" />
      <div className="st-bars">{slides.map((_, k) => <i key={k}><b style={{ width: `${k < i ? 100 : k === i ? p * 100 : 0}%` }} /></i>)}</div>
      <div className="st-head"><span className="st-av">🪔</span><b>{title}</b><button className="st-x" onClick={onClose} aria-label="Close">✕</button></div>
      <div className="st-body" key={i}>{s.body}</div>
      {paused && <div className="st-paused">❚❚</div>}
    </div>
  );
}
