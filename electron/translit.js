/**
 * Pronunciation in English letters for Hindi / Sanskrit (Devanagari) and Telugu text.
 *
 * Rule-based and letter-exact (no model, offline): every consonant, vowel sign,
 * virama and nasal is mapped, so the result always matches what is printed. The scheme
 * is made for children reading aloud, not for scholars:
 *   long vowels doubled (aa, ee, oo); retroflex letters written plain (t, d, n, sh);
 *   Telugu long e / o shown as ē / ō (Telugu has short and long e / o, Hindi does not).
 * Hindi drops the final inherent "a" of a longer word (कमल -> kamal); Telugu and
 * Sanskrit keep it (తినగ -> tinaga). Both scripts share the same Unicode layout, so one
 * table keyed by the offset inside the block serves both.
 */
const DEV = 0x0900, TEL = 0x0c00;

const CONS = {
  0x15: "k", 0x16: "kh", 0x17: "g", 0x18: "gh", 0x19: "ng",
  0x1a: "ch", 0x1b: "chh", 0x1c: "j", 0x1d: "jh", 0x1e: "ny",
  0x1f: "t", 0x20: "th", 0x21: "d", 0x22: "dh", 0x23: "n",
  0x24: "t", 0x25: "th", 0x26: "d", 0x27: "dh", 0x28: "n", 0x29: "n",
  0x2a: "p", 0x2b: "ph", 0x2c: "b", 0x2d: "bh", 0x2e: "m",
  0x2f: "y", 0x30: "r", 0x31: "r", 0x32: "l", 0x33: "l", 0x34: "zh", 0x35: "v",
  0x36: "sh", 0x37: "sh", 0x38: "s", 0x39: "h",
  0x58: "ts", 0x59: "dz", // Telugu ౘ ౙ
};
// Devanagari nukta forms (क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़).
const NUKTA = { k: "q", kh: "kh", g: "gh", j: "z", d: "r", dh: "rh", ph: "f", y: "y" };
const PRECOMPOSED_NUKTA = { 0x58: "q", 0x59: "kh", 0x5a: "gh", 0x5b: "z", 0x5c: "r", 0x5d: "rh", 0x5e: "f", 0x5f: "y" };

const VOWEL = { 0x05: "a", 0x06: "aa", 0x07: "i", 0x08: "ee", 0x09: "u", 0x0a: "oo", 0x0b: "ri", 0x0c: "li", 0x0e: "e", 0x10: "ai", 0x12: "o", 0x14: "au", 0x60: "ree", 0x61: "lee" };
const MATRA = { 0x3e: "aa", 0x3f: "i", 0x40: "ee", 0x41: "u", 0x42: "oo", 0x43: "ri", 0x44: "ree", 0x46: "e", 0x48: "ai", 0x4a: "o", 0x4c: "au", 0x62: "li", 0x63: "lee" };
const LONG_E = { dev: "e", tel: "ē" }, LONG_O = { dev: "o", tel: "ō" };
const LABIAL = new Set(["p", "ph", "b", "bh", "m"]);

function scriptOf(cp) {
  if (cp >= DEV && cp <= 0x097f) return "dev";
  if (cp >= TEL && cp <= 0x0c7f) return "tel";
  return null;
}

/** Romanise one word (a run of Indic letters). */
function word(chars, script, lang) {
  const base = script === "tel" ? TEL : DEV;
  // Tokens: C = consonant sound (incl. nasal / visarga), V = vowel; `inh` marks an
  // inherent "a" that Hindi may leave unspoken.
  const tk = [];
  const C = (s) => tk.push({ t: "C", s });
  const V = (s, inh = false) => tk.push({ t: "V", s, inh });
  for (let i = 0; i < chars.length; i++) {
    const off = chars[i] - base;
    const next = i + 1 < chars.length ? chars[i + 1] - base : -1;
    let c = script === "dev" && PRECOMPOSED_NUKTA[off] ? PRECOMPOSED_NUKTA[off] : CONS[off];
    if (c) {
      let j = i;
      if (next === 0x3c) { c = NUKTA[c] || c; j++; } // nukta
      const after = j + 1 < chars.length ? chars[j + 1] - base : -1;
      C(c);
      if (after === 0x4d) j++; // virama: bare consonant
      else if (MATRA[after] || after === 0x47 || after === 0x4b) {
        V(after === 0x47 ? LONG_E[script] : after === 0x4b ? LONG_O[script] : MATRA[after]);
        j++;
      } else V("a", true);
      i = j;
      continue;
    }
    if (VOWEL[off] || off === 0x0f || off === 0x13) { V(off === 0x0f ? LONG_E[script] : off === 0x13 ? LONG_O[script] : VOWEL[off]); continue; }
    if (off === 0x02 || off === 0x01) { // anusvara / candrabindu
      const n = i + 1 < chars.length ? CONS[chars[i + 1] - base] : null;
      C(n && LABIAL.has(n) ? "m" : !n && script === "tel" ? "m" : "n");
      continue;
    }
    if (off === 0x03) { C("h"); continue; } // visarga
    if (off === 0x50) { V("o"); C("m"); continue; }
    if (off >= 0x66 && off <= 0x6f) { tk.push({ t: "D", s: String(off - 0x66) }); continue; }
    // other marks (length marks, avagraha, ZWJ…) are silent
  }
  if (lang === "hi") dropSchwa(tk);
  return tk.filter((x) => !x.drop).map((x) => x.s).join("");
}

/** Hindi schwa deletion: the final inherent "a" of a longer word (कमल -> kamal) and a
 *  middle one between a vowel-led and a vowel-followed consonant, right to left
 *  (करने -> karne, राजवंशों -> raajvanshon, समझना -> samajhnaa). */
function dropSchwa(tk) {
  const vowels = tk.filter((x) => x.t === "V").length;
  const last = tk.length - 1;
  if (vowels > 1 && tk[last]?.inh && tk[last - 1]?.t === "C") tk[last].drop = true;
  const isV = (k) => tk[k] && tk[k].t === "V" && !tk[k].drop;
  const isC = (k) => tk[k] && tk[k].t === "C";
  for (let k = last - 1; k >= 2; k--) {
    if (!tk[k].inh || tk[k].drop) continue;
    if (isC(k - 1) && isV(k - 2) && isC(k + 1) && isV(k + 2)) tk[k].drop = true;
  }
}

/** Romanise any text; non-Indic characters pass through unchanged, line breaks kept. */
function romanize(text, lang = "hi") {
  const s = String(text || "");
  let res = "";
  let run = [];
  let runScript = null;
  const flush = () => { if (run.length) { res += word(run, runScript, lang); run = []; runScript = null; } };
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (cp === 0x0964 || cp === 0x0965) { flush(); res += "."; continue; } // । ॥
    if (cp === 0x200c || cp === 0x200d) continue;
    const sc = scriptOf(cp);
    if (sc) {
      if (runScript && sc !== runScript) flush();
      runScript = sc; run.push(cp);
    } else { flush(); res += ch; }
  }
  flush();
  // Capitalise the start of each line, like a printed poem.
  return res.replace(/(^|\n)(\s*)([a-zāēīōū])/g, (_m, a, b, c) => a + b + c.toUpperCase());
}

/** How a word SOUNDS, in plain letters: romanised, long vowels folded, so spelling
 *  variants a child can produce (తల్వార / तलवार, typed "talvaar", ఈ vs ఇ) match.
 *  Used to mark typed Hindi / Telugu answers in lessons and Homework. */
function soundKey(text) {
  const t = String(text || "").normalize("NFC");
  const script = /[ఀ-౿]/.test(t) ? "te" : /[ऀ-ॿ]/.test(t) ? "hi" : null;
  const latin = (script ? romanize(t, script) : t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const k = latin.replace(/w/g, "v").replace(/aa/g, "a").replace(/ee|ii/g, "i").replace(/oo|uu/g, "u").replace(/[^a-z0-9]/g, "");
  // The short "a" is the vowel children (and ्) most often leave out or add: ignore it inside a word.
  return k.charAt(0) + k.slice(1).replace(/a/g, "");
}

module.exports = { romanize, soundKey };
