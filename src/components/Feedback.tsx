import { useState } from "react";
import { sb, errText } from "../lib/supabase";

export const APP_VERSION = "1.0.0-beta";

/** "Report a bug / idea" sheet → feedback table in Supabase. */
export default function Feedback({ screen, onClose }: { screen: string; onClose: () => void }) {
  const [kind, setKind] = useState<"bug" | "idea" | "content">("bug");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");

  const send = async () => {
    setBusy(true); setErr("");
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from("feedback").insert({
      user_id: u.user?.id, kind, message: text.trim(), screen,
      device: `${navigator.userAgent} · ${innerWidth}×${innerHeight}`, app_version: APP_VERSION,
    });
    setBusy(false);
    if (error) setErr(errText(error)); else setDone(true);
  };

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        {done ? (<><h3>Thank you 🙏</h3><p className="muted">We read every report. This helps make Vachanamrut Sathi better for everyone.</p><button className="btn primary wide" onClick={onClose}>Close</button></>) : (<>
          <h3>Help us improve</h3>
          <div className="seg">{(["bug", "idea", "content"] as const).map((k) => <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>{k === "bug" ? "🐞 Bug" : k === "idea" ? "💡 Idea" : "📖 Wrong content"}</button>)}</div>
          <textarea className="input" rows={5} autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={4000}
            placeholder={kind === "bug" ? "What happened? What did you expect?" : kind === "idea" ? "What would make Vachanamrut Sathi better for you?" : "Which reel or answer, and what's wrong with it?"} />
          <p className="muted tiny">We'll include your screen ({screen}) and device type.</p>
          {err && <p className="err">{err}</p>}
          <button className="btn primary wide" disabled={busy || !text.trim()} onClick={send}>{busy ? "Sending…" : "Send"}</button>
        </>)}
      </div>
    </div>
  );
}
