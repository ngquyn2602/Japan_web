# Kotoba Content Policy, Provenance & Editorial Review Process

## 1. Post-2010 JLPT Level-Basis Policy
Since the 2010 JLPT revision, neither Japan Foundation nor JEES publishes official per-level vocabulary, kanji, or grammar lists.
Therefore, Kotoba **never** labels any item or curriculum as `"official"` or `"official JLPT list"`:
- Every `Kanji`, `Word`, `GrammarPoint`, `ExampleSentence`, `ReadingPassage`, `AudioAsset`, `Question`, `Curriculum`, and `CurriculumUnit` stores a mandatory `level_basis` string describing how the level was estimated (e.g. `"Uoc tinh JLPT N3 hau 2010: JMdict + cau truc chu de trung cap Kotoba"`).
- The import pipeline (`ContentPipelineService._validate_provenance`) rejects any record missing `level`, `level_basis`, `source`, or `license`, or claiming `"official"`.

## 2. Copyright & Open Licensing Rules
- **No copying** of example sentences, reading passages, explanations, audio scripts, or exercises from copyrighted textbooks (`Minna no Nihongo`, `Shin Kanzen Master`, `Sou Matome`, `Genki`, etc.).
- **Textbook Companion Mode (`mode="textbook_companion"`)** maps only public high-level grammar/topic ordering so learners can pair Kotoba with their own book; all explanations, examples, and drills are 100% originally authored or derived from open lexical data.
- **Permitted open sources (with stored `source`, `source_url`, `license`, and `attribution`):**
  - EDRDG `JMdict` / `KANJIDIC2` (`CC BY-SA 4.0`, attribution to the Electronic Dictionary Research and Development Group)
  - Japan Foundation free open learning references (subject to published terms)
  - Original Kotoba Editorial Team writing (`CC-BY-SA-4.0 / Original Kotoba Content`)

## 3. Content Pipeline & Verification Workflow
1. **Source / Draft (`created_by = human | ai | import`):**
   - AI-generated items are forced to `review_status = "draft"` (`"Chưa kiểm duyệt"`) and excluded from learner-facing exercise sessions by default.
2. **Cross-Check:**
   - Lexical readings, meanings, and Vietnamese Hán-Việt readings are cross-checked against at least two independent references (EDRDG JMdict/KANJIDIC + corpus usage).
3. **Automated Quality Checks (`python -m app.scripts.validate_content`):**
   - Verifies kanji words include kana readings (furigana/reading), N5 words do not sneak in higher-level seeded kanji, Hán-Việt readings align with the kanji dictionary (supporting multiple Hán-Việt readings per kanji), grammar points have `>= 5` original examples, and questions have unique options with exactly 1 correct answer and Vietnamese explanations.
4. **Human Review Queue & Public Badge:**
   - Admins review pending items via `GET /api/v1/curriculum/review-queue` and `POST /api/v1/curriculum/review/{entity_type}/{entity_id}`.
   - Approved items receive `review_status = "human_reviewed"`, `reviewed_by`, `verified_at`, and display `"Đã kiểm duyệt"`; unreviewed or AI-draft items display `"Chưa kiểm duyệt"`.
   - User reports via `POST /api/v1/reports` increment `report_count` and surface flagged items back into the editorial queue.

## 4. 5 Core Exercise Engines & Distractor Standard
Kotoba maps all 11 presentation modes onto 5 backend engines:
- `multiple_choice`
- `typed_answer`
- `ordering` (including JLPT 4-blank `★` format)
- `listening`
- `speaking`

Wrong options are produced by `DistractorGenerator` using strict **same-level plausibility** (same POS/semantic group, phonetic voicing/long-vowel variants, visually similar kanji / shared radical, or contrasting grammar patterns) and never lower-level filler.
