# dsh-av-suite Technical Instructions

Developer and operator reference covering architecture, contracts, configuration tables, boundaries, and verification. See [README.en.md](README.en.md) for the user-facing guide.

## 1. Package Layout

```text
dsh-av-suite/
  package.json                    # Suite bundle manifest (dsh.bundle)
  cordis.patch.yml                # Inserts bare-package rows: media-models & av-transcribe
  packages/
    dsh-media-models/             # Host + Client capability layer (embedded in workbench settings)
      index.js                    # Registers ctx.mediaModels, tools, settings auto:false, test route
      client.js                   # Lazy-CJS Web Client: registers only the embedded ASR settings panel into the workbench child slot (no sidebar entry)
      lib/
        errors.js                 # MediaModelsError, redaction, Retry-After parsing
        config.js                 # Pure validators & snapshots (zero external deps)
        schema.js                 # schemastery Config schema
        credentials.js            # Safe ctx.credentials wrapper
        adapters/asr-openai.js    # OpenAI-compatible /audio/transcriptions + /models & silent WAV probe
        service.js                # Pure createMediaModelsCore
        tools.js                  # media_model_list / media_asr_transcribe
        routes.js                 # POST /api/dsh-media-models/test-connection
    dsh-av-transcribe/            # Host + Client orchestrator & single-sidebar human proofreading workbench
      index.js                    # inject: tools, jobs, llm, mediaModels (optional inject connection for routes)
      client.js                   # Lazy-CJS Web Client (single sidebar "Transcripts" entry + review/diff/edit/confirm UI + model settings dialog)
      lib/
        config.js                 # Pure static validators & snapshots (zero external deps)
        schema.js                 # schemastery Config schema
        time.js                   # Timezone-aware ISO timestamps & YYYYMMDD-HHMMSS-<4hex> IDs
        fs-utils.js               # Atomic writes, disk checks, dual locks & stale-lock recovery
        wav.js                    # Pure PCM16 WAV parser, silence chunker, resplitter (zero ffprobe)
        ffmpeg.js                 # ffmpeg encoder checks, extraction, chunk encoding
        draft-import.js           # SRT/WebVTT/LRC/timestamped-text & plain draft parser
        lexicon.js                # Persistent calibration lexicon & glossary (active / candidate)
        merge.js                  # Tag/control cleaning, anchor overlap merge, token diff
        timeline.js               # Sentence timeline (ASR/subtitle timestamps → WAV silence fallback)
        text-guard.js             # Proofread risk guards, strict format equality guard, diff builder
        llm-runner.js             # Tool-free ctx.llm.stream runner with task-level sticky model
        state.js                  # Task layout, safe taskId validation, history listing & task.json summarization
        orchestrator.js           # Full pipeline, human draft save, confirmation gate, audio info, async format, resume
        routes.js                 # /api/dsh-av-transcribe/* authenticated routes (incl. HTTP Range 206 audio streaming)
        tools.js                  # av_transcribe / av_status
```

### 1.1 Web UI composition

- Sidebar: only `dsh-av-transcribe` registers `sidebar.panellist` (`id: dsh-av-transcribe`, `order: 46`); `dsh-media-models` no longer registers any sidebar entry.
- Main: the `dsh-av-transcribe` `main` entry declares the child slot `av-transcribe.settings.asr` (`single` / `root`), rendered via `renderSlot()` inside the **Speech Recognition** tab of the ⚙ Model Settings dialog.
- Embedded panel: `dsh-media-models/client.js` injects the `av-transcribe.settings.asr` slot and registers its panel there, receiving the `{ embedded: true }` owner prop to adjust layout. Without the workbench loaded, the panel is not shown.
- Model settings dialog: two tabs — **Text Models** (`av-transcribe` namespace: default LLM + cross-provider candidates) and **Speech Recognition** (`media-models` namespace: ASR profiles, default, write-only keys, connection tests). The namespaces stay separate to avoid config migration.
- Speech Recognition uses a two-level layout: the first level is a provider list (grouped by `adapter + baseURL + credentialRef`, showing the provider name, model count, key status and default model); **Edit Provider** opens the second-level editor for the editable `providerName`, Base URL, credential/key and model list (enable, default, per-model limits). `providerName` is stored on each profile in the group; when blank the Base URL host is shown. The editor previews the resolved `POST <baseURL>/audio/transcriptions` and `GET <baseURL>/models`.

## 2. `ctx.mediaModels` Service Contract (`apiVersion: 1`)

- `list(kind?)`: Returns `MediaModelProfileView[]` (never includes secrets; includes optional `credentialRef` and `credentialConfigured`).
- `get(profileId)`: Returns one profile view or `undefined`.
- `transcribe({ profileId, audioPath, language?, prompt?, signal?, timeoutMs? })`: Requires explicit `profileId`; performs exactly one HTTP request with no retries or fallback.
- `testConnection({ profileId? | baseURL, model, adapter, credentialRef, mode?: 'models' | 'transcribe' })`: Safe connectivity check; never accepts or returns raw secrets.

### `MediaModelsError` Matrix

| Condition | `code` | `category` | `retryable` |
| --- | --- | --- | --- |
| Unknown profile / no default / unknown adapter | `media/profile-not-found` | `config` | `false` |
| Disabled profile | `media/profile-disabled` | `config` | `false` |
| Declared `credentialRef` missing value | `media/credential-missing` | `config` | `false` |
| Unimplemented `kind` | `media/unsupported-kind` | `config` | `false` |
| Relative path / URL / empty / non-regular file / non-HTTP(S) URL | `media/invalid-input` | `invalid_request` | `false` |
| Exceeds `limits.maxBytes` / HTTP 413 / oversized text | `media/request-failed` | `payload_too_large` | `false` |
| HTTP 401 / 403 | `media/request-failed` | `auth` | `false` |
| HTTP 429 (propagates `retryAfterMs`) | `media/request-failed` | `rate_limit` | `true` |
| HTTP 5xx / transient network error | `media/request-failed` | `transient` | `true` |
| Timeout | `media/request-failed` | `timeout` | `true` |
| Caller abort | `media/request-failed` | `aborted` | `false` |
| HTTP 400 / 415 / unsupported format or model | `media/request-failed` | `invalid_request` | `false` |
| Empty transcript / malformed JSON / missing `text` | `media/response-invalid` | `invalid_response` | `false` |

## 3. Configuration Reference

### `dsh-media-models` (row id `media-models`)

| Field | Default | Description |
| --- | --- | --- |
| `profiles` | `[]` | Array of ASR profiles (`id`, `kind`, `label`, `providerName`, `adapter`, `baseURL`, `model`, `credentialRef`, `enabled`, `limits`) |
| `defaults.asr` | `""` | Default ASR profile ID used when `media_asr_transcribe` omits `profile` |

- `baseURL` accepts `http:` and `https:` only (disallows embedded userinfo and `#fragment`). Localhost/loopback/LAN HTTP endpoints are explicitly supported with an empty `credentialRef`.
- **Base URL join rule**: `validateBaseURL()` strips trailing slashes; transcription is always `POST <normalized>/audio/transcriptions`, the connection test is `GET <normalized>/models`, and the audio probe uses the transcription path. This works only with OpenAI-compatible endpoints whose Base URL includes the version prefix (e.g. `.../v1`). Vendors with non-standard paths or private protocols (Azure OpenAI, Deepgram, etc.) need a compatibility gateway. `providerName` is display-only and does not affect requests.
- The client UI uses `ctx.remote.settings.replace(ns, payload, expectedRevision)` and `ctx.remote.credentials.describe/set/unset`; `client.js` only registers the embedded workbench child slot and has no standalone sidebar page.

### `dsh-av-transcribe` (row id `av-transcribe`)

| Field | Default | Description |
| --- | --- | --- |
| `outputRoot` | `""` | Required absolute path checked during preflight |
| `ffmpegPath` | `"ffmpeg"` | Executable name or absolute path to `ffmpeg` |
| `ffmpegThreads` | `2` | Passed to `ffmpeg -threads` |
| `minFreeDiskBytes` | `2147483648` | Minimum free disk space on the output filesystem (default 2 GiB) |
| `timeZone` | `"Asia/Shanghai"` | IANA time zone for task IDs and `createdAt` |
| `asr.targetChunkSeconds` | `480` | Target chunk duration in seconds |
| `asr.overlapSeconds` | `10` | Overlap between adjacent chunks in seconds |
| `asr.uploadFormat` | `"flac"` | Upload encoding (`flac`/`mp3`/`opus`/`wav`), decoupled from WAV master |
| `asr.keepUploadChunks` | `false` | Whether to retain temporary upload chunks after completion |
| `proofread.enabled` | `false` | Enable machine proofreading (`provider` + `models[]`) |
| `format.enabled` | `false` | Enable post-confirmation formatting (`provider` + `models[]`) |
| `proofread.followDefault` / `format.followDefault` | `false` | When `true`, prepends DSH `agentDefaultModel.currentSelection()` as the first candidate |
| `proofread.candidates` / `format.candidates` | `[]` | Ordered cross-provider fallback chain `[{ provider, model }]` (backward-compatible with legacy `provider` + `models[]`; 401/403 skips only the failing provider, 402/429/5xx falls back immediately) |
| `maxConcurrentTasks` | `1` | Fixed to `1` in v1 |

## 4. Locking, Jobs, and Confirmation

- Global runner lock: `<outputRoot>/.runner.lock`
- Task directory lock: `<outputRoot>/<taskId>/.task.lock`
- Both record `{ pid, token, taskId, jobId, startedAt, heartbeatAt }` with heartbeat renewal and safe stale-lock recovery when the PID is dead or heartbeat expires.
- Jobs are started via `ctx.jobs.start` **without `owner`** (unowned mode) so long tasks outlive the originating session; disk `task.json` and `av_status` are the source of truth.
- Confirmation is performed exclusively through the **Transcripts** workbench (no slash command and no LLM confirm tool): verifies task artifact integrity (missing source media only adds a warning), supports saving `proofread/human.txt` (with inline token-level Human Edit Diff against both AI draft and primary ASR), records `sourceKind: 'human_edited' | 'llm_draft' | 'rule_fallback_draft' | 'raw_asr'`, backs up `transcript.txt` into `history/`, atomically replaces `transcript.txt`, starts an async unowned `av_format` job, and returns immediately.
- Workbench routes (all registered via `ctx.connection.fetch.register()`, owner-authenticated same-origin):
  - `GET /api/dsh-av-transcribe/tasks` — task list with summary flags (`needs_review`, `confirmed`, `has_audio`, etc.)
  - `GET /api/dsh-av-transcribe/task?taskId=...` — task detail, texts, reports, token-level diffs, sentence `timeline`, and history
  - `GET /api/dsh-av-transcribe/llm-options?refresh=1` — registered LLM providers/models (30s cache, 4s per-provider timeout isolation, zero secrets/probes) plus live config & default selection
  - `GET /api/dsh-av-transcribe/asr-options` — sanitized `ctx.mediaModels.list('asr')` profiles for the Workbench New Task modal
  - `GET /api/dsh-av-transcribe/proofread-diff?taskId=...&base=...&target=...` — token-level A/B diff between any two versions (`primary` / `current` / `human` / `archiveId`) with symlink/traversal guards
  - `GET|HEAD /api/dsh-av-transcribe/audio?taskId=...` — archived `audio.wav` streaming (RFC 7233 `Range` / `206` / `416`)
  - `POST /api/dsh-av-transcribe/start` — launch a new transcription task from the workbench (supports per-task `proofreadOverride`)
  - `POST /api/dsh-av-transcribe/import-draft` — import an existing transcript or timestamped subtitle (zero ASR cost, optional local audio & proofreading)
  - `POST /api/dsh-av-transcribe/upload-audio` — stream-upload audio/video (up to 512 MB) for an imported draft task
  - `POST /api/dsh-av-transcribe/probe-subtitles` — zero-`ffprobe` detection of embedded subtitle tracks (text vs bitmap)
  - `POST /api/dsh-av-transcribe/extract-subtitle` — extract a selected text subtitle track to SRT
  - `POST /api/dsh-av-transcribe/draft` — save human-edited draft `proofread/human.txt` (`409` if already confirmed)
  - `POST /api/dsh-av-transcribe/reproofread` — re-run AI proofreading from cached `asr/primary.txt` (zero ASR cost; archives previous draft into `history/`; never overwrites `human.txt`)
  - `POST /api/dsh-av-transcribe/confirm` — confirm finalization (`human` / `draft` / `raw`, inline `editedText`, and optional `formatOverride` incl. `{ mode: 'skip' }`)
  - `POST /api/dsh-av-transcribe/reopen` — unlock a confirmed task for further editing (backs up `transcript.txt` / `transcript.md` + metadata to `history/`, seeds `proofread/human.txt`, and returns to `needs_review`)
  - `POST /api/dsh-av-transcribe/retry-format` — retry or force re-run async Markdown formatting on a confirmed task (`llmOverride`, `force: true`)
  - `POST /api/dsh-av-transcribe/resume` — resume a failed/cancelled task
  - `POST /api/dsh-av-transcribe/rename` — update `displayTitle` only without touching source media (per-task lock)
  - `POST /api/dsh-av-transcribe/delete` — safely delete a task directory (`lstat` + `realpath` containment; preserves source media & shared lexicon)
  - `GET /api/dsh-av-transcribe/lexicon` & `POST /lexicon/{upsert,status,delete,import}` — calibration lexicon & glossary endpoints

## 5. Publishing Notes

- `dsh-av-suite/package.json` uses `file:./packages/...` for self-contained local or git-based installation. When publishing the three packages separately to npm, publish `dsh-media-models` and `dsh-av-transcribe` first and replace those dependencies with semver ranges.
- `dsh-media-models/client.js` ships directly in DSH's `window.__ModuleLoader__.load` lazy-CJS format with no build step required.
- Since v0.5.0 `dsh-media-models` has no standalone sidebar/main page; installing it alone only provides Host capabilities (`ctx.mediaModels`, tools, test route), and its settings UI is available only inside the `dsh-av-transcribe` workbench. Install `dsh-av-suite` for normal use.

## 6. Verification Commands

```bash
npm test
node --check packages/dsh-media-models/client.js
node --check packages/dsh-media-models/index.js
node --check packages/dsh-av-transcribe/client.js
node --check packages/dsh-av-transcribe/index.js
```
