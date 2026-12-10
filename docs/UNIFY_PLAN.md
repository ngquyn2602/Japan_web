# Kotoba Unification Plan (`apps/web` -> `apps/api` + PostgreSQL)

**Branch:** `refactor/unify-web-on-api`  
**Baseline:** `main` (`d186b14`) & [docs/AUDIT.md](file:///d:/Janpan_web/docs/AUDIT.md)  
**Goal:** Make `apps/api` (FastAPI + SQLAlchemy 2 + Alembic on PostgreSQL) the **single source of truth** for authentication/sessions, learner profiles, progress/attempts/streaks, personal notebook + SM-2 SRS, AI features, admin workflows, and N5–N1 curriculum content; consume it from `apps/web` exclusively via `@jpan/api-client`; and remove local JSON persistence (`apps/web/.data/*.json`) and duplicated auth logic.

---

## 1. Inventory of Persisted State & Static Content in `apps/web`

### 1.1 Local JSON Files & Auth Store (`apps/web/.data/kotoba-auth.json`)
File managed by [apps/web/src/lib/auth/store.ts](file:///d:/Janpan_web/apps/web/src/lib/auth/store.ts) & [apps/web/src/lib/auth/service.ts](file:///d:/Janpan_web/apps/web/src/lib/auth/service.ts):

| Web Location (File / Function / Route) | Persisted Data / Action | Target `apps/api` Table & Endpoint | Gap in `apps/api` |
|---|---|---|---|
| [lib/auth/service.ts](file:///d:/Janpan_web/apps/web/src/lib/auth/service.ts) (`requestOtp`, `verifyOtpAndCreateSession`), `/api/auth/send-otp`, `/api/auth/verify-otp` | `users`, `challenges` (hashed OTP), `rateLimits` (email cooldown + 15m per-email/IP), `sessions` | `users`, `otp_challenges`, `user_sessions`, `rate_limit_events`; `POST /api/v1/auth/send-otp`, `POST /api/v1/auth/verify-otp` | **GAP 1:** `apps/api` `SlidingWindowLimiter` is **in-memory** (`middleware/rate_limit.py`); must move behind one interface to PostgreSQL `rate_limit_events` (default) / Redis when `REDIS_URL` is set, with trusted proxy IP extraction.<br>**GAP 2:** `ADMIN_EMAILS` env elevation & strict production fail-closed startup guards (`DEMO_OTP_CODE`, `COOKIE_SECURE`, placeholder secrets) need parity in `apps/api`. |
| [lib/auth/service.ts](file:///d:/Janpan_web/apps/web/src/lib/auth/service.ts) (`getUserBySessionToken`, `revokeSessionToken`), [lib/auth/server.ts](file:///d:/Janpan_web/apps/web/src/lib/auth/server.ts) (`getServerUser`), [lib/auth/session-cookie.ts](file:///d:/Janpan_web/apps/web/src/lib/auth/session-cookie.ts), `/api/auth/me`, `/api/auth/logout` | Session cookie validation across all Server Components (`page.tsx`, `home`, `levels`, `lessons`, `listen`, `login`, `notebook`, `practice`, `progress`, `read`, `settings`, `speak`, `admin`) and logout | `user_sessions`, `users`; `GET /api/v1/auth/me`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` | **GAP 3:** `/api/v1/auth/me` does not return `user_profiles` fields (`goals`, `target_level`, `daily_goal_minutes`, `show_furigana`, `email_reminders`), forcing extra round-trip unless enriched or fetched with `/api/v1/profile`.<br>**GAP 4:** Stateless JWT access token remains valid up to 15 min after `/logout` unless checked against active session or cleared/short-lived with session check. |
| [components/NewsReader.tsx](file:///d:/Janpan_web/apps/web/src/components/NewsReader.tsx) | Unused legacy component calling `/api/auth/me` and `/api/auth/logout` | Dead code | Should be removed cleanly in Phase 3. |
| [lib/auth/service.ts](file:///d:/Janpan_web/apps/web/src/lib/auth/service.ts) (`saveUserSurvey`, `updateUserSettings`, `deleteUserAccount`), `/api/profile/survey`, `/api/profile/settings`, `/api/profile/account`, `SettingsView.tsx`, `OnboardingSurvey.tsx` | `displayName`, `goals`, `level`, `dailyGoalMinutes`, `showFurigana`, `emailReminders`, `onboardingCompleted`, full user deletion | `users`, `user_profiles`; `GET /api/v1/profile`, `POST /api/v1/profile/survey` | **GAP 5:** `user_profiles` has no `email_reminders` column.<br>**GAP 6:** No `PATCH /api/v1/profile/settings` endpoint.<br>**GAP 7:** No `DELETE /api/v1/profile/account` endpoint.<br>**GAP 8:** `SurveyRequest` / `GOAL_ALIASES` uses English codes (`work`/`exam`/`speaking`/`other`) and lacks `"Luyện nói/giao tiếp"` alias used in `SettingsView.tsx` & `HomeDashboard.tsx`. |
| [app/api/profile/export/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/profile/export/route.ts) (`GET /api/profile/export`) | Downloads user profile + full progress/notebook JSON export | `users`, `user_profiles`, `attempts`, `user_streaks`, `srs_cards`, `notebook_words`, progress tables | **GAP 9:** No `GET /api/v1/profile/export` endpoint in `apps/api`. |

---

### 1.2 Local JSON Data Store (`apps/web/.data/kotoba-app-data.json`)
File managed by [apps/web/src/lib/data/app-store.ts](file:///d:/Janpan_web/apps/web/src/lib/data/app-store.ts), [admin-service.ts](file:///d:/Janpan_web/apps/web/src/lib/data/admin-service.ts), and [articles-server.ts](file:///d:/Janpan_web/apps/web/src/lib/data/articles-server.ts):

| Web Location | Persisted Data / Action | Target `apps/api` Table & Endpoint | Gap in `apps/api` |
|---|---|---|---|
| [app/api/progress/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/progress/route.ts), [Pon.tsx](file:///d:/Janpan_web/apps/web/src/components/Pon.tsx), [PracticeWorkspace.tsx](file:///d:/Janpan_web/apps/web/src/components/practice/PracticeWorkspace.tsx), `home/page.tsx`, `levels/[level]/page.tsx`, `progress/page.tsx`, `practice/page.tsx` | Reads `completedLessonIds`, `completedArticleIds`, `savedArticleIds`, `readingProgress`, `activityLogs`, `practiceHistory`, `wrongBank`, computed `summary` (streak, todayMinutes, 7-day heatmap, weakSkills, mascotMessage) | `attempts`, `user_streaks`, `srs_cards`, `/api/v1/progress/streak`, `/api/v1/progress/weak-areas` | **GAP 10:** `apps/api` lacks a unified `GET /api/v1/progress/summary` (returning `streak`, `todayMinutes`, `activityLast7Days`, `completedLessonIds`, `completedArticleIds`, `savedArticleIds`, `readingProgress`, `practiceHistory`, `wrongBank`, `dailyMissions`, `ponState`) and lacks tables for `study_sessions`, `user_lesson_progress`, `user_article_states`. |
| [app/api/progress/activity/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/progress/activity/route.ts), `GuidedPracticeRunner.tsx`, `PracticeResultPanel.tsx`, `LessonPlayer.tsx`, `ListenHub.tsx`, `SpeakStudio.tsx`, `ArticleReaderView.tsx` | Logs study session duration, skill, level, `completedLessonId`, `completedArticleId`, `correctCount`/`totalCount`, and per-question answers | `attempts`, `user_streaks`, `study_sessions`, `user_lesson_progress`, `user_article_states`; `POST /api/v1/progress/attempts`, `POST /api/v1/progress/sessions` | **GAP 11:** `AttemptCreateRequest.skill` does not allow `"speaking"`. Both **correct AND wrong** individual question answers must be persisted via `POST /api/v1/progress/attempts`, and `POST /api/v1/progress/sessions` is needed for atomic session + streak + lesson/article completion updates. |
| [app/api/read/bookmark/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/read/bookmark/route.ts), `ArticleReaderView.tsx`, `ReadLibrary.tsx`, `read/page.tsx`, `read/[article]/page.tsx` | Toggle article bookmark (`savedArticleIds`) and reading scroll % progress (`readingProgress`) | New `user_article_states` table in `apps/api` | **GAP 12:** No table or endpoints (`POST /api/v1/articles/{article_id}/bookmark`, `POST /api/v1/articles/{article_id}/progress`) exist in `apps/api`. |
| [app/api/notebook/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/notebook/route.ts), `notebook/page.tsx`, `NotebookStudio.tsx`, `LessonPlayer.tsx`, `ArticleReaderView.tsx`, `src/utils/srs.ts` | Personal word list CRUD (`GET/POST/PATCH/DELETE /api/notebook`) + SM-2 review updates (`srsRating`) + `localStorage` legacy SRS in `utils/srs.ts` & unused `modes/{FlashcardMode,SrsReviewMode}.tsx` | `notebook_words`, `srs_cards`, `user_streaks`; `/api/v1/notebook/*`, `/api/v1/srs/{due,cards,review}` | **GAP 13:** `notebook_words` lacks `romaji`, `source`, `source_ref`, `example`, `example_translation`; `GET /api/v1/notebook` does not embed linked `srs_cards` schedule fields.<br>**GAP 14:** `POST /api/v1/notebook` does not perform idempotent add (`created: bool`), and `PATCH /api/v1/notebook/{id}` does not accept optional `srsRating` to grade & sync SRS + streak in one atomic transaction. |
| [app/api/ai/status/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/ai/status/route.ts), [app/api/ai/chat/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/ai/chat/route.ts), [lib/ai/client.ts](file:///d:/Janpan_web/apps/web/src/lib/ai/client.ts), `SpeakStudio.tsx` | AI provider availability check, multi-turn Japanese roleplay reply (`POST /api/ai/chat`), and Gemini URL `?key=` usage | `ai_service.py`, `ai_cache_entries`; `/api/v1/ai/{question-draft,explain-answer,recommend-practice}` | **GAP 15:** No `GET /api/v1/ai/status` or `POST /api/v1/ai/chat` (cached/rate-limited + `reviewStatus: "unreviewed"`). Gemini client in `lib/ai/client.ts` & `ai_service.py` should use `x-goog-api-key` header consistently. |
| [app/api/admin/overview/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/admin/overview/route.ts), `admin/page.tsx`, `AdminConsole.tsx`, `lib/data/admin-service.ts` | Admin dashboard metrics (registered user count, sessions, minutes, saved words, article status counts, licensed import count) | `users`, `reading_passages`, `study_sessions`, etc. | **GAP 16:** No `GET /api/v1/admin/overview` endpoint in `apps/api`. |
| [app/api/admin/articles/**](file:///d:/Janpan_web/apps/web/src/app/api/admin/articles/route.ts), `lib/data/articles-server.ts`, `AdminConsole.tsx` | CRUD for editorial articles (`draft -> approved -> published`), AI article draft generation, and merging published admin articles into `/read` & `/practice` | `reading_passages`, `questions`, `content_pipeline.py` | **GAP 17:** `reading_passages` lacks structured `tokens`, `romaji`, `translation`, `read_minutes`, `category`, `status`/`vocabulary` payload needed by `ArticleReaderView`, and `apps/api` lacks `/api/v1/admin/articles/*` + `/api/v1/admin/articles/generate`. |
| [app/api/admin/imports/route.ts](file:///d:/Janpan_web/apps/web/src/app/api/admin/imports/route.ts), `AdminConsole.tsx` | Record licensed JSON/CSV content batches from UI with source/license metadata | `content_pipeline.py`, curriculum tables | **GAP 18:** No `licensed_imports` audit table or `GET/POST /api/v1/admin/imports` endpoint for Web Admin uploads wired to `ContentPipelineService`. |

---

### 1.3 Static Content Arrays & Dead Files in `apps/web`

| Web Location | Current Source | Target `apps/api` Table & Endpoint | Gap in `apps/api` |
|---|---|---|---|
| [data/articles.ts](file:///d:/Janpan_web/apps/web/src/data/articles.ts) (26 articles) & `packages/content/news.json` | Static TypeScript array / JSON read by `/read`, `/read/[article]`, `/practice` (`timed-reading`), `api/v1/news` | `reading_passages` + `questions`; `/api/v1/news/*` | **GAP 19:** `NewsRepository` reads `packages/content/news.json` (1 article) instead of DB `reading_passages`. Need to seed all 26 enriched articles and serve published DB articles from `/api/v1/articles` (or updated `/api/v1/news`). |
| [data/curriculum/lessons.ts](file:///d:/Janpan_web/apps/web/src/data/curriculum/lessons.ts) (30 lessons), [overview.ts](file:///d:/Janpan_web/apps/web/src/data/curriculum/overview.ts) | Static TypeScript arrays read by `/`, `/home`, `/levels/[level]`, `/lessons/[lessonId]` | `curricula`, `units`, `unit_items`, new `lessons` (or JSON content on lesson entity); `/api/v1/lessons/public`, `/api/v1/lessons/{id}` | **GAP 20:** `lesson_access_service.py` only has 6 shallow stub dicts without full grammar/vocab/dialogue/quiz steps (`lessons.ts` has 30 full lessons). |
| [data/learningData.ts](file:///d:/Janpan_web/apps/web/src/data/learningData.ts), [extraLevelsData.ts](file:///d:/Janpan_web/apps/web/src/data/curriculum/extraLevelsData.ts), [kanjiData.ts](file:///d:/Janpan_web/apps/web/src/data/curriculum/kanjiData.ts), [listeningData.ts](file:///d:/Janpan_web/apps/web/src/data/listeningData.ts) | Hardcoded vocab, kanji, grammar, cloze, builder, dictation, listening, shadowing, roleplay arrays used by `/practice`, `/listen`, `/speak`, `/notebook` | `words`, `kanji`, `grammar_points`, `example_sentences`, `audio_assets`, `questions`; `/api/v1/curriculum/exercises/*` | **GAP 21:** No read endpoints returning DB `words` (dictionary), `kanji`, `grammar_points`, or `audio_assets`/dialogues/shadowing items for Web SSR & client practice. Also `/api/v1/curriculum/exercises/session` expects DB `question` IDs, while `GuidedPracticeRunner` currently builds local questions from TS arrays. |

---

## 2. Planned `apps/api` Endpoint Additions & Changes

*(All endpoints sit under `/api/v1`, emit `X-Request-ID`, use Pydantic v2 camelCase aliases matching `ApiModel`, and return standard `{ ok, data, error }` / `{ meta }` envelopes.)*

### 2.1 Auth, Rate Limiting & Profile
1. **Persistent Rate Limiter (`rate_limit_events` table + optional Redis backend behind one interface):**
   - Define `RateLimiterBackend` interface implemented by `DatabaseRateLimiter` (default, PostgreSQL table `rate_limit_events(id, bucket_key, created_at)` with composite index `(bucket_key, created_at)`) and `RedisRateLimiter` (used automatically when `REDIS_URL` is configured).
   - **Cleanup policy:** Prune expired `rate_limit_events` rows older than 24 hours probabilistically/periodically on check + expose `prune_expired_rate_limits()` helper/CLI so row growth stays bounded.
2. **Startup Guard, Trusted IP Forwarding, Cookie & Demo Policy (`app/core/config.py`, `app/services/auth_service.py`):**
   - Fail closed on startup if `APP_ENV == "production"` and (`DEMO_OTP_CODE` is non-empty, `COOKIE_SECURE` is `false`, or `JWT_SECRET`/`AUTH_SECRET` equals placeholder defaults).
   - Restrict `DEMO_OTP_CODE` strictly to `demo@kotoba.vn` in non-production environments only.
   - Respect `COOKIE_SECURE` instead of hardcoding `secure: true` (defaults `false` for local HTTP).
   - Auto-grant `role="admin"` on OTP verify when email is in `ADMIN_EMAILS`.
   - **Client IP forwarding:** Only trust `X-Forwarded-For` (leftmost non-proxy hop) when the incoming connection comes from trusted local/proxy CIDR/addresses (`TRUSTED_PROXY_IPS`, e.g., `127.0.0.1`, `::1`, configured reverse proxy); reject/ignore spoofed `X-Forwarded-For` from untrusted callers so per-IP OTP limits remain per end-user.
3. **`GET /api/v1/auth/me` (Enhanced) & `GET /api/v1/profile`:**
   - Response `data`: `{ id, email, role, displayName, onboardingCompleted, goals, level, dailyGoalMinutes, showFurigana, emailReminders }` (with `createdAt`/`updatedAt` serialized as ISO-8601).
   - Validates active `user_sessions` (`sid` check) so `/logout` revokes access immediately before 15m JWT expiry.
4. **`POST /api/v1/profile/survey` (Updated alias support):**
   - Accept canonical codes (`work`, `exam`, `speaking`, `other`) and Vietnamese labels (`Thi JLPT`, `Đi làm tại Nhật`, `Du học`, `Luyện nói`, `Luyện nói/giao tiếp`, `Đọc báo xem anime`).
5. **`PATCH /api/v1/profile/settings` (`get_current_user`):**
   - Request: `{ displayName?, goals?, level?, dailyGoalMinutes?, showFurigana?, emailReminders? }`
   - Response `200`: `{ ok: true, data: ProfilePayload }`
6. **`GET /api/v1/profile/export` (`get_current_user`):**
   - Bounded/paginated attempts (`limit`/`offset` or capped recent export) + profile + progressSummary + notebook + srsCards.
7. **`DELETE /api/v1/profile/account` (`get_current_user`):**
   - Deletes user + cascades sessions, profile, attempts, streak, SRS, notebook, progress records, and sets `error_reports.user_id = NULL`; clears auth cookies and returns `200 { ok: true, data: { deleted: true } }`.

### 2.2 Progress, Study Sessions, Bookmarks & Streaks
8. **`GET /api/v1/progress/summary` (`get_current_user`):**
   - Response `200`: `{ xp, streakDays, longestStreak, todayMinutes, dailyGoalMinutes, activityLast7Days, completedLessonIds, completedArticleIds, savedArticleIds, readingProgress, practiceHistory, wrongBank, weakAreas, dailyMissions, ponState, unlockedAccessories }`.
9. **`POST /api/v1/progress/attempts` (Enhanced) & `POST /api/v1/progress/sessions` (`get_current_user`):**
   - Both allow `skill: "vocab" | "kanji" | "grammar" | "reading" | "listening" | "speaking"`.
   - `/attempts` records **every answered question (both `isCorrect=true` and `isCorrect=false`)** so analytics/weak-areas stay accurate.
   - `/sessions`: `{ skill, mode, targetId, level: "ALL"|"N5".."N1", durationSeconds, itemsCompleted, correctCount, totalCount, completedLessonId?, completedArticleId?, attempts?: [...] }` commits `study_sessions` + `attempts` + `user_streaks` + lesson/article completion in one **atomic DB transaction**.
10. **`POST /api/v1/articles/{article_id}/bookmark` (`get_current_user`):**
    - Request: `{ action: "toggle-save" | "progress", scrollPercent?: number }`
    - Response `200`: `{ ok: true, data: { savedArticleIds, saved?, status? } }`.

### 2.3 Notebook & SM-2 SRS Unification
11. **`GET /api/v1/notebook` (Enhanced):**
    - Joins `notebook_words` with `srs_cards` so each entry includes `{ id, word, reading, romaji, hanViet, meaning, level, source, sourceRef, example, exampleTranslation, notes, isKnown, needsAttention, createdAt, updatedAt, srs: { cardId, ease, intervalDays, repetitions, lapses, state, dueAt, lastReviewedAt } }`.
12. **`POST /api/v1/notebook` (Enhanced idempotency):**
    - Request accepts `{ word, reading?, romaji?, hanViet?, meaning, level, source?, sourceRef?, example?, exampleTranslation?, notes? }`.
    - Creates or returns existing entry + paired `srs_cards` row (`200/201 { ok: true, data: { entry, created } }`).
13. **`PATCH /api/v1/notebook/{word_id}` (Enhanced with optional SRS rating):**
    - Request: `{ notes?, isKnown?, needsAttention?, srsRating?: "again"|"hard"|"good"|"easy" }`.
    - When `srsRating` is sent, applies `Sm2Scheduler`, updates `srs_cards` + `user_streaks`, and returns updated joined `entry`.

### 2.4 AI Chat, Status & Content Reports
14. **`GET /api/v1/ai/status` (Public):**
    - Response `200`: `{ ok: true, data: { configured, provider, model } }`.
15. **`POST /api/v1/ai/chat` (`get_current_user`):**
    - Request: `{ scenario: string, level: JlptLevelCode, message: string, history?: Array<{ role: "user"|"assistant", text: string }> }`
    - Enforces `AiService` per-user hourly rate limit + DB cache + returns `{ ok: true, data: { replyJa, reading, translationVi, tipVi, provider, cached, reviewStatus: "unreviewed" } }`.
16. **Admin & Learner Reports (`POST/GET/PATCH /api/v1/reports`):**
    - Existing routes reused directly for learner error-report button (`GuidedPracticeRunner`, `ArticleReaderView`) and admin triage tab.

### 2.5 Admin Dashboard, Articles & Licensed Imports
17. **`GET /api/v1/admin/overview` (`require_admin_user`):**
    - Returns `{ userCount, totalSessions, totalMinutes, totalSavedWords, articlesByStatus, licensedImportsCount, openReportsCount }`.
18. **`GET / POST /api/v1/admin/articles`, `PATCH / DELETE /api/v1/admin/articles/{article_id}`, `POST /api/v1/admin/articles/generate` (`require_admin_user`):**
    - Manages `reading_passages` (`status`: `draft | approved | published`) + provenance + structured paragraphs/vocab/questions; `generate` forces `draft` + AI disclosure license.
19. **`GET / POST /api/v1/admin/imports` (`require_admin_user`):**
    - Validates uploaded JSON/CSV batches via `ContentPipelineService` (`_validate_provenance`), upserts content, and records immutable batch logs in `licensed_imports` table.

### 2.6 Public Content Read Endpoints (Replacing Static `apps/web/src/data/*`)
20. **`GET /api/v1/content/articles` & `GET /api/v1/content/articles/{article_id}` (Public):**
    - Returns all published `reading_passages` (plus quiz questions & vocabulary tokens + `reviewBadge`). Also provides `POST /api/v1/content/articles/{article_id}/quiz`.
21. **`GET /api/v1/content/dictionary` & `GET /api/v1/content/curriculum-items` (Public):**
    - Query params `level?`, `kind` (`words | kanji | grammar | audio | shadowing | roleplay`), `q?`, `limit?` -> returns reviewed DB items with `reviewBadge`.
22. **`GET /api/v1/lessons/public` & `GET /api/v1/lessons/{lesson_id}` (Enhanced):**
    - Backed by normalized `lessons` / `curriculum` data containing all 30 lessons (`N5–N1`) with sample tier gating (`is_public_sample`).

---

## 3. Recommended Migration Order (Lowest Risk -> Highest)

| Step | Module | Scope | Key Risks & Mitigations |
|---|---|---|---|
| **Phase 1** | Quick Independent Fixes | `layout.tsx` `suppressHydrationWarning`; fail-closed `DEMO_OTP_CODE` in prod; honor `COOKIE_SECURE`; `x-goog-api-key` header; clean 11 unused warnings | **Risk:** Dev localhost over HTTP fails login if `COOKIE_SECURE=true`.<br>**Mitigation:** Default `COOKIE_SECURE=false` for local dev and validate prod boot strictly when `NODE_ENV`/`APP_ENV=production`. |
| **Step 2.1** | Auth / Session & Persistent Rate Limit | Proxy `/api/v1/auth/*` through `@jpan/api-client`, add DB/Redis rate limiter, remove duplicate `apps/web/src/lib/auth/*` OTP/JSON code | **Risk:** Existing logged-in browser cookies (`kotoba_session`) become invalid after switching cookie contract to `kotoba_api_access` / `kotoba_api_session`.<br>**Mitigation:** Clear stale `kotoba_session` gracefully on 401; re-run OTP verify in Playwright/manual test. |
| **Step 2.2** | Profile, Survey, Settings & Export/Delete | Wire `OnboardingSurvey`, `SettingsView`, `/api/profile/*` to `/api/v1/profile/*` + remove auth profile storage | **Risk:** Vietnamese goal strings mismatch backend enum (`GOAL_ALIASES`).<br>**Mitigation:** Expand `GOAL_ALIASES` on `apps/api` before cutting over web requests. |
| **Step 2.3** | Progress, Bookmarks, Sessions & Attempts | Add `study_sessions`, `user_lesson_progress`, `user_article_states`; wire `Pon`, `HomeDashboard`, `ProgressView`, `PracticeWorkspace`, `GuidedPracticeRunner`, `LessonPlayer`, `ArticleReaderView`, `ListenHub`, `SpeakStudio` | **Risk:** High number of UI call sites (`9+` components).<br>**Mitigation:** Return the exact summary projection needed by `HomeDashboard`/`ProgressView` from `/api/v1/progress/summary` first, verify all components, then delete JSON helpers. |
| **Step 2.4** | Personal Notebook & SM-2 SRS | Unify `NotebookStudio`, `LessonPlayer`, `ArticleReaderView` on `/api/v1/notebook` + `/api/v1/srs/*`; delete `apps/web/src/utils/srs.ts` & unused legacy modes | **Risk:** SM-2 date vs millisecond epoch format drift between TS (`nextReviewAt: number`) and Python (`due_at: datetime`).<br>**Mitigation:** Standardize ISO-8601 or epoch ms adapter inside `@jpan/api-client` response mapper and cover with unit tests. |
| **Step 2.5** | AI Chat & Content Error Reports | Wire `SpeakStudio` AI chat & `/api/ai/status` to `/api/v1/ai/*`; add learner error-report action wired to `/api/v1/reports` | **Risk:** Breaking UI when AI keys are unset in local dev.<br>**Mitigation:** Keep deterministic graceful status check (`configured: false`) and descriptive Vietnamese error message. |
| **Step 2.6** | Admin Overview, Articles & Imports | Wire `AdminConsole` + `admin/page.tsx` to `/api/v1/admin/*` and `/api/v1/curriculum/review*`; stop writing `adminArticles`/`licensedImports` JSON; remove `lib/data/admin-service.ts` & `app-store.ts` | **Risk:** Admin-only routes must fail closed (`401` anonymous, `403` learner).<br>**Mitigation:** Enforce server-side `require_admin_user` on every admin endpoint with dedicated `401`/`403` integration tests. |
| **Step 2.7** | Content Reads & Final Dead-Code Removal | Seed all 30 lessons and 26 articles with provenance (`source`, `license`, `attribution`, `level_basis`, unknown-license items unpublished); add parity test (counts & IDs match `apps/web/src/data/*`) **before** deleting `apps/web/src/data/*`; use aggregated endpoints + Next fetch cache | **Risk:** SSR TTFB regression or accidental data loss during cutover.<br>**Mitigation:** Run automated parity tests prior to removing TS arrays; fix cross-level N5 distractors & document audio asset options (awaiting user decision on audio source before generating MP3s). |

---

## 4. `@jpan/api-client`, Cookies, Sessions, Refresh & CSRF Strategy

### 4.1 `@jpan/api-client` Usage (`openapi-typescript` + `openapi-fetch`)
- `packages/api-client/package.json` already depends on `openapi-fetch` and `openapi-typescript` with `"codegen": "openapi-typescript ./openapi.json -o ./generated/schema.ts"`.
- **Pipeline:**
  1. Add a deterministic Python script in `apps/api` (`uv run python -m app.scripts.export_openapi`) writing FastAPI's OpenAPI 3.1 schema to `packages/api-client/openapi.json` (verified in CI against schema drift).
  2. Run `npm --workspace @jpan/api-client run codegen` to generate `packages/api-client/generated/schema.ts`.
  3. Replace `PendingSchema` in `packages/api-client/src/index.ts` with `import type { paths } from "../generated/schema"`, attach `X-Kotoba-Client` header middleware, map ISO-8601 datetimes cleanly, and export:
     - `createBrowserApiClient()` (targets `/backend-api` with `credentials: "include"`, auto-retry on `401` via `/backend-api/auth/refresh`)
     - `createServerApiClient(cookieHeader?: string)` (targets `API_INTERNAL_URL`, forwards `Cookie` header read-only from Server Components)

### 4.2 Proxy, Cookies, Token Refresh, Trusted IP & CSRF
- **Same-origin Next.js Proxy + SSR Direct Internal Calls:**
  - Configure Next.js rewrite `/backend-api/:path*` -> `${API_INTERNAL_URL}/api/v1/:path*`. Browser traffic stays strictly same-origin (`http://localhost:3001` -> `/backend-api/*`), preserving `httpOnly` + `SameSite=Lax` cookies (`kotoba_api_access` + `kotoba_api_session`) without CORS credential fragility.
  - Server Components call `${API_INTERNAL_URL}/api/v1/*` directly (`createServerApiClient`) and forward incoming request cookies.
- **Token Refresh Boundary (CRITICAL):**
  - Next.js Server Components are read-only with respect to HTTP response headers and **cannot set `Set-Cookie`**.
  - Per Next.js 16 official docs (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`), `middleware.ts` is deprecated and renamed to **`apps/web/src/proxy.ts`** (`export function proxy(request: NextRequest)`).
  - Therefore, token refresh (`POST /api/v1/auth/refresh` when `kotoba_api_access` is missing/expired and `kotoba_api_session` is present) **runs exclusively where response cookies can be written**:
    1. **For SSR page navigations:** inside **`apps/web/src/proxy.ts`** before rendering the Server Component — refreshes tokens with FastAPI, appends rotated `Set-Cookie` headers onto `NextResponse.next()`, and injects the fresh cookie header onto the downstream request so Server Components receive the valid session immediately.
    2. **For client-side mutations/reads:** inside `@jpan/api-client` interceptor calling `/backend-api/auth/refresh` (which writes updated `Set-Cookie` headers onto the browser response) before retrying once.
  - **Required test:** automated integration test verifying expired `kotoba_api_access` + valid `kotoba_api_session` refreshes cleanly in `proxy.ts` / FastAPI `/auth/refresh` and rotates cookies without logging out the learner.
- **Client IP Forwarding:**
  - `apps/api` reads `X-Forwarded-For` **only** when the request peer IP matches configured trusted proxy addresses (`TRUSTED_PROXY_IPS`, e.g., `127.0.0.1`, `::1`, Docker/reverse proxy subnet); otherwise falls back to socket peer IP. Untrusted clients cannot spoof `X-Forwarded-For` to bypass per-IP OTP rate limits.
- **Origin/Referer & `X-Kotoba-Client` Enforcement (CSRF):**
  - On every mutating method (`POST`/`PATCH`/`PUT`/`DELETE`), `apps/api` validates:
    1. Presence of `X-Kotoba-Client` (`web` for browser proxy calls, `web-ssr` for `proxy.ts`/Server Components).
    2. When `Origin` or `Referer` is present (all browser requests), it must match an origin in `CORS_ORIGINS`; server-to-server calls from `API_INTERNAL_URL` (`X-Kotoba-Client: web-ssr` + valid internal caller/trusted proxy check) are permitted cleanly when `Origin`/`Referer` are absent.
  - Logout (`/api/v1/auth/logout`) revokes `user_sessions.revoked_at`, clears both cookies, and invalidates existing JWT access tokens via `sid` session-status verification.

---

## 5. Handling Existing Files in `apps/web/.data/*.json`

### 5.1 Current Inspection Findings (Confirmed Test Accounts — No Import Script)
- `apps/web/.data/kotoba-app-data.json`: **Does not exist** on disk.
- `apps/web/.data/kotoba-auth.json`: Holds **`3` test accounts** (confirmed by project owner — **no one-off data import script needed**).
- **Safety invariant:** Do **not** delete `apps/web/.data/` during Phases 0–5; keep it on disk untouched until explicit sign-off in Phase 6 after full parity verification.

---

## 6. Per-Module Rollback Plan

| Module | Rollback Mechanism | Data Safety Guarantee |
|---|---|---|
| **Quick Fixes (Phase 1)** | Single-purpose `git revert <sha>` on branch; independent of DB schema. | No data touched. |
| **Alembic Migrations (`0004_*`)** | Only **additive** tables/columns in Phase 2 (`alembic downgrade -1`). Legacy columns stay untouched until Phase 3 cleanup. | No destructive `DROP TABLE` / `DROP COLUMN`. |
| **Auth & Profile Cutover** | Revert the BFF/proxy commits (`git revert`) to restore `apps/web/src/app/api/auth/*`; `.data/kotoba-auth.json` stays untouched on disk until final explicit removal. | Existing JSON auth untouched until user signs off. |
| **Progress, Notebook, AI & Admin** | Each module migrates in isolated commits behind `@jpan/api-client`; any single module can be reverted cleanly via `git revert <module-commits>` while `apps/api` keeps storing records safely. | Additive DB rows only; idempotent export/import preserves parity. |
| **Content Reads & Dead-Code Cleanup** | Revert the static-data removal commit (`git revert`) if any UI route misses an edge-case field from DB seed. | Static seed files exist in git history and DB holds full seeded catalog. |

---

## 7. Phased Delivery Gates (Phases 1–6)

Each phase ends with a full commit + test summary and explicit checkpoint approval before starting the next phase:

- **Phase 1 — Quick Independent Fixes:** Confirm/fix `<html>` hydration warning (`mdl-js` script injection), production fail-closed startup guards, `COOKIE_SECURE`, `x-goog-api-key` header, 11 ESLint unused-variable warnings (plus removing provably unused dead code), and complete `.env.example` (names only).
- **Phase 2 — Single Source of Truth (`apps/api` + `@jpan/api-client`):** OpenAPI export & TS codegen, `X-Kotoba-Client` + Origin/Referer/trusted-IP middleware, Next rewrite proxy + `apps/web/src/proxy.ts` token refresh, and incremental module migrations `2.1` (Auth) -> `2.2` (Profile) -> `2.3` (Progress & per-question Attempts + `speaking`) -> `2.4` (Notebook + SM-2 SRS) -> `2.5` (AI Chat & `/reports`) -> `2.6` (Admin CRUD/Imports) -> `2.7` (Content Reads + Parity Tests before removing `apps/web/src/data/*`).
- **Phase 3 — Content Quality & Curriculum:** Enforced provenance/badges (`Đã kiểm duyệt` / `Chưa kiểm duyệt`), cross-level distractor elimination (`seed_curriculum.py` + practice tests), automated content checks + Admin human review queue, N3+ curriculum structure, audio source abstraction + options review **before** generating any audio, and verified N5–N1 volume targets.
- **Phase 4 — UI, Practice Flow & `<Pon />`:** Verified design tokens, wavy/watermarked landing with `prefers-reduced-motion` + dark mode + `loading.tsx`/`error.tsx`/`not-found.tsx` + SEO metadata, redesigned Practice (`10–20` guided flow -> 5-engine Free Practice), and `<Pon />` 6 states + `docs/PON_ASSETS.md` + `/progress/summary` `ponState` wiring.
- **Phase 5 — Security, Legal, Ops & Quality:** Security headers middleware/config, `/privacy` & `/terms`, Sentry/PII-scrubbed structured logging, unit/integration/E2E suite, CI OpenAPI drift check, README/`CONTRIBUTING.md`/deployment & backup docs.
- **Phase 6 — Final Audit:** Produce `docs/AUDIT_FINAL.md` with before/after comparison table, list items needing owner sign-off (audio source, content review, deployment target), and request explicit confirmation before deleting `apps/web/.data`.

