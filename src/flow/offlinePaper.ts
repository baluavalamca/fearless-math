/**
 * A test paper made offline from the lesson itself (used when the AI tutor is off, or on request):
 * multiple choice from the lesson's facts, fill-ins from its number / text questions, short answers
 * from its "think", "source" and "predict" screens (and maths "students ask" questions), and one
 * long answer from its teach-back prompt. Model answers come from the lesson, so nothing is invented.
 */
import type { Concept, KitQuestion } from "../api";
import { moreQuestions } from "./morePractice";

type Any = Record<string, any>;

export function offlinePaper(c: Concept, seed = Date.now() % 100000): KitQuestion[] {
  const out: KitQuestion[] = [];
  const c2 = c as unknown as Any;
  const add = (q: Omit<KitQuestion, "id">) => { if (q.q && q.answer && !out.some((x) => x.q === q.q)) out.push({ ...q, id: `lp-${seed}-${out.length}` }); };

  // Fill in the blanks: the lesson's own typed-answer questions (numbers, fractions, words).
  const typed = [...(c.practice?.easy || []), ...(c.practice?.medium || []), ...(c.practice?.challenge || [])].filter((q) => q.type !== "mcq");
  for (const q of typed.slice(0, c.grade <= 0 ? 0 : 3)) add({ type: "fill", q: /_{2,}/.test(q.q) ? q.q : `${q.q} _____`, answer: q.answer, marks: 1 });

  // Multiple choice from the lesson's facts.
  for (const q of moreQuestions(c, seed, c.grade <= 0 ? 5 : 6)) add({ type: "mcq", q: q.q, options: (q.options || []).map((o) => o.label), answer: q.answer, marks: 1 });

  // Short answers from the lesson's own questions with answers.
  const shorts: { q: string; a: string }[] = [];
  for (const s of (c.steps || []) as Any[]) {
    if (s.kind === "think" && s.question && s.idea) shorts.push({ q: s.question, a: s.idea });
    if (s.kind === "source") for (const x of s.questions || []) if (x.q && x.a) shorts.push({ q: x.q, a: x.a });
    if (s.kind === "predict" && s.question && s.explain) shorts.push({ q: `${s.question} Explain why.`, a: `${s.answer}. ${s.explain}` });
    if (s.kind === "engage" && s.question && s.answer) shorts.push({ q: s.question, a: s.answer });
  }
  for (const x of (c2.studentQuestions || []) as Any[]) if (x.q && x.a) shorts.push({ q: x.q, a: x.a });
  for (const x of shorts.slice(0, c.grade <= 0 ? 2 : 3)) add({ type: "short", q: x.q, answer: x.a, marks: 3 });

  // One long answer: explain the lesson in your own words.
  if (c.grade > 0) {
    const points = ((c.steps || []) as Any[]).flatMap((s) => (s.kind === "explain" ? [s.text, ...(s.points || [])] : [])).filter(Boolean);
    const model = [c.whatIsIt, ...points, c.revisionCard?.summary].filter(Boolean).join(" ").slice(0, 1200);
    if (model) add({ type: "long", q: c.teachBackPrompt || `Explain "${c.name}" in your own words with an example.`, answer: model, marks: 5 });
  }
  const order = ["fill", "mcq", "short", "long"];
  return out.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
}
