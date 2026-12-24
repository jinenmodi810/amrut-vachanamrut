import { useState } from "react";
import { setState, type Lang } from "../lib/store";

const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" }, { id: "hinglish", label: "Hinglish" }, { id: "hi", label: "हिन्दी" }, { id: "gu", label: "ગુજરાતી" },
];

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [profile, setProfile] = useState("");

  const finish = () => setState({ name: name.trim(), lang, profile: profile.trim(), readLang: lang === "gu" ? "gu" : lang === "hi" ? "hi" : "en", onboarded: true });

  return (
    <div className="onb">
      <div className="onb-glow" />
      {step === 0 && (
        <div className="onb-card">
          <div className="logo big">🪔</div>
          <h1>Amrut</h1>
          <p className="muted">All 273 Vachanamruts of Bhagwan Swaminarayan.<br />Read it, ask it anything, and build a daily streak.</p>
          <button className="btn primary" onClick={() => setStep(1)}>Jay Swaminarayan 🙏 Let's start</button>
        </div>
      )}
      {step === 1 && (
        <div className="onb-card">
          <h2>What should I call you?</h2>
          <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <h2>Answer me in</h2>
          <div className="chips">{LANGS.map((l) => <button key={l.id} className={`chip ${lang === l.id ? "on" : ""}`} onClick={() => setLang(l.id)}>{l.label}</button>)}</div>
          <button className="btn primary" onClick={() => setStep(2)}>Next</button>
        </div>
      )}
      {step === 2 && (
        <div className="onb-card">
          <h2>A little about you</h2>
          <p className="muted small">Optional. Helps answers fit your life — student, working, family, what you're working on. Stays only on this phone.</p>
          <textarea className="input" rows={4} placeholder="e.g. 26, software developer in Chicago, trying to do daily puja and stay calm at work" value={profile} onChange={(e) => setProfile(e.target.value)} />
          <button className="btn primary" onClick={finish}>Enter Amrut ✨</button>
          <p className="muted tiny">Answers are AI explanations of the Vachanamrut text, not the words of a sant. For guidance on big decisions, also speak with your sants and elders.</p>
        </div>
      )}
    </div>
  );
}
