/**
 * More examples and more questions for a subject lesson, written by the AI tutor on request.
 * Only the lesson's own text goes to the model (never the child's name or progress).
 * Examples are short text cards; questions are kept only if their answer is one of their
 * options and they have three hints, so the shared answer checker can mark them.
 */
const SUBJECTS = require("../schema/subjects.json");

/** The lesson as plain text, trimmed (what the model may build on). */
function lessonText(c, maxLen = 5000) {
  const parts = [`Lesson: ${c.name}`, `Subject: ${(SUBJECTS[c.subject] || {}).name || c.subject}`, `Summary: ${c.whatIsIt || ""}`];
  const walk = (v) => {
    if (typeof v === "string") { if (!/^(https?:|data:)/.test(v)) parts.push(v); return; }
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!["emoji", "pictures", "kind", "lang", "id", "group"].includes(k)) walk(x);
  };
  walk(c.steps || []);
  return parts.join("\n").slice(0, maxLen);
}

function levelOf(grade) {
  if (grade <= 0) return "a 4-5 year old (pre-primary)";
  if (grade <= 2) return `a 6-7 year old (Class ${grade})`;
  if (grade <= 5) return `a Class ${grade} child`;
  return `a Class ${grade <= 8 ? grade : grade + 1} student`;
}

function buildExamplesPrompt(c, step) {
  return `You help a child in India understand a lesson with NEW examples.
The child is ${levelOf(c.grade)}.

${lessonText(c)}
${step ? `\nThe child is on this screen of the lesson: ${JSON.stringify(step).slice(0, 1500)}\n` : ""}
Write 3 NEW examples that are different from the lesson's own ones, from everyday Indian life (home, school,
market, festivals, nature). Each example: a short title and 1-3 simple sentences. If the lesson teaches
Telugu or Hindi words, an example may show one new word with its meaning, in the script and in English letters.
Only facts you are sure of. No links, no brand names.

Reply with ONLY JSON: {"examples": [{"emoji": "<one emoji>", "title": "…", "text": "…"}]}`;
}

function buildQuestionsPrompt(c, n) {
  return `You write practice questions for a child in India on ONE lesson. The child is ${levelOf(c.grade)}.

${lessonText(c)}

Write ${n} NEW multiple-choice questions that test the ideas and words of THIS lesson only (not other topics),
different from the lesson's own questions, easy to medium. Each has exactly 3 options, exactly one correct, and
"answer" copied exactly from the correct option. Each has "hints": 3 hints that lead to the answer without
giving it away in the first hint. Only facts you are sure of.

Reply with ONLY JSON: {"questions": [{"q": "…", "options": ["…", "…", "…"], "answer": "…", "hints": ["…", "…", "…"]}]}`;
}

/** Keep only well-formed examples. */
function cleanExamples(obj) {
  const list = (obj && Array.isArray(obj.examples) ? obj.examples : [])
    .map((e) => ({ emoji: String(e.emoji || "✨").slice(0, 8), title: String(e.title || "").slice(0, 80), text: String(e.text || "").slice(0, 500) }))
    .filter((e) => e.title && e.text && !/https?:\/\//.test(e.text));
  return list.slice(0, 5);
}

/** Keep only questions the answer checker can mark: answer among 3-4 distinct options, 3 hints. */
function cleanQuestions(obj, seed) {
  const list = obj && Array.isArray(obj.questions) ? obj.questions : [];
  const out = [];
  list.forEach((q, k) => {
    const options = [...new Set((q.options || []).map((o) => String(typeof o === "object" ? o.label : o).trim()).filter(Boolean))];
    const answer = String(q.answer || "").trim();
    const hints = (q.hints || q.hintLadder || []).map(String).filter(Boolean).slice(0, 3);
    if (!q.q || options.length < 3 || options.length > 4 || !options.includes(answer) || hints.length < 3) return;
    out.push({ id: `robo-${seed}-${k}`, type: "mcq", q: String(q.q).slice(0, 300), options: options.map((label) => ({ label })), answer, hintLadder: hints });
  });
  return out;
}

async function moreExamples(c, step, deps) {
  const text = await deps.callProvider(buildExamplesPrompt(c, step), { maxTokens: 1200, json: true, model: deps.model });
  const examples = cleanExamples(deps.extractJson(text));
  return examples.length ? { ok: true, examples } : { ok: false, reason: "empty" };
}

async function moreQuestions(c, n, seed, deps) {
  const text = await deps.callProvider(buildQuestionsPrompt(c, n), { maxTokens: 2500, json: true, model: deps.model });
  const questions = cleanQuestions(deps.extractJson(text), seed);
  return questions.length ? { ok: true, questions } : { ok: false, reason: "empty" };
}

module.exports = { lessonText, buildExamplesPrompt, buildQuestionsPrompt, cleanExamples, cleanQuestions, moreExamples, moreQuestions };
