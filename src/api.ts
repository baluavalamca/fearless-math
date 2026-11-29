/** Typed mirror of the preload bridge (electron/preload.js). */

export type ConceptStatus = "locked" | "available" | "learning" | "practicing" | "mastered";

export interface Profile { id: number; name: string; role: string; grade: number; age: number | null; avatar: string; hasPin?: boolean }
/** Study kit: a hard word with meanings in three languages and similar / opposite words. */
export interface KitWord { word: string; pronunciation: string; meaning: string; localMeaning?: string; similar: { word: string; say: string }[]; opposite: { word: string; say: string }[]; emoji?: string; meanings?: { en?: string; te?: string; hi?: string } }
export interface KitQuestion { id: string; type: HwType; q: string; options?: string[]; answer: string; marks: number }
export interface KitPaper { questions: KitQuestion[]; at: string; source: "robo" | "lesson" }
export interface KitResult { id: string; score: number | null; feedback?: string; auto?: boolean; byRobo?: boolean }
export interface KitAttempt { at: string; source: string; score: number; total: number }

/** Where a chapter sits in the NCERT syllabus (schema/syllabus.json). */
export interface ChapterInfo { cls: string; subject: string; code: string; book: string; unit: string; n: number; title: string }

export interface ConceptCard {
  id: string; name: string; grade: number; strand: string;
  /** "maths" for the original lessons; otherwise a key of schema/subjects.json. */
  subject: string;
  /** "PP1" | "PP2" for level-0 lessons, else null. */
  cls?: "PP1" | "PP2" | null;
  /** Teaching order inside a class (lower first); null = by id. */
  order?: number | null;
  /** Written by the AI tutor for an NCERT chapter (checked, not teacher-reviewed). */
  aiMade?: boolean;
  prerequisites: string[]; world: string | null; character: string | null;
  status: ConceptStatus;
}

export interface Question {
  id: string; type: "mcq" | "text" | "fraction" | "number";
  q: string; options?: { label: string; mistakeTag?: string; emoji?: string }[];
  answer: string; hintLadder: string[]; explain?: string; visual?: unknown;
}

export interface Method { name: string; whenToUse: string; steps: string[]; example: string; visual?: unknown }
/** One teaching screen of a non-maths lesson (schema/flows.json lists the kinds). */
export interface FlowStep { kind: string; title?: string; [field: string]: unknown }

export interface Concept {
  id: string; name: string; grade: number; strand: string;
  /** Non-maths lessons: subject key + ordered teaching steps (docs/SUBJECT-LEARNING-FLOWS.md). */
  subject?: string;
  steps?: FlowStep[];
  prerequisites: string[];
  whatIsIt: string; whyNeeded: string; realLifeUses: string[];
  vocabulary: { term: string; meaning: string }[];
  story: { title: string; characters: string[]; text: string; extractedProblem: string; answerInStory: string };
  visual: { component: string; props: Record<string, unknown>; caption: string };
  /** Textbook-style "See it" section: each idea SHOWN with several picture examples. */
  teachingGallery?: { title: string; note?: string; examples: { component: string; props: Record<string, unknown>; caption: string }[] }[];
  standardMethod: { summary: string; steps: string[] };
  mentalMathMethod?: Method;
  abacusMethod?: Method;
  vedicMethod?: Method;
  alternateMethods?: Method[];
  workedExamples: { problem: string; steps: string[]; answer: string; visual?: unknown }[];
  /** The easy method school skips — SHORTCUT drilled with its own guided practice. */
  trickPractice?: { trick: string; intro: string; questions: Question[] };
  /** Live simulator: drag sliders, watch the shape/graph AND its formula update in
   *  real time (GeoGebra/Desmos/PhET-style "change a value, see the math change"). */
  liveSim?: {
    title: string;
    /** One playful line shown above the sliders. */
    hook?: string;
    kind: "solid3d" | "graph2d" | "shape2d";
    /** Which shape/curve within the kind, e.g. "cuboid" | "cylinder" | "cone" | "sphere" | "cube"
     *  (solid3d); "circle" | "rectangle" (shape2d); "linear" | "quadratic" (graph2d). */
    shape: string;
    sliders: { key: string; label: string; min: number; max: number; step?: number; default: number; unit?: string }[];
    /** Live-computed readouts. `expr` is a tiny safe arithmetic expression over the
     *  slider keys + PI (see src/liveExpr.ts) — never eval()'d. */
    formulas: { name: string; expr: string; unit?: string; decimals?: number }[];
    color?: "accent" | "good" | "cool";
  };
  commonMistakes: { mistakeTag: string; mistake: string; fix: string }[];
  practice: { easy: Question[]; medium: Question[]; challenge: Question[] };
  masteryCheck: { questions: Question[]; passThreshold: number; requireTeachBack: boolean };
  teachBackPrompt: string;
  revisionCard: { summary: string; reviewAfterDays: number[] };
  /** Optional "Did you know?" facts shown in the glossary tab (else generated on demand by AI). */
  funFacts?: string[];
  /** Optional authored flashcards; if absent, cards are auto-derived from the glossary + revision card. */
  flashcards?: { front: string; back: string }[];
  /** Memory hook / mnemonic — the easiest way to REMEMBER this (e.g. BODMAS, SOH-CAH-TOA). */
  rememberIt?: { hook: string; unpack?: string };
  /** The curiosity questions kids actually ask, with kid-friendly answers (elaborative "why"). */
  studentQuestions?: { q: string; a: string }[];
  /** Key formulas with a memory aid and when to use each. */
  formulas?: { name: string; formula: string; remember?: string; whenToUse?: string }[];
  gameMission?: { world: string; title: string; brief: string; character?: string };
  realLifeProject?: string;
  /** Optional video resource for this concept: a locally-attached MP3/MP4 file (copied into
   *  the app's own storage), a YouTube link (played in-app via a privacy-enhanced embedded
   *  player, with a "watch on YouTube" fallback), and/or an auto-generated Google Veo prompt
   *  a parent can use to create a short explainer clip. A parent can attach a YouTube link to
   *  ANY concept at runtime (via video:setYoutube) even if the content pack authored none here. */
  video?: {
    /** Approximate duration of the attached/linked video, in seconds. */
    time?: number;
    /** Relative path (within the app's userData/videos folder) to a locally-attached MP3/MP4 file. */
    localFile?: string;
    /** A YouTube video URL for this concept, played in-app via an embedded player. */
    youtubeUrl?: string;
    /** Auto-generated (or hand-tuned) prompt for Google Veo to create a short (<=8s) explainer clip. */
    veoPrompt?: string;
  };
  /** Activity-book style practice — the playful formats real math activity books use
   *  (dot-to-dot, tracing, mazes, color-by-answer, match-up), reimagined as click-based
   *  interactions. Optional and independent: a concept can offer any subset. Each format
   *  is graded (right/wrong), not just decorative, so it still counts as real practice. */
  activityBook?: {
    /** Click the dots in the correct order (usually a skip-count sequence) to reveal a picture. */
    dotToDot?: {
      title: string;
      instructions: string;
      /** Dots IN SOLVE ORDER. x/y are percent coordinates (0-100) within a 100x100 board. */
      dots: { x: number; y: number; label: string }[];
      /** Shown after completion, e.g. "You revealed a Star!". */
      revealName?: string;
    };
    /** Click the stroke-order dots along a numeral/shape outline to "trace" it. */
    traceIt?: {
      title: string;
      instructions: string;
      /** What's being traced, shown big and faint behind the dots (e.g. "5", "△"). */
      glyph: string;
      /** Points IN STROKE ORDER, percent coordinates (0-100) within a 100x100 board. */
      points: { x: number; y: number }[];
    };
    /** A short branching path: solve the question at each fork to head toward the goal. */
    maze?: {
      title: string;
      instructions: string;
      goalLabel: string;
      forks: { q: Question; branches: [string, string]; correctBranch: 0 | 1 }[];
    };
    /** Solve each region's question, match the answer to a legend color, then click to fill it. */
    colorByAnswer?: {
      title: string;
      instructions: string;
      /** viewBox for the SVG picture, default "0 0 200 200" if omitted. */
      viewBox?: string;
      /** key -> swatch color + which answer value maps to that key. */
      legend: { key: string; color: string; matchAnswer: string }[];
      /** Each region is one SVG <path> `d` string gated by its own question. */
      regions: { id: string; d: string; q: Question }[];
    };
    /** Click a left card then its matching right card to connect equivalent pairs. */
    matchUp?: {
      title: string;
      instructions: string;
      pairs: { id: string; left: string; right: string }[];
    };
  };
}

export interface Verdict {
  correct: boolean;
  mistakeTag: string | null;
  explain: string | null;
  mistake: { mistakeTag: string; mistake: string; fix: string } | null;
  hintLadder: string[];
}

export interface MasteryResult {
  status: "mastered" | "needs-practice" | "incomplete";
  score: number | null;
  teachBackPending?: boolean;
}

export interface ClinicItem {
  conceptId: string;
  conceptName: string;
  question: Question;
  tries: number;
  mistake: { mistakeTag: string; mistake: string; fix: string } | null;
}

export interface DashboardConcept {
  id: string; name: string; strand: string; grade: number;
  status: string; masteryScore: number | null;
  attempts: number; correct: number; hints: number;
  nextRevisionAt: string | null;
  /** How many spaced-revision reviews this concept has passed (SM-2 repetitions).
   *  Grows as the child keeps recalling it well; resets to 0 on a forgotten/lapsed review. */
  reviewStreak: number;
  masteredAt: string | null;
  /** True when a parent has switched this concept off — hidden from Ganita Grove. */
  disabled: boolean;
}

/** One concept's worth of formulas, for the Formula Book screen (see concepts:listFormulas). */
export interface FormulaGroup {
  id: string; name: string; grade: number; strand: string;
  formulas: { name: string; formula: string; remember?: string; whenToUse?: string }[];
}

export interface DashboardData {
  profile: { name: string; grade: number };
  concepts: DashboardConcept[];
  badges: { badge_id: string; earned_at: string }[];
  tips: { concept: string; homeTip: string | null; fixes: string[] }[];
}

/** One day of the 14-day activity trend. */
export interface TrendDay { date: string; attempts: number; correct: number; masteredCumulative: number }
export interface TrendWeek { attempts: number; correct: number; accuracyPct: number | null; activeDays: number; conceptsMasteredThisWeek: number }
export interface DashboardTrend {
  days: TrendDay[];
  week: TrendWeek | null;
  /** A short weekly narrative — AI-written when a provider is configured, otherwise a
   *  plain-language fallback computed locally (summaryOk tells you which). */
  summary: string | null;
  summaryOk: boolean;
}

/** One named cross-concept skill gap (#433) — a group of 2+ lessons where the child
 *  has unresolved wrong answers that all draw on the same underlying skill. */
export interface MistakePattern {
  familyId: string;
  label: string;
  /** A built-in, always-available tip (used even when the AI insight isn't). */
  tip: string;
  concepts: { id: string; name: string }[];
  totalWrongAttempts: number;
}
export interface MistakePatternsResult {
  patterns: MistakePattern[];
  /** A short note naming the biggest pattern — AI-written when available, otherwise a
   *  plain-language fallback computed locally (insightOk tells you which). */
  insight: string | null;
  insightOk: boolean;
}

interface FmBridge {
  getProfile(): Promise<{ id: number; name: string; grade: number }>;
  listConcepts(): Promise<ConceptCard[]>;
  getConcept(id: string): Promise<Concept>;
  /** AI tutor writes (and the content checker verifies) a lesson for one NCERT chapter. */
  makeChapterLesson(info: ChapterInfo): Promise<{ ok: boolean; id?: string; reason?: string; errors?: string[] }>;
  /** Delete an AI-made chapter lesson (to make it again). */
  removeChapterLesson(id: string): Promise<{ ok: boolean }>;
  /** Robo writes new examples for a lesson screen. */
  moreExamples(p: { conceptId: string; stepIndex: number }): Promise<{ ok: boolean; reason?: string; examples?: { emoji: string; title: string; text: string }[] }>;
  /** Robo writes new practice questions on the lesson (checked: answer among options, 3 hints). */
  moreQuestions(p: { conceptId: string; n: number; seed: number }): Promise<{ ok: boolean; reason?: string; questions?: Question[] }>;
  listFormulas(): Promise<FormulaGroup[]>;
  setConceptEnabled(p: { conceptId: string; enabled: boolean }): Promise<{ ok: boolean }>;
  contentLanguages(): Promise<string[]>;
  setLanguage(lang: string): Promise<{ lang: string; available: string[] }>;
  /** Non-English languages ("hi", "te", ...) a parent has turned on for the active child. */
  listEnabledLanguages(): Promise<string[]>;
  /** Parent toggles Hindi/Telugu on/off for the active child. English can't be disabled. */
  setLanguageEnabled(p: { lang: string; enabled: boolean }): Promise<{ ok: boolean; activeLang?: string }>;
  lessonStarted(id: string): Promise<unknown>;
  submitAnswer(p: { conceptId: string; questionId: string; context: string; answer: string; hintsUsed: number; question?: Question }): Promise<Verdict>;
  listProfiles(): Promise<Profile[]>;
  activeProfile(): Promise<Profile | null>;
  createProfile(p: { name: string; role: string; grade: number; age: number | null; avatar?: string; pin?: string }): Promise<Profile>;
  setActiveProfile(id: number): Promise<Profile>;
  setPin(id: number, pin: string): Promise<Profile>;
  verifyPin(id: number, pin: string): Promise<boolean>;
  finishMastery(p: { conceptId: string; teachBackDone: boolean }): Promise<MasteryResult>;
  listBadges(): Promise<{ badge_id: string; earned_at: string }[]>;
  clinicList(): Promise<ClinicItem[]>;
  getDashboard(): Promise<DashboardData>;
  getDashboardTrend(): Promise<DashboardTrend>;
  mistakePatterns(): Promise<MistakePatternsResult>;
  aiStatus(): Promise<AiStatus>;
  aiConfigure(cfg: { enabled?: boolean; provider?: string; apiKey?: string; model?: string; baseUrl?: string }): Promise<AiStatus>;
  aiProviders(): Promise<ProviderInfo[]>;
  aiExplain(p: { conceptId: string; style: "simpler" | "story" | "real-life" | "more-examples" | "fun-fact" }): Promise<AiExplain>;
  aiWhyWrong(p: { conceptId: string; questionId: string; answerGiven: string }): Promise<AiWhyWrong>;
  aiCoach(p: { conceptId: string; questionId: string; answerGiven: string; question?: Question }): Promise<AiCoach>;
  aiRephrase(p: { conceptId: string; questionId: string; question?: Question }): Promise<AiRephrase>;
  aiAsk(p: { question: string; history?: { role: "user" | "bot"; text: string }[] }): Promise<AiAsk>;
  aiHomework(p: { imageBase64: string; mime: string; mode: "solve" | "coach" }): Promise<AiHomework>;
  mediaStatus(): Promise<MediaStatus>;
  mediaConfigure(cfg: MediaConfig): Promise<MediaStatus>;
  getCachedImage(p: { conceptId: string; style: string }): Promise<ImageResult>;
  generateImage(p: { conceptId: string; style: string; prompt: string; force?: boolean }): Promise<ImageResult>;
  sarvamSpeak(p: { text: string; speaker?: string; style?: string; pace?: number; temperature?: number }): Promise<TtsResult>;
  hw: HwBridge;
  savePdf(p: { html: string; fileName: string }): Promise<{ ok: boolean; reason?: string; path?: string }>;
  /** Print a document with the system print dialog. */
  printPdf(p: { html: string }): Promise<{ ok: boolean }>;
  /** Study kit for a lesson: hard words and a test paper. */
  kit: {
    get(p: { conceptId: string }): Promise<{ hardWords: { words: KitWord[]; at: string } | null; paper: KitPaper | null; attempts: KitAttempt[]; aiOn: boolean }>;
    hardWords(p: { conceptId: string }): Promise<{ ok: boolean; reason?: string; words?: KitWord[] }>;
    paper(p: { conceptId: string; counts?: Partial<Record<HwType, number>> }): Promise<{ ok: boolean; reason?: string; paper?: KitPaper }>;
    mark(p: { conceptId: string; questions: KitQuestion[]; answers: Record<string, string> }): Promise<{ ok: boolean; results: KitResult[] }>;
    saveAttempt(p: { conceptId: string; attempt: Omit<KitAttempt, "at"> }): Promise<{ ok: boolean }>;
  };
  openPdf(path: string): Promise<{ ok: boolean }>;
  mediaClearCache(what?: "all" | "images" | "tts"): Promise<{ ok: boolean; removed: number }>;
  sarvamTranscribe(p: { audioBase64: string; mime?: string; language?: string }): Promise<SttResult>;
  createConcept(p: { topic: string; grade?: number; language?: string; ground?: boolean; verify?: boolean }): Promise<CreateConceptResult>;
  listUserConcepts(): Promise<(ConceptCard & { whatIsIt?: string })[]>;
  deleteConcept(id: string): Promise<{ ok: boolean; reason?: string }>;
  pickVideoFile(conceptId: string): Promise<PickVideoResult>;
  removeVideoLocalFile(conceptId: string, localFile: string): Promise<RemoveLocalFileResult>;
  getVideoFileUrl(localFile: string): Promise<string | null>;
  getVideoOverride(conceptId: string): Promise<VideoOverride>;
  generateVeoPrompt(conceptId: string): Promise<GenerateVeoPromptResult>;
  addVideoYoutubeUrl(conceptId: string, url: string): Promise<AddYoutubeResult>;
  removeVideoYoutubeUrl(conceptId: string, youtubeId: string): Promise<RemoveYoutubeResult>;
  openExternalLink(url: string): Promise<{ ok: boolean }>;
}

export interface VideoLocalFile { file: string; name: string }
export interface VideoYoutubeEntry { id: string; url: string }
export interface VideoOverride { localFiles: VideoLocalFile[]; youtubeVideos: VideoYoutubeEntry[] }
export interface PickVideoResult { ok: boolean; localFile?: string; localFiles?: VideoLocalFile[]; reason?: string }
export interface RemoveLocalFileResult { ok: boolean; localFiles?: VideoLocalFile[]; reason?: string }
/** One 5s scene in a Veo prompt pack: a visual PROMPT line and a spoken
 *  VOICE-OVER line, shown to the parent as its own collapsible panel. */
export interface VeoClip { label: string; prompt: string; voiceOver: string }
export interface GenerateVeoPromptResult {
  ok: boolean;
  /** Flattened plain-text version of the whole pack (header + all clips + footer) — used for "Copy all" and stored as the static concept.video.veoPrompt field. */
  prompt?: string;
  /** Intro/how-to-use text shown above the clip list. */
  header?: string;
  /** The 6 scenes, each rendered as its own collapsible panel with its own copy button. */
  clips?: VeoClip[];
  /** "Tips for the most accurate result" text shown below the clip list. */
  footer?: string;
  reason?: string;
}
export interface AddYoutubeResult { ok: boolean; youtubeId?: string; youtubeVideos?: VideoYoutubeEntry[]; duplicate?: boolean; reason?: string }
export interface RemoveYoutubeResult { ok: boolean; youtubeVideos?: VideoYoutubeEntry[]; reason?: string }
export interface SttResult { ok: boolean; transcript?: string; language?: string | null; error?: string }
export interface CreateConceptResult { ok: boolean; card?: ConceptCard; reason?: string; grounded?: string | null; verifiedFixed?: number }

export interface MediaStatus {
  image: { enabled: boolean; hasKey: boolean; model: string; size: string; quality: string };
  voice: { provider: string; hasKey: boolean; model: string; speaker: string; language: string; pace: number };
  online: boolean;
}
export interface MediaConfig {
  image?: { enabled?: boolean; apiKey?: string; model?: string; size?: string; quality?: string };
  voice?: { provider?: string; apiKey?: string; model?: string; speaker?: string; language?: string; pace?: number };
}
export interface ImageResult { ok: boolean; cached?: boolean; dataUrl?: string; error?: string }
export interface TtsResult { ok: boolean; mime?: string; audioBase64?: string; error?: string }

/** Poster generation is usable only when enabled + key + online. */
export const imageUsable = (s: MediaStatus | null) => !!s && s.image.enabled && s.image.hasKey && s.online;
export const sarvamUsable = (s: MediaStatus | null) => !!s && s.voice.provider === "sarvam" && s.voice.hasKey && s.online;

export interface AiStatus { enabled: boolean; provider: string; model?: string; effectiveModel?: string; hasKey: boolean; online: boolean; local?: boolean; ready?: boolean; baseUrl?: string; defaultUrl?: string }
export interface ProviderInfo { id: string; label: string; kind: string; keyHint?: string; defaultModel: string; models: string[]; local?: boolean; defaultUrl?: string }
export interface AiExplain { ok: boolean; reason?: string; steps?: string[]; example?: string }
export interface AiWhyWrong { ok: boolean; reason?: string; explanation?: string; encouragement?: string }
export interface AiCoach { ok: boolean; reason?: string; question?: string; diagnosis?: string; encouragement?: string }
export interface AiRephrase { ok: boolean; reason?: string; question?: string }
export interface AiAsk { ok: boolean; reason?: string; onTopic?: boolean; steps?: string[]; example?: string; tryYourself?: string; cached?: boolean }
export interface HomeworkProblem {
  problem: string;
  /** Present in "solve" mode. */
  steps?: string[]; answer?: string;
  /** Present in "coach" mode. */
  question?: string; hint?: string;
}
export interface AiHomework { ok: boolean; reason?: string; isMathHomework?: boolean; problems?: HomeworkProblem[]; mode?: "solve" | "coach" }

/** AI features are usable when enabled + online + has a key.
 *  Local providers (Ollama, LM Studio) run on-device, so they need no key and no internet. */
export const aiUsable = (s: AiStatus | null) =>
  !!s && s.enabled && (s.local ? true : (s.hasKey && s.online));

/* ---------------- Homework (study notes + exams from textbook pages) ---------------- */
export type HwLang = "en" | "hi" | "te" | "sa";
export interface HwSubject { id: string; name: string; icon: string; lang: HwLang }
export type HwType = "fill" | "mcq" | "short" | "long";
export interface HwCatalog {
  classes: string[]; subjects: Record<string, HwSubject[]>;
  langs: Record<HwLang, { name: string; bcp: string }>;
  marks: Record<HwType, number>; typeLabel: Record<HwType, string>; maxPerType: number;
  cls: string | null; ai: boolean; sarvam: boolean;
}
export interface HwRelated { word: string; say: string }
export interface HwWord {
  word: string; pronunciation: string; meaning: string;
  /** Meaning explained in the chapter's own language (Hindi / Telugu / Sanskrit pages). */
  localMeaning?: string;
  similar?: HwRelated[]; opposite?: HwRelated[];
  /** Key of a bundled Noto 3D picture that shows exactly this word (concrete words only). */
  pic?: string;
}
export interface HwSection { original: string; pronunciation: string; meaning: string; hardWords: HwWord[] }
export interface HwNotes {
  title: string; kind: "poem" | "prose" | "exercise" | "other"; language: string;
  sections: HwSection[]; summary: string; keyPoints: string[]; pronunciationBy: "rules" | "ai" | null;
  /** Who read the printed text: Sarvam Vision OCR, or the AI model itself. */
  readBy?: "sarvam" | "ai";
}
export interface HwPage { id: string; file: string; mime: string; name: string; addedAt: string; notes: HwNotes | null; error: string | null }
export interface HwQuestion { id: string; type: HwType; q: string; options?: string[]; answer: string; marks: number; page: number | null }
export interface HwExam {
  id: string; createdAt: string; pageIds: string[]; counts: Record<HwType, number>; questionLang: HwLang;
  questions: HwQuestion[]; attempts: HwAttempt[];
}
export interface HwMark { score: number; by: "robo" | "me" | "auto"; feedback?: string }
/** One sitting of a test. Older attempts (before history) have only score / total / at. */
export interface HwAttempt {
  id?: string; at: string; score: number; total: number;
  answers?: Record<string, string>; marks?: Record<string, HwMark>; complete?: boolean;
}
export interface HwSummary {
  totals: { homework: number; pages: number; pagesRead: number; tests: number; attempts: number };
  subjects: { cls: string; subject: string; name: string; icon: string; homework: number; pagesRead: number; attempts: number; average: number | null; last: string | null }[];
  recent: { setId: string; examId: string; attemptId: string | null; title: string; subject: string; icon: string; cls: string; at: string; score: number; total: number }[];
  weak: { title: string; subject: string; q: string; type: HwType; answer: string; given: string; feedback: string; at: string }[];
}
export interface HwChatMsg { role: "child" | "bot"; text: string; at: string; focus?: string; lang?: "en" | "chapter" }
export interface HwSet { id: string; cls: string; subject: string; title: string; createdAt: string; updatedAt: string; pages: HwPage[]; exams: HwExam[]; chat?: HwChatMsg[] }
export interface HwSetSummary { id: string; title: string; cls: string; subject: string; createdAt: string; updatedAt: string; pages: number; done: number; exams: number }
type R<T> = Promise<{ ok: boolean; reason?: string } & Partial<T>>;
export interface HwBridge {
  catalog(): Promise<HwCatalog>;
  setClass(cls: string): R<{ cls: string }>;
  list(): Promise<HwSetSummary[]>;
  get(id: string): R<{ set: HwSet }>;
  create(p: { cls: string; subject: string; title?: string }): R<{ set: HwSet }>;
  rename(p: { id: string; title: string }): R<{ set: HwSet }>;
  remove(id: string): R<object>;
  addPage(p: { id: string; imageBase64: string; mime: string; name?: string }): R<{ page: HwPage }>;
  removePage(p: { id: string; pageId: string }): R<{ set: HwSet }>;
  movePage(p: { id: string; pageId: string; delta: number }): R<{ set: HwSet }>;
  pageImage(p: { id: string; pageId: string }): R<{ mime: string; base64: string }>;
  analyzePage(p: { id: string; pageId: string }): R<{ page: HwPage }>;
  makeExam(p: { id: string; pageIds: string[]; counts: Record<HwType, number>; questionLang: "chapter" | "en" }): R<{ exam: HwExam }>;
  deleteExam(p: { id: string; examId: string }): R<{ set: HwSet }>;
  saveAttempt(p: { id: string; examId: string; attempt: { id: string; answers: Record<string, string>; marks: Record<string, HwMark> } }): R<{ exam: HwExam }>;
  summary(): Promise<HwSummary>;
  chat(p: { id: string; pageIds: string[]; focus?: string; focusLabel?: string; message: string; answerLang: "en" | "chapter" }): R<{ reply: string; suggestions: string[]; chat: HwChatMsg[] }>;
  clearChat(id: string): R<{ chat: HwChatMsg[] }>;
  checkFill(p: { given: string; expected: string }): Promise<boolean>;
  speak(p: { text: string; language: string }): Promise<TtsResult>;
  transcribe(p: { audioBase64: string; mime: string; language: string }): Promise<{ ok: boolean; transcript?: string; error?: string }>;
  readWriting(p: { imageBase64: string; mime: string; language: string }): Promise<{ ok: boolean; text?: string; error?: string }>;
  markWritten(p: { id: string; items: { q: string; answer: string; marks: number; given: string }[] }): R<{ marks: ({ score: number; feedback: string } | null)[] }>;
}

declare global { interface Window { fm: FmBridge } }

/* App-wide cache: concept CONTENT is static for the session, so memoise it and
 * never re-fetch over IPC. (Unlock/mastery status comes from listConcepts, which
 * is intentionally NOT cached so progress stays live.) */
const _bridge: FmBridge = window.fm;
const _conceptCache = new Map<string, Promise<Concept>>();

export const api: FmBridge = {
  ..._bridge,
  getConcept(id: string) {
    let p = _conceptCache.get(id);
    if (!p) {
      p = _bridge.getConcept(id).catch((e) => { _conceptCache.delete(id); throw e; });
      _conceptCache.set(id, p);
    }
    return p;
  },
  // Switching language changes concept CONTENT, so drop the memoised lessons.
  removeChapterLesson(id: string) {
    _conceptCache.delete(id);
    return _bridge.removeChapterLesson(id);
  },
  setLanguage(lang: string) {
    _conceptCache.clear();
    return _bridge.setLanguage(lang);
  },
  // A parent disabling the language the child is currently using force-switches the
  // main process back to English (see main.js) — drop the memoised lessons so the
  // renderer picks up English text too, not stale cached Hindi/Telugu content.
  setLanguageEnabled(p: { lang: string; enabled: boolean }) {
    _conceptCache.clear();
    return _bridge.setLanguageEnabled(p);
  },
};
