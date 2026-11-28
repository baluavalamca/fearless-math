# FearlessMath 🦊

Fear-free, visual, multi-method math learning for kids (PP1 → Plus Two).
Local-first Electron desktop app — all learning works offline; AI features are optional and online.

## Run it (Windows)

```bash
cd fearless-math
npm install          # first time only (needs Node 18+)
npm run dev          # opens the Electron app with hot reload
```

Other commands:

```bash
npm test                  # 19 pure-logic tests (answer checking, mastery, unlocking, revision)
npm run validate-content  # quality gate: schema + pedagogy rules + answer keys
npm run build             # production renderer build
npm start                 # run against the built renderer
```

If `better-sqlite3` fails to compile on your machine, the app automatically
falls back to a JSON file store — everything still works; install VS Build
Tools later to switch to SQLite (no code change needed).

## Build the Windows installer

```bash
npm run dist          # builds the renderer + creates release/FearlessMath Setup 0.1.0.exe
```

Notes:
- Output lands in `release/`. The NSIS installer lets users pick the install
  folder and creates Desktop + Start Menu shortcuts.
- Content packs ship OUTSIDE the app bundle (in `resources/content-packs/`),
  so new concepts can be delivered by replacing that folder — no reinstall.
- `npm run pack` builds an unpacked folder (faster) for quick smoke-testing.
- First build downloads Electron binaries (~100 MB) — needs internet once.
- The app icon lives in `build/icon.ico` (Fraction Fox — original artwork).

## What's inside

```
electron/
  main.js          app entry, window, IPC registration
  preload.js       the ONLY renderer<->system bridge (contextIsolation on)
  logic.js         pure learning logic: answer checking ("math truth layer"),
                   mastery decision, prerequisite unlocking, spaced revision
  db.js            storage: better-sqlite3 with JSON fallback (same API)
  contentLoader.js loads versioned content packs at startup
src/
  App.tsx                    navigation: WorldMap <-> LessonPlayer
  api.ts                     typed mirror of the preload bridge
  screens/WorldMap.tsx       🌳 Ganita Grove — concepts as stops on a path
  screens/LessonPlayer.tsx   CPA-ordered teaching + method switcher tabs
  screens/Practice.tsx       one question at a time, 3-hint ladder, warm feedback
  components/FractionStrip.tsx  first offline SVG visual component
content-packs/
  cbse-class3-5-en-v1/       pack manifest + concept JSON files
schema/concept.schema.json   the Concept Contract as JSON Schema
tools/validate-content.js    content quality gate (run in CI)
tests/logic.test.js          plain-node tests, no framework needed
```

## Other subjects: EVS, Science, Social Science, Telugu, Hindi, GK

Each subject is taught with its **own** lesson flow, chosen from research
(`docs/SUBJECT-LEARNING-FLOWS.md`), then the same practice → mastery + teach-back →
spaced revision as maths:

| Subject | Flow |
|---|---|
| EVS (1–5) | Look around → explore (picture cards, sort, match) → find out → try at home → think & talk |
| Science (6–10) | Wonder → **predict → see → why** → find out → in real life (5E) |
| Social Science (6–10) | Big question → story → look at a source → timeline → near to far (my place → world) |
| Telugu · Hindi · English | Listen & say → letters / rule → words (3 languages) → read → use it → write |
| GK | Fact cards → quick check |

- `schema/subjects.json`: every CBSE subject to Class 12 with its chapter groups and flow;
  `schema/flows.json`: the step kinds and what each flow requires (checked by
  `tools/validate-content.js`). Lessons live in `content-packs/cbse-subjects-en-v1/`.
- The home map has a **subject switcher**; non-maths lessons open in
  `src/screens/FlowLesson.tsx` (steps in `src/flow/`). Key words show English · తెలుగు ·
  हिंदी with pronunciation and voice; typed Hindi / Telugu answers count when they sound
  right.
- Reference lessons (one per flow), built from the LinguKid and BhashaAcadamy content
  and fact-checked (`meta.sources`): EVS 3 *Helpers in our neighbourhood*, Science 6
  *Mindful eating*, Social 8 *How India won its freedom*, Telugu 1 *గుణింతాలు*, Hindi 3
  *सर्वनाम*, GK 4 *National symbols of India*.
- **PP1 / PP2 foundation** (Balvatika, NCF Foundational Stage 2022): 22 lessons with a PP1 / PP2 badge on the
  map. EVS: my body, family, fruits, animals, colours (PP1); vegetables, good habits, my home, transport,
  helpers, weather (PP2). English: letter sounds A–M, N–Z (PP1); three-letter words, action words, opposites
  (PP2). Telugu అచ్చులు (PP1), హల్లులు 1–2 (PP2); Hindi स्वर (PP1), व्यंजन 1–2 (PP2). Maths keeps its PP
  lessons (tagged). Built by `node tools/pp/build.js` from the checked word lists in `tools/pp/`
  (pictures must be bundled; pronunciation from `electron/translit.js`); edit the lists, not the JSON.
  PP1 and PP2 share level 0 and a concept says which with `cls`.

## Pictures (credits)

The 3D pictures in `src/assets/emoji3d/` (1,348, 96 px WebP, offline) are **Google Noto
Emoji 3D** (Unicode 18.0 release, September 2026), © Google LLC, from
[googlefonts/noto-emoji](https://github.com/googlefonts/noto-emoji). The Apache 2.0 and
SIL OFL 1.1 texts and a NOTICE are in that folder and ship with the installer
(`resources/licenses/noto-emoji`). They replaced the earlier Microsoft Fluent 3D set so
the whole app has one picture style.

## Voice & endless examples

- **🔊 Voice readout** on every lesson page, question, and feedback — offline
  text-to-speech via the OS voices (`src/speech.ts`). Math is spoken
  kid-friendly: "3/4" reads as "3 out of 4", "×" as "times".
- **🎲 Example Factory** (`src/exampleFactory.ts`) — every concept's Examples
  tab has a "Show me a new example!" button generating unlimited fresh worked
  examples with story context, steps, and a visual. Answers are computed by
  code, so they are correct by construction — no AI, fully offline.

## 📚 Homework (any CBSE subject, from your own textbook)

Top bar → **Homework** (after Mistake Clinic). Pick a class (asked once when the
profile doesn't say) and one of the CBSE subjects for that class, then add textbook
pages: photos, screenshots (Ctrl+V works) or a PDF (first 40 pages).

- **Study notes per page.** Hindi / Telugu / Sanskrit pages: **Sarvam Vision** (Indic
  OCR) reads the exact printed text, the AI splits it into stanzas / paragraphs and
  writes the **English meaning** and **hard words**; the **pronunciation in English
  letters** is computed letter-exact from the text (`electron/translit.js`, with
  Hindi's silent "a"). Other subjects: simple-words explanation, hard words, key points.
- **Hard words** carry the meaning in English **and in the chapter's own language**,
  plus **similar** (synonyms) and **opposite** (antonyms) words. A second, text-only
  check pass reviews every pair like a teacher and can only remove wrong ones, never
  add; tests then include CBSE-style synonym / antonym questions from those words.
- **🔊 Voice** in the text's own language (Sarvam Bulbul: hi-IN / te-IN; meanings in
  en-IN), falling back to the computer's voices without a Sarvam key.
- **Test me** from some or all pages: fill in the blanks, multiple choice, short and
  long answers (CBSE marks 1 / 1 / 3 / 5), in the chapter's language or English.
  Objective answers are marked automatically; written ones against a model answer.
- **Answering in Hindi / Telugu / Sanskrit** (`src/components/homework/LocalAnswer.tsx`):
  type in English letters and each word turns into the script at space
  (`src/homework/typeIndic.ts`, offline: `pustakam` → పుస్తకం, `laRkee` → लड़की),
  🎤 speak (Sarvam speech-to-text in that language), 📷 photo of an answer written
  on paper (Sarvam Vision, handwriting), or 🔤 tap letters. Fill-ins match by sound
  (तल्वार = तलवार = "talvaar"); written answers are marked by Robo against the model
  answer (one request per answer, half marks, one line of feedback), and the child
  can change the mark.
- **Download PDF**: study notes, question paper, or paper with answer key (A4).
- **History**: every checked test is saved in full (answers, each mark, Robo's feedback;
  last 20 per test) and re-saved if the child changes a mark. **📜 History** on a test
  card lists the tries with progress since the first, and **Review answers** reopens
  one read-only. Parents' Corner → **📚 Homework** shows totals, each subject's
  average, recent tests and the questions worth practising together.
- **🤖 Ask Robo** (`src/components/homework/AskRobo.tsx`): a study chat that knows the
  chapter. Ask about the whole homework, one page, one stanza, or (after checking) one
  test question ("Why is this the answer?"). Answers come from the chapter's notes first;
  anything extra (the poet, history, real-life examples) is marked "Beyond the book".
  Quick asks (explain simply, main message, memory trick, quiz me…), answers in English
  or the chapter's language with 🔊, questions typed / typed in English letters / spoken.
  The conversation is kept per homework (last 60 messages). Hidden while a test is
  being answered, so it can't give answers away.
- **Pictures for hard words** (Google Noto 3D emoji, 2026): a concrete hard word (diya,
  peacock, mango, sword, farmer, afraid…) gets a 3D picture, also in the notes PDF. Kept
  only when the picture is bundled AND its official English name shares a word with the
  word or its meaning (`pictureFor`): a dagger is never shown for "sword", nor a herb for
  "neem". Abstract words get none, by design.
- **Cache**: a page is read once (notes stored, never re-sent unless ↻); Sarvam voice
  audio is cached on disk per text + language.
- **Text size** A / A+ / A++ in the top bar scales the whole app (remembered).

Why this design (tested on real pages): chat vision models misread Telugu print
(whole words replaced) and gpt-4o-mini misread Hindi; Sarvam Vision read both exactly.
Sarvam's transliterate API sometimes translated words, so pronunciation is rule-based.
On OpenAI's default mini model, Homework uses `gpt-4.1` (`studyModel` in ai-settings
overrides it). Code: `electron/homeworkService.js`, `src/screens/Homework.tsx`,
`src/components/homework/`, `src/homework/`, tests in `tests/homework.test.js`.

## The rules the code enforces (Fear-Free Charter)

- Never formula-first: lesson tabs go Story → Picture → Meaning → Steps → Another Way → Examples
- 3 hints before any answer (validator rejects content without them)
- No red X: wrong answers get "let's look again" + the authored fix for that exact mistake
- Mistake diagnosis is offline: MCQ distractors carry `mistakeTag`s mapped to `commonMistakes`
- Mastery = 80% + teach-back ("explain it in your own words") — both required
- Prerequisite gating: a concept unlocks only when its prerequisites are mastered
- Spaced revision: 3 / 7 / 21 days after mastery
- Badges reward behavior (Tried Again, Explained It), never speed

## Adding a concept

1. Copy `content-packs/cbse-class3-5-en-v1/concepts/frac-01-equal-parts.json` as a template.
2. Fill every required section of the Concept Contract.
3. `npm run validate-content` — must PASS.
4. Teacher review → set `meta.reviewStatus: "approved"`.
5. Restart the app; the new stop appears in Ganita Grove.

## Roadmap pointers

See `FearlessMath-Master-Plan-FINAL.md` (delivered alongside this repo) for the
full architecture: remaining visual components, AI tutor guardrails (§2b),
gamification worlds, parent dashboard, upload-to-learn, and Phases 2–4.
