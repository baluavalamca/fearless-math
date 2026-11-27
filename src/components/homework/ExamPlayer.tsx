import { useEffect, useRef, useState } from "react";
import { api, HwAttempt, HwCatalog, HwExam, HwMark, HwQuestion, HwSet, HwSubject, HwType } from "../../api";
import { SayButton } from "../../homework/voice";
import { examDocument } from "../../homework/pdfDoc";
import { PdfButton } from "./PdfButton";
import { LocalAnswer } from "./LocalAnswer";
import { bigCheer, cheer } from "../../celebrate";
import { AskFocus } from "./AskRobo";

/**
 * Take a test like a paper: answer everything (in the chapter's language — typed in English
 * letters, spoken, photographed from paper, or tapped), then "Check my answers".
 * Fill-in and multiple choice are marked automatically (spelling that sounds right counts).
 * Short / long answers are marked by Robo against the model answer, with one line of
 * feedback; the child can change Robo's mark (Got it / Partly / Not yet). No red crosses.
 *
 * Every checked attempt is saved in full (answers, marks, feedback) and re-saved when the
 * child changes a mark. With `review`, a past attempt is shown read-only.
 */
export function ExamPlayer({ set, subject, cat, exam, onExit, review, onAsk, onRunning }: {
  set: HwSet; subject: HwSubject; cat: HwCatalog; exam: HwExam; onExit: () => void; review?: HwAttempt;
  onAsk?: (f: AskFocus) => void; onRunning?: (running: boolean) => void;
}) {
  const [given, setGiven] = useState<Record<string, string>>(() => review?.answers || {});
  const [checked, setChecked] = useState(!!review);
  const [checking, setChecking] = useState(false);
  const [marks, setMarks] = useState<Record<string, HwMark>>(() => review?.marks || {});
  const [savedAt, setSavedAt] = useState<string | null>(review ? review.at : null);
  const [note, setNote] = useState<string | null>(null);
  const attemptId = useRef<string>(review?.id || crypto.randomUUID());
  const cheered = useRef(!!review);
  const readOnly = !!review;
  const qLang = exam.questionLang;
  const qBcp = cat.langs[qLang]?.bcp || "en-IN";
  // Answers are written in the language of the questions (Sanskrit is spoken / read as hi-IN).
  const ansBcp = qLang === "te" ? "te-IN" : qLang === "en" ? "en-IN" : "hi-IN";
  const totalMarks = exam.questions.reduce((n, q) => n + q.marks, 0);
  const allMarked = exam.questions.every((q) => marks[q.id] !== undefined);
  const score = exam.questions.reduce((n, q) => n + (marks[q.id]?.score ?? 0), 0);
  const pct = totalMarks ? Math.round((score / totalMarks) * 100) : 0;

  async function save(m: Record<string, HwMark>) {
    const r = await api.hw.saveAttempt({ id: set.id, examId: exam.id, attempt: { id: attemptId.current, answers: given, marks: m } });
    if (r.ok) setSavedAt(new Date().toISOString());
  }

  async function check() {
    setChecking(true); setNote(null);
    const m: Record<string, HwMark> = {};
    for (const q of exam.questions) {
      if (q.type === "mcq") m[q.id] = { score: given[q.id] === q.answer ? q.marks : 0, by: "auto" };
      if (q.type === "fill") m[q.id] = { score: (await api.hw.checkFill({ given: given[q.id] || "", expected: q.answer })) ? q.marks : 0, by: "auto" };
    }
    // Written answers: blank = 0; the rest marked by Robo when the AI helper is on.
    const written = exam.questions.filter((q) => q.type === "short" || q.type === "long");
    written.filter((q) => !(given[q.id] || "").trim()).forEach((q) => { m[q.id] = { score: 0, by: "robo", feedback: "No answer yet. Read the model answer below." }; });
    const toMark = written.filter((q) => (given[q.id] || "").trim());
    if (toMark.length && cat.ai) {
      const r = await api.hw.markWritten({ id: set.id, items: toMark.map((q) => ({ q: q.q, answer: q.answer, marks: q.marks, given: given[q.id] })) });
      if (r.ok && r.marks) r.marks.forEach((x, i) => { if (x) m[toMark[i].id] = { score: x.score, feedback: x.feedback, by: "robo" }; });
      if (!r.ok || !r.marks || r.marks.some((x) => !x)) setNote("Robo couldn't mark every written answer. Compare those with the model answer and mark them yourself.");
    } else if (toMark.length) {
      setNote("Compare your written answers with the model answers and mark them yourself.");
    }
    setMarks(m);
    setChecked(true); setChecking(false);
    await save(m);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** The child changes a mark: keep Robo's feedback, re-save the same attempt. */
  function setMine(q: HwQuestion, v: number) {
    const m = { ...marks, [q.id]: { score: v, by: "me" as const, feedback: marks[q.id]?.feedback } };
    setMarks(m);
    void save(m);
  }

  // While the test is being answered, Ask Robo is hidden (no help with answers).
  useEffect(() => { onRunning?.(!checked); return () => onRunning?.(false); }, [checked]);

  useEffect(() => {
    if (!checked || !allMarked || cheered.current) return;
    cheered.current = true;
    if (pct >= 80) bigCheer(); else if (pct >= 50) cheer();
  }, [checked, allMarked, pct]);

  let lastType: HwType | null = null;
  let n = 0;
  const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  return (
    <div className="fm-sh-player">
      <div className="fm-sh-row between">
        <button className="fm-secondary" onClick={onExit}>← Back to tests</button>
        <span className="fm-sh-meta">{readOnly ? `Attempt of ${when(review!.at)} · ` : ""}{exam.questions.length} questions · {totalMarks} marks</span>
        <PdfButton label="Download PDF" fileName={`${set.title} - test`} build={() => examDocument(set, subject, exam, cat.typeLabel, checked)} />
      </div>

      {checked && (
        <div className="fm-sh-score saved">
          <b>{allMarked ? `${score} / ${totalMarks}` : `${score} / ${totalMarks} so far`}</b>
          <span>
            {!allMarked
              ? "Compare your written answers with the model answers and mark them: Got it, Partly or Not yet."
              : pct >= 80 ? "Superstar! You really know this chapter. 🌟" : pct >= 50 ? "Good work! Read the notes for the ones you missed and try again. 💪" : "Every try makes you stronger. Read the notes once more and try again. 🌱"}
          </span>
          {savedAt && <span className="fm-sh-dim">{readOnly ? "📜 From your history" : "✓ Saved in your history"}</span>}
        </div>
      )}
      {note && !readOnly && <div className="fm-sh-note">{note}</div>}

      {exam.questions.map((q: HwQuestion) => {
        const head = q.type !== lastType ? (
          <h2 className="fm-sh-part">
            {cat.typeLabel[q.type]} <small>{q.marks} mark{q.marks > 1 ? "s" : ""} each</small>
          </h2>
        ) : null;
        lastType = q.type;
        n++;
        const num = n; // fixed per question (the click handler runs after the loop)
        const mk = marks[q.id];
        const ok = !!mk && mk.score >= q.marks;
        const objective = q.type === "mcq" || q.type === "fill";
        const setAns = (v: string) => setGiven((g) => ({ ...g, [q.id]: v }));
        return (
          <div key={q.id}>
            {head}
            <div className={"fm-sh-q" + (checked && objective && mk ? (ok ? " good" : " again") : "")}>
              <div className="fm-sh-q-top">
                <span className="fm-sh-q-n">{num}</span>
                <p className="fm-sh-q-text" lang={qLang}>{q.q}</p>
                <SayButton text={q.q + (q.options ? ". " + q.options.join(". ") : "")} bcp={qBcp} small />
              </div>

              {q.type === "mcq" && q.options && (
                <div className="fm-sh-opts">
                  {q.options.map((o, i) => {
                    const picked = given[q.id] === o;
                    const cls = checked ? (o === q.answer ? " right" : picked ? " picked-wrong" : "") : picked ? " picked" : "";
                    return (
                      <button key={i} className={"fm-sh-opt" + cls} disabled={checked} lang={qLang} onClick={() => setAns(o)}>
                        <span>{"abcd"[i]}</span> {o}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.type === "fill" && (
                <LocalAnswer lang={qLang} bcp={ansBcp} value={given[q.id] || ""} onChange={setAns} disabled={checked}
                  placeholder="The missing word" sarvam={cat.sarvam} />
              )}
              {(q.type === "short" || q.type === "long") && (
                <LocalAnswer lang={qLang} bcp={ansBcp} value={given[q.id] || ""} onChange={setAns} disabled={checked}
                  multiline rows={q.type === "long" ? 6 : 3} sarvam={cat.sarvam}
                  placeholder={q.type === "long" ? "Write your answer in a few sentences" : "Write 2–3 sentences"} />
              )}

              {checked && (
                <div className="fm-sh-answer">
                  {onAsk && (
                    <button className="fm-sh-asklink small askq" onClick={() => onAsk({
                      kind: "question", label: `Test question ${num}`,
                      text: `Question (${cat.typeLabel[q.type]}, ${q.marks} mark${q.marks > 1 ? "s" : ""}): ${q.q}${q.options ? "\nOptions: " + q.options.join(" / ") : ""}\nCorrect / model answer: ${q.answer}\nThe child answered: ${given[q.id] || "(nothing)"}${mk ? `\nMark: ${mk.score}/${q.marks}${mk.feedback ? " — " + mk.feedback : ""}` : ""}`,
                    })}>🤖 Ask Robo why</button>
                  )}
                  {objective && (
                    <p>{ok ? "✅ Correct!" : "🔎 Let's look again — the answer is:"} {!ok && <b lang={qLang}>{q.answer}</b>}</p>
                  )}
                  {!objective && (
                    <>
                      {mk && (
                        <p className="fm-sh-robomark">
                          <b>{mk.by === "robo" ? "🤖 Robo's mark" : "🙋 Your mark"}: {mk.score} / {q.marks}</b>
                          {mk.feedback && <span> — {mk.feedback}</span>}
                        </p>
                      )}
                      <p className="fm-sh-lab">Model answer <SayButton text={q.answer} bcp={qBcp} small /></p>
                      <p lang={qLang} className="fm-sh-model">{q.answer}</p>
                      {!readOnly && (
                        <div className="fm-sh-chips">
                          {([[1, "🌟 Got it"], [0.5, "🙂 Partly"], [0, "🌱 Not yet"]] as [number, string][]).map(([f, l]) => {
                            const v = Math.round(q.marks * f * 2) / 2;
                            const on = mk?.by === "me" && mk.score === v;
                            return <button key={l} className={"fm-chip" + (on ? " on" : "")} onClick={() => setMine(q, v)}>{l}</button>;
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {!checked && (
        <div className="fm-sh-row">
          <button className="fm-primary" onClick={check} disabled={checking}>{checking ? "Robo is marking…" : "✅ Check my answers"}</button>
        </div>
      )}
    </div>
  );
}
