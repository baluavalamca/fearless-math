/**
 * Parents' Corner → Homework: what the child studied and how their practice tests went.
 * Read-only, built from the child's own homework history (electron summarize()).
 */
import { useEffect, useState } from "react";
import { api, HwSummary } from "../../api";
import "../../homework/homework.css";

const classText = (c: string) => (/^PP/.test(c) ? c : `Class ${c}`);
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—");
const TYPE: Record<string, string> = { fill: "Fill in the blank", mcq: "Multiple choice", short: "Short answer", long: "Long answer" };

export function ParentHomework({ name }: { name: string }) {
  const [s, setS] = useState<HwSummary | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { api.hw.summary().then(setS).catch(() => setErr(true)); }, []);

  if (err) return <p className="fm-dash-note">Couldn't load homework history.</p>;
  if (!s) return <p className="fm-dash-note">Loading…</p>;
  if (!s.totals.homework) {
    return <p className="fm-callout">📚 {name} hasn't added any homework yet. In <b>Homework</b> (top bar) they pick a subject, add textbook pages, and practise with tests — it will all show up here.</p>;
  }
  const t = s.totals;
  return (
    <>
      <div className="fm-kpi-grid">
        <div className="fm-kpi"><span className="fm-kpi-ic">📚</span><div><b>{t.homework}</b><span>homework sets</span></div></div>
        <div className="fm-kpi"><span className="fm-kpi-ic">📄</span><div><b>{t.pagesRead}</b><span>pages studied{t.pages > t.pagesRead ? ` (of ${t.pages})` : ""}</span></div></div>
        <div className="fm-kpi"><span className="fm-kpi-ic">✍️</span><div><b>{t.tests}</b><span>tests made</span></div></div>
        <div className="fm-kpi"><span className="fm-kpi-ic">🎯</span><div><b>{t.attempts}</b><span>tests taken</span></div></div>
      </div>

      <h3 className="fm-sh-h2">By subject</h3>
      <table className="fm-dash-table">
        <thead><tr><th>Subject</th><th>Homework</th><th>Pages studied</th><th>Tests taken</th><th>Average score</th><th>Last active</th></tr></thead>
        <tbody>
          {s.subjects.map((r) => (
            <tr key={r.cls + r.subject}>
              <td>{r.icon} {r.name}<div className="fm-dash-strand">{classText(r.cls)}</div></td>
              <td>{r.homework}</td>
              <td>{r.pagesRead || "—"}</td>
              <td>{r.attempts || "—"}</td>
              <td>{r.average == null ? "—" : (
                <div className="fm-acc"><div className="fm-acc-bar"><div style={{ width: `${r.average}%` }} className={r.average >= 70 ? "hi" : "lo"} /></div><span>{r.average}%</span></div>
              )}</td>
              <td>{when(r.last)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {s.recent.length > 0 && (
        <>
          <h3 className="fm-sh-h2">Recent tests</h3>
          <div className="fm-sh-history">
            {s.recent.map((a, i) => {
              const p = a.total ? Math.round((a.score / a.total) * 100) : 0;
              return (
                <div key={i} className="fm-sh-hrow">
                  <span className="fm-sh-hdate">{new Date(a.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                  <span className="fm-sh-hbar"><i style={{ width: `${p}%` }} className={p >= 80 ? "hi" : p >= 50 ? "mid" : "lo"} /></span>
                  <b>{a.score} / {a.total}</b>
                  <span>{a.icon} {a.title} <span className="fm-sh-dim">· {a.subject}, {classText(a.cls)}</span></span>
                  <span className="fm-sh-dim">{p}%</span>
                </div>
              );
            })}
          </div>
        </>
      )}

      {s.weak.length > 0 && (
        <>
          <h3 className="fm-sh-h2">Worth practising together</h3>
          <p className="fm-dash-note">Questions {name} scored under half on, in their latest try — with what they wrote and Robo's note.</p>
          <div className="fm-sh-weak">
            {s.weak.map((w, i) => (
              <div key={i} className="fm-sh-weakcard">
                <div className="fm-sh-dim">{w.subject} · {w.title} · {TYPE[w.type] || w.type}</div>
                <p className="fm-sh-weakq">{w.q}</p>
                {w.given && <p><span className="fm-sh-lab">They wrote</span> {w.given}</p>}
                <p><span className="fm-sh-lab">Answer</span> {w.answer}</p>
                {w.feedback && <p className="fm-sh-dim">🤖 {w.feedback}</p>}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
