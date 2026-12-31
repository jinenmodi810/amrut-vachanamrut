import { useState } from "react";
import { profileTags } from "../lib/api";
import { sb, errText, type Profile } from "../lib/supabase";
import { setState, type Lang } from "../lib/store";
import { AGES, GOALS, ROLES, STRUGGLES } from "../lib/themes";
import { MODES, type Mode } from "../lib/i18n";
import { getState } from "../lib/store";

const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" }, { id: "gu", label: "ગુજરાતી" }, { id: "hi", label: "हिन्दी" }, { id: "hinglish", label: "Hinglish" },
];

function Chips({ options, value, onChange, multi = true, max = 5 }: { options: string[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean; max?: number }) {
  return (
    <div className="chips">
      {options.map((o) => {
        const on = value.includes(o);
        return <button key={o} type="button" className={`chip ${on ? "on" : ""}`} onClick={() => {
          if (!multi) onChange([o]);
          else onChange(on ? value.filter((x) => x !== o) : value.length >= max ? value : [...value, o]);
        }}>{o}</button>;
      })}
    </div>
  );
}

/** First-run form (and "Edit profile"). Saved to Supabase; AI turns it into theme weights for the feed. */
export default function ProfileForm({ existing, onDone, onCancel }: { existing?: Profile | null; onDone: (p: Profile) => void; onCancel?: () => void }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(existing?.name ?? "");
  const [username, setUsername] = useState(existing?.username ?? "");
  const [age, setAge] = useState<string[]>(existing?.age_range ? [existing.age_range] : []);
  const [role, setRole] = useState<string[]>(existing?.role ? [existing.role] : []);
  const [struggles, setStruggles] = useState<string[]>(existing?.struggles ?? []);
  const [goals, setGoals] = useState<string[]>(existing?.goals ?? []);
  const [about, setAbout] = useState(existing?.about ?? "");
  const [mandir, setMandir] = useState(existing?.mandir ?? "");
  const [lang, setLang] = useState<Lang>((existing?.lang as Lang) ?? "en");
  const [mode, setMode] = useState<Mode>(getState().mode ?? "student");
  const [goal, setGoal] = useState<number>(getState().dailyGoal ?? 3);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const steps = 5;
  const next = () => {
    setErr("");
    if (step === 1 && (!name.trim() || !/^[a-z0-9_]{3,20}$/.test(username))) { setErr("Add your name and a username (3–20 lowercase letters, numbers or _)."); return; }
    if (step === 2 && (!age.length || !role.length)) { setErr("Pick your age and what you do."); return; }
    setStep(step + 1);
  };

  const save = async () => {
    setErr(""); setBusy(true);
    try {
      const { data: u } = await sb.auth.getUser();
      if (!u.user) throw new Error("Please sign in again");
      const row = {
        id: u.user.id, name: name.trim(), username, age_range: age[0], role: role[0], struggles, goals,
        about: about.trim().slice(0, 1000), mandir: mandir.trim() || null, lang, updated_at: new Date().toISOString(),
      };
      const { data, error } = await sb.from("profiles").upsert(row).select().single();
      if (error) throw error;
      let p = data as Profile;
      try { const t = await profileTags(); p = { ...p, tags: t.tags }; } catch { /* feed still works without tags */ }
      setState({ profile: p, lang, name: p.name, onboarded: true, mode, dailyGoal: goal });
      onDone(p);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };

  return (
    <div className="onb form">
      <div className="onb-glow" />
      <div className="onb-card">
        <div className="steps-dots">{[...Array(steps)].map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>

        {step === 0 && (<>
          <h1 className="h1">Jay Swaminarayan 🙏</h1>
          <h2>Choose your language</h2>
          <p className="muted small left">ભાષા પસંદ કરો · भाषा चुनें</p>
          <div className="pick3">
            {LANGS.filter((l) => l.id !== "hinglish").map((l) => (
              <button key={l.id} type="button" className={`pick ${lang === l.id ? "on" : ""}`} onClick={() => setLang(l.id)}>
                <b>{l.id === "en" ? "Aa" : l.id === "gu" ? "અ" : "अ"}</b><span>{l.label}</span>
              </button>
            ))}
          </div>
          <h2>How do you want to learn?</h2>
          <div className="modes">
            {MODES.map((m) => (
              <button key={m.id} type="button" className={`mode ${mode === m.id ? "on" : ""}`} onClick={() => setMode(m.id)}>
                <span className="mode-e">{m.emoji}</span><span className="grow"><b>{m.title}</b><small>{m.sub}</small></span><span className="mode-t">{m.mins < 2 ? "90 sec" : `${m.mins} min`}</span>
              </button>
            ))}
          </div>
          <h2>Daily goal</h2>
          <div className="pick3">
            {[1, 3, 5].map((g) => {
              const mins = Math.round(g * (MODES.find((m) => m.id === mode)?.mins ?? 3));
              const days = Math.ceil(273 / g);
              return <button key={g} type="button" className={`pick ${goal === g ? "on" : ""}`} onClick={() => setGoal(g)}>
                <b>{g}</b><span>{g === 1 ? "lesson" : "lessons"} / day</span><small>{mins} min · {days < 60 ? `${Math.round(days / 7)} weeks` : `${Math.round(days / 30)} months`}</small>
              </button>;
            })}
          </div>
          <p className="muted tiny left">You'll learn all 273 Vachanamruts. Change this any time in Edit profile.</p>
        </>)}

        {step === 1 && (<>
          <p className="muted left">Let's make Sathi yours. This takes a minute.</p>
          <h2>Your name</h2>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="First name" autoComplete="given-name" />
          <h2>Pick a username</h2>
          <div className="at"><span>@</span><input className="input" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} placeholder="jinen_m" autoCapitalize="none" autoCorrect="off" /></div>
          <p className="muted tiny left">Friends use this to send you reels and add you to circles.</p>
        </>)}

        {step === 2 && (<>
          <h2>Your age</h2>
          <Chips options={AGES} value={age} onChange={setAge} multi={false} />
          <h2>What do you do?</h2>
          <Chips options={ROLES} value={role} onChange={setRole} multi={false} />
          <h2>Your mandir <span className="muted small">(optional)</span></h2>
          <input className="input" value={mandir} onChange={(e) => setMandir(e.target.value)} placeholder="e.g. Bartlett, IL" />
        </>)}

        {step === 3 && (<>
          <h2>What's on your mind lately?</h2>
          <p className="muted small left">Pick up to 5. Your feed and paths are built around these.</p>
          <Chips options={STRUGGLES} value={struggles} onChange={setStruggles} />
          <h2>Tell us more <span className="muted small">(optional)</span></h2>
          <textarea className="input" rows={4} value={about} onChange={(e) => setAbout(e.target.value)} maxLength={1000}
            placeholder="e.g. IT engineer in Chicago, waiting on H-1B lottery results, parents want me to move back…" />
          <p className="muted tiny left">🔒 Only you can see this. It's used to pick which Vachanamruts you see.</p>
        </>)}

        {step === 4 && (<>
          <h2>What do you want from Sathi?</h2>
          <Chips options={GOALS} value={goals} onChange={setGoals} max={3} />
        </>)}

        {err && <p className="err">{err}</p>}
        <div className="form-nav">
          {step > 0 ? <button className="btn ghost" onClick={() => setStep(step - 1)} disabled={busy}>Back</button>
            : onCancel && <button className="btn ghost" onClick={onCancel}>Cancel</button>}
          {step < steps - 1
            ? <button className="btn primary" onClick={next}>Next</button>
            : <button className="btn primary" onClick={save} disabled={busy}>{busy ? "Building your feed…" : existing ? "Save" : "Build my feed ✨"}</button>}
        </div>
      </div>
    </div>
  );
}
