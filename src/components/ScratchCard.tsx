import { useEffect, useRef, useState, type ReactNode } from "react";
import { confetti } from "../lib/fx";

/** Scratch the gold foil to reveal what's underneath. Calls onReveal once ~45% is scratched. */
export default function ScratchCard({ children, revealed, onReveal, label = "Scratch to reveal your vachan" }: { children: ReactNode; revealed: boolean; onReveal: () => void; label?: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(revealed);
  const drawing = useRef(false);
  const done = useRef(revealed);

  useEffect(() => {
    if (revealed) return;
    const c = cv.current!, r = c.getBoundingClientRect(), d = devicePixelRatio;
    c.width = r.width * d; c.height = r.height * d;
    const ctx = c.getContext("2d")!;
    ctx.scale(d, d);
    const g = ctx.createLinearGradient(0, 0, r.width, r.height);
    g.addColorStop(0, "#f7c873"); g.addColorStop(0.35, "#fff1c1"); g.addColorStop(0.55, "#e9a94b"); g.addColorStop(1, "#c9782a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, r.width, r.height);
    for (let k = 0; k < 260; k++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.35})`; ctx.fillRect(Math.random() * r.width, Math.random() * r.height, 1.5, 1.5); }
    ctx.fillStyle = "rgba(90,40,10,.85)"; ctx.textAlign = "center";
    ctx.font = "34px -apple-system, sans-serif"; ctx.fillText("🪔", r.width / 2, r.height / 2 - 14);
    ctx.font = "700 16px -apple-system, sans-serif"; ctx.fillText(label, r.width / 2, r.height / 2 + 22);
    ctx.font = "13px -apple-system, sans-serif"; ctx.fillText("chosen for what you're going through", r.width / 2, r.height / 2 + 44);
  }, [revealed, label]);

  const scratch = (e: React.PointerEvent) => {
    if (!drawing.current || done.current) return;
    const c = cv.current!, r = c.getBoundingClientRect(), ctx = c.getContext("2d")!;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath(); ctx.arc(e.clientX - r.left, e.clientY - r.top, 26, 0, Math.PI * 2); ctx.fill();
    // sample coverage every few moves
    if (Math.random() < 0.25) {
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let clear = 0, n = 0;
      for (let k = 3; k < data.length; k += 4 * 64) { n++; if (data[k] === 0) clear++; }
      if (clear / n > 0.45) { done.current = true; setGone(true); confetti(90); onReveal(); }
    }
  };

  return (
    <div className="scratch">
      <div className="scratch-under">{children}</div>
      {!gone && (
        <canvas ref={cv} className="scratch-foil"
          onPointerDown={(e) => { drawing.current = true; (e.target as HTMLElement).setPointerCapture(e.pointerId); scratch(e); }}
          onPointerMove={scratch} onPointerUp={() => (drawing.current = false)} onPointerCancel={() => (drawing.current = false)} />
      )}
    </div>
  );
}
