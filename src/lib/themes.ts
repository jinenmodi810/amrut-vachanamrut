// Life themes (must match THEME_KEYS in the backend) and how people pick them.
export const THEME_LABEL: Record<string, string> = {
  career_work: "Career pressure", future_uncertainty: "Uncertain future", visa_immigration: "Visa / H-1B stress",
  studies_exams: "Studies & exams", money_finances: "Money worries", family_conflict: "Family tension",
  relationships_heartbreak: "Relationships", marriage: "Marriage", loneliness: "Loneliness", anxiety_fear: "Anxiety",
  anger: "Anger", jealousy_comparison: "Comparison", ego_pride: "Ego", desires_temptation: "Temptation",
  phone_distraction: "Phone & focus", laziness_discipline: "Discipline", purpose_meaning: "Purpose",
  grief_loss: "Grief & loss", health_body: "Health", faith_doubt: "Doubts in faith", devotion_bhakti: "Bhakti",
  seva_service: "Seva", good_company_satsang: "Satsang & friends", detachment: "Letting go",
  self_identity_atma: "Who am I", gratitude_contentment: "Contentment", forgiveness: "Forgiveness",
  leadership_responsibility: "Leadership", criticism_insult: "Criticism & insults", patience_hardship: "Hard times",
};

export const ROLES = ["High school student", "College student", "Grad student", "IT / software", "Healthcare", "Business / finance", "Job hunting", "Parent", "Other"];
export const AGES = ["13–17", "18–24", "25–34", "35+"];
export const STRUGGLES = [
  "Career pressure", "Visa / H-1B stress", "Exams & grades", "Job search", "Family tension", "Breakup / relationships",
  "Loneliness", "Anxiety & overthinking", "Anger", "Comparing myself to others", "Phone addiction", "No motivation",
  "Lost my purpose", "Grief", "Doubts about faith", "Money stress",
];
export const GOALS = ["Inner peace", "Stronger faith", "Focus & discipline", "Better relationships", "Understand the Vachanamrut", "Less anger", "Confidence", "Seva & leadership"];

export type Index = Record<number, { themes: Record<string, number>; situations: string[]; summary: string }>;

/** How well a Vachanamrut fits a person: dot product of their theme weights and its theme weights. */
export function score(tags: Record<string, number>, themes: Record<string, number>): number {
  let s = 0;
  for (const k in tags) s += (tags[k] ?? 0) * (themes[k] ?? 0);
  return s;
}

/** Best-matching theme between person and Vachanamrut, for the "For you" chip. */
export function topMatch(tags: Record<string, number>, themes: Record<string, number>): string | null {
  let best: string | null = null, b = 0;
  for (const k in tags) { const v = (tags[k] ?? 0) * (themes[k] ?? 0); if (v > b) { b = v; best = k; } }
  return b >= 4 ? THEME_LABEL[best!] ?? null : null;
}

/** Ranked Vachanamrut ids for this person: mostly best matches, with some discovery mixed in. */
export function rankFor(tags: Record<string, number>, index: Index, allIds: number[], seen: Set<number>): number[] {
  const fresh = allIds.filter((id) => !seen.has(id));
  const pool = fresh.length ? fresh : allIds;
  const scored = pool.map((id) => ({ id, s: index[id] ? score(tags, index[id].themes) + Math.random() * 2 : Math.random() }));
  scored.sort((a, b) => b.s - a.s);
  const top = scored.slice(0, Math.ceil(scored.length * 0.4));
  const rest = scored.slice(top.length).sort(() => Math.random() - 0.5);
  const out: number[] = [];
  let ti = 0, ri = 0;
  while (out.length < pool.length) { // 3 matches, then 1 discovery
    for (let k = 0; k < 3 && ti < top.length; k++) out.push(top[ti++].id);
    if (ri < rest.length) out.push(rest[ri++].id);
    if (ti >= top.length && ri >= rest.length) break;
  }
  return out;
}

// ---------- Struggle Paths: 7-day guided journeys ----------
export type Path = { id: string; title: string; emoji: string; blurb: string; themes: Record<string, number>; color: string };
export const PATHS: Path[] = [
  { id: "visa", title: "Visa & Future Anxiety", emoji: "🛂", blurb: "H-1B lottery, OPT, job offers — trusting God when the future is unclear.", themes: { visa_immigration: 3, future_uncertainty: 3, anxiety_fear: 2, patience_hardship: 2, faith_doubt: 1 }, color: "ocean" },
  { id: "exams", title: "Exam Pressure", emoji: "📚", blurb: "Focus, discipline and calm before results.", themes: { studies_exams: 3, laziness_discipline: 2, anxiety_fear: 2, phone_distraction: 1 }, color: "forest" },
  { id: "anger", title: "Anger at Home", emoji: "🌋", blurb: "When family fights get loud — cooling down the way Maharaj taught.", themes: { anger: 3, family_conflict: 3, forgiveness: 2, ego_pride: 1 }, color: "ember" },
  { id: "heart", title: "Heartbreak", emoji: "💔", blurb: "Healing attachment and finding your worth beyond one person.", themes: { relationships_heartbreak: 3, detachment: 3, loneliness: 2, self_identity_atma: 2 }, color: "lotus" },
  { id: "compare", title: "Stop Comparing", emoji: "📱", blurb: "Instagram highlight reels vs your real life — jealousy and contentment.", themes: { jealousy_comparison: 3, gratitude_contentment: 3, ego_pride: 2, phone_distraction: 1 }, color: "sunrise" },
  { id: "career", title: "Career Crossroads", emoji: "🧭", blurb: "Job hunt, layoffs, choosing a path — doing your duty, leaving the results.", themes: { career_work: 3, purpose_meaning: 2, future_uncertainty: 2, patience_hardship: 2 }, color: "night" },
  { id: "focus", title: "Phone Detox", emoji: "🔕", blurb: "Taking your mind back from the scroll.", themes: { phone_distraction: 3, desires_temptation: 2, laziness_discipline: 2, devotion_bhakti: 1 }, color: "forest" },
  { id: "faith", title: "Doubts About Faith", emoji: "🕯️", blurb: "Honest questions — and what Maharaj says about knowing God.", themes: { faith_doubt: 3, devotion_bhakti: 2, good_company_satsang: 2, self_identity_atma: 2 }, color: "night" },
];

export function pathDays(path: Path, index: Index, allIds: number[]): number[] {
  return allIds
    .map((id) => ({ id, s: index[id] ? score(path.themes, index[id].themes) : -1 }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.id - b.id)
    .slice(0, 7)
    .map((x) => x.id);
}
