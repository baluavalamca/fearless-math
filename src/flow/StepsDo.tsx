/** Interactive screens of subject-flow lessons. Fear-free: no red crosses, a kind nudge, try again. */
import { useMemo, useState } from "react";
import { FlowStep } from "../api";
import { LocalAnswer } from "../components/homework/LocalAnswer";
import { BCP, Lang, Pic, Prose } from "./flowKit";

type S = FlowStep & Record<string, any>;

function shuffle<T>(a: T[], seed: number): T[] {
  const out = [...a];
  let x = seed || 1;
  for (let i = out.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor((x / 233280) * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Tap an item, then the group it belongs to (EVS "Explore"). */
export function Sort({ s }: { s: S }) {
  const groups = (s.groups as { id: string; label: string; emoji?: string }[]) || [];
  const items = useMemo(() => shuffle((s.items as { label: string; emoji?: string; group: string }[]) || [], 7), [s]);
  const [placed, setPlaced] = useState<Record<number, string>>({});
  const [pick, setPick] = useState<number | null>(null);
  const [nudge, setNudge] = useState<string | null>(null);
  function drop(g: string) {
    if (pick === null) return;
    const it = items[pick];
    if (it.group === g) { setPlaced({ ...placed, [pick]: g }); setNudge(null); }
    else setNudge(`Hmm, look again at ${it.label}. Where does it belong?`);
    setPick(null);
  }
  const done = Object.keys(placed).length === items.length;
  return (
    <div className="fl-sort">
      <p className="fl-ask">{s.prompt || "Tap a picture, then tap the group it belongs to."}</p>
      <div className="fl-sort-items">
        {items.map((it, i) => placed[i] ? null : (
          <button key={i} className={"fl-chip" + (pick === i ? " on" : "")} onClick={() => setPick(i)}>
            <Pic emoji={it.emoji} size={36} /> {it.label}
          </button>
        ))}
      </div>
      <div className="fl-sort-groups">
        {groups.map((g) => (
          <button key={g.id} className={"fl-group" + (pick !== null ? " ready" : "")} onClick={() => drop(g.id)}>
            <b><Pic emoji={g.emoji} size={32} /> {g.label}</b>
            <span className="fl-group-items">
              {items.map((it, i) => placed[i] === g.id ? <span key={i} className="fl-chip small"><Pic emoji={it.emoji} size={24} /> {it.label}</span> : null)}
            </span>
          </button>
        ))}
      </div>
      {nudge && <p className="fl-nudge">{nudge}</p>}
      {done && <p className="fl-yay">🎉 All sorted! {s.after || ""}</p>}
    </div>
  );
}

/** Tap a left card, then its partner on the right. */
export function Match({ s }: { s: S }) {
  const pairs = (s.pairs as { left: string; right: string; emoji?: string }[]) || [];
  const rights = useMemo(() => shuffle(pairs.map((p, i) => ({ text: p.right, i })), 11), [s]);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [left, setLeft] = useState<number | null>(null);
  const [nudge, setNudge] = useState<string | null>(null);
  function tryRight(i: number) {
    if (left === null) return;
    if (i === left) { setDone(new Set([...done, i])); setNudge(null); } else setNudge("Not this one. Try another!");
    setLeft(null);
  }
  return (
    <div className="fl-match">
      <p className="fl-ask">{s.prompt || "Match each one with its partner."}</p>
      <div className="fl-match-cols">
        <div>{pairs.map((p, i) => (
          <button key={i} disabled={done.has(i)} className={"fl-chip" + (left === i ? " on" : "") + (done.has(i) ? " ok" : "")} onClick={() => setLeft(i)}>
            <Pic emoji={p.emoji} size={32} /> {p.left}
          </button>))}
        </div>
        <div>{rights.map((r) => (
          <button key={r.i} disabled={done.has(r.i)} className={"fl-chip" + (done.has(r.i) ? " ok" : "")} onClick={() => tryRight(r.i)}>{r.text}</button>))}
        </div>
      </div>
      {nudge && <p className="fl-nudge">{nudge}</p>}
      {done.size === pairs.length && <p className="fl-yay">🎉 All matched!</p>}
    </div>
  );
}

/** Science "Explore": Predict → Observe → Explain. Any prediction is fine; seeing why is the point. */
export function Predict({ s }: { s: S }) {
  const [choice, setChoice] = useState<string | null>(null);
  const opts = (s.options as string[]) || [];
  return (
    <div className="fl-predict">
      {s.setup && <Prose text={s.setup} />}
      {Array.isArray(s.pictures) && <div className="fl-picrow">{(s.pictures as string[]).map((e, i) => <Pic key={i} emoji={e} size={80} />)}</div>}
      <p className="fl-bigq">🔮 Predict: {s.question}</p>
      <div className="fl-options">
        {opts.map((o) => (
          <button key={o} disabled={!!choice} className={"fl-chip" + (choice === o ? " on" : "") + (choice && o === s.answer ? " ok" : "")} onClick={() => setChoice(o)}>{o}</button>
        ))}
      </div>
      {choice && (
        <div className="fl-reveal">
          <p className="fl-h3">👀 What happens</p><Prose text={s.observe} />
          <p className="fl-h3">💡 Why</p><Prose text={s.explain} />
          <p className={choice === s.answer ? "fl-yay" : "fl-dim"}>
            {choice === s.answer ? "Your prediction was right. Great thinking!" : "Scientists' predictions are often surprised too. That is how we learn!"}
          </p>
        </div>
      )}
    </div>
  );
}

/** Language "Use it": fill the blank by tapping a choice (or typing). */
export function Use({ s }: { s: S }) {
  const lang = (s.lang as Lang) || "en";
  const items = (s.items as { text: string; answer: string; options?: string[]; en?: string }[]) || [];
  const [got, setGot] = useState<Record<number, string>>({});
  const [miss, setMiss] = useState<Record<number, boolean>>({});
  return (
    <div className="fl-use">
      <p className="fl-ask">{s.prompt || "Fill in the blank."}</p>
      {items.map((it, i) => {
        const shown = got[i] ? it.text.replace(/_{2,}/, got[i]) : it.text;
        return (
          <div key={i} className={"fl-use-item" + (got[i] ? " ok" : "")}>
            <p lang={lang} className="fl-use-text">{shown}</p>
            {it.en && <p className="fl-dim">{it.en}</p>}
            {!got[i] && (
              <div className="fl-options">
                {(it.options || [it.answer]).map((o) => (
                  <button key={o} className="fl-chip" lang={lang}
                    onClick={() => (o === it.answer ? setGot({ ...got, [i]: o }) : setMiss({ ...miss, [i]: true }))}>{o}</button>
                ))}
              </div>
            )}
            {miss[i] && !got[i] && <p className="fl-nudge">Almost! Read it aloud and try another.</p>}
          </div>
        );
      })}
      {Object.keys(got).length === items.length && <p className="fl-yay">🎉 Well done!</p>}
    </div>
  );
}

/** Guided writing; answers can be typed in English letters → Telugu / Hindi, or spoken. */
export function Write({ s }: { s: S }) {
  const lang = (s.lang as Lang) || "en";
  const [text, setText] = useState("");
  const [show, setShow] = useState(false);
  return (
    <div className="fl-write">
      <p className="fl-bigq">✍️ {s.prompt}</p>
      {Array.isArray(s.helpers) && <p className="fl-dim">Words you can use: {(s.helpers as string[]).join(" · ")}</p>}
      <LocalAnswer lang={lang} bcp={BCP[lang]} value={text} onChange={setText} multiline rows={4} placeholder="Write here" sarvam={false} />
      {s.model && (show ? <div className="fl-remember"><b>An example:</b> <span lang={lang}>{s.model as string}</span></div>
        : <button className="fm-secondary" onClick={() => setShow(true)}>See an example</button>)}
    </div>
  );
}
