import Icon from "./Icon";
import type { Reel } from "../lib/api";
import { diyaBurst } from "../lib/fx";
import Scene from "./Scene";

type Props = {
  r: Reel; index?: number; active?: boolean; saved: boolean;
  onSave: () => void; onSend: () => void; onShare: () => void; onAsk: () => void; onRead: () => void;
  height?: string;
};

export default function ReelCard({ r, index, active, saved, onSave, onSend, onShare, onAsk, onRead, height }: Props) {
  return (
    <section data-i={index} className={`reel t-${r.theme} ${active ? "active" : ""}`} style={height ? { height } : undefined} onDoubleClick={(e) => { diyaBurst(e.clientX, e.clientY); if (!saved) onSave(); }}>
      <Scene theme={r.theme} seed={r.id * 3 + Number(r.key.split("-")[1] ?? 0)} />
      <div className="reel-body">
        {r.forYou && <div className="foryou">✨ For you · {r.forYou}</div>}
        <div className="reel-emoji">{r.emoji}</div>
        <h2 className="reel-hook">{r.hook.split(" ").map((w, k) => <span key={k} style={{ animationDelay: `${0.08 + k * 0.07}s` }}>{w}</span>)}</h2>
        <blockquote className="reel-vachan"><p className="gu">“{r.gujarati}”</p><p>{r.translation}</p></blockquote>
        <p className="reel-explain">{r.explain}</p>
        <div className="reel-action">🎯 {r.action}</div>
      </div>
      <div className="reel-rail">
        <button onClick={onSave} aria-label="Save"><span className={saved ? "liked" : ""}><Icon name="bookmark" size={27} fill={saved} /></span><small>{saved ? "Saved" : "Save"}</small></button>
        <button onClick={onSend} aria-label="Send to a friend"><span><Icon name="paper" size={26} /></span><small>Send</small></button>
        <button onClick={onShare} aria-label="Share"><span><Icon name="share" size={26} /></span><small>Share</small></button>
        <button onClick={onAsk} aria-label="Ask about this"><span><Icon name="sparkles" size={26} /></span><small>Ask</small></button>
        <button onClick={onRead} aria-label="Read the Vachanamrut"><span><Icon name="book" size={26} /></span><small>Read</small></button>
      </div>
      <div className="reel-foot"><b>{r.name}</b> · <span className="gu">{r.title}</span></div>
      {index === 0 && <div className="swipe-hint">↑ swipe</div>}
    </section>
  );
}
