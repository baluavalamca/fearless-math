/**
 * Homework — study ANY CBSE subject from your own textbook.
 *  1. Pick your class (remembered per child; asked when the profile doesn't say).
 *  2. Pick a subject → add pages (photos, screenshots, PDF).
 *  3. Robo reads each page into study notes: for Hindi / Telugu / Sanskrit every
 *     stanza gets its pronunciation, English meaning and hard words, with a Sarvam
 *     voice in that language.
 *  4. Make a practice test from some or all pages; download notes / tests as PDF.
 */
import { useEffect, useState } from "react";
import { api, HwCatalog, HwSetSummary, Profile } from "../api";
import { ClassPicker, classFromProfile, classText } from "../components/homework/ClassPicker";
import { SetView } from "../components/homework/SetView";
import { stopHwVoice } from "../homework/voice";
import "../homework/homework.css";

export function Homework({ profile }: { profile: Profile }) {
  const [cat, setCat] = useState<HwCatalog | null>(null);
  const [cls, setCls] = useState<string | null>(null);
  const [pickClass, setPickClass] = useState(false);
  const [sets, setSets] = useState<HwSetSummary[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function reload() { setSets(await api.hw.list()); }

  useEffect(() => {
    (async () => {
      const c = await api.hw.catalog();
      setCat(c);
      const start = c.cls || classFromProfile(profile.grade);
      setCls(start);
      if (!start) setPickClass(true);
      await reload();
    })().catch(() => setErr("Couldn't open Homework. Please restart the app."));
    return () => stopHwVoice();
  }, [profile.id]);

  async function chooseClass(c: string) {
    await api.hw.setClass(c);
    setCls(c); setPickClass(false); setSubject(null);
  }

  async function newSet(subjectId: string) {
    if (!cls) return;
    const r = await api.hw.create({ cls, subject: subjectId });
    if (r.ok && r.set) { await reload(); setOpenId(r.set.id); }
    else setErr("Couldn't start that homework. Please try again.");
  }

  async function removeSet(id: string) {
    if (!window.confirm("Delete this homework with all its pages, notes and tests?")) return;
    await api.hw.remove(id);
    await reload();
  }

  if (err) return <div className="fm-sh"><div className="fm-sh-note err">{err}</div></div>;
  if (!cat) return <div className="fm-loading">Opening your homework bag… 🎒</div>;

  if (openId) {
    return <SetView id={openId} cat={cat} onBack={() => { stopHwVoice(); setOpenId(null); void reload(); }} />;
  }

  if (pickClass || !cls) {
    return (
      <div className="fm-sh">
        <h1 className="fm-sh-title">📚 Homework</h1>
        <ClassPicker classes={cat.classes} value={cls} onPick={chooseClass} onCancel={cls ? () => setPickClass(false) : undefined} />
      </div>
    );
  }

  const subjects = cat.subjects[cls] || [];
  const visible = subject ? sets.filter((s) => s.subject === subject && s.cls === cls) : sets;
  const nameOf = (s: HwSetSummary) => (cat.subjects[s.cls] || []).find((x) => x.id === s.subject);

  return (
    <div className="fm-sh">
      <div className="fm-sh-head">
        <h1 className="fm-sh-title">📚 Homework</h1>
        <button className="fm-sh-classchip" onClick={() => setPickClass(true)} title="Change class">🎒 {classText(cls)} · change</button>
      </div>
      <p className="fm-sh-lead">Pick a subject, add your textbook pages (photo, screenshot or PDF), and Robo makes study notes and practice tests.</p>
      {!cat.ai && <div className="fm-sh-note">Robo's AI helper is off. A grown-up can switch it on in Parents' Corner → AI Tutor (choose a model that can read pictures).</div>}

      <h2 className="fm-sh-h2">Subjects for {classText(cls)}</h2>
      <div className="fm-sh-subjects">
        {subjects.map((s) => {
          const count = sets.filter((x) => x.subject === s.id && x.cls === cls).length;
          return (
            <div key={s.id} className={"fm-sh-subject" + (subject === s.id ? " on" : "")}>
              <button className="fm-sh-subject-main" onClick={() => setSubject(subject === s.id ? null : s.id)}>
                <span className="fm-sh-subject-ico">{s.icon}</span>
                <b>{s.name}</b>
                <small>{count ? `${count} saved` : s.lang !== "en" ? "with pronunciation" : "notes + tests"}</small>
              </button>
              <button className="fm-sh-subject-add" onClick={() => newSet(s.id)} title={`New ${s.name} homework`}>＋ New</button>
            </div>
          );
        })}
      </div>

      <h2 className="fm-sh-h2">{subject ? `My ${subjects.find((s) => s.id === subject)?.name} homework` : "My homework"}</h2>
      {visible.length === 0 ? (
        <p className="fm-sh-empty">Nothing here yet. Tap <b>＋ New</b> on a subject to start.</p>
      ) : (
        <div className="fm-sh-sets">
          {visible.map((s) => {
            const sub = nameOf(s);
            return (
              <div key={s.id} className="fm-sh-setcard">
                <button className="fm-sh-setcard-main" onClick={() => setOpenId(s.id)}>
                  <span className="fm-sh-subject-ico">{sub?.icon || "📘"}</span>
                  <span className="fm-sh-setcard-txt">
                    <b>{s.title}</b>
                    <small>{sub?.name || s.subject} · {classText(s.cls)} · {s.pages} page{s.pages === 1 ? "" : "s"}{s.pages ? ` (${s.done} read)` : ""} · {s.exams} test{s.exams === 1 ? "" : "s"}</small>
                  </span>
                </button>
                <button className="fm-sh-icon" onClick={() => removeSet(s.id)} title="Delete" aria-label={`Delete ${s.title}`}>🗑️</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
