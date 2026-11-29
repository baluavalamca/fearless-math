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
- **Telugu and Hindi foundation, PP1 → Class 2** (`docs/FOUNDATION-TELUGU-HINDI.md`: the full list,
  29 Telugu and 32 Hindi lessons, all built): greetings, numbers 1–20 with Telugu / Devanagari digits,
  colours, body, family, animals, food, days, months and seasons; letters; first words without signs;
  every vowel sign (దీర్ఘం … విసర్గ, ఆ … అః chart గుణింతాలు; आ … अः, बारहखड़ी); doubled and joined letters
  (ద్విత్వ / సంయుక్త, ఒత్తులు, పొల్లు; आधे अक्षर, क्ष त्र ज्ञ श्र, र के रूप, ड़ ढ़); opposites, one/many,
  boy/girl words (Hindi), naming/doing words, question words, first sentences. Word lists:
  `tools/pp/foundation.js`; generator: `tools/pp/local-lesson.js` (sign, pair and group questions,
  every question different). Lessons appear in teaching order (`order`), and letter lessons unlock in sequence.
- **Telugu and Hindi, Classes 3–5** (same doc, second half: 22 Telugu and 25 Hindi lessons, all built,
  word lists in `tools/pp/primary.js`): parts of speech (nouns, pronouns, describing words and their kinds),
  synonyms, opposites, one word for many, punctuation, numbers 21–30, directions and time, gender, number,
  tenses, persons, idioms, parts of a letter, sandhi / समास, prefixes and suffixes, case endings
  (విభక్తులు, कारक), kinds of sentences, verbs with and without an object, proverbs, correct spelling.

## Study kit in every lesson (maths too)

- **📖 Hard words**: up to 8 hard words of the lesson with how to say them, the meaning in English · తెలుగు ·
  हिंदी, **≈ similar words** and **↔ opposite words**, a picture when the word is a thing, and voice. Robo chooses
  them; a second strict "language teacher" pass removes any similar / opposite word that is not a true match;
  Telugu / Hindi meanings come from Sarvam Translate when a key is saved. Without the AI tutor, the lesson's own
  key words show. `electron/lessonKit.js`, `src/components/StudyKit.tsx`.
- **📝 Test paper**: fill in the blanks and MCQ (1 mark), short answers / SAQ (3 marks) and long answers / LAQ
  (5 marks), CBSE style. **✨ Robo's paper** is written from the lesson (Homework's paper builder and checker);
  **📄 Quick paper** is made offline from the lesson itself (`src/flow/offlinePaper.ts`). Answer on screen
  (Telugu / Hindi typing for language lessons): fill-ins and MCQ are marked at once, written answers by Robo
  against the model answer (half marks, one line of feedback) or by the child. **⬇️ Question paper / With
  answers** as A4 PDF, and **🖨️ Print**. Tries are kept per lesson.

## Three languages at once (English · తెలుగు · हिंदी)

`docs/THREE-LANGUAGES.md`: 32 everyday topics every child should know (Cambridge Young Learners / CEFR A1–A2
themes plus safety language), taught in all three languages on the same screen: greetings, numbers, colours,
shapes, body, family, feelings, clothes, food, fruits, vegetables, animals, birds, home, school, transport,
nature, days (Level 1); introducing yourself, months, time words, places, jobs, weather, directions, actions,
describing words, questions, my day, shopping and money, health, help and safety with 112 (Level 2). Every word
with picture, three spellings, pronunciation and voice; practice in every direction (English ↔ Telugu ↔ Hindi);
all lesson features. Word lists `tools/pp/trilingual.js`, generator `tools/pp/tri-lesson.js`.

## In every subject lesson

- **🔊 Read this page** on every lesson screen reads all of its text aloud, English, Telugu and Hindi each in
  its own voice (Sarvam when a key is saved, else the computer's voices): `ReadPageButton` / `sayMixed` in
  `src/homework/voice.tsx`.
- **✨ Show me more examples**: Robo writes 3 new everyday examples for the screen the child is on
  (`electron/moreContent.js`; only the lesson's text is sent).
- **🎯 Practice more**: endless new rounds made offline from the lesson's own words, matches, sorting,
  fill-ins, timelines and questions (`src/flow/morePractice.ts`), plus **✨ Robo's new questions** on the topic,
  kept only when the answer checker can mark them.
- **Gamification**: XP for exploring each screen, correct answers (more on the first try), extra rounds and
  mastery; explored-screen stars, combo streaks, a celebration at the end. Lesson XP adds to the home level bar
  (`src/flow/xp.ts`). It rewards effort, never speed.
- **Map**: every topic has a ▶ Learn / ▶ Continue / ⭐ Revise button, and Back from a lesson returns to the same
  topic list and scroll position.

## NCERT books for every class (CBSE subjects)

Every class from 1 to 12 lists its CBSE subjects and the current NCERT textbooks (2026-27) with
their chapters: 146 books, about 1,050 chapters. Titles were read from each book's own contents
page on ncert.nic.in. In a class, a subject shows **📚 Your NCERT books**. A chapter that has a
FearlessMath lesson shows **▶ Learn**; the others show **🔬 Ask Robo**, which now answers any
school subject, not only maths. The subject chips show the child's own class first, and
**More subjects** shows the rest.

- Subjects added: Sanskrit, Arts, Physical Education & Well-being, Skill & Vocational Education.
  Hindi now runs to Class 12. Telugu is shown as the state board's book (not NCERT).
- Data: edit `tools/syllabus/ncert.js` (books, units as `# Unit` lines, chapters; `LINKS` in
  `tools/syllabus/build.js` ties a lesson to its chapter), then run `node tools/syllabus/build.js`
  to write `schema/syllabus.json`. Tests fail if the two drift apart.
- **✨ Make this lesson** on any non-maths chapter: the AI tutor writes a full lesson in that subject's
  own flow (EVS look-do-learn, science 5E, social inquiry, language listen-learn-use) and the shared
  practice → mastery + teach-back → spaced revision. Each lesson goes through the content checker
  (`tools/validate-content.js`, the same rules as the built-in lessons; one rewrite with its errors),
  then a strict teacher review (factual problems → one more rewrite with them listed). Telugu / Hindi
  words come from Sarvam Translate when a Sarvam key is set (else a second model check), and their
  pronunciation is computed letter by letter. Story and poem chapters never retell a plot the model
  doesn't know for certain: they practise theme words and one language point instead. The lesson is
  saved (opens instantly next time, keeps progress) and says on screen that Robo made it.
  Code: `electron/chapterLessons.js`; only the chapter's place in the syllabus is sent to the AI.
- A few books show only their chapter count (some Hindi and Sanskrit books, Santoor 4 and most maths
  books) until their list is checked.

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
