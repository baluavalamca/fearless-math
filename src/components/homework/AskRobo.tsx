/**
 * Ask Robo about this homework — a study chat that knows the chapter.
 * Context = the chosen pages' notes (+ an optional FOCUS: one stanza, one page or one test
 * question). Robo answers from the book first and labels anything extra "Beyond the book".
 * Questions can be typed (also in English letters → Hindi/Telugu) or spoken; answers in
 * English or the chapter's language, each with 🔊. The conversation is kept per homework.
 */
import { useEffect, useRef, useState } from "react";
import { api, HwCatalog, HwChatMsg, HwSet, HwSubject } from "../../api";
import { SayButton } from "../../homework/voice";
import { friendly } from "../../homework/messages";
import { LocalAnswer } from "./LocalAnswer";
import { RoboAvatar } from "../RoboAvatar";

export interface AskFocus { label: string; text: string; pageId?: string; kind: "page" | "part" | "question" }

const ASKS_NOTES = ["Explain this simply", "What is the main message?", "Who wrote it? Tell me about them", "Give me a real-life example", "Make a memory trick", "Quiz me with 3 questions"];
const ASKS_INDIC = ["Explain the hard words", "How do I read this aloud well?"];
const ASKS_QUESTION = ["Why is this the right answer?", "Explain the model answer simply", "How can I write a better answer?", "Give me a similar question to practise"];

/** Plain text → paragraphs and "- " points; **bold**; "Beyond the book:" stands out. */
function Rich({ text, lang }: { text: string; lang?: string }) {
  const blocks = text.split(/\n{2,}/);
  const inline = (t: string) => t.split(/(\*\*[^*]+\*\*|Beyond the book:)/g).map((part, i) =>
    part === "Beyond the book:" ? <span key={i} className="fm-sh-beyond">🌍 Beyond the book</span>
      : /^\*\*[^*]+\*\*$/.test(part) ? <b key={i}>{part.slice(2, -2)}</b> : <span key={i}>{part}</span>);
  return (
    <div lang={lang}>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*([-•*]|\d+[.)])\s+/.test(l))) {
          return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*([-•*]|\d+[.)])\s+/, ""))}</li>)}</ul>;
        }
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l)}</span>)}</p>;
      })}
    </div>
  );
}

export function AskRobo({ set, subject, cat, focus, onClearFocus, onClose, onChat }: {
  set: HwSet; subject: HwSubject; cat: HwCatalog; focus: AskFocus | null;
  onClearFocus: () => void; onClose: () => void; onChat: (chat: HwChatMsg[]) => void;
}) {
  const indic = subject.lang !== "en";
  const lang = cat.langs[subject.lang];
  const [answerLang, setAnswerLang] = useState<"en" | "chapter">(() => { try { return (localStorage.getItem("fm_hw_chatlang") as "en" | "chapter") || "en"; } catch { return "en"; } });
  const [scope, setScope] = useState<string>("all");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const msgs = set.chat || [];
  const read = set.pages.filter((p) => p.notes);

  useEffect(() => { if (focus?.pageId) setScope(focus.pageId); }, [focus?.pageId]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs.length, busy]);

  function chooseLang(l: "en" | "chapter") {
    setAnswerLang(l);
    try { localStorage.setItem("fm_hw_chatlang", l); } catch { /* preference only */ }
  }

  async function send(message: string) {
    const m = message.trim();
    if (!m || busy) return;
    setBusy(true); setErr(null); setText(""); setSuggestions([]);
    // Show the child's message at once; the saved conversation replaces it on reply.
    onChat([...msgs, { role: "child", text: m, at: new Date().toISOString(), focus: focus?.label }]);
    try {
      const r = await api.hw.chat({
        id: set.id, pageIds: scope === "all" ? [] : [scope], focus: focus?.text, focusLabel: focus?.label,
        message: m, answerLang,
      });
      if (r.ok && r.chat) { onChat(r.chat); setSuggestions(r.suggestions || []); }
      else { onChat(msgs); setText(m); setErr(friendly(r.reason)); }
    } catch {
      onChat(msgs); setText(m); setErr(friendly());
    } finally { setBusy(false); }
  }

  async function clear() {
    if (!window.confirm("Start a new conversation? This one will be removed.")) return;
    const r = await api.hw.clearChat(set.id);
    if (r.ok) { onChat([]); setSuggestions([]); }
  }

  const quick = focus?.kind === "question" ? ASKS_QUESTION : [...ASKS_NOTES, ...(indic ? ASKS_INDIC : [])];
  const pageNo = (id: string) => set.pages.findIndex((p) => p.id === id) + 1;
  const botBcp = answerLang === "chapter" && indic ? lang.bcp : "en-IN";

  return (
    <aside className="fm-sh-chat" role="dialog" aria-label="Ask Robo about this homework">
      <header className="fm-sh-chat-head">
        <RoboAvatar size={34} />
        <div className="fm-sh-chat-title">
          <b>Ask Robo</b>
          <small>about {set.title}</small>
        </div>
        {msgs.length > 0 && <button className="fm-sh-tool ghost" onClick={clear} title="Start a new conversation">New chat</button>}
        <button className="fm-sh-icon" onClick={onClose} aria-label="Close">✕</button>
      </header>

      <div className="fm-sh-chat-ctx">
        {focus ? (
          <span className="fm-sh-focus" title={focus.text}>🎯 {focus.label}<button onClick={onClearFocus} aria-label="Stop focusing on this">✕</button></span>
        ) : (
          <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Which pages Robo uses">
            <option value="all">📚 All read pages ({read.length})</option>
            {read.map((p) => <option key={p.id} value={p.id}>📄 Page {pageNo(p.id)} · {p.notes!.title}</option>)}
          </select>
        )}
        {indic && (
          <span className="fm-sh-chips" role="radiogroup" aria-label="Robo answers in">
            <button className={"fm-chip" + (answerLang === "en" ? " on" : "")} onClick={() => chooseLang("en")}>English</button>
            <button className={"fm-chip" + (answerLang === "chapter" ? " on" : "")} onClick={() => chooseLang("chapter")}>{lang.name}</button>
          </span>
        )}
      </div>

      <div className="fm-sh-chat-body">
        {!read.length && <p className="fm-sh-dim">Robo can help best after it has read a page (Pages tab). You can still ask general questions.</p>}
        {msgs.length === 0 && (
          <div className="fm-sh-chat-hello">
            <p>Hi! I've read <b>{set.title}</b>. Ask me anything about it: what a line means, who wrote it, a real-life example, or tap a question below. 🌟</p>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={"fm-sh-msg " + m.role}>
            {m.role === "child" && m.focus && <span className="fm-sh-msg-focus">🎯 {m.focus}</span>}
            {m.role === "bot" ? <Rich text={m.text} lang={m.lang === "chapter" ? subject.lang : undefined} /> : <p>{m.text}</p>}
            {m.role === "bot" && <SayButton text={m.text.replace(/\*\*/g, "")} bcp={m.lang === "chapter" && indic ? lang.bcp : "en-IN"} small />}
          </div>
        ))}
        {busy && <div className="fm-sh-msg bot"><span className="fm-ar-typing"><i /><i /><i /></span></div>}
        {err && <div className="fm-sh-err">{err}</div>}
        <div ref={endRef} />
      </div>

      <div className="fm-sh-chat-foot">
        <div className="fm-sh-quick">
          {(suggestions.length ? suggestions : quick).map((q) => (
            <button key={q} className="fm-sh-qchip" disabled={busy || !cat.ai} onClick={() => send(q)}>{q}</button>
          ))}
        </div>
        <div className="fm-sh-chat-input">
          <LocalAnswer lang={answerLang === "chapter" && indic ? subject.lang : "en"} bcp={botBcp} value={text} onChange={setText}
            placeholder="Ask Robo anything about this chapter" sarvam={cat.sarvam} compact onEnter={(v) => send(v)} disabled={busy || !cat.ai} />
          <button className="fm-primary" disabled={busy || !text.trim() || !cat.ai} onClick={() => send(text)}>Send</button>
        </div>
        {!cat.ai && <p className="fm-sh-dim">Robo's AI helper is off. A grown-up can switch it on in Parents' Corner → AI Tutor.</p>}
      </div>
    </aside>
  );
}
