# Changelog

All notable changes to `dsh-av-suite` (`dsh-media-models` + `dsh-av-transcribe`) are documented here.

Version scheme (SemVer, pre-1.0 independent package versions):
- `dsh-av-suite` tracks the latest suite release milestone.
- `dsh-media-models` and `dsh-av-transcribe` bump independently according to their own changes.

## `dsh-av-suite` 0.8.9 / `dsh-av-transcribe` 0.7.9 / `dsh-media-models` 0.4.3 (2026-12-31)
- **Fixed Mobile Overflow on Cards, Error Banners, and Inline Model Selects (`client.js`)**:
  - Added `width: 100%; max-width: 100%; min-width: 0; overflow-wrap: anywhere` on `.avw-banner` and `.avw-card` (plus `> * { min-width: 0; max-width: 100% }` and `word-break: break-word` on banners) so long format/proofread error messages wrap cleanly inside their borders.
  - Added `min-width: 0` / `text-overflow: ellipsis` to `.avw-select` and `min-width: 0; max-width: 100%` to `.avw-inline-ctrl`; on `<= 768px`, forced `.avw-card .avw-select` and `.avw-banner .avw-select` to `width: 100%; max-width: 100%; min-width: 0` and `.avw-card .avw-inline-ctrl` / `.avw-banner .avw-inline-ctrl` to full-width flex wrapping, preventing long model names from pushing dropdowns past card/banner right borders.
- **Tests**: Added regression test in `client-slots.test.mjs` verifying banner/card wrapping and bounded mobile selects (`59/59` passing).

## `dsh-av-suite` 0.8.8 / `dsh-av-transcribe` 0.7.8 / `dsh-media-models` 0.4.3 (2026-12-31)
- **Fixed Mobile Lyric-Follow Duplicate Button & Confirm Box Overflow (`client.js`)**:
  - Removed the redundant centered **回当前句** pill rendered inside the mobile transcript follow pane (keeping the one inside the compact mobile audio player bar).
  - Fixed `.avw-confirm-box` overflowing past the right edge of mobile viewports by adding `.avw-confirm-info` (`min-width: 0; overflow-wrap: anywhere`), `.avw-confirm-actions` (`flex-wrap: wrap; min-width: 0; max-width: 100%`), full-width `.avw-select` stacking, and a 2-column `.avw-confirm-btns` grid on `<= 768px` (plus `width/max-width: 100%` on `.avw-footer`). Previously, the un-wrapped actions row pushed **取消** and **确认执行定稿** off-screen, making the bottom **确认定稿** button appear unresponsive once the box was opened.
  - Changed the mobile bottom **确认定稿** button to toggle the `editor` confirm panel cleanly (`prev === 'editor' ? null : 'editor'`).
- **Tests**: Added regression test in `client-slots.test.mjs` verifying a single `follow.backShort` trigger and responsive confirm box classes (`58/58` passing).

## `dsh-av-suite` 0.8.7 / `dsh-av-transcribe` 0.7.7 / `dsh-media-models` 0.4.3 (2026-12-31)
- **ASR Repetition Loop Detection & Automatic Resplit (`lib/text-guard.js`, `lib/orchestrator.js`)**:
  - Added `detectAsrRepetition(text, durationSec)` to detect severe autoregressive repetition loops (high-frequency 12-char n-gram loops and abnormal high-CPS repetition) without false-positiving normal spoken catchphrases.
  - In `processChunkTrack()`, detected loops automatically trigger dynamic binary resplitting (`planResplitChunk` / `childrenByParent`, up to `maxResplitDepth` and `chunk.durationSec >= 90`) without persisting the corrupted parent checkpoint. If the minimum split still repeats, the chunk is kept with `repetitionWarning`, recorded in `asr/report.json`, and surfaced in `task.warnings`.
- **Proofread Unit Progress Persistence (`lib/orchestrator.js`)**:
  - Persists `task.proofread.progress = { completed, total, currentUnit }` before and after each proofreading unit so long-running tasks expose real-time progress via `task.json` and `av_status`.
- **Tests**: Added unit test coverage for `detectAsrRepetition` (`57/57` passing).

## `dsh-av-suite` 0.8.6 / `dsh-av-transcribe` 0.7.6 / `dsh-media-models` 0.4.3 (2026-12-31)
- **Fixed Per-Request LLM Timeout Being Misclassified as Task Cancellation (`lib/llm-runner.js`)**:
  - During a real 2-hour (`02:00:54`) live transcription test, a 180s per-request `AbortSignal.timeout()` caused `ctx.llm.stream()` to report `finish { reason: 'aborted' }`. Because `finishReason === 'aborted'` was checked *before* `timeoutSignal?.aborted` (and `for await` had no `try/catch`), `callStreamOnce` threw `AbortError` instead of retryable `TIMEOUT`, causing the orchestrator to cancel the entire task (`phase: 'cancelled'`, `lastError: null`).
  - Checked `timeoutSignal?.aborted && !signal?.aborted` before `finishReason === 'aborted'`, wrapped `for await` in `try/catch` to map timeout-triggered aborts to `err.code = 'TIMEOUT'`, added optional `requestTimeoutMs` passthrough on `createStickyLlmRunner`, and fixed the redundant timer bug in `defaultSleep` (`onAbort` previously cleared the wrong timer handle).
- **Tests**: Added regression test verifying both `finish { reason: 'aborted' }` and thrown `AbortError` timeout paths retry as `TIMEOUT` (`56/56` passing).

## `dsh-av-suite` 0.8.5 / `dsh-av-transcribe` 0.7.5 / `dsh-media-models` 0.4.3 (2026-12-31)
- **`dsh-media-models` 0.4.3 (Batch 2 & 3)**:
  - `validateBaseURL` now rejects query strings (`?api_key=...`) and embedded control characters (`\r\n\t`) and stops echoing raw invalid input.
  - `validateProfile` tightened boolean/number coercion; `describeCredentialSafe` distinguishes invalid `credentialRef` (`configured: false`) from empty unauthenticated ref (`configured: true`).
  - Oversized `apiKey` (>4096 chars) returns HTTP `400` instead of being silently dropped; `testOpenAiAsrConnection` guards invalid `timeoutMs`, sets `redirect: 'manual'`, bounds response body reads, and cancels unused `404/405/501` bodies; `normalizeSegments` rejects `start < 0` and non-numeric `null`/`""`/`false` coercions.
  - `service.js` validates non-empty `profile.model` on degraded snapshots and uses `media/invalid-input` for unsupported adapters.
  - `client.js`: added `loadSeqRef` concurrency guard, merged batched `credentials.describe` updates without wiping healthy entries, tracked `row.isExisting` so typing an existing ID on a newly added model row no longer locks the input, and added `AbortController` + `testSeqRef` cancellation to `handleTestDraft`.
  - Updated outdated sidebar comments in `index.js` and `lib/routes.js`.
- **`dsh-av-transcribe` 0.7.5 (Batch 2 & 3)**:
  - **Core libs**: Added per-request timeout (`180s`) and broadened `model` 403 matching in `llm-runner.js` (plus abort-listener cleanup in `defaultSleep`); aligned `config.js` bounds with `schema.js`, added `retryBaseDelayMs`/`retryMaxDelayMs` validation, safe empty-string numeric fallback, and JSON-encoded candidate keys; restricted `parseLrc` to leading timestamps and stripped enhanced inline `<mm:ss.xx>` tags; hardened `text-guard.js` (`lastIndexOf` marker, ASCII word-boundary negation checks, `%`/currency symbol guard in `guardFormatOutput`, `splitTextUnits` `maxChars` clamp); fixed `merge.js` fuzzy-anchor space guard and code-point iteration; clamped `timeline.js` segments to monotonic non-inverted bounds rounded to 3 decimals; normalized `lexicon.js` write-lock paths with cleanup and preserved existing `wrong` lists when editing by `id`; anchored `ffmpeg.js` encoder regex, rejected `-` leading `sourcePath`, wrote `audio.wav` atomically via temp file + `rename`, and rejected unknown `uploadFormat`; removed dead `listProofreadVersions` and clamped `limit <= 0` in `state.js`.
  - **Orchestrator & Routes**: Restored `task.phase` on `AbortError` across `runFormatStage`/`reproofread`/`importDraft`; added `isLockFileLive` check before `startOrResume`; cleared stale `proofread/suspects.json` when proofreading is skipped or has no candidates; checked non-empty transcript when confirming from disk and added random suffix to backup stamps; fixed `importDraft` `checkDirWritable` error handling; checked `'wav'` encoder (instead of `uploadFormat`) when importing/attaching audio; rejected invalid `until`/`streamIndex`/`defaultStatus` with HTTP `400`.
  - **Workbench Client**: Fixed `activeSentIdx` gap jumping, stopped auto-scroll while editing even during playback, guarded `Escape`/`onBlur` sentence edit race and preserved leading whitespace, updated `editorBase` on source reload, synced `playbackRate` on task switch & `onDurationChange`, used functional `setTasks` on delete and cleared pending prompts after save/delete, disabled empty-editor confirm, stopped `loadSettingsDoc` failure from sticking on Loading, wrapped Rename/Delete headers in `.avw-modal-head-top`, added `timing.none`, fixed undefined `--dsw-alias-state-error-label`, added `lexiconReqIdRef`, added visible `<label>`s to the calibration lexicon form, added `role="dialog"` to Settings/New Task modals, and removed dead CSS rules (`.avw-meta-line`, `.avw-audio-mobile-controls`) and shadowed `togglePlay`.
- **Docs & Tests**: Synced `README.md`, `README.en.md`, `Instructions.md`, and `Instructions.en.md` through `v0.8.5` (covering imported drafts, embedded subtitle probe/extract/backup, task rename/safe delete, single-ASR suspects & calibration lexicon, and removal of `asr.compareRequired`). Added Batch 2 & 3 regression tests (`55/55` passing).

## `dsh-av-suite` 0.8.4 / `dsh-av-transcribe` 0.7.4 / `dsh-media-models` 0.4.2 (2026-12-31)
- **Security & Credential Hardening (`dsh-media-models` 0.4.2)**:
  - Blocked draft `test-connection` from sending saved credentials to unsaved or different-origin Base URLs (saved credential reuse now requires an existing profile binding with the exact same origin; the provider editor now passes `profileId` when testing an unchanged saved provider).
  - Hardened `media_asr_transcribe` to enforce an audio extension whitelist on both input and `realpath`-resolved target paths and added a 300s default timeout; switched `readAudioBytes` to handle-based bounded streaming reads to eliminate `stat` → `readFile` TOCTOU.
  - Fixed `extractSafeErrorMessage` to redact secrets *before* clipping to 300 characters so secrets crossing the truncation boundary cannot leak a prefix; extended `redactSecret` to fully redact non-Bearer `Authorization` schemes (`Basic`, `Token`, `ApiKey`, `Digest`).
  - Added a 64 KiB streaming/checked JSON body limit (`413`) to `POST /api/dsh-media-models/test-connection`.
- **Stability, Locks & State Machine Integrity (`dsh-av-transcribe` 0.7.4)**:
  - **Routes (`lib/routes.js`)**: Attached persistent `ws.on('error')` handler on `POST /upload-audio`, ensured `reader.cancel()` + waiting for stream `close` before temp file removal, removed the redundant `mkdir` that could resurrect deleted task directories, converted `readJsonBody` to bounded streaming reads, and mapped `AV_AUDIO_INVALID` (`400`) and `AV_MEDIA_SERVICE_INCOMPATIBLE` (`503`).
  - **Locks (`lib/fs-utils.js`)**: Published exclusive locks atomically via sibling temp file + hard link (`link()`) to eliminate the 0-byte live-lock window; raised `AV_LOCK_BUSY` when 3 attempts fail instead of silently returning a fake lock handle; serialized heartbeat writes with token ownership checks and `release()`; added `createDir: false`, `acquireTaskLockOnly()`, and `isLockFileLive()`.
  - **Core Libs**: Prevented `loadLexicon` from swallowing parse/I/O errors (only `ENOENT` returns empty) so corrupt reads never silently wipe entries; hardened `ffmpeg.js` with pre-spawn abort check, bounded `StringDecoder` buffers, default timeout, `SIGKILL` escalation, and `-protocol_whitelist file,pipe`; validated `channels`/`sampleRate`/`blockAlign` in `parseWavHeader`, made `sliceWavChunk` stream in 1 MiB chunks, and kept `detectSpeechPauses` frame-aligned on short reads; fixed WebVTT `<v>` speaker regex ReDoS (`[^.>\s]+`).
  - **Orchestrator (`lib/orchestrator.js`)**: Prevented `runFormatStage` from clobbering unlocked tasks on `AV_NOT_CONFIRMED`; blocked `startOrResume` from resuming `imported` draft tasks and preserved prior confirmed `transcript.txt` on reopened tasks; added in-lock null & status checks to `retryFormat`/`reproofread` `skip` branches; moved lightweight single-task operations (`saveHumanDraft`, `confirmTask`, `reopenForEdit`, `attachUploadedAudio`, `skip` overrides) to per-task locks so unrelated tasks never block on `.runner.lock`; disabled heartbeat during `deleteTask` and added in-flight dedup + existence check for `pauses.json` caching; normalized `importDraft` `lastError` to a string.
- **Workbench Client (`client.js`)**:
  - Added request-sequence (`detailReqIdRef`) and `selectedIdRef` guards to `loadDetail` and initial auto-select to eliminate cross-task overwrite races.
  - Preserved view tabs, playback time/offset, and local sentence edits across active-task polling (`isPoll: true`) and removed `detail` from the polling `useEffect` deps.
  - Fixed 3 missing i18n keys (`action.edit`, `action.delete`, and `label.noDiff` → `empty.noDiff`), stopped `errorMsg` from replacing the whole view when a task is already loaded (added retry/close + mobile back buttons on error/empty states), allowed `.avw-tabs` to scroll without clipping copy/diff controls while keeping `.avw-modal-tabs` pinned (`flex: 0 0 auto`), normalized `task.last_error` defensively before rendering, excluded text-only imported drafts from the missing-source warning, and added `resuming` debounce state to `handleResume`.
- **Tests**: Added Batch 1 regression tests across `media-models.test.mjs`, `av-transcribe.test.mjs`, and `client-slots.test.mjs`.

## `dsh-av-suite` 0.8.3 / `dsh-av-transcribe` 0.7.3 / `dsh-media-models` 0.4.1 (2026-12-31)
- **Fixed Task List Right-Edge Clipping & Mobile Width Overflow**: Switching `.avw-task-item` from `<button>` to `<div>` in `v0.8.2` changed its browser default from `border-box` to `content-box`, causing `width: 100%` plus horizontal padding/borders to overflow by 22px (desktop) / 26px (mobile) and clip status badges, durations, and action icons. Added scoped `box-sizing: border-box` under `.avw-root`, `min-width: 0` / `max-width: 100%` / `overflow-x: hidden` guards on `.avw-shell`, `.avw-sidebar`, `.avw-task-list`, and `.avw-task-item`, `flex: 1 1 auto; min-width: 0` on `.avw-task-name`, and `flex-shrink: 0` on `.avw-badge`.
- **Tests**: Added CSS regression check in `client-slots.test.mjs` verifying `border-box` sizing and overflow/shrink guards.

## `dsh-av-suite` 0.8.2 / `dsh-av-transcribe` 0.7.2 / `dsh-media-models` 0.4.1 (2026-12-31)
- **Task Rename (`POST /api/dsh-av-transcribe/rename`)**: Added `renameTask()` in `lib/orchestrator.js` (per-task `.task.lock` only, so renaming an idle task is never blocked by another running transcription) to update `displayTitle` in `task.json` without touching the original media file on disk. Supports `reset: true` to restore the original filename, strips control characters/newlines, clamps to 120 chars, and exposes `orig_filename` in list/detail responses.
- **Safe Task Delete (`POST /api/dsh-av-transcribe/delete`)**: Added `deleteTask()` in `lib/orchestrator.js` with `resolveSafeTaskDir()`, `lstat` symlink/non-directory rejection, `realpath` containment under `outputRoot`, active in-process job check, and per-task `.task.lock` check (returns HTTP `409` while running). Removes only the task directory (`<outputRoot>/<taskId>/`), never the original source audio/video file or shared `lexicon.json`.
- **Workbench UI**: Converted `.avw-task-item` from `<button>` to `<div role="button">` (avoiding nested buttons) and added compact **Rename (`重命名`)** and **Delete (`删除任务`)** actions in each task row (hover/selected/focus-within on desktop, always visible on mobile), the detail header (desktop), and the mobile **More** panel. Added confirmation dialogs clarifying that the original media file on disk is kept intact; deleting the currently selected task clears editor state and selects the next task cleanly.
- **Tests**: Added unit/route tests for rename, reset, active-lock `409`, traversal/symlink rejection, safe delete preserving original source media, `404` on missing task, and UI wiring assertions.

## `dsh-av-suite` 0.8.1 / `dsh-av-transcribe` 0.7.1 / `dsh-media-models` 0.4.1 (2026-12-30)
- **Embedded Subtitle Detection & Extraction (Zero `ffprobe`)**: Added `parseSubtitleStreamsFromStderr()`, `probeTextSubtitleTracks()`, and `extractSubtitleToSrt()` in `lib/ffmpeg.js` using `ffmpeg -i` (never calls `ffprobe`). Text codecs (`subrip`/`srt`, `ass`, `ssa`, `mov_text`, `webvtt`, `tx3g`, etc.) are classified as extractable; bitmap tracks (`hdmv_pgs_subtitle`, `dvd_subtitle`, etc.) are surfaced as requiring OCR.
- **Backend Endpoints & Automatic Backup**: Added `POST /api/dsh-av-transcribe/probe-subtitles` and `POST /api/dsh-av-transcribe/extract-subtitle`. During normal video transcription (`executeTranscribePipeline`), if extractable text subtitles are present, the default/first track is now automatically backed up to `asr/embedded.srt` instead of being silently discarded.
- **Workbench UI**: Added **Detect Subtitles (`检测内嵌字幕`)** in both **Transcribe Media** (with one-click **Use for Proofread (No ASR)** jump into Import Draft preserving the video path) and **Import Draft** (with **Fill into Draft**).
- **Tests**: Added stderr parser unit tests plus real `ffmpeg`-muxed MKV embedded-SRT probe/extract/backup integration tests and UI assertions.

## `dsh-av-suite` 0.8.0 / `dsh-av-transcribe` 0.7.0 / `dsh-media-models` 0.4.1 (2026-12-30)
- **Import Existing Drafts & Timestamped Subtitles**: Added a **Import Draft (`导入已有草稿`)** tab inside the **New Task** modal (pinned `.avw-modal-tabs` outside the scrollable body), allowing users to paste text or pick local `.srt`, `.vtt`, `.lrc`, `.txt`, or `.md` files directly without running ASR (zero ASR cost).
- **Subtitle Timestamp Parsing & Exact Sync (`lib/draft-import.js`)**: Automatically detects and parses SRT, WebVTT (including `NOTE`/`STYLE` skipping and `<v Speaker>` normalization), LRC (multi-tag & `[offset:]`), and timestamped plain text (`[HH:MM:SS] ...`, `MM:SS - MM:SS ...`, requiring ≥2 lines to avoid false positives). Subtitle cues are persisted into `asr/primary/chunk-0000.json` + `chunks/manifest.json` (`timingSource: 'imported_subtitle'`), immediately unlocking exact lyric-sync playback, suspect timestamp alignment, and one-click audio jump.
- **Optional Audio Linking & Streaming Upload**: Supports attaching optional audio either by host local absolute path (`audioSource`) or direct browser upload (`POST /api/dsh-av-transcribe/upload-audio`, streaming `requestBody: 'streaming'` up to 512 MB, normalized via ffmpeg into metadata-stripped 16kHz mono PCM16 `audio.wav`, temp files always cleaned up). Text-only imported drafts display a calm `未关联音频（纯文本校对模式）` notice instead of a missing-audio warning.
- **Tests**: Added comprehensive unit and integration tests for SRT/VTT/LRC/timestamped-text/plain parsing, `importDraft` (with & without audio / subtitle timeline / proofreading), `attachUploadedAudio` manifest preservation, and client import modal wiring.

## `dsh-av-suite` 0.7.1 / `dsh-av-transcribe` 0.6.1 / `dsh-media-models` 0.4.1 (2026-12-30)
- **Added "Load Raw ASR" (`载入ASR原稿`) Button in Human Proofread Editor**: Exposed the existing `handleLoadSource('primary')` action in the `.avw-editor-pane` header alongside **Load AI Draft (`载入AI校对稿`)** (disabled when the editor already matches the raw ASR text; triggers the unsaved-changes confirmation when dirty). Also tightened the Chinese label to `载入ASR原稿` / `ASR原稿`, allowed `.avw-pane-head` action buttons to wrap cleanly on narrow viewports, and kept **Load Saved Edit (`已存稿`)** available whenever a saved human draft differs from the current editor text.
- **Tests**: Added regression check in `client-slots.test.mjs` verifying the **Load Raw ASR** button and disabled guard.

## `dsh-av-suite` 0.7.0 / `dsh-av-transcribe` 0.6.0 / `dsh-media-models` 0.4.1 (2026-12-30)
- **Single-Model ASR Pipeline (Removed Dual-ASR Compare)**: Removed `compareProfile`, `compareRequired`, `compare_profile` tool parameter, `asr/compare.txt` / `asr/compare-diff.md` generation, `buildCompareDiffMd`, and `asr_compare_projected` timeline fallback. Also removed the dual-ASR tabs (`双ASR` / `对照ASR`) and New Task compare selector from the workbench UI. Historical task directories with legacy compare files/fields remain safely readable without errors.
- **Conservative AI Proofreading & Structured Review Suspects**: Tightened `PROOFREAD_SYSTEM` to focus strictly on obvious homophone typos, punctuation, and active calibration lexicon entries without rewriting style or guessing ambiguous names/numbers. Added `parseProofreadOutput()` to strip trailing `<<<AV_SUSPECTS_JSON>>>` blocks into `proofread/suspects.json` (plus `number_change` / `negation_change` guard alerts) so `proofread/draft.txt` stays clean. Added a **Suspects (`疑点`)** tab in the workbench with one-click jump-to-audio playback.
- **Calibration Lexicon & Glossary (`lib/lexicon.js`)**: Added persistent `<outputRoot>/lexicon.json` storage with `active` vs `candidate` separation. Active terms and `wrong => correct` mappings are automatically injected into ASR prompts (up to 500 chars) and per-unit proofreading prompts (prioritizing matched misrecognitions). Short replacements from AI proofreading (`llm`) and human edits (`human_diff`) are harvested into the pending candidate queue for human approval so occasional LLM mistakes never self-pollute the active lexicon. Added authenticated `/api/dsh-av-transcribe/lexicon*` endpoints and a **Calibration Lexicon (`校准词库`)** modal in the workbench (with candidate badge counter, search, add/edit/delete, bulk glossary import, approve/dismiss/approve-all/clear-pending).
- **Tests**: Updated `av-transcribe.test.mjs` and `client-slots.test.mjs` covering single-model timeline fallback, `parseProofreadOutput`, lexicon extraction/approval/import/prompt building, and removal of dual-ASR UI tabs (`40/40` passing).

## `dsh-av-suite` 0.6.1 / `dsh-av-transcribe` 0.5.1 / `dsh-media-models` 0.4.1 (2026-12-30)
- **Fixed Model Settings Tabs Collapsing on Mobile**: Moved the **Text Models / Speech Recognition** tab bar (`.avw-modal-tabs`) out of the scrollable `.avw-modal-body` directly under `.avw-modal-head`, and added `flex-shrink: 0` on `.avw-tabs`, `.avw-modal-tabs`, `.avw-modal-head`, `.avw-modal-foot`, and `.avw-settings-pane` (plus `flex: 1 1 auto; min-height: 0` on `.avw-modal-body`). Previously, `.avw-tabs` had `overflow-x: auto` without `flex-shrink: 0` inside the column-flex body, causing the tab bar to collapse to `0px` right after loading finished.
- **Fixed Text LLM Settings Layout on Mobile**: Separated the `followDefault` checkbox label from the default-model badge (`.avw-follow-default-row` / `.avw-check-label` / `.avw-model-chip`) so long `provider/model` IDs no longer crush the Chinese label into a 1-character-wide vertical column; stacked modal header subtitle full-width below the title/action row (also applied to New Task modal); refined mobile candidate rows, 2-column stage params, footer wrapping, and `16px` / tighter padding for the embedded ASR panel.
- **Tests**: Added regression checks covering pinned modal tabs (`flex-shrink: 0`) and decoupled `followDefault` label/badge layout.

## `dsh-av-suite` 0.6.0 / `dsh-media-models` 0.4.0 (2026-12-29)
- **Two-Level Speech Recognition Settings**: Reworked the embedded ASR panel into a **provider list → Edit Provider** flow. The first level shows provider cards (name, model count, enabled count, key status, default model); **Edit Provider** opens a second-level page with provider fields and the full model list. Added/removed/edited models are saved together with the provider.
- **Editable Provider Name**: Added optional `providerName` to each ASR profile (validated, max 80 chars). The provider editor pre-fills the current host when no name is set, saves the name to every model in the group, and falls back to the Base URL host when blank. `ctx.mediaModels` profile views now include `providerName` when present.
- **Visible Endpoint Preview**: The provider editor shows the exact resolved request URLs (`POST <baseURL>/audio/transcriptions` and `GET <baseURL>/models`) and explains the join rule. No change to the request paths: trailing slashes are stripped and the two fixed OpenAI-compatible paths are appended, so non-standard/private ASR protocols still require a compatibility gateway.
- **API Key Handling**: The separate key modal was folded into the provider editor: write/replace key is saved with the provider, the current key status/masked preview is shown inline, and clearing a key remains available with confirmation.
- **Tests & Docs**: Updated client tests for the two-level flow, provider name persistence and multi-model save; added `providerName` config/service validation coverage; updated Chinese/English README and Instructions.

## `dsh-av-suite` 0.5.0 / `dsh-av-transcribe` 0.5.0 / `dsh-media-models` 0.3.0 (2026-12-29)
- **Unified Sidebar & Model Settings**: Removed the standalone **Media Models** sidebar entry; the left sidebar now has only **Transcripts**. The ⚙ Model Settings dialog gained two tabs — **Text Models** (LLM defaults / fallback chain) and **Speech Recognition** (ASR profiles, default, write-only keys, connection tests).
- **Embedded ASR Settings via Child Slot**: `dsh-av-transcribe` declares child slot `av-transcribe.settings.asr` (`single` / `root`) and renders it in the settings dialog; `dsh-media-models/client.js` now registers only that embedded panel (no `sidebar.panellist` / `main` registration). The Host service `ctx.mediaModels`, tools, namespaces, and configs are unchanged, so no user config migration is needed.
- **New Task Empty State**: When no ASR profile is configured, the New Task dialog now offers a **Configure Speech Recognition** button that opens the ASR settings tab directly.
- **Tests & Docs**: Added client-slot registration tests (single sidebar entry + declared child slot) and an embedded-panel/no-sidebar assertion; updated Chinese/English README and Instructions.

## `dsh-av-suite` 0.4.9 / `dsh-av-transcribe` 0.4.9 (2026-12-29)
- **Fixed Stacked Split Reference Pane Height on Mobile (`<= 768px`) & Removed Expand/Collapse Toggle (`<= 1120px`)**:
  - Fixed a CSS specificity override where `.avw-main-scroll:not(.is-mobile-scroll) > .avw-split > .avw-pane { flex: 1 }` forced the collapsed reference pane to 50% height on mobile (only leaving a 1-line difference when toggled). Scoped that rule with `:not(.avw-ref-pane)`.
  - Removed the **展开 / 收起** (`Expand / Collapse`) toggle button and related state/styles so tabs get full header width.
  - Switched `.avw-split > .avw-ref-pane .avw-pane-body` to `box-sizing: border-box` with `line-height: 1.6`, `padding: 4px 12px`, and `height: calc(1.6em * 3 + 8px)` so it renders cleanly at **3 full lines** with internal scrolling, giving noticeably more vertical room to the **人工校对** editor below.

## `dsh-av-suite` 0.4.8 / `dsh-av-transcribe` 0.4.8 (2026-12-29)
- **Fixed Split-Mode Reference Pane Expansion (`<= 1120px`, incl. mobile & narrow desktop)**:
  - Replaced the unbounded `flex: 0 0 auto` / `min-height: 320px` stack with a bounded column flex split so hour-long transcripts never stretch the page.
  - Defaulted the top reference pane to **3 lines** (`calc(1.65em * 3 + 20px)`) with internal vertical scrolling, added an **展开 / 收起** (`Expand / Collapse`) toggle to expand it up to `46%` when comparing longer diffs, and let the bottom **人工校对** editor fill all remaining height.

## `dsh-av-suite` 0.4.7 / `dsh-av-transcribe` 0.4.7 (2026-12-29)
- **Compact Custom Mobile Player (5 Rows → 3 Rows)**: Replaced the tall native `<audio controls>` bar and separate auxiliary row on `<= 768px` viewports with a slim custom player reusing the same hidden `<audio>` element: full-width draggable progress bar + single compact row (`▶/❚❚`, `↺5`, `5↻`, `00:00 / 02:25`, `1x`, `跟随`).
- **Follow Header Collapsed on Mobile**: Removed the standalone follow control bar above the sentence list on mobile (moved `±0.5s` offset calibration and `AI改动` overlay toggle into the **`⋯` 更多** panel, with a subtle blue dot indicator on `⋯` when offset is non-zero).

## `dsh-av-suite` 0.4.6 / `dsh-av-transcribe` 0.4.6 (2026-12-29)
- **Mobile Audio Player Visibility Fix**: Fixed `<audio controls>` collapsing to `0px` height inside the column-direction mobile player by overriding `flex: 1` with `flex: 0 0 auto; height: 40px; min-height: 40px; display: block`.
- **Compact Mobile Follow Chrome**: Collapsed the verbose timeline badge and 3-line estimated-timing notice out of the main mobile view (moved into the **`⋯` 更多** panel), tightened player/mode-bar padding, and merged auto-follow + offset controls onto a single compact `34px` row so far more transcript text fits on screen.

## `dsh-av-suite` 0.4.5 / `dsh-av-transcribe` 0.4.5 (2026-12-29)
- **Mobile Responsive Workbench Mode (`<= 768px`, desktop unchanged)**:
  - Added **Master-Detail navigation** (full-screen task list ↔ full-screen detail view with `← 返回` button; preserves unsaved edits when navigating back).
  - Defaults to **Lyric Sync (`跟随`)** with pinned top header, compact 2-row audio player (full-width native `<audio>` + `-5s`/`5s` + single cycling speed button), 4-column short mode switcher (`跟随`/`编辑`/`对照`/`差异`), independent inner pane scrolling, and a minimal 2-button sticky footer (`保存草稿` / `确认定稿`).
  - Added a **`⋯` More** panel for task ID copy, workflow hint, proofread LLM override/rerun, **Confirm Raw ASR**, and resume actions.
  - Improved mobile ergonomics: touch-friendly target heights, `16px` inputs/textareas to prevent iOS auto-zoom, safe-area inset bottom padding, and bottom-sheet modals for LLM Settings & New Task.

## `dsh-av-suite` 0.4.4 / `dsh-av-transcribe` 0.4.4 (2026-12-29)
- **Editor Header Alignment**: Left-aligned the editor title (`人工校对`) with character count and unsaved badge, and kept the **载入AI校对稿** (and optional **已存稿**) button right-aligned at the opposite end on the same row.

## `dsh-av-suite` 0.4.3 / `dsh-av-transcribe` 0.4.3 (2026-12-29)
- **Editor Header & AI Draft Load Refinement**:
  - Removed the **Load into Editor** buttons from both left `主ASR` and `AI校对稿` reference panes.
  - Added **载入AI校对稿** (`Load AI Draft`) at the top-right of the editor header (disabled when the editor already matches the AI draft), renamed `人工草稿` → `人工校对`, and placed the editor title right-aligned on the same row as the action buttons.
- **Compact Chinese Tab Labels**: Removed spaces from the four left reference tabs (`AI校对稿`, `双ASR`, `AI改动`, `版本A/B`) and matching confirmed-view tabs.
- **Inline Workflow Hint**: Displayed `流程：1.听音频并校对编辑 → 2.确认定稿 → 3.异步排版规整` inline after the task ID in the top header and removed the redundant info icon.

## `dsh-av-suite` 0.4.2 / `dsh-av-transcribe` 0.4.2 (2026-12-29)
- **Re-open Confirmed Tasks for Editing**: Added `POST /api/dsh-av-transcribe/reopen`, `reopenForEdit()`, `kind: 'reopen'` history audit entries, and **Re-open to Edit** confirmation flow in the confirmed view. Backs up current `transcript.txt` / `transcript.md` into `history/`, seeds `proofread/human.txt`, preserves `previousConfirmations`, marks `format.stale = true`, and lets users re-edit, re-confirm, and re-format.
- **Reference Tab Order & Right Editor Header Cleanup**: Reordered and renamed left reference tabs to `主ASR`, `对照ASR`, `AI 校对稿`, `双 ASR`, `AI 改动`, `版本 A/B`, `人工对比`; removed redundant `AI 稿` / `主 ASR` buttons from the right editor header and added a subtle **Load into Editor** action inside the left `主ASR` / `AI 校对稿` panes when reviewing.

## `dsh-av-suite` 0.4.1 / `dsh-av-transcribe` 0.4.1 (2026-12-29)
- **Workbench UI Polish & Maximized Editor Viewport**:
  - Reworked main area into a full-height flex layout (`flex: 1; min-height: 0`) so split panes, textarea, and lyric-sync list fill the entire available viewport height instead of clipping inside an outer scroll box.
  - Removed the redundant text Play/Pause button (native `<audio controls>` already includes one), replaced seek controls with compact `-5s` / `5s` icon buttons, and moved keyboard shortcut & workflow hints into tooltips.
  - Consolidated the right header onto a single compact line (clickable task ID chip with full output path tooltip, removed duplicate Refresh button).
  - Replaced wrapped toolbar & boxed tab rows with a raised segmented view switcher and a single-row underline tab bar inside the reference pane; softened diff highlight palette and refined sidebar header so the title never wraps.

## `dsh-av-suite` 0.4.0 / `dsh-av-transcribe` 0.4.0 (2026-12-29)
- **Workbench LLM Picker & Settings Modal**: Added `GET /api/dsh-av-transcribe/llm-options` (30s cache, 4s per-provider timeout isolation, zero secrets/billable probes) and in-panel **LLM Settings** modal persisted via `ctx.remote.settings.replace()`.
- **Cross-Provider Fallback & `followDefault`**: Extended `proofread`/`format` config with `followDefault` (via `agentDefaultModel`) and ordered `candidates: [{ provider, model }]` (backward-compatible with legacy `provider + models[]`). HTTP `401/403` skips only the failing provider; `402/429/5xx` falls back immediately.
- **Inline Overrides & Reruns**: Added `POST /reproofread` (reuses cached ASR, preserves `human.txt`), `formatOverride` (incl. `{ mode: 'skip' }`) on `/confirm`, `force` re-format on `/retry-format`, and failure-banner quick switch + retry.
- **Proofread Draft Archive & A/B Diff**: Auto-archives previous `proofread/draft.txt` and metadata to `history/` on rerun, with `GET /proofread-diff` and **Version A/B** tab.
- **New Task Modal**: Added `GET /asr-options`, `POST /start`, and **+ New** dialog inside the workbench.

## `dsh-av-transcribe` 0.3.0 / `dsh-media-models` 0.2.0 (2026-12-29)
- **`dsh-media-models` 0.2.0**: Provider-grouped sidebar cards, multi-model batch add, HTTP `402` → `billing` error classification, draft connection probe with one-shot in-memory `apiKey`, DSH Result envelope unwrapping, and optional `responseFormat: 'verbose_json'` segment normalization.
- **`dsh-av-transcribe` 0.3.0**: Lyric-sync sentence follow mode (**Plan B** real `verbose_json` timestamps with HTTP `400/422` fallback & cross-track LCS projection + **Plan A** streaming WAV silence-pause detection fallback).

## `dsh-av-transcribe` 0.2.0 (2026-12-29)
- Added visual **Transcripts** human proofreading & confirmation workbench (`client.js` + authenticated `/api/dsh-av-transcribe/*` routes incl. HTTP `Range` `206`/`416` streaming).
- Removed `/av-confirm` slash command so finalization happens exclusively in the workbench.
- Added token-level Human Edit Diff (`humanVsDraft` / `humanVsPrimary`), live LLM config reload on resume/retry, DSH 0.3 structured `finish.reason` handling, emoji stripping, LCS diff alignment, and detached local job fallback.

## `dsh-av-suite` 0.1.0 / `dsh-media-models` 0.1.0 / `dsh-av-transcribe` 0.1.0 (2026-12-29)
- Initial release of `dsh-media-models` and `dsh-av-transcribe` suite bundle.
