# dsh-av-suite

A DeepSeek Harness (DSH) suite bundle that provides a **single-sidebar audio/video transcription workbench** with built-in speech-recognition model settings and a deterministic local transcription orchestrator.

- Version: `0.8.5` (`dsh-av-transcribe` `0.7.5` / `dsh-media-models` `0.4.3`, see [CHANGELOG.md](CHANGELOG.md))
- Verified environment: Linux (Node `v24.22.3`, DSH `0.3.0-rc.4`, `ffmpeg 9.1` static build; unit/integration tests and short-audio end-to-end run passed; 1h+ long audio and macOS/Windows not yet verified)

## Overview

Separates *which speech model you use* from *how long-running local transcription runs safely*: switch endpoints or models inside the workbench's model settings without touching orchestrator code or bouncing between two sidebar entries.

- **Before**: Hardcoded model IDs and endpoints, fragile long runs that lose progress on restart, proofreading prompts that risk overwriting raw transcripts, and two separate sidebar entries for model setup and transcription.
- **After**: One **Transcripts** sidebar entry; **⚙ Model Settings** has two tabs for **Text Models** / **Speech Recognition**, while the orchestrator runs ffmpeg extraction, silence-aware chunking, checkpoints, dual locks, proofreading guards, and human-gated confirmation.

Key capabilities:

1. **Configurable ASR profiles**: Works with any OpenAI-compatible `/audio/transcriptions` endpoint (including unauthenticated local/LAN servers) with zero hardcoded vendor model IDs.
2. **One entry, unified model settings**: The left sidebar keeps only **Transcripts**; the settings dialog has **Text Models** and **Speech Recognition** tabs. Speech Recognition uses a two-level **Provider list → Edit Provider** flow: browse providers first, then edit the provider name, Base URL, credential, key and multiple models on a detail page; credentials remain write-only via DSH `remote.credentials`.
3. **Built-in connection testing**: Free `GET /models` check plus an optional 0.5s silent-WAV `/audio/transcriptions` audio probe returning latency, HTTP status, and request ID.
4. **Deterministic long-audio pipeline**: `ffmpeg` extraction (zero `ffprobe`), silence-aware chunking, overlap anchor deduplication, dynamic resplitting, dual exclusive locks with stale-lock recovery, and unowned background jobs.
5. **Human proofreading, imports & task management**: Left-sidebar **Transcripts** panel uses a **single-ASR → conservative AI proofread (with review suspects) → human confirm** workflow, with a **New Task** dialog (**Transcribe Media** / **Import Draft** tabs for SRT/WebVTT/LRC/timestamped text with optional streaming audio upload up to 512 MB), **zero-`ffprobe` embedded subtitle detection/backup/extraction**, **LLM default & cross-provider fallback settings**, HTTP Range audio streaming (speed & hotkeys), **lyric-sync sentence follow** (real ASR/subtitle timestamps with local silence-pause fallback), **click-to-listen suspects**, a persistent **Calibration Lexicon & Glossary**, **task rename (without touching source media) & safe delete (preserving source media)**, and one-click confirm + async Markdown formatting.

## Use Cases

1. Transcribe hour-long local recordings, interviews, podcasts, or videos with resumable disk checkpoints.
2. Improve domain-specific accuracy over time with conservative AI proofreading, review suspects, and a curated calibration lexicon.
3. Connect self-hosted local or LAN Faster-Whisper / vLLM / FunASR OpenAI-compatible services without authentication.
4. Keep one audio/video transcription entry in DSH instead of parallel “Media Models” and “Transcripts” panels.

## Installation and Usage

### Install

```bash
# Local directory link-install: populate internal sub-package links first
cd /path/to/dsh-av-suite && pnpm install --ignore-scripts
dsh plugin --profile web add /path/to/dsh-av-suite
dsh --profile web --dump-config
```

The bundle contains `dsh-av-transcribe` (workbench + orchestrator) and `dsh-media-models` (speech-recognition capability layer embedded in the workbench settings; it no longer adds a sidebar entry). Installing `dsh-av-suite` is all you need.

### Quick Start (fake example values)

1. Open **Transcripts** in the DSH Web left sidebar, click **⚙ Model Settings → Speech Recognition**, and add an ASR profile (e.g. `id: local-asr`, `baseURL: http://127.0.0.1:8000/v1`, `model: whisper-1`, leave `credentialRef` blank for unauthenticated endpoints).
2. For authenticated endpoints, enter a POSIX `credentialRef` (e.g. `EXAMPLE_ASR_API_KEY`) and save your key via the write-only password field.
3. Click **Test Connection** (free `GET /models`) or **Audio Probe** (0.5s silent WAV).
4. Configure `outputRoot` (absolute path) and `asr.primaryProfile` in `av-transcribe`.
5. Use:
   - Agent tools: `media_model_list`, `media_asr_transcribe`, `av_transcribe`, `av_status`
   - Human review & model selection: click **+ New** to launch a task; use **⚙ Model Settings** to configure LLM defaults and cross-provider fallback chains under **Text Models** and ASR profiles/keys under **Speech Recognition**; override models inline when re-running AI proofread (auto-archiving previous drafts for A/B diff) or re-formatting, then click **Confirm & Format** (no slash command or LLM confirm tool)

Run local unit tests (no API keys or network required):

```bash
npm test
```

### Uninstall

```bash
dsh plugin --profile web remove dsh-av-suite
```

## Requirements and Environment

- **DSH**: `>=0.3.0-rc.4 <0.4.0` (macOS / Windows not yet verified).
- **Node.js**: `>=22.19.0 || >=24.0.0`.
- **External binary**: `ffmpeg` on `PATH` (or set via `ffmpegPath`) with encoder support for the chosen `uploadFormat` (`flac`, `libmp3lame`, `libopus`, or `pcm_s16le`). **`ffprobe` is never used.**
- **Optional LLM service**: Required only when `proofread.enabled` or `format.enabled` is true; `until=asr` skips LLM preflight checks.
- **Credentials**: Managed exclusively through DSH `ctx.credentials`. The plugin never reads credential files directly.

## Boundaries and Limitations

- **The UI is focused on audio/video transcription**: Model settings cover ASR profiles and text LLMs only. `dsh-media-models` remains as an internal ASR capability layer, not a standalone hub page, and there are no plans for a TTS/image/video model settings UI.
- **ASR protocol only in v1**: Implements OpenAI-compatible `POST <baseURL>/audio/transcriptions`. TTS, image, and video are not implemented.
- **Base URL is joined with fixed OpenAI-compatible paths**: trailing slashes are stripped, then `/audio/transcriptions` (transcription) and `/models` (connection test) are appended. The Base URL must include the version prefix (e.g. `https://api.example.com/v1`). This works only for OpenAI-compatible endpoints; vendors such as Azure OpenAI, Deepgram or other non-standard/private protocols need a compatibility gateway first.
- **Local absolute paths only**: Rejects URLs, directories, special files, and missing paths.
- **No downloading or remote subtitle fetching**: Only detects and extracts **embedded text subtitle tracks from local media files** (bitmap tracks are flagged as requiring OCR). No downloads, platform metadata, diarization, translation, or summarization.
- **Single active task**: `maxConcurrentTasks` is fixed to `1` in v1.
- **Not yet live-tested**: 1h+ real audio multi-chunk runs, overlap-merge stress testing, and live browser clicking of the new **Transcripts** workbench page.

See [Instructions.en.md](Instructions.en.md) for architecture details, configuration tables, error mapping, and verification checklists.

## Performance and Security

- Local test suite: `55/55` passing (including local `ffmpeg` extraction, FLAC encoding, workbench routes, HTTP Range 206/416, draft/subtitle import & ReDoS safety, embedded subtitle probe/extract/backup, task rename/safe delete, lock atomicity & non-resurrection, draft credential origin guards, redaction order & auth-header coverage, `verbose_json` fallback, silence-pause detection, cross-provider LLM fallback, proofread archive A/B diff, reopen confirmed task, and client race/polling/i18n/a11y/CSS regressions).
- Zero secrets stored in plugin config, logs, errors, or browser responses; the test route strictly whitelists request fields and ignores any injected raw key.
- `POST /api/dsh-media-models/test-connection` and `/api/dsh-av-transcribe/*` are registered through `ctx.connection.fetch.register()`, automatically inheriting DSH Host/Origin trust checks and owner authentication (no loopback-only hacks; works behind `--trusted-host` proxies and Desktop).
- Audio streaming validates `taskId`, rejects symlinks/path traversal, and streams byte ranges directly from disk via HTTP `Range` without buffering whole recordings in memory.
- `ctx.llm.stream` is always called without `tools` so untrusted transcript text cannot trigger tool execution.

## Notes

- Never paste real API keys into chat or commit them to git; use the write-only key field under **⚙ Model Settings → Speech Recognition** or DSH credentials UI.
- Because `dsh-av-transcribe` injects `mediaModels`, reloading `dsh-media-models` cancels in-flight jobs while preserving disk checkpoints for safe resumption.
- **Test Connection** uses free `GET /models`; **Audio Probe** sends a 0.5s silent WAV to `/audio/transcriptions`, which may incur a tiny API charge on billed endpoints.
- Already-confirmed tasks can be re-formatted via **Re-format** (or `av_transcribe({ task_id })`). If you later spot errors in the text, click **Re-open to Edit** to back up the current final files into `history/`, unlock the task into the editor, and re-confirm when fixed.

## Acknowledgements

Built on DeepSeek Harness and the Cordis plugin architecture.

## License

[MIT](LICENSE)
