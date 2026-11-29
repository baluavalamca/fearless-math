/**
 * Three-language lessons (docs/THREE-LANGUAGES.md, word lists in tools/pp/trilingual.js): every word in
 * English, Telugu and Hindi on the same screen, in the language flow:
 * listen & say (Telugu and Hindi) → phrase pattern in all three → picture cards (en · te · hi) →
 * match Telugu with Hindi → use it → read useful sentences (each in its own voice) → write.
 * Practice asks in every direction: English → Telugu / Hindi, Telugu / Hindi → English, Telugu ↔ Hindi.
 */
module.exports = function triLesson(spec, { pic, say, choices, mcq, finish, common }) {
  const words = spec.words.map((w, i) => ({
    ...w, emoji: w.emoji ? pic(w.emoji, `${spec.id} word ${i}`) : undefined, teSay: say(w.te, "te"), hiSay: say(w.hi, "hi"),
  }));
  for (const k of ["en", "te", "hi"]) {
    const vals = words.map((w) => w[k]);
    if (new Set(vals).size !== vals.length) throw new Error(`${spec.id}: two words share the same ${k}`);
  }
  const e = (w) => (w.emoji ? w.emoji + " " : "");
  const steps = [
    {
      kind: "listen", title: "Listen & say", text: "Hear each word in Telugu and in Hindi, and say it after the voice.",
      items: words.slice(0, 5).flatMap((w) => [
        { text: w.te, lang: "te", say: w.teSay, en: w.en, ...(w.emoji ? { emoji: w.emoji } : {}) },
        { text: w.hi, lang: "hi", say: w.hiSay, en: w.en },
      ]),
    },
    {
      kind: "rule", title: spec.pattern.title || "Say it in three languages", lang: "en", rule: spec.pattern.rule,
      examples: spec.pattern.examples.flatMap((x) => [
        { text: x.en, lang: "en", en: "English" },
        { text: x.te, lang: "te", say: say(x.te, "te"), en: "Telugu" },
        { text: x.hi, lang: "hi", say: say(x.hi, "hi"), en: "Hindi" },
      ]),
    },
    {
      kind: "cards", title: spec.cardsTitle || "Picture words · English · తెలుగు · हिंदी", text: "Tap 🔊 to hear each word in all three languages.",
      items: words.map((w) => ({ ...(w.emoji ? { emoji: w.emoji } : {}), en: w.en, te: w.te, teSay: w.teSay, hi: w.hi, hiSay: w.hiSay, ...(w.note ? { note: w.note } : {}) })),
    },
    {
      kind: "match", title: "Telugu and Hindi", prompt: "Tap a Telugu word, then the Hindi word that means the same.",
      pairs: words.slice(0, 6).map((w) => ({ ...(w.emoji ? { emoji: w.emoji } : {}), left: w.te, right: w.hi })),
    },
    {
      kind: "use", title: "Use it", lang: "en", prompt: "Choose the right word.",
      items: words.slice(0, 6).map((w, i) => {
        const k = i % 2 ? "hi" : "te";
        return { text: `${e(w)}${w.en} → ___ (${k === "te" ? "Telugu" : "Hindi"})`, options: choices({ label: w[k] }, words.map((x) => ({ label: x[k] })), i + 1).map((o) => o.label), answer: w[k] };
      }),
    },
  ];
  if (spec.sentences && spec.sentences.length) steps.push({
    kind: "read", title: "Read: useful sentences", lang: "en",
    lines: spec.sentences.flatMap((x) => [{ text: x.en, lang: "en" }, { text: x.te, lang: "te", en: x.en }, { text: x.hi, lang: "hi", en: x.en }]),
  });
  steps.push({ kind: "write", title: "Write", prompt: spec.writePrompt });

  // ---- questions: each direction is a different question; buckets take ones not used yet.
  const pool = (k) => words.map((w) => ({ label: w[k] }));
  const Q = (text, answer, k, hints) => ({ text, make: (id, seed) => mcq(id, text, { label: answer }, pool(k), seed, hints) });
  const dirs = {
    enTe: words.map((w) => Q(`${e(w)}What is "${w.en}" in Telugu?`, w.te, "te", [`Think of the picture card for ${w.en}.`, `The Telugu word begins with ${[...w.te][0]}.`, `Say it: ${w.teSay}.`])),
    enHi: words.map((w) => Q(`${e(w)}What is "${w.en}" in Hindi?`, w.hi, "hi", [`Think of the picture card for ${w.en}.`, `The Hindi word begins with ${[...w.hi][0]}.`, `Say it: ${w.hiSay}.`])),
    teEn: words.map((w) => Q(`What does ${w.te} (${w.teSay}) mean in English?`, w.en, "en", [`Say it aloud: ${w.teSay}.`, `In Hindi it is ${w.hi}.`, `It begins with "${w.en[0]}".`])),
    hiEn: words.map((w) => Q(`What does ${w.hi} (${w.hiSay}) mean in English?`, w.en, "en", [`Say it aloud: ${w.hiSay}.`, `In Telugu it is ${w.te}.`, `It begins with "${w.en[0]}".`])),
    teHi: words.map((w) => Q(`Telugu ${w.te} (${w.teSay}) — which Hindi word means the same?`, w.hi, "hi", [`${w.te} means "${w.en}".`, `Think of "${w.en}" in Hindi.`, `Say it: ${w.hiSay}.`])),
    hiTe: words.map((w) => Q(`Hindi ${w.hi} (${w.hiSay}) — which Telugu word means the same?`, w.te, "te", [`${w.hi} means "${w.en}".`, `Think of "${w.en}" in Telugu.`, `Say it: ${w.teSay}.`])),
  };
  const rot = (a, k) => [...a.slice(k % a.length), ...a.slice(0, k % a.length)];
  const used = new Set();
  let seed = 0;
  const take = (cands, count, prefix) => {
    const out = [];
    for (const c of cands) { if (out.length === count) break; if (used.has(c.text)) continue; used.add(c.text); out.push(c.make(prefix + (out.length + 1), ++seed)); }
    if (out.length < count) throw new Error(`${spec.id}: not enough questions`);
    return out;
  };
  const mix = (...lists) => { const out = []; for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) for (const l of lists) if (l[i]) out.push(l[i]); return out; };
  const practice = {
    easy: take(mix(dirs.enTe, dirs.enHi), 3, "e"),
    medium: take(mix(rot(dirs.teEn, 2), rot(dirs.hiEn, 3)), 3, "m"),
    challenge: take(mix(rot(dirs.teHi, 4), rot(dirs.hiTe, 5)), 3, "c"),
  };
  const mastery = take(mix(rot(dirs.enTe, 5), rot(dirs.hiEn, 6), rot(dirs.teHi, 1), rot(dirs.enHi, 7), rot(dirs.hiTe, 2)), 5, "x");
  return finish({ ...common(spec, "trilingual"), steps }, spec, practice, mastery);
};
