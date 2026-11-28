import { useState } from "react";
import { HwCatalog, HwSet, HwSubject } from "../../api";
import { SayButton } from "../../homework/voice";
import { notesDocument, picDataUrls } from "../../homework/pdfDoc";
import { picUrl } from "../ObjectIcon";
import { PdfButton } from "./PdfButton";
import { PageThumb } from "./PagesTab";
import { HardWord } from "./HardWord";
import { AskFocus } from "./AskRobo";

/** Study notes, stanza by stanza: original + 🔊, pronunciation, English meaning, hard words. */
export function NotesTab({ set, subject, cat, onGoPages, onAsk }: { set: HwSet; subject: HwSubject; cat: HwCatalog; onGoPages: () => void; onAsk: (f: AskFocus) => void }) {
  const read = set.pages.filter((p) => p.notes);
  const [pick, setPick] = useState<string>("all");
  const [showPron, setShowPron] = useState(true);
  const [showMeaning, setShowMeaning] = useState(true);
  const [showPhoto, setShowPhoto] = useState(false);

  if (!read.length) {
    return (
      <div className="fm-sh-emptybox">
        <p>No study notes yet. Add your textbook pages and let Robo read them.</p>
        <button className="fm-primary" onClick={onGoPages}>📄 Go to Pages</button>
      </div>
    );
  }

  const lang = cat.langs[subject.lang];
  const indic = subject.lang !== "en";
  const htmlLang = subject.lang === "sa" ? "sa" : subject.lang;
  const shown = pick === "all" ? read : read.filter((p) => p.id === pick);
  const pageNo = (id: string) => set.pages.findIndex((p) => p.id === id) + 1;

  return (
    <div className="fm-sh-notes">
      <div className="fm-sh-toolbar">
        <div className="fm-sh-chips" role="radiogroup" aria-label="Choose a page">
          <button className={"fm-chip" + (pick === "all" ? " on" : "")} onClick={() => setPick("all")}>All pages</button>
          {read.map((p) => (
            <button key={p.id} className={"fm-chip" + (pick === p.id ? " on" : "")} onClick={() => setPick(p.id)} title={p.notes!.title}>
              Page {pageNo(p.id)}
            </button>
          ))}
        </div>
        <div className="fm-sh-row">
          {indic && <label className="fm-sh-toggle"><input type="checkbox" checked={showPron} onChange={(e) => setShowPron(e.target.checked)} /> Pronunciation</label>}
          <label className="fm-sh-toggle"><input type="checkbox" checked={showMeaning} onChange={(e) => setShowMeaning(e.target.checked)} /> {indic ? "English meaning" : "Simple words"}</label>
          <label className="fm-sh-toggle"><input type="checkbox" checked={showPhoto} onChange={(e) => setShowPhoto(e.target.checked)} /> Page photo</label>
          <PdfButton label="Download notes PDF" fileName={`${set.title} - notes`}
            build={async () => notesDocument(set, subject, shown, lang.name,
              await picDataUrls(shown.flatMap((p) => p.notes!.sections.flatMap((s) => s.hardWords.map((w) => w.pic || ""))).filter(Boolean), picUrl))} />
        </div>
      </div>

      {shown.map((p) => {
        const n = p.notes!;
        const whole = n.sections.map((s) => s.original).join("\n");
        return (
          <article key={p.id} className="fm-sh-notepage">
            <header className="fm-sh-notehead">
              <h2>Page {pageNo(p.id)} · {n.title}</h2>
              <SayButton text={whole} bcp={lang.bcp} label={`Read page in ${lang.name}`} />
              <button className="fm-sh-asklink" onClick={() => onAsk({ kind: "page", label: `Page ${pageNo(p.id)} · ${n.title}`, text: whole, pageId: p.id })}>🤖 Ask about this page</button>
              {indic && (
                <small className="fm-sh-dim">
                  {n.readBy === "sarvam" ? "Text read by Sarvam Vision" : "Text read by Robo — check it against your book"}
                </small>
              )}
            </header>
            {showPhoto && <PageThumb setId={set.id} page={p} className="fm-sh-notephoto" />}

            {n.sections.map((s, i) => (
              <section key={i} className="fm-sh-section">
                <div className="fm-sh-orig-row">
                  <span className="fm-sh-secno">{n.kind === "poem" ? `Stanza ${i + 1}` : `Part ${i + 1}`}</span>
                  <SayButton text={s.original} bcp={lang.bcp} label={`Say in ${lang.name}`} small />
                  <button className="fm-sh-asklink small" onClick={() => onAsk({ kind: "part", label: `Page ${pageNo(p.id)} · ${n.kind === "poem" ? "Stanza" : "Part"} ${i + 1}`, text: s.original + (s.meaning ? "\n(Meaning: " + s.meaning + ")" : ""), pageId: p.id })}>🤖 Ask</button>
                </div>
                <p className="fm-sh-orig" lang={htmlLang}>{s.original}</p>
                {indic && showPron && s.pronunciation && (
                  <div className="fm-sh-line pron"><span className="fm-sh-lab">🗣️ Say it</span><p>{s.pronunciation}</p></div>
                )}
                {showMeaning && s.meaning && (
                  <div className="fm-sh-line mean">
                    <span className="fm-sh-lab">💡 {indic ? "Meaning" : "In simple words"}</span>
                    <p>{s.meaning}</p>
                    <SayButton text={s.meaning} bcp="en-IN" label="Listen to meaning" small />
                  </div>
                )}
                {s.hardWords.length > 0 && (
                  <div className="fm-sh-words">
                    <span className="fm-sh-lab">🧩 Hard words</span>
                    <ul>
                      {s.hardWords.map((w, j) => (
                        <HardWord key={j} w={w} bcp={lang.bcp} htmlLang={htmlLang} langName={lang.name} indic={indic} />
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ))}

            {(n.summary || n.keyPoints.length > 0) && (
              <div className="fm-sh-summary">
                {n.summary && <p><b>📌 Summary:</b> {n.summary} <SayButton text={n.summary} bcp="en-IN" small /></p>}
                {n.keyPoints.length > 0 && <ul>{n.keyPoints.map((k, j) => <li key={j}>{k}</li>)}</ul>}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
