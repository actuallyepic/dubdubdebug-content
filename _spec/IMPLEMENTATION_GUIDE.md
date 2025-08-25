# Aftershow — Phased Implementation Guide

This guide translates the architecture into a concrete, phase‑by‑phase plan. It emphasizes strict TypeScript, small files, strong contracts, InstantDB optimistic updates, and Vercel AI SDK v5 tool flows. Per the InstantDB rules, prefer client‑side transactions for speed and UX, using `id()` for IDs and account scoping for access.

References: AI SDK examples (typed tool parts, `onToolCall`, `sendAutomaticallyWhen`) and Instant rules (operator map, top‑level pagination, client vs admin SDK separation).

## Global Conventions (Applies to All Phases)
- TypeScript strict; no `any` (use generics/unknown + Zod to parse/validate inputs/outputs).
- InstantDB: optimistic updates via hooks; perform most reads/writes on the client; use `id()` for IDs; admin SDK/server only for privileged ops (seed/maintenance/external secrets).
- AI SDK v5: server streams and forwards tool calls; client runs dynamic tools via `onToolCall` and provides results via `addToolResult`; optionally auto‑submit using `lastAssistantMessageIsCompleteWithToolCalls` with `sendAutomaticallyWhen`.
- Indexing & queries: align with Instant operator map; avoid unsupported ops; paginate only at top‑level.
- Small files: ~100–200 lines; split >250 lines. One component/action/orchestrator per file.
- Action Router: all UI actions, tools, and ephemeral workflows resolve through the unified registry and router (frontend + backend registries).

## Baseline Filesystem
Purpose: provide a stable spine that we extend each phase. All application code lives in the `src/` directory.

- `src/app/`
  - `page.tsx` — Home/Dashboard shell.
  - `(chat)/chat/page.tsx` — Chat UI rendering typed tool parts.
  - `api/chat/route.ts` — LLM orchestration endpoint using Vercel AI Gateway (stream, tools → Action Router).
  - `api/actions/[name]/route.ts` — Backend Action Router execution (server actions only).
- `src/components/` — Presentational, pure UI building blocks.
- `src/features/`
  - `smart-capture/` — Capture flows (orchestrators, small UIs, adapters).
  - `smart-search/` — Search inputs, results presenters.
  - `command-palette/` — Registry browser, composition UI, confirm/execute.
  - `prompts/` — Prompt editor (Monaco), version chooser, diff view.
  - `actions/` — Registries (front/back) and per‑action files.
- `src/lib/`
  - `instant/client.ts` — Client SDK init (client token + auth integration).
  - `instant/admin.ts` — Admin SDK (server only; env token).
  - `instant/schema.ts` — Typed schema definition for InstantDB.
  - `ai/provider.ts` — Vercel AI Gateway provider configuration.
  - `tmdb/client.ts` — TMDB client wrapper (server by default; no secrets in client).
  - `actions/router.ts` — Action Router core (selection/execution/composition helpers).
  - `tools/` — Thin tool wrappers delegating to actions.
- `src/types/`
  - `entities.ts` — User, Content, WatchRecord, etc.
  - `actions.ts` — Action and ActionPlan shapes.
  - `tools.ts` — Tool input/output contracts.
  - `prompts.ts` — Prompt and PromptRun shapes.
- `prompts/seed/` — Initial prompt content (backups; live in DB).
- `scripts/` — Admin/seed utilities (server only).
- `tests/` — Integration and feature tests.

Notes: Keep per‑feature READMEs in each `features/*` folder to clarify responsibilities, naming, and boundaries.

---

## Phase 1 — Foundation (MVP)

Scope
- Data: User, Content, WatchRecord, Event, Prompt, Action, ExternalSource (minimal).
- Flows: Smart Capture v1 (basic follow‑ups), Smart Search v1 (title + filters), rule‑based lightweight recs.
- UI: Chat (typed tool parts), content cards, ratings, command palette skeleton.
- Integrations: TMDB metadata fetch (server); no schedulers.

Client‑First DB Guidance
- Use Instant client hooks for queries/subscriptions; perform writes on client with `id()` and optimistic updates.
- Use natural keys for idempotency when needed (WatchRecord: `userId + contentId + episodeId + startedAt`).
- Reserve admin SDK for seed scripts only.

AI SDK Patterns (from examples)
- Server route streams assistant responses and forwards tool calls.
- Client page renders `parts` (typed tool parts) and handles `onToolCall` for dynamic tools.
- Use `sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls` to auto‑continue after tool results.

Tooling (v1)
- `identifyContent` (server): resolve free‑text to content via TMDB + local cache.
- `askFollowUp` (client): render UI controls (chips, select, slider/stars, date/time, textarea, stepper; with skip/Not sure).
- `saveWatchRecord` (client): write WatchRecord; link to Content by `id`/`tmdbId`.
- `searchLibrary` (client): Instant queries using `$like`/`$ilike`, `and`/`or`, and indexed numeric comparisons.
- `logEvent` (client): minimal event logging.

Action Registry (v1)
- FrontendActionRegistry: `addWatchRecord`, `rateContent`, `addToList` (stubs), `logEvent`.
- BackendActionRegistry: `fetchMetadata`, `upsertContentFromTmdb`.
- Router ensures all tool calls and UI interactions go through the same execution path.

Filesystem (Phase 1 add‑ons)
- `src/features/smart-capture/`
  - `useSmartCapture.ts` — Hook coordinating chat → identify → follow‑up → save.
  - `CaptureQuestion.tsx` — Typed tool part renderer (chips/select/slider/date/textarea/stepper).
- `src/features/smart-search/`
  - `useSmartSearch.ts` — Hook mapping NL queries to Action Router calls.
  - `SearchBar.tsx`, `SearchResults.tsx`.
- `src/features/command-palette/`
  - `CommandPalette.tsx` — Registry browser (atomic actions only in Phase 1).
  - `useCommandPalette.ts` — Hook to open/close/filter by context.
- `src/features/actions/`
  - `frontend/` — One file per action (e.g., `addWatchRecord.ts`).
  - `backend/` — One file per server action (e.g., `upsertContentFromTmdb.ts`).
  - `registries.ts` — Export registry maps.
- `src/lib/tools/` — `identifyContent.ts`, `askFollowUp.ts`, `saveWatchRecord.ts`, `searchLibrary.ts`, `logEvent.ts` (thin adapters → actions).

Hooks to Implement (Phase 1)
- `useInstantApp` — Wire Instant client; expose user/account and session.
- `useWatchRecords` — CRUD with optimistic updates and reconciliation.
- `useContentSearch` — `$like`/`$ilike` filters; top‑level pagination only.
- `useActionRouter` — Resolve/execute actions with preconditions and idempotency keys.
- `useChatOrchestrator` — Wrap AI SDK `useChat` with tool call handling and auto‑submit rule.

Acceptance Criteria
- User can add a watch via Smart Capture with at least one follow‑up question and see it immediately (optimistic), reconciled on success.
- User can search library via natural language or keyword and see results quickly.
- Command palette lists atomic actions and can execute them through the Action Router.

Detailed Tasks
- Data Setup
  - Create base entities: User, Content, WatchRecord, Event, Prompt, Action, ExternalSource. Ensure indices on `userId`, `contentId`, `title`, `type`, `releaseYear`, `createdAt`, `rating`.
  - Define natural keys: WatchRecord de‑dupe on `(userId, contentId, episodeId, startedAt)`.
  - Seed minimal Prompts: smart capture instructions, follow‑up templates, search intent parsing (via admin script).
- Tools & Actions
  - Map tools → actions: `identifyContent` → `upsertContentFromTmdb` (server); `askFollowUp` → UI part only; `saveWatchRecord` → `addWatchRecord` (client); `searchLibrary` → `searchContent` (client); `logEvent` → `logEvent` (client).
  - Implement FrontendActionRegistry files: `addWatchRecord.ts`, `rateContent.ts`, `searchContent.ts`, `logEvent.ts` (each exports typed execute and idempotency key function).
  - Implement BackendActionRegistry files: `upsertContentFromTmdb.ts`, `fetchMetadata.ts`.
- Hooks
  - `useChatOrchestrator`: exposes `{ messages, sendMessage, addToolResult, status }`; handles `onToolCall` for `askFollowUp` and `searchLibrary` dynamic tools; uses auto‑submit helper when tool results are complete.
  - `useSmartCapture`: state machine states `idle → identifying → asking → saving → success|error`; exposes `startCapture(input)`, `answer(questionId, value)`, `finalize()`.
  - `useWatchRecords`: `{ records, add(input), update(id, patch), remove(id), status }` with optimistic add/update.
  - `useContentSearch`: `{ results, query, filters, setQuery, setFilters, status }` using `$ilike` prefix patterns and `and`/`or`.
  - `useActionRouter`: `execute(name, input, options?)` returning `{ ok, data|error, idempotencyKey }`.
- UI
  - `CaptureQuestion.tsx`: renders by control type (chips/select/slider/stars/date/time/textarea) with `skip` and validation state; posts tool results via `addToolResult`.
  - `SearchBar.tsx`: accepts NL; calls `useContentSearch` or routes to chat when agentic search is needed.
  - `CommandPalette.tsx`: lists actions (atomic only) with keyboard navigation; executes via `useActionRouter`.
- API Routes
  - `/api/chat`: streams responses and forwards tool calls.
  - `/api/actions/[name]`: executes BackendActionRegistry actions; validates inputs and returns typed results.
- Client DB Patterns
  - Writes: `addWatchRecord`, `rateContent`, `logEvent` on client with `id()` and optimistic updates.
  - Reads: subscriptions for user‑scoped lists; search via `$ilike` on title with `foo%` and genre/type filters.
  - Avoid nested pagination; paginate top‑level queries only.
- Seed Scripts (server/admin)
  - `scripts/seed-prompts.ts`: insert initial prompts.
  - `scripts/seed-content.ts`: optional demo content by TMDB ids.

---

## Phase 2 — Intelligence Layer

Scope
- Data: ContextSnapshot (on demand), Recommendation (on demand), Notification (on demand), PromptRun (lightweight).
- Flows: multi‑step tool chains with client follow‑ups; context‑aware suggestions; compound actions (plan preview + confirm + execute).
- UI: dynamic surveys, richer command palette with compound plans and context filtering.
- Integrations: streaming availability lookups (on demand/server).

Compound Actions
- New tools: `composeActionPlan` (server), `executeActionPlan` (server orchestrator that delegates to front/back actions).
- Palette flow: user intent → plan proposal (ordered steps with inputs) → preview/confirm → routed execution with per‑step results.
- Keep client DB writes where possible; server steps only for privileged/external actions.

Recommendations & Context
- Client logs Events; on demand, compute lightweight suggestions using recent events and watch history.
- `recommendNext` (server) returns candidates + rationale; optional actions (add to list, notify, mark watched) exposed via the router.

Prompt System & Dev Mode
- In‑app Monaco editor for Prompt versions (draft/active/deprecated), side‑by‑side diff, quick activate/rollback.
- Orchestrator fetches active prompts at runtime; PromptRun logs minimal inputs/outputs identifers for qualitative review.

Filesystem (Phase 2 add‑ons)
- `features/command-palette/`
  - `PlanPreview.tsx` — Renders steps, allows edits/confirm.
  - `useCompoundActions.ts` — Compose/execute plans via the Action Router.
- `features/recommendations/`
  - `useRecommendations.ts` — Fetch candidates; expose accept/dismiss actions.
  - `RecommendationCard.tsx` — Rationale + CTA buttons.
- `features/prompts/`
  - `PromptEditor.tsx` (Monaco), `usePromptRegistry.ts` (CRUD + activate).
- `lib/actions/router.ts`
  - Add plan composition/execution helpers and per‑step result typing.
- `app/api/actions/[name]/route.ts`
  - Ensure plan execution endpoint accepts a plan and streams step results.

Hooks to Implement (Phase 2)
- `useSuggestions` — Read recent Events; pull context‑aware suggestions.
- `useNotifications` — Create/manage in‑app notifications (DB‑backed).
- `useActionPlan` — Build, validate, and execute compound action plans.

Acceptance Criteria
- Palette can propose compound actions, preview them, and execute via the router with per‑step results.
- Recommendations appear with rationale and one‑tap actions; user responses are saved quickly via client writes.
- Prompts can be edited/versioned in‑app and activated without deploys.

Detailed Tasks
- Data Setup
  - Add entities: Recommendation, Notification (on demand), ContextSnapshot (on demand only; no schedulers yet), PromptRun (lightweight).
  - Index: `status`, `scheduledFor`, `createdAt` on new entities.
- Tools & Actions
  - Implement `composeActionPlan` (server): accepts goal/context; returns ordered `{ steps: [{ actionName, inputs }], rationale }` based on Action Registry metadata.
  - Implement `executeActionPlan` (server orchestrator): validates inputs, routes steps via Action Router, emits per‑step Events; supports short‑circuit on failure and idempotency keys.
  - Add `recommendNext` (server) producing candidates with rationales; ensure suggested actions are routable.
- Hooks
  - `useCompoundActions`: `{ plan, propose(goal, context), confirm(), run(), status }`.
  - `useSuggestions`: builds lightweight suggestions from recent Events, de‑duped by action and subject.
  - `useNotifications`: client‑side creation and listing of in‑app notifications; defer scheduled sending.
  - `usePromptRegistry`: CRUD/version/activate prompts; maintain draft/active/deprecated flows.
- UI
  - `PlanPreview.tsx`: displays steps with editable inputs; confirm/cancel.
  - `RecommendationCard.tsx`: shows rationale; CTAs pipe to `useActionRouter` or compound plan execution.
  - `PromptEditor.tsx`: Monaco editor; version selector; diff viewer; activate/rollback.
- API Routes
  - `/api/actions/compose-plan`: optional endpoint to compose plans server‑side.
  - Extend `/api/actions/[name]` to accept batched step execution if needed (or use a dedicated `/api/actions/execute-plan`).
- Client DB Patterns
  - Keep recommendations/notifications creation as client writes when safe; server only when secrets/external APIs are involved.
  - Continue to avoid nested pagination; for suggestion lists, fetch top‑N and let the UI lazy‑load.

---

## Phase 3 — Delight & Visuals

Scope
- Data: List/Collection; Review/Reaction; richer Recommendation rationales.
- Flows: enhanced search/ranking; vibe‑based filtering; visual insights.
- UI: “Oracle” presence, “Taste Constellation” visualization, vibe selector.

Filesystem (Phase 3 add‑ons)
- `features/lists/` — `useLists.ts`, `ListEditor.tsx`, `ListItem.tsx`.
- `features/reviews/` — `useReviews.ts`, `ReviewForm.tsx`, `ReviewCard.tsx`.
- `features/visualizations/` — `TasteConstellation.tsx`, `useTasteData.ts`.
- `features/vibes/` — `VibeSelector.tsx`, `useVibeFilters.ts`.

Hooks to Implement (Phase 3)
- `useTasteData` — Derive lightweight signals from recent WatchRecords client‑side.
- `useVibeFilters` — Map abstract selectors to concrete query filters.

Acceptance Criteria
- Lists and reviews are manageable in UI with immediate feedback; search integrates new ranking signals.
- Visual components render meaningful insights without background jobs.

Detailed Tasks
- Data Setup
  - Add List/Collection and Review/Reaction entities with indices on `userId`, `contentId`, `createdAt`, and `name` (for lists).
- Hooks
  - `useLists`: CRUD with optimistic updates; reordering via client writes (store order as numeric key or array field).
  - `useReviews`: CRUD with optimistic updates; sentiment tagging via chips UI.
  - `useTasteData`: compute lightweight features client‑side from recent WatchRecords for visualization.
- UI
  - `ListEditor.tsx`, `ListItem.tsx` with drag‑and‑drop (client state first, then persist).
  - `ReviewForm.tsx`, `ReviewCard.tsx` with inline edit.
  - `TasteConstellation.tsx` and `VibeSelector.tsx` leveraging recent client‑derived features.
- Client DB Patterns
  - Client writes for lists/reviews; defer heavy analytics to Phase 4 jobs.

---

## Phase 4 — Background & Ecosystem

Scope
- Background jobs: Taste Over Time summarization, indices, season/availability monitoring, scheduled notifications.
- Ecosystem: import/export; household multi‑user modes; plugin hooks metadata.

Background Compute
- Scheduled functions call server routes to run summarizers and indexers; write ContextSnapshots and pending Recommendations.
- Notifications scheduled and deduped, respecting user settings.

Filesystem (Phase 4 add‑ons)
- `app/api/jobs/` — Route handlers for scheduled tasks (summaries, monitoring, reindexing).
- `scripts/` — Backfills/migrations and maintenance tasks.

Acceptance Criteria
- Background summarization and monitoring run reliably and enrich the experience without blocking or UI regressions.
- Import/export and multi‑user features follow the same Action Router model.

Detailed Tasks
- Background Jobs
  - Scheduled summarization: compute ContextSnapshots and Recommendation candidates; write to DB with idempotency keys to avoid duplicates.
  - Season monitoring: poll external APIs for follow‑ed shows; schedule Notification entries; dedupe by `(userId, contentId, seasonNumber)`.
  - Availability checks: periodic refresh for platform availability; cache into ExternalSource.
- API Routes
  - `/api/jobs/summarize`, `/api/jobs/monitor-seasons`, `/api/jobs/refresh-availability` for scheduler integration.
- Scripts
  - Backfills for snapshots and indices; data migration helpers.

---

## Hooks Catalogue (Summary)
- `useInstantApp` — Client initialization and session context.
- `useChatOrchestrator` — Wraps AI SDK `useChat`, `onToolCall`, and auto‑submit rules.
- `useSmartCapture` — Orchestrates identify → follow‑ups → save via Action Router.
- `useWatchRecords`, `useContentSearch`, `useLists`, `useReviews` — CRUD with optimistic updates.
- `useActionRouter`, `useCompoundActions`, `useActionPlan` — Resolve/execute atomic/compound actions with idempotency.
- `useSuggestions`, `useRecommendations`, `useNotifications` — Context‑aware UI surfaces.
- `usePromptRegistry` — DB‑backed prompt versioning/edit/activate.

Hook Quality Rules
- Strict typing; no `any`; Zod at boundaries.
- Minimal responsibility per hook (<100 lines if possible); split when branching logic grows.
- Return tuples/objects with stable signatures (data, status, actions).
- Optimistic flows first; reconcile errors with informative UI and router‑level handling.

Example Hook Return Shapes (no code)
- `useWatchRecords` → `{ records, status: 'idle'|'loading'|'updating'|'error'|'ready', actions: { add(input), update(id, patch), remove(id) }, error? }`
- `useActionRouter` → `{ execute(name, input, opts?): Promise<{ ok: boolean, data?, error?, idempotencyKey }>, status }`
- `useSmartCapture` → `{ state: 'idle'|'identifying'|'asking'|'saving'|'success'|'error', startCapture(input), answer(questionId, value), finalize(), data }`

---

## Client‑Side DB Transactions: Guidance
- Prefer client writes for WatchRecord, Review, List, Reaction, and Event.
- Compute idempotency keys for multi‑step flows (e.g., compound plans) to avoid duplicates.
- Use account scoping and index the fields you query frequently (userId, contentId, timestamps, rating, title).
- Reserve server writes for operations that require secrets or external APIs (TMDB enrichment, availability checks, notifications scheduling).

Query Patterns (Instant)
- Title prefix: filter with `$ilike` using `query%` for case‑insensitive starts‑with.
- Multi‑facet filters: use `and: [ { type: 'tv' }, { 'metadata.genre': { $in: ['comedy','drama'] } } ]`.
- Numeric comparisons: `rating` and `releaseYear` with `$gte`/`$lte` (only on indexed numeric fields).
- Text includes: `%term%` with `$ilike` for case‑insensitive contains (beware cost; constrain with other filters).
- No nested pagination: paginate only at the top‑level result.

---

## Test Strategy (Pragmatic)
- Phase 1: integration tests for Smart Capture and Search (happy path + fallback); unit tests for Action Router.
- Phase 2: plan composition/execution tests; prompt editor CRUD/activate tests.
- Phase 3: UI interaction tests for lists/reviews and vibe filters.
- Phase 4: job route tests with fixtures; dedupe windows; failure retries.

Test Fixtures & Stubs
- TMDB client stub with deterministic responses for identify/enrich flows.
- Seed fixtures for Content/WatchRecord in a test namespace; use `id()` to generate stable ids.
- Action Router spies to verify correct registry resolution and idempotency key usage.

---

## Ship Plan Summary
- Ship small, end‑to‑end loops each phase; validate with internal users.
- Keep the Action Router as the single path for actions; prefer client DB transactions.
- Add background compute only after the main loops feel fast, reliable, and delightful.

Owner Handoffs & Checklists
- Each feature PR includes: updated folder README, list of actions registered, hook signatures, Instant queries (filters + indices), and manual test steps.
- Seed/update scripts adjusted and documented when entities/prompts change.
