/**
 * Homework pronunciation voice: Sarvam (Bulbul) in the text's OWN language — hi-IN for
 * Hindi/Sanskrit, te-IN for Telugu, en-IN for English meanings — so a stanza is read
 * the way a teacher would read it. Falls back to the computer's own voice for that
 * language when no Sarvam key is saved or the call fails.
 */
import { useEffect, useState } from "react";
import { api } from "../api";
import { speakInLang, stopSpeaking } from "../speech";

let audio: HTMLAudioElement | null = null;
let token = 0;
const listeners = new Set<() => void>();
let speakingKey: string | null = null;

function setKey(k: string | null) { speakingKey = k; listeners.forEach((f) => f()); }

export function stopHwVoice(): void {
  token++;
  if (audio) { try { audio.pause(); } catch { /* already stopped */ } audio = null; }
  stopSpeaking();
  setKey(null);
}

/** Split long text on line / sentence ends so each Sarvam request stays under its limit. */
function pieces(text: string, max = 1500): string[] {
  const out: string[] = [];
  let cur = "";
  for (const part of text.split(/(?<=[\n।.!?])/)) {
    if ((cur + part).length > max && cur) { out.push(cur.trim()); cur = ""; }
    cur += part;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function sayIn(text: string, bcp: string, key: string): void {
  stopHwVoice();
  const my = ++token;
  const clean = text.replace(/_{2,}/g, " blank ").trim();
  if (!clean) return;
  setKey(key);
  const parts = pieces(clean);
  let i = 0;
  const done = () => { if (my === token) setKey(null); };
  const fallback = (rest: string) => speakInLang(rest, bcp, done);
  const next = async () => {
    if (my !== token) return;
    if (i >= parts.length) { done(); return; }
    const piece = parts[i++];
    try {
      const r = await api.hw.speak({ text: piece, language: bcp });
      if (my !== token) return;
      if (r.ok && r.audioBase64) {
        audio = new Audio(`data:${r.mime || "audio/wav"};base64,${r.audioBase64}`);
        audio.onended = () => { audio = null; void next(); };
        audio.onerror = () => { audio = null; fallback(parts.slice(i - 1).join(" ")); };
        await audio.play();
        return;
      }
    } catch { /* fall back below */ }
    if (my === token) fallback(parts.slice(i - 1).join(" "));
  };
  void next();
}

/** 🔊 button that reads `text` in `bcp`; tap again to stop. */
export function SayButton({ text, bcp, label, small }: { text: string; bcp: string; label?: string; small?: boolean }) {
  const key = bcp + "|" + text;
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  const on = speakingKey === key;
  return (
    <button type="button" className={"fm-sh-say" + (on ? " on" : "") + (small ? " small" : "")}
      title={on ? "Stop" : (label || "Listen")} aria-label={on ? "Stop" : (label || "Listen")}
      onClick={() => (on ? stopHwVoice() : sayIn(text, bcp, key))}>
      {on ? "⏹" : "🔊"}{label && !small ? <span>{on ? "Stop" : label}</span> : null}
    </button>
  );
}

/* ---------------- Read a whole screen aloud (mixed English / Telugu / Hindi) ---------------- */

/** Split text into runs by script, so each run is read by a voice of its own language. */
export function scriptRuns(text: string): { text: string; bcp: string }[] {
  const bcpOf = (ch: string) => (/[ఀ-౿]/.test(ch) ? "te-IN" : /[ऀ-ॿ]/.test(ch) ? "hi-IN" : /[A-Za-z]/.test(ch) ? "en-IN" : "");
  const runs: { text: string; bcp: string }[] = [];
  for (const ch of text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}🔊⏹◌]/gu, " ")) {
    const b = bcpOf(ch);
    const last = runs[runs.length - 1];
    if (!b || (last && last.bcp === b)) { if (last) last.text += ch; else if (b) runs.push({ text: ch, bcp: b }); continue; }
    runs.push({ text: ch, bcp: b });
  }
  return runs.map((r) => ({ ...r, text: r.text.replace(/\s+/g, " ").trim() })).filter((r) => /[\p{L}\p{N}]/u.test(r.text));
}

/** Read mixed-language text: Sarvam per language when a key is saved, else the computer's voices. */
export function sayMixed(text: string, key: string): void {
  stopHwVoice();
  const my = ++token;
  const runs = scriptRuns(text);
  if (!runs.length) return;
  setKey(key);
  let i = 0;
  const done = () => { if (my === token) setKey(null); };
  const next = async () => {
    if (my !== token) return;
    if (i >= runs.length) { done(); return; }
    const { text: piece, bcp } = runs[i++];
    try {
      const r = await api.hw.speak({ text: piece.slice(0, 1500), language: bcp });
      if (my !== token) return;
      if (r.ok && r.audioBase64) {
        audio = new Audio(`data:${r.mime || "audio/wav"};base64,${r.audioBase64}`);
        audio.onended = () => { audio = null; void next(); };
        audio.onerror = () => { audio = null; speakInLang(piece, bcp, () => void next()); };
        await audio.play();
        return;
      }
    } catch { /* no Sarvam voice: use the computer's voice below */ }
    if (my === token) speakInLang(piece, bcp, () => void next());
  };
  void next();
}

/** 🔊 Read this page: reads the visible text of the element `targetId` (buttons and hidden parts skipped). */
export function ReadPageButton({ targetId, label = "Read this page" }: { targetId: string; label?: string }) {
  const key = "page|" + targetId;
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  const on = speakingKey === key;
  const read = () => {
    const el = document.getElementById(targetId);
    if (!el) return;
    // Walk the visible text nodes, skipping buttons, so separate words never run together.
    const parts: string[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => ((n.parentElement?.closest("button, [aria-hidden='true'], .fm-sh-say, script, style")) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) { const t = (n.textContent || "").trim(); if (t) parts.push(t); }
    const text = parts.map((p) => (/[.!?।:,]$/.test(p) ? p : p + ".")).join(" ");
    sayMixed(text, key);
  };
  return (
    <button type="button" className={"fl-readpage" + (on ? " on" : "")} onClick={() => (on ? stopHwVoice() : read())}
      aria-label={on ? "Stop reading" : label}>
      {on ? "⏹ Stop" : `🔊 ${label}`}
    </button>
  );
}
