import { TypeLang } from "../../homework/typeIndic";

/** Tap-to-type letters for young children: vowels, consonants and vowel signs (shown on ◌). */
const BASE: Record<TypeLang, number> = { hi: 0x0900, sa: 0x0900, te: 0x0c00 };
const VOWELS: Record<TypeLang, number[]> = {
  hi: [0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0f, 0x10, 0x13, 0x14],
  sa: [0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0f, 0x10, 0x13, 0x14],
  te: [0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0e, 0x0f, 0x10, 0x12, 0x13, 0x14],
};
const CONS = [0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23,
  0x24, 0x25, 0x26, 0x27, 0x28, 0x2a, 0x2b, 0x2c, 0x2d, 0x2e, 0x2f, 0x30, 0x32, 0x35, 0x36, 0x37, 0x38, 0x39];
const SIGNS: Record<TypeLang, number[]> = {
  hi: [0x3e, 0x3f, 0x40, 0x41, 0x42, 0x43, 0x47, 0x48, 0x4b, 0x4c, 0x02, 0x01, 0x03, 0x4d],
  sa: [0x3e, 0x3f, 0x40, 0x41, 0x42, 0x43, 0x47, 0x48, 0x4b, 0x4c, 0x02, 0x03, 0x4d],
  te: [0x3e, 0x3f, 0x40, 0x41, 0x42, 0x43, 0x46, 0x47, 0x48, 0x4a, 0x4b, 0x4c, 0x02, 0x03, 0x4d],
};
const EXTRA: Record<TypeLang, string[]> = { hi: ["क्ष", "त्र", "ज्ञ", "ड़", "ढ़", "।"], sa: ["क्ष", "त्र", "ज्ञ", "।"], te: ["క్ష", "ళ", "ఱ"] };

export function LetterPad({ lang, onKey, onBack }: { lang: TypeLang; onKey: (s: string) => void; onBack: () => void }) {
  const b = BASE[lang];
  const c = (off: number) => String.fromCharCode(b + off);
  const key = (s: string, label?: string, cls = "") => (
    <button key={s + cls} type="button" className={"fm-sh-key " + cls} lang={lang}
      onMouseDown={(e) => e.preventDefault() /* keep the caret in the answer box */}
      onClick={() => onKey(s)}>{label ?? s}</button>
  );
  return (
    <div className="fm-sh-pad" role="group" aria-label="Letters">
      <div className="fm-sh-pad-row">{VOWELS[lang].map((o) => key(c(o)))}</div>
      <div className="fm-sh-pad-row">{CONS.map((o) => key(c(o)))}{lang === "te" && key(c(0x33))}{EXTRA[lang].map((s) => key(s))}</div>
      <div className="fm-sh-pad-row">
        {SIGNS[lang].map((o) => key(c(o), "◌" + c(o), "sign"))}
        {key(" ", "space", "wide")}
        <button type="button" className="fm-sh-key wide" onMouseDown={(e) => e.preventDefault()} onClick={onBack} aria-label="Delete">⌫</button>
      </div>
    </div>
  );
}
