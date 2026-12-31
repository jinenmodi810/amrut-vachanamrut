import Icon from "./components/Icon";
import { useEffect, useState } from "react";
import { getState, hydrate, setState, useStore } from "./lib/store";
import { loadAll, type Vachanamrut } from "./lib/data";
import { loadProfile, useSession } from "./lib/supabase";
import { loadSavedKeys } from "./lib/saves";
import { profileTags, reelByKey, type Reel } from "./lib/api";
import Today from "./screens/Today";
import Library from "./screens/Library";
import Learn from "./screens/Learn";
import Lesson from "./screens/Lesson";
import Reader from "./screens/Reader";
import Ask from "./screens/Ask";
import Life from "./screens/Life";
import Me from "./screens/Me";
import Reels from "./screens/Reels";
import Login from "./screens/Login";
import ProfileForm from "./screens/ProfileForm";
import ReelList from "./screens/ReelList";
import Paths from "./screens/Paths";
import Circles from "./screens/Circles";
import ReelCard from "./components/ReelCard";
import ShareSheet from "./components/ShareSheet";
import { toggleSave } from "./lib/saves";

export type Tab = "today" | "learn" | "ask" | "reels" | "me";
/** Pages that open on top of the tabs. */
export type Page = "me" | "saved" | "inbox" | "life" | "paths" | "profile" | "library" | "circles" | `path:${string}` | `lesson:${number}`;
export type Nav = { tab: (t: Tab) => void; open: (id: number) => void; askAbout: (q: string) => void; go: (p: Page) => void };

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: "today", icon: "home", label: "Home" },
  { id: "learn", icon: "book", label: "Learn" },
  { id: "ask", icon: "sparkles", label: "Ask" },
  { id: "reels", icon: "reels", label: "Reels" },
  { id: "me", icon: "me", label: "Profile" },
];

export default function App() {
  const session = useSession();
  const profile = useStore((s) => s.profile);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [loadErr, setLoadErr] = useState("");
  const [shareReady, setShareReady] = useState<{ file: File; text: string } | null>(null);
  useEffect(() => {
    const on = (e: Event) => setShareReady((e as CustomEvent).detail);
    window.addEventListener("amrut:share-ready", on);
    return () => window.removeEventListener("amrut:share-ready", on);
  }, []);
  const [all, setAll] = useState<Vachanamrut[]>([]);
  const [tab, setTab] = useState<Tab>("today");
  useEffect(() => { if (new URLSearchParams(location.search).get("join")) setPage("circles"); }, []);
  const [page, setPage] = useState<Page | null>(null);
  const [reading, setReading] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [shared, setShared] = useState<Reel | null>(null);
  const [sending, setSending] = useState<Reel | null>(null);
  const savedKeys = useStore((s) => s.savedKeys);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    const on = () => { setCelebrate(true); import("./lib/fx").then((m) => m.confetti(140)); setTimeout(() => setCelebrate(false), 2600); };
    window.addEventListener("amrut:streak", on);
    return () => window.removeEventListener("amrut:streak", on);
  }, []);

  useEffect(() => { hydrate(); loadAll().then(setAll); }, []);

  // After sign-in: load profile + saves.
  useEffect(() => {
    if (!session) { setProfileLoaded(session === null); return; }
    setProfileLoaded(false); setLoadErr("");
    loadProfile().then((p) => {
      setState({ profile: p, ...(p ? { lang: (p.lang as never) ?? getState().lang, name: p.name, onboarded: true } : {}) });
      setProfileLoaded(true);
      // If personalisation didn't finish at sign-up, quietly finish it now.
      if (p && !Object.keys(p.tags ?? {}).length && (p.struggles.length || p.about)) {
        profileTags().then((t) => { const cur = getState().profile; if (cur) setState({ profile: { ...cur, tags: t.tags } }); }).catch(() => {});
      }
    }).catch((e) => setLoadErr(e?.message ?? "Couldn't connect"));
    loadSavedKeys();
  }, [session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Shared reel links: ?r=37-1
  useEffect(() => {
    const key = new URLSearchParams(location.search).get("r");
    if (!key || !all.length || !session) return;
    const names = (id: number) => { const v = all.find((x) => x.id === id); return { name: v ? `${v.section} ${v.number}` : "", title: v?.title ?? "" }; };
    reelByKey(key, getState().lang, names).then((r) => { if (r) setShared(r); history.replaceState(null, "", location.pathname); });
  }, [all.length, session]); // eslint-disable-line react-hooks/exhaustive-deps

  // iPhone: hide the tab bar while the keyboard is up.
  useEffect(() => {
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !["checkbox", "time"].includes((t as HTMLInputElement).type)));
    const on = (e: FocusEvent) => { if (isField(e.target)) document.body.classList.add("kb"); };
    const off = (e: FocusEvent) => { if (isField(e.target)) document.body.classList.remove("kb"); };
    document.addEventListener("focusin", on); document.addEventListener("focusout", off);
    return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", off); };
  }, []);

  const nav: Nav = {
    tab: (t) => { setReading(null); setPage(null); setTab(t); },
    open: (id) => setReading(id),
    askAbout: (q) => { setDraft(q); setReading(null); setPage(null); setTab("ask"); },
    go: (p) => { setReading(null); if (p === "me") { setPage(null); setTab("me"); } else setPage(p); },
  };

  if (loadErr) return <div className="splash"><img src="apple-touch-icon.png" alt="" className="app-icon" /><p>Couldn't connect.</p><p className="muted small">{loadErr}</p><button className="btn primary" onClick={() => location.reload()}>Try again</button></div>;
  if (session === undefined || (session && !profileLoaded)) return <Splash />;
  if (!session) return <Login />;
  if (!profile) return <ProfileForm onDone={() => setTab("reels")} />;
  if (page === "profile") return <ProfileForm existing={profile} onDone={() => setPage("me")} onCancel={() => setPage("me")} />;
  if (!all.length) return <Splash />;

  if (page?.startsWith("lesson:")) {
    const lid = Number(page.slice(7));
    const lv = all.find((x) => x.id === lid);
    const nx = all[all.findIndex((x) => x.id === lid) + 1];
    if (lv) return <Lesson key={lid} v={lv} next={nx} onClose={() => setPage(null)} onNext={() => nx && setPage(`lesson:${nx.id}`)} onRead={() => { setPage(null); setReading(lid); }} />;
  }
  const v = reading != null ? all.find((x) => x.id === reading) : undefined;
  const back = () => setPage(null);
  let body;
  if (v) body = <Reader v={v} all={all} nav={nav} onBack={() => setReading(null)} />;
  else if (page === "circles") body = <><div className="pad backbar"><button className="icon" onClick={back}><Icon name="back" /></button></div><Circles all={all} nav={nav} /></>;
  else if (page === "saved" || page === "inbox") body = <ReelList kind={page} nav={nav} onBack={back} />;
  else if (page === "life") body = <><div className="pad backbar"><button className="icon" onClick={back}><Icon name="back" /></button></div><Life nav={nav} /></>;
  else if (page === "library") body = <><div className="pad backbar"><button className="icon" onClick={back}><Icon name="back" /></button></div><Library all={all} nav={nav} /></>;
  else if (page === "paths") body = <Paths all={all} nav={nav} onBack={back} />;
  else if (page?.startsWith("path:")) body = <Paths all={all} nav={nav} openId={page.slice(5)} onBack={back} />;
  else if (tab === "today") body = <Today all={all} nav={nav} />;
  else if (tab === "reels") body = <Reels all={all} nav={nav} />;
  else if (tab === "ask") body = <Ask nav={nav} draft={draft} clearDraft={() => setDraft("")} />;
  else if (tab === "learn") body = <Learn all={all} nav={nav} openLesson={(id) => setPage(`lesson:${id}`)} />;
  else body = <Me all={all} nav={nav} />;

  const overlay = !!v || !!page;
  return (
    <div className="app">
      <main className={`screen ${overlay ? "push" : "fade"} ${!overlay && tab === "reels" ? "full" : ""} ${!overlay && tab === "ask" ? "chatmode" : ""} ${page === "saved" || page === "inbox" ? "" : ""}`} key={`${reading ?? ""}${page ?? ""}${tab}`}>
        {body}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${t.id === tab && !overlay ? "on" : ""} ${t.id === "ask" ? "center" : ""}`} onClick={() => nav.tab(t.id)}>
            <span className="ti">{t.id === "me"
              ? <span className={`tab-av ${t.id === tab && !overlay ? "on" : ""}`}>{(profile?.name || "?")[0].toUpperCase()}</span>
              : <Icon name={t.icon} size={26} stroke={t.id === tab && !overlay ? 2.4 : 1.8} />}</span><span className="tl">{t.label}</span>
          </button>
        ))}
      </nav>

      {shared && (
        <div className="shared-overlay">
          <div className="reels-top"><button className="pill" onClick={() => setShared(null)}>✕ Close</button><b>Shared with you</b></div>
          <ReelCard r={shared} saved={savedKeys.includes(shared.key)} height="100dvh" onSave={() => toggleSave(shared)} onShare={() => setSending(shared)} onAsk={() => { setShared(null); nav.askAbout(`Explain this from ${shared.name}: "${shared.gujarati}"`); }}
            onRead={() => { setShared(null); nav.open(shared.id); }} />
        </div>
      )}
      {sending && <ShareSheet reel={sending} onClose={() => setSending(null)} />}
      {shareReady && (
        <div className="sheet-bg" onClick={() => setShareReady(null)}>
          <div className="sheet center" onClick={(e) => e.stopPropagation()}>
            <div className="grab" /><h3>Your story card is ready ✨</h3>
            <img className="story-prev" src={URL.createObjectURL(shareReady.file)} alt="Story card" />
            <button className="btn primary wide" onClick={async () => { try { await navigator.share({ files: [shareReady.file], text: shareReady.text }); } catch { /* cancelled */ } setShareReady(null); }}>Share</button>
          </div>
        </div>
      )}
      {celebrate && (
        <div className="celebrate" onClick={() => setCelebrate(false)}>
          <div className="cel-flame">🔥</div>
          <b>{Math.max(1, (profile?.streak ?? 0) + (profile?.last_active === new Date().toLocaleDateString("en-CA") ? 0 : 1))}-day streak!</b>
          <p>You showed up today. Maharaj is pleased with consistency 🙏</p>
        </div>
      )}
    </div>
  );
}

function Splash() {
  return <div className="splash"><img src="apple-touch-icon.png" alt="" className="app-icon" /><p className="muted">Jay Swaminarayan 🙏</p></div>;
}
