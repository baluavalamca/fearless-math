/**
 * Builds the PP1 / PP2 foundation lessons (EVS, English, Telugu, Hindi) from the word lists in
 * tools/pp/evs.js and tools/pp/languages.js into content-packs/cbse-subjects-en-v1/concepts/.
 *
 *   node tools/pp/build.js
 *
 * Why generated: every PP lesson has the same shape (picture cards → sort / match → find out,
 * or letters → words → use it), so the quiz questions are built from the same checked words the
 * lesson teaches. Pronunciation in English letters comes from electron/translit.js (letter-exact),
 * and every picture must be one of the bundled Noto 3D files. Edit the word lists, never the JSON.
 */
const fs = require("fs");
const path = require("path");
const { romanize } = require("../../electron/translit");
const EVS = require("./evs");
const LANG = require("./languages");
const FOUNDATION = [...require("./foundation"), ...require("./primary")];
const localLesson = require("./local-lesson");
const TRI = require("./trilingual");
const triLesson = require("./tri-lesson");

const ROOT = path.join(__dirname, "..", "..");
const OUT = path.join(ROOT, "content-packs", "cbse-subjects-en-v1", "concepts");
const PICS = path.join(ROOT, "src", "assets", "emoji3d");

const keyOf = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== "fe0f").join("-");
function pic(e, where) {
  if (!e) return e;
  if (!fs.existsSync(path.join(PICS, keyOf(e) + ".webp"))) throw new Error(`${where}: picture ${e} (${keyOf(e)}) is not bundled`);
  return e;
}
const say = (t, lang) => romanize(t, lang);

/** Stable choice of `n` distractors from a pool, then a stable order (no Math.random: lessons must not change between builds). */
function choices(answer, pool, seed, n = 2) {
  const others = pool.filter((p) => p.label !== answer.label);
  const picked = [];
  for (let i = 0; picked.length < n && i < others.length; i++) picked.push(others[(seed * 3 + i * 5) % others.length]);
  const uniq = [...new Map(picked.map((p) => [p.label, p])).values()];
  for (const o of others) if (uniq.length < n && !uniq.some((u) => u.label === o.label)) uniq.push(o);
  const all = [answer, ...uniq.slice(0, n)];
  const r = seed % all.length;
  return [...all.slice(r), ...all.slice(0, r)];
}
const opt = (o) => (o.emoji ? { label: o.label, emoji: o.emoji } : { label: o.label });
// (distractors never share the answer letter: see startsWith)
function mcq(id, q, answer, pool, seed, hints) {
  if (hints.length !== 3) throw new Error(id + ": three hints");
  return { id, type: "mcq", q, options: choices(answer, pool, seed).map(opt), answer: answer.label, hintLadder: hints };
}

function common(spec, subject) {
  return {
    id: spec.id, subject, ...(spec.cls ? { cls: spec.cls } : {}), name: spec.name, grade: spec.grade ?? 0, strand: spec.strand,
    prerequisites: spec.prerequisites || [], whatIsIt: spec.whatIsIt,
  };
}
function finish(c, spec, practice, mastery) {
  for (const [k, list] of Object.entries(practice)) if (list.length < 2) throw new Error(`${spec.id}: practice.${k} needs 2, has ${list.length}`);
  if (mastery.length < 4) throw new Error(`${spec.id}: mastery needs 4`);
  return {
    ...c,
    practice,
    masteryCheck: { questions: mastery, passThreshold: 0.75, requireTeachBack: true },
    teachBackPrompt: spec.teachBack,
    revisionCard: { summary: spec.remember, reviewAfterDays: [1, 3, 7] },
    meta: {
      version: "1.0.0",
      curriculum: `NCF Foundational Stage 2022 · ${spec.cls ? "Balvatika " + spec.cls : "Class " + spec.grade} · ${spec.curriculum}`,
      language: "en", authoredBy: "FearlessMath team", reviewStatus: "in_review",
      sources: spec.sources,
    },
  };
}

// ---------------------------------------------------------------- EVS
function evsLesson(s) {
  const cards = s.cards.map((x, i) => ({
    emoji: pic(x.emoji, `${s.id} card ${i}`), en: x.en, te: x.te, teSay: say(x.te, "te"), hi: x.hi, hiSay: say(x.hi, "hi"),
    ...(x.note ? { note: x.note } : {}),
  }));
  const pool = s.cards.map((x) => ({ label: x.en, emoji: x.emoji }));
  const steps = [
    { kind: "look", pictures: s.look.pictures.map((e) => pic(e, s.id + " look")), text: s.look.text, question: s.look.question },
    { kind: "cards", title: s.cardsTitle, text: "Tap 🔊 to hear each word in English, Telugu and Hindi.", items: cards },
  ];
  if (s.sort) steps.push({
    kind: "sort", title: s.sort.title, prompt: s.sort.prompt || "Tap a picture, then tap where it belongs.",
    groups: s.sort.groups.map((g) => ({ ...g, emoji: pic(g.emoji, s.id + " sort group") })),
    items: s.sort.items.map((it) => ({ label: it.label, emoji: pic(it.emoji, s.id + " sort"), group: it.group })),
    ...(s.sort.after ? { after: s.sort.after } : {}),
  });
  if (s.match) steps.push({
    kind: "match", title: s.match.title, prompt: s.match.prompt,
    pairs: s.match.pairs.map((p) => ({ emoji: pic(p.emoji, s.id + " match"), left: p.left, right: p.right })),
  });
  steps.push({ kind: "explain", title: "Find out", pictures: (s.explain.pictures || []).map((e) => pic(e, s.id + " explain")), text: s.explain.text, points: s.explain.points, remember: s.remember });
  steps.push({ kind: "tryHome", title: "Try at home", pictures: [pic(s.tryHome.emoji, s.id + " try")], text: s.tryHome.text, steps: s.tryHome.steps });
  steps.push({ kind: "think", question: s.think.question, hint: s.think.hint, idea: s.think.idea });

  const byEn = new Map(pool.map((p) => [p.label, p]));
  const asked = s.cards.filter((x) => x.q);
  const easy = s.cards.slice(0, 3).map((x, i) => mcq(`e${i + 1}`, `Tap the ${x.en.toLowerCase()}.`, byEn.get(x.en), pool, i + 1,
    ["Look at each picture carefully.", x.note || `Say the word: ${x.en}.`, `In Telugu it is ${x.te} (${say(x.te, "te")}); in Hindi ${x.hi} (${say(x.hi, "hi")}).`]));
  const qOf = (x, id, seed) => mcq(id, x.q, byEn.get(x.en), pool, seed,
    [x.hint || "Think about what you see at home and outside.", x.note || `Look at the pictures again.`, `It begins with the sound "${x.en[0]}".`]);
  const medium = asked.slice(0, 3).map((x, i) => qOf(x, `m${i + 1}`, i + 2));
  const local = s.cards.slice(3, 5);
  const challenge = [
    mcq("c1", `In Telugu we say ${local[0].te} (${say(local[0].te, "te")}). Which one is it?`, byEn.get(local[0].en), pool, 4,
      ["Say the Telugu word aloud.", local[0].note || "Look at the picture cards again.", `In Hindi it is ${local[0].hi} (${say(local[0].hi, "hi")}).`]),
    mcq("c2", `In Hindi we say ${local[1].hi} (${say(local[1].hi, "hi")}). Which one is it?`, byEn.get(local[1].en), pool, 5,
      ["Say the Hindi word aloud.", local[1].note || "Look at the picture cards again.", `In Telugu it is ${local[1].te} (${say(local[1].te, "te")}).`]),
  ];
  const later = asked.slice(3);
  const mastery = later.slice(0, 2).map((x, i) => qOf(x, `x${i + 1}`, i + 6));
  const rest = [...s.cards.slice(5), ...s.cards.slice(3, 5), ...s.cards.slice(0, 3)].filter((x) => !later.slice(0, 2).includes(x));
  for (let i = 0; mastery.length < 4 && i < rest.length; i++) {
    const x = rest[i];
    mastery.push(mcq(`x${mastery.length + 1}`, `Which picture shows "${x.en.toLowerCase()}"?`, byEn.get(x.en), pool, i + 7,
      ["Look at each picture.", x.note || `Say: ${x.en}.`, `Telugu: ${x.te} · Hindi: ${x.hi}.`]));
  }
  return finish({ ...common(s, "evs"), steps }, s, { easy, medium, challenge }, mastery);
}

// ---------------------------------------------------------------- languages
function letterLesson(s) {
  const L = s.lang;
  const sayL = (t) => (L === "en" ? t : say(t, L));
  const words = s.words.map((w, i) => ({ ...w, emoji: pic(w.emoji, `${s.id} word ${i}`), wordSay: L === "en" ? w.word : say(w.word, L) }));
  const letterSay = (l) => (L === "en" ? (s.sounds || {})[l] || l : sayL(l));
  const steps = [
    { kind: "listen", title: "Listen & say", text: s.listenText, items: words.map((w) => ({ text: L === "en" ? `${w.letter} ${w.letter.toLowerCase()}` : w.letter, lang: L, say: L === "en" ? `${letterSay(w.letter)}, as in ${w.word}` : `${letterSay(w.letter)}, as in ${w.wordSay}`, en: w.en, emoji: w.emoji })) },
    { kind: "akshara", title: s.chartTitle, lang: L, text: "Tap a letter to hear it. Read across each row.", rows: s.rows, note: s.chartNote },
    { kind: "cards", title: "Letter words", text: "Each word begins with a letter you just learned.",
      items: words.map((w) => L === "en"
        ? { emoji: w.emoji, en: w.word[0].toUpperCase() + w.word.slice(1), te: w.te, teSay: say(w.te, "te"), hi: w.hi, hiSay: say(w.hi, "hi"), note: `${w.letter} for ${w.word}` }
        : { emoji: w.emoji, en: w.en, [L]: w.word, [L + "Say"]: w.wordSay, note: `${w.letter} for ${w.word}` }) },
  ];
  const letterPool = s.rows.flat().map((l) => ({ label: L === "en" ? l.split(" ")[0] : l }));
  const lp = (l) => ({ label: L === "en" ? l : l });
  const useItems = words.slice(0, 5).map((w, i) => ({
    text: `${w.emoji} ___ for ${L === "en" ? w.word : `${w.word} (${w.en})`}`,
    options: choices(lp(w.letter), letterPool, i + 1).map((o) => o.label), answer: w.letter,
  }));
  steps.push({ kind: "use", title: "Use it", lang: L, prompt: "Which letter does the word begin with?", items: useItems });
  steps.push({ kind: "write", title: "Write", prompt: s.writePrompt });

  const wordPool = words.map((w) => ({ label: w.word, emoji: w.emoji, letter: w.letter }));
  const picPool = words.map((w) => ({ label: L === "en" ? w.word : `${w.en}`, emoji: w.emoji }));
  const begins = (w, id, seed) => mcq(id, `${L === "en" ? `"${w.word}"` : `${w.word} (${w.wordSay}) means ${w.en}.`} Which letter does it begin with?`, lp(w.letter), letterPool, seed,
    [`Say it slowly: ${w.wordSay}.`, `Listen to the very first sound: "${letterSay(w.letter)}".`, `${w.emoji} ${w.letter} for ${w.word}.`]);
  const picture = (w, id, seed) => mcq(id, `Which picture is ${L === "en" ? `"${w.word}"` : `${w.word} (${w.wordSay})`}?`, picPool.find((p) => p.emoji === w.emoji), picPool, seed,
    [`Say the word: ${w.wordSay}.`, `It begins with ${w.letter}.`, `It means ${w.en}.`]);
  const startsWith = (w, id, seed) => mcq(id, `Which word begins with ${L === "en" ? w.letter : `${w.letter} (${letterSay(w.letter)})`}?`, wordPool.find((p) => p.emoji === w.emoji), wordPool.filter((p) => p.letter !== w.letter || p.emoji === w.emoji), seed,
    [`Say each word aloud.`, `Listen for the first sound "${letterSay(w.letter)}".`, `It is the word for ${w.en}.`]);
  const n = words.length;
  const at = (k) => words[k % n];
  const practice = {
    easy: [begins(at(0), "e1", 1), begins(at(1), "e2", 2), begins(at(2), "e3", 3)],
    medium: [picture(at(3), "m1", 4), picture(at(4), "m2", 5), begins(at(5), "m3", 6)],
    challenge: [startsWith(at(6), "c1", 7), startsWith(at(7), "c2", 8)],
  };
  const mastery = [begins(at(8), "x1", 9), picture(at(9), "x2", 10), startsWith(at(10), "x3", 11), begins(at(11), "x4", 12)];
  return finish({ ...common(s, s.subject), steps }, s, practice, mastery);
}

/** Word lessons (English PP2): a rule + picture words + fill-ins; questions are authored in the spec. */
function wordLesson(s) {
  const items = s.cards.map((x, i) => ({ emoji: pic(x.emoji, `${s.id} card ${i}`), en: x.en, te: x.te, teSay: say(x.te, "te"), hi: x.hi, hiSay: say(x.hi, "hi"), ...(x.note ? { note: x.note } : {}) }));
  const steps = [
    { kind: "listen", title: "Listen & say", text: s.listenText, items: s.listen.map((x) => ({ text: x.text, lang: "en", say: x.say, en: x.en, ...(x.emoji ? { emoji: pic(x.emoji, s.id) } : {}) })) },
    { kind: "rule", title: "Learn the rule", lang: "en", rule: s.rule, examples: s.examples },
    { kind: "cards", title: s.cardsTitle, text: "Tap 🔊 to hear each word in English, Telugu and Hindi.", items },
  ];
  if (s.match) steps.push({ kind: "match", title: s.match.title, prompt: s.match.prompt, pairs: s.match.pairs.map((p) => ({ ...p, emoji: pic(p.emoji, s.id + " match") })) });
  steps.push({ kind: "use", title: "Use it", lang: "en", prompt: s.usePrompt, items: s.use.map((u) => ({ text: u.text, options: u.options, answer: u.answer })) });
  steps.push({ kind: "write", title: "Write", prompt: s.writePrompt });
  const Q = (x, id) => {
    const o = x.options.map((l) => ({ label: l, ...(x.emojis && x.emojis[l] ? { emoji: pic(x.emojis[l], s.id) } : {}) }));
    return { id, type: "mcq", q: x.q, options: o, answer: x.answer, hintLadder: x.hints };
  };
  const qs = s.questions;
  return finish({ ...common(s, "english"), steps }, s, {
    easy: qs.easy.map((x, i) => Q(x, "e" + (i + 1))), medium: qs.medium.map((x, i) => Q(x, "m" + (i + 1))),
    challenge: qs.challenge.map((x, i) => Q(x, "c" + (i + 1))),
  }, qs.mastery.map((x, i) => Q(x, "x" + (i + 1))));
}

const built = [
  ...EVS.map(evsLesson),
  ...LANG.letters.map(letterLesson),
  ...LANG.words.map(wordLesson),
  // Teaching order: the position in tools/pp/foundation.js (per subject), in steps of 10.
  ...TRI.map((s, i) => ({ ...triLesson(s, { pic, say, choices, mcq, finish, common }), order: i * 10 + 10 })),
  ...FOUNDATION.map((s, i, all) => ({ ...localLesson(s, { pic, say, choices, mcq, finish, common }), order: all.filter((x, j) => j < i && x.subject === s.subject).length * 10 + 10 })),
];
const ids = new Set();
for (const c of built) {
  if (ids.has(c.id)) throw new Error("duplicate id " + c.id);
  ids.add(c.id);
  fs.writeFileSync(path.join(OUT, c.id + ".json"), JSON.stringify(c, null, 2) + "\n");
}
console.log(`built ${built.length} PP lessons: ` + built.map((c) => `${c.cls || "Class " + c.grade} ${c.id}`).join(", "));
