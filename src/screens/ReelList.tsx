import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import type { Nav } from "../App";
import ReelCard from "../components/ReelCard";
import SendSheet from "../components/SendSheet";
import type { Reel } from "../lib/api";
import { toggleSave } from "../lib/saves";
import { shareReel } from "../lib/share";
import { useStore } from "../lib/store";
import { sb } from "../lib/supabase";

type Item = { reel: Reel; from?: string; note?: string | null; id?: string; seen?: boolean };

/** "Saved" and "Inbox": a list that opens into a full-screen reel viewer. */
export default function ReelList({ kind, nav, onBack }: { kind: "saved" | "inbox"; nav: Nav; onBack: () => void }) {
  const savedKeys = useStore((s) => s.savedKeys);
  const [items, setItems] = useState<Item[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [sending, setSending] = useState<Reel | null>(null);

  useEffect(() => {
    (async () => {
      if (kind === "saved") {
        const { data } = await sb.from("saved_reels").select("reel, created_at").order("created_at", { ascending: false });
        setItems((data ?? []).map((r) => ({ reel: r.reel as Reel })));
      } else {
        const { data } = await sb.rpc("my_inbox");
        const rows = (data ?? []) as { id: string; reel: Reel; note: string | null; seen: boolean; from_name: string; from_username: string }[];
        setItems(rows.map((r) => ({ reel: r.reel, from: `${r.from_name} (@${r.from_username})`, note: r.note, id: r.id, seen: r.seen })));
        const unseen = rows.filter((r) => !r.seen).map((r) => r.id);
        if (unseen.length) await sb.from("shares").update({ seen: true }).in("id", unseen);
      }
    })();
  }, [kind]);

  if (open !== null && items) {
    return (
      <div className="reels viewer">
        <div className="reels-top"><button className="pill" onClick={() => setOpen(null)}>‹ Back</button><span /></div>
        {items.slice(open).concat(items.slice(0, open)).map((it) => (
          <div key={it.id ?? it.reel.key} className="viewer-item">
            {it.from && <div className="from-banner">📨 From {it.from}{it.note ? ` · “${it.note}”` : ""}</div>}
            <ReelCard r={it.reel} saved={savedKeys.includes(it.reel.key)} onSave={() => toggleSave(it.reel)} onSend={() => setSending(it.reel)}
              onShare={() => shareReel(it.reel)} onAsk={() => nav.askAbout(`Explain this from ${it.reel.name}: "${it.reel.gujarati}"`)} onRead={() => nav.open(it.reel.id)} />
          </div>
        ))}
        {sending && <SendSheet reel={sending} onClose={() => setSending(null)} />}
      </div>
    );
  }

  return (
    <div className="pad">
      <header className="top"><button className="icon" onClick={onBack}><Icon name="back" /></button><h1 className="h1 grow">{kind === "saved" ? "Saved" : "Inbox"}</h1></header>
      {!items && <><div className="shimmer" /><div className="shimmer" /></>}
      {items && !items.length && <p className="muted">{kind === "saved" ? "Tap 📑 on any reel to save it here." : "When friends send you reels, they show up here."}</p>}
      <div className="reel-grid">
        {items?.map((it, i) => (
          <button key={it.id ?? it.reel.key} className={`mini t-${it.reel.theme} ${it.seen === false ? "unseen" : ""}`} onClick={() => setOpen(i)}>
            <span className="mini-emoji">{it.reel.emoji}</span>
            <b>{it.reel.hook}</b>
            <small>{it.from ? `from ${it.from.split(" (")[0]}` : it.reel.name}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
