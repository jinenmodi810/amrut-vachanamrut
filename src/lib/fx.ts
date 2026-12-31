// Small delight effects: confetti, diya burst, and a soft tanpura drone. No assets, no libraries.

function overlayCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.className = "fx-canvas";
  c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
  document.body.appendChild(c);
  const ctx = c.getContext("2d")!;
  ctx.scale(devicePixelRatio, devicePixelRatio);
  return [c, ctx];
}

const COLORS = ["#e8780c", "#f7b155", "#ffd98a", "#ffffff", "#c95f06"];

/** Confetti from the top-center (streaks, reveals, path complete). */
export function confetti(n = 120) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const [c, ctx] = overlayCanvas();
  const ps = Array.from({ length: n }, () => ({
    x: innerWidth / 2, y: innerHeight * 0.3, vx: (Math.random() - 0.5) * 14, vy: Math.random() * -14 - 4,
    r: Math.random() * 6 + 3, c: COLORS[(Math.random() * COLORS.length) | 0], a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3,
  }));
  let t = 0;
  const tick = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - t / 110);
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore();
    }
    if (++t < 110) requestAnimationFrame(tick); else c.remove();
  };
  tick();
}

/** Floating diyas from a point (double-tap to save). */
export function diyaBurst(x: number, y: number) {
  const host = document.createElement("div");
  host.className = "burst";
  host.style.left = `${x}px`; host.style.top = `${y}px`;
  host.innerHTML = `<span class="big-diya">🪔</span>` + Array.from({ length: 7 }, (_, i) =>
    `<span class="mini-diya" style="--dx:${(Math.random() - 0.5) * 160}px;--dy:${-80 - Math.random() * 120}px;--d:${i * 40}ms">${["🪔", "✨", "🧡"][i % 3]}</span>`).join("");
  document.body.appendChild(host);
  setTimeout(() => host.remove(), 1200);
}

// ---------- ambient tanpura-style drone (Sa + Pa), generated live ----------
let audio: { ctx: AudioContext; stop: () => void } | null = null;
export const ambientOn = () => !!audio;
export function toggleAmbient(): boolean {
  if (audio) { audio.stop(); audio = null; return false; }
  const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  const master = ctx.createGain(); master.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
  master.connect(lp).connect(ctx.destination);
  const notes = [130.81, 196.0, 261.63, 130.81 * 0.5]; // Sa, Pa, Sa', low Sa
  const oscs = notes.map((f, i) => {
    const o = ctx.createOscillator(); o.type = i === 3 ? "sine" : "sawtooth"; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.value = i === 3 ? 0.5 : 0.12;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12 + i * 0.05; // slow shimmer like a tanpura pluck cycle
    const lg = ctx.createGain(); lg.gain.value = 0.06; lfo.connect(lg).connect(g.gain); lfo.start();
    o.detune.value = (Math.random() - 0.5) * 6;
    o.connect(g).connect(master); o.start();
    return [o, lfo];
  });
  master.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 2);
  audio = {
    ctx,
    stop: () => {
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      setTimeout(() => { oscs.flat().forEach((o) => o.stop()); ctx.close(); }, 700);
    },
  };
  return true;
}

let actx: AudioContext | null = null;
/** Soft bell for right answers, low tone for wrong ones. */
export function chime(ok: boolean) {
  try {
    actx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const notes = ok ? [880, 1320] : [220];
    notes.forEach((f, i) => {
      const o = actx!.createOscillator(), g = actx!.createGain(), t = actx!.currentTime + i * 0.09;
      o.type = ok ? "sine" : "triangle"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(ok ? 0.18 : 0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (ok ? 0.7 : 0.35));
      o.connect(g).connect(actx!.destination); o.start(t); o.stop(t + 0.8);
    });
  } catch { /* no audio */ }
  if ("vibrate" in navigator) navigator.vibrate(ok ? 12 : [20, 40, 20]);
}
