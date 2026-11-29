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
  const read = () => fs.readdirSync(dir).filter((f) => /^((evs|eng|tel|hin)-0[0-5]|tri)-/.test(f)).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("");
  const before = read();
  execFileSync(process.execPath, [path.join(__dirname, "..", "tools", "pp", "build.js")]);
  assert.strictEqual(read(), before, "run node tools/pp/build.js and keep its output");
});

t("Telugu and Hindi foundation: every lesson in docs/FOUNDATION-TELUGU-HINDI.md exists (PP1, PP2, Class 1, Class 2)", () => {
  const { concepts } = loadPacks(path.join(__dirname, "..", "content-packs"));
  const cards = [...concepts.values()].map(conceptCard);
  const doc = fs.readFileSync(path.join(__dirname, "..", "docs", "FOUNDATION-TELUGU-HINDI.md"), "utf8");
  for (const [subj, title] of [["telugu", "## Telugu"], ["hindi", "## Hindi"]]) {
    const part = doc.split(title)[1].split("\n## ")[0];
    const rows = part.split(/\r?\n/).filter((l) => /^\| \d+ \|/.test(l));
    const mine = cards.filter((c) => c.subject === subj && c.grade <= 2);
    assert.strictEqual(mine.length, rows.length, subj + ": lessons vs list rows");
    for (const lvl of ["PP1", "PP2", 1, 2]) assert.ok(mine.some((c) => (typeof lvl === "string" ? c.cls === lvl : c.grade === lvl)), subj + " " + lvl);
  }
});

t("Telugu and Hindi Classes 3–5: every lesson in the list exists, in each class", () => {
  const { concepts } = loadPacks(path.join(__dirname, "..", "content-packs"));
  const cards = [...concepts.values()].map(conceptCard);
  const doc = fs.readFileSync(path.join(__dirname, "..", "docs", "FOUNDATION-TELUGU-HINDI.md"), "utf8");
  for (const [subj, title] of [["telugu", "## Telugu · Classes 3–5"], ["hindi", "## Hindi · Classes 3–5"]]) {
    const rows = doc.split(title)[1].split("\n## ")[0].split(/\r?\n/).filter((l) => /^\| \d+ \|/.test(l));
    const mine = cards.filter((c) => c.subject === subj && c.grade >= 3 && c.grade <= 5);
    assert.strictEqual(mine.length, rows.length, subj + ": lessons vs list rows");
    for (const g of [3, 4, 5]) assert.ok(mine.some((c) => c.grade === g), `${subj} class ${g}`);
  }
});

console.log("\nflow.more");
const more = require("../electron/moreContent");
t("Robo's new questions are kept only when the checker can mark them", () => {
  const qs = more.cleanQuestions({ questions: [
    { q: "Which animal gives milk?", options: ["Cow", "Lion", "Crow"], answer: "Cow", hints: ["a", "b", "c"] },
    { q: "Answer not in options", options: ["A", "B", "C"], answer: "D", hints: ["a", "b", "c"] },
    { q: "Too few hints", options: ["A", "B", "C"], answer: "A", hints: ["a"] },
    { q: "Two options", options: ["A", "B"], answer: "A", hints: ["a", "b", "c"] },
  ] }, 7);
  assert.strictEqual(qs.length, 1);
  assert.deepStrictEqual(qs[0].options.map((o) => o.label), ["Cow", "Lion", "Crow"]);
  assert.ok(qs[0].id.startsWith("robo-7-") && qs[0].hintLadder.length === 3);
  assert.ok(checkAnswer(qs[0], "Cow").correct, "the shared answer checker marks it");
});
t("Robo's examples drop links and empty cards; only lesson text is sent", () => {
  const ex = more.cleanExamples({ examples: [{ emoji: "🐄", title: "Milk", text: "A cow gives milk." }, { title: "Bad", text: "see https://x.y" }, { title: "", text: "x" }] });
  assert.deepStrictEqual(ex.map((e) => e.title), ["Milk"]);
  const lesson = require("../content-packs/cbse-subjects-en-v1/concepts/evs-00-animals.json");
  const p = more.buildQuestionsPrompt(lesson, 6);
  assert.ok(/Animals Around Us/.test(p) && /PP1|pre-primary/.test(p) && !/data:/.test(p));
});

t("Three Languages: every lesson in docs/THREE-LANGUAGES.md exists, each word in all three scripts", () => {
  const { concepts } = loadPacks(path.join(__dirname, "..", "content-packs"));
  const tri = [...concepts.values()].filter((c) => c.subject === "trilingual");
  const doc = fs.readFileSync(path.join(__dirname, "..", "docs", "THREE-LANGUAGES.md"), "utf8");
  const rows = doc.split(/\r?\n/).filter((l) => /^\| \d+ \|/.test(l));
  assert.strictEqual(tri.length, rows.length);
  for (const c of tri) for (const w of c.steps.find((x) => x.kind === "cards").items) {
    assert.ok(/[ఀ-౿]/.test(w.te) && /[ऀ-ॿ]/.test(w.hi) && /[A-Za-z]/.test(w.en), c.id + " " + w.en);
    assert.ok(w.teSay && w.hiSay, c.id + " pronunciation");
  }
});
t("study kit: hard words keep only the lesson language's script; the paper uses CBSE marks", () => {
  const kit = require("../electron/lessonKit");
  const words = kit.cleanHardWords({ words: [
    { word: "nutrients", meaning: "food parts we need", similar: ["nourishment", "పోషకాలు"], opposite: [] },
    { word: "పోషకాలు", meaning: "wrong script for an English lesson" },
  ] }, "en");
  assert.strictEqual(words.length, 1);
  assert.deepStrictEqual(words[0].similar.map((x) => x.word), ["nourishment"]);
  const te = kit.cleanHardWords({ words: [{ word: "అయస్కాంతం", meaning: "magnet", similar: ["చుంబకం"], opposite: [] }] }, "te");
  assert.strictEqual(te[0].pronunciation, "Ayaskaantam");
  const sci = require("../content-packs/cbse-subjects-en-v1/concepts/sci-06-mindful-eating.json");
  assert.strictEqual(kit.langOf(sci), "en");
  assert.deepStrictEqual(kit.COUNTS(sci), { fill: 4, mcq: 6, short: 3, long: 2 });
  assert.ok(!/hintLadder/.test(kit.material(sci)), "practice is not sent as study material");
});

console.log("\nflow.syllabus");
const SYL = require("../schema/syllabus.json").classes;
t("every class 1-12 has its CBSE subjects with NCERT books", () => {
  const need = (c, subs) => subs.forEach((s) => assert.ok((SYL[c][s] || []).length, `class ${c} has no ${s} book`));
  for (let c = 1; c <= 12; c++) need(c, ["english", "maths", "hindi"]);
  for (let c = 3; c <= 5; c++) need(c, ["evs", "arts", "pe"]);
  for (let c = 6; c <= 10; c++) need(c, ["science", "social", "sanskrit"]);
  for (let c = 6; c <= 9; c++) need(c, ["vocational"]);
  for (const c of [11, 12]) need(c, ["physics", "chemistry", "biology", "accountancy", "business", "economics", "history", "geography", "politics", "sociology", "psychology", "computers"]);
});
t("syllabus.json is built from tools/syllabus/ncert.js and its lesson links exist", () => {
  const { build } = require("../tools/syllabus/build");
  const { errors, json } = build();
  assert.deepStrictEqual(errors, []);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(json)).classes, SYL, "run node tools/syllabus/build.js");
});
t("chapters are numbered from 1 without gaps, and every subject is a known one", () => {
  for (const [c, subs] of Object.entries(SYL))
    for (const [s, books] of Object.entries(subs)) {
      assert.ok(SUBJECTS[s], `class ${c}: ${s}`);
      for (const b of books.filter((x) => x.units)) {
        const ns = b.units.flatMap((u) => u.chapters.map((ch) => ch.n));
        assert.deepStrictEqual(ns, ns.map((_, i) => i + 1), b.code);
        assert.strictEqual(b.count, ns.length, b.code);
      }
    }
});

console.log("\nflow.chapterLessons");
const chapters = require("../electron/chapterLessons");
const pending = [];
function ta(name, fn) {
  pending.push(Promise.resolve().then(fn).then(() => { passed++; console.log("  ✓ " + name); }, (e) => { console.error("  ✗ " + name + " — " + e.message); process.exitCode = 1; }));
}
const { checkFlow } = require("../tools/validate-content");
const REF = require("../content-packs/cbse-subjects-en-v1/concepts/sci-06-mindful-eating.json");
const INFO = { cls: "6", subject: "science", code: "fecu1", book: "Curiosity", unit: "", n: 4, title: "Exploring Magnets" };
t("the prompt names the real chapter, the flow order and the reference shapes", () => {
  const p = chapters.buildChapterPrompt({ ...INFO, example: chapters.trimExample(REF) });
  assert.ok(/Class 6/.test(p) && /"Curiosity"/.test(p) && /chapter 4: "Exploring Magnets"/.test(p));
  assert.ok(/engage → predict → explain → elaborate/.test(p), "flow order");
  assert.ok(/never claim to quote the NCERT book/.test(p));
});
t("a model's lesson is cleaned: app-owned fields, level, strand, AI-made draft", () => {
  const out = chapters.sanitizeLesson({ ...REF, id: "evil", subject: "maths", grade: 99, strand: "nope" }, { ...INFO, cls: "9", code: "iesc1" });
  assert.strictEqual(out.id, "ncert-iesc1-4");
  assert.strictEqual(out.subject, "science");
  assert.strictEqual(out.grade, 8, "Class 9 shares level 8");
  assert.ok(chapters.levelOf("12") === 11 && chapters.levelOf("3") === 3);
  assert.strictEqual(out.strand, "inquiry");
  assert.strictEqual(out.meta.reviewStatus, "draft");
  assert.ok(/^AI tutor/.test(out.meta.authoredBy) && /Exploring Magnets/.test(out.meta.sources[0]));
  assert.deepStrictEqual(checkFlow(out).errors, []);
});
ta("makeChapterLesson retries once with the checker's errors, then accepts a valid lesson", async () => {
  const prompts = [];
  const replies = [JSON.stringify({ name: "Magnets", steps: [{ kind: "explain", text: "x" }] }), JSON.stringify(REF)];
  const r = await chapters.makeChapterLesson(INFO, {
    callProvider: async (p) => { prompts.push(p); return replies.shift(); },
    extractJson: (t) => JSON.parse(t), example: () => REF,
  });
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(r.attempts, 2);
  assert.ok(/FAILED THESE CHECKS/.test(prompts[1]) && /steps needs >= 3/.test(prompts[1]));
});
ta("a teacher-review problem makes Robo rewrite once with the problem listed; Sarvam sets the local words", async () => {
  const prompts = [];
  const replies = [JSON.stringify(REF), JSON.stringify({ problems: ["story — invented plot — describe only the theme"] }), JSON.stringify(REF), JSON.stringify({ problems: [] })];
  const r = await chapters.makeChapterLesson(INFO, {
    callProvider: async (p) => { prompts.push(p); return replies.shift(); },
    extractJson: (t) => JSON.parse(t), example: () => REF,
    translate: async (en, lang) => (lang === "te-IN" ? "తెలుగు" : "हिंदी"),
  });
  assert.ok(r.ok && r.attempts === 2, JSON.stringify(r).slice(0, 200));
  assert.ok(/teacher review: story — invented plot/.test(prompts[2]));
  const w = chapters.wordItems(r.lesson)[0];
  assert.ok(w.te === "తెలుగు" && w.hi === "हिंदी" && w.teSay && w.hiSay);
});
ta("makeChapterLesson gives up after two bad answers and never makes maths lessons", async () => {
  const bad = await chapters.makeChapterLesson(INFO, { callProvider: async () => "not json", extractJson: () => null, example: () => REF });
  assert.ok(!bad.ok && bad.reason === "check-failed");
  const m = await chapters.makeChapterLesson({ ...INFO, subject: "maths" }, { callProvider: async () => "", extractJson: () => null, example: () => REF });
  assert.strictEqual(m.reason, "unsupported");
});

t("Telugu / Hindi words keep only checked script, with pronunciation computed, never the model's", () => {
  const L = { steps: [{ kind: "keywords", words: [{ en: "Magnet", te: "గాలి పట్టి", teSay: "Gaali", hi: "चुंबक" }, { en: "Pole", te: "ధ్రువం", hi: "ध्रुव" }] }] };
  chapters.applyWordCheck(L, { items: [{ i: 0, te: "అయస్కాంతం", hi: "चुंबक" }, { i: 1, te: "", hi: "pole" }] });
  const [m, p] = L.steps[0].words;
  assert.strictEqual(m.te, "అయస్కాంతం");
  assert.strictEqual(m.teSay, "Ayaskaantam");
  assert.ok(!("te" in p) && !("hi" in p), "unsure or wrong-script words are left out");
  chapters.applyWordCheck(L, null);
  assert.ok(!("te" in L.steps[0].words[0]), "no second look: words are left out, not shown unchecked");
});

ta("study kit: fill-in and MCQ are marked here; written answers wait for Robo or the child", async () => {
  const kit = require("../electron/lessonKit");
  const c = require("../content-packs/cbse-subjects-en-v1/concepts/hin-00-greetings.json");
  const qs = [{ id: "a", type: "mcq", q: "q", options: ["x", "y"], answer: "x", marks: 1 }, { id: "b", type: "fill", q: "_____", answer: "नमस्ते", marks: 1 }, { id: "c", type: "short", q: "q", answer: "m", marks: 3 }];
  const r = await kit.markPaper(c, qs, { a: "x", b: "namaste", c: "my answer" }, { usable: false });
  assert.deepStrictEqual(r.results.map((x) => x.score), [1, 1, null]);
});

Promise.all(pending).then(() => console.log(`\n${passed} flow tests passed`));
