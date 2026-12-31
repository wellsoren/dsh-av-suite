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
    fallbackProfiles: [],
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
    followDefault: false,
    candidates: [],
    provider: '',
    models: [],
    unitMaxChars: 4_000,
    maxAttemptsPerModel: 2,
  },
  format: {
    enabled: false,
    followDefault: false,
    candidates: [],
    provider: '',
    models: [],
    unitMaxChars: 4_000,
    maxAttemptsPerModel: 2,
  },
  maxConcurrentTasks: 1,
})

/**
 * Normalize an array of `{ provider, model }` candidate objects without deduplicating empty items.
 * @param {any} raw
 * @returns {Array<{ provider: string, model: string }>}
 */
export function normalizeCandidates(raw) {
  if (!Array.isArray(raw)) return []
  const out = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const provider = String(item.provider ?? '').trim()
    const model = String(item.model ?? '').trim()
    if (!provider && !model) continue
    out.push({ provider, model })
  }
  return out
}

/**
 * Validate & normalize a per-action LLM override payload from HTTP routes or tools.
 * Accepts:
 * - undefined / null -> null (use live stage config)
 * - { mode: 'skip' } -> { mode: 'skip' }
 * - { mode: 'follow_default' } -> { mode: 'follow_default' }
 * - { provider, model } -> { mode: 'custom', candidates: [{ provider, model }] }
 * - { candidates: [{ provider, model }, ...] } -> { mode: 'custom', candidates: [...] }
 * @param {any} raw
 * @returns {{ ok: true, value: object | null } | { ok: false, error: string }}
 */
export function normalizeLlmOverride(raw) {
  if (raw === undefined || raw === null) return { ok: true, value: null }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'llmOverride must be an object' }
  }
  if (raw.mode === 'skip') return { ok: true, value: { mode: 'skip' } }
  if (raw.mode === 'follow_default') return { ok: true, value: { mode: 'follow_default' } }
  if (Array.isArray(raw.candidates)) {
    const list = normalizeCandidates(raw.candidates).filter((c) => c.provider && c.model)
    if (list.length === 0) {
      return { ok: false, error: 'llmOverride.candidates must contain at least one { provider, model } entry' }
    }
    return { ok: true, value: { mode: 'custom', candidates: list } }
  }
  const provider = typeof raw.provider === 'string' ? raw.provider.trim() : ''
  const model = typeof raw.model === 'string' ? raw.model.trim() : ''
  if (provider && model) {
    return { ok: true, value: { mode: 'custom', candidates: [{ provider, model }] } }
  }
  return { ok: false, error: 'llmOverride must specify mode ("skip" | "follow_default"), { provider, model }, or candidates[]' }
}

/**
 * Resolve effective ordered, deduplicated cross-provider LLM candidates for a stage.
 * @param {any} stageCfg
 * @param {{ defaultModel?: { provider: string, model: string } | null, override?: object | null }} [opts]
 */
export function resolveStageCandidates(stageCfg, { defaultModel = null, override = null } = {}) {
  const seen = new Set()
  const candidates = []
  const pushUnique = (provider, model, extra = {}) => {
    const p = String(provider ?? '').trim()
    const m = String(model ?? '').trim()
    if (!p || !m) return
    const key = `${p}/${m}`
    if (seen.has(key)) return
    seen.add(key)
    candidates.push({ provider: p, model: m, ...extra })
  }

  if (override) {
    if (override.mode === 'skip') {
      return { skipped: true, reason: 'skipped by override', followDefault: false, candidates: [], effectiveProvider: '' }
    }
    if (override.mode === 'follow_default') {
      if (defaultModel?.provider && defaultModel?.model) {
        pushUnique(defaultModel.provider, defaultModel.model, { isDefault: true })
      }
      return {
        skipped: false,
        followDefault: true,
        candidates,
        effectiveProvider: candidates[0]?.provider ?? '',
      }
    }
    if (Array.isArray(override.candidates)) {
      for (const c of override.candidates) pushUnique(c.provider, c.model)
    } else if (override.provider && override.model) {
      pushUnique(override.provider, override.model)
    }
    return {
      skipped: false,
      followDefault: false,
      candidates,
      effectiveProvider: candidates[0]?.provider ?? '',
    }
  }

  if (!stageCfg?.enabled) {
    return { skipped: true, reason: 'stage disabled', followDefault: Boolean(stageCfg?.followDefault), candidates: [], effectiveProvider: '' }
  }

  if (stageCfg.followDefault && defaultModel?.provider && defaultModel?.model) {
    pushUnique(defaultModel.provider, defaultModel.model, { isDefault: true })
  }
  if (Array.isArray(stageCfg.candidates)) {
    for (const c of stageCfg.candidates) pushUnique(c.provider, c.model)
  }
  if (stageCfg.provider && Array.isArray(stageCfg.models)) {
    for (const m of stageCfg.models) pushUnique(stageCfg.provider, m)
  }

  return {
    skipped: false,
    followDefault: Boolean(stageCfg.followDefault),
    candidates,
    effectiveProvider: candidates[0]?.provider ?? '',
  }
}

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
  const numOr = (val, fallback) => {
    if (val === undefined || val === null || (typeof val === 'string' && !val.trim())) return fallback
    return typeof val === 'boolean' ? NaN : Number(val)
  }

  return {
    outputRoot: String(readVolatile(input.outputRoot, DEFAULT_CONFIG.outputRoot) ?? '').trim(),
    ffmpegPath: String(readVolatile(input.ffmpegPath, DEFAULT_CONFIG.ffmpegPath) ?? 'ffmpeg').trim() || 'ffmpeg',
    ffmpegThreads: numOr(readVolatile(input.ffmpegThreads, DEFAULT_CONFIG.ffmpegThreads), DEFAULT_CONFIG.ffmpegThreads),
    minFreeDiskBytes: numOr(readVolatile(input.minFreeDiskBytes, DEFAULT_CONFIG.minFreeDiskBytes), DEFAULT_CONFIG.minFreeDiskBytes),
    timeZone: String(readVolatile(input.timeZone, DEFAULT_CONFIG.timeZone) ?? 'Asia/Shanghai').trim() || 'Asia/Shanghai',
    maxConcurrentTasks: 1,
    asr: {
      primaryProfile: String(asr.primaryProfile ?? '').trim(),
      fallbackProfiles: Array.isArray(asr.fallbackProfiles)
        ? asr.fallbackProfiles.map((x) => String(x).trim()).filter(Boolean)
        : [],
      targetChunkSeconds: numOr(asr.targetChunkSeconds, DEFAULT_CONFIG.asr.targetChunkSeconds),
      overlapSeconds: numOr(asr.overlapSeconds, DEFAULT_CONFIG.asr.overlapSeconds),
      uploadFormat: String(asr.uploadFormat ?? DEFAULT_CONFIG.asr.uploadFormat).trim().toLowerCase(),
      keepUploadChunks: Boolean(asr.keepUploadChunks ?? DEFAULT_CONFIG.asr.keepUploadChunks),
      requestTimeoutMs: numOr(asr.requestTimeoutMs, DEFAULT_CONFIG.asr.requestTimeoutMs),
      maxAttemptsPerProfile: numOr(asr.maxAttemptsPerProfile, DEFAULT_CONFIG.asr.maxAttemptsPerProfile),
      retryBaseDelayMs: numOr(asr.retryBaseDelayMs, DEFAULT_CONFIG.asr.retryBaseDelayMs),
      retryMaxDelayMs: numOr(asr.retryMaxDelayMs, DEFAULT_CONFIG.asr.retryMaxDelayMs),
    },
    proofread: {
      enabled: Boolean(proofread.enabled ?? DEFAULT_CONFIG.proofread.enabled),
      followDefault: Boolean(proofread.followDefault ?? DEFAULT_CONFIG.proofread.followDefault),
      candidates: normalizeCandidates(proofread.candidates),
      provider: String(proofread.provider ?? '').trim(),
      models: Array.isArray(proofread.models)
        ? proofread.models.map((x) => String(x).trim()).filter(Boolean)
        : [],
      unitMaxChars: numOr(proofread.unitMaxChars, DEFAULT_CONFIG.proofread.unitMaxChars),
      maxAttemptsPerModel: numOr(proofread.maxAttemptsPerModel, DEFAULT_CONFIG.proofread.maxAttemptsPerModel),
    },
    format: {
      enabled: Boolean(format.enabled ?? DEFAULT_CONFIG.format.enabled),
      followDefault: Boolean(format.followDefault ?? DEFAULT_CONFIG.format.followDefault),
      candidates: normalizeCandidates(format.candidates),
      provider: String(format.provider ?? '').trim(),
      models: Array.isArray(format.models)
        ? format.models.map((x) => String(x).trim()).filter(Boolean)
        : [],
      unitMaxChars: numOr(format.unitMaxChars, DEFAULT_CONFIG.format.unitMaxChars),
      maxAttemptsPerModel: numOr(format.maxAttemptsPerModel, DEFAULT_CONFIG.format.maxAttemptsPerModel),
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

  if (!Number.isFinite(cfg.asr.targetChunkSeconds) || cfg.asr.targetChunkSeconds < 30 || cfg.asr.targetChunkSeconds > 3600) {
    errors.push('asr.targetChunkSeconds: must be between 30 and 3600 seconds')
  }
  if (
    !Number.isFinite(cfg.asr.overlapSeconds) ||
    cfg.asr.overlapSeconds < 0 ||
    cfg.asr.overlapSeconds > 60 ||
    cfg.asr.overlapSeconds >= cfg.asr.targetChunkSeconds
  ) {
    errors.push('asr.overlapSeconds: must be between 0 and 60 and < targetChunkSeconds')
  }
  if (!UPLOAD_FORMATS.includes(cfg.asr.uploadFormat)) {
    errors.push(`asr.uploadFormat: must be one of ${UPLOAD_FORMATS.join(', ')}`)
  }
  if (!Number.isInteger(cfg.asr.maxAttemptsPerProfile) || cfg.asr.maxAttemptsPerProfile < 1 || cfg.asr.maxAttemptsPerProfile > 10) {
    errors.push('asr.maxAttemptsPerProfile: must be an integer between 1 and 10')
  }
  if (!Number.isFinite(cfg.asr.requestTimeoutMs) || cfg.asr.requestTimeoutMs < 1000) {
    errors.push('asr.requestTimeoutMs: must be >= 1000 ms')
  }
  if (!Number.isFinite(cfg.asr.retryBaseDelayMs) || cfg.asr.retryBaseDelayMs < 0) {
    errors.push('asr.retryBaseDelayMs: must be a non-negative number')
  }
  if (
    !Number.isFinite(cfg.asr.retryMaxDelayMs) ||
    cfg.asr.retryMaxDelayMs < 0 ||
    cfg.asr.retryMaxDelayMs < cfg.asr.retryBaseDelayMs
  ) {
    errors.push('asr.retryMaxDelayMs: must be >= 0 and >= retryBaseDelayMs')
  }

  // Proofread & format checks
  for (const key of ['proofread', 'format']) {
    const stage = cfg[key]
    const seenCandidates = new Set()
    for (let i = 0; i < (stage.candidates?.length ?? 0); i += 1) {
      const c = stage.candidates[i]
      if (!c.provider || !c.model) {
        errors.push(`${key}.candidates[${i}]: both provider and model are required`)
        continue
      }
      const ck = JSON.stringify([c.provider, c.model])
      if (seenCandidates.has(ck)) {
        errors.push(`${key}.candidates: duplicate candidate "${c.provider}/${c.model}"`)
      }
      seenCandidates.add(ck)
    }
    const seenModels = new Set()
    for (const m of stage.models) {
      if (seenModels.has(m)) {
        errors.push(`${key}.models: duplicate model "${m}"`)
      }
      seenModels.add(m)
    }
    if (stage.enabled && requireRuntime) {
      const hasCandidates = (stage.candidates?.some((c) => c.provider && c.model)) ?? false
      const hasLegacy = Boolean(stage.provider) && stage.models.length > 0
      if (!stage.followDefault && !hasCandidates && !hasLegacy) {
        errors.push(`${key}: configure candidates (or enable followDefault / legacy provider + models) when ${key}.enabled is true`)
      }
    }
    if (!Number.isInteger(stage.unitMaxChars) || stage.unitMaxChars < 200) {
      errors.push(`${key}.unitMaxChars: must be an integer >= 200`)
    }
    if (!Number.isInteger(stage.maxAttemptsPerModel) || stage.maxAttemptsPerModel < 1 || stage.maxAttemptsPerModel > 5) {
      errors.push(`${key}.maxAttemptsPerModel: must be an integer between 1 and 5`)
    }
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors }
}
