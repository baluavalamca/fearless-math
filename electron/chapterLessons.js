/**
 * Chapter lessons: a full FearlessMath lesson for any NCERT chapter, written by the AI tutor on
 * request and checked by the same content checker as the built-in lessons.
 *
 * Why: the syllabus lists ~1,050 chapters; hand-written lessons cover a few. A child who taps a
 * chapter gets a lesson in that subject's own flow (EVS look-do-learn, science 5E, social inquiry,
 * language listen-learn-use), then the shared practice → mastery + teach-back → spaced revision.
 *
 * Safety and honesty:
 *  - The prompt gives the chapter's real NCERT place (class, book, unit, title) and one reference
 *    lesson of the same flow as the exact JSON shape; the model must not quote the book.
 *  - The result is cleaned (ids, subject, level, strand, meta) and must pass tools/validate-content
 *    (flow order, step fields, answer keys, hints, teach-back). One retry with the checker's errors.
 *  - meta.reviewStatus is "draft" and meta.authoredBy says it is AI-made, so the app can label it.
 */
const SUBJECTS = require("../schema/subjects.json");
const FLOWS = require("../schema/flows.json");
const { checkFlow } = require("../tools/validate-content");
const { romanize } = require("./translit");

/** A reference lesson per flow: its JSON shape is shown to the model. */
const EXAMPLE_OF = { evs: "evs-03-helpers", science: "sci-06-mindful-eating", social: "soc-08-freedom-struggle", language: "hin-03-sarvanam", gk: "gk-04-national-symbols" };

/** App level for a CBSE class (Class 8 and 9 share level 8; 10 → 9, 11 → 10, 12 → 11). */
function levelOf(cls) {
  const c = Number(cls);
  return c <= 8 ? c : c - 1;
}
const idOf = (code, n) => `ncert-${code}-${n}`;

function ageOf(cls) {
  const c = Number(cls);
  if (c <= 2) return "6-7 years old";
  if (c <= 5) return `about ${c + 5} years old (primary school)`;
  if (c <= 8) return `about ${c + 5} years old (middle school)`;
  return `about ${c + 5} years old (secondary school)`;
}

/** Shrink a reference lesson so the prompt shows every field shape without its whole length. */
function trimExample(c) {
  const cut = (a, n) => (Array.isArray(a) ? a.slice(0, n) : a);
  const steps = (c.steps || []).map((s) => {
    const t = { ...s };
    for (const k of ["items", "pairs", "words", "examples", "events", "levels", "questions", "steps", "rows", "lines", "points", "myths"]) if (Array.isArray(t[k])) t[k] = cut(t[k], 2);
    if (Array.isArray(t.groups) && Array.isArray(s.items)) t.items = s.items.filter((it, i, all) => all.findIndex((x) => x.group === it.group) === i).slice(0, 3);
    return t;
  });
  return {
    ...c, steps,
    practice: { easy: cut(c.practice.easy, 1), medium: cut(c.practice.medium, 1), challenge: cut(c.practice.challenge, 1) },
    masteryCheck: { ...c.masteryCheck, questions: cut(c.masteryCheck.questions, 1) },
  };
}

/** How each flow's required steps fit a chapter (the language flow also covers stories and poems). */
const FLOW_TIPS = {
  language: `For a story, poem or play chapter the child reads it in their own book; this lesson prepares and practises.
Describe its plot, characters or lines ONLY if you know this exact NCERT text for certain; otherwise say nothing about what
happens in it, and never ask quiz questions about its plot. Instead: "listen" = 4-6 words or short sentences on the chapter's
theme to say aloud (your own words); "rule" = ONE grammar or word-use point to practise (for example the past tense, describing
words, rhyme), with "rule" and "examples"; "cards" or "keywords" = useful theme words; "use" = fill-in or choice items on that
rule or those words; optional "read" = a short practice passage of your own on the same theme (call it a practice passage).
For a letters or grammar chapter: "akshara" or "rule" teaches it directly.`,
  science: `"predict" is a real everyday experiment or observation the child can picture, with the right answer among its options.`,
  social: `"source" is a picture, map, object or a short paraphrase of a historical source described in your words, with questions and answers;
"connect" goes from the child's own place to India and the world.`,
  evs: `Start from what the child sees at home, school or in the neighbourhood; activities are safe and done with an elder.`,
};

function buildChapterPrompt({ cls, subject, book, unit, n, title, example, errors }) {
  const sub = SUBJECTS[subject];
  const flow = FLOWS.flows[sub.flow];
  const kinds = Object.entries(FLOWS.kinds).map(([k, v]) => `${k} (${v.label}): needs ${v.fields.join(", ")}`).join("\n");
  const fix = errors && errors.length ? `\nYOUR PREVIOUS ANSWER FAILED THESE CHECKS. Fix every one:\n- ${errors.slice(0, 25).join("\n- ")}\n` : "";
  return `You write one lesson for FearlessMath, a fear-free learning app for Indian children (CBSE / NCERT).

THE CHAPTER
- Class ${cls}, subject: ${sub.name}
- NCERT textbook: "${book}"${unit ? `, unit "${unit}"` : ""}, chapter ${n}: "${title}"
- The learner is ${ageOf(cls)}.

Teach the main ideas this chapter is about, at this age, so the child understands and remembers them.
Use what is well established for this topic at this class level; never claim to quote the NCERT book,
never invent page numbers, dates or statistics you are unsure of (leave them out instead).
${fix}
LESSON FLOW for ${sub.name}: "${flow.name}". The "steps" array must contain at least one step from each
group, and the groups must first appear in this order: ${flow.required.map((g) => g.join(" or ")).join(" → ")}.
Use 5 to 9 steps in total. Optional extra steps are welcome (keywords, process, compare, timeline, tryHome, think, read, write…).
${FLOW_TIPS[sub.flow] || ""}
Step kinds and the fields each needs:
${kinds}

RULES
- Every step object has "kind" plus its fields, exactly in the shapes of the EXAMPLE below. "title" is optional.
- Pictures are single emoji characters (🌍, 🧪, 🏛️), never image links.
- Key words (cards / keywords items) give English plus Telugu and Hindi: "en", "te", "teSay" (Telugu in English letters), "hi", "hiSay".
- practice: "easy", "medium", "challenge" with 3 questions each; masteryCheck.questions: 5 questions,
  passThreshold 0.8, requireTeachBack true. Question ids unique across the lesson.
- Questions: type "mcq" with 3-4 "options" ({ "label": "…" }) and "answer" exactly equal to one option label,
  or type "text" with a short "answer" and "accept" (other right spellings). Every question has "hintLadder":
  exactly 3 hints that lead to the answer without giving it away in the first hint.
- Warm, simple, encouraging words; Indian examples. No links, no brand names, nothing unsafe.
- "teachBackPrompt": ask the child to explain the main idea to someone at home.
- "revisionCard": { "summary": "2-3 sentences to revise", "reviewAfterDays": [1, 3, 7] }.
- "whatIsIt": one sentence. "name": a child-friendly lesson title based on the chapter title.
- "strand": one of ${Object.keys(sub.strands).map((s) => `"${s}"`).join(", ")}.

EXAMPLE (another chapter, same flow; copy the shapes, not the content):
${JSON.stringify(example)}

Reply with ONLY the lesson JSON object.`;
}

/** Force the fields the app owns; keep the model's teaching content. */
function sanitizeLesson(raw, { cls, subject, code, book, unit, n, title }) {
  const sub = SUBJECTS[subject];
  const c = raw && typeof raw === "object" ? raw : {};
  const out = {
    id: idOf(code, n),
    subject,
    name: String(c.name || title).slice(0, 90),
    grade: levelOf(cls),
    strand: sub.strands[c.strand] ? c.strand : Object.keys(sub.strands)[0],
    prerequisites: [],
    whatIsIt: String(c.whatIsIt || "").slice(0, 300),
    steps: Array.isArray(c.steps) ? c.steps.filter((s) => s && FLOWS.kinds[s.kind]).slice(0, 12) : [],
    practice: c.practice || {},
    masteryCheck: { ...(c.masteryCheck || {}), passThreshold: Math.max(0.7, Number(c.masteryCheck?.passThreshold) || 0.8), requireTeachBack: true },
    teachBackPrompt: String(c.teachBackPrompt || ""),
    revisionCard: { summary: String(c.revisionCard?.summary || ""), reviewAfterDays: [1, 3, 7] },
    ncert: { cls: String(cls), code, book, unit: unit || "", chapter: n, title },
    meta: {
      version: "1.0.0",
      curriculum: `CBSE / NCERT · Class ${cls} · ${book}, chapter ${n}: ${title}`,
      language: "en",
      authoredBy: "AI tutor (FearlessMath chapter lesson), checked by the content validator",
      reviewStatus: "draft",
      generatedAt: new Date().toISOString(),
      sources: [`NCERT ${book} (Class ${cls}), chapter ${n}: ${title}`],
    },
  };
  // Questions: trim stray fields the checker or the player don't use; keep ids unique.
  const seen = new Set();
  const fixQ = (q, i, lvl) => {
    if (!q || typeof q !== "object") return q;
    let id = String(q.id || `${lvl}${i + 1}`);
    while (seen.has(id)) id += "x";
    seen.add(id);
    const o = { ...q, id };
    if (o.type === "mcq" && Array.isArray(o.options)) o.options = o.options.map((x) => (typeof x === "string" ? { label: x } : x));
    return o;
  };
  for (const lvl of ["easy", "medium", "challenge"]) if (Array.isArray(out.practice[lvl])) out.practice[lvl] = out.practice[lvl].map((q, i) => fixQ(q, i, lvl[0]));
  if (Array.isArray(out.masteryCheck.questions)) out.masteryCheck.questions = out.masteryCheck.questions.map((q, i) => fixQ(q, i, "x"));
  return out;
}

/** Every word card that carries Telugu / Hindi (cards, keywords). */
function wordItems(lesson) {
  return lesson.steps.flatMap((s) => (s.kind === "cards" ? s.items : s.kind === "keywords" ? s.words : []) || []).filter((w) => w && w.en && (w.te || w.hi));
}

/** A teacher-style second look at the Telugu and Hindi words (models often get these wrong). */
function buildWordCheckPrompt({ subject, title, cls }, items) {
  return `You are a careful Telugu and Hindi school teacher in India. A Class ${cls} ${SUBJECTS[subject].name} lesson ("${title}")
teaches these English words with a Telugu and a Hindi word. Check each one: give the standard word a school textbook uses
for this meaning (Telugu in Telugu script, Hindi in Devanagari). Keep a correct word as it is; replace a wrong one; if you are
not sure, give "" (the app then leaves it out).

WORDS:
${items.map((w, i) => `${i}. en: "${w.en}"${w.note ? ` (${w.note})` : ""} | te: "${w.te || ""}" | hi: "${w.hi || ""}"`).join("\n")}

Reply with ONLY JSON: {"items": [{"i": 0, "te": "…", "hi": "…"}, …]}`;
}

/** Apply the checked words; pronunciation is always computed letter by letter, never taken from the model. */
function applyWordCheck(lesson, checked) {
  const items = wordItems(lesson);
  const byI = new Map(((checked && checked.items) || []).map((x) => [Number(x.i), x]));
  items.forEach((w, i) => {
    const c = byI.get(i);
    for (const [k, lang] of [["te", "te"], ["hi", "hi"]]) {
      const v = c ? String(c[k] || "").trim() : "";
      const ok = v && (lang === "te" ? /^[ఀ-౿‌‍\s()-]+$/ : /^[ऀ-ॿ‌‍\s()-]+$/).test(v);
      if (ok) { w[k] = v; w[k + "Say"] = romanize(v, lang); } else { delete w[k]; delete w[k + "Say"]; }
    }
  });
  return lesson;
}

/** A strict teacher reads the finished lesson and lists factual problems (wrong facts, invented plots). */
function buildReviewPrompt({ cls, subject, book, n, title }, lesson) {
  const { steps, practice, masteryCheck, revisionCard, name, whatIsIt } = lesson;
  return `You are a strict, experienced CBSE teacher checking a lesson written for Class ${cls} ${SUBJECTS[subject].name}
(NCERT "${book}", chapter ${n}: "${title}") before children see it.

List every real problem a teacher would correct: a wrong fact, a wrong date or place, a quiz answer that is wrong or
arguable, a translation that is wrong, or a retelling of a story / poem that does not match the real chapter (inventing a
plot is a problem). Ignore style and wording. If there are none, give an empty list.

LESSON:
${JSON.stringify({ name, whatIsIt, steps, practice, masteryCheck, revisionCard })}

Reply with ONLY JSON: {"problems": ["<where it is> — <what is wrong> — <the fix>", …]}`;
}

/** Telugu / Hindi words: Sarvam Translate when a key is set (it is built for Indian languages), else a model check. */
async function setLocalWords(lesson, info, deps) {
  const words = wordItems(lesson);
  if (!words.length) return;
  if (deps.translate) {
    const checked = { items: [] };
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      // The meaning goes along in brackets so a word like "pole" (of a magnet) isn't read as a pillar;
      // only the word before the bracket is kept.
      const en = String(w.en).replace(/\s*\(.*\)\s*$/, "");
      const input = w.note ? `${en} (${String(w.note).slice(0, 80)})` : en;
      const head = (t) => {
        if (!t) return "";
        const h = t.split(/[(（]/)[0].trim();
        return w.note && h === t.trim() && h.split(/\s+/).length > 3 ? "" : h;
      };
      const [te, hi] = await Promise.all([deps.translate(input, "te-IN"), deps.translate(input, "hi-IN")]);
      checked.items.push({ i, te: head(te), hi: head(hi) });
    }
    applyWordCheck(lesson, checked);
    return;
  }
  let checked = null;
  try { checked = deps.extractJson(await deps.callProvider(buildWordCheckPrompt(info, words), { maxTokens: 2000, json: true, model: deps.model })); }
  catch { checked = null; /* no second look: the words are left out rather than shown unchecked */ }
  applyWordCheck(lesson, checked);
}

/**
 * Write and check a lesson for one chapter: write → content checker → teacher review (a problem found
 * means one rewrite with the problems listed) → Telugu / Hindi words.
 * deps: { callProvider(prompt, opts), extractJson(text), model?, example(subjectFlow) → concept,
 *         translate?(text, "te-IN" | "hi-IN") → string | null }
 */
async function makeChapterLesson(info, deps) {
  const sub = SUBJECTS[info.subject];
  if (!sub || info.subject === "maths") return { ok: false, reason: "unsupported" };
  const example = trimExample(deps.example(sub.flow));
  let errors = [];
  let passed = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const text = await deps.callProvider(buildChapterPrompt({ ...info, example, errors }), { maxTokens: 9000, json: true, model: deps.model });
    const raw = deps.extractJson(text);
    if (!raw) { errors = ["the reply was not one JSON object"]; continue; }
    const lesson = sanitizeLesson(raw, info);
    errors = checkFlow(lesson).errors;
    if (errors.length) continue;
    passed = { lesson, attempts: attempt + 1 };
    let problems = [];
    try {
      const r = deps.extractJson(await deps.callProvider(buildReviewPrompt(info, lesson), { maxTokens: 1500, json: true, model: deps.model }));
      problems = (r && Array.isArray(r.problems) ? r.problems : []).map(String).filter(Boolean);
    } catch { problems = []; /* review unavailable: the checked lesson stands, marked as a draft */ }
    if (!problems.length || attempt === 2) break;
    errors = problems.map((p) => "teacher review: " + p);
  }
  if (!passed) return { ok: false, reason: "check-failed", errors: errors.slice(0, 10) };
  await setLocalWords(passed.lesson, info, deps);
  return { ok: true, ...passed };
}

module.exports = { makeChapterLesson, buildChapterPrompt, buildWordCheckPrompt, buildReviewPrompt, applyWordCheck, wordItems, sanitizeLesson, trimExample, levelOf, idOf, EXAMPLE_OF };
