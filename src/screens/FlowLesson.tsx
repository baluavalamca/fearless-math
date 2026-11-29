/**
 * Lesson screen for non-maths subjects: the subject's own flow of steps
 * (docs/SUBJECT-LEARNING-FLOWS.md), then the SAME practice → mastery (+ teach-back) →
 * spaced revision as maths, because retrieval + spacing help in every subject.
 *
 * Extras: 🔊 read any screen aloud (each language in its own voice), ✨ more examples from Robo,
 * 🎯 endless "practice more" made offline from the lesson (plus Robo's new questions when the AI
 * tutor is on), and XP / combos / stars for effort.
 */
import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { api, Concept, FlowStep, Question } from "../api";
import { Practice } from "./Practice";
import { Emoji3D } from "../components/ObjectIcon";
import { stopHwVoice, ReadPageButton, sayMixed } from "../homework/voice";
import { moreQuestions, practiceSize } from "../flow/morePractice";
import { addXp, XP } from "../flow/xp";
import { StudyKitButtons } from "../components/StudyKit";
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

type Mode = "learn" | "practice" | "mastery" | "done" | "more";
type Example = { emoji: string; title: string; text: string };

export function FlowLesson({ concept, onExit, onDeepDive }: { concept: Concept; onExit: () => void; onDeepDive?: () => void }) {
  const steps = concept.steps || [];
  const sub = SUBS[concept.subject || ""];
  const [i, setI] = useState(0);
  const [reached, setReached] = useState(0);
  const [mode, setMode] = useState<Mode>("learn");
  const [msg, setMsg] = useState<string | null>(null);
  // Gamification
  const [profileId, setProfileId] = useState<number | undefined>(undefined);
  const [xp, setXp] = useState(0);
  const [pop, setPop] = useState<{ n: number; key: number } | null>(null);
  const [combo, setCombo] = useState(0);
  const visited = useRef(new Set<number>([0]));
  // More examples / more practice
  const [examples, setExamples] = useState<Record<number, Example[]>>({});
  const [exState, setExState] = useState<{ busy?: boolean; note?: string }>({});
  const [round, setRound] = useState(0);
  const [moreQs, setMoreQs] = useState<Question[]>([]);
  const [moreNote, setMoreNote] = useState<string | null>(null);
  const [roboBusy, setRoboBusy] = useState(false);

  useEffect(() => { api.getProfile().then((p) => setProfileId(p?.id)).catch(() => setProfileId(undefined)); }, []);
  useEffect(() => { setReached((r) => Math.max(r, i)); stopHwVoice(); window.scrollTo({ top: 0 }); }, [i]);
  useEffect(() => () => stopHwVoice(), []);

  function earn(n: number) {
    if (!n) return;
    addXp(profileId, n);
    setXp((x) => x + n);
    setPop({ n, key: Date.now() });
  }
  function go(k: number) {
    if (!visited.current.has(k)) { visited.current.add(k); earn(XP.step); }
    setI(k);
  }
  function onAnswer(correct: boolean, hints: number) {
    if (correct) { setCombo((c) => c + 1); earn(hints === 0 ? XP.correctFirstTry : XP.correct); }
    else setCombo(0);
  }

  const canPractice = reached >= steps.length - 1;
  const practiceQs = [...(concept.practice?.easy || []), ...(concept.practice?.medium || []), ...(concept.practice?.challenge || [])];
  const extraSize = practiceSize(concept);

  async function finishMastery(teachBackDone: boolean) {
    const r = await api.finishMastery({ conceptId: concept.id, teachBackDone });
    if (r.status === "mastered") { earn(XP.mastery); setMsg(`⭐ Mastered! Score ${Math.round((r.score || 0) * 100)}%.`); setMode("done"); }
    else if (r.teachBackPending) setMsg("Almost there — now explain it in your own words!");
    else { setMsg("Good try! Let's practise a little more — every mistake teaches us something."); setMode("practice"); }
  }

  function startMore() {
    const seed = Date.now() % 100000 + round;
    setRound((r) => r + 1);
    setMoreQs(moreQuestions(concept, seed, 8));
    setMoreNote(null);
    setCombo(0);
    setMode("more");
  }
  async function roboQuestions() {
    setRoboBusy(true);
    setMoreNote(null);
    const r = await api.moreQuestions({ conceptId: concept.id, n: 6, seed: Date.now() }).catch(() => ({ ok: false, reason: "error" } as { ok: boolean; reason?: string; questions?: Question[] }));
    setRoboBusy(false);
    if (r.ok && r.questions?.length) { setRound((x) => x + 1); setMoreQs(r.questions); setCombo(0); setMode("more"); return; }
    setMoreNote(r.reason === "disabled" ? "Robo's questions need the AI tutor (a grown-up can switch it on in Parents' Corner). Lesson questions still work offline." : "Robo couldn't write questions just now. Try the lesson questions or again in a moment.");
  }
  async function getExamples() {
    setExState({ busy: true });
    const r = await api.moreExamples({ conceptId: concept.id, stepIndex: i }).catch(() => ({ ok: false, reason: "error" } as { ok: boolean; reason?: string; examples?: Example[] }));
    if (r.ok && r.examples?.length) { setExamples((m) => ({ ...m, [i]: [...(m[i] || []), ...r.examples!] })); setExState({}); earn(XP.step); return; }
    setExState({ note: r.reason === "disabled" ? "More examples come from Robo, the AI tutor. A grown-up can switch it on in Parents' Corner → AI Tutor. Meanwhile, try 🎯 Practice more." : "Robo couldn't think of examples just now. Please try again." });
  }

  const step = steps[i] as FlowStep & Record<string, any>;
  const View = step ? VIEW[step.kind] : null;
  const label = (s: FlowStep) => s.title || KINDS[s.kind]?.label || s.kind;
  const stars = visited.current.size;

  const practiceMoreBox = (
    <div className="fl-more-box">
      <button className="fm-primary" onClick={startMore} disabled={extraSize < 2}>🎯 Practice more ({Math.min(8, extraSize)} new questions)</button>
      <button className="fm-secondary" onClick={roboQuestions} disabled={roboBusy}>{roboBusy ? "✍️ Robo is writing…" : "✨ Robo's new questions"}</button>
      {moreNote && <p className="fl-ncert-note">{moreNote}</p>}
    </div>
  );

  return (
    <div className="fm-lesson fl-lesson">
      <header className="fm-lesson-head">
        <button className="fm-back" onClick={onExit}><ArrowLeft size={16} /> Back</button>
        {sub && <span className="fl-subject"><Emoji3D char={sub.icon} size={26} /> {sub.name}</span>}
        <h1>{concept.name}</h1>
        {sub && FLOW_NAMES[sub.flow] && <span className="fm-mission">{FLOW_NAMES[sub.flow].name}</span>}
        <span className="fl-xp" title="XP earned in this lesson">⚡ {xp} XP{pop && <span key={pop.key} className="fl-xp-pop">+{pop.n}</span>}</span>
        <StudyKitButtons concept={concept} />
        {onDeepDive && <button className="fm-deepdive-btn" onClick={onDeepDive}>🔬 Ask Robo</button>}
      </header>
      {/^AI tutor/.test(((concept as unknown as { meta?: { authoredBy?: string } }).meta?.authoredBy) || "") && (
        <p className="fl-ai-note">✨ Robo made this lesson for your NCERT chapter. It was checked for mistakes, but read the chapter in your book too, and ask a teacher if something looks wrong.</p>
      )}

      {mode === "learn" && (
        <>
          <nav className="fm-stepper" aria-label="Lesson steps">
            {steps.map((s, k) => (
              <Fragment key={k}>
                {k > 0 && <span className={`fm-step-line ${k <= i ? "filled" : ""}`} />}
                <button className={`fm-step ${k < i ? "done" : k === i ? "current" : "todo"}`} onClick={() => go(k)}>
                  <span className="fm-step-dot">{k < i ? <Check size={14} /> : k + 1}</span>
                  <span className="fm-step-label">{label(s)}</span>
                </button>
              </Fragment>
            ))}
            <span className="fm-step-line" />
            <button className={`fm-step ${canPractice ? "current" : "locked"}`} aria-disabled={!canPractice}
              onClick={() => (canPractice ? setMode("practice") : go(Math.min(reached + 1, steps.length - 1)))}>
              <span className="fm-step-dot">{canPractice ? "★" : "🔒"}</span>
              <span className="fm-step-label">Practice</span>
            </button>
          </nav>
          <div className="fl-stars" aria-label={`${stars} of ${steps.length} steps explored`}>
            {steps.map((_, k) => <span key={k} className={visited.current.has(k) ? "on" : ""}>⭐</span>)}
            <small>{stars}/{steps.length} explored</small>
          </div>

          <main className="fm-canvas fl-canvas" id="fl-page">
            <div className="fl-step-head">
              {step && <h2 className="fl-steptitle">{label(step)}</h2>}
              <ReadPageButton targetId="fl-page" />
            </div>
            {i === 0 && <p className="fl-summary">{concept.whatIsIt}</p>}
            {View ? <View s={step} /> : <p className="fm-callout">This part of the lesson is coming soon.</p>}

            {(examples[i] || []).length > 0 && (
              <section className="fl-examples" aria-label="More examples">
                <h3>✨ More examples</h3>
                {examples[i].map((e, k) => (
                  <div key={k} className="fl-example">
                    <span className="fl-example-pic"><Emoji3D char={e.emoji} size={36} /></span>
                    <span><b>{e.title}</b><br />{e.text}</span>
                    <button type="button" className="fm-sh-say small" aria-label="Listen" onClick={() => sayMixed(`${e.title}. ${e.text}`, `ex|${i}|${k}`)}>🔊</button>
                  </div>
                ))}
              </section>
            )}
          </main>

          <div className="fl-more-row">
            <button className="fm-secondary" onClick={getExamples} disabled={!!exState.busy}>{exState.busy ? "✍️ Robo is thinking…" : (examples[i] || []).length ? "✨ Even more examples" : "✨ Show me more examples"}</button>
            {exState.note && <p className="fl-ncert-note">{exState.note}</p>}
          </div>

          <div className="fl-nav">
            <button className="fm-secondary" disabled={i === 0} onClick={() => go(i - 1)}>← Back</button>
            {i < steps.length - 1
              ? <button className="fm-primary" onClick={() => go(i + 1)}>Next →</button>
              : <button className="fm-primary" onClick={() => setMode("practice")}>Practice ★</button>}
          </div>
        </>
      )}

      {combo >= 2 && (mode === "practice" || mode === "more" || mode === "mastery") && (
        <div className="fl-combo" key={combo}>🔥 Combo × {combo}!</div>
      )}

      {mode === "practice" && (
        <>
          <Practice concept={concept} context="practice" questions={practiceQs} onAnswer={onAnswer}
            onDone={() => setMode("mastery")} doneLabel="Take the Mastery Mission 🏆" />
          {practiceMoreBox}
        </>
      )}
      {mode === "more" && (
        <>
          <p className="fl-round">🎯 Practice round {round} · new questions on {concept.name}</p>
          <Practice key={`more-${round}`} concept={concept} context="practice" questions={moreQs} onAnswer={onAnswer}
            onDone={() => { earn(XP.extraRound); setMode("done"); setMsg((m) => m || `🎉 Round ${round} complete! +${XP.extraRound} XP bonus.`); }}
            doneLabel="Finish this round 🎉" />
        </>
      )}
      {mode === "mastery" && (
        <>
          <Practice concept={concept} context="mastery" questions={concept.masteryCheck.questions} onAnswer={onAnswer}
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
        <div className="fm-celebrate fl-celebrate">
          <div className="fl-confetti" aria-hidden="true">{"🎉⭐✨🎊🌟".split("").filter((c) => c.trim()).map((c, k) => <span key={k} style={{ animationDelay: `${k * 0.12}s` }}>{c}</span>)}</div>
          <p>{msg}</p>
          <p className="fl-xp-total">⚡ {xp} XP earned in this lesson</p>
          <p className="fm-callout">📝 Remember card: {concept.revisionCard.summary}</p>
          {practiceMoreBox}
          <button className="fm-secondary" onClick={() => { setMode("learn"); setI(0); }}>📖 Read the lesson again</button>
          <button className="fm-primary" onClick={onExit}>Back to lessons 🌳</button>
        </div>
      )}
    </div>
  );
}
