# Aftershow — Architecture Overview

An AI‑first personal content tracker and discovery companion. This document expands SPEC.md into an implementation‑oriented overview that defines systems, contracts, data structures, and end‑to‑end data flows without prescribing code. It serves as a shared contract for engineering, product, and design.

## Goals & Non‑Goals
- Goal: Architect an AI‑first experience that captures rich, structured watch history from natural language, powers agentic search, and delivers context‑aware suggestions.
- Goal: Define logical data model, tool contracts, flows, and operational guardrails (reliability and cost) for the internal MVP; defer privacy/observability hardening to a later phase.
- Goal: Sequence delivery through pragmatic phases with clear acceptance criteria.
- Non‑Goal: Low‑level code, framework scaffolding, or styling implementation; exact schema syntax; model‑specific prompt contents.

## High‑Level System Map
- Client App (Next.js 15):
  - Real‑time chat, command palette, smart search bar, predictive UI surfaces.
  - Renders AI tool calls/results (typed tool parts) and interactive follow‑ups.
  - Captures user events (searches, actions, ratings) for context.
- API Layer (Next.js Route Handlers):
  - Hosts LLM orchestration (Vercel AI SDK v5 streamText) and tool routing.
  - Executes server‑side tools (DB reads/writes, external APIs, background triggers).
  - Enforces basic input validation and account scoping.
- LLM Orchestrator:
  - Manages conversation state, tools, and multi‑step flows (Smart Capture, Smart Search, Context‑Aware Actions).
  - Chooses client vs server tool execution; coordinates user interaction loops.
- Data Layer (InstantDB):
  - Primary system of record for users, content, watch records, prompts, actions, events, recommendations, notifications.
  - Indexed queries aligned with InstantDB operator rules (equality, inequality, comparison, sets, substring, logic; no nested pagination).
  - Admin SDK used only server‑side via secure environment tokens for seed/maintenance.
- External Services:
  - TMDB (content metadata), streaming availability APIs.
  - Optional notification channels (email/push) via provider integrations.
- Jobs & Scheduling:
  - Deferred for MVP: long‑running summarization/indices/season monitoring (scheduled functions) move to final phase; small on‑demand jobs OK.

## InstantDB Behavior & Identity (MVP Assumptions)
- Optimistic updates: UI updates immediately via Instant hooks; server reconciliation corrects on commit.
- Client token: used on the client alongside auth to interact with InstantDB; admin SDK/token used server‑side only for privileged operations (seeding, maintenance).
- ID generation: all app‑generated IDs use Instant’s `id()` function; employ natural keys for idempotency when appropriate (e.g., WatchRecord uniqueness by userId+contentId+episodeId+startedAt).

## Functional Pillars
1. Smart Capture (natural language → structured watch records)
2. Conversation Command Palette (LLM‑addressable app actions)
3. Smart Search (agentic, tool‑using semantic queries)
4. Context‑Aware Actions (last N events → suggested workflows)
5. Taste Over Time (periodic summaries, trends, and insights)
6. Prompt & Action Registries (live‑editable AI surface area)

## Data Model (Logical)
Note: This section defines entities, relations, and indexing needs without schema syntax. Fields marked [indexed] require indexing for performant queries using InstantDB operators and constraints.

- User
  - id [indexed], email [indexed], displayName, createdAt [indexed], settings, featureFlags
  - Relations: many WatchRecord, many List/Collection, many PromptRun, many Events

- Content (generic for movies and TV)
  - id [indexed], tmdbId [indexed], type (movie|tv) [indexed], title [indexed], releaseYear [indexed], genres, metadata (raw TMDB snapshot), canonicalImage
  - Relations: many Season (TV), many WatchRecord, many Recommendation, many ExternalSource

- Season (TV only)
  - id, contentId [indexed], seasonNumber [indexed], releaseYear [indexed], metadata
  - Relations: many Episode

- Episode (TV only)
  - id, contentId [indexed], seasonId [indexed], episodeNumber [indexed], title, releaseDate [indexed], metadata
  - Relations: many WatchRecord

- WatchRecord
  - id, userId [indexed], contentId [indexed], seasonId, episodeId, startedAt [indexed], finishedAt [indexed], rating (0–10) [indexed], likedAspects (list), dislikedAspects (list), notes, tags, rewatch (boolean) [indexed], source (platform), contextSnapshotId, createdAt [indexed], updatedAt [indexed]
  - Purpose: canonical unit for “what, when, how did the user feel.”

- Review/Reaction (optional refinement if needed beyond WatchRecord)
  - id, userId [indexed], contentId [indexed], sentiment, text, createdAt [indexed]

- List/Collection
  - id, userId [indexed], name [indexed], description, visibility (private/shared), items (content references, ordering), createdAt

- Recommendation
  - id, userId [indexed], contentId [indexed], rationale, evidence (signals), source (model/version), createdAt [indexed], status (new/accepted/dismissed), followUpActionId

- Notification
  - id, userId [indexed], type (newSeason, reminder, recommendation), payload (content refs, text), scheduledFor [indexed], sentAt [indexed], channel (in‑app/email), status (scheduled/sent/canceled)

- Event (Interaction Log)
  - id, userId [indexed], timestamp [indexed], type (search, click, add, edit, view, acceptRecommendation, dismissRecommendation, openCommandPalette, toolInvocation, promptEdit), payload (minimal structured), sessionId [indexed]
  - Purpose: drive context windows, predictive actions, and summaries while respecting privacy constraints.

- ContextSnapshot
  - id, userId [indexed], createdAt [indexed], sourceEvents (window/range), summary (human‑readable), features (structured signals), embeddings (optional/future), validityWindow
  - Purpose: compress event history for fast, low‑cost inference.

- Prompt
  - id [indexed], name [indexed], version [indexed], parentVersionId, status (draft/active/deprecated), content (text), parameters (name/value), tags, owner, createdAt [indexed], updatedAt [indexed]
  - Relations: many PromptRun; supports live editing and A/B.

- PromptRun
  - id, promptId [indexed], version [indexed], toolChain (names), inputs (redacted), outputs (redacted), metrics (latency, tokens, success flags), createdAt [indexed]
  - Purpose: observability and evaluation.

- Action (Action Registry)
  - id [indexed], name [indexed], description, category (capture, search, organize, recommend, notify, admin), inputContract (shape), preconditions (guards), riskLevel, visibility (user/system), executionMode (client/server), createdAt
  - Relations: mapped to concrete tools. Drives dynamic suggestions and command palette.

- Tool (Execution Registry)
  - id, name [indexed], description, inputContract, outputContract, execution (client/server), permissions, rateLimits, observabilityFlags

- ExternalSource
  - id, contentId [indexed], provider (tmdb, …), externalId [indexed], fetchedAt [indexed], rawPayload

Indexing Guidance (InstantDB constraints and patterns)
- Primary equality filters: id, userId, contentId, type, tmdbId, sessionId, status, version.
- Range filters: timestamps (createdAt, startedAt, scheduledFor, releaseYear), rating; only on typed/indexed numeric fields.
- Text filtering: title via substring operators ($like/$ilike) and prefix patterns; case‑sensitive vs insensitive as needed.
- Logical filters: `and`/`or` composition; avoid undefined operators ($exists, $nin, $regex are unsupported).
- Pagination only at top‑level namespaces; never paginate nested relations.

ID Generation & Keys (Instant)
- Prefer `id()` for entity primary keys to match Instant conventions and ensure collision‑free generation across client/server.
- Use semantic/natural keys to enforce idempotency for writes where possible (e.g., schedule dedupe, WatchRecord uniqueness windows).

## Tooling Contracts (LLM‑Callable)
Defines what tools exist and how they behave. Tools map to Action registry entries and are executed either server‑side (trusted) or client‑side (interactive). All tools have: name, purpose, inputs, outputs, execution mode, safety/guards, and observability.

- identifyContent (server)
  - Purpose: resolve free‑text description to canonical Content/Season/Episode candidates via external metadata (e.g., TMDB) and local DB.
  - Inputs: description, optional type hint; Outputs: ranked candidates with confidence and references.

- askFollowUp (client)
  - Purpose: elicit structured details when confidence is low or fields are missing.
  - Inputs: question, control type (free‑text, options, multi‑select, chips/tags, date/time or ranges, numeric slider, rating), optional choices; Outputs: user answer.
  - UI Patterns (rendered as typed tool parts):
    - Inline chips for boolean/quick choices (e.g., liked/disliked aspects).
    - Select/multi‑select with search for genres, platforms, people.
    - Stars or slider for rating; discrete steps with labels.
    - Date/time picker or relative quick picks ("last week", "yesterday").
    - Text area with smart hints for notes/memorable moments.
    - Stepper for multi‑question sequences with back/skip; progress indicator.
    - Error affordances and validation summaries; graceful cancel.
  - UX Rules:
    - Always default to the minimal control that yields structured data.
    - Offer "skip"/"not sure" to avoid blocking; capture partial answers.
    - Keep one question visible at a time for focus; batch when trivial.
    - Optimistic update local state; persist on finalization or per‑step if unambiguous.

- saveWatchRecord (server)
  - Purpose: persist a complete watch record linked to content/user, idempotent by (userId, contentId, episodeId, startedAt).
  - Inputs: structured watch record fields; Outputs: record id, echoes of key fields.

- searchLibrary (server)
  - Purpose: search user’s library and global content by title, type, genre, year, tags, recency.
  - Inputs: query string + structured filters; Outputs: results with highlights and relevance reasons.

- fetchMetadata (server)
  - Purpose: enrich Content/Season/Episode from external providers; cache in ExternalSource and update Content metadata.

- recommendNext (server)
  - Purpose: generate candidate recommendations using taste profile signals (recent WatchRecords, ContextSnapshot, genres) and availability.
  - Outputs: recommended Content with rationale and suggested actions.

- scheduleNotification (server)
  - Purpose: create Notification entries for upcoming seasons/releases or reminders; ensure deduplication and user preferences.

- managePrompt (server)
  - Purpose: CRUD on Prompt; enforce versioning rules and activation/deprecation policy.

- logEvent (client/server)
  - Purpose: persist user or system Events with minimal payload; supports context windows and analytics.

- composeActionPlan (server)
  - Purpose: given a goal and available actions, produce a structured, ordered plan (array of actions with inputs) using structured extraction over the Action Registry.
  - Outputs: ActionPlan { steps: [{ actionName, inputs }], rationale }.

- executeActionPlan (server)
  - Purpose: route each step in an approved ActionPlan through the Action Router (frontend/backend as appropriate) with transactional semantics and partial‑failure reporting.
  - Outputs: per‑step results and overall status.

Tool Design Principles
- Strong contracts: explicit inputs/outputs and simple validation.
- Client vs server separation: client tools only for UI interactions; never expose admin secrets.
- Idempotency: safe replays across intermittent network/UX retries and optimistic UI.
- Single path: tool calls and UI actions route through the Action Router for consistency.

## Unified Action Registry & Router
- Dual registries:
  - FrontendActionRegistry: UI‑safe actions (no secrets), immediate optimistic execution, optional server reconciliation.
  - BackendActionRegistry: privileged/server actions (DB writes, external API calls, background triggers).
- Action record: name, description, category, inputContract, preconditions, executionMode (client/server), side effects, idempotency key strategy.
- Action Router:
  - Selection: given an action name, picks the registry and execution handler.
  - Execution: runs client actions locally; runs server actions via API route; both emit Events.
  - Composition: supports ActionPlan execution (sequences with dependency ordering and short‑circuit on failure).
- Conversation Command Palette integration:
  - Uses composeActionPlan to propose atomic and compound actions from user intent and context.
  - Presents plan preview and requires confirm/deny before executeActionPlan.
  - Ensures all app interactions, tool calls, and ephemeral workflows pass through the same pathway.

## Core Flows (Data Movement & Control)

Smart Capture (NL → Structured Record)
1. User supplies a free‑text memory. Client streams assistant response.
2. Orchestrator calls identifyContent; receives candidates; confidence assessed.
3. If incomplete: askFollowUp prompts render as typed tool parts (client UI). User responds; client posts tool results.
4. Orchestrator aggregates facts; once sufficient, calls saveWatchRecord.
5. Server persists WatchRecord; emits Event entries (captureCompleted) and creates/updates ContextSnapshot (if threshold reached).
6. Background job optionally fetches/enriches metadata and queues Taste Over Time updates.

Smart Search (Agentic Query)
1. User asks open‑ended question in Smart Search Bar.
2. Orchestrator selects tools: searchLibrary, fetchMetadata; optionally reads recent ContextSnapshot for disambiguation.
3. Results stream with citations/rationales; follow‑up actions become actionable (add to list, schedule notification, mark watched).
4. Events logged for search and action outcomes.

Conversation Command Palette
1. Invoked via keyboard; displays Action Registry filtered by context (page, selection, last events).
2. LLM proposes atomic or compound actions via composeActionPlan; UI shows a structured preview (step list) for confirmation.
3. On confirm, Action Router runs executeActionPlan; partial failures surface inline with retry options; Events logged for each step.

Context‑Aware Actions
1. Client batches last N Events and session context; server computes suggestions using lightweight heuristics.
2. Orchestrator presents suggestions inline (“Because you’ve been exploring cooking shows…”) with one‑tap actions.

Taste Over Time (Summaries) — Deferred
1. Deferred to final phase: periodic summarization and feature extraction run in background.
2. When enabled, writes ContextSnapshot and Recommendation candidates based on recent WatchRecords.

Prompt Editing & Live Use
1. Admin/editor updates Prompt with a new version; marks active.
2. Orchestrator loads active Prompt versions at runtime; tool chains reflect updates without deploys.
3. PromptRun logs enable evaluation and rollback.

## MVP Security Note
- Admin SDK/token remains server‑only (env vars); never exposed to the client.
- Rely on account scoping for access; detailed PII/privacy controls deferred until post‑MVP.
- Client token is used on the client with Instant auth; backend actions run server‑side.

## Reliability & Performance
- Streaming everywhere for responsiveness; graceful degradation when tools fail (fallback messages, retry with backoff, user re‑prompting).
- Idempotent writes for WatchRecord and Notification scheduling using natural keys.
- Timeouts per tool; circuit breakers for external APIs; cached ExternalSource snapshots with TTL.
- Indexed queries aligned with InstantDB operator set; avoid nested pagination; use `$like`/`$ilike` for text.

## Prompt System & Dev Mode
- Prompts stored in Prompt registry with versioning (draft/active/deprecated) and parent lineage for forks.
- Orchestrator fetches active versions at runtime; updates are live without deploy.
- Dev Mode: in‑app Monaco/VSCode‑style markdown editor to create/edit prompts and versions, with side‑by‑side diff and quick activate/rollback.
- Optional: simple prompt run log (PromptRun) for qualitative review during MVP; quantitative metrics deferred.

## Filesystem Layout (Guidance, Not Code)
Purpose: keep files small, responsibilities clear, and flows discoverable.

Top‑Level
- `app/`: Next.js routes (App Router), UI entrypoints, API route handlers.
- `features/`: domain features composed of UI + orchestration + actions.
- `components/`: reusable presentational UI components (pure, no data access).
- `lib/`: shared utilities (InstantDB clients, external API clients, action router helpers).
- `types/`: shared TypeScript types and Zod schemas (tool/action contracts).
- `prompts/`: prompt drafts, seeds, and migration scripts (non‑production content backups).
- `scripts/`: one‑off maintenance/admin tasks (server‑only, admin SDK).
- `tests/`: e2e/integration tests and fixtures.

App Router (examples of responsibilities)
- `app/page.tsx`: home/dashboard shell and layout composition.
- `app/(chat)/chat/page.tsx`: chat UI rendering tool parts.
- `app/api/chat/route.ts`: LLM orchestration endpoint; maps to tools and Action Router.
- `app/api/actions/[name]/route.ts`: backend Action Router endpoint (executes server actions).

Features (vertical slices)
- `features/smart-capture/`: orchestrators, small UI pieces, and adapters for capture.
- `features/smart-search/`: search input, result presenters, and tool selection logic.
- `features/command-palette/`: registry browser, composition UI, confirm/execute.
- `features/prompts/`: prompt editor UI (Monaco), version chooser, diff view.
- `features/actions/`: registry definitions and router wiring.

Libs
- `lib/instant/client.ts`: client‑side InstantDB initialization using client token.
- `lib/instant/admin.ts`: server‑side admin SDK wiring (env token only).
- `lib/tmdb/client.ts`: TMDB client with simple caching; no secrets in client.
- `lib/actions/router.ts`: Action Router core (selection, execution, composition helpers).
- `lib/tools/`: tool wrappers that call into the Action Router.

Types & Schemas
- `types/actions.ts`: Action and ActionPlan shapes; per‑action input/output refs.
- `types/tools.ts`: tool input/output contracts.
- `types/entities.ts`: entity shapes (User, Content, WatchRecord, etc.).

Prompts
- `prompts/seed/`: initial prompt content for import.
- Live prompts reside in DB; filesystem copies serve as backup/reference.

Tests
- Co‑locate feature tests under `features/*/__tests__/` and API route tests under `app/api/*/__tests__/`.

Size & Granularity Rules
- Keep files focused: prefer 100–200 lines per file; split above ~250 lines.
- One React component per file; one orchestrator per file; one action per file.
- Avoid “god modules”; use folders to group small files with README.md explaining the slice.

## Code Organization & Style
General
- TypeScript strict mode; no `any` (use generics/unknown + safe parsing).
- Prefer Zod schemas for tool/action inputs and to validate external payloads.
- Avoid deep re‑exports; import from the module that owns the logic.
- Side‑effect‑free modules; pure functions where possible.

React/Next.js
- Presentational vs. container: UI components in `components/`; feature containers/orchestrators in `features/*`.
- Hooks: `useX` naming; keep hooks <100 lines; split responsibilities.
- Server/client boundaries explicit via "use client" and API routes.
- Optimistic UI: rely on Instant hooks first; reconcile via events.

Actions/Tools
- One action per file with clear input/output types and idempotency key strategy.
- Tools are thin shims that resolve to actions through the Action Router.
- Compose compound actions via ActionPlan objects; preview before execution.

Styling & Format
- Prettier formatting; ESLint with `no-explicit-any`, import ordering, and React best‑practices.
- Naming: PascalCase for components; camelCase for functions/variables; kebab‑case for files except Next.js special files.

Testing
- Prefer integration tests for flows (capture/search/palette) and unit tests for actions.
- Use small fixtures; mock external APIs at the edge (tmdb client).

Error Handling
- Return typed error objects from actions; surface friendly messages in UI.
- Avoid throwing across boundaries; handle in the router layer.
## Phased Delivery (Expanded)

Phase 1 — Foundation (MVP)
- Data: establish core entities (User, Content, WatchRecord, Event, Prompt, Action, ExternalSource minimal).
- Flows: Smart Capture v1 (single‑pass with minimal follow‑ups), Smart Search v1 (title + filters), basic recommendations (rule‑based).
- UI: chat with tool part rendering; content cards; ratings; command palette skeleton.
- InstantDB: optimistic updates out of the box via hooks; reconcile on commit.
- Integrations: TMDB read; no scheduled background jobs.
- Acceptance: user can add watches via NL, search known items, see contextually reasonable suggestions.

Phase 2 — Intelligence Layer
- Data: ContextSnapshot (write on demand only), Recommendation (on demand), PromptRun (lightweight), Action Registry maturation (front/back separation).
- Flows: multi‑step tool chains with interactive follow‑ups; context‑aware suggestions; command palette can propose compound actions (preview + confirm);
  no scheduled background jobs yet.
- UI: dynamic surveys, inline suggestions, richer command palette with context filtering and compound plan previews.
- Integrations: streaming availability (on demand).
- Acceptance: conversational capture with branching; actionable suggestions driven by recent behavior; compound actions executed via Action Router.

Phase 3 — Delight & Visuals
- Data: List/Collection; Review/Reaction; richer Recommendation rationales.
- Flows: social sharing (optional private by default); improved search/ranking.
- UI: “Oracle” presence, “Taste Constellation” visualization, vibe selector.
- Acceptance: users perceive the system as adaptive and anticipatory; visual insights add clear value.

Phase 4 — Background & Ecosystem
- Data: Tool registry refinements, plugin hooks metadata; background artifacts (ContextSnapshot cadence).
- Flows: long‑running background tasks (Taste Over Time summarization, indices, season/availability monitoring), notifications scheduling; third‑party integrations (import/export), household multi‑user modes.
- Acceptance: background compute enhances insights without degrading UX; ecosystem integrations work within the same Action Router and registry model.

## Risks & Mitigations
- Hallucinated writes: require tool preconditions and client confirmations for ambiguous saves.
- External API instability: cache snapshots, timeouts, retries, fallback content.
- Cost overruns: bound steps, summarize context, prefer deterministic tools.
- Data quality drift: periodic taste calibrations and user correction workflows.

## Operational Playbooks (Concise)
- Prompt change: create new version → quick internal test → activate → roll back if outputs regress.
- Tool failure: degrade to informative UI → retry or requeue if background → notify user if action impact.
- Schema evolution: additive first; backfill via admin job; track migrations in release notes.

## Development Approach
- Start simple, ship small end‑to‑end loops, and test with internal users frequently.
- Prefer deterministic, tool‑addressable actions; introduce compound plans gradually.
- Add background compute and heavier systems only after core loops feel delightful and reliable.

## Shared Contract Summary
- AI is the primary interface: all user‑facing workflows must be tool‑addressable and routable through the Action Router.
- Data must be richly structured yet resilient to ambiguity: Smart Capture normalizes and validates.
- Context is a first‑class signal: Events and (later) ContextSnapshots fuel suggestions and search.
- Prompts and actions are live‑editable: registries + versioning enable rapid iteration with in‑app editing.
- MVP stance: prioritize account scoping and shipping; revisit privacy/observability before any external release.
