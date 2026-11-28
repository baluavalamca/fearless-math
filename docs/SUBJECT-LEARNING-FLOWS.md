# Subject learning flows: research → design → build plan

**Status:** engine built, six reference lessons and the PP1 / PP2 foundation set (22 lessons: EVS, English, Telugu, Hindi; `tools/pp/`) shipped (2026-11-28); scaling out chapter by chapter next.
**Scope:** CBSE / NCERT, PP1 → Class 12. Maths keeps its existing flow. Every other subject gets
its *own* lesson flow, chosen from evidence about how that subject is learned, not copied from maths.

---

## 1. What the research says

### Applies to every subject (strongest evidence)

| Finding | Evidence | What it means here |
|---|---|---|
| **Retrieval practice + spacing** are the two highest-utility study techniques; together they beat either alone | Dunlosky et al. 2013 (10 techniques, 242 studies); spaced practice in L2 learning, vocabulary g = 0.34, grammar g = 0.56 | Every lesson ends in a quiz; mastered lessons come back on the existing SM-2 schedule. **Keep the app's practice → mastery → spaced revision for all subjects.** |
| **Guided** beats minimally guided discovery for novices; the best results combine inquiry *with* guidance | Kirschner, Sweller & Clark 2006; Lazonder & Harmsen 2016 (72 studies); de Jong et al. | Exploration steps always come with a prompt, a prediction to make, and an explanation right after. No "explore on your own" screens. |
| **Words + pictures** together (dual coding); NCF: activity- and discovery-based at the Preparatory stage, direct instruction + inquiry at the Middle stage | NCF-SE 2023 stage pedagogy | Noto 3D pictures on every concrete item; younger stages get more doing, older stages more explaining. |
| **Home language** helps learning, especially to Class 5 | NEP 2020 (home language through at least Class 5); NCERT-journal review 2000–2023 | Every lesson shows key words in **English · తెలుగు · हिंदी**, with voice in each language. |

### Subject by subject

| Subject | What works | Source |
|---|---|---|
| **EVS (1–5)** | Themes from the child's own surroundings; conceptual, activity-based; the new NCERT book *Our Wondrous World* (Class 3) is 4 units / 12 chapters on family, community, plants, animals, water, food, health, materials | NCERT Class 3 textbook preface; NCF Preparatory stage |
| **Science (6–10)** | The **5E/7E learning cycle** (Engage, Explore, Explain, Elaborate, Evaluate): g = 0.82 on science outcomes (with high heterogeneity); 5E/7E beat simpler 3E cycles. Predict → Observe → Explain is the guided form of "Explore" | Polanin et al. 2024, *AERA Open*; Turkish meta-analysis (38 studies) largest effect on process skills |
| **Social Science (6–10)** | Inquiry around a big question + **sources** (pictures, quotes) + **maps and timelines**; structured (disciplined) inquiry, not open-ended; NCF: every theme at **local → regional → national → global** scale | C3 Inquiry Arc (case-study evidence, Hattie: inquiry positive); NCF-SE 2023 Social Science chapter |
| **Telugu / Hindi** (akshara scripts) | Explicit, systematic teaching of **both syllable (akshara) and phoneme** awareness; oral vocabulary independently predicts decoding; teach the full akshara system incl. **guninthalu / barakhadi and conjuncts**, then fluency practice | US-funded Kannada/Telugu study (ED557613); akshara literacy review; Hindi phonemic-awareness study |
| **English and vocabulary** | Spaced, game-like vocabulary practice; grammar learned from rule + many examples + practice | Spaced-practice L2 meta-analysis; primary EFL review |
| **GK** | Short, memorable facts and frequent quizzing (retrieval) | Dunlosky 2013 |

Caveats: science and social-science effects vary a lot between studies; the akshara-method evidence is
thinner than for English phonics; adult lab results may not transfer fully to children. The design
therefore leans on the few findings that hold everywhere (retrieval, spacing, guidance, pictures).

---

## 2. The flows

Each lesson is an ordered list of **steps**; each step is one screen kind. A flow says which step
kinds a lesson of that subject must have, in which order. All flows end in the same shared
**Practice → Mastery (+ teach-back) → spaced revision**.

| Flow | Steps (★ = required) | Why |
|---|---|---|
| **EVS** · Look–Do–Learn | ★ Look around (picture + question from daily life) → ★ Explore (picture cards, sort or match) → ★ Find out (short explanation + 3-language key words) → Try at home (observe / do with family) → Think & talk (open question, spoken answer, no wrong answer) | Surroundings-first, activity-based (NCF Preparatory) |
| **Science** · 5E | ★ Engage (a puzzling question or phenomenon) → ★ Explore: **Predict → Observe → Explain** (choose a prediction, see what happens, why) → ★ Explain (idea, diagram or process, key terms) → ★ Elaborate (real life in India, misconceptions busted) → Evaluate = the shared practice | 5E/7E meta-analysis; guided inquiry |
| **Social Science** · Inquiry | ★ Big question → ★ Story (people and events) → ★ Look at a source (picture or quote + "what does it tell us?") → Map **or** Timeline → ★ Connect (my place → state → India → world) → Think (cause & effect, different views) | C3 Inquiry Arc + NCF local→global |
| **Language** (Telugu, Hindi, English) · Listen–Read–Use | ★ Listen & say (model sound / word with voice) → ★ Learn (akshara chart, or grammar rule with examples) → ★ Words (picture flashcards, 3 languages) → Read (short passage, line-by-line voice) → ★ Use it (fill, build a sentence, short dialogue) → Write (guided prompt) | Explicit akshara / phonics + oral vocabulary + use |
| **GK** · Fact cards | ★ Fact cards (picture + fact + why it matters) → ★ Quick check | Retrieval of many short facts |
| **Maths** | unchanged (story → picture → meaning → steps → examples) | already built and tested |

---

## 3. Your existing content and where it goes

**LinguKid** (private repo, about 6 MB, English · Telugu · Hindi, pronunciation, emoji) and
**BhashaAcadamy** (Telugu PP1–10 curriculum, 60 lessons):

| Source | Feeds |
|---|---|
| 100 fruits, 100 vegetables, 100 nuts, 47 plants, ecosystem, 6 ritus, weather & disasters | EVS (plants, food, seasons), Science (living world) |
| Nutrition, deficiency diseases, diseases, doctors, blood | EVS (health), Science (food & health, body) |
| 200 community helpers, 200 home & kitchen items, 84 vehicles, 117 grocery, Indian services | EVS (family & community, work & things, travel) |
| Freedom struggle, heritage places, religions, laws & rules, states & festivals, holidays | Social Science (history, civics, culture), EVS (festivals) |
| GK: polity, history, geography, science & inventions, space, sports, national symbols | GK |
| Telugu grammar, guninthalu, sandhi / samasalu, vibhakthulu, literature + BhashaAcadamy curriculum | Telugu |
| Hindi CBSE grammar by class, karak, sandhi / samas, alankar, muhavare | Hindi |
| Tenses, sentence & question formation, literary devices, punctuation | English |
| Spelling (455), dictionary, conversations | Dictionary, spelling practice, Ask Robo |

Rules for imported content: it was generated with AI Studio, so **facts and Telugu / Hindi spellings are
checked before a lesson is published** (`meta.reviewStatus`), and every lesson passes the validator.
Big catalogues stay as browsable picture decks inside lessons rather than becoming one lesson per item.

---

## 4. Build plan

1. **Engine** — `schema/subjects.json` gains a `flow` per subject; concepts carry `subject` and `steps[]`;
   the validator checks each flow's required steps; the loader and cards pass `subject` through;
   the home map gets a **subject switcher**; a **FlowPlayer** renders step kinds (shared practice and
   mastery afterwards); text answers accept listed alternatives and same-sounding spellings.
2. **One reference lesson per flow**, built from your content and checked:
   EVS · Class 3 *Helpers in our neighbourhood* · Science · Class 6 *Mindful eating* ·
   Social · Class 8 *India's freedom struggle* · Telugu · Class 1 *గుణింతాలు* ·
   Hindi · Class 3 *संज्ञा* · GK · *National symbols of India*.
3. **Scale out** chapter by chapter in later sessions (EVS 1–5 → Science 6 *Curiosity* → Social 6–10 →
   Telugu and Hindi PP1–10 → English → GK), each lesson verified before it is marked approved.

## Sources

- Dunlosky et al. (2013), *Improving students' learning with effective learning techniques*, Psychological Science in the Public Interest 14(1).
- Polanin et al. (2024), *Effects of the 5E instructional model: a systematic review and meta-analysis*, AERA Open.
- Kirschner, Sweller & Clark (2006), *Why minimal guidance during instruction does not work*, Educational Psychologist 41(2).
- Lazonder & Harmsen (2016), *Meta-analysis of inquiry-based learning: effects of guidance*, Review of Educational Research.
- *Facilitating reading acquisition in multilingual environments* (Kannada / Telugu), ERIC ED557613.
- *Effects of spaced practice on second language learning: a meta-analysis*.
- NCERT (2026-27 reprint), *Our Wondrous World*, Class 3 textbook; NCF-SE 2023 (Part C, chapters 2, 4, 5).
- C3 Framework / Inquiry Arc (NCSS).
