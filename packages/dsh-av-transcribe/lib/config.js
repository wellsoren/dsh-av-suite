/**
 * Configuration validation and snapshot helpers for dsh-av-transcribe.
 * Pure Node ESM (zero external deps); schemastery schema lives in ./schema.js.
 * Dynamic checks (profile availability, credentials, ffmpeg encoders, disk space,
 * LLM provider availability) run during task preflight rather than blocking config save.
 */
import { isAbsolute } from 'node:path'

export const UPLOAD_FORMATS = Object.freeze(['flac', 'mp3', 'opus', 'wav'])

export const ENCODER_BY_FORMAT = Object.freeze({
  flac: 'flac',
  mp3: 'libmp3lame',
  opus: 'libopus',
  wav: 'pcm_s16le',
})

export const DEFAULT_CONFIG = Object.freeze({
  outputRoot: '',
  ffmpegPath: 'ffmpeg',
  ffmpegThreads: 2,
  minFreeDiskBytes: 2 * 1024 * 1024 * 1024,
  timeZone: 'Asia/Shanghai',
  asr: {
    primaryProfile: '',
    compareProfile: '',
    fallbackProfiles: [],
    compareRequired: false,
    targetChunkSeconds: 480,
    overlapSeconds: 10,
    uploadFormat: 'flac',
    keepUploadChunks: false,
    requestTimeoutMs: 300_000,
    maxAttemptsPerProfile: 3,
    retryBaseDelayMs: 1_000,
    retryMaxDelayMs: 30_000,
  },
  proofread: {
    enabled: false,
    provider: '',
    models: [],
    unitMaxChars: 4_000,
    maxAttemptsPerModel: 2,
  },
  format: {
    enabled: false,
    provider: '',
    models: [],
    unitMaxChars: 4_000,
    maxAttemptsPerModel: 2,
  },
  maxConcurrentTasks: 1,
})

function readVolatile(field, fallback) {
  if (field && typeof field.get === 'function') {
    const val = field.get()
    return val === undefined ? fallback : val
  }
  return field === undefined ? fallback : field
}

/**
 * Snapshot config into a detached plain object merged with defaults.
 * @param {any} raw
 */
export function snapshotAvConfig(raw) {
  const input = raw && typeof raw === 'object' ? raw : {}
  const asr = readVolatile(input.asr, {}) || {}
  const proofread = readVolatile(input.proofread, {}) || {}
  const format = readVolatile(input.format, {}) || {}

  return {
    outputRoot: String(readVolatile(input.outputRoot, DEFAULT_CONFIG.outputRoot) ?? '').trim(),
    ffmpegPath: String(readVolatile(input.ffmpegPath, DEFAULT_CONFIG.ffmpegPath) ?? 'ffmpeg').trim() || 'ffmpeg',
    ffmpegThreads: Number(readVolatile(input.ffmpegThreads, DEFAULT_CONFIG.ffmpegThreads)),
    minFreeDiskBytes: Number(readVolatile(input.minFreeDiskBytes, DEFAULT_CONFIG.minFreeDiskBytes)),
    timeZone: String(readVolatile(input.timeZone, DEFAULT_CONFIG.timeZone) ?? 'Asia/Shanghai').trim() || 'Asia/Shanghai',
    maxConcurrentTasks: 1,
    asr: {
      primaryProfile: String(asr.primaryProfile ?? '').trim(),
      compareProfile: String(asr.compareProfile ?? '').trim(),
      fallbackProfiles: Array.isArray(asr.fallbackProfiles)
        ? asr.fallbackProfiles.map((x) => String(x).trim()).filter(Boolean)
        : [],
      compareRequired: Boolean(asr.compareRequired ?? DEFAULT_CONFIG.asr.compareRequired),
      targetChunkSeconds: Number(asr.targetChunkSeconds ?? DEFAULT_CONFIG.asr.targetChunkSeconds),
      overlapSeconds: Number(asr.overlapSeconds ?? DEFAULT_CONFIG.asr.overlapSeconds),
      uploadFormat: String(asr.uploadFormat ?? DEFAULT_CONFIG.asr.uploadFormat).trim().toLowerCase(),
      keepUploadChunks: Boolean(asr.keepUploadChunks ?? DEFAULT_CONFIG.asr.keepUploadChunks),
      requestTimeoutMs: Number(asr.requestTimeoutMs ?? DEFAULT_CONFIG.asr.requestTimeoutMs),
      maxAttemptsPerProfile: Number(asr.maxAttemptsPerProfile ?? DEFAULT_CONFIG.asr.maxAttemptsPerProfile),
      retryBaseDelayMs: Number(asr.retryBaseDelayMs ?? DEFAULT_CONFIG.asr.retryBaseDelayMs),
      retryMaxDelayMs: Number(asr.retryMaxDelayMs ?? DEFAULT_CONFIG.asr.retryMaxDelayMs),
    },
    proofread: {
      enabled: Boolean(proofread.enabled ?? DEFAULT_CONFIG.proofread.enabled),
      provider: String(proofread.provider ?? '').trim(),
      models: Array.isArray(proofread.models)
        ? proofread.models.map((x) => String(x).trim()).filter(Boolean)
        : [],
      unitMaxChars: Number(proofread.unitMaxChars ?? DEFAULT_CONFIG.proofread.unitMaxChars),
      maxAttemptsPerModel: Number(proofread.maxAttemptsPerModel ?? DEFAULT_CONFIG.proofread.maxAttemptsPerModel),
    },
    format: {
      enabled: Boolean(format.enabled ?? DEFAULT_CONFIG.format.enabled),
      provider: String(format.provider ?? '').trim(),
      models: Array.isArray(format.models)
        ? format.models.map((x) => String(x).trim()).filter(Boolean)
        : [],
      unitMaxChars: Number(format.unitMaxChars ?? DEFAULT_CONFIG.format.unitMaxChars),
      maxAttemptsPerModel: Number(format.maxAttemptsPerModel ?? DEFAULT_CONFIG.format.maxAttemptsPerModel),
    },
  }
}

/**
 * Static schema-layer validation (runs on save and before preflight).
 * Does NOT require profiles or LLM providers to be live yet.
 * @param {ReturnType<typeof snapshotAvConfig>} cfg
 * @param {{ requireRuntimeFields?: boolean }} [opts]
 * @returns {{ ok: true } | { ok: false, errors: string[] }}
 */
export function validateStaticConfig(cfg, opts = {}) {
  const errors = []
  const requireRuntime = Boolean(opts.requireRuntimeFields)

  if (cfg.outputRoot) {
    if (!isAbsolute(cfg.outputRoot)) {
      errors.push('outputRoot: must be an absolute path')
    }
  } else if (requireRuntime) {
    errors.push('outputRoot: must be configured as an absolute path')
  }

  if (!Number.isInteger(cfg.ffmpegThreads) || cfg.ffmpegThreads < 1 || cfg.ffmpegThreads > 64) {
    errors.push('ffmpegThreads: must be an integer between 1 and 64')
  }

  if (!Number.isFinite(cfg.minFreeDiskBytes) || cfg.minFreeDiskBytes < 0) {
    errors.push('minFreeDiskBytes: must be a non-negative number')
  }

  // Timezone sanity
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: cfg.timeZone })
  } catch {
    errors.push(`timeZone: invalid IANA time zone "${cfg.timeZone}"`)
  }

  // ASR static checks
  if (!cfg.asr.primaryProfile && requireRuntime) {
    errors.push('asr.primaryProfile: required')
  }
  const seenFallbacks = new Set()
  for (const fb of cfg.asr.fallbackProfiles) {
    if (cfg.asr.primaryProfile && fb === cfg.asr.primaryProfile) {
      errors.push(`asr.fallbackProfiles: must not include primaryProfile "${fb}"`)
    }
    if (seenFallbacks.has(fb)) {
      errors.push(`asr.fallbackProfiles: duplicate entry "${fb}"`)
    }
    seenFallbacks.add(fb)
  }

  if (!Number.isFinite(cfg.asr.targetChunkSeconds) || cfg.asr.targetChunkSeconds <= 0) {
    errors.push('asr.targetChunkSeconds: must be greater than 0')
  }
  if (
    !Number.isFinite(cfg.asr.overlapSeconds) ||
    cfg.asr.overlapSeconds < 0 ||
    cfg.asr.overlapSeconds >= cfg.asr.targetChunkSeconds
  ) {
    errors.push('asr.overlapSeconds: must be >= 0 and < targetChunkSeconds')
  }
  if (!UPLOAD_FORMATS.includes(cfg.asr.uploadFormat)) {
    errors.push(`asr.uploadFormat: must be one of ${UPLOAD_FORMATS.join(', ')}`)
  }
  if (!Number.isInteger(cfg.asr.maxAttemptsPerProfile) || cfg.asr.maxAttemptsPerProfile < 1) {
    errors.push('asr.maxAttemptsPerProfile: must be an integer >= 1')
  }
  if (!Number.isFinite(cfg.asr.requestTimeoutMs) || cfg.asr.requestTimeoutMs < 1000) {
    errors.push('asr.requestTimeoutMs: must be >= 1000 ms')
  }

  // Proofread & format checks
  for (const key of ['proofread', 'format']) {
    const stage = cfg[key]
    const seenModels = new Set()
    for (const m of stage.models) {
      if (seenModels.has(m)) {
        errors.push(`${key}.models: duplicate model "${m}"`)
      }
      seenModels.add(m)
    }
    if (stage.enabled && requireRuntime) {
      if (!stage.provider) errors.push(`${key}.provider: required when ${key}.enabled is true`)
      if (stage.models.length === 0) errors.push(`${key}.models: must contain at least one model when ${key}.enabled is true`)
    }
    if (!Number.isInteger(stage.unitMaxChars) || stage.unitMaxChars < 200) {
      errors.push(`${key}.unitMaxChars: must be an integer >= 200`)
    }
    if (!Number.isInteger(stage.maxAttemptsPerModel) || stage.maxAttemptsPerModel < 1) {
      errors.push(`${key}.maxAttemptsPerModel: must be an integer >= 1`)
    }
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors }
}

