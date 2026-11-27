import { useEffect, useRef, useState } from "react";
import { api, HwCatalog, HwSet } from "../../api";
import { classText } from "./ClassPicker";
import { PagesTab } from "./PagesTab";
import { NotesTab } from "./NotesTab";
import { ExamTab } from "./ExamTab";
import { friendly } from "../../homework/messages";
import { stopHwVoice } from "../../homework/voice";
import { AskFocus, AskRobo } from "./AskRobo";

type Tab = "pages" | "notes" | "exam";

/** One homework: its pages, the reading queue, and the three tabs. */
export function SetView({ id, cat, onBack }: { id: string; cat: HwCatalog; onBack: () => void }) {
  const [set, setSet] = useState<HwSet | null>(null);
  const [tab, setTab] = useState<Tab>("pages");
  const [queue, setQueue] = useState<string[]>([]);
  const [reading, setReading] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const alive = useRef(true);
  const [askOpen, setAskOpen] = useState(false);
  const [focus, setFocus] = useState<AskFocus | null>(null);
  const [testRunning, setTestRunning] = useState(false);
  function ask(f: AskFocus | null) { setFocus(f); setAskOpen(true); }

  async function reload() {
    const r = await api.hw.get(id);
    if (r.ok && r.set && alive.current) setSet(r.set);
  }
  useEffect(() => { alive.current = true; void reload(); return () => { alive.current = false; }; }, [id]);
  useEffect(() => { stopHwVoice(); }, [tab]);

  // Reading queue: one page at a time, so each gets the model's full attention and
  // the child sees steady progress.
  useEffect(() => {
    if (reading || !queue.length) return;
    const pageId = queue[0];
    setReading(pageId);
    (async () => {
      const r = await api.hw.analyzePage({ id, pageId });
      if (!alive.current) return;
      if (!r.ok) setMsg(friendly(r.reason));
      await reload();
      setQueue((q) => q.filter((x) => x !== pageId));
      setReading(null);
    })().catch(() => { setReading(null); setQueue((q) => q.slice(1)); });
  }, [queue, reading]);

  function readPages(pageIds: string[]) {
    if (!cat.ai) { setMsg(friendly("disabled")); return; }
    setMsg(null);
    setQueue((q) => [...q, ...pageIds.filter((p) => !q.includes(p))]);
  }

  async function saveTitle() {
    setEditing(false);
    if (title.trim() && set && title.trim() !== set.title) {
      const r = await api.hw.rename({ id, title: title.trim() });
      if (r.ok && r.set) setSet(r.set);
    }
  }

  if (!set) return <div className="fm-loading">Opening…</div>;
  const subject = (cat.subjects[set.cls] || []).find((s) => s.id === set.subject);
  if (!subject) return <div className="fm-sh"><button className="fm-secondary" onClick={onBack}>← Back</button></div>;
  const done = set.pages.filter((p) => p.notes).length;
  const pending = queue.length;

  return (
    <div className="fm-sh">
      <div className="fm-sh-head">
        <button className="fm-secondary" onClick={onBack}>← All homework</button>
        <span className="fm-sh-subject-ico big">{subject.icon}</span>
        {editing ? (
          <input className="fm-sh-titleinput" autoFocus value={title} maxLength={80}
            onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle}
            onKeyDown={(e) => { if (e.key === "Enter") void saveTitle(); if (e.key === "Escape") setEditing(false); }} />
        ) : (
          <h1 className="fm-sh-title" title="Click to rename" onClick={() => { setTitle(set.title); setEditing(true); }}>{set.title} ✏️</h1>
        )}
        <span className="fm-sh-meta">{subject.name} · {classText(set.cls)}</span>
      </div>

      <div className="fm-sh-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "pages"} className={tab === "pages" ? "on" : ""} onClick={() => setTab("pages")}>
          📄 Pages <small>{set.pages.length}</small>
        </button>
        <button role="tab" aria-selected={tab === "notes"} className={tab === "notes" ? "on" : ""} onClick={() => setTab("notes")}>
          📝 Study notes <small>{done}</small>
        </button>
        <button role="tab" aria-selected={tab === "exam"} className={tab === "exam" ? "on" : ""} onClick={() => setTab("exam")}>
          ✍️ Test me <small>{set.exams.length}</small>
        </button>
      </div>

      {pending > 0 && (
        <div className="fm-sh-progress" role="status">
          <span className="fm-ar-typing"><i /><i /><i /></span>
          Robo is reading page {set.pages.findIndex((p) => p.id === reading) + 1 || "…"} — {pending} page{pending === 1 ? "" : "s"} left.
          {subject.lang !== "en" ? " Writing pronunciation, meanings and hard words." : " Writing simple notes."}
        </div>
      )}
      {msg && <div className="fm-sh-note err" onClick={() => setMsg(null)}>{msg}</div>}

      {tab === "pages" && <PagesTab set={set} cat={cat} queue={queue} reading={reading} onChanged={reload} onRead={readPages} onOpenNotes={() => setTab("notes")} />}
      {tab === "notes" && <NotesTab set={set} subject={subject} cat={cat} onGoPages={() => setTab("pages")} onAsk={ask} />}
      {tab === "exam" && <ExamTab set={set} subject={subject} cat={cat} onChanged={reload} onGoPages={() => setTab("pages")} onAsk={ask} onTestRunning={setTestRunning} />}

      {/* Ask Robo: hidden while a test is being answered, so it can't give answers away. */}
      {!testRunning && !askOpen && (
        <button className="fm-sh-askfab" onClick={() => ask(null)} title="Ask Robo about this homework">🤖 Ask Robo</button>
      )}
      {askOpen && !testRunning && (
        <AskRobo set={set} subject={subject} cat={cat} focus={focus} onClearFocus={() => setFocus(null)}
          onClose={() => setAskOpen(false)} onChat={(chat) => setSet((s) => (s ? { ...s, chat } : s))} />
      )}
    </div>
  );
}
