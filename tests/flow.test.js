/** Subject lesson flows: registry, validator rules, text-answer marking, loading. */
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { checkAnswer } = require("../electron/logic");
const { loadPacks, conceptCard } = require("../electron/contentLoader");
const SUBJECTS = require("../schema/subjects.json");
const FLOWS = require("../schema/flows.json");

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { console.error("  ✗ " + name + " — " + e.message); process.exitCode = 1; }
}
const VALIDATOR = path.join(__dirname, "..", "tools", "validate-content.js");
function validate(concepts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fm-flow-"));
  concepts.forEach((c, i) => fs.writeFileSync(path.join(dir, `c${i}.json`), JSON.stringify(c)));
  try { return { ok: true, out: execFileSync(process.execPath, [VALIDATOR, dir], { encoding: "utf8" }) }; }
  catch (e) { return { ok: false, out: String(e.stdout || "") }; }
}
const q = (id, extra = {}) => ({ id, type: "mcq", q: "Which one is right?", options: [{ label: "A" }, { label: "B" }], answer: "A", hintLadder: ["h1", "h2", "h3"], ...extra });
const base = (steps, extra = {}) => ({
  id: "evs-test", subject: "evs", name: "Test lesson", grade: 3, strand: "work-things", prerequisites: [],
  whatIsIt: "A short summary of the lesson.", steps,
  practice: { easy: [q("e1"), q("e2")], medium: [q("m1"), q("m2")], challenge: [q("c1"), q("c2")] },
  masteryCheck: { questions: [q("x1"), q("x2"), q("x3"), q("x4")], passThreshold: 0.75, requireTeachBack: true },
  teachBackPrompt: "Explain it to someone at home.", revisionCard: { summary: "Remember this." },
  meta: { version: "1", curriculum: "CBSE", language: "en", reviewStatus: "draft", sources: ["test"] }, ...extra,
});
const evsSteps = [
  { kind: "look", text: "Look around your street." },
  { kind: "cards", items: [{ en: "Doctor" }] },
  { kind: "explain", text: "Helpers help us." },
];

console.log("\nflow.registry");
t("every subject has a lesson flow that exists, with strands", () => {
  for (const [k, s] of Object.entries(SUBJECTS)) {
    if (k.startsWith("_")) continue;
    assert.ok(s.flow, k + " has no flow");
    assert.ok(s.flow === "maths" || FLOWS.flows[s.flow], k + ": unknown flow " + s.flow);
    assert.ok(Object.keys(s.strands).length >= 2, k + " needs strands");
  }
});
t("every step kind a flow requires is defined", () => {
  for (const [f, def] of Object.entries(FLOWS.flows))
    for (const group of def.required) for (const kind of group) assert.ok(FLOWS.kinds[kind], `${f}: ${kind}`);
});

console.log("\nflow.validator");
t("a complete EVS lesson passes", () => assert.ok(validate([base(evsSteps)]).ok));
t("a missing required step fails with the flow named", () => {
  const r = validate([base([...evsSteps.filter((s) => s.kind !== "cards"), { kind: "think", question: "What if?" }])]);
  assert.ok(!r.ok && /needs a cards \/ sort \/ match step/.test(r.out), r.out);
});
t("required steps out of order fail", () => {
  const r = validate([base([evsSteps[2], evsSteps[0], evsSteps[1]])]);
  assert.ok(!r.ok && /must come later/.test(r.out), r.out);
});
t("unknown step kinds, strands of another subject and missing sources fail", () => {
  const r = validate([base([...evsSteps, { kind: "dance" }], { strand: "history", meta: { version: "1", curriculum: "C", language: "en", reviewStatus: "draft" } })]);
  assert.ok(!r.ok && /unknown step kind "dance"/.test(r.out) && /strand "history" is not a evs strand/.test(r.out) && /meta.sources/.test(r.out), r.out);
});
t("a science prediction must be one of its options", () => {
  const sci = base([
    { kind: "engage", question: "Why?" },
    { kind: "predict", question: "What happens?", options: ["x", "y"], answer: "z", observe: "o", explain: "e" },
    { kind: "explain", text: "Because." },
    { kind: "elaborate", examples: [{ title: "t", text: "x" }] },
  ], { id: "sci-test", subject: "science", strand: "health", grade: 6 });
  const r = validate([sci]);
  assert.ok(!r.ok && /answer "z" is not one of the options/.test(r.out), r.out);
});
t("maths concepts keep the maths rules (no subject = maths)", () => {
  const r = validate([{ id: "m-x", name: "Maths", grade: 3, strand: "numbers" }]);
  assert.ok(!r.ok && /story needs text/.test(r.out), r.out);
});

console.log("\nflow.answers");
t("text answers accept listed alternatives, ignoring case and end punctuation", () => {
  const qq = { type: "text", answer: "potter", accept: ["kummari", "కుమ్మరి"] };
  assert.ok(checkAnswer(qq, "Potter.").correct);
  assert.ok(checkAnswer(qq, "KUMMARI").correct);
  assert.ok(!checkAnswer(qq, "painter").correct);
});
t("Hindi / Telugu text answers also count when they sound the same", () => {
  assert.ok(checkAnswer({ type: "text", answer: "हम", accept: ["ham"] }, "हम").correct);
  assert.ok(checkAnswer({ type: "text", answer: "తలవార్" }, "talvaar").correct);
  assert.ok(!checkAnswer({ type: "text", answer: "कमल" }, "कलम").correct);
});

console.log("\nflow.loader");
t("the subjects pack loads and cards carry their subject (maths by default)", () => {
  const { concepts } = loadPacks(path.join(__dirname, "..", "content-packs"));
  const cards = [...concepts.values()].map(conceptCard);
  const subjects = new Set(cards.map((c) => c.subject));
  for (const s of ["maths", "evs", "science", "social", "telugu", "hindi", "gk"]) assert.ok(subjects.has(s), s);
  assert.strictEqual(cards.find((c) => c.id === "evs-03-helpers").subject, "evs");
  assert.ok(cards.filter((c) => c.subject === "maths").length > 100);
});

console.log("\nflow.pp");
t("PP1 / PP2 lessons exist for every foundation subject and only on level 0", () => {
  const { concepts } = loadPacks(path.join(__dirname, "..", "content-packs"));
  const cards = [...concepts.values()].map(conceptCard);
  for (const subj of ["maths", "evs", "english", "telugu", "hindi"])
    for (const cls of ["PP1", "PP2"]) assert.ok(cards.some((c) => c.subject === subj && c.cls === cls), subj + " " + cls);
  assert.ok(cards.every((c) => !c.cls || c.grade === 0));
});
t("cls must be PP1 or PP2 on a grade 0 lesson", () => {
  const r = validate([base(evsSteps, { cls: "PP3", grade: 0 }), base(evsSteps, { id: "evs-t2", cls: "PP1", grade: 2 })]);
  assert.ok(!r.ok && (r.out.match(/cls must be PP1 or PP2/g) || []).length === 2, r.out);
});
t("the PP builder is in step with the lessons on disk", () => {
  const dir = path.join(__dirname, "..", "content-packs", "cbse-subjects-en-v1", "concepts");
  const read = () => fs.readdirSync(dir).filter((f) => f.includes("-00-")).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("");
  const before = read();
  execFileSync(process.execPath, [path.join(__dirname, "..", "tools", "pp", "build.js")]);
  assert.strictEqual(read(), before, "run node tools/pp/build.js and keep its output");
});

console.log(`\n${passed} flow tests passed`);
