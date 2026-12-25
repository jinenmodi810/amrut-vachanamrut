import { useEffect, useState } from "react";
import { hydrate, useStore } from "./lib/store";
import { loadAll, type Vachanamrut } from "./lib/data";
import Today from "./screens/Today";
import Library from "./screens/Library";
import Reader from "./screens/Reader";
import Ask from "./screens/Ask";
import Life from "./screens/Life";
import Me from "./screens/Me";
import Reels from "./screens/Reels";
import Onboarding from "./screens/Onboarding";

export type Tab = "today" | "reels" | "read" | "ask" | "life" | "me";
export type Nav = { tab: (t: Tab) => void; open: (id: number) => void; askAbout: (q: string) => void };

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: "today", icon: "☀️", label: "Today" },
  { id: "reels", icon: "🎬", label: "Reels" },
  { id: "ask", icon: "🪔", label: "Ask" },
  { id: "read", icon: "📖", label: "Read" },
  { id: "life", icon: "📝", label: "My Life" },
];

export default function App() {
  const [all, setAll] = useState<Vachanamrut[]>([]);
  const [tab, setTab] = useState<Tab>("today");
  const [reading, setReading] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const onboarded = useStore((s) => s.onboarded);

  useEffect(() => { hydrate(); loadAll().then(setAll); }, []);

  // iPhone: hide the tab bar while the keyboard is up.
  useEffect(() => {
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !["checkbox", "time"].includes((t as HTMLInputElement).type)));
    const on = (e: FocusEvent) => { if (isField(e.target)) document.body.classList.add("kb"); };
    const off = (e: FocusEvent) => { if (isField(e.target)) document.body.classList.remove("kb"); };
    document.addEventListener("focusin", on); document.addEventListener("focusout", off);
    return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", off); };
  }, []);

  const nav: Nav = {
    tab: (t) => { setReading(null); setTab(t); },
    open: (id) => setReading(id),
    askAbout: (q) => { setDraft(q); setReading(null); setTab("ask"); },
  };

  if (!onboarded) return <Onboarding />;
  if (!all.length) return <div className="splash"><div className="logo">🪔</div><p>Loading Vachanamrut…</p></div>;

  const v = reading != null ? all.find((x) => x.id === reading) : undefined;
  return (
    <div className="app">
      <main className={`screen ${!v && tab === "reels" ? "full" : ""} ${!v && tab === "ask" ? "chatmode" : ""}`} key={reading ?? tab}>
        {v ? <Reader v={v} all={all} nav={nav} onBack={() => setReading(null)} />
          : tab === "today" ? <Today all={all} nav={nav} />
          : tab === "reels" ? <Reels all={all} nav={nav} />
          : tab === "read" ? <Library all={all} nav={nav} />
          : tab === "ask" ? <Ask nav={nav} draft={draft} clearDraft={() => setDraft("")} />
          : tab === "life" ? <Life nav={nav} />
          : <Me all={all} nav={nav} />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${t.id === tab && !v ? "on" : ""} ${t.id === "ask" ? "center" : ""}`} onClick={() => nav.tab(t.id)}>
            <span className="ti">{t.icon}</span><span className="tl">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
