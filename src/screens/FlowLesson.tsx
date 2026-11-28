/**
 * Lesson screen for non-maths subjects: the subject's own flow of steps
 * (docs/SUBJECT-LEARNING-FLOWS.md), then the SAME practice → mastery (+ teach-back) →
 * spaced revision as maths, because retrieval + spacing help in every subject.
 */
import { Fragment, useEffect, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { api, Concept, FlowStep } from "../api";
import { Practice } from "./Practice";
import { Emoji3D } from "../components/ObjectIcon";
import { stopHwVoice } from "../homework/voice";
import * as T from "../flow/StepsTeach";
import * as D from "../flow/StepsDo";
import SUBJECTS from "../../schema/subjects.json";
import FLOWS from "../../schema/flows.json";
import "../flow/flow.css";

type Sub = { name: string; icon: string; flow: string; strands: Record<string, { name: string; icon: string }> };
const SUBS = SUBJECTS as unknown as Record<string, Sub>;
const KINDS = FLOWS.kinds as Record<string, { label: string }>;
const FLOW_NAMES = FLOWS.flows as Record<string, { name: string }>;

const VIEW: Record<string, (p: { s: FlowStep & Record<string, any> }) => JSX.Element> = {
  look: T.Look, engage: T.Engage, bigQuestion: T.BigQuestion, explain: T.Explain, story: T.Story,
  keywords: T.Keywords, cards: T.Cards, process: T.Process, compare: T.Compare, tryHome: T.TryHome,
  think: T.Think, elaborate: T.Elaborate, source: T.Source, timeline: T.Timeline, connect: T.Connect,
  facts: T.Facts, listen: T.Listen, akshara: T.Akshara, rule: T.Rule, read: T.Read,
  sort: D.Sort, match: D.Match, predict: D.Predict, use: D.Use, write: D.Write,
};

export function FlowLesson({ concept, onExit, onDeepDive }: { concept: Concept; onExit: () => void; onDeepDive?: () => void }) {
  const steps = concept.steps || [];
  const sub = SUBS[concept.subject || ""];
  const [i, setI] = useState(0);
  const [reached, setReached] = useState(0);
  const [mode, setMode] = useState<"learn" | "practice" | "mastery" | "done">("learn");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { setReached((r) => Math.max(r, i)); stopHwVoice(); window.scrollTo({ top: 0 }); }, [i]);
  useEffect(() => () => stopHwVoice(), []);
  const canPractice = reached >= steps.length - 1;
  const practiceQs = [...(concept.practice?.easy || []), ...(concept.practice?.medium || []), ...(concept.practice?.challenge || [])];

  async function finishMastery(teachBackDone: boolean) {
    const r = await api.finishMastery({ conceptId: concept.id, teachBackDone });
    if (r.status === "mastered") { setMsg(`⭐ Mastered! Score ${Math.round((r.score || 0) * 100)}%.`); setMode("done"); }
    else if (r.teachBackPending) setMsg("Almost there — now explain it in your own words!");
    else { setMsg("Good try! Let's practise a little more — every mistake teaches us something."); setMode("practice"); }
  }

  const step = steps[i] as FlowStep & Record<string, any>;
  const View = step ? VIEW[step.kind] : null;
  const label = (s: FlowStep) => s.title || KINDS[s.kind]?.label || s.kind;

  return (
    <div className="fm-lesson fl-lesson">
      <header className="fm-lesson-head">
        <button className="fm-back" onClick={onExit}><ArrowLeft size={16} /> Back</button>
        {sub && <span className="fl-subject"><Emoji3D char={sub.icon} size={26} /> {sub.name}</span>}
        <h1>{concept.name}</h1>
        {sub && FLOW_NAMES[sub.flow] && <span className="fm-mission">{FLOW_NAMES[sub.flow].name}</span>}
        {onDeepDive && <button className="fm-deepdive-btn" onClick={onDeepDive}>🔬 Ask Robo</button>}
      </header>

      {mode === "learn" && (
        <>
          <nav className="fm-stepper" aria-label="Lesson steps">
            {steps.map((s, k) => (
              <Fragment key={k}>
                {k > 0 && <span className={`fm-step-line ${k <= i ? "filled" : ""}`} />}
                <button className={`fm-step ${k < i ? "done" : k === i ? "current" : "todo"}`} onClick={() => setI(k)}>
                  <span className="fm-step-dot">{k < i ? <Check size={14} /> : k + 1}</span>
                  <span className="fm-step-label">{label(s)}</span>
                </button>
              </Fragment>
            ))}
            <span className="fm-step-line" />
            <button className={`fm-step ${canPractice ? "current" : "locked"}`} aria-disabled={!canPractice}
              onClick={() => (canPractice ? setMode("practice") : setI(Math.min(reached + 1, steps.length - 1)))}>
              <span className="fm-step-dot">{canPractice ? "★" : "🔒"}</span>
              <span className="fm-step-label">Practice</span>
            </button>
          </nav>

          <main className="fm-canvas fl-canvas">
            {i === 0 && <p className="fl-summary">{concept.whatIsIt}</p>}
            {step && <h2 className="fl-steptitle">{label(step)}</h2>}
            {View ? <View s={step} /> : <p className="fm-callout">This part of the lesson is coming soon.</p>}
          </main>

          <div className="fl-nav">
            <button className="fm-secondary" disabled={i === 0} onClick={() => setI(i - 1)}>← Back</button>
            {i < steps.length - 1
              ? <button className="fm-primary" onClick={() => setI(i + 1)}>Next →</button>
              : <button className="fm-primary" onClick={() => setMode("practice")}>Practice ★</button>}
          </div>
        </>
      )}

      {mode === "practice" && (
        <Practice concept={concept} context="practice" questions={practiceQs}
          onDone={() => setMode("mastery")} doneLabel="Take the Mastery Mission 🏆" />
      )}
      {mode === "mastery" && (
        <>
          <Practice concept={concept} context="mastery" questions={concept.masteryCheck.questions}
            onDone={() => finishMastery(false)} doneLabel="Finish Mission" />
          {msg && (
            <div className="fm-teachback">
              <p>{msg}</p>
              <p className="fm-callout">{concept.teachBackPrompt}</p>
              <button className="fm-primary" onClick={() => finishMastery(true)}>I explained it! ✅</button>
            </div>
          )}
        </>
      )}
      {mode === "done" && (
        <div className="fm-celebrate">
          <p>{msg}</p>
          <p className="fm-callout">📝 Remember card: {concept.revisionCard.summary}</p>
          <button className="fm-primary" onClick={onExit}>Back to lessons 🌳</button>
        </div>
      )}
    </div>
  );
}
