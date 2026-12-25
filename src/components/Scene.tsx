// Animated backdrops for reels, drawn in SVG (no images, no cost).
// Maharaj is shown only through symbols (light, seat, pagh); sadhus and devotees as faceless silhouettes.

const rnd = (seed: number) => { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };

function Stars({ n, seed }: { n: number; seed: number }) {
  const r = rnd(seed);
  return <g className="sc-stars">{Array.from({ length: n }, (_, i) => <circle key={i} cx={r() * 390} cy={r() * 420} r={r() * 1.6 + 0.4} style={{ animationDelay: `${r() * 4}s` }} />)}</g>;
}

function Mandir({ x, y, s = 1, fill }: { x: number; y: number; s?: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
      <rect x="-90" y="-40" width="180" height="40" />
      <path d="M-90 -40 L-70 -75 L-50 -40 Z M50 -40 L70 -75 L90 -40 Z" />
      <path d="M-40 -40 Q-40 -95 0 -140 Q40 -95 40 -40 Z" />
      <path d="M-78 -40 Q-78 -62 -70 -80 Q-62 -62 -62 -40 Z M62 -40 Q62 -62 70 -80 Q78 -62 78 -40 Z" />
      <rect x="-1.5" y="-170" width="3" height="32" />
      <path className="sc-flag" d="M1.5 -170 L28 -162 L1.5 -154 Z" fill="#ff8a2a" />
      <g fill="rgba(255,200,97,.85)">{[-60, -30, 0, 30, 60].map((dx) => <rect key={dx} x={dx - 4} y="-28" width="8" height="14" rx="4" className="sc-window" />)}</g>
    </g>
  );
}

function Sabha({ tone }: { tone: string }) {
  // Maharaj's seat (gaddi) with his pagh and a soft halo; sadhus (saffron) and devotees (cream) seated, faceless, seen from behind.
  const person = (x: number, y: number, s: number, c: string, k: number, turban = false) => (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="sc-person" style={{ animationDelay: `${k * 0.35}s` }}>
        <path d="M-22 0 Q-20 -30 -8 -36 Q0 -39 8 -36 Q20 -30 22 0 Z" fill={c} />
        <circle cx="0" cy="-47" r="11" fill={c} />
        {turban && <path d="M-11 -50 Q0 -64 11 -50 Q0 -46 -11 -50 Z" fill={c} />}
      </g>
    </g>
  );
  return (
    <g className="sc-sabha">
      <path d="M0 735 Q195 700 390 735 L390 844 L0 844 Z" fill={tone} />
      <g transform="translate(195 712)">
        <circle className="sc-halo" r="78" fill="url(#halo)" />
        <rect x="-40" y="-8" width="80" height="30" rx="8" fill="#f6e7c8" />
        <rect x="-48" y="18" width="96" height="12" rx="4" fill="#d9b87a" />
        <rect x="-32" y="-16" width="64" height="12" rx="6" fill="#fff6e3" />
        <path d="M-15 -18 Q0 -37 15 -18 Q8 -14 0 -14 Q-8 -14 -15 -18 Z" fill="#ffffff" />
        <circle cx="11" cy="-28" r="4" fill="#ffc861" /><circle cx="15" cy="-24" r="3" fill="#ff8a2a" />
      </g>
      {[[62, 778, 0.62], [118, 768, 0.58], [272, 768, 0.58], [328, 778, 0.62]].map(([x, y, sc], k) => person(x, y, sc, "#b4511d", k))}
      {[[30, 838, 0.8], [96, 830, 0.76], [160, 840, 0.8], [230, 840, 0.8], [294, 830, 0.76], [360, 838, 0.8]].map(([x, y, sc], k) => person(x, y, sc, "#efe2cc", k + 4, k % 2 === 0))}
    </g>
  );
}

export default function Scene({ theme, seed }: { theme: string; seed: number }) {
  const r = rnd(seed + 7);
  const sabha = theme === "sunrise" || theme === "night" || theme === "ember" || (theme === "forest" && seed % 2 === 0);
  return (
    <svg className={`scene sc-${theme}`} viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <radialGradient id="halo"><stop offset="0" stopColor="#fff6d6" stopOpacity=".95" /><stop offset=".45" stopColor="#ffc861" stopOpacity=".45" /><stop offset="1" stopColor="#ff8a2a" stopOpacity="0" /></radialGradient>
        <radialGradient id="sun"><stop offset="0" stopColor="#fff3c4" /><stop offset=".6" stopColor="#ffc861" /><stop offset="1" stopColor="#ff8a2a" stopOpacity="0" /></radialGradient>
        <radialGradient id="flame"><stop offset="0" stopColor="#fff" /><stop offset=".4" stopColor="#ffd166" /><stop offset="1" stopColor="#ff6a00" stopOpacity="0" /></radialGradient>
      </defs>
      <g className="sc-kb">
        {theme === "sunrise" && (<>
          <g className="sc-sun"><circle cx="195" cy="560" r="150" fill="url(#sun)" /><circle cx="195" cy="560" r="62" fill="#fff1c1" /></g>
          <g className="sc-rays" style={{ transformOrigin: "195px 560px" }}>{Array.from({ length: 12 }, (_, i) => <rect key={i} x="193" y="340" width="4" height="90" rx="2" fill="rgba(255,240,200,.25)" transform={`rotate(${i * 30} 195 560)`} />)}</g>
          {[0, 1, 2].map((k) => <path key={k} className="sc-bird" style={{ animationDelay: `${k * 2.5}s`, transform: `translateY(${150 + k * 40}px)` }} d="M0 0 q8 -8 16 0 q8 -8 16 0" stroke="rgba(40,10,20,.6)" strokeWidth="2.5" fill="none" />)}
          <Mandir x={195} y={655} s={0.8} fill="rgba(60,15,30,.5)" />
          <path d="M0 655 L390 655 L390 700 L0 700 Z" fill="rgba(255,190,120,.25)" className="sc-river" />
        </>)}
        {theme === "night" && (<>
          <Stars n={70} seed={seed} />
          <g className="sc-moon"><circle cx="300" cy="150" r="34" fill="#fff6dc" /><circle cx="314" cy="140" r="30" fill="#2a1b4f" /></g>
          <Mandir x={195} y={690} s={0.95} fill="#0b0716" />
        </>)}
        {theme === "ocean" && (<>
          <g className="sc-moon"><circle cx="195" cy="210" r="90" fill="url(#halo)" opacity=".35" /><circle cx="195" cy="210" r="40" fill="#f1f7ff" /></g>
          <Stars n={30} seed={seed} />
          {[0, 1, 2, 3].map((k) => (
            <path key={k} className="sc-wave" style={{ animationDuration: `${7 + k * 2}s`, opacity: 0.25 + k * 0.15 }}
              d={`M-390 ${470 + k * 70} q48 -22 97.5 0 t97.5 0 t97.5 0 t97.5 0 t97.5 0 t97.5 0 t97.5 0 t97.5 0 V844 H-390 Z`} fill={["#38bdf8", "#2563eb", "#1e3a8a", "#0b1a4a"][k]} />
          ))}
          <g className="sc-shimmer">{Array.from({ length: 6 }, (_, i) => <rect key={i} x={175 + (i % 2) * 14} y={480 + i * 22} width={40 - i * 4} height="3" rx="1.5" fill="rgba(255,255,255,.6)" />)}</g>
        </>)}
        {theme === "forest" && (<>
          <g className="sc-tree" style={{ transformOrigin: "120px 760px" }}>
            <path d="M110 760 Q118 600 100 470 Q125 560 128 470 Q132 600 135 760 Z" fill="#2b1a0e" />
            {Array.from({ length: 34 }, (_, i) => { const a = r() * Math.PI * 2, d = r() * 150; return <circle key={i} cx={115 + Math.cos(a) * d} cy={390 + Math.sin(a) * d * 0.7} r={34 + r() * 26} fill={["#14532d", "#166534", "#15803d", "#0f3d22"][i % 4]} opacity=".92" />; })}
          </g>
          {Array.from({ length: 9 }, (_, i) => <ellipse key={i} className="sc-leaf" cx={60 + r() * 300} cy="-20" rx="6" ry="3" fill="#4ade80" style={{ animationDelay: `${r() * 8}s`, animationDuration: `${7 + r() * 5}s` }} />)}
          {Array.from({ length: 6 }, (_, i) => <circle key={i} className="sc-firefly" cx={r() * 390} cy={400 + r() * 300} r="2.5" fill="#fde68a" style={{ animationDelay: `${r() * 4}s` }} />)}
        </>)}
        {theme === "lotus" && (<>
          <Stars n={25} seed={seed} />
          <path d="M0 600 Q195 570 390 600 V844 H0 Z" fill="rgba(60,10,60,.55)" />
          {[[90, 640, 1], [210, 700, 1.3], [320, 650, 0.9], [150, 770, 0.8]].map(([x, y, s], k) => (
            <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
              <g className="sc-lotus" style={{ animationDelay: `${k * 0.8}s` }}>
                <ellipse cx="0" cy="14" rx="46" ry="10" fill="#14532d" opacity=".8" />
                {[-50, -25, 0, 25, 50].map((rot) => <path key={rot} d="M0 10 Q-14 -18 0 -42 Q14 -18 0 10 Z" fill={rot === 0 ? "#fbcfe8" : "#f472b6"} transform={`rotate(${rot})`} />)}
                <circle cx="0" cy="-4" r="5" fill="#fde68a" />
              </g>
            </g>
          ))}
          {Array.from({ length: 8 }, (_, i) => <g key={i} transform={`translate(${r() * 390} 620)`}><path className="sc-petal" d="M0 0 Q-5 -8 0 -16 Q5 -8 0 0 Z" fill="#f9a8d4" style={{ animationDelay: `${r() * 7}s` }} /></g>)}
        </>)}
        {theme === "ember" && (<>
          <Stars n={20} seed={seed} />
          {Array.from({ length: 14 }, (_, i) => <circle key={i} className="sc-spark" cx={40 + r() * 310} cy="640" r={r() * 2 + 1} fill="#fdba74" style={{ animationDelay: `${r() * 5}s` }} />)}
        </>)}
        {sabha && <Sabha tone={theme === "night" ? "#07050f" : theme === "ember" ? "#1f0a0a" : theme === "forest" ? "#071a1c" : "#3a0f2c"} />}
        {theme === "ember" && (
          <g>{[50, 110, 170, 220, 280, 340].map((x, k) => (
            <g key={k} transform={`translate(${x} 820)`}>
              <path d="M-16 0 Q0 14 16 0 Z" fill="#c2410c" />
              <ellipse className="sc-flame" cx="0" cy="-10" rx="6" ry="13" fill="url(#flame)" style={{ animationDelay: `${k * 0.17}s` }} />
            </g>
          ))}</g>
        )}
      </g>
      <rect className="sc-vignette" width="390" height="844" fill="url(#vig)" />
      <defs><linearGradient id="vig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".35" /><stop offset=".35" stopColor="#000" stopOpacity=".05" /><stop offset=".65" stopColor="#000" stopOpacity=".15" /><stop offset="1" stopColor="#000" stopOpacity=".55" /></linearGradient></defs>
    </svg>
  );
}
