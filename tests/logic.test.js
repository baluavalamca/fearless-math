/** Plain-node tests for the pure learning logic + content loading. */
const assert = require("assert");
const path = require("path");
const { checkAnswer, masteryResult, unlockedConcepts, masteryQuality, sm2Update } = require("../electron/logic");
const { loadPacks } = require("../electron/contentLoader");

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { console.error("  ✗ " + name + " — " + e.message); process.exitCode = 1; }
}

console.log("\nlogic.checkAnswer");
const mcq = {
  id: "q1", type: "mcq", q: "?", answer: "1/2",
  options: [{ label: "1/2" }, { label: "2/1", mistakeTag: "top-bottom-swapped" }],
  hintLadder: ["a", "b", "c"], explain: "half!"
};
t("mcq correct", () => assert.deepStrictEqual(checkAnswer(mcq, "1/2").correct, true));
t("mcq wrong returns authored mistakeTag", () =>
  assert.strictEqual(checkAnswer(mcq, "2/1").mistakeTag, "top-bottom-swapped"));

const frac = { id: "q2", type: "fraction", q: "?", answer: "2/6", hintLadder: ["a","b","c"] };
t("fraction exact match", () => assert.strictEqual(checkAnswer(frac, " 2 / 6 ").correct, true));
t("fraction equivalent flagged kindly, not wrong-wrong", () =>
  assert.strictEqual(checkAnswer(frac, "1/3").mistakeTag, "equivalent-not-asked"));
t("fraction swapped detected", () =>
  assert.strictEqual(checkAnswer(frac, "6/2").mistakeTag, "top-bottom-swapped"));
t("garbage is not-a-fraction", () =>
  assert.strictEqual(checkAnswer(frac, "banana").mistakeTag, "not-a-fraction"));

const num = { id: "q3", type: "number", q: "?", answer: "360", hintLadder: ["a","b","c"] };
t("number equality", () => assert.strictEqual(checkAnswer(num, "360").correct, true));
t("number wrong", () => assert.strictEqual(checkAnswer(num, "36").correct, false));

console.log("\nlogic.masteryResult");
const concept = {
  masteryCheck: {
    questions: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "e" }],
    passThreshold: 0.8, requireTeachBack: true,
  },
  revisionCard: { reviewAfterDays: [3, 7, 21] },
  prerequisites: [],
};
const A = (m) => Object.entries(m).map(([questionId, correct]) => ({ questionId, correct }));
t("incomplete when unanswered", () =>
  assert.strictEqual(masteryResult(concept, A({ a: true }), true).status, "incomplete"));
t("4/5 + teach-back = mastered", () =>
  assert.strictEqual(masteryResult(concept, A({ a: true, b: true, c: true, d: true, e: false }), true).status, "mastered"));
t("4/5 without teach-back = pending, not mastered", () => {
  const r = masteryResult(concept, A({ a: true, b: true, c: true, d: true, e: false }), false);
  assert.strictEqual(r.status, "needs-practice");
  assert.strictEqual(r.teachBackPending, true);
});
t("3/5 = needs-practice", () =>
  assert.strictEqual(masteryResult(concept, A({ a: true, b: true, c: true, d: false, e: false }), true).status, "needs-practice"));

console.log("\nlogic.unlockedConcepts");
const graph = [
  { id: "a", prerequisites: [] },
  { id: "b", prerequisites: ["a"] },
  { id: "c", prerequisites: ["a", "b"] },
  { id: "d", prerequisites: ["outside-pack"] },
];
t("no mastery: only roots + unknown-prereq unlocked", () =>
  assert.deepStrictEqual(unlockedConcepts(graph, []), ["a", "d"]));
t("mastering a unlocks b", () =>
  assert.deepStrictEqual(unlockedConcepts(graph, ["a"]), ["a", "b", "d"]));

console.log("\nlogic.masteryQuality");
t("failed revision on a mastered concept is a hard 'forgot it' signal", () =>
  assert.strictEqual(masteryQuality({ score: 0.4, forgot: true }), 1));
t("perfect score + teach-back = top quality", () =>
  assert.strictEqual(masteryQuality({ score: 1, teachBackDone: true }), 5));
t("strong score without teach-back is still a solid quality", () =>
  assert.strictEqual(masteryQuality({ score: 0.9 }), 4));
t("just-cleared-the-bar score is a middling quality", () =>
  assert.strictEqual(masteryQuality({ score: 0.75 }), 3));

console.log("\nlogic.sm2Update (adaptive spaced repetition)");
t("first-ever mastery uses the author's first check-in day", () => {
  const r = sm2Update({}, 4, { fromISO: "2026-07-02T00:00:00.000Z", firstIntervalDays: 3 });
  assert.strictEqual(r.repetitions, 1);
  assert.strictEqual(r.intervalDays, 3);
  assert.strictEqual(new Date(r.nextRevisionAt).getUTCDate(), 5);
});
t("second good review jumps to the classic 6-day (or 2x first) step", () => {
  const first = sm2Update({}, 4, { fromISO: "2026-07-02T00:00:00.000Z", firstIntervalDays: 3 });
  const second = sm2Update(first, 4, { fromISO: first.nextRevisionAt, firstIntervalDays: 3 });
  assert.strictEqual(second.repetitions, 2);
  assert.strictEqual(second.intervalDays, 6);
});
t("repeated perfect reviews grow the interval geometrically (ease > 1)", () => {
  let state = {};
  let from = "2026-07-02T00:00:00.000Z";
  for (let i = 0; i < 4; i++) {
    state = sm2Update(state, 5, { fromISO: from, firstIntervalDays: 3 });
    from = state.nextRevisionAt;
  }
  // After 4 perfect reviews the interval should have grown well past the first-step size.
  assert.ok(state.intervalDays > 6, `expected growth, got ${state.intervalDays}`);
  assert.ok(state.easeFactor >= 2.5, "ease factor should not shrink on perfect recall");
});
t("a forgotten review resets repetitions and shortens the interval to 1 day", () => {
  const strong = sm2Update({}, 5, { fromISO: "2026-07-02T00:00:00.000Z", firstIntervalDays: 3 });
  const lapsed = sm2Update(strong, 1, { fromISO: strong.nextRevisionAt, firstIntervalDays: 3 });
  assert.strictEqual(lapsed.repetitions, 0);
  assert.strictEqual(lapsed.intervalDays, 1);
});
t("ease factor never drops below the SM-2 floor of 1.3", () => {
  let state = {};
  let from = "2026-07-02T00:00:00.000Z";
  for (let i = 0; i < 10; i++) {
    state = sm2Update(state, 3, { fromISO: from, firstIntervalDays: 3 }); // repeatedly "just barely" pass
    from = state.nextRevisionAt;
  }
  assert.ok(state.easeFactor >= 1.3);
});

console.log("\ncontentLoader");
const { packs, concepts } = loadPacks(path.join(__dirname, "..", "content-packs"));
t("packs load (Class 3-5 + PP1-2 + hi/te translation packs + other subjects)", () => assert.strictEqual(packs.length, 7));
const mathsCount = [...concepts.values()].filter((c) => !c.subject || c.subject === "maths").length;
t("all 233 maths concepts present across 2 packs", () => assert.strictEqual(mathsCount, 233));
t("every answer key in every concept verifies against itself", () => {
  for (const c of concepts.values()) {
    const all = [...c.practice.easy, ...c.practice.medium, ...c.practice.challenge, ...c.masteryCheck.questions];
    for (const q of all) {
      assert.strictEqual(checkAnswer(q, q.answer).correct, true, `key fails self-check: ${c.id}/${q.id}`);
    }
  }
});
t("every prerequisite either exists in the pack or is a declared external", () => {
  const allowedExternal = new Set(["num-00-counting-to-100"]);
  for (const c of concepts.values())
    for (const p of c.prerequisites)
      assert.ok(concepts.has(p) || allowedExternal.has(p), `${c.id} has unknown prereq ${p}`);
});
t("full path: place value -> add -> subtract/multiply -> divide -> fractions", () => {
  const all = [...concepts.values()];

  const u0 = unlockedConcepts(all, []);
  // Foundation has a single root (pre-number readiness). The Aptitude band (grade-12)
  // and the Reasoning band (grade-13) are intentionally standalone — each apt-* / reason-*
  // chapter with no prerequisites is a root so learners can jump straight in.
  assert.ok(u0.includes("found-01-prenumber"), "pre-number readiness is the foundation root");
  // Lessons of other subjects (EVS, Science, …) are separate trees, so their first lessons are roots too.
  const otherSubject = new Set(all.filter((c) => c.subject && c.subject !== "maths").map((c) => c.id));
  assert.ok(u0.every((id) => id === "found-01-prenumber" || id.startsWith("apt-") || id.startsWith("reason-") || otherSubject.has(id)),
    "the only maths roots are foundation pre-number + standalone aptitude/reasoning chapters");

  // Foundation: pre-number -> counting -> counting-to-100 -> place value
  assert.ok(unlockedConcepts(all, ["found-01-prenumber"]).includes("pp1-01-count-to-10"), "pre-number unlocks counting");
  const uCount = unlockedConcepts(all, ["pp1-01-count-to-10"]);
  assert.ok(uCount.includes("num-00-counting-to-100"), "count-to-10 unlocks counting-to-100");
  const uBridge = unlockedConcepts(all, ["pp1-01-count-to-10", "num-00-counting-to-100"]);
  assert.ok(uBridge.includes("num-01-place-value"), "counting-to-100 unlocks place value");
  assert.ok(!unlockedConcepts(all, ["pp1-01-count-to-10"]).includes("num-01-place-value"),
    "place value stays locked until counting-to-100 is mastered");

  const u1 = unlockedConcepts(all, ["num-01-place-value"]);
  assert.ok(u1.includes("num-02-comparing") && u1.includes("ops-07-addition-regrouping"));
  assert.ok(!u1.includes("ops-09-multiplication-groups"), "multiplication needs addition first");

  const u2 = unlockedConcepts(all, ["num-01-place-value", "ops-07-addition-regrouping"]);
  assert.ok(u2.includes("ops-08-subtraction-regrouping") && u2.includes("ops-09-multiplication-groups"));

  const u3 = unlockedConcepts(all, [
    "num-01-place-value", "ops-07-addition-regrouping", "ops-09-multiplication-groups",
  ]);
  assert.ok(u3.includes("ops-13-division-sharing"));
  assert.ok(!u3.includes("frac-01-equal-parts"), "fractions need comparing + division");

  const u4 = unlockedConcepts(all, [
    "num-01-place-value", "num-02-comparing",
    "ops-07-addition-regrouping", "ops-09-multiplication-groups", "ops-13-division-sharing",
  ]);
  assert.ok(u4.includes("frac-01-equal-parts"));

  const u5 = unlockedConcepts(all, [
    "num-01-place-value", "num-02-comparing",
    "ops-07-addition-regrouping", "ops-09-multiplication-groups", "ops-13-division-sharing",
    "frac-01-equal-parts", "frac-02-numberline", "frac-03-equivalent",
  ]);
  assert.ok(u5.includes("frac-04-comparing"), "chain reaches the end");
});

console.log(`\n${passed} tests passed${process.exitCode ? " (with failures)" : ""}`);
