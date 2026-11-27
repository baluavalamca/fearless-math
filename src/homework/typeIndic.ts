/**
 * Type in English letters, get Hindi / Sanskrit (Devanagari) or Telugu — like a phonetic
 * keyboard, offline and rule-based. ("ng" is typed as n + g: phirangee -> फिरंगी.) It is the reverse of electron/translit.js, so what
 * the notes show as "Say it" can be typed back:
 *
 *   vowels   a aa/A i ii/ee/I u uu/oo/U e E ai o O au Ri
 *   letters  k kh g gh ng ch chh j jh ny  T Th D Dh N (hard t/d/n)  t th d dh n
 *            p ph/f b bh m y r l L v/w sh/S Sh s h   R = ड़ (Telugu ఱ)   x = क्ष   z q f = ज़ क़ फ़
 *   marks    M = ं (nasal dot)   H = ः   ~ = ँ (Hindi)   .  = ।  (Hindi full stop: "..")
 *
 * Telugu: "e"/"o" are short ఎ/ఒ and "E"/"O" (or ee? no: ee is ఈ) long ఏ/ఓ; a word that ends
 * in a consonant gets ్ (pustakam -> పుస్తకం uses ం for a final m). Hindi: a final consonant
 * keeps its silent "a" (kamal -> कमल), n/m before a consonant become ं (hindi -> हिंदी).
 * Like every phonetic keyboard, a Hindi word whose middle "a" is silent is typed with
 * it: "talavaar" -> तलवार ("talvaar" gives तल्वार; marking treats both the same).
 */
export type TypeLang = "hi" | "te" | "sa";

const BASE: Record<TypeLang, number> = { hi: 0x0900, sa: 0x0900, te: 0x0c00 };

// Longest first, so "chh" wins over "ch" and "c".
const CONS: [string, number][] = [
  ["chh", 0x1b], ["Shh", 0x37],
  ["kh", 0x16], ["gh", 0x18], ["ch", 0x1a], ["jh", 0x1d], ["ny", 0x1e],
  ["Th", 0x20], ["Dh", 0x22], ["th", 0x25], ["dh", 0x27], ["ph", 0x2b], ["bh", 0x2d],
  ["sh", 0x36], ["Sh", 0x37],
  ["k", 0x15], ["g", 0x17], ["c", 0x1a], ["j", 0x1c], ["T", 0x1f], ["D", 0x21], ["N", 0x23],
  ["t", 0x24], ["d", 0x26], ["n", 0x28], ["p", 0x2a], ["b", 0x2c], ["m", 0x2e],
  ["S", 0x36], ["R", -2],
  ["y", 0x2f], ["r", 0x30], ["l", 0x32], ["L", 0x33], ["v", 0x35], ["w", 0x35],
  ["s", 0x38], ["h", 0x39], ["f", 0x2b], ["z", 0x1c], ["q", 0x15], ["x", -1],
];
// [latin, independent vowel offset, vowel-sign offset (0 = inherent a)]
type V = [string, number, number];
const VOW_COMMON: V[] = [
  ["aa", 0x06, 0x3e], ["ii", 0x08, 0x40], ["ee", 0x08, 0x40], ["uu", 0x0a, 0x42], ["oo", 0x0a, 0x42],
  ["ai", 0x10, 0x48], ["au", 0x14, 0x4c], ["Ri", 0x0b, 0x43],
  ["A", 0x06, 0x3e], ["I", 0x08, 0x40], ["U", 0x0a, 0x42], ["E", 0x0f, 0x47], ["O", 0x13, 0x4b],
  ["a", 0x05, 0], ["i", 0x07, 0x3f], ["u", 0x09, 0x41],
];
const VOW_E_O: Record<TypeLang, V[]> = {
  hi: [["e", 0x0f, 0x47], ["o", 0x13, 0x4b]],
  sa: [["e", 0x0f, 0x47], ["o", 0x13, 0x4b]],
  te: [["e", 0x0e, 0x46], ["o", 0x12, 0x4a]],
};
const NUKTA_HI: Record<string, boolean> = { z: true, q: true, f: true };
const NO_ANUSVARA_BEFORE = new Set(["y", "r", "l", "L", "v", "w", "h", "n", "m"]);

function match<T extends [string, ...unknown[]]>(list: T[], s: string, i: number): T | null {
  for (const e of list) if (s.startsWith(e[0], i)) return e;
  return null;
}

/** Convert one run of Latin letters (a word) to the script. */
export function toScript(word: string, lang: TypeLang): string {
  const base = BASE[lang];
  const ch = (off: number) => String.fromCharCode(base + off);
  const VIRAMA = ch(0x4d);
  const vowels = [...VOW_COMMON.slice(0, 13), ...VOW_E_O[lang], ...VOW_COMMON.slice(13)];
  let out = "";
  let pending = false; // last thing written is a consonant still waiting for its vowel
  let lastWasR = false;
  let i = 0;
  while (i < word.length) {
    // nasal / visarga marks
    const c0 = word[i];
    if (c0 === "M") { out += ch(0x02); pending = false; i++; continue; }
    if (c0 === "H") { out += ch(0x03); pending = false; i++; continue; }
    if (c0 === "~" && lang !== "te") { out += ch(0x01); pending = false; i++; continue; }

    const v = match(vowels, word, i);
    if (v) {
      if (pending) { if (v[2]) out += ch(v[2]); }
      else out += ch(v[1]);
      pending = false;
      i += v[0].length;
      continue;
    }
    const c = match(CONS, word, i);
    if (c) {
      const [lat, off] = c;
      const nextAt = i + lat.length;
      // n / m before another consonant: Hindi / Sanskrit / Telugu nasal dot (हिंदी, అందం)
      if ((lat === "n" || lat === "m") && !pending) {
        const nc = match(CONS, word, nextAt);
        if (nc && !NO_ANUSVARA_BEFORE.has(nc[0]) && !match(vowels, word, nextAt)) {
          out += ch(0x02); i = nextAt; continue;
        }
      }
      // Telugu word-final m after a vowel: ం (pustakam -> పుస్తకం)
      if (lang === "te" && lat === "m" && !pending && nextAt === word.length && out) {
        out += ch(0x02); i = nextAt; continue;
      }
      // ड़ never joins the next letter in Hindi (laRkee -> लड़की, not लड़्की).
      if (pending && !(lastWasR && lang !== "te")) out += VIRAMA;
      lastWasR = off === -2;
      if (off === -1) out += ch(0x15) + VIRAMA + ch(0x37); // x = क्ष
      else if (off === -2) out += lang === "te" ? ch(0x31) : ch(0x21) + ch(0x3c); // R = ड़ / ఱ
      else {
        out += ch(off);
        if (lang !== "te" && NUKTA_HI[lat]) out += ch(0x3c);
      }
      pending = true;
      i = nextAt;
      continue;
    }
    out += word[i]; pending = false; i++;
  }
  // Telugu words do not end on a bare consonant: show the ్.
  if (pending && lang === "te") out += VIRAMA;
  // Hindi: a word-final short "i" is almost always ई when typed (hindi -> हिंदी, ki -> की).
  if (lang === "hi" && out.endsWith(ch(0x3f)) && word.endsWith("i") && !word.endsWith("ii")) out = out.slice(0, -1) + ch(0x40);
  return out;
}

/** Everyday Hindi words children type "as they sound", which no letter rule gets right. */
const HI_WORDS: Record<string, string> = {
  mein: "में", me: "में", main: "मैं", hain: "हैं", hai: "है", nahin: "नहीं", nahi: "नहीं", nahee: "नहीं",
  kyon: "क्यों", kyun: "क्यों", kyu: "क्यों", yah: "यह", vah: "वह", wah: "वह", unhen: "उन्हें", unhein: "उन्हें",
  hum: "हम", tum: "तुम", aap: "आप", kaun: "कौन", ki: "की", ke: "के", ka: "का", ko: "को", se: "से",
};

const WORD = /[A-Za-z~]+/g;

/** Convert every Latin word in `text`; "..", "|" -> । in Hindi / Sanskrit. */
export function convertText(text: string, lang: TypeLang): string {
  let t = text.replace(WORD, (w) => (lang === "hi" && HI_WORDS[w.toLowerCase()]) || toScript(w, lang));
  if (lang !== "te") t = t.replace(/\.\.|\|/g, "।");
  return t;
}

/** The Latin word right before the caret, if any: [start, end]. */
export function latinBefore(text: string, caret: number): [number, number] | null {
  let s = caret;
  while (s > 0 && /[A-Za-z~]/.test(text[s - 1])) s--;
  return s < caret ? [s, caret] : null;
}
