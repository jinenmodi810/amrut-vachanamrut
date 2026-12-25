import { useEffect, useState } from "react";

const HOOKS = [
  "Waiting on your H-1B? Maharaj has something to say.",
  "Comparing yourself on Instagram? There's a vachan for that.",
  "Exams tomorrow, mind racing? Read this first.",
  "Angry at home again? 200-year-old advice that still works.",
  "Feel far from satsang? Start with 2 minutes a day.",
];
import { sb, errText } from "../lib/supabase";

const COUNTRIES = [{ code: "+1", flag: "🇺🇸", label: "US / Canada" }, { code: "+91", flag: "🇮🇳", label: "India" }, { code: "+44", flag: "🇬🇧", label: "UK" }];

export default function Login() {
  const [cc, setCc] = useState("+1");
  const [num, setNum] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [agree, setAgree] = useState(false);
  const phone = (() => {
    const raw = num.trim();
    if (raw.startsWith("+")) return `+${raw.replace(/\D/g, "")}`; // full international number typed
    let d = raw.replace(/\D/g, "");
    if (cc === "+1" && d.length === 11 && d.startsWith("1")) d = d.slice(1);
    if (cc === "+91" && d.length === 11 && d.startsWith("0")) d = d.slice(1);
    return `${cc}${d}`;
  })();
  const [h, setH] = useState(0);
  useEffect(() => { const t = setInterval(() => setH((x) => (x + 1) % HOOKS.length), 3200); return () => clearInterval(t); }, []);

  const send = async () => {
    setErr("");
    if (num.replace(/\D/g, "").length < 7) { setErr("Enter your phone number"); return; }
    if (!agree) { setErr("Please confirm you're 13 or older and accept the terms"); return; }
    setBusy(true);
    const { error } = await sb.auth.signInWithOtp({ phone });
    setBusy(false);
    if (error) setErr(error.message.includes("provider") ? "Phone login isn't switched on yet — the SMS service still needs to be connected." : errText(error));
    else setStep("code");
  };

  // Beta: sign in without a phone (Supabase anonymous user). The phone can be linked later in Me.
  const skip = async () => {
    setErr("");
    if (!agree) { setErr("Please confirm you're 13 or older and accept the terms"); return; }
    setBusy(true);
    const { error } = await sb.auth.signInAnonymously();
    setBusy(false);
    if (error) setErr(error.message.toLowerCase().includes("anonymous") ? "Guest sign-in isn't switched on yet (Supabase → Authentication → Allow anonymous sign-ins)." : errText(error));
  };

  const verify = async () => {
    setErr(""); setBusy(true);
    const { error } = await sb.auth.verifyOtp({ phone, token: code.trim(), type: "sms" });
    setBusy(false);
    if (error) setErr(error.message.toLowerCase().includes("expired") || error.message.toLowerCase().includes("invalid") ? "That code didn't work. Check it or send a new one." : errText(error));
  };

  return (
    <div className="onb">
      <div className="onb-glow" />
      <div className="onb-card">
        <img src="apple-touch-icon.png" alt="" className="app-icon" />
        <h1>Vachanamrut <span>Sathi</span></h1>
        <p className="muted">Your daily companion for the Vachanamrut.</p>
        <div className="hook-rotator"><p key={h}>{HOOKS[h]}</p></div>
        <div className="feat-row"><span>🎬 Reels for you</span><span>💬 Sabha as a chat</span><span>🫶 Mandir circles</span></div>

        {step === "phone" ? (
          <>
            <h2>Your phone number</h2>
            <div className="phone-row">
              <select className="input cc" value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Country code">
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.flag} {c.code}</option>)}
              </select>
              <input className="input" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(312) 555-0123" value={num} onChange={(e) => setNum(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
            </div>
            <label className="toggle small">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>I'm 13 or older and agree to the <a href="privacy.html" target="_blank" rel="noreferrer">Privacy Policy & Terms</a>.</span>
            </label>
            <button className="btn primary" onClick={send} disabled={busy}>{busy ? "Sending…" : "Send code"}</button>
            <p className="muted tiny">We'll text you a 6-digit code. Message & data rates may apply.</p>
            <div className="or"><span>or</span></div>
            <button className="btn wide" onClick={skip} disabled={busy}>Continue without phone (beta)</button>
            <p className="muted tiny">You can add your phone later in Me, so you don't lose your progress.</p>
          </>
        ) : (
          <>
            <h2>Enter the code</h2>
            <p className="muted small left">Sent to {phone}. <button className="link" onClick={() => { setStep("phone"); setCode(""); }}>Change</button></p>
            <input className="input otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" value={code}
              onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setCode(v); }} onKeyDown={(e) => e.key === "Enter" && verify()} autoFocus />
            <button className="btn primary" onClick={verify} disabled={busy || code.length < 6}>{busy ? "Checking…" : "Continue"}</button>
            <button className="link" onClick={send} disabled={busy}>Resend code</button>
          </>
        )}
        {err && <p className="err">{err}</p>}
      </div>
    </div>
  );
}
