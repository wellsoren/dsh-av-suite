# Changelog

All notable changes to `dsh-av-suite` (`dsh-media-models` + `dsh-av-transcribe`) are documented here.

Version scheme (SemVer, pre-1.0 independent package versions):
- `dsh-av-suite` tracks the latest suite release milestone.
- `dsh-media-models` and `dsh-av-transcribe` bump independently according to their own changes.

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
