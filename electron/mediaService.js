/**
 * Media service — optional, online, key-gated. Two capabilities:
 *   1. Illustrated posters via OpenAI Images (gpt-image-1), CACHED on disk per
 *      concept+style so the same picture is reused (never regenerated) next time.
 *   2. Natural Indian voice via Sarvam AI TTS (bulbul), with the renderer falling
 *      back to the built-in browser voice whenever this is unavailable.
 *
 * Guardrails (same spirit as aiService):
 *  - Keys encrypted with Electron safeStorage when available.
 *  - Everything degrades to ok:false; the child never sees an error.
 *  - Images are cached as PNG files; a repeat request returns instantly, offline.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

let electron = null;
try { electron = require("electron"); } catch { /* plain node (tests) */ }

let dir = null;
let imgDir = null;
let ttsDir = null;
let settings = {
  // gpt-image-2 (2026) — near-perfect text rendering (incl. Hindi/Bengali), high quality.
  image: { enabled: false, keyStored: null, model: "gpt-image-2", size: "1536x864", quality: "high" },
  voice: { provider: "browser", keyStored: null, model: "bulbul:v3", speaker: "roopa", language: "en-IN", pace: 0.95, ver: 0 },
};

/* ---------------- init + settings ---------------- */
function init(dataDir) {
  dir = dataDir;
  imgDir = path.join(dir, "concept-images");
  ttsDir = path.join(dir, "tts-cache");
  fs.mkdirSync(imgDir, { recursive: true });
  fs.mkdirSync(ttsDir, { recursive: true });
  try {
    const saved = JSON.parse(fs.readFileSync(path.join(dir, "media-settings.json"), "utf8"));
    settings = { image: { ...settings.image, ...(saved.image || {}) }, voice: { ...settings.voice, ...(saved.voice || {}) } };
    // One-time upgrade: existing installs saved the old gpt-image-1 default before
    // there was a model chooser — jump them to the newest model + best quality.
    let changed = false;
    if ((saved.image?.ver || 0) < 2) {
      settings.image.model = "gpt-image-2";
      settings.image.quality = "high";
      settings.image.ver = 2;
      changed = true;
    }
    if ((saved.voice?.ver || 0) < 1) {
      // Upgrade older installs to bulbul:v3 (expressive, better quality).
      settings.voice.model = "bulbul:v3";
      settings.voice.ver = 1;
      changed = true;
    }
    if ((saved.voice?.ver || 0) < 2) {
      // Upgrade older installs to a warm, kid-friendly, top-rated female v3 voice.
      // Sarvam's own speaker guide (docs.sarvam.ai) rates "priya" as one of the two
      // best female speakers overall (alongside "ishita"), described as "Cheerful &
      // Engaging" and officially recommended for Hindi/Telugu/Marathi/Gujarati/English
      // — the languages this app speaks. Earlier installs may still be on Sarvam's
      // factory default ("shubh", a confident/bold MALE voice), which is what made
      // read-aloud sound harsh/robotic instead of like a warm story being told.
      settings.voice.speaker = "priya";
      settings.voice.ver = 2;
      changed = true;
    }
    if ((saved.voice?.ver || 0) < 3) {
      // Second pass, after direct feedback that "priya" still didn't sound like a
      // kid-friendly storyteller. Re-checked Sarvam's official Voices page and
      // Best-Practices speaker guide (docs.sarvam.ai) — both now publish a one-line
      // character tag plus a measured Critical-Error-Rate (CER) quality tier for
      // every bulbul:v3 speaker. "priya" is tagged "Cheerful & Engaging" — bright,
      // presenter-style energy, not a soft narrator. Of all 14 female voices,
      // "roopa" is the ONLY one tagged "Gentle & Soothing" — the warm, unhurried
      // bedtime-story register a "kid-friendly storytelling voice" actually needs —
      // and it's still Tier 2 "Good, safe for production" (CER 0.26%, vs. priya's
      // Tier 1 0.13%), so reliability stays high. Moving the default (and every
      // existing install) to it.
      settings.voice.speaker = "roopa";
      settings.voice.ver = 3;
      changed = true;
    }
    if (changed) saveSettings();
  } catch { settings.image.ver = 2; settings.voice.ver = 3; /* first run */ }
}
function saveSettings() {
  fs.writeFileSync(path.join(dir, "media-settings.json"), JSON.stringify(settings, null, 2));
}

function encryptKey(plain) {
  if (electron?.safeStorage?.isEncryptionAvailable()) {
    return "enc:" + electron.safeStorage.encryptString(plain).toString("base64");
  }
  return "b64:" + Buffer.from(plain, "utf8").toString("base64");
}
function decryptKey(stored) {
  if (!stored) return null;
  const kind = stored.slice(0, 4), data = stored.slice(4);
  try {
    if (kind === "enc:") return electron.safeStorage.decryptString(Buffer.from(data, "base64"));
    if (kind === "b64:") return Buffer.from(data, "base64").toString("utf8");
  } catch { /* corrupt */ }
  return null;
}

function configure(cfg = {}) {
  if (cfg.image) {
    const i = cfg.image;
    if (typeof i.enabled === "boolean") settings.image.enabled = i.enabled;
    if (i.model) settings.image.model = i.model;
    if (i.size) settings.image.size = i.size;
    if (i.quality) settings.image.quality = i.quality;
    if (i.apiKey) settings.image.keyStored = encryptKey(i.apiKey.trim());
    if (i.apiKey === "") settings.image.keyStored = null;
  }
  if (cfg.voice) {
    const v = cfg.voice;
    if (v.provider) settings.voice.provider = v.provider;   // "browser" | "sarvam"
    if (v.model) settings.voice.model = v.model;
    if (v.speaker) settings.voice.speaker = v.speaker;
    if (v.language) settings.voice.language = v.language;
    if (typeof v.pace === "number") settings.voice.pace = v.pace;
    if (v.apiKey) settings.voice.keyStored = encryptKey(v.apiKey.trim());
    if (v.apiKey === "") settings.voice.keyStored = null;
  }
  saveSettings();
  return status();
}

function status() {
  return {
    image: { enabled: settings.image.enabled, hasKey: !!settings.image.keyStored, model: settings.image.model, size: settings.image.size, quality: settings.image.quality },
    voice: { provider: settings.voice.provider, hasKey: !!settings.voice.keyStored, model: settings.voice.model, speaker: settings.voice.speaker, language: settings.voice.language, pace: settings.voice.pace },
  };
}

/* ---------------- image cache ---------------- */
function safeName(s) { return String(s || "").replace(/[^a-z0-9_-]+/gi, "_").slice(0, 80); }
function cachePath(conceptId, style) { return path.join(imgDir, `${safeName(conceptId)}__${safeName(style)}.png`); }

function readCached(conceptId, style) {
  const p = cachePath(conceptId, style);
  if (fs.existsSync(p)) {
    const b64 = fs.readFileSync(p).toString("base64");
    return { ok: true, cached: true, dataUrl: `data:image/png;base64,${b64}` };
  }
  return { ok: false, cached: false };
}

/** Return the cached poster if present (no network). */
function getCachedImage({ conceptId, style }) {
  return readCached(conceptId, style);
}

/** Pick a valid image size for the model. Only gpt-image-2 allows arbitrary
 *  (true 16:9) sizes; older models are restricted to a fixed landscape size. */
function sizeForModel(model) {
  return model === "gpt-image-2" ? "1536x864" /* 16:9 */ : "1536x1024" /* widest gpt-image-1 allows */;
}

/**
 * Generate (or reuse) an illustrated poster.
 * Reuses the cached PNG unless force=true. Requires an OpenAI key.
 */
async function generateImage({ conceptId, style, prompt, force }) {
  if (!force) {
    const hit = readCached(conceptId, style);
    if (hit.ok) return hit;
  }
  const key = decryptKey(settings.image.keyStored);
  if (!settings.image.enabled || !key) {
    return { ok: false, cached: false, error: "no-image-key" };
  }
  try {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: settings.image.model || "gpt-image-2",
        prompt: String(prompt || "").slice(0, 4000),
        size: sizeForModel(settings.image.model || "gpt-image-2"),
        quality: settings.image.quality || "high",
        n: 1,
      }),
    });
    if (!res.ok) {
      let msg = `http-${res.status}`;
      try { const j = await res.json(); msg = j?.error?.message || msg; } catch { /* ignore */ }
      return { ok: false, cached: false, error: msg };
    }
    const j = await res.json();
    const b64 = j?.data?.[0]?.b64_json;
    if (!b64) return { ok: false, cached: false, error: "empty-response" };
    fs.writeFileSync(cachePath(conceptId, style), Buffer.from(b64, "base64"));
    return { ok: true, cached: false, dataUrl: `data:image/png;base64,${b64}` };
  } catch (e) {
    return { ok: false, cached: false, error: String(e?.message || e) };
  }
}

/* ---------------- Sarvam TTS (with disk cache) ---------------- */
function ttsCachePath(hash) { return path.join(ttsDir, `${hash}.wav`); }

/** Convert text to speech via Sarvam. Returns base64 WAV, or ok:false to fall back.
 *  Identical requests are served from a disk cache — instant, offline, and free. */
const V2_SPEAKERS = new Set(["anushka", "manisha", "vidya", "arya", "abhilash", "karun", "hitesh"]);
// "roopa" — per Sarvam's official Voices + Best-Practices speaker guide, the only
// female v3 voice tagged "Gentle & Soothing" (every other warm/cheerful female
// voice, like "priya", is tagged for upbeat presenter energy, not soft narration).
// Still Tier 2 "Good, safe for production" on Sarvam's CER quality ranking
// (0.26% critical-error rate). Used both as the default AND as the safety-net
// fallback when a v2-only or unknown speaker name is requested on v3.
const V3_DEFAULT_SPEAKER = "roopa";
// Languages Bulbul speaks (docs.sarvam.ai text-to-speech).
const TTS_LANGS = new Set(["bn-IN", "en-IN", "gu-IN", "hi-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN"]);
const V3_FEMALE = "roopa";            // valid v3 gentle/soothing female fallback

async function sarvamTTS({ text, speaker, pace, temperature, language, anyProvider }) {
  const key = decryptKey(settings.voice.keyStored);
  // `anyProvider`: Homework pronunciation uses the Sarvam key whenever one is saved,
  // even if everyday read-aloud is set to the browser voice (only Sarvam speaks
  // Hindi/Telugu well on most PCs).
  if ((!anyProvider && settings.voice.provider !== "sarvam") || !key) return { ok: false, error: "no-voice-key" };
  const lang = TTS_LANGS.has(language) ? language : (settings.voice.language || "en-IN");
  const model = settings.voice.model || "bulbul:v3";
  const isV3 = model.includes("v3");
  // Pick + guard the speaker so it is always valid for the chosen model.
  let spk = (speaker || settings.voice.speaker || (isV3 ? V3_DEFAULT_SPEAKER : "anushka")).toLowerCase();
  if (isV3 && V2_SPEAKERS.has(spk)) spk = V3_FEMALE;         // v2-only name on v3 → map to a v3 voice
  if (!isV3 && !V2_SPEAKERS.has(spk)) spk = "anushka";       // v3 name on v2 → safe v2 voice
  const usePace = typeof pace === "number" ? pace : (settings.voice.pace || 0.95);
  const useTemp = typeof temperature === "number" ? temperature : 0.6;
  const clean = String(text || "").slice(0, isV3 ? 2400 : 1400);
  if (!clean) return { ok: false, error: "empty-text" };

  // Cache key = everything that changes the audio (incl. expressiveness).
  const hash = crypto.createHash("sha1")
    .update([clean, model, spk, lang, usePace, isV3 ? useTemp : ""].join("|"))
    .digest("hex");
  const cp = ttsCachePath(hash);
  if (fs.existsSync(cp)) {
    return { ok: true, cached: true, mime: "audio/wav", audioBase64: fs.readFileSync(cp).toString("base64") };
  }

  const body = {
    text: clean,
    target_language_code: lang,
    speaker: spk,
    model,
    pace: usePace,
    speech_sample_rate: 22050,
  };
  if (isV3) body.temperature = useTemp;          // v3: expressiveness
  // `enable_preprocessing` is a v2-ONLY parameter (Sarvam docs: "not available for
  // bulbul:v3" — sending it on a v3 request risks a 422). Bulbul v3 already does its
  // own number/date/abbreviation normalization, so nothing is lost by omitting it here.
  else body.enable_preprocessing = true;         // v2 only
  try {
    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      let msg = `http-${res.status}`;
      try { const j = await res.json(); msg = j?.error?.message || j?.message || msg; } catch { /* ignore */ }
      return { ok: false, error: msg };
    }
    const j = await res.json();
    const audio = j?.audios?.[0];
    if (!audio) return { ok: false, error: "empty-audio" };
    try { fs.writeFileSync(cp, Buffer.from(audio, "base64")); } catch { /* cache best-effort */ }
    return { ok: true, cached: false, mime: "audio/wav", audioBase64: audio };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}

/* ---------------- Sarvam Vision OCR (Document AI "parse") ----------------
 * Indic OCR built for Indian scripts (23 languages incl. te-IN, hi-IN, sa-IN). Chat
 * vision models misread Telugu print badly (whole words replaced), so Homework reads
 * Indic pages with this first and gives the exact text to the notes model.
 * Asynchronous: submit -> poll status -> fetch JSON results. ~0 cost to retry. */
const OCR_LANGS = new Set(["hi-IN", "te-IN", "sa-IN", "bn-IN", "ta-IN", "mr-IN", "gu-IN", "kn-IN", "ml-IN", "od-IN", "pa-IN", "en-IN"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Text of the Sarvam results JSON in reading order (shape-tolerant). Exported for tests. */
// Shape (Document AI "digitise" results): { documents: [{ pages: [{ blocks: [{ text,
// layout_tag, reading_order }] }] }] }. Headers, footers and page numbers are dropped;
// blocks are separated by a blank line so stanzas / paragraphs stay apart.
const OCR_SKIP = new Set(["header", "footer", "page-header", "page-footer", "page-number", "pagenumber"]);
function ocrText(j) {
  const docs = Array.isArray(j?.documents) ? j.documents : [j];
  const pages = docs.flatMap((d) => (Array.isArray(d?.pages) ? d.pages : []));
  const out = [];
  for (const p of pages) {
    const blocks = Array.isArray(p?.blocks) ? p.blocks : [];
    const sorted = [...blocks].sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0));
    for (const b of sorted) {
      if (OCR_SKIP.has(String(b?.layout_tag || "").toLowerCase())) continue;
      const t = typeof b?.text === "string" ? b.text.trim() : "";
      if (t) out.push(t);
    }
  }
  return out.join("\n\n").trim();
}

async function sarvamOcr({ imageBase64, mime, language, handwritten = false, timeoutMs = 120000 }) {
  const key = decryptKey(settings.voice.keyStored);
  if (!key) return { ok: false, error: "no-voice-key" };
  if (!OCR_LANGS.has(language)) return { ok: false, error: "unsupported-language" };
  const H = { "api-subscription-key": key };
  try {
    const form = new FormData();
    const ext = /png/i.test(mime) ? "png" : "jpg";
    form.append("file", new Blob([Buffer.from(imageBase64, "base64")], { type: ext === "png" ? "image/png" : "image/jpeg" }), `page.${ext}`);
    form.append("language", language);
    form.append("output_format", "md");
    form.append("content_type", handwritten ? "handwritten" : "printed");
    const sub = await fetch("https://api.sarvam.ai/doc-ai/v1/job/parse", { method: "POST", headers: H, body: form });
    if (!sub.ok) {
      let msg = `http-${sub.status}`;
      try { msg += ": " + (await sub.text()).slice(0, 300); } catch { /* body unreadable */ }
      return { ok: false, error: msg };
    }
    const { job_id: jobId } = await sub.json();
    if (!jobId) return { ok: false, error: "no-job" };
    const until = Date.now() + timeoutMs;
    let status = "pending";
    while (Date.now() < until) {
      await sleep(1500);
      const s = await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${jobId}/status`, { headers: H });
      if (!s.ok) continue;
      status = (await s.json())?.status;
      if (["completed", "partially_completed", "failed", "rejected"].includes(status)) break;
    }
    if (status !== "completed" && status !== "partially_completed") return { ok: false, error: "ocr-" + status };
    const r = await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${jobId}/results`, { headers: H });
    if (!r.ok) return { ok: false, error: `results-http-${r.status}` };
    const j = await r.json();
    if (process.env.FM_OCR_DEBUG) { try { fs.writeFileSync(path.join(dir, "ocr-last.json"), JSON.stringify(j, null, 1)); } catch { /* debug only */ } }
    const text = ocrText(j);
    return text ? { ok: true, text } : { ok: false, error: "ocr-empty" };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}

/* ---------------- Sarvam STT (speech -> text) ---------------- */
/** Transcribe spoken audio (base64 WAV) via Sarvam Saarika. Reuses the Sarvam
 *  voice key. Returns { ok, transcript } or { ok:false, error }. */
async function sarvamTranscribe({ audioBase64, mime, language, anyProvider }) {
  const key = decryptKey(settings.voice.keyStored);
  if ((!anyProvider && settings.voice.provider !== "sarvam") || !key) return { ok: false, error: "no-voice-key" };
  if (!audioBase64) return { ok: false, error: "no-audio" };
  try {
    const buf = Buffer.from(audioBase64, "base64");
    const form = new FormData();
    form.append("file", new Blob([buf], { type: mime || "audio/wav" }), "speech.wav");
    form.append("model", "saarika:v2.5");
    form.append("language_code", language || "unknown"); // "unknown" => auto-detect
    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": key },
      body: form,
    });
    if (!res.ok) {
      let msg = `http-${res.status}`;
      try { const j = await res.json(); msg = j?.error?.message || j?.message || msg; } catch { /* ignore */ }
      return { ok: false, error: msg };
    }
    const j = await res.json();
    const transcript = (j?.transcript ?? j?.text ?? "").trim();
    if (!transcript) return { ok: false, error: "empty-transcript" };
    return { ok: true, transcript, language: j?.language_code || null };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}

/* ---------------- Sarvam Translate (English word -> Telugu / Hindi) ---------------- */
/** Translate a short English word or phrase with Sarvam (built for Indian languages). Used to
 *  set the Telugu / Hindi words on AI-made chapter lessons. Reuses the Sarvam voice key.
 *  `target` is "te-IN" or "hi-IN". Returns the translation or null. */
async function sarvamTranslate(text, target) {
  const key = decryptKey(settings.voice.keyStored);
  if (!key || !text) return null;
  try {
    const res = await fetch("https://api.sarvam.ai/translate", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ input: String(text).slice(0, 200), source_language_code: "en-IN", target_language_code: target, model: "sarvam-translate:v1", mode: "formal" }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    return (j?.translated_text || "").trim() || null;
  } catch (e) {
    console.warn("sarvam translate failed:", String(e?.message || e)); // the word is then left out
    return null;
  }
}

/** Clear cached posters and/or voice audio. */
function clearCache(what = "all") {
  let removed = 0;
  const wipe = (d) => { try { for (const f of fs.readdirSync(d)) { fs.unlinkSync(path.join(d, f)); removed++; } } catch { /* ignore */ } };
  if (what === "all" || what === "images") wipe(imgDir);
  if (what === "all" || what === "tts") wipe(ttsDir);
  return { ok: true, removed };
}

function hasSarvamKey() { return !!settings.voice.keyStored; }

module.exports = { init, configure, status, getCachedImage, generateImage, sarvamTTS, sarvamTranscribe, sarvamOcr, sarvamTranslate, ocrText, hasSarvamKey, clearCache };
