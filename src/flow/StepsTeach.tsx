/** Teaching screens of subject-flow lessons (read / look / listen). Interactive ones are in StepsDo.tsx. */
import { useState } from "react";
import { FlowStep } from "../api";
import { VisualRenderer, VisualSpec } from "../components/VisualRenderer";
import { SayButton } from "../homework/voice";
import { BCP, Lang, Pic, Points, Prose, Tri, TriWord } from "./flowKit";

type S = FlowStep & Record<string, any>;
const pics = (s: S) => (Array.isArray(s.pictures) ? (s.pictures as string[]) : s.emoji ? [s.emoji as string] : []);

function PicRow({ s, size = 88 }: { s: S; size?: number }) {
  const p = pics(s);
  return p.length ? <div className="fl-picrow">{p.map((e, i) => <Pic key={i} emoji={e} size={size} />)}</div> : null;
}

/** EVS: a scene from daily life and a question to start noticing. */
export function Look({ s }: { s: S }) {
  return (
    <div className="fl-look">
      <PicRow s={s} size={104} />
      <Prose text={s.text} />
      {s.question && <p className="fl-ask">🤔 {s.question}</p>}
    </div>
  );
}

/** Science "Engage": a puzzling question or everyday phenomenon. */
export function Engage({ s }: { s: S }) {
  return (
    <div className="fl-engage">
      <PicRow s={s} size={104} />
      <p className="fl-bigq">{s.question}</p>
      <Prose text={s.text} />
      <p className="fl-dim">Keep this question in mind: you'll find out soon.</p>
    </div>
  );
}

/** Social Science: the inquiry question the whole lesson answers. */
export function BigQuestion({ s }: { s: S }) {
  return (
    <div className="fl-engage">
      <PicRow s={s} size={96} />
      <p className="fl-bigq">❓ {s.question}</p>
      <Prose text={s.text} />
      {Array.isArray(s.subQuestions) && <Points items={s.subQuestions as string[]} />}
    </div>
  );
}

export function Explain({ s }: { s: S }) {
  return (
    <div className="fl-explain">
      <PicRow s={s} size={80} />
      <Prose text={s.text} />
      <Points items={s.points as string[]} />
      {s.visual ? <VisualRenderer visual={s.visual as VisualSpec} /> : null}
      {s.remember && <p className="fl-remember">⭐ {s.remember as string}</p>}
    </div>
  );
}

export function Story({ s }: { s: S }) {
  return (
    <div className="fl-story">
      <PicRow s={s} size={88} />
      {s.title && <h3>{s.title}</h3>}
      <Prose text={s.text} />
      <SayButton text={String(s.text)} bcp={BCP.en} label="Listen to the story" />
    </div>
  );
}

export function Keywords({ s }: { s: S }) {
  const words = (s.words as Tri[]) || [];
  return (
    <div className="fl-cards">
      {words.map((w, i) => (
        <div key={i} className="fl-card">
          <Pic emoji={w.emoji} size={64} />
          <TriWord w={w} />
          {w.note && <p className="fl-note">{w.note}</p>}
        </div>
      ))}
    </div>
  );
}

/** Picture cards: things the child can name in three languages (EVS / language / GK). */
export function Cards({ s }: { s: S }) {
  const items = (s.items as Tri[]) || [];
  return (
    <>
      {s.text && <Prose text={s.text} />}
      <div className="fl-cards">
        {items.map((w, i) => (
          <div key={i} className="fl-card">
            <Pic emoji={w.emoji} size={72} />
            <TriWord w={w} />
            {w.note && <p className="fl-note">{w.note}</p>}
          </div>
        ))}
      </div>
    </>
  );
}

export function Process({ s }: { s: S }) {
  const steps = (s.steps as { emoji?: string; label: string; note?: string }[]) || [];
  return (
    <div className={"fl-process" + (s.cycle ? " cycle" : "")}>
      {s.text && <Prose text={s.text} />}
      <ol>
        {steps.map((st, i) => (
          <li key={i}>
            <Pic emoji={st.emoji} size={56} />
            <div><b>{st.label}</b>{st.note && <p>{st.note}</p>}</div>
          </li>
        ))}
      </ol>
      {s.cycle && <p className="fl-dim">🔁 …and it starts again.</p>}
    </div>
  );
}

export function Compare({ s }: { s: S }) {
  const cols = (s.columns as string[]) || [];
  const rows = (s.rows as string[][]) || [];
  return (
    <div className="fl-tablewrap">
      {s.text && <Prose text={s.text} />}
      <table className="fl-table">
        <thead><tr>{cols.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function TryHome({ s }: { s: S }) {
  return (
    <div className="fl-tryhome">
      <PicRow s={s} size={72} />
      <Prose text={s.text} />
      {Array.isArray(s.steps) && <ol>{(s.steps as string[]).map((x, i) => <li key={i}>{x}</li>)}</ol>}
      {s.safety && <p className="fl-safety">⚠️ {s.safety as string}</p>}
    </div>
  );
}

/** Open question: there is no wrong answer; an example idea can be revealed. */
export function Think({ s }: { s: S }) {
  const [show, setShow] = useState(false);
  return (
    <div className="fl-think">
      <p className="fl-bigq">💭 {s.question}</p>
      {s.hint && <p className="fl-dim">Hint: {s.hint as string}</p>}
      <p className="fl-dim">Say your answer out loud, or tell someone at home. There is no wrong answer.</p>
      {s.idea && (show ? <p className="fl-remember">💡 One idea: {s.idea as string}</p>
        : <button className="fm-secondary" onClick={() => setShow(true)}>Show one idea</button>)}
    </div>
  );
}

/** Science "Elaborate": the idea in real life in India + myths busted. */
export function Elaborate({ s }: { s: S }) {
  const ex = (s.examples as { emoji?: string; title: string; text: string }[]) || [];
  const myths = (s.myths as { myth: string; fact: string }[]) || [];
  return (
    <div>
      <div className="fl-cards">
        {ex.map((e, i) => (
          <div key={i} className="fl-card wide"><Pic emoji={e.emoji} size={60} /><b>{e.title}</b><p>{e.text}</p></div>
        ))}
      </div>
      {myths.length > 0 && <h3 className="fl-h3">Myth or fact?</h3>}
      {myths.map((m, i) => <Flip key={i} front={`🤔 "${m.myth}"`} back={`✅ ${m.fact}`} />)}
    </div>
  );
}

function Flip({ front, back }: { front: string; back: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button className={"fl-flip" + (open ? " open" : "")} onClick={() => setOpen(!open)}>
      <span>{open ? back : front}</span><small>{open ? "tap to hide" : "tap to see"}</small>
    </button>
  );
}

/** Social Science: look closely at a source (a quote or a picture) and question it. */
export function Source({ s }: { s: S }) {
  const qs = (s.questions as { q: string; a: string }[]) || [];
  return (
    <div className="fl-source">
      {s.quote ? <blockquote>“{s.quote as string}”{s.by && <cite>— {s.by as string}</cite>}</blockquote> : <PicRow s={s} size={120} />}
      <p className="fl-dim">{s.caption}</p>
      <h3 className="fl-h3">What does it tell us?</h3>
      {qs.map((q, i) => <Flip key={i} front={`❓ ${q.q}`} back={`💡 ${q.a}`} />)}
    </div>
  );
}

export function Timeline({ s }: { s: S }) {
  const ev = (s.events as { year: string; title: string; text?: string; emoji?: string }[]) || [];
  return (
    <div className="fl-timeline">
      {s.text && <Prose text={s.text} />}
      <ol>{ev.map((e, i) => (
        <li key={i}><span className="fl-year">{e.year}</span><div><b>{e.emoji ? e.emoji + " " : ""}{e.title}</b>{e.text && <p>{e.text}</p>}</div></li>
      ))}</ol>
    </div>
  );
}

/** NCF: every theme from the local to the regional, national and global. */
export function Connect({ s }: { s: S }) {
  const lv = (s.levels as { level: string; emoji?: string; text: string }[]) || [];
  return (
    <div className="fl-connect">
      {lv.map((l, i) => (
        <div key={i} className="fl-level" style={{ marginLeft: `${i * 18}px` }}>
          <Pic emoji={l.emoji} size={44} /><div><b>{l.level}</b><p>{l.text}</p></div>
        </div>
      ))}
    </div>
  );
}

export function Facts({ s }: { s: S }) {
  const items = (s.items as { emoji?: string; title: string; fact: string; why?: string; te?: string; hi?: string }[]) || [];
  return (
    <div className="fl-cards">
      {items.map((f, i) => (
        <div key={i} className="fl-card wide">
          <Pic emoji={f.emoji} size={68} />
          <b>{f.title}</b>
          {(f.te || f.hi) && <span className="fl-dim">{[f.te, f.hi].filter(Boolean).join(" · ")}</span>}
          <p>{f.fact}</p>
          {f.why && <p className="fl-note">Why it matters: {f.why}</p>}
          <SayButton text={`${f.title}. ${f.fact}`} bcp={BCP.en} small />
        </div>
      ))}
    </div>
  );
}

/** Language: hear a model and say it after the voice. */
export function Listen({ s }: { s: S }) {
  const items = (s.items as { text: string; lang: Lang; say?: string; en?: string; emoji?: string }[]) || [];
  return (
    <div>
      {s.text && <Prose text={s.text} />}
      <div className="fl-cards">
        {items.map((it, i) => (
          <div key={i} className="fl-card">
            <Pic emoji={it.emoji} size={60} />
            <span className="fl-glyph" lang={it.lang}>{it.text}</span>
            {it.say && <i className="fl-say">{it.say}</i>}
            {it.en && <span className="fl-dim">{it.en}</span>}
            <SayButton text={it.text} bcp={BCP[it.lang] || BCP.en} label="Listen, then say it" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Akshara chart (varnamala / guninthalu / barakhadi): tap any letter to hear it. */
export function Akshara({ s }: { s: S }) {
  const lang = (s.lang as Lang) || "te";
  const rows = (s.rows as string[][]) || [];
  return (
    <div>
      {s.text && <Prose text={s.text} />}
      <div className="fl-akshara" lang={lang}>
        {rows.map((r, i) => (
          <div key={i} className="fl-akshara-row">
            {r.map((ch, j) => <span key={j} className="fl-akshara-cell"><span>{ch}</span><SayButton text={ch} bcp={BCP[lang]} small /></span>)}
          </div>
        ))}
      </div>
      {s.note && <p className="fl-remember">⭐ {s.note as string}</p>}
    </div>
  );
}

/** Language grammar: the rule, then many examples (explicit rule + examples + practice). */
export function Rule({ s }: { s: S }) {
  const lang = (s.lang as Lang) || "en";
  const ex = (s.examples as { text: string; en?: string; say?: string; lang?: Lang }[]) || [];
  return (
    <div>
      <div className="fl-rulebox"><Prose text={s.rule} /></div>
      <h3 className="fl-h3">Examples</h3>
      <ul className="fl-examples">
        {ex.map((e, i) => (
          <li key={i}>
            <span lang={e.lang || lang} className="fl-ex-text">{e.text}</span>
            <SayButton text={e.text} bcp={BCP[e.lang || lang]} small />
            {e.say && <i className="fl-say">{e.say}</i>}
            {e.en && <span className="fl-dim">— {e.en}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A short passage, read line by line with voice; translation on demand. */
export function Read({ s }: { s: S }) {
  const lang = (s.lang as Lang) || "en";
  const [tr, setTr] = useState(false);
  const lines = (s.lines as { text: string; en?: string; lang?: Lang }[]) || [];
  return (
    <div className="fl-read">
      {s.title && <h3>{s.title}</h3>}
      {lines.map((l, i) => (
        <p key={i}><span lang={l.lang || lang} className="fl-read-line">{l.text}</span> <SayButton text={l.text} bcp={BCP[l.lang || lang]} small />
          {tr && l.en && <span className="fl-dim"> — {l.en}</span>}</p>
      ))}
      {lines.some((l) => l.en) && <button className="fm-secondary" onClick={() => setTr(!tr)}>{tr ? "Hide meaning" : "Show meaning in English"}</button>}
    </div>
  );
}
