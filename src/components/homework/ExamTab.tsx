import { useState } from "react";
import { api, HwCatalog, HwExam, HwSet, HwSubject, HwType } from "../../api";
import { friendly } from "../../homework/messages";
import { examDocument } from "../../homework/pdfDoc";
import { PdfButton } from "./PdfButton";
import { ExamPlayer } from "./ExamPlayer";

const TYPES: HwType[] = ["fill", "mcq", "short", "long"];
const ICON: Record<HwType, string> = { fill: "✏️", mcq: "🔘", short: "📝", long: "📜" };
const PRESETS: { label: string; counts: Record<HwType, number> }[] = [
  { label: "⚡ Quick check", counts: { fill: 3, mcq: 3, short: 1, long: 0 } },
  { label: "📋 Class test", counts: { fill: 5, mcq: 5, short: 3, long: 1 } },
  { label: "🏆 Full exam", counts: { fill: 8, mcq: 8, short: 5, long: 3 } },
];

/** Build a practice test from chosen pages, take it, download it. */
export function ExamTab({ set, subject, cat, onChanged, onGoPages }: {
  set: HwSet; subject: HwSubject; cat: HwCatalog; onChanged: () => Promise<void>; onGoPages: () => void;
}) {
  const read = set.pages.filter((p) => p.notes);
  const [all, setAll] = useState(true);
  const [chosen, setChosen] = useState<string[]>([]);
  const [counts, setCounts] = useState<Record<HwType, number>>(PRESETS[1].counts);
  const [qLang, setQLang] = useState<"chapter" | "en">("chapter");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [taking, setTaking] = useState<HwExam | null>(null);

  if (taking) {
    return <ExamPlayer set={set} subject={subject} cat={cat} exam={taking} onExit={async () => { setTaking(null); await onChanged(); }} />;
  }
  if (!read.length) {
    return (
      <div className="fm-sh-emptybox">
        <p>Robo needs to read at least one page before making a test.</p>
        <button className="fm-primary" onClick={onGoPages}>📄 Go to Pages</button>
      </div>
    );
  }

  const indic = subject.lang !== "en";
  const total = TYPES.reduce((n, t) => n + counts[t], 0);
  const marks = TYPES.reduce((n, t) => n + counts[t] * cat.marks[t], 0);
  const pageIds = all ? read.map((p) => p.id) : chosen;
  const pageNo = (id: string) => set.pages.findIndex((p) => p.id === id) + 1;

  function bump(t: HwType, d: number) {
    setCounts((c) => ({ ...c, [t]: Math.max(0, Math.min(cat.maxPerType, c[t] + d)) }));
  }
  function toggle(id: string) {
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }
  async function make() {
    setBusy(true); setErr(null);
    try {
      const r = await api.hw.makeExam({ id: set.id, pageIds, counts, questionLang: qLang });
      if (r.ok && r.exam) { await onChanged(); setTaking(r.exam); }
      else setErr(friendly(r.reason));
    } catch { setErr(friendly()); }
    finally { setBusy(false); }
  }
  async function del(e: HwExam) {
    if (!window.confirm("Delete this test?")) return;
    await api.hw.deleteExam({ id: set.id, examId: e.id });
    await onChanged();
  }

  return (
    <div className="fm-sh-exam">
      <section className="fm-sh-card">
        <h2 className="fm-sh-h2">1. Which pages?</h2>
        <div className="fm-sh-chips">
          <button className={"fm-chip" + (all ? " on" : "")} onClick={() => setAll(true)}>All read pages ({read.length})</button>
          <button className={"fm-chip" + (!all ? " on" : "")} onClick={() => { setAll(false); if (!chosen.length) setChosen(read.slice(0, 1).map((p) => p.id)); }}>Choose pages</button>
        </div>
        {!all && (
          <div className="fm-sh-chips">
            {read.map((p) => (
              <label key={p.id} className={"fm-sh-pagepick" + (chosen.includes(p.id) ? " on" : "")}>
                <input type="checkbox" checked={chosen.includes(p.id)} onChange={() => toggle(p.id)} />
                Page {pageNo(p.id)} · {p.notes!.title}
              </label>
            ))}
          </div>
        )}

        <h2 className="fm-sh-h2">2. What kind of questions?</h2>
        <div className="fm-sh-chips">
          {PRESETS.map((p) => (
            <button key={p.label} className="fm-chip" onClick={() => setCounts(p.counts)}>{p.label}</button>
          ))}
        </div>
        <div className="fm-sh-counts">
          {TYPES.map((t) => (
            <div key={t} className="fm-sh-count">
              <span className="fm-sh-count-name">{ICON[t]} {cat.typeLabel[t]} <small>{cat.marks[t]} mark{cat.marks[t] > 1 ? "s" : ""} each</small></span>
              <span className="fm-sh-stepper">
                <button onClick={() => bump(t, -1)} aria-label={`Fewer ${cat.typeLabel[t]}`}>−</button>
                <b>{counts[t]}</b>
                <button onClick={() => bump(t, 1)} aria-label={`More ${cat.typeLabel[t]}`}>＋</button>
              </span>
            </div>
          ))}
        </div>

        {indic && (
          <>
            <h2 className="fm-sh-h2">3. Questions in</h2>
            <div className="fm-sh-chips">
              <button className={"fm-chip" + (qLang === "chapter" ? " on" : "")} onClick={() => setQLang("chapter")}>{cat.langs[subject.lang].name} (like the real exam)</button>
              <button className={"fm-chip" + (qLang === "en" ? " on" : "")} onClick={() => setQLang("en")}>English</button>
            </div>
          </>
        )}

        <div className="fm-sh-row">
          <button className="fm-primary" disabled={busy || !total || !pageIds.length || !cat.ai} onClick={make}>
            {busy ? "Robo is writing your test…" : `✨ Make test · ${total} questions · ${marks} marks`}
          </button>
        </div>
        {busy && <p className="fm-sh-dim">This takes about half a minute for a big test.</p>}
        {err && <div className="fm-sh-note err">{err}</div>}
      </section>

      {set.exams.length > 0 && (
        <section>
          <h2 className="fm-sh-h2">My tests</h2>
          <div className="fm-sh-examlist">
            {set.exams.map((e) => {
              const best = e.attempts.length ? Math.max(...e.attempts.map((a) => (a.total ? a.score / a.total : 0))) : null;
              const m = e.questions.reduce((n, q) => n + q.marks, 0);
              return (
                <div key={e.id} className="fm-sh-examcard">
                  <div className="fm-sh-examcard-txt">
                    <b>{new Date(e.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</b>
                    <small>
                      {e.questions.length} questions · {m} marks · pages {e.pageIds.map(pageNo).filter((n) => n > 0).join(", ") || "—"}
                      {best != null && ` · best ${Math.round(best * 100)}%`}
                    </small>
                  </div>
                  <div className="fm-sh-row">
                    <button className="fm-primary" onClick={() => setTaking(e)}>▶ Take test</button>
                    <PdfButton label="Question paper" fileName={`${set.title} - test`} build={() => examDocument(set, subject, e, cat.typeLabel, false)} />
                    <PdfButton label="With answers" fileName={`${set.title} - test with answers`} build={() => examDocument(set, subject, e, cat.typeLabel, true)} />
                    <button className="fm-sh-icon" onClick={() => del(e)} title="Delete test">🗑️</button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
