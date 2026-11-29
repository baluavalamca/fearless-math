/**
 * Study kit for any lesson: 📖 Hard words (meaning in English · తెలుగు · हिंदी, similar and opposite
 * words, voice) and 📝 Test paper (fill-in, MCQ, short and long answers, CBSE marks; marked here and
 * by Robo; download or print the paper, with or without answers). Robo's versions need the AI tutor;
 * the lesson's own words and an offline paper always work.
 */
import { useEffect, useState } from "react";
import { api, Concept, HwType, KitAttempt, KitPaper, KitQuestion, KitResult, KitWord } from "../api";
import { HardWord } from "./homework/HardWord";
import { LocalAnswer } from "./homework/LocalAnswer";
import { PdfButton } from "./homework/PdfButton";
import { SayButton } from "../homework/voice";
import { examDocument } from "../homework/pdfDoc";
import { emojiKey } from "./ObjectIcon";
import { offlinePaper } from "../flow/offlinePaper";
import SUBJECTS from "../../schema/subjects.json";
import "../homework/homework.css";

const TYPE_LABEL: Record<HwType, string> = { fill: "Fill in the blanks", mcq: "Multiple choice (MCQ)", short: "Short answer (SAQ)", long: "Long answer (LAQ)" };
const BCP: Record<string, string> = { en: "en-IN", te: "te-IN", hi: "hi-IN" };
const LANG_NAME: Record<string, string> = { en: "English", te: "తెలుగు", hi: "हिंदी" };
type Any = Record<string, any>;

const langOf = (c: Concept) => {
  const l = (SUBJECTS as Any)[c.subject || "maths"]?.lang;
  return l === "te" || l === "hi" ? l : "en";
};
const clsOf = (c: Concept) => (c.grade <= 0 ? ((c as Any).cls || "PP1") : String(c.grade <= 8 ? c.grade : c.grade + 1));
const subjectName = (c: Concept) => (((SUBJECTS as Any)[c.subject || "maths"]?.name as string) || "Mathematics").split(" · ")[0];

/** The lesson's own key words (offline): word cards, key words and maths vocabulary. */
function lessonWords(c: Concept): KitWord[] {
  const out: KitWord[] = [];
  for (const s of (c.steps || []) as Any[]) {
    const items: Any[] = s.kind === "cards" ? s.items || [] : s.kind === "keywords" ? s.words || [] : [];
    for (const w of items) if (w.en) out.push({ word: w.en, pronunciation: "", meaning: w.note || "", similar: [], opposite: [], emoji: w.emoji, meanings: { en: w.note || w.en, te: w.te, hi: w.hi } });
  }
  for (const v of ((c as Any).vocabulary || []) as Any[]) if (v.term) out.push({ word: v.term, pronunciation: "", meaning: v.meaning || "", similar: [], opposite: [] });
  return out.slice(0, 16);
}

export function StudyKitButtons({ concept }: { concept: Concept }) {
  const [open, setOpen] = useState<"words" | "paper" | null>(null);
  return (
    <>
      <button className="fl-kit-btn" onClick={() => setOpen("words")}>📖 Hard words</button>
      <button className="fl-kit-btn" onClick={() => setOpen("paper")}>📝 Test paper</button>
      {open && <StudyKit concept={concept} tab={open} onTab={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}

function StudyKit({ concept, tab, onTab, onClose }: { concept: Concept; tab: "words" | "paper"; onTab: (t: "words" | "paper") => void; onClose: () => void }) {
  const [kit, setKit] = useState<Awaited<ReturnType<typeof api.kit.get>> | null>(null);
  useEffect(() => { api.kit.get({ conceptId: concept.id }).then(setKit).catch(() => setKit({ hardWords: null, paper: null, attempts: [], aiOn: false })); }, [concept.id]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fl-kit-overlay" role="dialog" aria-label="Study kit" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fl-kit">
        <header className="fl-kit-head">
          <nav className="fl-kit-tabs">
            <button className={tab === "words" ? "on" : ""} onClick={() => onTab("words")}>📖 Hard words</button>
            <button className={tab === "paper" ? "on" : ""} onClick={() => onTab("paper")}>📝 Test paper</button>
          </nav>
          <b className="fl-kit-title">{concept.name}</b>
          <button className="fl-kit-close" onClick={onClose} aria-label="Close">✕</button>
        </header>
        {!kit ? <p className="fl-kit-note">Loading…</p>
          : tab === "words" ? <WordsTab concept={concept} kit={kit} onKit={setKit} />
          : <PaperTab concept={concept} kit={kit} onKit={setKit} />}
      </div>
    </div>
  );
}

type Kit = Awaited<ReturnType<typeof api.kit.get>>;

function WordsTab({ concept, kit, onKit }: { concept: Concept; kit: Kit; onKit: (k: Kit) => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const L = langOf(concept);
  const words = kit.hardWords?.words || [];
  const own = lessonWords(concept);
  async function make() {
    setBusy(true); setNote(null);
    const r = await api.kit.hardWords({ conceptId: concept.id }).catch(() => ({ ok: false, reason: "error" } as { ok: boolean; reason?: string; words?: KitWord[] }));
    setBusy(false);
    if (r.ok && r.words) onKit({ ...kit, hardWords: { words: r.words, at: new Date().toISOString() } });
    else setNote(r.reason === "disabled" ? "Robo's hard words need the AI tutor. A grown-up can switch it on in Parents' Corner → AI Tutor. The lesson's key words are below." : "Robo couldn't find the hard words just now. Please try again.");
  }
  const meaningRow = (w: KitWord) => {
    const m = w.meanings || {};
    const rows = (["te", "hi"] as const).filter((k) => k !== L && m[k]);
    if (!rows.length) return null;
    return (
      <div className="fl-kit-meanings">
        {rows.map((k) => <span key={k} lang={k}>{LANG_NAME[k]}: <b>{m[k]}</b> <SayButton text={m[k]!} bcp={BCP[k]} small /></span>)}
      </div>
    );
  };
  return (
    <div className="fl-kit-body">
      <p className="fl-kit-note">The hard words of this lesson: meaning{L === "en" ? " in English, తెలుగు and हिंदी" : ` in English and ${LANG_NAME[L]}`}, <b>≈ similar words</b> and <b>↔ opposite words</b>. Tap 🔊 or a word to hear it.</p>
      <div className="fl-kit-actions">
        <button className="fm-primary" onClick={make} disabled={busy}>{busy ? "✍️ Robo is choosing words…" : words.length ? "✨ Ask Robo again" : "✨ Find the hard words"}</button>
        {note && <span className="fl-ncert-note">{note}</span>}
      </div>
      {words.length > 0 && (
        <ul className="fl-kit-words" role="list">
          {words.map((w, i) => (
            <div key={i} className="fl-kit-word">
              <HardWord w={{ ...w, pic: w.emoji ? emojiKey(w.emoji) : undefined }} bcp={BCP[L]} htmlLang={L} langName={LANG_NAME[L]} indic={L !== "en"} />
              {meaningRow(w)}
            </div>
          ))}
        </ul>
      )}
      {!words.length && own.length > 0 && (
        <>
          <h3 className="fl-kit-sub">The lesson's key words</h3>
          <ul className="fl-kit-words" role="list">
            {own.map((w, i) => (
              <div key={i} className="fl-kit-word">
                <HardWord w={{ ...w, pic: w.emoji ? emojiKey(w.emoji) : undefined }} bcp="en-IN" htmlLang="en" langName="English" indic={false} />
                {meaningRow(w)}
              </div>
            ))}
          </ul>
        </>
      )}
      {kit.hardWords && <p className="fl-kit-small">Robo chose these words; a second strict check removed any similar or opposite word that was not a true match.</p>}
    </div>
  );
}

function PaperTab({ concept, kit, onKit }: { concept: Concept; kit: Kit; onKit: (k: Kit) => void }) {
  const L = langOf(concept);
  const [paper, setPaper] = useState<KitPaper | null>(kit.paper);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, KitResult> | null>(null);
  const [marking, setMarking] = useState(false);
  const qs = paper?.questions || [];
  const total = qs.reduce((n, q) => n + q.marks, 0);
  const got = results ? qs.reduce((n, q) => n + (results[q.id]?.score ?? 0), 0) : 0;
  const pending = results ? qs.filter((q) => results[q.id]?.score === null).length : 0;

  function reset(p: KitPaper) { setPaper(p); setAnswers({}); setResults(null); }
  async function robo() {
    setBusy(true); setNote(null);
    const r = await api.kit.paper({ conceptId: concept.id }).catch(() => ({ ok: false, reason: "error" } as { ok: boolean; reason?: string; paper?: KitPaper }));
    setBusy(false);
    if (r.ok && r.paper) { reset(r.paper); onKit({ ...kit, paper: r.paper }); }
    else setNote(r.reason === "disabled" ? "Robo's papers need the AI tutor (Parents' Corner → AI Tutor). The quick paper works offline." : "Robo couldn't set a paper just now. Try the quick paper, or again in a moment.");
  }
  function quick() { reset({ questions: offlinePaper(concept), at: new Date().toISOString(), source: "lesson" }); }
  async function check() {
    setMarking(true);
    const r = await api.kit.mark({ conceptId: concept.id, questions: qs, answers }).catch(() => null);
    setMarking(false);
    if (!r) return;
    const map = Object.fromEntries(r.results.map((x) => [x.id, x]));
    setResults(map);
    if (!r.results.some((x) => x.score === null)) save(map);
  }
  function selfMark(id: string, score: number) {
    const map = { ...(results || {}), [id]: { ...(results || {})[id], id, score } };
    setResults(map);
    if (!qs.some((q) => map[q.id]?.score === null || map[q.id]?.score === undefined)) save(map);
  }
  function save(map: Record<string, KitResult>) {
    const score = qs.reduce((n, q) => n + (map[q.id]?.score ?? 0), 0);
    const attempt: Omit<KitAttempt, "at"> = { source: paper?.source || "lesson", score, total };
    api.kit.saveAttempt({ conceptId: concept.id, attempt }).catch(() => undefined);
  }
  const docOf = (withAnswers: boolean) => examDocument(
    { title: concept.name, cls: clsOf(concept) } as never, { name: subjectName(concept) } as never,
    { questions: qs.map((q) => ({ ...q, page: null })) } as never, TYPE_LABEL, withAnswers);

  if (!paper) {
    return (
      <div className="fl-kit-body">
        <p className="fl-kit-note">A practice paper like a CBSE test: <b>fill in the blanks</b> and <b>MCQ</b> (1 mark), <b>short answers</b> (3 marks) and <b>long answers</b> (5 marks). Answer here, or download / print it.</p>
        <div className="fl-kit-actions">
          <button className="fm-primary" onClick={robo} disabled={busy}>{busy ? "✍️ Robo is setting the paper…" : "✨ Robo's paper"}</button>
          <button className="fm-secondary" onClick={quick}>📄 Quick paper from the lesson</button>
          {note && <span className="fl-ncert-note">{note}</span>}
        </div>
        {kit.attempts.length > 0 && <p className="fl-kit-small">Past tries: {kit.attempts.map((a) => `${a.score}/${a.total}`).join(" · ")}</p>}
      </div>
    );
  }
  let n = 0;
  let last: string | null = null;
  return (
    <div className="fl-kit-body">
      <div className="fl-kit-paperhead">
        <span>{subjectName(concept)} · {/^PP/.test(clsOf(concept)) ? clsOf(concept) : "Class " + clsOf(concept)}</span>
        <span>Maximum marks: <b>{total}</b></span>
        <span>{paper.source === "robo" ? "✨ Robo's paper" : "📄 Quick paper"}</span>
      </div>
      <div className="fl-kit-actions">
        <PdfButton label="Question paper (PDF)" fileName={`${concept.name} - test`} build={() => docOf(false)} />
        <PdfButton label="With answers (PDF)" fileName={`${concept.name} - test with answers`} build={() => docOf(true)} />
        <button className="fm-secondary" onClick={() => api.printPdf({ html: docOf(false) })}>🖨️ Print paper</button>
        <button className="fm-secondary" onClick={() => setPaper(null)}>↺ Another paper</button>
      </div>
      {qs.map((q) => {
        n++;
        const head = q.type !== last ? <h3 className="fl-kit-sec">{TYPE_LABEL[q.type]} <small>({q.marks} mark{q.marks > 1 ? "s" : ""} each)</small></h3> : null;
        last = q.type;
        const r = results?.[q.id];
        return (
          <div key={q.id}>
            {head}
            <div className={"fl-kit-q" + (r ? (r.score === q.marks ? " right" : r.score === null ? "" : r.score > 0 ? " part" : " wrong") : "")}>
              <div className="fl-kit-qtop"><b>{n}.</b> <span>{q.q}</span> <SayButton text={q.q} bcp={BCP[L]} small /> <span className="fl-kit-mk">[{q.marks}]</span></div>
              {q.type === "mcq" && (
                <div className="fl-kit-opts">
                  {(q.options || []).map((o, i) => (
                    <label key={i} className={answers[q.id] === o ? "on" : ""}>
                      <input type="radio" name={q.id} disabled={!!results} checked={answers[q.id] === o} onChange={() => setAnswers({ ...answers, [q.id]: o })} />
                      ({"abcd"[i]}) {o}
                    </label>
                  ))}
                </div>
              )}
              {q.type !== "mcq" && (L === "en"
                ? (q.type === "fill"
                  ? <input className="fl-kit-input" disabled={!!results} value={answers[q.id] || ""} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} placeholder="Your answer" />
                  : <textarea className="fl-kit-input" disabled={!!results} rows={q.type === "long" ? 6 : 3} value={answers[q.id] || ""} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} placeholder="Write your answer" />)
                : <LocalAnswer lang={L} bcp={BCP[L]} sarvam={false} disabled={!!results} multiline={q.type !== "fill"} rows={q.type === "long" ? 6 : 3}
                    value={answers[q.id] || ""} onChange={(v) => setAnswers({ ...answers, [q.id]: v })} placeholder="Type in English letters or the script" />)}
              {r && (
                <div className="fl-kit-result">
                  {r.score !== null && <b>{r.score} / {q.marks}</b>}
                  {r.feedback && <span> · {r.feedback}</span>}
                  <div className="fl-kit-model"><span>Model answer:</span> {q.answer}</div>
                  {r.score === null && (
                    <div className="fl-kit-self">Mark yourself against the model answer:
                      {[q.marks, q.marks / 2, 0].map((s) => <button key={s} className="fm-secondary" onClick={() => selfMark(q.id, s)}>{s === q.marks ? `✅ ${s}` : s === 0 ? "❌ 0" : `½ ${s}`}</button>)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
      {!results
        ? <div className="fl-kit-actions"><button className="fm-primary" onClick={check} disabled={marking}>{marking ? "Marking…" : "✅ Check my answers"}</button></div>
        : <div className="fl-kit-score">🎯 {got} / {total}{pending ? ` · ${pending} answer${pending > 1 ? "s" : ""} to mark yourself` : ""}</div>}
    </div>
  );
}
