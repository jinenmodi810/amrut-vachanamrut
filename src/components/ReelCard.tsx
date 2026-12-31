import { useRef, useState } from "react";
import Icon from "./Icon";
import type { Reel } from "../lib/api";
import { setState, useStore } from "../lib/store";
import Scene from "./Scene";

type Props = {
  r: Reel; index?: number; active?: boolean; saved: boolean;
  onSave: () => void; onSend?: () => void; onShare: () => void; onAsk: () => void; onRead: () => void;
  height?: string;
};

/** One reel, laid out like Instagram: content bottom-left, actions down the right, double-tap to like. */
export default function ReelCard({ r, index, active, saved, onSave, onShare, onAsk, onRead, height }: Props) {
  const liked = useStore((s) => s.likedReels.includes(r.key));
  const [more, setMore] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const lastTap = useRef(0);

  const like = (on = !liked) => setState((s) => ({ likedReels: on ? [...new Set([...s.likedReels, r.key])] : s.likedReels.filter((k) => k !== r.key) }));

  // Double-tap anywhere (works on touch and mouse) → like + heart pop at the finger.
  const tap = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const now = Date.now();
    if (now - lastTap.current < 300) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const id = now;
      setHearts((h) => [...h, { id, x: e.clientX - rect.left, y: e.clientY - rect.top }]);
      setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 900);
      like(true);
      lastTap.current = 0;
    } else lastTap.current = now;
  };

  return (
    <section data-i={index} className={`reel t-${r.theme} ${active ? "active" : ""}`} style={height ? { height } : undefined} onPointerUp={tap}>
      <Scene theme={r.theme} seed={r.id * 3 + Number(r.key.split("-")[1] ?? 0)} />
      <div className="reel-shade" />

      <div className="reel-center">
        <h2 className="reel-hook">{r.hook.split(" ").map((w, k) => <span key={k} style={{ animationDelay: `${0.06 + k * 0.05}s` }}>{w}</span>)}</h2>
        <p className="reel-guj gu">“{r.gujarati}”</p>
        <p className="reel-tr">{r.translation}</p>
      </div>

      <div className="reel-caption">
        <div className="rc-user"><span className="rc-av">ॐ</span><b>vachanamrut</b><span className="rc-dot">·</span><button className="rc-src" onClick={onRead}>{r.name}</button></div>
        {r.forYou && <div className="rc-tag">For you · {r.forYou}</div>}
        <p className={`rc-text ${more ? "open" : ""}`} onClick={() => setMore(!more)}>
          {r.explain} <b>Try today:</b> {r.action}
          {!more && <span className="rc-more"> more</span>}
        </p>
      </div>

      <div className="reel-rail">
        <button onClick={() => like()} aria-label="Like" className={liked ? "on-like" : ""}><Icon name="heart" size={28} fill={liked} stroke={liked ? 0 : 1.9} /></button>
        <button onClick={onAsk} aria-label="Ask about this"><Icon name="chat" size={27} /></button>
        <button onClick={onShare} aria-label="Share"><Icon name="paper" size={26} /></button>
        <button onClick={onSave} aria-label="Save" className={saved ? "on-save" : ""}><Icon name="bookmark" size={27} fill={saved} /></button>
        <button onClick={onRead} aria-label="Read the Vachanamrut" className="rc-book"><Icon name="book" size={20} /></button>
      </div>

      {hearts.map((h) => <span key={h.id} className="heart-pop" style={{ left: h.x, top: h.y }}><Icon name="heart" size={96} fill stroke={0} /></span>)}
      {index === 0 && <div className="swipe-hint">Swipe up</div>}
    </section>
  );
}
