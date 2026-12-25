import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import type { Nav } from "../App";
import type { Vachanamrut } from "../lib/data";
import { scheduleReminder } from "../lib/device";
import { level, resetAll, setState, streak, useStore, type Lang } from "../lib/store";
import { sb } from "../lib/supabase";
import { THEME_LABEL } from "../lib/themes";
import Feedback, { APP_VERSION } from "../components/Feedback";

const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" }, { id: "hinglish", label: "Hinglish" }, { id: "hi", label: "हिन्दी" }, { id: "gu", label: "ગુજરાતી" },
];

export default function Me({ all, nav, onBack }: { all: Vachanamrut[]; nav: Nav; onBack: () => void }) {
  const s = useStore((x) => x);
  const [msg, setMsg] = useState("");
  const [fb, setFb] = useState(false);
  const p = s.profile;
  const st = p ? (p.last_active && new Date(`${p.last_active}T00:00`) >= new Date(Date.now() - 2 * 86400000) ? p.streak : 0) : streak(s.activeDays);
  const lv = level(p?.xp ?? s.xp);
  const topTags = Object.entries(p?.tags ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const [guest, setGuest] = useState(false);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  useEffect(() => { sb.auth.getUser().then(({ data }) => setGuest(!!data.user?.is_anonymous)); }, []);
  const linkPhone = async () => {
    setMsg("");
    const full = phone.startsWith("+") ? phone.replace(/[^\d+]/g, "") : `+1${phone.replace(/\D/g, "")}`;
    if (!otpSent) {
      const { error } = await sb.auth.updateUser({ phone: full });
      if (error) setMsg(error.message.toLowerCase().includes("provider") || error.message.toLowerCase().includes("sms") ? "Phone sign-in isn't switched on yet — try again soon." : error.message);
      else { setOtpSent(true); setMsg("Code sent ✓"); }
    } else {
      const { error } = await sb.auth.verifyOtp({ phone: full, token: otp, type: "phone_change" });
      if (error) setMsg(error.message); else { setGuest(false); setMsg("Phone added ✓ You can now sign in with it on any device."); }
    }
  };
  const signOut = async () => {
    if (guest && !confirm("You're signed in as a guest. If you sign out, you'll lose this account and your progress. Sign out anyway?")) return;
    await sb.auth.signOut(); resetAll();
  };
  const deleteAccount = async () => {
    if (!confirm("Delete your Vachanamrut Sathi account? Your profile, saves, circles and shares are removed permanently.")) return;
    const { error } = await sb.rpc("delete_my_account");
    if (error) { setMsg(error.message); return; }
    await sb.auth.signOut(); localStorage.clear(); resetAll(); location.reload();
  };
  const readN = Object.keys(s.read).length;
  const secDone = (sec: string) => all.filter((v) => v.section === sec).every((v) => s.read[v.id]);

  const badges = [
    { icon: "🌱", name: "First step", got: readN >= 1, hint: "Read 1 Vachanamrut" },
    { icon: "🔥", name: "7-day streak", got: st >= 7 || longest(s.activeDays) >= 7, hint: "7 days in a row" },
    { icon: "🌕", name: "30-day streak", got: longest(s.activeDays) >= 30, hint: "30 days in a row" },
    { icon: "📚", name: "25 read", got: readN >= 25, hint: "Read 25" },
    { icon: "🏔️", name: "Gadhada I", got: secDone("Gadhada I"), hint: "Finish Gadhada I" },
    { icon: "💯", name: "100 read", got: readN >= 100, hint: "Read 100" },
    { icon: "👑", name: "All 273", got: readN >= all.length, hint: "Read the whole Vachanamrut" },
    { icon: "🪔", name: "Seeker", got: s.chat.filter((c) => c.role === "user").length >= 10, hint: "Ask 10 questions" },
  ];

  const last14 = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d.toLocaleDateString("en-CA"); });

  const reminder = async (on: boolean, hour = s.reminder.hour, minute = s.reminder.minute) => {
    const ok = await scheduleReminder(on, hour, minute);
    if (!ok && on) { setMsg("Notifications aren't allowed. Turn them on in Settings."); return; }
    setState({ reminder: { on, hour, minute } });
    setMsg(on ? `Daily reminder set for ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` : "Reminder off");
  };

  return (
    <div className="pad">
      <header className="top"><button className="icon" onClick={onBack}><Icon name="back" /></button><div className="grow"><h1 className="h1">{p?.name || s.name || "Me"}</h1>{p?.username && <p className="muted small">@{p.username}{p.mandir ? ` · ${p.mandir}` : ""}</p>}</div></header>
      <section className="card">
        <div className="between"><p className="eyebrow">Your feed is tuned for</p><button className="link" onClick={() => nav.go("profile")}>Edit profile</button></div>
        <div className="chips">{topTags.length ? topTags.map(([k]) => <span key={k} className="chip static">{THEME_LABEL[k] ?? k}</span>) : <span className="muted small">Fill in your profile to personalise your feed.</span>}</div>
      </section>
      {guest && (
        <section className="card hero">
          <p className="eyebrow">📱 Secure your account</p>
          <p className="small">You're using Vachanamrut Sathi as a guest. Add your phone so you can sign in on another device and never lose your streak.</p>
          <input className="input" type="tel" inputMode="tel" placeholder="(312) 555-0123 or +91…" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={otpSent} />
          {otpSent && <input className="input otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />}
          <button className="btn primary" disabled={!phone || (otpSent && otp.length < 6)} onClick={linkPhone}>{otpSent ? "Verify" : "Send code"}</button>
        </section>
      )}
      <div className="group">
        <button className="g-row" onClick={() => nav.go("saved")}><span className="g-ic c-saffron"><Icon name="bookmark" size={19} /></span><span className="g-tx"><b>Saved reels</b></span><Icon name="chev" size={18} className="g-chev" /></button>
        <button className="g-row" onClick={() => nav.go("inbox")}><span className="g-ic c-navy"><Icon name="inbox" size={19} /></span><span className="g-tx"><b>Inbox</b></span><Icon name="chev" size={18} className="g-chev" /></button>
        <button className="g-row" onClick={() => nav.go("life")}><span className="g-ic c-purple"><Icon name="pen" size={19} /></span><span className="g-tx"><b>Journal</b></span><Icon name="chev" size={18} className="g-chev" /></button>
      </div>
      <section className="card level">
        <div className="between"><b>Level {lv.lvl} · {lv.title}</b><span className="muted small">{lv.toNext} XP to next</span></div>
        <div className="bar big"><i style={{ width: `${lv.pct * 100}%` }} /></div>
        <div className="stats">
          <div className="stat"><b>🔥 {st}</b><span>streak</span></div>
          <div className="stat"><b>{p?.xp ?? s.xp}</b><span>XP</span></div>
          <div className="stat"><b>{Math.round((readN / all.length) * 100)}%</b><span>of 273</span></div>
        </div>
        <div className="days">{last14.map((d) => <i key={d} className={s.activeDays.includes(d) ? "on" : ""} title={d} />)}</div>
      </section>

      <p className="eyebrow">Badges</p>
      <div className="badges">{badges.map((b) => <div key={b.name} className={`badge ${b.got ? "got" : ""}`} title={b.hint}><span>{b.icon}</span><b>{b.name}</b><small>{b.hint}</small></div>)}</div>

      <p className="eyebrow">Settings</p>
      <section className="card settings">
        <label>Answer language</label>
        <div className="chips">{LANGS.map((l) => <button key={l.id} className={`chip ${s.lang === l.id ? "on" : ""}`} onClick={() => setState({ lang: l.id })}>{l.label}</button>)}</div>

        <label className="toggle"><input type="checkbox" checked={s.reminder.on} disabled={!("Capacitor" in window && (window as unknown as { Capacitor: { isNativePlatform: () => boolean } }).Capacitor.isNativePlatform())} onChange={(e) => reminder(e.target.checked)} /> Daily Vachanamrut reminder</label>
        {!("Capacitor" in window) && <p className="muted tiny">Daily reminders arrive with the iPhone app (coming soon).</p>}
        {s.reminder.on && (
          <input type="time" className="input" value={`${String(s.reminder.hour).padStart(2, "0")}:${String(s.reminder.minute).padStart(2, "0")}`}
            onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); reminder(true, h, m); }} />
        )}
        {msg && <p className="muted small">{msg}</p>}

        <label className="toggle"><input type="checkbox" checked={s.speakReplies} onChange={(e) => setState({ speakReplies: e.target.checked })} /> Read answers aloud</label>

        <button className="btn wide" onClick={() => setFb(true)}><Icon name="bug" size={18} /> Report a bug or idea</button>
        <div className="between">
          <button className="btn ghost" onClick={() => { const blob = new Blob([JSON.stringify({ ...s, translations: undefined }, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "amrut-backup.json"; a.click(); }}>Export my data</button>
          <button className="btn ghost" onClick={signOut}>Sign out</button>
        </div>
        <button className="btn ghost danger wide" onClick={deleteAccount}>Delete my account</button>
        <a className="link" href="privacy.html" target="_blank" rel="noreferrer">Privacy Policy & Terms</a>
      </section>
      <p className="muted tiny center">Vachanamrut Sathi {APP_VERSION} · Independent app, not affiliated with any sanstha. Vachanamrut text: original Gujarati (1819–1829). English and Hindi are AI translations; answers and reels are AI explanations — for important decisions, also speak with your sants and elders.</p>
      {fb && <Feedback screen="me" onClose={() => setFb(false)} />}
    </div>
  );
}

function longest(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0, run = 0, prev = "";
  for (const d of sorted) {
    const p = new Date(`${d}T00:00`); p.setDate(p.getDate() - 1);
    run = prev === p.toLocaleDateString("en-CA") ? run + 1 : 1;
    best = Math.max(best, run); prev = d;
  }
  return best;
}
