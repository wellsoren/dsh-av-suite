/**
 * Schemastery config schema for dsh-av-transcribe (loaded by Host entry).
 */
import z from '@deepseek-ai/schemastery'

const AsrSchema = z.object({
  primaryProfile: z.string().default('').description('Primary ASR profile id from dsh-media-models.'),
  compareProfile: z.string().default('').description('Optional compare ASR profile id from dsh-media-models.'),
  fallbackProfiles: z.array(z.string()).default([]).description('Fallback ASR profile ids tried in order.'),
  compareRequired: z.boolean().default(false).description('When true, compare failure fails the task.'),
  targetChunkSeconds: z.number().step(1).min(30).max(3600).default(480).description('Target chunk length in seconds (recommended 300-600).'),
  overlapSeconds: z.number().step(1).min(0).max(60).default(10).description('Overlap window in seconds between adjacent chunks.'),
  uploadFormat: z.union(['flac', 'mp3', 'opus', 'wav']).default('flac').description('Temporary upload chunk format (decoupled from local WAV master).'),
  keepUploadChunks: z.boolean().default(false).description('Keep temporary upload chunks after completion/confirmation.'),
  requestTimeoutMs: z.number().step(1000).min(1000).default(300_000).description('Per-chunk ASR request timeout in milliseconds.'),
  maxAttemptsPerProfile: z.number().step(1).min(1).max(10).default(3).description('Max retries per profile for retryable errors.'),
  retryBaseDelayMs: z.number().step(100).min(100).default(1_000).description('Base backoff delay in ms.'),
  retryMaxDelayMs: z.number().step(500).min(500).default(30_000).description('Max backoff delay in ms.'),
})

const LlmCandidateSchema = z.object({
  provider: z.string().default('').description('DSH LLM provider route name (e.g. openai, tokendance).'),
  model: z.string().default('').description('Text LLM model ID under this provider.'),
})

const LlmStageSchema = z.object({
  enabled: z.boolean().default(false).description('Enable this LLM stage.'),
  followDefault: z.boolean().default(false).description('Use DSH current default chat model as the first candidate.'),
  candidates: z.array(LlmCandidateSchema).default([]).description('Ordered cross-provider fallback candidates [{ provider, model }].'),
  provider: z.string().default('').description('Legacy DSH LLM provider route name (still supported for backward compatibility).'),
  models: z.array(z.string()).default([]).description('Legacy ordered list of text LLM model IDs under `provider`.'),
  unitMaxChars: z.number().step(100).min(200).default(4_000).description('Max characters per LLM processing unit.'),
  maxAttemptsPerModel: z.number().step(1).min(1).max(5).default(2).description('Max retries per model for transient errors.'),
})

export const Config = z.object({
  outputRoot: z.string().default('').volatile().description('Absolute directory where task folders are stored.'),
  ffmpegPath: z.string().default('ffmpeg').volatile().description('Path or binary name for ffmpeg (ffprobe is never used).'),
  ffmpegThreads: z.number().step(1).min(1).max(64).default(2).volatile().description('Thread cap passed to ffmpeg -threads.'),
  minFreeDiskBytes: z.number().step(1).min(0).default(2 * 1024 * 1024 * 1024).volatile().description('Minimum free disk space required on output filesystem during preflight.'),
  timeZone: z.string().default('Asia/Shanghai').volatile().description('IANA time zone for task IDs and createdAt timestamps.'),
  asr: AsrSchema.default({}).volatile().description('ASR orchestration settings.'),
  proofread: LlmStageSchema.default({}).volatile().description('Machine proofreading stage settings.'),
  format: LlmStageSchema.default({}).volatile().description('Post-confirmation Markdown formatting stage settings.'),
  maxConcurrentTasks: z.number().step(1).min(1).max(1).default(1).volatile().description('Fixed to 1 in v1.'),
})
