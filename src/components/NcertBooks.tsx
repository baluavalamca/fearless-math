/**
 * The NCERT textbooks of a class for one subject, chapter by chapter (schema/syllabus.json,
 * built by tools/syllabus/build.js). A chapter with a FearlessMath lesson opens it; the others
 * get ✨ Make this lesson: the AI tutor writes a lesson in the subject's own flow, the content
 * checker verifies it, and it is kept (electron/chapterLessons.js). Maths keeps its own path.
 */
import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { api, ConceptCard } from "../api";
import SYLLABUS from "../../schema/syllabus.json";

export type Chapter = { n: number; title: string; lessons?: string[] };
export type Book = { title: string; code?: string; note?: string; count?: number; unitsOnly?: boolean; units?: { name: string; chapters: Chapter[] }[] };
const CLASSES = (SYLLABUS as unknown as { classes: Record<string, Record<string, Book[]>> }).classes;

/** NCERT books of one class for one subject ([] when the subject has no NCERT book in that class). */
export const booksOf = (cls: string, subject: string): Book[] => CLASSES[cls]?.[subject] ?? [];
/** Does any of these classes have an NCERT book for this subject? */
export const hasBooks = (classes: string[], subject: string) => classes.some((c) => booksOf(c, subject).length > 0);
/** Number of chapters (or chapter count when the list isn't in yet) for these classes and subject. */
export const chapterCount = (classes: string[], subject: string) =>
  classes.reduce((a, c) => a + booksOf(c, subject).reduce((x, b) => x + (b.count || 0), 0), 0);

const label = (c: string) => `Class ${c}`;

type MakeState = { busy?: boolean; msg?: string };

export function NcertBooks({ classes, subject, subjectName, byId, onOpen, onAsk, onMade }: {
  classes: string[];
  subject: string;
  subjectName: string;
  byId: Map<string, ConceptCard>;
  onOpen: (id: string) => void;
  onAsk?: (id: string, name: string) => void;
  onMade?: (id: string) => void;
}) {
  const [making, setMaking] = useState<Record<string, MakeState>>({});
  async function make(cls: string, b: Book, unit: string, ch: Chapter) {
    const key = `${b.code}:${ch.n}`;
    setMaking((m) => ({ ...m, [key]: { busy: true } }));
    const r = await api.makeChapterLesson({ cls, subject, code: b.code!, book: b.title, unit, n: ch.n, title: ch.title }).catch((e): { ok: boolean; id?: string; reason?: string } => ({ ok: false, reason: String(e) }));
    if (r.ok && r.id) { setMaking((m) => ({ ...m, [key]: {} })); onMade ? onMade(r.id) : onOpen(r.id); return; }
    const msg = r.reason === "disabled"
      ? "The AI tutor is off. A grown-up can switch it on in Parents' Corner → AI Tutor."
      : "Robo couldn't finish this lesson just now. Please try again.";
    setMaking((m) => ({ ...m, [key]: { msg } }));
  }
  const shown = classes.filter((c) => booksOf(c, subject).length);
  const [openBook, setOpenBook] = useState<string | null>(() => {
    const first = shown.length ? booksOf(shown[0], subject)[0] : null;
    return first ? shown[0] + ":" + (first.code || first.title) : null;
  });
  if (!shown.length) return null;
  return (
    <section className="fl-ncert" aria-label="NCERT textbooks">
      <h2 className="fl-ncert-title">📚 Your NCERT books</h2>
      {shown.map((cls) => (
        <div key={cls} className="fl-ncert-class">
          {shown.length > 1 && <h3 className="fl-ncert-cls">{label(cls)}</h3>}
          {booksOf(cls, subject).map((b) => {
            const key = cls + ":" + (b.code || b.title);
            const open = openBook === key;
            return (
              <div key={key} className={"fl-ncert-book" + (open ? " open" : "")}>
                <button className="fl-ncert-book-head" onClick={() => setOpenBook(open ? null : key)} aria-expanded={open}>
                  {b.units ? (open ? <ChevronDown size={18} /> : <ChevronRight size={18} />) : <span className="fl-ncert-dot">📘</span>}
                  <span className="fl-ncert-book-name">{b.title}</span>
                  <span className="fl-ncert-book-meta">{b.code ? (b.count ? `${b.count} ${b.unitsOnly ? "units" : "chapters"}` : "") : "State book"}</span>
                </button>
                {b.note && <p className="fl-ncert-note">{b.note}</p>}
                {open && b.units && (
                  <div className="fl-ncert-units">
                    {b.units.map((u, i) => (
                      <div key={i} className="fl-ncert-unit">
                        {u.name && <div className="fl-ncert-unit-name">{u.name}</div>}
                        <ol className="fl-ncert-chapters">
                          {u.chapters.map((ch) => {
                            const made = b.code ? byId.get(`ncert-${b.code}-${ch.n}`) : undefined;
                            const lessons = [...(ch.lessons || []).map((id) => byId.get(id)), made].filter(Boolean) as ConceptCard[];
                            const st = making[`${b.code}:${ch.n}`] || {};
                            const canMake = !lessons.length && !b.unitsOnly && !!b.code && subject !== "maths";
                            return (
                              <li key={ch.n} className={"fl-ncert-ch" + (lessons.length ? " has-lesson" : "")}>
                                <span className="fl-ncert-n">{ch.n}</span>
                                <span className="fl-ncert-ch-title">{ch.title}</span>
                                {lessons.map((l) => (
                                  <button key={l.id} className="fl-ncert-learn" onClick={() => onOpen(l.id)} title={l.name}>
                                    {l.status === "mastered" ? "⭐ Revise" : "▶ Learn"}{l.aiMade ? " ✨" : ""}
                                  </button>
                                ))}
                                {canMake && (
                                  <button className="fl-ncert-make" disabled={st.busy} onClick={() => make(cls, b, u.name, ch)}
                                    title="Robo writes a full lesson for this chapter: explore, learn, practise, then show you know it">
                                    {st.busy ? "✍️ Writing your lesson…" : "✨ Make this lesson"}
                                  </button>
                                )}
                                {st.msg && <span className="fl-ncert-msg">{st.msg}</span>}
                                {!lessons.length && !b.unitsOnly && onAsk && (
                                  <button className="fl-ncert-ask" onClick={() => onAsk(`ncert:${b.code}:${ch.n}`, `${ch.title} (${label(cls)} ${subjectName}, NCERT ${b.title}, chapter ${ch.n})`)}
                                    title="Lesson coming soon — explore this chapter with Robo">
                                    🔬
                                  </button>
                                )}
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    ))}
                  </div>
                )}
                {open && !b.units && b.code && <p className="fl-ncert-note">The chapter list for this book is coming soon.</p>}
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}
