// Amrut backend: ask, lesson, lesson_list, learn_batch (admin), translate, daily, reels, replay, profile_tags, index_batch (admin).
// The Claude API key lives only here (secret ANTHROPIC_API_KEY), never in the app.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { loadCorpus, type V } from "./corpus.ts";

const VACH: V[] = await loadCorpus();
const byId = new Map(VACH.map((v) => [v.id, v]));
const INDEX = VACH.map((v) => `${v.id}|${v.section} ${v.number}|${v.title}`).join("\n");

const MODEL = Deno.env.get("CLAUDE_MODEL") ?? "claude-sonnet-5-5";
const FAST_MODEL = Deno.env.get("CLAUDE_FAST_MODEL") ?? "claude-haiku-5-5";

// Life-theme taxonomy used to match people to Vachanamruts.
const THEME_KEYS = [
  "career_work", "future_uncertainty", "visa_immigration", "studies_exams", "money_finances", "family_conflict",
  "relationships_heartbreak", "marriage", "loneliness", "anxiety_fear", "anger", "jealousy_comparison", "ego_pride",
  "desires_temptation", "phone_distraction", "laziness_discipline", "purpose_meaning", "grief_loss", "health_body",
  "faith_doubt", "devotion_bhakti", "seva_service", "good_company_satsang", "detachment", "self_identity_atma",
  "gratitude_contentment", "forgiveness", "leadership_responsibility", "criticism_insult", "patience_hardship",
];
const DAILY_LIMIT = Number(Deno.env.get("DAILY_ASK_LIMIT") ?? "40");
const LANG: Record<string, string> = {
  en: "simple modern English",
  hi: "simple Hindi (Devanagari script)",
  gu: "simple Gujarati (Gujarati script)",
  hinglish: "Hinglish (Hindi in Roman letters mixed with English, like a Gen Z friend texts)",
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function claude(system: string, user: string, maxTokens = 1500): Promise<string> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] }),
  });
  if (!r.ok) throw new Error(`Claude API ${r.status}: ${await r.text()}`);
  const data = await r.json();
  return data.content.map((c: { text?: string }) => c.text ?? "").join("");
}

/** Structured outputs: Claude's reply is guaranteed to be JSON matching the schema. */
async function claudeJson<T>(system: string, user: string, schema: Record<string, unknown>, maxTokens = 1500, model = MODEL): Promise<T> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model, max_tokens: maxTokens, system,
      messages: [{ role: "user", content: user }],
      output_config: { format: { type: "json_schema", schema } },
    }),
  });
  if (!r.ok) throw new Error(`Claude API ${r.status}: ${await r.text()}`);
  const data = await r.json();
  if (data.stop_reason === "max_tokens") throw new Error("Answer was cut off — try again");
  const texts = data.content.filter((c: { type: string }) => c.type === "text");
  if (!texts.length) throw new Error("No answer from Claude");
  return JSON.parse(texts[texts.length - 1].text) as T;
}
const S = (props: Record<string, unknown>) => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false });
const str = { type: "string" };


async function userId(req: Request): Promise<string | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  try { // skip the network lookup for the public anon key
    const claims = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (claims.role !== "authenticated") return null;
  } catch { return null; }
  const { data } = await db.auth.getUser(token);
  return data.user?.id ?? null;
}

async function rateLimit(req: Request, bucket = "ask", limit = DAILY_LIMIT): Promise<boolean> {
  const uid = await userId(req);
  const who = `${bucket}:${uid ?? "ip:" + (req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown")}`;
  const day = new Date().toISOString().slice(0, 10);
  const { data } = await db.rpc("bump_usage", { p_who: who, p_day: day });
  return (data as number) <= limit;
}

// ---------- ask ----------
type LifeEntry = { date: string; text: string; mood?: string };
type Turn = { role: "user" | "assistant"; text: string };

async function ask(body: { question: string; lang?: string; life?: LifeEntry[]; profile?: string; history?: Turn[] }) {
  const lang = LANG[body.lang ?? "en"] ?? LANG.en;
  const life = (body.life ?? []).slice(-15).map((e) => `- ${e.date}${e.mood ? ` (${e.mood})` : ""}: ${e.text}`).join("\n");
  const history = (body.history ?? []).slice(-6).map((t) => `${t.role === "user" ? "User" : "Amrut"}: ${t.text}`).join("\n");

  // Step 1: choose the most relevant Vachanamruts from the index.
  let ids: number[] = [];
  try {
    const pick = await claudeJson<{ ids: number[] }>(
      "You are an expert in the Vachanamrut of Bhagwan Swaminarayan. Given an index (id|name|Gujarati title) and a person's question, choose the 3 Vachanamruts whose teaching best addresses it. Use your knowledge of each discourse's content, not only the titles.",
      `INDEX:\n${INDEX}\n\nRecent conversation:\n${history || "(none)"}\n\nQUESTION: ${body.question}`,
      S({ ids: { type: "array", items: { type: "integer" } } }),
      1000,
    );
    ids = (pick.ids ?? []).filter((i) => byId.has(i)).slice(0, 3);
  } catch (e) { console.error(e); }
  if (!ids.length) ids = [37];
  const sources = ids.map((i) => byId.get(i)!).map((v) => `<vachanamrut id="${v.id}" name="${v.section} ${v.number}" title="${v.title}">\n${v.text}\n</vachanamrut>`).join("\n\n");

  // Step 2: answer from those texts.
  const system = `You are Amrut, a warm, wise study companion for the Vachanamrut — the discourses of Bhagwan Swaminarayan. You are NOT Bhagwan and never speak as Him; you explain what He says in the Vachanamrut.

Rules:
- Ground every answer in the Vachanamrut texts provided (original Gujarati). Never invent teachings or quotes.
- Quote 1-2 short lines EXACTLY as they appear in the Gujarati text, then translate them.
- The Vachanamrut is prose, so call quotes "lines" or "vachan", not shloks.
- Personalise using the person's life notes when relevant, gently and without repeating private details unnecessarily.
- Give 2-4 concrete things to do (practical, doable today: a thought to hold, a prayer, a habit, talking to someone).
- For big life, medical, legal or money decisions, suggest also speaking with a trusted sant, elder or professional.
- If the person mentions wanting to harm themselves or being in danger, respond with care first, urge them to contact someone now, and give: US 988 Suicide & Crisis Lifeline (call/text 988); India Tele-MANAS 14416. Keep scripture secondary.
- Write the answer in ${lang}. Be concise: under 220 words for "answer".
- quotes: 1-2 items, each with the Vachanamrut id, the exact Gujarati line, and its translation. steps: 2-4 items. refs: the Vachanamruts used, with one line on why.`;

  const user = `About me: ${body.profile || "(not given)"}\n\nMy recent life notes:\n${life || "(none)"}\n\nConversation so far:\n${history || "(none)"}\n\nSOURCE TEXTS:\n${sources}\n\nMY QUESTION: ${body.question}`;
  const out = await claudeJson<{ answer: string; quotes: { id: number; gujarati: string; translation: string }[]; steps: string[]; refs: { id: number; why: string }[] }>(
    system, user,
    S({
      answer: str,
      quotes: { type: "array", items: S({ id: { type: "integer" }, gujarati: str, translation: str }) },
      steps: { type: "array", items: str },
      refs: { type: "array", items: S({ id: { type: "integer" }, why: str }) },
    }),
    4000,
  );
  const named = (id: number) => { const v = byId.get(id); return v ? `${v.section} ${v.number}` : `#${id}`; };
  return {
    ...out,
    quotes: (out.quotes ?? []).map((q) => ({ ...q, name: named(q.id) })),
    refs: (out.refs ?? []).filter((r) => byId.has(r.id)).map((r) => ({ ...r, name: named(r.id) })),
  };
}

// ---------- translate (cached for everyone) ----------
async function translate(body: { id: number; lang: string }) {
  const v = byId.get(body.id);
  if (!v || !["en", "hi"].includes(body.lang)) throw new Error("bad request");
  const { data } = await db.from("translations").select("text").eq("vid", v.id).eq("lang", body.lang).maybeSingle();
  if (data) return { text: data.text, cached: true };
  const text = await claude(
    `Translate this Vachanamrut discourse of Bhagwan Swaminarayan from Gujarati into ${body.lang === "hi" ? "clear Hindi (Devanagari)" : "clear, faithful modern English"}. Keep paragraph breaks. Keep Sanskrit/Gujarati spiritual terms (e.g. ekantik bhakti, satsang, maya, kal, karma, atma) transliterated with a short gloss in parentheses the first time. Output only the translation.`,
    v.text,
    8000,
  );
  await db.from("translations").upsert({ vid: v.id, lang: body.lang, text });
  return { text, cached: false };
}

// ---------- daily insight (cached per vachanamrut + language) ----------
async function daily(body: { id: number; lang?: string }) {
  const v = byId.get(body.id);
  const lang = body.lang && LANG[body.lang] ? body.lang : "en";
  if (!v) throw new Error("bad request");
  const { data } = await db.from("daily_insights").select("data").eq("vid", v.id).eq("lang", lang).maybeSingle();
  if (data) return data.data;
  const out = await claudeJson(
    `You create a daily card for a Gen Z Vachanamrut learning app. From the Vachanamrut text given, write in ${LANG[lang]}.
headline: max 8 words, catchy. line_gujarati: one short line copied EXACTLY from the text. line_translation: its translation. prasang: 2-3 sentences on the setting and what happened in the sabha (who asked what), from the text only. meaning: 2-3 sentences on what Maharaj teaches. challenge: one small action to do today. quiz: a question with 3 options and the index (0-2) of the correct one.`,
    `${v.section} ${v.number} — ${v.title}\n\n${v.text}`,
    S({ headline: str, line_gujarati: str, line_translation: str, prasang: str, meaning: str, challenge: str,
        quiz: S({ q: str, options: { type: "array", items: str }, answer: { type: "integer" } }) }),
    3000,
  );
  await db.from("daily_insights").upsert({ vid: v.id, lang, data: out });
  return out;
}

// ---------- reels: 3 short swipeable cards per Vachanamrut (cached for everyone) ----------
const THEMES = ["sunrise", "ocean", "forest", "night", "lotus", "ember"];
async function reelsFor(id: number, lang: string) {
  const v = byId.get(id);
  if (!v) return [];
  const { data } = await db.from("reels").select("data").eq("vid", id).eq("lang", lang).maybeSingle();
  if (data) return data.data as unknown[];
  const out = await claudeJson<{ reels: Record<string, string>[] }>(
    `You write short-form vertical "reels" for a Gen Z app that teaches the Vachanamrut of Bhagwan Swaminarayan. From the discourse given, make 3 reels, each about a DIFFERENT teaching in it. Write in ${LANG[lang]}. Punchy, relatable to modern life (college, work, phones, relationships), never preachy, never invent teachings.
hook: scroll-stopping first line, max 10 words. gujarati: one short line copied EXACTLY from the text. translation: its translation. explain: 2 short sentences connecting it to everyday life. action: one tiny thing to try today, max 14 words. emoji: one emoji. theme: one of ${THEMES.join(", ")}.`,
    `${v.section} ${v.number} — ${v.title}\n\n${v.text}`,
    S({ reels: { type: "array", items: S({ hook: str, gujarati: str, translation: str, explain: str, action: str, emoji: str, theme: { type: "string", enum: THEMES } }) } }),
    4000,
  );
  const reels = (out.reels ?? []).slice(0, 3).map((r, i) => ({ ...r, theme: THEMES.includes(r.theme) ? r.theme : THEMES[(id + i) % THEMES.length] }));
  if (reels.length) await db.from("reels").upsert({ vid: id, lang, data: reels });
  return reels;
}
async function reels(body: { ids: number[]; lang?: string }) {
  const lang = body.lang && LANG[body.lang] ? body.lang : "en";
  const ids = (body.ids ?? []).filter((i) => byId.has(i)).slice(0, 4);
  const results = await Promise.all(ids.map(async (id) => {
    try { return (await reelsFor(id, lang)).map((r, i) => ({ ...(r as object), key: `${id}-${i}`, id, name: `${byId.get(id)!.section} ${byId.get(id)!.number}`, title: byId.get(id)!.title })); }
    catch (e) { console.error(e); return []; }
  }));
  const all = results.flat();
  if (!all.length) throw new Error("Couldn't make reels right now — try again");
  return { reels: all };
}


// ---------- one-time theme index (admin only) ----------
const THEME_SCHEMA = S(Object.fromEntries(THEME_KEYS.map((k) => [k, { type: "integer", enum: [0, 1, 2, 3] }])));
async function indexOne(id: number) {
  const v = byId.get(id)!;
  const out = await claudeJson<{ themes: Record<string, number>; situations: string[]; summary: string }>(
    `You index the Vachanamrut of Bhagwan Swaminarayan for an app that matches young people's real-life struggles to the right discourse.
For the discourse given, score how strongly it speaks to each life theme: 0 = not at all, 1 = touches it, 2 = clearly addresses it, 3 = a central teaching on it. Most themes should be 0; give 3 to at most 3 themes.
situations: 3-5 short modern situations (max 10 words each) where this discourse would help, e.g. "Waiting on H-1B lottery results", "Fight with parents about career".
summary: 2 sentences in plain English on what Maharaj teaches here.`,
    `${v.section} ${v.number} — ${v.title}\n\n${v.text}`,
    S({ themes: THEME_SCHEMA, situations: { type: "array", items: str }, summary: str }),
    1500, FAST_MODEL,
  );
  const themes = Object.fromEntries(Object.entries(out.themes).filter(([, w]) => w > 0));
  await db.from("vachanamrut_index").upsert({ vid: id, themes, situations: out.situations, summary: out.summary });
  return id;
}
async function indexBatch(req: Request, body: { ids?: number[]; missing?: boolean }) {
  const { data: cfg } = await db.from("admin_config").select("v").eq("k", "admin_key").single();
  if (!cfg?.v || req.headers.get("x-admin-key") !== cfg.v) throw new Error("forbidden");
  let ids = body.ids ?? [];
  if (body.missing) {
    const { data } = await db.from("vachanamrut_index").select("vid");
    const have = new Set((data ?? []).map((r: { vid: number }) => r.vid));
    ids = VACH.map((v) => v.id).filter((i) => !have.has(i)).slice(0, 12);
  }
  const res = await Promise.allSettled(ids.filter((i) => byId.has(i)).map(indexOne));
  return { done: res.filter((r) => r.status === "fulfilled").length, failed: res.filter((r) => r.status === "rejected").map((r) => String((r as PromiseRejectedResult).reason)).slice(0, 3) };
}

// ---------- profile → theme weights (so the feed is built for this person) ----------
async function profileTags(req: Request) {
  const uid = await userId(req);
  if (!uid) throw new Error("sign in first");
  return tagProfile(uid);
}
async function tagProfile(uid: string) {
  const { data: p } = await db.from("profiles").select("*").eq("id", uid).single();
  if (!p) throw new Error("no profile");
  const out = await claudeJson<{ themes: Record<string, number> }>(
    `Map this young person's profile to life themes so an app can recommend Vachanamrut teachings. Score each theme 0-3 by how much it matters to them right now (3 = what they are struggling with most). Be thoughtful: "IT engineer, H-1B lottery" means visa_immigration 3, future_uncertainty 3, anxiety_fear 2, career_work 2.`,
    JSON.stringify({ role: p.role, life_stage: p.life_stage, age_range: p.age_range, struggles: p.struggles, goals: p.goals, about: p.about }),
    S({ themes: THEME_SCHEMA }),
    4000, FAST_MODEL,
  );
  const tags = Object.fromEntries(Object.entries(out.themes).filter(([, w]) => w > 0));
  await db.from("profiles").update({ tags, updated_at: new Date().toISOString() }).eq("id", uid);
  return { tags };
}

async function retagAll(req: Request) {
  const { data: cfg } = await db.from("admin_config").select("v").eq("k", "admin_key").single();
  if (!cfg?.v || req.headers.get("x-admin-key") !== cfg.v) throw new Error("forbidden");
  const { data } = await db.from("profiles").select("id, tags").limit(500);
  const todo = (data ?? []).filter((r: { tags: Record<string, number> }) => !Object.keys(r.tags ?? {}).length).slice(0, 20);
  const res = await Promise.allSettled(todo.map((r: { id: string }) => tagProfile(r.id)));
  return { done: res.filter((r) => r.status === "fulfilled").length, failed: res.filter((r) => r.status === "rejected").map((r) => String((r as PromiseRejectedResult).reason)) };
}

// ---------- Narration: studio voice for a reel, made once and stored as an MP3 ----------
const NARRATOR_VOICE = Deno.env.get("NARRATOR_VOICE") ?? "sage";
async function narrate(body: { key: string; lang?: string }) {
  const lang = body.lang && LANG[body.lang] ? body.lang : "en";
  const [vid, i] = String(body.key ?? "").split("-").map(Number);
  if (!byId.has(vid) || !(i >= 0 && i < 3)) throw new Error("bad request");
  const path = `${lang}/${vid}-${i}.mp3`;
  const publicUrl = db.storage.from("narration").getPublicUrl(path).data.publicUrl;
  const head = await fetch(publicUrl, { method: "HEAD" });
  if (head.ok) return { url: publicUrl };
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) return { url: null }; // app falls back to the phone's voice
  const { data } = await db.from("reels").select("data").eq("vid", vid).eq("lang", lang).maybeSingle();
  const r = (data?.data as Record<string, string>[] | undefined)?.[i];
  if (!r) throw new Error("reel not found");
  const script = `${r.hook}\n\n${r.translation}\n\n${r.explain}\n\nTry this today: ${r.action}`;
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("TTS_MODEL") ?? "gpt-4o-mini-tts", voice: NARRATOR_VOICE, input: script, response_format: "mp3",
      instructions: "You are a warm, calm narrator for short spiritual reels for young people. Speak gently and clearly, like a kind older friend at the mandir. Unhurried pace, a short pause between paragraphs. Pronounce Gujarati and Sanskrit words (Maharaj, satsang, maya, bhakti) naturally, Indian-English style.",
    }),
  });
  if (!res.ok) throw new Error(`Voice service ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const mp3 = new Uint8Array(await res.arrayBuffer());
  const up = await db.storage.from("narration").upload(path, mp3, { contentType: "audio/mpeg", upsert: true });
  if (up.error) throw new Error(up.error.message);
  return { url: publicUrl };
}

// ---------- Sabha Replay: the discourse as a group chat (cached) ----------
async function replay(body: { id: number; lang?: string }) {
  const v = byId.get(body.id);
  const lang = body.lang && LANG[body.lang] ? body.lang : "en";
  if (!v) throw new Error("bad request");
  const { data } = await db.from("replays").select("data").eq("vid", v.id).eq("lang", lang).maybeSingle();
  if (data) return data.data;
  const out = await claudeJson<{ setting: string; messages: { speaker: string; kind: string; text: string }[]; takeaway: string }>(
    `Turn this Vachanamrut discourse into a "Sabha Replay": the sabha as a group chat, for a Gen Z app. Write in ${LANG[lang]}.
Rules — faithfulness matters more than style:
- Follow the discourse in order. Every message must correspond to something actually in the text. Never invent questions, answers or teachings.
- speaker: the real person who speaks (e.g. "Shriji Maharaj", "Muktanand Swami", "Gopalanand Swami", "Brahmanand Swami", a devotee's name). kind: "maharaj" for Shriji Maharaj, "sant" for sadhus, "devotee" for others, "narrator" for scene-setting.
- Maharaj's messages are faithful translations of what He says, broken into short chat-sized messages (1-3 sentences each). Keep His meaning exact; you may simplify wording, never add.
- Start with one narrator message describing the scene briefly (place, what Maharaj wore, who was present). Aim for 12-40 messages depending on length.
setting: one line, e.g. "Gadhada · Dada Khachar's darbar · Posh Vad 14, 1820".
takeaway: one sentence, the core teaching.`,
    `${v.section} ${v.number} — ${v.title} — ${v.date}\n\n${v.text}`,
    S({ setting: str, messages: { type: "array", items: S({ speaker: str, kind: { type: "string", enum: ["maharaj", "sant", "devotee", "narrator"] }, text: str }) }, takeaway: str }),
    12000,
  );
  await db.from("replays").upsert({ vid: v.id, lang, data: out });
  return out;
}


// ---------- Learn: one lesson per Vachanamrut, made once, cached for everyone ----------
const LESSON_SCHEMA = S({
  emoji: str, kid_title: str, big_idea: str,
  setting: S({ place: str, when: str, scene: str }),
  question: S({ asker: str, question: str }),
  story: { type: "array", items: S({ emoji: str, text: str }) },
  teachings: { type: "array", items: S({ emoji: str, title: str, simple: str, deeper: str }) },
  example: str,
  gujarati: str, translation: str,
  memory: S({ keyword: str, rhyme: str }),
  words: { type: "array", items: S({ word: str, meaning: str }) },
  quiz: { type: "array", items: S({ q: str, options: { type: "array", items: str }, answer: { type: "integer", enum: [0, 1, 2, 3] }, why: str }) },
  try_today: str,
});
type Lesson = { gujarati: string; translation: string; quiz: { options: string[]; answer: number }[]; [k: string]: unknown };
const norm = (t: string) => t.replace(/[\s"“”'‘’.,;:!?()\-–—]/g, "");

async function lessonFor(id: number, lang: string) {
  const v = byId.get(id);
  if (!v) throw new Error("bad request");
  const { data } = await db.from("lessons").select("data").eq("vid", id).eq("lang", lang).maybeSingle();
  if (data) return data.data;
  const out = await claudeJson<Lesson>(
    `You are a gentle, joyful satsang teacher making a lesson on ONE Vachanamrut of Bhagwan Swaminarayan for a learning app used by children (age 7+) and school/college students. Write in ${LANG[lang]}.
FAITHFULNESS IS THE TOP RULE — this is sacred scripture:
- Every teaching, question, answer and detail must come from the discourse given. Never invent stories, people, miracles or teachings. If something is not in the text, leave it out.
- Refer to Bhagwan Swaminarayan respectfully as "Shriji Maharaj" or "Maharaj". Use correct satsang words (sabha, sant, haribhakta, satsang, murti, bhakti, maya, atma, Paramatma, Akshardham) and explain them simply.
- Simplify the wording, never the meaning. Respectful and warm; no slang, no jokes about Maharaj or sants.
Fields:
emoji: one emoji for the main teaching. kid_title: a friendly title, max 6 words. big_idea: the whole Vachanamrut in one sentence a 9-year-old understands.
setting: place, when (the date as given in the text, e.g. "Magshar sud 4, Samvat 1876"), scene (1-2 sentences: where Maharaj sat, what He wore, who was there — only what the text says).
question: asker = who asked (e.g. "Muktanand Swami"), question = what was asked, simply. If Maharaj spoke on His own, asker = "Shriji Maharaj" and question = what He began talking about.
story: 4-6 short steps retelling the discourse IN ORDER, each 1-2 sentences, simple enough to read aloud to a child, with one emoji each.
teachings: the 3 most important teachings (or fewer if the discourse is short). simple: 1-2 sentences for kids. deeper: 2-4 sentences for older students with the real detail and reasoning Maharaj gives.
example: one modern example of living this teaching (school, friends, siblings, sports, phones). It is clearly an everyday example, not part of the scripture.
gujarati: one short, important line (max ~20 words) copied EXACTLY character-for-character from the text. translation: its meaning.
memory: keyword = 1-3 words to remember this Vachanamrut forever; rhyme = a short 2-line rhyme in the lesson's language capturing the main teaching, the two lines separated by a newline.
words: 2-4 satsang words from this discourse with simple meanings.
quiz: 4 multiple-choice questions, each with exactly 4 options and one correct answer (answer = index 0-3, vary its position). Mix: who asked, what Maharaj taught, the meaning of the line, applying it. All 4 options must be similar in length and style so the answer can't be guessed from length; wrong options must be plausible but clearly wrong from the text. why = one sentence explaining the right answer from the text.
try_today: one small, kind action a child can do today.`,
    `${v.section} ${v.number} — ${v.title} — ${v.date}\n\n${v.text}`,
    LESSON_SCHEMA, 6000,
  );
  // Safety checks: the quoted line must really be in the text; quiz must be well-formed.
  if (!norm(v.text).includes(norm(out.gujarati))) { out.gujarati = ""; out.translation = ""; }
  out.quiz = (out.quiz ?? []).filter((q) => q.options?.length === 4 && q.answer >= 0 && q.answer < 4).slice(0, 4);
  if (!out.quiz.length) throw new Error("lesson quiz invalid");
  await db.from("lessons").upsert({ vid: id, lang, data: out });
  return out;
}
async function lessonList(lang: string) {
  const { data } = await db.from("lessons").select("vid, emoji:data->>emoji, title:data->>kid_title").eq("lang", lang);
  return { lessons: data ?? [] };
}
async function learnBatch(req: Request, body: { n?: number; lang?: string }) {
  const { data: cfg } = await db.from("admin_config").select("v").eq("k", "admin_key").single();
  if (!cfg?.v || req.headers.get("x-admin-key") !== cfg.v) throw new Error("forbidden");
  const lang = body.lang && LANG[body.lang] ? body.lang : "en";
  const { data } = await db.from("lessons").select("vid").eq("lang", lang);
  const have = new Set((data ?? []).map((r: { vid: number }) => r.vid));
  const ids = VACH.map((v) => v.id).filter((i) => !have.has(i)).slice(0, Math.min(body.n ?? 4, 6));
  const res = await Promise.allSettled(ids.map((i) => lessonFor(i, lang)));
  return { remaining: VACH.length - have.size - res.filter((r) => r.status === "fulfilled").length, done: ids.length, failed: res.filter((r) => r.status === "rejected").map((r) => String((r as PromiseRejectedResult).reason)).slice(0, 3) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    if (body.action === "ask") {
      if (!(await rateLimit(req))) return json({ error: "Daily limit reached. Come back tomorrow 🙏" }, 429);
      return json(await ask(body));
    }
    if (body.action === "index_batch") return json(await indexBatch(req, body));
    if (body.action === "learn_batch") return json(await learnBatch(req, body));
    if (body.action === "lesson_list") return json(await lessonList(body.lang && LANG[body.lang] ? body.lang : "en"));
    if (body.action === "retag_all") return json(await retagAll(req));
    if (body.action === "profile_tags") {
      if (!(await rateLimit(req, "tags", 20))) return json({ error: "Too many profile updates today" }, 429);
      return json(await profileTags(req));
    }
    // Generation actions are cached for everyone, but cap per-user calls to stop abuse.
    if (!(await rateLimit(req, "gen", 300))) return json({ error: "You've hit today's limit. Come back tomorrow 🙏" }, 429);
    if (body.action === "lesson") return json(await lessonFor(Number(body.id), body.lang && LANG[body.lang] ? body.lang : "en"));
    if (body.action === "replay") return json(await replay(body));
    if (body.action === "narrate") return json(await narrate(body));
    if (body.action === "translate") return json(await translate(body));
    if (body.action === "daily") return json(await daily(body));
    if (body.action === "reels") return json(await reels(body));
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
