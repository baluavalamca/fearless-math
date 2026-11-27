/**
 * An answer box that lets a child answer in Hindi / Telugu / Sanskrit four ways:
 *  1. abc → अ  type in English letters; each word turns into the script at space / Enter
 *     (a live preview shows what the word will become),
 *  2. 🎤 speak — Sarvam speech-to-text in the answer's language,
 *  3. 📷 write on paper — a photo of the handwritten answer, read by Sarvam Vision,
 *  4. 🔤 letters — tap letters and vowel signs (for young children).
 * Windows' own Hindi / Telugu keyboards keep working too (the box just takes the text).
 */
import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { convertText, latinBefore, TypeLang } from "../../homework/typeIndic";
import { filesToPages } from "../../homework/pages";
import { micSupported, Recorder, startRecording } from "../../voice";
import { LetterPad } from "./LetterPad";

const NAME: Record<string, string> = { hi: "Hindi", te: "Telugu", sa: "Sanskrit", en: "English" };
const SAMPLE: Record<TypeLang, string> = { hi: "namaste → नमस्ते", te: "pustakam → పుస్తకం", sa: "dharma → धर्म" };
const MAX_REC_MS = 28000; // Sarvam's quick speech-to-text takes about 30 seconds per piece

export function LocalAnswer({ lang, bcp, value, onChange, multiline, rows, placeholder, disabled, sarvam, onEnter, compact }: {
  lang: string; bcp: string; value: string; onChange: (v: string) => void;
  multiline?: boolean; rows?: number; placeholder?: string; disabled?: boolean; sarvam: boolean;
  /** Single-line boxes: Enter sends (after converting the last typed word). */
  onEnter?: (v: string) => void;
  /** Hide the photo / letters tools (chat box). */
  compact?: boolean;
}) {
  const indic = lang === "hi" || lang === "te" || lang === "sa";
  const tl = (indic ? lang : "hi") as TypeLang;
  const [phonetic, setPhonetic] = useState(() => { try { return localStorage.getItem("fm_hw_phonetic") !== "0"; } catch { return true; } });
  const [pad, setPad] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [rec, setRec] = useState<Recorder | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => () => { rec?.cancel(); if (timer.current) window.clearTimeout(timer.current); }, [rec]);

  function setPhoneticOn(on: boolean) {
    setPhonetic(on);
    try { localStorage.setItem("fm_hw_phonetic", on ? "1" : "0"); } catch { /* preference only */ }
  }

  /** Put `text` at the caret (or replace a range), writing to the box AT ONCE so keys a fast
   *  typist presses before React re-renders land after the converted word, not inside it. */
  function insert(text: string, replace?: [number, number]) {
    const el = ref.current;
    if (!el) { onChange(valueRef.current + text); return; }
    const v = el.value;
    const start = replace ? replace[0] : el.selectionStart ?? v.length;
    const end = replace ? replace[1] : el.selectionEnd ?? v.length;
    const next = v.slice(0, start) + text + v.slice(end);
    const caret = start + text.length;
    el.value = next;
    el.setSelectionRange(caret, caret);
    if (document.activeElement !== el) el.focus();
    valueRef.current = next;
    onChange(next);
  }
  function append(text: string) {
    const v = ref.current?.value ?? valueRef.current;
    onChange(v + (v && !/\s$/.test(v) ? " " : "") + text.trim());
  }

  function updatePreview(v: string, caret: number) {
    if (!indic || !phonetic) { setPreview(null); return; }
    const r = latinBefore(v, caret);
    setPreview(r ? v.slice(r[0], r[1]) + " → " + convertText(v.slice(r[0], r[1]), tl) : null);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (e.key === "Enter" && !multiline && onEnter) {
      e.preventDefault();
      const el = e.currentTarget;
      let v = el.value;
      const r = indic && phonetic ? latinBefore(v, v.length) : null;
      if (r) { v = v.slice(0, r[0]) + convertText(v.slice(r[0]), tl); onChange(v); }
      setPreview(null);
      onEnter(v);
      return;
    }
    if (!indic || !phonetic) return;
    const k = e.key;
    const boundary = k === " " || k === "Enter" || k === "Tab" || /^[.,;:!?)\]]$/.test(k);
    if (!boundary) return;
    const el = e.currentTarget;
    const caret = el.selectionStart ?? el.value.length;
    const r = latinBefore(el.value, caret);
    if (!r) return;
    const word = el.value.slice(r[0], r[1]);
    // Space / punctuation are kept after the converted word; Enter adds a line only in a long answer.
    const extra = k === " " ? " " : k === "Enter" ? (multiline ? "\n" : "") : k;
    if (k === "Tab") { insert(convertText(word, tl), r); return; } // let focus move on
    e.preventDefault();
    insert(convertText(word, tl) + extra, r);
    setPreview(null);
  }

  /** Leaving the box converts an unfinished last word, so nothing stays in English letters by accident. */
  function onBlur() {
    if (!indic || !phonetic) return;
    const v = ref.current?.value ?? valueRef.current;
    const r = latinBefore(v, v.length);
    if (r) onChange(v.slice(0, r[0]) + convertText(v.slice(r[0]), tl));
    setPreview(null);
  }

  async function toggleRecord() {
    setMsg(null);
    if (rec) {
      if (timer.current) window.clearTimeout(timer.current);
      const r = rec; setRec(null); setBusy("Listening to what you said…");
      try {
        const { base64, mime } = await r.stop();
        const t = await api.hw.transcribe({ audioBase64: base64, mime, language: bcp });
        if (t.ok && t.transcript) append(t.transcript);
        else setMsg(t.error === "no-voice-key" ? "Speaking needs a Sarvam voice key (Parents' Corner → Voice)." : "Couldn't hear that clearly. Try again a little closer to the microphone.");
      } catch { setMsg("Couldn't hear that. Please try again."); }
      finally { setBusy(null); }
      return;
    }
    try {
      const r = await startRecording();
      setRec(r);
      timer.current = window.setTimeout(() => { void toggleRecordRef.current(); }, MAX_REC_MS);
    } catch { setMsg("Couldn't use the microphone. Check that it's plugged in and allowed."); }
  }
  const toggleRecordRef = useRef(toggleRecord);
  toggleRecordRef.current = toggleRecord;

  async function readPhoto(files: File[]) {
    if (!files.length) return;
    setMsg(null); setBusy("Reading your handwriting…");
    try {
      const { pages } = await filesToPages(files.slice(0, 1));
      if (!pages.length) { setMsg("Please choose a photo."); return; }
      const r = await api.hw.readWriting({ imageBase64: pages[0].base64, mime: pages[0].mime, language: lang === "sa" ? "sa-IN" : bcp });
      if (r.ok && r.text) append(r.text);
      else setMsg(r.error === "no-voice-key" ? "Reading handwriting needs a Sarvam key (Parents' Corner → Voice)." : "Couldn't read the writing. Write a little bigger, in dark pen, and take the photo straight.");
    } catch { setMsg("Couldn't read that photo. Please try again."); }
    finally { setBusy(null); }
  }

  const common = {
    ref, value, disabled, lang: indic ? lang : undefined, className: "fm-sh-input",
    placeholder: placeholder + (indic && phonetic ? `  (type in English letters: ${SAMPLE[tl]})` : ""),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      // ".." types the Hindi / Sanskrit full stop (।).
      const v = indic && phonetic && tl !== "te" ? e.target.value.replace(/\.\./g, "।") : e.target.value;
      onChange(v);
      updatePreview(v, e.target.selectionStart ?? v.length);
    },
    onKeyDown, onBlur,
    onKeyUp: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => updatePreview(e.currentTarget.value, e.currentTarget.selectionStart ?? 0),
    spellCheck: !indic,
  };

  return (
    <div className="fm-sh-ans">
      {multiline ? <textarea rows={rows || 3} {...common} /> : <input {...common} />}
      {preview && <div className="fm-sh-preview" lang={lang}>⌨️ {preview} <small>(press space)</small></div>}
      {!disabled && (
        <div className="fm-sh-anstools">
          {indic && (
            <button type="button" className={"fm-sh-tool" + (phonetic ? " on" : "")} onClick={() => setPhoneticOn(!phonetic)}
              title={phonetic ? "Typing English letters turns them into " + NAME[lang] + ". Click to type normally." : "Turn on: type " + NAME[lang] + " with English letters"}>
              abc → {lang === "te" ? "అ" : "अ"}
            </button>
          )}
          {micSupported() && sarvam && (
            <button type="button" className={"fm-sh-tool" + (rec ? " rec" : "")} onClick={toggleRecord} disabled={!!busy && !rec}>
              {rec ? "⏹ Stop" : `🎤 Speak${indic ? " in " + NAME[lang] : ""}`}
            </button>
          )}
          {sarvam && !compact && (
            <button type="button" className="fm-sh-tool" onClick={() => fileRef.current?.click()} disabled={!!busy}>📷 Photo of written answer</button>
          )}
          {indic && !compact && (
            <button type="button" className={"fm-sh-tool" + (pad ? " on" : "")} onClick={() => setPad(!pad)}>🔤 Letters</button>
          )}
          {indic && <button type="button" className="fm-sh-tool ghost" onClick={() => setHelp(!help)} aria-expanded={help}>? How to type</button>}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = Array.from(e.target.files || []); e.target.value = ""; void readPhoto(f); }} />
        </div>
      )}
      {rec && <div className="fm-sh-recording">● Recording… speak your answer, then tap Stop (up to 28 seconds; tap again to add more).</div>}
      {busy && <div className="fm-sh-dim">⏳ {busy}</div>}
      {msg && <div className="fm-sh-err">{msg}</div>}
      {help && indic && <TypingHelp lang={tl} />}
      {pad && indic && !disabled && (
        <LetterPad lang={tl} onKey={(s) => insert(s)} onBack={() => {
          const el = ref.current; const v = el?.value ?? valueRef.current;
          const s = el?.selectionStart ?? v.length, en = el?.selectionEnd ?? v.length;
          if (s !== en) insert("", [s, en]); else if (s > 0) insert("", [s - 1, s]);
        }} />
      )}
    </div>
  );
}

function TypingHelp({ lang }: { lang: TypeLang }) {
  const te = lang === "te";
  const rows: [string, string][] = te
    ? [["a aa i ee u oo", "అ ఆ ఇ ఈ ఉ ఊ"], ["e E ai o O au", "ఎ ఏ ఐ ఒ ఓ ఔ"], ["k kh g gh ch j", "క ఖ గ ఘ చ జ"], ["T D N (hard)", "ట డ ణ"], ["t th d dh n", "త థ ద ధ న"],
       ["p b m y r l v", "ప బ మ య ర ల వ"], ["sh Sh s h L R", "శ ష స హ ళ ఱ"], ["pustakam, amma, nEnu", "పుస్తకం, అమ్మ, నేను"]]
    : [["a aa i ee u oo", "अ आ इ ई उ ऊ"], ["e ai o au Ri", "ए ऐ ओ औ ऋ"], ["k kh g gh ch j", "क ख ग घ च ज"], ["T Th D Dh N (hard)", "ट ठ ड ढ ण"],
       ["t th d dh n", "त थ द ध न"], ["p ph b bh m y r l v", "प फ ब भ म य र ल व"], ["sh Sh s h x R", "श ष स ह क्ष ड़"], ["M ~ ..", "ं ँ ।"],
       ["namaste, laRkee, hindi", "नमस्ते, लड़की, हिंदी"], ["talavaar (type every a)", "तलवार"]];
  return (
    <table className="fm-sh-typehelp">
      <tbody>{rows.map(([a, b]) => <tr key={a}><td><code>{a}</code></td><td lang={lang}>{b}</td></tr>)}</tbody>
    </table>
  );
}
