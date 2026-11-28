/**
 * Shared bits for subject-flow lessons: 3-language word display with voice, pictures.
 * Words carry English + Telugu + Hindi (and how to say them) because the home language
 * helps learning, especially up to Class 5 (NEP 2020); see docs/SUBJECT-LEARNING-FLOWS.md.
 */
import { Emoji3D } from "../components/ObjectIcon";
import { SayButton } from "../homework/voice";

export type Lang = "en" | "te" | "hi";
export const BCP: Record<Lang, string> = { en: "en-IN", te: "te-IN", hi: "hi-IN" };

/** A word or phrase in up to three languages, with optional "how to say it". */
export interface Tri { en?: string; te?: string; hi?: string; teSay?: string; hiSay?: string; emoji?: string; note?: string }

export function Pic({ emoji, size = 64 }: { emoji?: string; size?: number }) {
  if (!emoji) return null;
  return <span className="fl-pic"><Emoji3D char={emoji} size={size} /></span>;
}

/** English first, then Telugu and Hindi with their pronunciation; each speaks in its own voice. */
export function TriWord({ w, big }: { w: Tri; big?: boolean }) {
  return (
    <div className={"fl-tri" + (big ? " big" : "")}>
      {w.en && <span className="fl-tri-row en"><b>{w.en}</b><SayButton text={w.en} bcp={BCP.en} small /></span>}
      {w.te && <span className="fl-tri-row te" lang="te"><span>{w.te}</span>{w.teSay && <i>{w.teSay}</i>}<SayButton text={w.te} bcp={BCP.te} small /></span>}
      {w.hi && <span className="fl-tri-row hi" lang="hi"><span>{w.hi}</span>{w.hiSay && <i>{w.hiSay}</i>}<SayButton text={w.hi} bcp={BCP.hi} small /></span>}
    </div>
  );
}

/** Paragraphs separated by blank lines; "- " lines become points. */
export function Prose({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <div className="fl-prose">
      {String(text).split(/\n{2,}/).map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-•]\s+/.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{l.replace(/^\s*[-•]\s+/, "")}</li>)}</ul>;
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{l}</span>)}</p>;
      })}
    </div>
  );
}

export function Points({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return <ul className="fl-points">{items.map((p, i) => <li key={i}>{p}</li>)}</ul>;
}
