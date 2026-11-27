import { useState } from "react";
import { api, HwCatalog, HwExam, HwQuestion, HwSet, HwSubject, HwType } from "../../api";
import { SayButton } from "../../homework/voice";
import { examDocument } from "../../homework/pdfDoc";
import { PdfButton } from "./PdfButton";
import { LocalAnswer } from "./LocalAnswer";
import { bigCheer, cheer } from "../../celebrate";

type Mark = { score: number; feedback?: string; by: "robo" | "me" };

/**
 * Take a test like a paper: answer everything (in the chapter's language — typed in English
 * letters, spoken, photographed from paper, or tapped), then "Check my answers".
 * Fill-in and multiple choice are marked automatically (spelling that sounds right counts).
 * Short / long answers are marked by Robo against the model answer, with one line of
 * feedback; the child can change Robo's mark (Got it / Partly / Not yet). No red crosses.
 */
export function ExamPlayer({ set, subject, cat, exam, onExit }: {
  set: HwSet; subject: HwSubject; cat: HwCatalog; exam: HwExam; onExit: () => void;
}) {
  const [given, setGiven] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [auto, setAuto] = useState<Record<string, boolean>>({});
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const qLang = exam.questionLang;
  const qBcp = cat.langs[qLang]?.bcp || "en-IN";
  // Answers are written in the language of the questions (Sanskrit is spoken / read as hi-IN).
  const ansBcp = qLang === "te" ? "te-IN" : qLang === "en" ? "en-IN" : "hi-IN";
  const totalMarks = exam.questions.reduce((n, q) => n + q.marks, 0);
  const written = exam.questions.filter((q) => q.type === "short" || q.type === "long");
  const allMarked = written.every((q) => marks[q.id] !== undefined);

  async function check() {
    setChecking(true); setNote(null);
    const res: Record<string, boolean> = {};
    for (const q of exam.questions) {
      if (q.type === "mcq") res[q.id] = given[q.id] === q.answer;
      if (q.type === "fill") res[q.id] = await api.hw.checkFill({ given: given[q.id] || "", expected: q.answer });
    }
    setAuto(res);
    // Written answers: blank = 0; the rest marked by Robo when the AI helper is on.
    const m: Record<string, Mark> = {};
    const toMark = written.filter((q) => (given[q.id] || "").trim());
    written.filter((q) => !(given[q.id] || "").trim()).forEach((q) => { m[q.id] = { score: 0, by: "robo", feedback: "No answer yet. Read the model answer below." }; });
    if (toMark.length && cat.ai) {
      const r = await api.hw.markWritten({ id: set.id, items: toMark.map((q) => ({ q: q.q, answer: q.answer, marks: q.marks, given: given[q.id] })) });
      if (r.ok && r.marks) r.marks.forEach((x, i) => { if (x) m[toMark[i].id] = { score: x.score, feedback: x.feedback, by: "robo" }; });
      else setNote("Robo couldn't mark the written answers this time. Compare with the model answers and mark them yourself.");
    }
    setMarks(m);
    setChecked(true); setChecking(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const score = exam.questions.reduce((n, q) => {
    if (q.type === "mcq" || q.type === "fill") return n + (auto[q.id] ? q.marks : 0);
    return n + (marks[q.id]?.score ?? 0);
  }, 0);

  async function finish() {
    if (saved) return;
    await api.hw.saveAttempt({ id: set.id, examId: exam.id, score, total: totalMarks });
    setSaved(true);
    if (score / totalMarks >= 0.8) bigCheer(); else if (score / totalMarks >= 0.5) cheer();
  }

  let lastType: HwType | null = null;
  let n = 0;
  const pct = totalMarks ? Math.round((score / totalMarks) * 100) : 0;

  return (
    <div className="fm-sh-player">
      <div className="fm-sh-row between">
        <button className="fm-secondary" onClick={onExit}>← Back to tests</button>
        <span className="fm-sh-meta">{exam.questions.length} questions · {totalMarks} marks</span>
        <PdfButton label="Download PDF" fileName={`${set.title} - test`} build={() => examDocument(set, subject, exam, cat.typeLabel, checked)} />
      </div>

      {checked && (
        <div className={"fm-sh-score" + (saved ? " saved" : "")}>
          <b>{allMarked ? `${score} / ${totalMarks}` : `${score} / ${totalMarks} so far`}</b>
          <span>
            {!allMarked
              ? "Now compare your written answers with the model answers and mark them: Got it, Partly or Not yet."
              : pct >= 80 ? "Superstar! You really know this chapter. 🌟" : pct >= 50 ? "Good work! Read the notes for the ones you missed and try again. 💪" : "Every try makes you stronger. Read the notes once more and try again. 🌱"}
          </span>
          {allMarked && !saved && <button className="fm-primary" onClick={finish}>Save my score</button>}
          {saved && <span className="fm-sh-dim">Score saved ✓</span>}
        </div>
      )}
      {note && <div className="fm-sh-note">{note}</div>}

      {exam.questions.map((q: HwQuestion) => {
        const head = q.type !== lastType ? (
          <h2 className="fm-sh-part">
            {cat.typeLabel[q.type]} <small>{q.marks} mark{q.marks > 1 ? "s" : ""} each</small>
          </h2>
        ) : null;
        lastType = q.type;
        n++;
        const ok = auto[q.id];
        const mk = marks[q.id];
        const setAns = (v: string) => setGiven((g) => ({ ...g, [q.id]: v }));
        return (
          <div key={q.id}>
            {head}
            <div className={"fm-sh-q" + (checked && (q.type === "mcq" || q.type === "fill") ? (ok ? " good" : " again") : "")}>
              <div className="fm-sh-q-top">
                <span className="fm-sh-q-n">{n}</span>
                <p className="fm-sh-q-text" lang={qLang}>{q.q}</p>
                <SayButton text={q.q + (q.options ? ". " + q.options.join(". ") : "")} bcp={qBcp} small />
              </div>

              {q.type === "mcq" && q.options && (
                <div className="fm-sh-opts">
                  {q.options.map((o, i) => {
                    const picked = given[q.id] === o;
                    const cls = checked ? (o === q.answer ? " right" : picked ? " picked-wrong" : "") : picked ? " picked" : "";
                    return (
                      <button key={i} className={"fm-sh-opt" + cls} disabled={checked} lang={qLang}
                        onClick={() => setAns(o)}>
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
                  {(q.type === "mcq" || q.type === "fill") && (
                    <p>{ok ? "✅ Correct!" : "🔎 Let's look again — the answer is:"} {!ok && <b lang={qLang}>{q.answer}</b>}</p>
                  )}
                  {(q.type === "short" || q.type === "long") && (
                    <>
                      {mk && (
                        <p className="fm-sh-robomark">
                          <b>{mk.by === "robo" ? "🤖 Robo's mark" : "🙋 Your mark"}: {mk.score} / {q.marks}</b>
                          {mk.feedback && <span> — {mk.feedback}</span>}
                        </p>
                      )}
                      <p className="fm-sh-lab">Model answer <SayButton text={q.answer} bcp={qBcp} small /></p>
                      <p lang={qLang} className="fm-sh-model">{q.answer}</p>
                      <div className="fm-sh-chips">
                        {([[1, "🌟 Got it"], [0.5, "🙂 Partly"], [0, "🌱 Not yet"]] as [number, string][]).map(([f, l]) => {
                          const v = Math.round(q.marks * f * 2) / 2;
                          const on = mk?.by === "me" && mk.score === v;
                          return (
                            <button key={l} disabled={saved} className={"fm-chip" + (on ? " on" : "")}
                              onClick={() => setMarks((s) => ({ ...s, [q.id]: { score: v, by: "me", feedback: s[q.id]?.feedback } }))}>
                              {l}
                            </button>
                          );
                        })}
                      </div>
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
