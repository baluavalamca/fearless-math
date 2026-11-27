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
