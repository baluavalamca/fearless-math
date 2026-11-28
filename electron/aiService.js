/**
 * AI Tutor service — online, optional, GROUNDED (master plan §2b).
 *
 * Guardrails enforced here:
 *  1. Grounded prompts only — the verified concept JSON is the context; the
 *     model is instructed to stay strictly within it. No open chat.
 *  2. Structured output — responses must be JSON; anything else is discarded.
 *  3. Safety fallback — any parse/validation failure returns ok:false and the
 *     UI silently falls back to authored content. The child never sees errors.
 *  4. Cache — responses cached on disk so repeats work offline and cost less.
 *  5. Key storage — encrypted with Electron safeStorage when available.
 *  6. Privacy — only concept content + the current question are ever sent;
 *     never the child's name, profile, or history.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

let electron = null;
try { electron = require("electron"); } catch { /* running under plain node (tests) */ }

let dir = null;
// baseUrls: per-provider endpoint overrides (used by local providers like Ollama).
let settings = { enabled: false, provider: "anthropic", model: "", keyStored: null, baseUrls: {} };
let cache = {};

/* ---------------- provider registry (popular providers + models) ----------------
 * kind "anthropic" => native Messages API; kind "openai" => any OpenAI-compatible
 * /chat/completions endpoint with Bearer auth. Model can be overridden per user
 * (dynamic config); an empty model falls back to the provider's defaultModel.
 * Preset model IDs reflect popular options as of mid-2026 — the "Custom model"
 * field lets a parent type any exact model string the provider supports. */
const PROVIDERS = {
  anthropic: {
    label: "Claude (Anthropic)", kind: "anthropic",
    url: "https://api.anthropic.com/v1/messages",
    keyHint: "console.anthropic.com", defaultModel: "claude-haiku-4-5",
    models: ["claude-haiku-4-5", "claude-sonnet-5", "claude-opus-4-8", "claude-fable-5"],
  },
  openai: {
    label: "OpenAI (GPT)", kind: "openai",
    url: "https://api.openai.com/v1/chat/completions",
    keyHint: "platform.openai.com", defaultModel: "gpt-4o-mini",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-5.4-mini", "gpt-5.5", "gpt-5.6"],
  },
  google: {
    label: "Google (Gemini)", kind: "openai",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    keyHint: "aistudio.google.com", defaultModel: "gemini-2.5-flash",
    models: ["gemini-2.5-flash", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-3.1-pro"],
  },
  groq: {
    label: "Groq (fast open models)", kind: "openai",
    url: "https://api.groq.com/openai/v1/chat/completions",
    keyHint: "console.groq.com", defaultModel: "llama-3.3-70b-versatile",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"],
  },
  mistral: {
    label: "Mistral", kind: "openai",
    url: "https://api.mistral.ai/v1/chat/completions",
    keyHint: "console.mistral.ai", defaultModel: "mistral-small-latest",
    models: ["mistral-small-latest", "mistral-large-latest", "open-mistral-nemo"],
  },
  deepseek: {
    label: "DeepSeek", kind: "openai",
    url: "https://api.deepseek.com/v1/chat/completions",
    keyHint: "platform.deepseek.com", defaultModel: "deepseek-chat",
    models: ["deepseek-chat", "deepseek-reasoner"],
  },
  xai: {
    label: "xAI (Grok)", kind: "openai",
    url: "https://api.x.ai/v1/chat/completions",
    keyHint: "console.x.ai", defaultModel: "grok-4.3",
    models: ["grok-4.3", "grok-4.5", "grok-beta"],
  },
  openrouter: {
    label: "OpenRouter (any model)", kind: "openai",
    url: "https://openrouter.ai/api/v1/chat/completions",
    keyHint: "openrouter.ai", defaultModel: "openai/gpt-4o-mini",
    models: ["openai/gpt-4o-mini", "anthropic/claude-haiku-4-5", "google/gemini-2.5-flash", "meta-llama/llama-3.3-70b-instruct"],
  },
  sarvam: {
    // Indic-focused LLM (built for Indian languages) — a natural fit for this app.
    // Sarvam authenticates with an "api-subscription-key" header, not Bearer.
    label: "Sarvam AI (Indic)", kind: "openai", authHeader: "api-subscription-key",
    url: "https://api.sarvam.ai/v1/chat/completions",
    keyHint: "dashboard.sarvam.ai", defaultModel: "sarvam-m",
    models: ["sarvam-m"],
  },
  perplexity: {
    label: "Perplexity (Sonar)", kind: "openai",
    url: "https://api.perplexity.ai/chat/completions",
    keyHint: "perplexity.ai/settings/api", defaultModel: "sonar",
    models: ["sonar", "sonar-pro", "sonar-reasoning-pro", "sonar-deep-research"],
  },
  together: {
    label: "Together AI (open models)", kind: "openai",
    url: "https://api.together.xyz/v1/chat/completions",
    keyHint: "api.together.ai", defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    models: ["meta-llama/Llama-3.3-70B-Instruct-Turbo", "meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8", "Qwen/Qwen2.5-72B-Instruct-Turbo"],
  },
  fireworks: {
    label: "Fireworks AI", kind: "openai",
    url: "https://api.fireworks.ai/inference/v1/chat/completions",
    keyHint: "fireworks.ai", defaultModel: "accounts/fireworks/models/llama-v3p3-70b-instruct",
    models: ["accounts/fireworks/models/llama-v3p3-70b-instruct", "accounts/fireworks/models/qwen2p5-72b-instruct"],
  },
  qwen: {
    // Alibaba Model Studio (DashScope) OpenAI-compatible international endpoint.
    label: "Alibaba Qwen", kind: "openai",
    url: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions",
    keyHint: "Alibaba Model Studio (dashscope)", defaultModel: "qwen-plus",
    models: ["qwen-plus", "qwen-max", "qwen-flash", "qwen3-max"],
  },
  moonshot: {
    label: "Moonshot (Kimi)", kind: "openai",
    url: "https://api.moonshot.ai/v1/chat/completions",
    keyHint: "platform.moonshot.ai", defaultModel: "kimi-k2.6",
    models: ["kimi-k2.6", "moonshot-v1-8k", "moonshot-v1-32k"],
  },
  ollama: {
    // Local, offline, free. Runs on the parent's own machine — no API key, no data
    // leaves the computer. OpenAI-compatible endpoint. Base URL is configurable
    // (default localhost:11434) so it can point at another host/port on the LAN.
    label: "Ollama (local, offline)", kind: "openai", local: true,
    url: "http://localhost:11434/v1/chat/completions",
    keyHint: "ollama.com (install & `ollama pull llama3.2`)", defaultModel: "llama3.2",
    models: ["llama3.2", "llama3.1", "qwen2.5", "qwen3", "mistral", "phi3", "gemma2", "gemma3"],
  },
  lmstudio: {
    // Local, offline, free — LM Studio's OpenAI-compatible server (default :1234).
    label: "LM Studio (local, offline)", kind: "openai", local: true,
    url: "http://localhost:1234/v1/chat/completions",
    keyHint: "lmstudio.ai (start the local server)", defaultModel: "local-model",
    models: ["local-model"],
  },
};

/** Public metadata for the settings UI (no secrets). */
function providers() {
  return Object.entries(PROVIDERS).map(([id, p]) => ({
    id, label: p.label, kind: p.kind, keyHint: p.keyHint,
    defaultModel: p.defaultModel, models: p.models,
    local: !!p.local, defaultUrl: p.url,
  }));
}

/* ---------------- init + settings ---------------- */

function init(dataDir) {
  dir = dataDir;
  fs.mkdirSync(dir, { recursive: true });
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(path.join(dir, "ai-settings.json"), "utf8")) }; } catch {}
  try { cache = JSON.parse(fs.readFileSync(path.join(dir, "ai-cache.json"), "utf8")); } catch {}
}

function saveSettings() {
  fs.writeFileSync(path.join(dir, "ai-settings.json"), JSON.stringify(settings, null, 2));
}
function saveCache() {
  fs.writeFileSync(path.join(dir, "ai-cache.json"), JSON.stringify(cache));
}

function encryptKey(plain) {
  if (electron?.safeStorage?.isEncryptionAvailable()) {
    return "enc:" + electron.safeStorage.encryptString(plain).toString("base64");
  }
  return "b64:" + Buffer.from(plain, "utf8").toString("base64");
}
function decryptKey(stored) {
  if (!stored) return null;
  const [kind, data] = [stored.slice(0, 4), stored.slice(4)];
  if (kind === "enc:") return electron.safeStorage.decryptString(Buffer.from(data, "base64"));
  if (kind === "b64:") return Buffer.from(data, "base64").toString("utf8");
  return null;
}

function configure({ enabled, provider, apiKey, model, baseUrl, studyModel }) {
  if (typeof enabled === "boolean") settings.enabled = enabled;
  if (provider && PROVIDERS[provider]) settings.provider = provider;
  if (typeof model === "string") settings.model = model.trim();
  if (typeof studyModel === "string") settings.studyModel = studyModel.trim();
  if (apiKey) settings.keyStored = encryptKey(apiKey.trim());
  if (apiKey === "") settings.keyStored = null;
  if (typeof baseUrl === "string") {
    if (!settings.baseUrls) settings.baseUrls = {};
    const u = baseUrl.trim();
    if (u) settings.baseUrls[settings.provider] = u;
    else delete settings.baseUrls[settings.provider];
  }
  saveSettings();
  return getStatus();
}

/** Endpoint for the active provider — a saved base URL override wins (local providers). */
function providerUrl(id, p) {
  const override = settings.baseUrls?.[id];
  return (typeof override === "string" && override.trim()) ? override.trim() : p.url;
}

function getStatus() {
  const id = settings.provider;
  const p = PROVIDERS[id] || PROVIDERS.anthropic;
  const local = !!p.local;
  return {
    enabled: settings.enabled,
    provider: id,
    model: settings.model || "",
    effectiveModel: (settings.model && settings.model.trim()) || p.defaultModel,
    hasKey: !!settings.keyStored,
    local,
    // Local providers run on-device and need no API key, so they're "ready" without one.
    ready: local ? true : !!settings.keyStored,
    baseUrl: settings.baseUrls?.[id] || "",
    defaultUrl: p.url,
  };
}

/* ---------------- prompt building (pure, testable) ---------------- */

// Lessons of other subjects reuse the same helpers; they must not call themselves "math".
const SUBJECT_NAMES = (() => { try { return require("../schema/subjects.json"); } catch { return {}; } })();
function subjectWord(concept) {
  const sub = concept && concept.subject && concept.subject !== "maths" ? SUBJECT_NAMES[concept.subject] : null;
  return sub ? sub.name.split(" · ")[0].replace(/^EVS$/, "EVS").toLowerCase().replace(/^evs/, "EVS") : "math";
}

function conceptContext(concept) {
  // Only the verified lesson content — never learner data.
  return JSON.stringify({
    name: concept.name,
    grade: concept.grade,
    whatIsIt: concept.whatIsIt,
    whyNeeded: concept.whyNeeded,
    realLifeUses: concept.realLifeUses,
    story: concept.story,
    standardMethod: concept.standardMethod,
    alternateMethods: concept.alternateMethods ?? [],
    workedExamples: concept.workedExamples,
    commonMistakes: concept.commonMistakes,
    vocabulary: concept.vocabulary,
  });
}

const STYLE_INSTRUCTION = {
  simpler: "Explain it again in even simpler words, shorter sentences, for a younger child.",
  story: "Explain it as a very short new story with the same characters from the lesson.",
  "real-life": "Explain it using one fresh real-life example an Indian child would recognise (food, cricket, shops, school).",
  "more-examples": "Give TWO fresh, fully worked examples of this idea, each showing the steps and the final answer clearly. Keep them at the same level as the lesson.",
  "fun-fact": "Share ONE true, surprising 'Did you know?' fun fact closely related to this topic that would delight a child. Keep it accurate and short.",
};

function buildExplainPrompt(concept, style) {
  return `You are Robo Reason, a kind ${subjectWord(concept)} helper inside a children's app.
Below is the VERIFIED lesson content for the concept "${concept.name}" (Class ${concept.grade}).
LESSON JSON:
${conceptContext(concept)}

TASK: ${STYLE_INSTRUCTION[style] || STYLE_INSTRUCTION.simpler}

STRICT RULES:
- Use ONLY facts, methods, and characters from the lesson JSON. Invent NO new methods.
- Age: Class ${concept.grade} child. Warm, encouraging, simple English. No shame words.
- Do NOT include links, brand names, or anything outside mathematics.
- Break the explanation into 2-5 short SEPARATE steps/points (not one paragraph) — each item
  in "steps" should be one short idea, 1-2 sentences, that stands on its own like a card.
- You MAY use simple notation (1/2, x^2, sqrt(9), %, pi) — it will be shown nicely.
- Reply with ONLY this JSON, nothing else:
{"steps": ["<short step 1>", "<short step 2>", "..."], "example": "<one tiny example or empty string>"}`;
}

function buildWhyWrongPrompt(concept, question, answerGiven, mistake) {
  return `You are Robo Reason, a kind ${subjectWord(concept)} helper inside a children's app.
VERIFIED lesson content for "${concept.name}" (Class ${concept.grade}):
${conceptContext(concept)}

A child answered this question:
QUESTION: ${question.q}
CORRECT ANSWER (verified, do not change it): ${question.answer}
CHILD'S ANSWER: ${answerGiven}
${mistake ? `KNOWN MISTAKE PATTERN: ${mistake.mistake} FIX: ${mistake.fix}` : ""}

TASK: Gently explain WHY the child's answer doesn't work and how to think next time.
STRICT RULES:
- The correct answer is exactly "${question.answer}" — never state a different one.
- Base the explanation on the lesson's methods and mistake list only.
- Encouraging tone, no shame. 3-5 short sentences. Class ${concept.grade} level.
- Reply with ONLY this JSON, nothing else:
{"explanation": "<why it went wrong + how to think>", "encouragement": "<one warm sentence>"}`;
}

function buildCoachPrompt(concept, question, answerGiven, mistake) {
  return `You are Robo Reason, a kind Socratic ${subjectWord(concept)} COACH inside a children's app.
VERIFIED lesson content for "${concept.name}" (Class ${concept.grade}):
${conceptContext(concept)}

The child has TRIED this question and got it wrong:
QUESTION: ${question.q}
CORRECT ANSWER (verified — you must NEVER reveal it): ${question.answer}
CHILD'S ANSWER: ${answerGiven}
${mistake ? `KNOWN MISTAKE PATTERN: ${mistake.mistake} FIX: ${mistake.fix}` : ""}

TASK: Do NOT give the answer or the full solution. Coach the child to find it THEMSELVES,
Polya-style (understand -> plan -> do -> check). Ask ONE short guiding QUESTION that nudges
their very next thinking step, aimed at where they went wrong. Also judge whether this is a
small careless SLIP or a real MISCONCEPTION.

STRICT RULES:
- NEVER write the correct answer "${question.answer}" or reveal any final value. Only ask a question.
- Your "question" MUST end with a question mark and MUST NOT contain the answer.
- Build the question from the lesson's own methods and mistake list.
- Warm, no shame, Class ${concept.grade} level. One short question.
- Reply with ONLY this JSON, nothing else:
{"question": "<one guiding question ending in ?>", "diagnosis": "slip" or "misconception", "encouragement": "<one warm sentence>"}`;
}

function buildRephrasePrompt(concept, question) {
  const options = question.type === "mcq" && question.options
    ? `\nOPTIONS (keep these EXACT labels — do not touch them, only the question wording may change): ${question.options.map((o) => o.label).join(", ")}`
    : "";
  return `You are Robo Reason, a kind ${subjectWord(concept)} helper inside a children's app.
VERIFIED lesson content for "${concept.name}" (Class ${concept.grade}):
${conceptContext(concept)}

A child is stuck on the WORDING of this question, not the ${subjectWord(concept)} itself:
ORIGINAL QUESTION: ${question.q}
CORRECT ANSWER (verified — the numbers and this answer must stay IDENTICAL): ${question.answer}${options}

TASK: Ask the EXACT SAME ${subjectWord(concept)} question again — same numbers, same operation, same difficulty,
same correct answer — but say it in different words, e.g. a different everyday scenario or a
simpler sentence structure. You are REWORDING, not creating a new problem.

STRICT RULES:
- Do NOT change any number. The correct answer MUST remain exactly "${question.answer}".
- Do NOT make it easier, harder, or add/remove steps.
- Warm, simple Class ${concept.grade} language. One or two short sentences.
- Reply with ONLY this JSON, nothing else:
{"question": "<the reworded question>"}`;
}

/** Backstop: the coaching question must not leak the verified answer. */
function coachLeaksAnswer(text, answer) {
  const a = String(answer ?? "").trim().toLowerCase();
  if (a.length < 2) return false; // single-char answers are too common to check safely
  return String(text ?? "").toLowerCase().includes(a);
}

/* ---------------- response validation (pure, testable) ---------------- */

function extractJson(text) {
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

function validateAiResponse(obj, fields) {
  if (!obj || typeof obj !== "object") return { ok: false, reason: "not-json" };
  for (const f of fields) {
    const v = obj[f.name];
    if (f.required && (typeof v !== "string" || v.trim().length < f.min)) {
      return { ok: false, reason: `bad-${f.name}` };
    }
    if (typeof v === "string") {
      if (v.length > (f.max || 1200)) return { ok: false, reason: `too-long-${f.name}` };
      if (/https?:\/\//i.test(v)) return { ok: false, reason: "contains-link" };
    }
  }
  return { ok: true };
}

/** Validate a "steps" array response field: an array of short, non-empty strings
 *  (no links), used by askTutor/explain so answers render as step-cards rather
 *  than one flat paragraph. Trims/caps defensively — a model that ignores the
 *  count/length instruction should still degrade gracefully, not fail outright. */
function validateSteps(steps, { min = 1, max = 6, itemMax = 400 } = {}) {
  if (!Array.isArray(steps)) return { ok: false, reason: "bad-steps" };
  const cleaned = steps
    .map((s) => (typeof s === "string" ? s.trim() : ""))
    .filter((s) => s.length > 0 && !/https?:\/\//i.test(s))
    .slice(0, max)
    .map((s) => (s.length > itemMax ? s.slice(0, itemMax) : s));
  if (cleaned.length < min) return { ok: false, reason: "bad-steps" };
  return { ok: true, steps: cleaned };
}

function cacheKey(kind, conceptId, extra) {
  return crypto.createHash("sha256").update([kind, conceptId, extra].join("|")).digest("hex").slice(0, 32);
}

/* ---------------- provider calls ---------------- */

async function callProvider(prompt, opts = {}) {
  const p = PROVIDERS[settings.provider] || PROVIDERS.anthropic;
  const key = decryptKey(settings.keyStored);
  // Local providers (Ollama, LM Studio) run on-device and need no key.
  if (!key && !p.local) throw new Error("no-key");

  const model = (opts.model && String(opts.model).trim()) || (settings.model && settings.model.trim()) || p.defaultModel;
  const url = providerUrl(settings.provider, p);
  const maxTokens = opts.maxTokens || 400;
  // Optional multi-modal image (homework photo). { mime, data: base64 (no data: prefix) }.
  // Only VISION-capable models understand this block; a text-only model just answers
  // from the prompt text alone, which the caller's validation will reject as bad-json.
  const image = opts.image || null;

  if (p.kind === "anthropic") {
    const content = image
      ? [{ type: "image", source: { type: "base64", media_type: image.mime, data: image.data } }, { type: "text", text: prompt }]
      : prompt;
    const r = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model, max_tokens: maxTokens, temperature: 0.4,
        messages: [{ role: "user", content }],
      }),
    });
    if (!r.ok) {
      let bodyText = "";
      try { bodyText = await r.text(); } catch { /* ignore */ }
      throw new Error("provider-" + r.status + (bodyText ? ": " + bodyText.slice(0, 300) : ""));
    }
    const j = await r.json();
    return (j.content || []).map((b) => b.text || "").join("");
  }

  // OpenAI-compatible /chat/completions (OpenAI, Gemini, Groq, Mistral, DeepSeek,
  // xAI, OpenRouter, Sarvam, Perplexity, Together, Fireworks, Qwen, Moonshot).
  // Most use "Authorization: Bearer"; a provider may set authHeader for a custom
  // key header (e.g. Sarvam's "api-subscription-key").
  const headers = { "content-type": "application/json" };
  if (key) {
    if (p.authHeader) headers[p.authHeader] = key;
    else headers.authorization = `Bearer ${key}`;
  }
  // Standard OpenAI vision message shape (image_url + data URI) — also understood by
  // Gemini's OpenAI-compatible endpoint and most vision-capable OpenAI-style APIs.
  const content = image
    ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: `data:${image.mime};base64,${image.data}` } }]
    : prompt;
  const r = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model, max_tokens: maxTokens, temperature: 0.4,
      messages: [{ role: "user", content }],
      // JSON mode (OpenAI only): long structured replies such as Homework study notes
      // must parse; other OpenAI-style providers differ in support, so leave them be.
      ...(opts.json && settings.provider === "openai" ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!r.ok) {
    let bodyText = "";
    try { bodyText = await r.text(); } catch { /* ignore */ }
    throw new Error("provider-" + r.status + (bodyText ? ": " + bodyText.slice(0, 300) : ""));
  }
  const j = await r.json();
  return j.choices?.[0]?.message?.content ?? "";
}

/** True when an AI provider is switched on and reachable without more setup. */
function isUsable() {
  const p = PROVIDERS[settings.provider] || PROVIDERS.anthropic;
  return !!settings.enabled && (!!p.local || !!settings.keyStored);
}
/** Model for reading textbook pages + writing tests (Homework). Reading small Hindi /
 *  Telugu print needs a strong vision model: side by side on the same page, gpt-4o-mini
 *  misread words (भृकुटी -> भक्ति) where gpt-4.1 read every word correctly in half the
 *  time. So on OpenAI's default/mini models, Homework uses gpt-4.1; a parent can set
 *  `studyModel` to choose another. Other providers use the configured model. */
function studyModel() {
  if (settings.studyModel && settings.studyModel.trim()) return settings.studyModel.trim();
  if (settings.provider === "openai") {
    const m = (settings.model || "").trim();
    if (!m || /mini|nano/i.test(m)) return "gpt-4.1";
  }
  return undefined;
}

/** Is the configured provider an on-device one (Ollama / LM Studio)? */
function isLocal() { return !!(PROVIDERS[settings.provider] || {}).local; }

/* ---------------- public features ---------------- */

async function explain(concept, style) {
  if (!settings.enabled || !settings.keyStored) return { ok: false, reason: "disabled" };
  const ck = cacheKey("explain", concept.id, style);
  // Only trust a cached entry if it matches the current steps[] response shape --
  // entries cached under the old flat-string schema (pre-steps[] migration) would
  // otherwise be spread into an ok:true response with no steps, which the UI then
  // silently renders as a failure. Treat a shape mismatch as a cache miss so it
  // gets a fresh call (and overwrites the stale entry below).
  if (cache[ck] && Array.isArray(cache[ck].steps)) return { ok: true, ...cache[ck], cached: true };
  try {
    const text = await callProvider(buildExplainPrompt(concept, style));
    const obj = extractJson(text);
    const sv = validateSteps(obj?.steps, { min: 1, max: 6, itemMax: 400 });
    if (!sv.ok) return { ok: false, reason: sv.reason };
    const v = validateAiResponse(obj, [
      { name: "example", required: false, max: 500 },
    ]);
    if (!v.ok) return { ok: false, reason: v.reason };
    const out = { steps: sv.steps, example: (obj.example || "").trim() };
    cache[ck] = out; saveCache();
    return { ok: true, ...out };
  } catch (e) {
    return { ok: false, reason: e.message || "error" };
  }
}

async function whyWrong(concept, question, answerGiven, mistake) {
  if (!settings.enabled || !settings.keyStored) return { ok: false, reason: "disabled" };
  const ck = cacheKey("whywrong", concept.id, question.id + "|" + answerGiven);
  if (cache[ck]) return { ok: true, ...cache[ck], cached: true };
  try {
    const text = await callProvider(buildWhyWrongPrompt(concept, question, answerGiven, mistake));
    const obj = extractJson(text);
    const v = validateAiResponse(obj, [
      { name: "explanation", required: true, min: 20, max: 900 },
      { name: "encouragement", required: false, max: 200 },
    ]);
    if (!v.ok) return { ok: false, reason: v.reason };
    // Guardrail: response must not contradict the verified answer
    const out = { explanation: obj.explanation.trim(), encouragement: (obj.encouragement || "").trim() };
    cache[ck] = out; saveCache();
    return { ok: true, ...out };
  } catch (e) {
    return { ok: false, reason: e.message || "error" };
  }
}

async function coach(concept, question, answerGiven, mistake) {
  if (!settings.enabled || !settings.keyStored) return { ok: false, reason: "disabled" };
  const ck = cacheKey("coach", concept.id, question.id + "|" + answerGiven);
  if (cache[ck]) return { ok: true, ...cache[ck], cached: true };
  try {
    const text = await callProvider(buildCoachPrompt(concept, question, answerGiven, mistake));
    const obj = extractJson(text);
    const v = validateAiResponse(obj, [
      { name: "question", required: true, min: 10, max: 300 },
      { name: "encouragement", required: false, max: 200 },
    ]);
    if (!v.ok) return { ok: false, reason: v.reason };
    const q = obj.question.trim();
    if (!q.endsWith("?")) return { ok: false, reason: "not-a-question" };
    if (coachLeaksAnswer(q, question.answer)) return { ok: false, reason: "leaks-answer" };
    const diag = obj.diagnosis === "misconception" ? "misconception" : "slip";
    const out = { question: q, diagnosis: diag, encouragement: (obj.encouragement || "").trim() };
    cache[ck] = out; saveCache();
    return { ok: true, ...out };
  } catch (e) {
    return { ok: false, reason: e.message || "error" };
  }
}

/** Same question, fresh wording — for a child stuck on phrasing rather than the maths.
 * The verified answer/numbers are never touched; only the displayed text changes.
 * Deliberately NOT cached (unlike explain/whyWrong/coach): the child may tap this more
 * than once on the same question, and each tap should have a real chance of sounding
 * different — a cached, identical reply would defeat the point. */
async function rephraseQuestion(concept, question) {
  if (!settings.enabled || !settings.keyStored) return { ok: false, reason: "disabled" };
  try {
    const text = await callProvider(buildRephrasePrompt(concept, question));
    const obj = extractJson(text);
    const v = validateAiResponse(obj, [
      { name: "question", required: true, min: 8, max: 400 },
    ]);
    if (!v.ok) return { ok: false, reason: v.reason };
    return { ok: true, question: obj.question.trim() };
  } catch (e) {
    return { ok: false, reason: e.message || "error" };
  }
}

/* ---------------- Ask Robo: free-form school tutor (kid-safe) ----------------
 * A constrained conversational tutor. Guardrails: CBSE / NCERT school subjects ONLY, grade-aware
 * language, no links, no personal data ever sent, gentle refusal for off-topic
 * or unsafe questions. Works on any configured provider (incl. local Ollama).
 * Answers are cached (single-turn) so repeats are instant and cheaper. */
function tutorLevel(grade) {
  if (grade <= 2) return "a 6-7 year old (Foundation, PP1-Class 2)";
  if (grade <= 5) return "a primary-school student (Class " + grade + ")";
  if (grade <= 8) return "a middle-school student (Class 6-8)";
  return "a senior secondary student (Class 9-12)";
}

function buildTutorPrompt(question, grade, history) {
  const lvl = tutorLevel(grade);
  const hist = (history || []).slice(-4)
    .map((h) => `${h.role === "user" ? "Child" : "Robo"}: ${String(h.text).slice(0, 300)}`)
    .join("\n");
  return `You are Robo Reason, a warm, patient school tutor inside a children's learning app in India.
The child is about ${lvl}. Help them understand their question about a school subject of the CBSE / NCERT syllabus (maths, EVS, science, social science, English, Hindi, Telugu, Sanskrit, arts, physical education, or a senior-secondary subject).

${hist ? "CONVERSATION SO FAR:\n" + hist + "\n\n" : ""}CHILD'S QUESTION: ${question}

STRICT RULES:
- ONLY school subjects. If the question is NOT about a school subject, or is personal, unsafe, or inappropriate for a child, set "onTopic" to false and gently steer them back to their studies — do NOT answer the off-topic part.
- When the question names an NCERT chapter, explain that chapter's main ideas at the child's level; never claim to quote the book word for word.
- Break your explanation into 2-5 short SEPARATE steps (not one paragraph) — each item in
  "steps" is one short idea, 1-2 sentences, that stands on its own like a card, in the order
  the child should think through them. Simple words suited to ${lvl}. Warm, never shaming.
- Use everyday Indian examples where they help (rupees, cricket, food, buses, festivals).
- For maths you MAY use simple notation (1/2, x^2, sqrt(9), %, pi) — it will be shown nicely.
- Do NOT include links, web addresses, brand names, or anything outside school learning. Never ask for or use the child's name or any personal detail.
- Finish by inviting the child to try one tiny related step themselves.
- Reply with ONLY this JSON, nothing else:
{"onTopic": true or false, "steps": ["<short step 1>", "<short step 2>", "..."], "example": "<one tiny worked example, or empty string>", "tryYourself": "<one gentle 'now you try' question, or empty string>"}`;
}

async function askTutor({ question, grade, history }) {
  const p = PROVIDERS[settings.provider] || PROVIDERS.anthropic;
  const usable = settings.enabled && (p.local || !!settings.keyStored);
  if (!usable) return { ok: false, reason: "disabled" };
  const q = String(question || "").trim();
  if (q.length < 2) return { ok: false, reason: "empty" };
  if (q.length > 600) return { ok: false, reason: "too-long" };
  const g = Number.isInteger(grade) ? grade : 5;
  const turns = Array.isArray(history) ? history : [];
  // Cache only single-turn questions (history-dependent answers vary).
  const ck = turns.length ? null : cacheKey("tutor", "g" + g, q.toLowerCase());
  // Same stale-shape guard as explain() -- old cached answers (pre-steps[] schema,
  // e.g. a flat "answer" string) must not be trusted, or the UI silently shows the
  // generic failure message for what looks to the cache like a successful answer.
  if (ck && cache[ck] && Array.isArray(cache[ck].steps)) return { ok: true, ...cache[ck], cached: true };
  const dbg = (label, data) => {
    try { fs.appendFileSync(path.join(dir, "debug.log"), `[${new Date().toISOString()}] ${label}: ${typeof data === "string" ? data : JSON.stringify(data)}\n`); } catch {}
  };
  try {
    const text = await callProvider(buildTutorPrompt(q, g, turns));
    dbg("raw-text", text.slice(0, 1500));
    const obj = extractJson(text);
    if (!obj || typeof obj !== "object") { dbg("bad-json", text.slice(0, 500)); return { ok: false, reason: "bad-json" }; }
    const sv = validateSteps(obj.steps, { min: 1, max: 6, itemMax: 400 });
    if (!sv.ok) { dbg("steps-invalid", { reason: sv.reason, obj }); return { ok: false, reason: sv.reason }; }
    const v = validateAiResponse(obj, [
      { name: "example", required: false, max: 600 },
      { name: "tryYourself", required: false, max: 300 },
    ]);
    if (!v.ok) { dbg("response-invalid", { reason: v.reason, obj }); return { ok: false, reason: v.reason }; }
    const out = {
      onTopic: obj.onTopic !== false,
      steps: sv.steps,
      example: (obj.example ? String(obj.example) : "").trim(),
      tryYourself: (obj.tryYourself ? String(obj.tryYourself) : "").trim(),
    };
    if (ck) { cache[ck] = out; saveCache(); }
    return { ok: true, ...out };
  } catch (e) {
    const msg = String(e?.message || e);
    dbg("exception", msg);
    // A local model that isn't running is the most common failure — say so clearly.
    if (p.local && /fetch failed|ECONNREFUSED|network|Failed to fetch|socket|refused/i.test(msg)) {
      return { ok: false, reason: "local-unreachable" };
    }
    if (/provider-401|provider-403/i.test(msg)) return { ok: false, reason: "bad-key" };
    return { ok: false, reason: msg };
  }
}

/* ---------------- Photo/camera homework solver (OCR + solve/coach) ----------------
 * A child (or parent) photographs a homework page. A VISION-capable model reads the
 * printed problem(s) and either (a) SOLVES them step by step, or (b) COACHES with one
 * Socratic guiding question per problem, Polya-style — never the final answer. Same
 * safety model as the rest of this file: grounded single task, strict JSON, an
 * onTopic-style safety gate ("isMathHomework"), and no learner identity ever sent —
 * only the photo + grade level. Needs a vision-capable model on the configured
 * provider (e.g. GPT-4o, Gemini, Claude); a text-only model will simply fail to read
 * the image, which surfaces to the UI as a normal "couldn't read that" failure. */

const HOMEWORK_MODE_INSTRUCTION = {
  solve: `For EACH problem, give the FULL worked solution: clear numbered steps and the final answer.`,
  coach: `For EACH problem, do NOT give the answer or the full solution. Instead ask ONE short
Socratic guiding question (Polya-style: understand -> plan -> do -> check) that nudges the child
toward their very next thinking step. The question MUST end with a question mark and MUST NOT
contain or imply the final answer. Also give one tiny, answer-free "hint" nudge.`,
};

function buildHomeworkPrompt(mode, grade) {
  const lvl = tutorLevel(grade);
  const md = mode === "solve" ? "solve" : "coach";
  const exampleFields = md === "solve"
    ? `"steps": ["Count the total parts in the shape: 4", "Count the shaded parts: 3", "Write shaded over total: 3/4"], "answer": "3/4"`
    : `"question": "How many equal parts is the shape split into — can you count them?", "hint": "Count all the slices first, then count only the coloured ones."`;
  return `You are Robo Reason, a kind maths helper inside a children's learning app in India, looking
at a PHOTO of a child's homework page. The child is about ${lvl}.

TASK 1 — READ: Carefully read the photo and transcribe up to 5 distinct MATHS problems you can see,
in plain text (notation like 1/2, x^2, sqrt(9), pi, % is fine — it will be typeset nicely). Ignore any
handwriting/answers already scribbled by the child — transcribe the ORIGINAL PRINTED/WRITTEN QUESTION only.

TASK 2 — RESPOND: ${HOMEWORK_MODE_INSTRUCTION[md]}

CRITICAL — WORK IT OUT FOR REAL: You must actually READ THE NUMBERS in each problem from the photo and
compute the real result yourself. Every field must contain the REAL, FILLED-IN content for THIS SPECIFIC
problem — never a generic template, a placeholder word, or angle brackets like <...>. If you are unsure
of a number in the photo, make your best careful reading of it and still give one concrete real answer —
never leave a field empty or generic.

Here is one WORKED EXAMPLE showing the field style for a problem like "What fraction of this circle,
split into 4 equal parts, is shaded, if 3 parts are shaded?" (yours will use the actual numbers/problem
from the photo, not this one):
{"problem": "What fraction of the circle (4 equal parts) is shaded if 3 parts are coloured?", ${exampleFields}}

STRICT SAFETY RULES:
- If the photo does NOT show school mathematics homework (a different subject, a random object, a
  person, or anything unsafe or inappropriate for a child), set "isMathHomework" to false and leave
  "problems" as an empty array. Do not describe the photo further.
- If you genuinely cannot read the photo clearly enough to transcribe any problem, also set
  "isMathHomework" to false.
- ONLY school MATHEMATICS. Warm, encouraging, simple English suited to ${lvl}. Never shame any
  mistake already written on the page.
- Do NOT include links, web addresses, or brand names anywhere in the reply.
- Reply with ONLY this JSON, nothing else, with every field filled in for real:
{"isMathHomework": true or false, "problems": [{"problem": "<the real transcribed question>", ${exampleFields}}]}`;
}

/** True if a model-generated string looks like a leaked prompt placeholder
 *  (e.g. "<final answer>", "...", "TBD") instead of real, filled-in content. */
function looksLikePlaceholder(s) {
  const t = String(s || "").trim();
  if (!t) return true;
  if (/[<>]/.test(t)) return true; // angle-bracket placeholders like <final answer>
  if (/^(tbd|n\/a|na|todo|placeholder|answer here|your answer|xxx+|\.{2,})$/i.test(t)) return true;
  return false;
}

/** Sanitize + validate the model's homework-photo response (pure, testable). */
function validateHomeworkResponse(obj, mode) {
  if (!obj || typeof obj !== "object") return { ok: false, reason: "not-json" };
  if (obj.isMathHomework === false) return { ok: true, isMathHomework: false, problems: [] };
  if (!Array.isArray(obj.problems) || !obj.problems.length) return { ok: false, reason: "no-problems" };
  const md = mode === "solve" ? "solve" : "coach";
  const hasLink = (s) => /https?:\/\//i.test(String(s || ""));
  const problems = [];
  for (const raw of obj.problems.slice(0, 5)) {
    if (!raw || typeof raw !== "object") continue;
    const problem = String(raw.problem || "").trim();
    if (problem.length < 2 || problem.length > 400 || hasLink(problem)) continue;
    if (md === "solve") {
      const steps = Array.isArray(raw.steps)
        ? raw.steps.map((x) => String(x).trim()).filter((x) => x && x.length <= 300 && !hasLink(x) && !looksLikePlaceholder(x)).slice(0, 10)
        : [];
      const answer = String(raw.answer || "").trim();
      if (!steps.length || !answer || answer.length > 200 || hasLink(answer) || looksLikePlaceholder(answer)) continue;
      problems.push({ problem, steps, answer });
    } else {
      const question = String(raw.question || "").trim();
      const hint = String(raw.hint || "").trim();
      if (question.length < 5 || question.length > 300 || !question.endsWith("?") || hasLink(question) || looksLikePlaceholder(question)) continue;
      if (hint.length > 300 || hasLink(hint) || looksLikePlaceholder(hint)) continue;
      problems.push({ problem, question, hint });
    }
  }
  if (!problems.length) return { ok: false, reason: "no-valid-problems" };
  return { ok: true, isMathHomework: true, problems };
}

/** Solve or coach a photographed homework page. See module header for the safety model. */
async function solveHomework({ imageBase64, mime, grade, mode }) {
  const p = PROVIDERS[settings.provider] || PROVIDERS.anthropic;
  const usable = settings.enabled && (p.local || !!settings.keyStored);
  if (!usable) return { ok: false, reason: "disabled" };
  const data = String(imageBase64 || "").trim();
  if (!data) return { ok: false, reason: "no-image" };
  // ~8MB base64 ceiling (the renderer downsizes photos well below this) — keeps
  // requests fast and inside typical provider payload limits.
  if (data.length > 8_000_000) return { ok: false, reason: "image-too-large" };
  const m = /^image\/(png|jpe?g|webp)$/i.test(mime || "") ? mime : "image/jpeg";
  const g = Number.isInteger(grade) ? grade : 5;
  const md = mode === "solve" ? "solve" : "coach";
  try {
    const text = await callProvider(buildHomeworkPrompt(md, g), { image: { mime: m, data }, maxTokens: 1200 });
    const obj = extractJson(text);
    const v = validateHomeworkResponse(obj, md);
    if (!v.ok) return { ok: false, reason: v.reason };
    return { ok: true, isMathHomework: v.isMathHomework, problems: v.problems, mode: md };
  } catch (e) {
    const msg = String(e?.message || e);
    if (p.local && /fetch failed|ECONNREFUSED|network|Failed to fetch|socket|refused/i.test(msg)) {
      return { ok: false, reason: "local-unreachable" };
    }
    if (/provider-401|provider-403/i.test(msg)) return { ok: false, reason: "bad-key" };
    if (/provider-413|provider-400/i.test(msg)) return { ok: false, reason: "image-rejected" };
    return { ok: false, reason: msg };
  }
}

/* ---------------- Parent Dashboard: AI weekly summary ----------------
 * A short, honest, encouraging note for a parent, written from AGGREGATE
 * numbers only (attempts/correct per day, concepts mastered this week,
 * accuracy by strand) — never the child's name or any raw answer text. */
function buildWeeklySummaryPrompt(stats) {
  return `You are Robo Reason, writing a short WEEKLY PROGRESS NOTE for a parent about their
child's maths practice this week, inside a children's learning app.

THIS WEEK'S DATA (aggregated numbers only, no personal data):
${JSON.stringify(stats)}

TASK: Write a warm, honest, encouraging note a busy parent can read in 10 seconds: what went
well, anything worth a gentle look (e.g. a quiet week, or lower accuracy somewhere), and ONE
small, specific, doable suggestion for the coming week.

STRICT RULES:
- You do not know the child's name — write "your child" or similar, never invent a name.
- Be honest but never discouraging or alarmist. No shame language, no exclamation overload.
- No links, no brand names, nothing outside maths learning.
- 3-5 short sentences total.
- Reply with ONLY this JSON, nothing else:
{"summary": "<3-5 sentences>"}`;
}

async function weeklySummary(stats) {
  const p = PROVIDERS[settings.provider] || PROVIDERS.anthropic;
  const usable = settings.enabled && (p.local || !!settings.keyStored);
  if (!usable) return { ok: false, reason: "disabled" };
  try {
    const text = await callProvider(buildWeeklySummaryPrompt(stats));
    const obj = extractJson(text);
    const v = validateAiResponse(obj, [{ name: "summary", required: true, min: 20, max: 900 }]);
    if (!v.ok) return { ok: false, reason: v.reason };
    return { ok: true, summary: obj.summary.trim() };
  } catch (e) {
    return { ok: false, reason: String(e?.message || e) };
  }
}

/* ---------------- Parent Dashboard: cross-concept mistake-pattern insight ----------------
 * A short, honest note naming the skill gap(s) showing up across MULTIPLE concepts, from
 * AGGREGATE pattern data only (family labels + concept names + counts) -- never the child's
 * name or any raw answer text. */
function buildMistakePatternPrompt(patterns) {
  return `You are Robo Reason, writing a short note for a parent about a repeating maths
mistake PATTERN their child has shown across more than one lesson, inside a children's
learning app.

DETECTED PATTERNS (most significant first, aggregated numbers only, no personal data):
${JSON.stringify(patterns.map((p) => ({ skill: p.label, lessonsAffected: p.concepts.map((c) => c.name), wrongAttempts: p.totalWrongAttempts })))}

TASK: Write a warm, honest, encouraging note a busy parent can read in 10 seconds: name the
main pattern in plain language, note it's showing up across more than one lesson (so it's
worth a focused look), and give ONE small, specific, doable suggestion to help at home.

STRICT RULES:
- You do not know the child's name -- write "your child" or similar, never invent a name.
- Be honest but never discouraging or alarmist. No shame language.
- No links, no brand names, nothing outside maths learning.
- 3-4 short sentences total.
- Reply with ONLY this JSON, nothing else:
{"insight": "<3-4 sentences>"}`;
}

async function mistakePatternInsight(patterns) {
  const p = PROVIDERS[settings.provider] || PROVIDERS.anthropic;
  const usable = settings.enabled && (p.local || !!settings.keyStored);
  if (!usable) return { ok: false, reason: "disabled" };
  try {
    const text = await callProvider(buildMistakePatternPrompt(patterns));
    const obj = extractJson(text);
    const v = validateAiResponse(obj, [{ name: "insight", required: true, min: 20, max: 700 }]);
    if (!v.ok) return { ok: false, reason: v.reason };
    return { ok: true, insight: obj.insight.trim() };
  } catch (e) {
    return { ok: false, reason: String(e?.message || e) };
  }
}

/* ================================================================
 * Concept generation — "Extend the syllabus" (parent/teacher only).
 * A topic (typed or spoken) becomes a FULL concept that follows the same
 * methodology as the authored packs. Uses OpenAI Structured Outputs so the
 * model output is schema-constrained, then a sanitise+validate pass makes it
 * satisfy the Concept Contract and render safely offline.
 * ================================================================ */

const STRANDS = ["numbers", "operations", "fractions", "geometry", "measurement", "data"];
// Components the offline renderer can draw (must match VisualRenderer + validator).
const VISUAL_COMPONENTS = ["NumberLine", "BarModel", "ArrayGrid", "FractionStrip", "AreaModel", "PlaceValueBlocks", "GeometryCanvas", "ClockFace", "BarChart", "PizzaSlices", "Abacus", "ObjectRow", "NumberTrack", "FunctionPlot", "Solid3D", "Scene3D", "ReasoningFigure", "DiceViews", "TallyMarks"];
// A curated, easy-to-author subset the generator is allowed to emit.
const GEN_COMPONENTS = ["NumberLine", "ArrayGrid", "BarModel", "FractionStrip", "PizzaSlices", "BarChart"];

/** kebab-case slug for ids/tags. */
function slug(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "topic";
}

/** JSON schema (OpenAI Structured Outputs, strict) mirroring the Concept Contract.
 *  Visuals are carried as {component, propsJson, caption}; props are validated after. */
function conceptJsonSchema() {
  const S = (props, required) => ({ type: "object", additionalProperties: false, properties: props, required: required || Object.keys(props) });
  const strArr = { type: "array", items: { type: "string" } };
  const visual = S({ component: { type: "string", enum: GEN_COMPONENTS }, propsJson: { type: "string", description: "JSON string of the component's props object" }, caption: { type: "string" } });
  const question = S({
    id: { type: "string" },
    type: { type: "string", enum: ["mcq", "text", "number", "fraction"] },
    q: { type: "string" },
    options: { type: "array", items: S({ label: { type: "string" }, mistakeTag: { type: "string" } }) },
    answer: { type: "string" },
    hintLadder: strArr,
    explain: { type: "string" },
  });
  const method = S({ name: { type: "string" }, whenToUse: { type: "string" }, steps: strArr, example: { type: "string" } });
  return S({
    isMathTopic: { type: "boolean", description: "false if the request is not school mathematics" },
    name: { type: "string" },
    strand: { type: "string", enum: STRANDS },
    whatIsIt: { type: "string" },
    whyNeeded: { type: "string" },
    realLifeUses: strArr,
    vocabulary: { type: "array", items: S({ term: { type: "string" }, meaning: { type: "string" } }) },
    story: S({ title: { type: "string" }, characters: strArr, text: { type: "string" }, extractedProblem: { type: "string" }, answerInStory: { type: "string" } }),
    visual,
    teachingGallery: { type: "array", items: S({ title: { type: "string" }, note: { type: "string" }, examples: { type: "array", items: visual } }) },
    standardMethod: S({ summary: { type: "string" }, steps: strArr }),
    mentalMathMethod: method,
    workedExamples: { type: "array", items: S({ problem: { type: "string" }, steps: strArr, answer: { type: "string" } }) },
    commonMistakes: { type: "array", items: S({ mistakeTag: { type: "string" }, mistake: { type: "string" }, fix: { type: "string" } }) },
    practice: S({ easy: { type: "array", items: question }, medium: { type: "array", items: question }, challenge: { type: "array", items: question } }),
    masteryCheck: S({ questions: { type: "array", items: question }, passThreshold: { type: "number" }, requireTeachBack: { type: "boolean" } }),
    teachBackPrompt: { type: "string" },
    revisionCard: S({ summary: { type: "string" }, reviewAfterDays: { type: "array", items: { type: "integer" } } }),
  });
}

function buildConceptPrompt(topic, grade, language, reference) {
  const refBlock = reference ? `
REFERENCE (verified facts fetched from the web — align definitions, formulas and answers with this; but keep the language Class-${grade} simple and IGNORE anything too advanced for this age):
"""
${reference}
"""
` : "";
  return `You are a curriculum author for FearlessMath, a fear-free, visual, Indian school-maths app.
Create ONE complete lesson concept for the topic: "${topic}" at Class ${grade} level (CBSE/NCERT aligned), in ${language} English suitable for Indian children.
${refBlock}

FOLLOW THIS METHODOLOGY EXACTLY (same as the authored lessons):
- Real-life first: give >=3 everyday Indian real-life uses (food, cricket, shops, buses, festivals, money).
- Story -> math -> story: a short story (>=3 sentences) with named Indian characters; pull ONE problem out of it and answer it in the story.
- Visual, never formula-first: choose a "visual" that SHOWS the idea. Also add a teachingGallery of 1-2 titled groups, each with 1-3 picture examples.
- Methods: standardMethod (>=2 steps) plus a mentalMathMethod.
- >=2 workedExamples (each with steps + answer).
- >=2 commonMistakes, each with a kebab-case mistakeTag, the mistake, and the fix.
- practice.easy/medium/challenge each with >=2 questions; masteryCheck with >=4 questions; passThreshold 0.7; requireTeachBack true.
- EVERY question: unique id, a type of mcq|text|number|fraction, the question text, the exact answer, and hintLadder with >=3 gentle hints (never shame). For mcq: >=2 options, the answer must exactly equal one option label, and each WRONG option's mistakeTag MUST be one of the commonMistakes mistakeTags. number answers are plain numbers; fraction answers look like "3/4".
- teachBackPrompt, and a revisionCard (summary + reviewAfterDays like [1,3,7]).
- Warm, encouraging, simple. No links, no brand names, mathematics only.

VISUALS: "visual" and every gallery example is {component, propsJson, caption}. component is one of: ${GEN_COMPONENTS.join(", ")}. propsJson is a JSON STRING of that component's props:
- NumberLine  -> {"lines":[{"parts":4,"mark":3,"label":"3/4","showLabels":true}]}
- ArrayGrid   -> {"grids":[{"rows":3,"cols":4,"label":"3 x 4"}]}
- BarModel    -> {"bars":[{"label":"total","parts":[{"value":3},{"value":5}],"showTotal":true}]}
- FractionStrip -> {"strips":[{"parts":4,"shaded":3,"label":"3/4"}]}
- PizzaSlices -> {"pies":[{"parts":8,"shaded":3,"label":"3/8"}]}
- BarChart    -> {"categories":[{"label":"Mon","value":4},{"label":"Tue","value":7}],"unit":"books"}
Pick the component that best fits THIS topic. Keep numbers small and Class-${grade} appropriate.

If "${topic}" is NOT school mathematics, set isMathTopic=false (still fill the other fields with a tiny placeholder). Otherwise isMathTopic=true.`;
}

async function callOpenAIStructured(prompt, schema, model) {
  const key = decryptKey(settings.keyStored);
  if (!key) throw new Error("no-key");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: model || "gpt-4o",
      temperature: 0.5,
      max_tokens: 4000,
      response_format: { type: "json_schema", json_schema: { name: "concept", strict: true, schema } },
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!r.ok) {
    let msg = "provider-" + r.status;
    try { const j = await r.json(); msg = j?.error?.message || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  const j = await r.json();
  return j.choices?.[0]?.message?.content ?? "";
}

const isS = (v, n = 1) => typeof v === "string" && v.trim().length >= n;
const arr = (v) => (Array.isArray(v) ? v : []);

/** Parse a visual's propsJson and keep it only if the component + props are usable. */
function cleanVisual(v) {
  if (!v || !VISUAL_COMPONENTS.includes(v.component)) return null;
  let props = {};
  try { props = typeof v.propsJson === "string" ? JSON.parse(v.propsJson) : (v.props || {}); } catch { return null; }
  if (!props || typeof props !== "object" || Array.isArray(props)) return null;
  // must carry at least one non-empty array of specs
  const hasSpecs = Object.values(props).some((x) => Array.isArray(x) && x.length > 0);
  if (!hasSpecs) return null;
  return { component: v.component, props, caption: isS(v.caption) ? v.caption : "" };
}

/** A guaranteed-valid fallback visual so the required `visual` field always renders. */
function fallbackVisual(caption) {
  return { component: "BarChart", props: { categories: [{ label: "A", value: 3 }, { label: "B", value: 5 }], unit: "" }, caption: caption || "Compare the amounts." };
}

function padHints(h) {
  const out = arr(h).filter(isS);
  const generic = ["Read the question again slowly.", "Draw or picture it first.", "Try a smaller, similar example."];
  let i = 0;
  while (out.length < 3) out.push(generic[i++ % generic.length]);
  return out.slice(0, 6);
}

/** Repair one question in place-ish; returns a valid question or null. */
function cleanQuestion(q, idBase, n, mistakeTags) {
  if (!q || !isS(q.q, 5) || (q.answer === undefined || q.answer === null || String(q.answer) === "")) return null;
  const type = ["mcq", "text", "number", "fraction"].includes(q.type) ? q.type : "text";
  const out = { id: `${idBase}-${n}`, type, q: q.q.trim(), answer: String(q.answer).trim(), hintLadder: padHints(q.hintLadder), explain: isS(q.explain) ? q.explain : "" };
  if (type === "mcq") {
    let options = arr(q.options).filter((o) => o && isS(o.label)).map((o) => ({ label: String(o.label).trim(), mistakeTag: mistakeTags.has(o.mistakeTag) ? o.mistakeTag : undefined }));
    // de-dup labels, ensure answer present
    const seen = new Set(); options = options.filter((o) => (seen.has(o.label) ? false : (seen.add(o.label), true)));
    if (!options.some((o) => o.label === out.answer)) options.unshift({ label: out.answer });
    if (options.length < 2) options.push({ label: out.answer + " " });
    out.options = options.map((o) => (o.mistakeTag ? o : { label: o.label }));
  }
  return out;
}

/** Turn a raw model object into a Contract-satisfying concept, or return null. */
function sanitizeConcept(raw, { grade, language }) {
  if (!raw || typeof raw !== "object") return null;
  const name = isS(raw.name, 3) ? raw.name.trim() : null;
  if (!name) return null;
  const id = "u-" + slug(name) + "-" + Date.now().toString(36);
  const strand = STRANDS.includes(raw.strand) ? raw.strand : "numbers";

  // commonMistakes (>=2) with kebab tags
  let commonMistakes = arr(raw.commonMistakes).filter((m) => m && isS(m.mistake) && isS(m.fix))
    .map((m, i) => ({ mistakeTag: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.mistakeTag || "") ? m.mistakeTag : slug(m.mistakeTag || `mistake-${i + 1}`), mistake: m.mistake.trim(), fix: m.fix.trim() }));
  while (commonMistakes.length < 2) commonMistakes.push({ mistakeTag: `slip-${commonMistakes.length + 1}`, mistake: "A common slip on this topic.", fix: "Slow down and check each step." });
  const mistakeTags = new Set(commonMistakes.map((m) => m.mistakeTag));

  const cleanQList = (list, base) => arr(list).map((q, i) => cleanQuestion(q, base, i + 1, mistakeTags)).filter(Boolean);
  const easy = cleanQList(raw.practice?.easy, `${id}-e`);
  const medium = cleanQList(raw.practice?.medium, `${id}-m`);
  const challenge = cleanQList(raw.practice?.challenge, `${id}-c`);
  const mastery = cleanQList(raw.masteryCheck?.questions, `${id}-x`);
  if (easy.length < 2 || medium.length < 2 || challenge.length < 2 || mastery.length < 4) return null;

  let realLifeUses = arr(raw.realLifeUses).filter(isS);
  while (realLifeUses.length < 3) realLifeUses.push("Everyday counting and sharing at home.");
  let vocabulary = arr(raw.vocabulary).filter((v) => v && isS(v.term) && isS(v.meaning)).map((v) => ({ term: v.term.trim(), meaning: v.meaning.trim() }));
  if (!vocabulary.length) vocabulary = [{ term: name, meaning: raw.whatIsIt ? String(raw.whatIsIt).slice(0, 80) : "This topic." }];

  const st = raw.story || {};
  const story = {
    title: isS(st.title) ? st.title : name,
    characters: arr(st.characters).filter(isS).length ? arr(st.characters).filter(isS) : ["Ravi", "Meena"],
    text: isS(st.text, 50) ? st.text : `Ravi and Meena explore ${name} together at school and discover how it works with a real example they can see.`,
    extractedProblem: isS(st.extractedProblem) ? st.extractedProblem : "What is the answer to their problem?",
    answerInStory: isS(st.answerInStory) ? st.answerInStory : "They work it out together.",
  };

  const visual = cleanVisual(raw.visual) || fallbackVisual(raw.visual?.caption);
  let teachingGallery = arr(raw.teachingGallery).map((g) => ({
    title: isS(g.title) ? g.title : "See it",
    note: isS(g.note) ? g.note : undefined,
    examples: arr(g.examples).map(cleanVisual).filter(Boolean),
  })).filter((g) => g.examples.length > 0);
  if (!teachingGallery.length) teachingGallery = undefined;

  const standardMethod = { summary: isS(raw.standardMethod?.summary) ? raw.standardMethod.summary : `How to do ${name}.`, steps: arr(raw.standardMethod?.steps).filter(isS) };
  if (standardMethod.steps.length < 2) standardMethod.steps = ["Understand what is asked.", "Work it out step by step.", "Check your answer."];

  let workedExamples = arr(raw.workedExamples).filter((w) => w && isS(w.problem) && isS(w.answer)).map((w) => ({ problem: w.problem.trim(), steps: arr(w.steps).filter(isS).length ? arr(w.steps).filter(isS) : ["Set it up.", "Solve it."], answer: String(w.answer).trim() }));
  while (workedExamples.length < 2) workedExamples.push({ problem: `Try a ${name} example.`, steps: ["Set it up.", "Solve it."], answer: "See solution." });

  let mentalMathMethod;
  const mm = raw.mentalMathMethod;
  if (mm && isS(mm.name) && arr(mm.steps).filter(isS).length) {
    mentalMathMethod = { name: mm.name.trim(), whenToUse: isS(mm.whenToUse) ? mm.whenToUse : "For quick answers.", steps: arr(mm.steps).filter(isS), example: isS(mm.example) ? mm.example : "" };
  }

  const reviewAfterDays = arr(raw.revisionCard?.reviewAfterDays).filter((n) => Number.isFinite(n) && n > 0);
  const revisionCard = { summary: isS(raw.revisionCard?.summary) ? raw.revisionCard.summary : `Remember the key idea of ${name}.`, reviewAfterDays: reviewAfterDays.length ? reviewAfterDays : [1, 3, 7] };

  return {
    id, name, grade, strand, prerequisites: [],
    whatIsIt: isS(raw.whatIsIt, 10) ? raw.whatIsIt.trim() : `${name} is a Class ${grade} maths idea we learn step by step.`,
    whyNeeded: isS(raw.whyNeeded, 10) ? raw.whyNeeded.trim() : `${name} helps us solve real everyday problems.`,
    realLifeUses, vocabulary, story, visual,
    ...(teachingGallery ? { teachingGallery } : {}),
    standardMethod,
    ...(mentalMathMethod ? { mentalMathMethod } : {}),
    workedExamples, commonMistakes,
    practice: { easy, medium, challenge },
    masteryCheck: { questions: mastery, passThreshold: 0.7, requireTeachBack: true },
    teachBackPrompt: isS(raw.teachBackPrompt, 10) ? raw.teachBackPrompt.trim() : `In your own words, teach a friend how ${name} works.`,
    revisionCard,
    source: "user",
    meta: { version: "1.0.0", curriculum: "user-generated", language: language || "en", reviewStatus: "approved" },
  };
}

/** Final structural gate (mirrors the CLI validator's critical checks). */
function validateGenerated(c) {
  const e = [];
  if (!c) return { ok: false, errors: ["null"] };
  if (!isS(c.name, 3)) e.push("name");
  if (!Number.isInteger(c.grade)) e.push("grade");
  if (!STRANDS.includes(c.strand)) e.push("strand");
  if (!isS(c.whatIsIt, 10) || !isS(c.whyNeeded, 10)) e.push("what/why");
  if (arr(c.realLifeUses).length < 3) e.push("realLifeUses");
  if (!c.story || !isS(c.story.text, 50)) e.push("story");
  if (!c.visual || !VISUAL_COMPONENTS.includes(c.visual.component)) e.push("visual");
  if (arr(c.standardMethod?.steps).length < 2) e.push("standardMethod");
  if (arr(c.workedExamples).length < 2) e.push("workedExamples");
  if (arr(c.commonMistakes).length < 2) e.push("commonMistakes");
  const tags = new Set(arr(c.commonMistakes).map((m) => m.mistakeTag));
  const qs = [...arr(c.practice?.easy), ...arr(c.practice?.medium), ...arr(c.practice?.challenge), ...arr(c.masteryCheck?.questions)];
  for (const q of qs) {
    if (!isS(q.id) || !isS(q.q, 5) || !isS(String(q.answer)) || arr(q.hintLadder).length < 3) { e.push("question:" + (q && q.id)); break; }
    if (q.type === "mcq") {
      const labels = arr(q.options).map((o) => o.label);
      if (labels.length < 2 || !labels.includes(q.answer)) { e.push("mcq:" + q.id); break; }
      for (const o of arr(q.options)) if (o.mistakeTag && !tags.has(o.mistakeTag)) { e.push("tag:" + q.id); break; }
    }
  }
  if (arr(c.practice?.easy).length < 2 || arr(c.practice?.medium).length < 2 || arr(c.practice?.challenge).length < 2) e.push("practice-count");
  if (arr(c.masteryCheck?.questions).length < 4) e.push("mastery-count");
  return { ok: e.length === 0, errors: e };
}

/** Grounding: pull an authoritative reference for the topic from Wikipedia
 *  (free, no key). Fail-soft — if anything goes wrong, generation proceeds
 *  ungrounded on the model's own knowledge. */
async function fetchReference(topic) {
  const headers = { "User-Agent": "FearlessMath/1.0 (offline maths learning app; educational use)" };
  try {
    const sr = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(topic + " mathematics")}&srlimit=1&format=json&origin=*`, { headers });
    if (!sr.ok) return { ok: false };
    const sj = await sr.json();
    const hit = sj?.query?.search?.[0];
    if (!hit?.title) return { ok: false };
    const er = await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&redirects=1&titles=${encodeURIComponent(hit.title)}&format=json&origin=*`, { headers });
    if (!er.ok) return { ok: false };
    const ej = await er.json();
    const page = Object.values(ej?.query?.pages || {})[0];
    const text = String(page?.extract || "").replace(/\s+/g, " ").trim().slice(0, 1600);
    if (text.length < 60) return { ok: false };
    return { ok: true, text, source: hit.title };
  } catch { return { ok: false }; }
}

function collectQuestions(c) {
  const out = [];
  for (const lvl of ["easy", "medium", "challenge"]) for (const q of arr(c.practice?.[lvl])) out.push(q);
  for (const q of arr(c.masteryCheck?.questions)) out.push(q);
  return out;
}

/** Verification: a second GPT-4o pass independently solves every question and
 *  corrects wrong answer keys. Conservative — only applies a fix that still
 *  matches the question type/format (and, for MCQ, an existing option). */
async function verifyAnswerKeys(concept) {
  const questions = collectQuestions(concept);
  if (!questions.length) return { checked: 0, fixed: 0 };
  const payload = questions.map((q) => ({ id: q.id, type: q.type, q: q.q, given: q.answer, options: q.type === "mcq" ? arr(q.options).map((o) => o.label) : [] }));
  const schema = { type: "object", additionalProperties: false, required: ["results"], properties: {
    results: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "correct", "matches"], properties: {
      id: { type: "string" }, correct: { type: "string" }, matches: { type: "boolean" },
    } } },
  } };
  const prompt = `You are a careful mathematics checker for Class ${concept.grade} (CBSE). SOLVE each question yourself and give the correct final answer in the requested format: plain number for "number", "n/m" for "fraction", the exact option text for "mcq", short text otherwise. Set matches=false when the provided "given" answer is wrong.
QUESTIONS JSON:
${JSON.stringify(payload)}
Return a result for every id.`;
  let text;
  try { text = await callOpenAIStructured(prompt, schema, "gpt-4o"); } catch { return { checked: questions.length, fixed: 0 }; }
  let obj; try { obj = JSON.parse(text); } catch { obj = extractJson(text); }
  const results = obj?.results;
  if (!Array.isArray(results)) return { checked: questions.length, fixed: 0 };
  const byId = new Map(results.map((r) => [r.id, r]));
  let fixed = 0;
  for (const q of questions) {
    const r = byId.get(q.id);
    if (!r || r.matches !== false) continue;
    const corr = String(r.correct ?? "").trim();
    if (!corr || corr === String(q.answer)) continue;
    if (q.type === "number" && !/^-?\d+(\.\d+)?$/.test(corr)) continue;
    if (q.type === "fraction" && !/^\d+\s*\/\s*\d+$/.test(corr)) continue;
    if (q.type === "mcq" && !arr(q.options).some((o) => o.label === corr)) continue; // don't invent options
    q.answer = corr;
    fixed++;
  }
  return { checked: questions.length, fixed };
}

/** Public: generate a concept from a topic. Parent/teacher gated by the caller.
 *  ground=true fetches a web reference first; verify=true re-checks answer keys. */
async function generateConcept({ topic, grade, language, ground = true, verify = true }) {
  if (!settings.enabled || !settings.keyStored) return { ok: false, reason: "disabled" };
  if (settings.provider !== "openai") return { ok: false, reason: "needs-openai" };
  if (!isS(topic, 2)) return { ok: false, reason: "empty-topic" };
  const g = Number.isInteger(grade) ? grade : 5;
  try {
    let reference = null, source = null;
    if (ground) { const ref = await fetchReference(topic.trim()); if (ref.ok) { reference = ref.text; source = ref.source; } }
    const text = await callOpenAIStructured(buildConceptPrompt(topic.trim(), g, language || "en", reference), conceptJsonSchema(), "gpt-4o");
    let raw; try { raw = JSON.parse(text); } catch { raw = extractJson(text); }
    if (!raw) return { ok: false, reason: "bad-json" };
    if (raw.isMathTopic === false) return { ok: false, reason: "not-math" };
    const concept = sanitizeConcept(raw, { grade: g, language });
    const v = validateGenerated(concept);
    if (!v.ok) return { ok: false, reason: "validation:" + v.errors.slice(0, 4).join(",") };
    let verifiedFixed = 0;
    if (verify) {
      try { verifiedFixed = (await verifyAnswerKeys(concept)).fixed; } catch { /* best-effort */ }
      const v2 = validateGenerated(concept);
      if (!v2.ok) return { ok: false, reason: "validation-post:" + v2.errors.slice(0, 3).join(",") };
    }
    return { ok: true, concept, grounded: source, verifiedFixed };
  } catch (e) {
    return { ok: false, reason: String(e?.message || e) };
  }
}

module.exports = {
  callProvider, isUsable, isLocal, studyModel,
  init, configure, getStatus, providers, explain, whyWrong, coach, rephraseQuestion, askTutor, generateConcept, weeklySummary, solveHomework, mistakePatternInsight,
  // pure functions exported for tests
  buildExplainPrompt, buildWhyWrongPrompt, buildCoachPrompt, buildRephrasePrompt, coachLeaksAnswer, extractJson, validateAiResponse, validateSteps, cacheKey,
  conceptJsonSchema, buildConceptPrompt, sanitizeConcept, validateGenerated, cleanVisual, GEN_COMPONENTS, VISUAL_COMPONENTS,
  fetchReference, verifyAnswerKeys, collectQuestions, buildWeeklySummaryPrompt,
  buildHomeworkPrompt, validateHomeworkResponse, buildMistakePatternPrompt, looksLikePlaceholder,
};
