/**
 * Telugu / Hindi foundation lessons (tools/pp/foundation.js) → lesson JSON in the language flow:
 * listen & say → letters (akshara) or rule → picture words → (match / sort) → use it → read → write,
 * then practice and a mastery check built from the same words.
 *
 * A spec teaches a list of words, and may add:
 *  - `focus`: vowel signs the lesson is about → "which sign is in this word?" questions;
 *  - `pairs` (opposites, one/many, boy/girl words) → a match step and "what is the … of …?" questions;
 *  - `groups` (naming / doing words) → a sort step and "which one is a …?" questions.
 */
const SIGNS = {
  te: [["ా", "దీర్ఘం"], ["ి", "గుడి"], ["ీ", "గుడి దీర్ఘం"], ["ు", "కొమ్ము"], ["ూ", "కొమ్ము దీర్ఘం"], ["ృ", "వట్రసుడి"], ["ె", "ఎత్వం"], ["ే", "ఏత్వం"], ["ై", "ఐత్వం"], ["ొ", "ఒత్వం"], ["ో", "ఓత్వం"], ["ౌ", "ఔత్వం"], ["ం", "సున్నా"], ["ః", "విసర్గ"]],
  hi: [["ा", "आ की मात्रा"], ["ि", "इ की मात्रा"], ["ी", "ई की मात्रा"], ["ु", "उ की मात्रा"], ["ू", "ऊ की मात्रा"], ["ृ", "ऋ की मात्रा"], ["े", "ए की मात्रा"], ["ै", "ऐ की मात्रा"], ["ो", "ओ की मात्रा"], ["ौ", "औ की मात्रा"], ["ं", "अनुस्वार"], ["ँ", "चंद्रबिंदु"], ["ः", "विसर्ग"]],
};
const signLabel = (lang, s) => `${SIGNS[lang].find((x) => x[0] === s)[1]} ( ◌${s} )`;

module.exports = function localLesson(spec, { pic, say, choices, mcq, finish, common }) {
  const L = spec.lang;
  const sy = (t) => say(t, L);
  // Pair lessons may list only pairs: their first words become the lesson words.
  const src = spec.words || spec.pairs.items.map((p) => ({ w: p.a, en: p.ea, emoji: p.emoji }));
  const unit = spec.unit || "word";
  const words = src.map((w, i) => ({ ...w, emoji: w.emoji ? pic(w.emoji, `${spec.id} word ${i}`) : undefined, say: sy(w.w) }));
  const byW = new Map(words.map((w) => [w.w, w]));
  if (byW.size !== words.length) throw new Error(spec.id + ": a word is listed twice");
  const steps = [];

  steps.push({
    kind: "listen", title: "Listen & say", text: spec.listenText || "Tap 🔊, listen, and say each word aloud.",
    items: (spec.pairs && !spec.listenWords ? spec.pairs.items.map((p) => ({ text: `${p.a} · ${p.b}`, say: `${sy(p.a)} · ${sy(p.b)}`, en: `${p.ea} · ${p.eb}`, emoji: p.emoji })) : words)
      .slice(0, 8).map((w) => ({ text: w.text || w.w, lang: L, say: w.say, en: w.en, ...(w.emoji ? { emoji: w.emoji } : {}) })),
  });
  if (spec.rows) steps.push({ kind: "akshara", title: spec.chartTitle || "Letters", lang: L, text: "Tap a letter to hear it. Read across each row.", rows: spec.rows, ...(spec.chartNote ? { note: spec.chartNote } : {}) });
  if (spec.rule) steps.push({
    kind: "rule", title: spec.rule.title || "Learn the rule", lang: L, rule: spec.rule.rule,
    examples: (spec.rule.examples || words.slice(0, 3).map((w) => ({ text: w.w, en: w.en }))).map((e) => ({ text: e.text, say: sy(e.text), en: e.en })),
  });
  steps.push({
    kind: "cards", title: spec.cardsTitle || "Picture words", text: "Tap 🔊 to hear each word.",
    items: words.map((w) => ({ ...(w.emoji ? { emoji: w.emoji } : {}), en: w.en, [L]: w.w, [L + "Say"]: w.say, ...(w.note ? { note: w.note } : {}) })),
  });
  if (spec.pairs) steps.push({
    kind: "match", title: spec.pairs.title, prompt: spec.pairs.prompt,
    pairs: spec.pairs.items.map((p) => ({ ...(p.emoji ? { emoji: pic(p.emoji, spec.id + " pair") } : {}), left: p.a, right: p.b })),
  });
  if (spec.groups) steps.push({
    kind: "sort", title: spec.groups.title, prompt: "Tap a word, then tap its group.",
    groups: spec.groups.list.map((g) => ({ id: g.id, label: g.label, emoji: pic(g.emoji, spec.id + " group") })),
    items: words.filter((w) => w.g).map((w) => ({ label: w.w, ...(w.emoji ? { emoji: w.emoji } : {}), group: w.g })),
  });

  // Use it: picture / meaning → word (pairs: word → its pair).
  const wordPool = words.map((w) => ({ label: w.w }));
  const useItems = spec.pairs
    ? spec.pairs.items.slice(0, 5).map((p, i) => ({ text: `${p.a} (${p.ea}) → ___`, options: choices({ label: p.b }, spec.pairs.items.map((x) => ({ label: x.b })), i + 1).map((o) => o.label), answer: p.b }))
    : words.slice(0, 5).map((w, i) => ({ text: `${w.emoji ? w.emoji + " " : ""}${w.en} = ___`, options: choices({ label: w.w }, wordPool, i + 1).map((o) => o.label), answer: w.w }));
  steps.push({ kind: "use", title: "Use it", lang: L, prompt: spec.pairs ? spec.pairs.usePrompt : "Choose the right word.", items: useItems });
  steps.push({ kind: "read", title: "Read", lang: L, lines: (spec.sentences || words.slice(0, 6).map((w) => ({ text: w.w, en: w.en }))).map((x) => ({ text: x.text, en: x.en })) });
  steps.push({ kind: "write", title: "Write", prompt: spec.writePrompt });

  // ---- questions: each is a factory (text, make). Buckets take the next one whose text is not used yet.
  const n = words.length;
  const enPool = words.map((w) => ({ label: w.en }));
  const Q = (text, answer, pool, hints) => ({ text, make: (id, seed) => mcq(id, text, answer, pool, seed, hints) });
  const picQ = words.map((w) => Q(`${w.emoji ? w.emoji + " " : ""}Which ${unit} means "${w.en}"?`, { label: w.w }, wordPool,
    [`Think of: ${w.en}.`, `It begins with ${[...w.w][0]}.`, `Say it: ${w.say}.`]));
  const mean = words.map((w) => Q(`What does ${w.w} (${w.say}) mean?`, { label: w.en }, enPool,
    [`Say it aloud: ${w.say}.`, w.emoji ? `Think of the picture ${w.emoji}.` : "Look back at the picture words.", "It is one of this lesson's words."]));
  const special = [];
  if (spec.focus) {
    const signs = SIGNS[L].map((s) => s[0]);
    words.forEach((w) => {
      const has = spec.focus.find((s) => w.w.includes(s));
      if (!has) return;
      const others = signs.filter((s) => !w.w.includes(s)).map((s) => ({ label: signLabel(L, s) }));
      special.push(Q(`Which sign is in ${w.w} (${w.say})?`, { label: signLabel(L, has) }, [{ label: signLabel(L, has) }, ...others],
        ["Look at the marks around the letters.", `Say it slowly: ${w.say}.`, `It is the ${signLabel(L, has)} sign.`]));
    });
  }
  if (spec.pairs) spec.pairs.items.forEach((p) => special.push(Q(`${spec.pairs.ask} ${p.a} (${sy(p.a)})?`, { label: p.b }, spec.pairs.items.map((x) => ({ label: x.b })),
    [`${p.a} means "${p.ea}".`, `Think: "${p.eb}".`, `Say it: ${sy(p.b)}.`])));
  if (spec.groups) {
    const labels = spec.groups.list.map((g) => ({ label: g.label }));
    words.filter((w) => w.g).forEach((w) => {
      const g = spec.groups.list.find((x) => x.id === w.g);
      special.push(Q(`Is ${w.w} (${w.en}) ${spec.groups.list.map((x) => x.ask).join(" or ")}?`, { label: g.label }, labels, [g.hint, `${w.w} means "${w.en}".`, `It is ${g.ask}.`]));
    });
  }
  const used = new Set();
  let seed = 0;
  const take = (cands, count, prefix) => {
    const out = [];
    for (const c of cands) { if (out.length === count) break; if (!c || used.has(c.text)) continue; used.add(c.text); out.push(c.make(prefix + (out.length + 1), ++seed)); }
    if (out.length < count) throw new Error(`${spec.id}: not enough different questions for ${prefix} (add words)`);
    return out;
  };
  const rot = (a, k) => (a.length ? [...a.slice(k % a.length), ...a.slice(0, k % a.length)] : []);
  const mix = (...lists) => { const out = []; for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) for (const l of lists) if (l[i]) out.push(l[i]); return out; };
  const practice = {
    easy: take(picQ, 3, "e"),
    medium: take([...rot(mean, 3), ...special], 3, "m"),
    challenge: take([...mix(special, rot(picQ, 5)), ...mean], 3, "c"),
  };
  const mastery = take(mix(rot(special, 3), rot(picQ, 6), rot(mean, 6)), 5, "x");
  return finish({ ...common(spec, spec.subject), steps }, spec, practice, mastery);
};
module.exports.SIGNS = SIGNS;
