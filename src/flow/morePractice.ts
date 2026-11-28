/**
 * "Practice more": fresh questions for a subject lesson, made offline from the lesson's own
 * content (word cards, matches, sorting, fill-ins, timelines, predictions and its authored
 * questions). Every answer comes from the lesson itself, so nothing new can be wrong.
 * A new `seed` gives a new mix and order each round.
 */
import type { Concept, Question } from "../api";

type Any = Record<string, any>;
type Fact = { q: string; answer: string; pool: string[]; clue: string };

const LANG_NAME: Record<string, string> = { te: "Telugu", hi: "Hindi", en: "English" };

/** Small seeded random (mulberry32) so a round is stable while it is played. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(a: T[], r: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
const uniq = (a: string[]) => [...new Set(a.filter((x) => x && x.trim()))];

/** Everything in the lesson that has one right answer among several. */
export function lessonFacts(c: Concept): Fact[] {
  const facts: Fact[] = [];
  const steps = (c.steps || []) as Any[];
  for (const s of steps) {
    const words: Any[] = s.kind === "cards" ? s.items || [] : s.kind === "keywords" ? s.words || [] : [];
    const ens = uniq(words.map((w) => w.en));
    for (const L of ["te", "hi"]) {
      const loc = uniq(words.map((w) => w[L]));
      for (const w of words) {
        if (!w.en || !w[L]) continue;
        facts.push({ q: `${w.emoji ? w.emoji + " " : ""}What is "${w.en}" in ${LANG_NAME[L]}?`, answer: w[L], pool: loc, clue: `It begins with ${[...w[L]][0]}.` });
        facts.push({ q: `What does ${w[L]}${w[L + "Say"] ? ` (${w[L + "Say"]})` : ""} mean?`, answer: w.en, pool: ens, clue: w.note || `Think of the picture cards.` });
      }
    }
    if (s.kind === "match") {
      const rights = uniq((s.pairs || []).map((p: Any) => p.right));
      for (const p of s.pairs || []) facts.push({ q: `${p.emoji ? p.emoji + " " : ""}What goes with "${p.left}"?`, answer: p.right, pool: rights, clue: `Remember the matching game.` });
    }
    if (s.kind === "sort") {
      const groups = (s.groups || []) as Any[];
      const labels = uniq(groups.map((g) => g.label));
      for (const it of s.items || []) {
        const g = groups.find((x) => x.id === it.group);
        if (g) facts.push({ q: `${it.emoji ? it.emoji + " " : ""}Where does "${it.label}" belong?`, answer: g.label, pool: labels, clue: `Think about the sorting game.` });
      }
    }
    if (s.kind === "use") for (const it of s.items || []) {
      if (Array.isArray(it.options) && it.answer) facts.push({ q: it.text, answer: it.answer, pool: it.options, clue: `Read it with each choice.` });
    }
    if (s.kind === "timeline") {
      const years = uniq((s.events || []).map((e: Any) => e.year));
      for (const e of s.events || []) if (e.title && e.year) facts.push({ q: `When did this happen: ${e.title}?`, answer: e.year, pool: years, clue: `Look back at the timeline.` });
    }
    if (s.kind === "predict" && Array.isArray(s.options)) facts.push({ q: s.question, answer: s.answer, pool: s.options, clue: s.observe || "Think about what you saw." });
    if (s.kind === "listen") {
      const ens2 = uniq((s.items || []).map((x: Any) => x.en));
      for (const x of s.items || []) if (x.en && x.text && /[ऀ-ॿఀ-౿]/.test(x.text)) facts.push({ q: `What does ${x.text} mean?`, answer: x.en, pool: ens2, clue: x.say ? `Say it: ${x.say}.` : "Listen to it again." });
    }
  }
  // The lesson's own multiple-choice questions join the mix too.
  const authored = [...(c.practice?.easy || []), ...(c.practice?.medium || []), ...(c.practice?.challenge || []), ...(c.masteryCheck?.questions || [])];
  for (const q of authored) if (q.type === "mcq" && q.options?.length) facts.push({ q: q.q, answer: q.answer, pool: q.options.map((o) => o.label), clue: q.hintLadder?.[1] || "Look back at the lesson." });
  // Keep facts with at least one wrong choice; drop repeats.
  const seen = new Set<string>();
  return facts.filter((f) => {
    if (seen.has(f.q) || !f.pool.includes(f.answer) || uniq(f.pool).length < 2) return false;
    seen.add(f.q);
    return true;
  });
}

/** `n` fresh multiple-choice questions from the lesson, mixed by `seed`. */
export function moreQuestions(c: Concept, seed: number, n = 8): Question[] {
  const r = rng(seed);
  const facts = shuffle(lessonFacts(c), r).slice(0, n);
  return facts.map((f, k) => {
    const wrong = shuffle(uniq(f.pool).filter((x) => x !== f.answer), r).slice(0, 3);
    const options = shuffle([f.answer, ...wrong], r).map((label) => ({ label }));
    return {
      id: `more-${seed}-${k}`, type: "mcq" as const, q: f.q, options, answer: f.answer,
      hintLadder: ["Look back at the lesson screens.", f.clue, "Read each choice aloud and pick the best fit."],
    };
  });
}

/** How many different practice questions this lesson can make. */
export const practiceSize = (c: Concept) => lessonFacts(c).length;
