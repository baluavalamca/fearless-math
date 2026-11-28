/**
 * Parent Dashboard — PIN-gated, organised into TABS so it's no longer one long
 * scroll: Overview · Progress · Create · AI & Media · Settings (incl. kid login
 * PINs). Parent-dashboard PIN default 1234; per-child login PINs are set here too.
 */
import { useEffect, useState, type ReactNode } from "react";
import { ParentHomework } from "../components/homework/ParentHomework";
import { Check } from "lucide-react";
import { AiStatus, DashboardData, DashboardTrend, MediaStatus, MediaConfig, MistakePatternsResult, Profile, ProviderInfo, api } from "../api";
import { refreshVoiceStatus } from "../speech";
import { CreateLesson } from "./CreateLesson";

const FALLBACK_PROVIDERS: ProviderInfo[] = [
  { id: "anthropic", label: "Claude (Anthropic)", kind: "anthropic", defaultModel: "claude-haiku-4-5", models: ["claude-haiku-4-5", "claude-sonnet-5"] },
  { id: "openai", label: "OpenAI (GPT)", kind: "openai", defaultModel: "gpt-4o-mini", models: ["gpt-4o-mini", "gpt-4o"] },
  { id: "openrouter", label: "OpenRouter (any model)", kind: "openai", defaultModel: "openai/gpt-4o-mini", models: ["openai/gpt-4o-mini", "anthropic/claude-haiku-4-5"] },
  { id: "ollama", label: "Ollama (local, offline)", kind: "openai", local: true, defaultModel: "llama3.2", defaultUrl: "http://localhost:11434/v1/chat/completions", models: ["llama3.2", "qwen2.5", "mistral"] },
  { id: "lmstudio", label: "LM Studio (local, offline)", kind: "openai", local: true, defaultModel: "local-model", defaultUrl: "http://localhost:1234/v1/chat/completions", models: ["local-model"] },
];

const classLabel = (g: number) => (g <= 2 ? "🌱 Foundation (PP1–Class 2)" : `Class ${g}`);
const kidClassLabel = (g: number) => (g <= 2 ? ["PP1 · PP2", "Class 1", "Class 2"][g] : g === 9 ? "Class 10" : g === 10 ? "Class 11" : g === 11 ? "Class 12" : "Class " + g);

const PIN_KEY = "fm_parent_pin";
const getPin = () => localStorage.getItem(PIN_KEY) || "1234";

type Tab = "overview" | "progress" | "homework" | "create" | "tutor" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "📊 Overview" },
  { id: "progress", label: "🗺️ Progress" },
  { id: "homework", label: "📚 Homework" },
  { id: "create", label: "✏️ Create" },
  { id: "tutor", label: "🤖 AI & Media" },
  { id: "settings", label: "⚙️ Settings" },
];

const STATUS_LABEL: Record<string, string> = {
  "not-started": "⬜ Not started", locked: "🔒 Locked", available: "🌱 Ready",
  learning: "📖 Learning", practicing: "✏️ Practicing", mastered: "⭐ Mastered",
};

function Switch({ checked, defaultChecked, onChange }: { checked?: boolean; defaultChecked?: boolean; onChange: (v: boolean) => void; }) {
  return (
    <label className="fm-switch">
      <input type="checkbox" checked={checked} defaultChecked={defaultChecked} onChange={(e) => onChange(e.target.checked)} />
      <span className="fm-switch-track"><span className="fm-switch-thumb" /></span>
    </label>
  );
}

/** Collapsible card. `id` persists the open/closed choice across sessions. */
function Section({ icon, title, sub, id, defaultOpen = true, children }: { icon: string; title: string; sub?: string; id?: string; defaultOpen?: boolean; children: ReactNode; }) {
  const storeKey = id ? `fm_sec_${id}` : null;
  const [open, setOpen] = useState(() => {
    if (!storeKey) return defaultOpen;
    const v = localStorage.getItem(storeKey);
    return v === null ? defaultOpen : v === "1";
  });
  function toggle() {
    setOpen((o) => { const n = !o; if (storeKey) localStorage.setItem(storeKey, n ? "1" : "0"); return n; });
  }
  return (
    <section className={`fm-pcard ${open ? "" : "collapsed"}`}>
      <button className="fm-pcard-head fm-pcard-toggle" onClick={toggle} aria-expanded={open}
        title={open ? "Hide this section" : "Show this section"}>
        <span className="fm-pcard-ic">{icon}</span>
        <div><h2 className="fm-pcard-h">{title}</h2>{sub && <p className="fm-pcard-sub">{sub}</p>}</div>
        <span className={`fm-pcard-eye ${open ? "open" : "closed"}`} aria-label={open ? "Hide" : "Show"}>
          <EyeIcon open={open} />
        </span>
      </button>
      {open && <div className="fm-pcard-body">{children}</div>}
    </section>
  );
}

/** 14-day activity trend: bars for questions answered each day, plus a line for
 * concepts mastered so far (cumulative). No chart library — a small dependency-free
 * SVG so this stays fast and offline-safe like the rest of the app. */
function TrendChart({ days }: { days: DashboardTrend["days"] }) {
  if (!days.length) return null;
  const W = 640, H = 160, PAD = 24;
  const innerW = W - PAD * 2, innerH = H - PAD * 2;
  const maxAttempts = Math.max(1, ...days.map((d) => d.attempts));
  const minMastered = days[0].masteredCumulative;
  const maxMastered = Math.max(minMastered + 1, ...days.map((d) => d.masteredCumulative));
  const stepX = innerW / days.length;
  const barW = Math.max(3, stepX * 0.55);

  const linePoints = days.map((d, i) => {
    const x = PAD + stepX * i + stepX / 2;
    const t = (d.masteredCumulative - minMastered) / (maxMastered - minMastered);
    const y = PAD + innerH - t * innerH;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="fm-trend-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="fm-trend-svg" role="img" aria-label="14-day activity trend">
        <line x1={PAD} y1={PAD + innerH} x2={W - PAD} y2={PAD + innerH} className="fm-trend-axis" />
        {days.map((d, i) => {
          const x = PAD + stepX * i + (stepX - barW) / 2;
          const h = (d.attempts / maxAttempts) * innerH;
          const y = PAD + innerH - h;
          const acc = d.attempts ? d.correct / d.attempts : null;
          return (
            <rect key={d.date} x={x} y={y} width={barW} height={Math.max(h, d.attempts ? 2 : 0)}
              className={`fm-trend-bar ${acc !== null && acc >= 0.7 ? "hi" : acc !== null ? "lo" : "empty"}`}
              rx={2}>
              <title>{`${d.date}: ${d.attempts} question${d.attempts === 1 ? "" : "s"}${d.attempts ? `, ${Math.round((acc ?? 0) * 100)}% correct` : ""}`}</title>
            </rect>
          );
        })}
        <polyline points={linePoints} className="fm-trend-line" fill="none" />
        {days.map((d, i) => {
          const x = PAD + stepX * i + stepX / 2;
          const t = (d.masteredCumulative - minMastered) / (maxMastered - minMastered);
          const y = PAD + innerH - t * innerH;
          return <circle key={d.date} cx={x} cy={y} r={2.5} className="fm-trend-dot" />;
        })}
      </svg>
      <div className="fm-trend-legend">
        <span><i className="fm-trend-swatch bar" /> Questions answered per day (green = 70%+ correct)</span>
        <span><i className="fm-trend-swatch line" /> Concepts mastered (running total)</span>
      </div>
    </div>
  );
}

/** Eye (visible) / eye-off (hidden) toggle icon. */
function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {!open && <line x1="3" y1="3" x2="21" y2="21" />}
    </svg>
  );
}

export function ParentDashboard({ autoUnlock = false }: { autoUnlock?: boolean }) {
  const [unlocked, setUnlocked] = useState(autoUnlock);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [data, setData] = useState<DashboardData | null>(null);
  const [trend, setTrend] = useState<DashboardTrend | null>(null);
  const [patterns, setPatterns] = useState<MistakePatternsResult | null>(null);
  const [newPin, setNewPin] = useState("");
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [aiKey, setAiKey] = useState("");
  const [aiSaved, setAiSaved] = useState(false);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [customModel, setCustomModel] = useState(false);
  const [modelInput, setModelInput] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [media, setMedia] = useState<MediaStatus | null>(null);
  const [imgKey, setImgKey] = useState("");
  const [voiceKey, setVoiceKey] = useState("");
  const [mediaMsg, setMediaMsg] = useState<string | null>(null);
  const [kids, setKids] = useState<Profile[]>([]);
  const [kidPins, setKidPins] = useState<Record<number, string>>({});
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  // Forgot-PIN recovery: a parent-only math check, then a fresh PIN can be set
  // without needing the old one. No accounts/email here (fully local app), so a
  // quick multiplication challenge stands in for "prove you're the grown-up".
  const [forgotStep, setForgotStep] = useState<"none" | "verify" | "reset">("none");
  const [gate, setGate] = useState<{ a: number; b: number }>({ a: 6, b: 7 });
  const [gateInput, setGateInput] = useState("");
  const [gateError, setGateError] = useState(false);
  const [resetPinA, setResetPinA] = useState("");
  const [resetPinB, setResetPinB] = useState("");
  const [resetError, setResetError] = useState(false);
  // Hindi/Telugu for the currently-open child. English is always on and isn't in this
  // list — undefined until the first fetch resolves.
  const [enabledLangs, setEnabledLangs] = useState<string[] | undefined>(undefined);
  const bridgeReady = typeof api.mediaConfigure === "function";

  function loadKids() { api.listProfiles().then((ps) => setKids(ps.filter((p) => p.role === "student"))).catch(() => setKids([])); }

  useEffect(() => {
    if (unlocked) {
      api.getDashboard().then(setData);
      if (typeof api.getDashboardTrend === "function") api.getDashboardTrend().then(setTrend).catch(() => setTrend(null));
      if (typeof api.mistakePatterns === "function") api.mistakePatterns().then(setPatterns).catch(() => setPatterns(null));
      api.aiStatus().then(setAi).catch(() => setAi(null));
      api.mediaStatus().then(setMedia).catch(() => setMedia(null));
      loadKids();
      api.listEnabledLanguages().then(setEnabledLangs).catch(() => setEnabledLangs([]));
      if (typeof api.aiProviders === "function") api.aiProviders().then(setProviders).catch(() => setProviders(FALLBACK_PROVIDERS));
      else setProviders(FALLBACK_PROVIDERS);
    }
  }, [unlocked]);

  async function saveAi(patch: { enabled?: boolean; provider?: string; apiKey?: string; model?: string; baseUrl?: string }) {
    const s = await api.aiConfigure(patch);
    setAi({ ...s, online: ai?.online ?? true });
    setAiSaved(true); setTimeout(() => setAiSaved(false), 2000);
  }
  async function saveMedia(patch: MediaConfig) {
    if (!bridgeReady) { setMediaMsg("These new settings need a full app restart. Please close FearlessMath completely and open it again (a page reload isn’t enough)."); return; }
    try { const s = await api.mediaConfigure(patch); setMedia(s); setMediaMsg(null); refreshVoiceStatus(); }
    catch { setMediaMsg("Couldn’t save — please fully close and reopen the app, then try again."); }
  }
  async function clearMediaCache() {
    if (!bridgeReady) { setMediaMsg("Please fully restart the app first."); return; }
    const r = await api.mediaClearCache("all");
    setMediaMsg(r.ok ? `Cleared ${r.removed} saved file(s).` : "Nothing to clear.");
  }
  /** Parent switches a concept on/off for the child whose dashboard is open. Hidden concepts
   * disappear from Ganita Grove (search, map, mind map) but keep any progress already made,
   * so re-enabling later picks up right where the child left off. Optimistic UI + revert on error. */
  async function toggleConceptEnabled(id: string, enabled: boolean) {
    setData((d) => d ? { ...d, concepts: d.concepts.map((c) => c.id === id ? { ...c, disabled: !enabled } : c) } : d);
    try {
      await api.setConceptEnabled({ conceptId: id, enabled });
    } catch {
      // Revert: put it back to what it was before this toggle.
      setData((d) => d ? { ...d, concepts: d.concepts.map((c) => c.id === id ? { ...c, disabled: enabled } : c) } : d);
    }
  }

  /** Parent turns Hindi/Telugu on or off for the child whose dashboard is open. English is
   * always available and can't be disabled here. Optimistic UI + revert on error, same
   * pattern as toggleConceptEnabled above. */
  async function toggleLanguageEnabled(lang: string, enabled: boolean) {
    setEnabledLangs((cur) => {
      const set = new Set(cur ?? []);
      if (enabled) set.add(lang); else set.delete(lang);
      return [...set];
    });
    try {
      await api.setLanguageEnabled({ lang, enabled });
    } catch {
      setEnabledLangs((cur) => {
        const set = new Set(cur ?? []);
        if (enabled) set.delete(lang); else set.add(lang);
        return [...set];
      });
    }
  }

  function startForgotPin() {
    setGate({ a: 4 + Math.floor(Math.random() * 5), b: 4 + Math.floor(Math.random() * 5) });
    setGateInput(""); setGateError(false); setForgotStep("verify");
  }
  function checkForgotGate() {
    if (parseInt(gateInput, 10) === gate.a * gate.b) {
      setResetPinA(""); setResetPinB(""); setResetError(false); setForgotStep("reset");
    } else { setGateError(true); setGateInput(""); }
  }
  function completePinReset() {
    if (resetPinA.length < 4 || resetPinA !== resetPinB) { setResetError(true); return; }
    localStorage.setItem(PIN_KEY, resetPinA);
    setForgotStep("none"); setPinInput(""); setPinError(false);
    setUnlocked(true);
  }
    async function saveKidPin(id: number, pin: string) {
    await api.setPin(id, pin);
    setKidPins((m) => ({ ...m, [id]: "" }));
    setPinMsg(pin ? "PIN set — this child will use it to log in." : "PIN removed — this child logs in without a PIN.");
    loadKids();
    setTimeout(() => setPinMsg(null), 3000);
  }

  if (!unlocked) {
    return (
      <div className="fm-pin-gate">
        <div className="fm-pin-card">
          {forgotStep === "none" && (
            <>
              <div className="fm-pin-ic">🔐</div>
              <h1>Parents' Corner</h1>
              <p className="fm-dash-sub">Enter the parent PIN to view progress and settings (default is 1234).</p>
              <div className="fm-key-row" style={{ maxWidth: 320, margin: "10px auto 0" }}>
                <input className="fm-input" type="password" value={pinInput} maxLength={6}
                  placeholder="PIN" autoFocus style={{ textAlign: "center", letterSpacing: "0.3em" }}
                  onChange={(e) => { setPinInput(e.target.value); setPinError(false); }}
                  onKeyDown={(e) => e.key === "Enter" && (pinInput === getPin() ? setUnlocked(true) : setPinError(true))} />
                <button className="fm-primary" onClick={() => (pinInput === getPin() ? setUnlocked(true) : setPinError(true))}>Open</button>
              </div>
              {pinError && <p className="fm-pin-error">That's not it — try again.</p>}
              <button type="button" className="fm-pin-forgot" onClick={startForgotPin}>Forgot your PIN?</button>
            </>
          )}

          {forgotStep === "verify" && (
            <>
              <div className="fm-pin-ic">🧮</div>
              <h1>Quick parent check</h1>
              <p className="fm-dash-sub">To reset the PIN, answer this so we know a grown-up is here:</p>
              <p className="fm-pin-gate-sum">{gate.a} × {gate.b} = ?</p>
              <div className="fm-key-row" style={{ maxWidth: 320, margin: "10px auto 0" }}>
                <input className="fm-input" inputMode="numeric" value={gateInput}
                  placeholder="Answer" autoFocus style={{ textAlign: "center" }}
                  onChange={(e) => { setGateInput(e.target.value.replace(/\D/g, "")); setGateError(false); }}
                  onKeyDown={(e) => e.key === "Enter" && checkForgotGate()} />
                <button className="fm-primary" onClick={checkForgotGate}>Check</button>
              </div>
              {gateError && <p className="fm-pin-error">Not quite — here's another one to try.</p>}
              <button type="button" className="fm-pin-forgot" onClick={() => setForgotStep("none")}>Back to PIN entry</button>
            </>
          )}

          {forgotStep === "reset" && (
            <>
              <div className="fm-pin-ic">🔑</div>
              <h1>Set a new parent PIN</h1>
              <p className="fm-dash-sub">Choose a new 4–6 digit PIN for Parents' Corner.</p>
              <div className="fm-field" style={{ maxWidth: 320, margin: "10px auto 0" }}>
                <input className="fm-input" type="password" inputMode="numeric" maxLength={6}
                  placeholder="New PIN" autoFocus style={{ textAlign: "center", letterSpacing: "0.3em" }}
                  value={resetPinA} onChange={(e) => { setResetPinA(e.target.value.replace(/\D/g, "")); setResetError(false); }} />
                <input className="fm-input" type="password" inputMode="numeric" maxLength={6}
                  placeholder="Confirm new PIN" style={{ textAlign: "center", letterSpacing: "0.3em", marginTop: 8 }}
                  value={resetPinB} onChange={(e) => { setResetPinB(e.target.value.replace(/\D/g, "")); setResetError(false); }}
                  onKeyDown={(e) => e.key === "Enter" && completePinReset()} />
                <button className="fm-primary" style={{ marginTop: 10, width: "100%" }}
                  disabled={resetPinA.length < 4} onClick={completePinReset}>Save new PIN &amp; open</button>
              </div>
              {resetError && <p className="fm-pin-error">Those don't match — enter at least 4 digits, the same in both boxes.</p>}
            </>
          )}
        </div>
      </div>
    );
  }

  if (!data) return <div className="fm-loading">Preparing the report…</div>;

  const started = data.concepts.filter((c) => c.attempts > 0 || c.status === "mastered");
  const mastered = data.concepts.filter((c) => c.status === "mastered").length;
  const dueRevisions = data.concepts.filter((c) => c.nextRevisionAt && new Date(c.nextRevisionAt) <= new Date());

  const classGroups = (() => {
    const m = new Map<string, { label: string; order: number; items: typeof data.concepts }>();
    for (const c of data.concepts) {
      const key = c.grade <= 2 ? "foundation" : "c" + c.grade;
      if (!m.has(key)) m.set(key, { label: classLabel(c.grade), order: c.grade <= 2 ? 0 : c.grade, items: [] });
      m.get(key)!.items.push(c);
    }
    return [...m.values()].sort((a, b) => a.order - b.order);
  })();

  const provList = providers.length ? providers : FALLBACK_PROVIDERS;
  const curProv = provList.find((p) => p.id === (ai?.provider ?? "anthropic")) ?? provList[0];
  const curModel = ai?.model ?? "";
  const curLocal = !!(ai?.local ?? curProv?.local);
  const aiOn = !!ai?.enabled, aiKeyed = !!ai?.hasKey, aiOnline = ai?.online !== false;

  return (
    <div className="fm-dashboard">
      <header className="fm-dash-header">
        <div className="fm-pcard-ic fm-dash-avatar">👨‍👩‍👧</div>
        <div>
          <h1>{data.profile.name}'s Progress</h1>
          <p className="fm-dash-sub">A calm, honest snapshot of how learning is going — plus the controls to tailor it.</p>
        </div>
      </header>

      <nav className="fm-dash-tabs" role="tablist" aria-label="Parent sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id}
            className={`fm-dash-tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>

      {/* -------- OVERVIEW -------- */}
      {tab === "overview" && (
        <>
          <div className="fm-kpi-grid">
            <div className="fm-kpi"><span className="fm-kpi-ic">⭐</span><div><b>{mastered}</b><span>concepts mastered</span></div></div>
            <div className="fm-kpi"><span className="fm-kpi-ic">📚</span><div><b>{started.length}</b><span>concepts started</span></div></div>
            <div className="fm-kpi"><span className="fm-kpi-ic">🏅</span><div><b>{data.badges.length}</b><span>badges earned</span></div></div>
            <div className="fm-kpi"><span className="fm-kpi-ic">🔔</span><div><b>{dueRevisions.length}</b><span>revisions due</span></div></div>
          </div>
          {dueRevisions.length > 0 && (
            <p className="fm-callout">🔔 Memory boosters due: {dueRevisions.map((c) => c.name).join(", ")}. A 5-minute revisit keeps mastery strong!</p>
          )}
          {trend && (
            <Section id="trend" icon="📈" title="This week" sub="14-day activity trend, plus a short weekly note.">
              <TrendChart days={trend.days} />
              {trend.summary && (
                <p className="fm-callout">
                  {trend.summaryOk ? "🤖 " : "📝 "}{trend.summary}
                  {!trend.summaryOk && <span className="fm-dash-note" style={{ display: "block", marginTop: 4 }}>Turn on the AI Tutor (AI &amp; Media tab) for a personalised AI-written version of this note.</span>}
                </p>
              )}
            </Section>
          )}
          {patterns && patterns.patterns.length > 0 && (
            <Section id="mistake-patterns" icon="🔍" title="Mistake patterns" sub="Skill gaps showing up across more than one lesson.">
              {patterns.insight && (
                <p className="fm-callout">
                  {patterns.insightOk ? "🤖 " : "📝 "}{patterns.insight}
                  {!patterns.insightOk && <span className="fm-dash-note" style={{ display: "block", marginTop: 4 }}>Turn on the AI Tutor (AI &amp; Media tab) for a personalised AI-written version of this note.</span>}
                </p>
              )}
              <div className="fm-pattern-list">
                {patterns.patterns.map((p) => (
                  <div key={p.familyId} className="fm-pattern-card">
                    <div className="fm-pattern-head">
                      <strong>{p.label}</strong>
                      <span className="fm-pattern-count">{p.totalWrongAttempts} wrong attempt{p.totalWrongAttempts === 1 ? "" : "s"}</span>
                    </div>
                    <div className="fm-pattern-chips">
                      {p.concepts.map((c) => <span key={c.id} className="fm-pattern-chip">{c.name}</span>)}
                    </div>
                    <p className="fm-pattern-tip">💡 {p.tip}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}
          {data.tips.length > 0 && (
            <Section id="home-tips" icon="🏠" title="How to help at home" sub="Gentle, specific things to try together.">
              {data.tips.map((t) => (
                <div key={t.concept} className="fm-callout">
                  <strong>{t.concept}</strong>
                  {t.homeTip && <p>🏠 Try together: {t.homeTip}</p>}
                  {t.fixes.map((f, i) => <p key={i}>💡 {f}</p>)}
                </div>
              ))}
            </Section>
          )}
          <Section id="badges" icon="🏅" title="Badges" sub="Milestones your child has earned.">
            <div className="fm-badge-row">
              {data.badges.length
                ? data.badges.map((b) => <span key={b.badge_id} className="fm-badge">🏅 {b.badge_id.replace(/-/g, " ")}</span>)
                : <span className="fm-dash-note">No badges yet — they'll come!</span>}
            </div>
          </Section>
        </>
      )}

      {/* -------- PROGRESS -------- */}
      {tab === "progress" && (
        <Section id="conceptmap" icon="🗺️" title="Concept map" sub="Progress by class — tap a class to expand its lessons. Untick a concept to hide it from your child's map (progress is kept if you turn it back on).">
          {classGroups.map((grp, gi) => {
            const gMastered = grp.items.filter((c) => c.status === "mastered").length;
            const gAtt = grp.items.reduce((s, c) => s + c.attempts, 0);
            const gCor = grp.items.reduce((s, c) => s + c.correct, 0);
            const gAcc = gAtt ? Math.round((gCor / gAtt) * 100) : null;
            const pct = Math.round((gMastered / grp.items.length) * 100);
            return (
              <details className="fm-class-panel" key={grp.label} open={gi === 0}>
                <summary>
                  <span className="fm-class-title">{grp.label}</span>
                  <span className="fm-class-meta">⭐ {gMastered}/{grp.items.length} mastered{gAcc !== null ? ` · ${gAcc}% accuracy` : ""}</span>
                  <span className="fm-class-bar"><i style={{ width: `${pct}%` }} /></span>
                </summary>
                <table className="fm-dash-table">
                  <thead><tr><th>Concept</th><th>Status</th><th>Accuracy</th><th>Tries</th><th>Hints</th><th>Show to child</th></tr></thead>
                  <tbody>
                    {grp.items.map((c) => {
                      const acc = c.attempts ? Math.round((c.correct / c.attempts) * 100) : null;
                      return (
                        <tr key={c.id} className={c.disabled ? "fm-row-disabled" : ""}>
                          <td>{c.name}<div className="fm-dash-strand">{c.strand} · Class {c.grade}</div></td>
                          <td>{STATUS_LABEL[c.status] ?? c.status}</td>
                          <td>{acc === null ? "—" : (<div className="fm-acc"><div className="fm-acc-bar"><div style={{ width: `${acc}%` }} className={acc >= 70 ? "hi" : "lo"} /></div><span>{acc}%</span></div>)}</td>
                          <td>{c.attempts || "—"}</td>
                          <td>{c.hints || "—"}</td>
                          <td className="fm-enable-cell">
                            <input
                              type="checkbox"
                              className="fm-enable-checkbox"
                              checked={!c.disabled}
                              onChange={(e) => toggleConceptEnabled(c.id, e.target.checked)}
                              aria-label={`${c.disabled ? "Show" : "Hide"} ${c.name} for ${data.profile.name}`}
                              title={c.disabled ? "Hidden — tick to show this concept again" : "Shown — untick to hide this concept"}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </details>
            );
          })}
          <p className="fm-dash-note">Hints are GOOD — they mean your child asked for help instead of giving up. Never scold hint usage.</p>
        </Section>
      )}

      {/* -------- HOMEWORK -------- */}
      {tab === "homework" && (
        <Section id="homework" icon="📚" title="Homework" sub="Subjects studied from the textbook, practice tests and where to help.">
          <ParentHomework name={data.profile.name} />
        </Section>
      )}

      {/* -------- CREATE -------- */}
      {tab === "create" && (
        <Section id="create" icon="✏️" title="Create a lesson" sub="Extend the syllabus with a new AI-authored, verified lesson.">
          <CreateLesson />
        </Section>
      )}

      {/* -------- AI & MEDIA -------- */}
      {tab === "tutor" && (
        <>
          <Section id="ai-tutor" icon="🤖" title="AI Tutor" sub="Optional. Grounded in verified lessons. Cloud providers or a fully-offline local model (Ollama / LM Studio).">
            <div className="fm-setting">
              <div className="fm-setting-txt"><b>Enable AI Tutor</b><span>Robo Reason can rephrase lessons and explain mistakes. Only lesson content and the current question are ever sent — never your child's name or history. Keys are stored encrypted on this computer.</span></div>
              <Switch checked={aiOn} onChange={(v) => saveAi({ enabled: v })} />
            </div>
            <div className="fm-field">
              <label>Provider</label>
              <div className="fm-key-row">
                <select className="fm-input fm-w-provider" value={ai?.provider ?? "anthropic"}
                  onChange={(e) => { saveAi({ provider: e.target.value, model: "" }); setCustomModel(false); setAiKey(""); setUrlInput(""); }}>
                  <optgroup label="☁️ Cloud (needs API key)">
                    {provList.filter((p) => !p.local).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </optgroup>
                  <optgroup label="💻 On-device (no key, offline)">
                    {provList.filter((p) => p.local).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </optgroup>
                </select>
              </div>
            </div>
            {curLocal ? (
              <div className="fm-field">
                <label>Local server URL</label>
                <div className="fm-key-row">
                  <input className="fm-input" placeholder={ai?.baseUrl || curProv?.defaultUrl || "http://localhost:11434/v1/chat/completions"}
                    value={urlInput} onChange={(e) => setUrlInput(e.target.value)} />
                  <button className="fm-secondary" disabled={!urlInput.trim()} onClick={() => { saveAi({ baseUrl: urlInput.trim() }); setUrlInput(""); }}>Save</button>
                  {ai?.baseUrl && <button className="fm-secondary" onClick={() => saveAi({ baseUrl: "" })}>Reset</button>}
                </div>
                <p className="fm-dash-note" style={{ margin: 0 }}>Runs entirely on this computer — no key, no internet, private. {curProv?.keyHint ? `Setup: ${curProv.keyHint}.` : ""} Default endpoint is used unless you set one.</p>
              </div>
            ) : (
              <div className="fm-field">
                <label>API key</label>
                <div className="fm-key-row">
                  <input className="fm-input" type="password" placeholder={aiKeyed ? "API key saved ✓ (paste to replace)" : "Paste your API key"}
                    value={aiKey} onChange={(e) => setAiKey(e.target.value)} />
                  <button className="fm-secondary" disabled={!aiKey} onClick={() => { saveAi({ apiKey: aiKey }); setAiKey(""); }}>Save</button>
                </div>
                {curProv?.keyHint && <p className="fm-dash-note" style={{ margin: 0 }}>Get a {curProv.label} key at {curProv.keyHint}.</p>}
              </div>
            )}
            <div className="fm-field">
              <label>Model</label>
              <div className="fm-key-row">
                <select className="fm-input fm-w-model" value={customModel ? "__custom" : curModel}
                  onChange={(e) => { if (e.target.value === "__custom") { setCustomModel(true); setModelInput(curModel || (curProv?.defaultModel ?? "")); } else { setCustomModel(false); saveAi({ model: e.target.value }); } }}>
                  <option value="">Provider default{curProv ? ` (${curProv.defaultModel})` : ""}</option>
                  {curProv?.models.map((m) => <option key={m} value={m}>{m}</option>)}
                  <option value="__custom">Custom model…</option>
                </select>
                {customModel && (<><input className="fm-input" placeholder="exact model id, e.g. gpt-5.6" value={modelInput} onChange={(e) => setModelInput(e.target.value)} /><button className="fm-secondary" disabled={!modelInput.trim()} onClick={() => saveAi({ model: modelInput.trim() })}>Set</button></>)}
              </div>
            </div>
            <div className="fm-pill-row">
              <span className={`fm-pill ${aiOn ? "on" : "off"}`}>{aiOn ? "● Enabled" : "○ Disabled"}</span>
              {curLocal
                ? <span className="fm-pill on">💻 On-device · no key needed</span>
                : <span className={`fm-pill ${aiKeyed ? "on" : "off"}`}>{aiKeyed ? "Key saved" : "No key"}</span>}
              {!curLocal && <span className={`fm-pill ${aiOnline ? "on" : "warn"}`}>{aiOnline ? "Online" : "Offline"}</span>}
              <span className="fm-pill">Model: {ai?.effectiveModel ?? curProv?.defaultModel}{ai?.model ? "" : " (default)"}</span>
              {aiSaved && <span className="fm-pill on">Saved ✓</span>}
            </div>
          </Section>

          {!bridgeReady && <p className="fm-gate-msg" style={{ maxWidth: 640 }}>⚠️ Picture posters and Sarvam voice need a full restart. Please <strong>fully close and reopen FearlessMath</strong> (not just reload) so these settings can be saved.</p>}
          {mediaMsg && <p className="fm-gate-msg" style={{ maxWidth: 640 }}>{mediaMsg}</p>}

          <Section id="posters" icon="✨" title="Picture posters" sub="Online, optional. Illustrated posters saved on this computer and reused instantly.">
            <div className="fm-setting">
              <div className="fm-setting-txt"><b>Enable picture posters</b><span>A “✨ Picture it” button appears on stories and concepts. Images are cached locally and never re-generated unless you ask.</span></div>
              <Switch checked={!!media?.image.enabled} onChange={(v) => saveMedia({ image: { enabled: v } })} />
            </div>
            <div className="fm-field">
              <label>OpenAI API key</label>
              <div className="fm-key-row">
                <input className="fm-input" type="password" placeholder={media?.image.hasKey ? "OpenAI key saved ✓ (paste to replace)" : "Paste your OpenAI API key"} value={imgKey} onChange={(e) => setImgKey(e.target.value)} />
                <button className="fm-secondary" disabled={!imgKey} onClick={() => { saveMedia({ image: { apiKey: imgKey } }); setImgKey(""); }}>Save</button>
              </div>
            </div>
            <div className="fm-field">
              <label>Model &amp; quality</label>
              <div className="fm-key-row">
                <select className="fm-input fm-w-model" value={media?.image.model ?? "gpt-image-2"} onChange={(e) => saveMedia({ image: { model: e.target.value } })}>
                  <option value="gpt-image-2">gpt-image-2 (newest)</option><option value="gpt-image-1.5">gpt-image-1.5</option><option value="gpt-image-1">gpt-image-1</option>
                </select>
                <select className="fm-input fm-w-qual" value={media?.image.quality ?? "high"} onChange={(e) => saveMedia({ image: { quality: e.target.value } })}>
                  <option value="high">High quality</option><option value="medium">Medium</option><option value="low">Low (cheapest)</option>
                </select>
              </div>
            </div>
            <div className="fm-pill-row">
              <span className={`fm-pill ${media?.image.enabled ? "on" : "off"}`}>{media?.image.enabled ? "● Enabled" : "○ Disabled"}</span>
              <span className={`fm-pill ${media?.image.hasKey ? "on" : "off"}`}>{media?.image.hasKey ? "Key saved" : "No key"}</span>
              <span className={`fm-pill ${media?.online ? "on" : "warn"}`}>{media?.online ? "Online" : "Offline"}</span>
            </div>
            <div style={{ marginTop: 12 }}><button className="fm-secondary" disabled={!bridgeReady} onClick={clearMediaCache}>Clear saved pictures &amp; voice</button></div>
          </Section>

          <Section id="voice" icon="🔊" title="Voice readout" sub="Built-in works offline; Sarvam AI gives a warm Indian voice (falls back automatically).">
            <div className="fm-field">
              <label>Voice provider &amp; key</label>
              <div className="fm-key-row">
                <select className="fm-input fm-w-provider" value={media?.voice.provider ?? "browser"} onChange={(e) => saveMedia({ voice: { provider: e.target.value } })}>
                  <option value="browser">Built-in (offline)</option><option value="sarvam">Sarvam AI (Indian voice)</option>
                </select>
                <input className="fm-input" type="password" placeholder={media?.voice.hasKey ? "Sarvam key saved ✓ (paste to replace)" : "Paste your Sarvam API key"} value={voiceKey} onChange={(e) => setVoiceKey(e.target.value)} />
                <button className="fm-secondary" disabled={!voiceKey} onClick={() => { saveMedia({ voice: { apiKey: voiceKey } }); setVoiceKey(""); }}>Save</button>
              </div>
            </div>
            {media?.voice.provider === "sarvam" && (
              <div className="fm-field">
                <label>AI voice model</label>
                <select className="fm-input fm-w-model" value={media?.voice.model ?? "bulbul:v3"} onChange={(e) => {
                  const m = e.target.value;
                  saveMedia({ voice: { model: m, speaker: m === "bulbul:v2" ? "anushka" : "roopa" } });
                }}>
                  <option value="bulbul:v3">Bulbul v3 — newest, best for storytelling ★</option>
                  <option value="bulbul:v2">Bulbul v2 — classic voices</option>
                </select>
              </div>
            )}
            {media?.voice.provider === "sarvam" && (
              <div className="fm-field">
                <label>Voice ({media?.voice.model ?? "bulbul:v3"})</label>
                <select className="fm-input fm-w-model" value={media?.voice.speaker ?? ((media?.voice.model ?? "bulbul:v3") === "bulbul:v2" ? "anushka" : "roopa")} onChange={(e) => saveMedia({ voice: { speaker: e.target.value } })}>
                  {(media?.voice.model ?? "bulbul:v3") === "bulbul:v2" ? (
                    <>
                      <option value="anushka">Anushka — warm &amp; clear (girl) ★</option>
                      <option value="manisha">Manisha — soft &amp; friendly (girl)</option>
                      <option value="vidya">Vidya — calm &amp; pleasant (girl)</option>
                      <option value="arya">Arya — bright &amp; cheerful (girl)</option>
                      <option value="abhilash">Abhilash — steady &amp; confident (boy)</option>
                      <option value="karun">Karun — friendly &amp; energetic (boy)</option>
                      <option value="hitesh">Hitesh — bold &amp; expressive (boy)</option>
                    </>
                  ) : (
                    <>
                      <option value="roopa">Roopa — gentle &amp; soothing (best for stories) ★</option>
                      <option value="priya">Priya — cheerful &amp; engaging</option><option value="neha">Neha — energetic &amp; warm</option>
                      <option value="suhani">Suhani — pleasant &amp; soothing</option><option value="kavya">Kavya — polished &amp; articulate</option>
                      <option value="pooja">Pooja — cheerful &amp; engaging</option><option value="ritu">Ritu — expressive &amp; lively</option>
                      <option value="shubh">Shubh — confident &amp; bold (boy)</option>
                    </>
                  )}
                </select>
              </div>
            )}
            <div className="fm-pill-row">
              <span className="fm-pill on">{media?.voice.provider === "sarvam" ? `Sarvam ${media?.voice.model ?? "bulbul:v3"} (${media?.voice.speaker})` : "Built-in"}</span>
              <span className={`fm-pill ${media?.voice.hasKey ? "on" : "off"}`}>{media?.voice.hasKey ? "Key saved" : "No key"}</span>
            </div>
          </Section>
        </>
      )}

      {/* -------- SETTINGS -------- */}
      {tab === "settings" && (
        <>
          <Section id="kidpins" icon="🔑" title="Kid login PINs" sub="Give each child a 4–6 digit PIN they'll type to log in. Leave blank for no PIN.">
            {kids.length === 0 && <p className="fm-dash-note">No child profiles yet. Add one from the login screen (Switch user → Add user).</p>}
            {kids.map((k) => (
              <div className="fm-field fm-kidpin" key={k.id}>
                <label>{k.name} · {kidClassLabel(k.grade)} {k.hasPin ? "🔒 PIN set" : "🔓 no PIN"}</label>
                <div className="fm-key-row">
                  <input className="fm-input fm-w-pin" type="password" inputMode="numeric" maxLength={6}
                    placeholder={k.hasPin ? "Enter new PIN to change" : "Set a 4–6 digit PIN"}
                    value={kidPins[k.id] ?? ""} onChange={(e) => setKidPins((m) => ({ ...m, [k.id]: e.target.value.replace(/\D/g, "") }))} />
                  <button className="fm-secondary" disabled={(kidPins[k.id] ?? "").length < 4} onClick={() => saveKidPin(k.id, kidPins[k.id] ?? "")}>Set PIN</button>
                  {k.hasPin && <button className="fm-secondary" onClick={() => saveKidPin(k.id, "")}>Remove</button>}
                </div>
              </div>
            ))}
            {pinMsg && <p className="fm-dash-note" style={{ color: "var(--good)" }}>{pinMsg}</p>}
          </Section>

          <Section id="languages" icon="🌐" title="Languages" sub={`English is always on. Turn on Hindi or Telugu to let ${data?.profile?.name || "your child"} switch to them from the home screen.`}>
            <div className="fm-setting">
              <div className="fm-setting-txt"><b>English</b><span>Always available — the default language.</span></div>
              <span className="fm-badge"><Check size={12} /> Always on</span>
            </div>
            <div className="fm-setting">
              <div className="fm-setting-txt"><b>हिंदी (Hindi)</b><span>Lesson text, the language switcher chip, and read-aloud will offer Hindi.</span></div>
              <Switch checked={(enabledLangs ?? []).includes("hi")} onChange={(v) => toggleLanguageEnabled("hi", v)} />
            </div>
            <div className="fm-setting">
              <div className="fm-setting-txt"><b>తెలుగు (Telugu)</b><span>Lesson text, the language switcher chip, and read-aloud will offer Telugu.</span></div>
              <Switch checked={(enabledLangs ?? []).includes("te")} onChange={(v) => toggleLanguageEnabled("te", v)} />
            </div>
          </Section>

          <Section id="appsettings" icon="⚙️" title="App settings" sub="Guardrails and the parent PIN.">
            <div className="fm-setting">
              <div className="fm-setting-txt"><b>Explorer mode</b><span>Locked concepts become previewable (🔍) so you can review all content. Turn OFF before handing the app to your child, so the learning path stays guided.</span></div>
              <Switch defaultChecked={localStorage.getItem("fm_explore") === "1"} onChange={(v) => localStorage.setItem("fm_explore", v ? "1" : "0")} />
            </div>
            <div className="fm-setting">
              <div className="fm-setting-txt"><b>Playful skin (PP1–Class 2)</b><span>Bigger buttons and text, and voice read-aloud turns ON so the youngest learners can play by listening. Best paired with the Little Sprouts stops.</span></div>
              <Switch defaultChecked={localStorage.getItem("fm_skin") === "playful"}
                onChange={(v) => { localStorage.setItem("fm_skin", v ? "playful" : "classic"); document.body.classList.toggle("skin-playful", v); if (v) localStorage.setItem("fm_autoread", "1"); }} />
            </div>
            <div className="fm-field">
              <label>Change parent PIN (to open this dashboard)</label>
              <div className="fm-key-row">
                <input className="fm-input fm-w-pin" type="password" maxLength={6} placeholder="New PIN" value={newPin} onChange={(e) => setNewPin(e.target.value)} />
                <button className="fm-secondary" disabled={newPin.length < 4} onClick={() => { localStorage.setItem(PIN_KEY, newPin); setNewPin(""); setPinMsg("Parent PIN updated."); setTimeout(() => setPinMsg(null), 2500); }}>Change PIN</button>
              </div>
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
