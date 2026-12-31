/**
 * Configuration validation and snapshot helpers for dsh-media-models.
 * Pure Node ESM (zero external deps); schemastery schema lives in ./schema.js.
 * Zero vendor model IDs are hardcoded into runtime logic.
 */

export const SUPPORTED_MEDIA_KINDS = Object.freeze(['asr'])
export const SUPPORTED_ASR_ADAPTERS = Object.freeze(['openai-compatible-asr'])

const PROFILE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const CREDENTIAL_REF_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

/**
 * Validate a profile baseURL.
 * Allows http: and https: (including 127.0.0.1, localhost, and private LAN).
 * Rejects non-HTTP(S) schemes and embedded userinfo credentials.
 * @param {string} raw
 * @returns {{ ok: true, normalized: string } | { ok: false, error: string }}
 */
export function validateBaseURL(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'baseURL must be a non-empty string' }
  }
  if (/[\r\n\t]/.test(raw)) {
    return { ok: false, error: 'baseURL must not contain control characters' }
  }
  let parsed
  try {
    parsed = new URL(raw.trim())
  } catch {
    return { ok: false, error: 'Invalid baseURL format' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: `baseURL scheme must be http: or https:, got ${parsed.protocol}` }
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'baseURL must not embed username or password; use credentialRef instead' }
  }
  if (parsed.search) {
    return { ok: false, error: 'baseURL must not contain a query string (?...); use credentialRef for auth' }
  }
  if (parsed.hash) {
    return { ok: false, error: 'baseURL must not contain a URL fragment (#...)' }
  }
  const normalized = raw.trim().replace(/\/+$/, '')
  return { ok: true, normalized }
}

/**
 * Validate a credential reference name (POSIX environment variable grammar).
 * Empty string or undefined is allowed (unauthenticated endpoint).
 * @param {string | undefined | null} ref
 * @returns {{ ok: true, value: string | undefined } | { ok: false, error: string }}
 */
export function validateCredentialRef(ref) {
  if (ref === undefined || ref === null) return { ok: true, value: undefined }
  if (typeof ref !== 'string') return { ok: false, error: 'credentialRef must be a string' }
  const trimmed = ref.trim()
  if (!trimmed) return { ok: true, value: undefined }
  if (!CREDENTIAL_REF_RE.test(trimmed)) {
    return { ok: false, error: `Invalid credentialRef "${trimmed}": must match POSIX env var name (^[A-Za-z_][A-Za-z0-9_]*$)` }
  }
  return { ok: true, value: trimmed }
}

/**
 * Validate a single profile entry and return a normalized clone or error list.
 * @param {any} raw
 * @param {number} [index]
 * @returns {{ ok: true, value: object } | { ok: false, errors: string[] }}
 */
export function validateProfile(raw, index = 0) {
  const prefix = `profiles[${index}]`
  const errors = []
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: [`${prefix}: must be an object`] }
  }

  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!id || !PROFILE_ID_RE.test(id)) {
    errors.push(`${prefix}.id: must match ${PROFILE_ID_RE.source}`)
  }

  const kind = typeof raw.kind === 'string' ? raw.kind.trim() : 'asr'
  if (!SUPPORTED_MEDIA_KINDS.includes(kind)) {
    errors.push(`${prefix}.kind: unsupported kind "${kind}" (v1 supports: ${SUPPORTED_MEDIA_KINDS.join(', ')})`)
  }

  const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : id
  if (!label) {
    errors.push(`${prefix}.label: must be a non-empty string`)
  }

  const providerName = typeof raw.providerName === 'string' ? raw.providerName.trim() : ''
  if (providerName && (providerName.length > 80 || /[\r\n\t]/.test(providerName))) {
    errors.push(`${prefix}.providerName: must be at most 80 characters without line breaks or tabs`)
  }

  const adapter = typeof raw.adapter === 'string' ? raw.adapter.trim() : 'openai-compatible-asr'
  if (!SUPPORTED_ASR_ADAPTERS.includes(adapter)) {
    errors.push(`${prefix}.adapter: unsupported adapter "${adapter}" (v1 supports: ${SUPPORTED_ASR_ADAPTERS.join(', ')})`)
  }

  const urlCheck = validateBaseURL(raw.baseURL)
  if (!urlCheck.ok) {
    errors.push(`${prefix}.baseURL: ${urlCheck.error}`)
  }

  const model = typeof raw.model === 'string' ? raw.model.trim() : ''
  if (!model) {
    errors.push(`${prefix}.model: must be a non-empty string`)
  }

  const refCheck = validateCredentialRef(raw.credentialRef)
  if (!refCheck.ok) {
    errors.push(`${prefix}.credentialRef: ${refCheck.error}`)
  }

  const enabled = raw.enabled === undefined ? true : raw.enabled === true || raw.enabled === 'true'

  let limits
  if (raw.limits !== undefined && raw.limits !== null) {
    if (typeof raw.limits !== 'object' || Array.isArray(raw.limits)) {
      errors.push(`${prefix}.limits: must be an object`)
    } else {
      limits = {}
      if (raw.limits.maxSeconds !== undefined && raw.limits.maxSeconds !== null && raw.limits.maxSeconds !== '') {
        const ms = typeof raw.limits.maxSeconds === 'boolean' ? NaN : Number(raw.limits.maxSeconds)
        if (!Number.isInteger(ms) || ms <= 0) {
          errors.push(`${prefix}.limits.maxSeconds: must be a positive integer`)
        } else {
          limits.maxSeconds = ms
        }
      }
      if (raw.limits.maxBytes !== undefined && raw.limits.maxBytes !== null && raw.limits.maxBytes !== '') {
        const mb = typeof raw.limits.maxBytes === 'boolean' ? NaN : Number(raw.limits.maxBytes)
        if (!Number.isInteger(mb) || mb <= 0) {
          errors.push(`${prefix}.limits.maxBytes: must be a positive integer`)
        } else {
          limits.maxBytes = mb
        }
      }
      if (Object.keys(limits).length === 0) limits = undefined
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }

  const value = {
    id,
    kind,
    label,
    adapter,
    baseURL: urlCheck.normalized,
    model,
    enabled,
  }
  if (providerName) value.providerName = providerName
  if (refCheck.value) value.credentialRef = refCheck.value
  if (limits) value.limits = limits
  return { ok: true, value }
}

/**
 * Validate the full dsh-media-models config snapshot.
 * @param {any} raw
 * @returns {{ ok: true, value: { profiles: object[], defaults: { asr?: string } } } | { ok: false, errors: string[] }}
 */
export function validateMediaModelsConfig(raw) {
  const errors = []
  const input = raw && typeof raw === 'object' ? raw : {}
  const rawProfiles = input.profiles === undefined ? [] : input.profiles
  if (!Array.isArray(rawProfiles)) {
    return { ok: false, errors: ['profiles: must be an array'] }
  }

  const seenIds = new Set()
  const profiles = []
  for (let i = 0; i < rawProfiles.length; i += 1) {
    const res = validateProfile(rawProfiles[i], i)
    if (!res.ok) {
      errors.push(...res.errors)
      continue
    }
    if (seenIds.has(res.value.id)) {
      errors.push(`profiles[${i}].id: duplicate profile id "${res.value.id}"`)
      continue
    }
    seenIds.add(res.value.id)
    profiles.push(res.value)
  }

  const rawDefaults = input.defaults && typeof input.defaults === 'object' ? input.defaults : {}
  const asrDefault = typeof rawDefaults.asr === 'string' && rawDefaults.asr.trim() ? rawDefaults.asr.trim() : undefined
  if (asrDefault) {
    const target = profiles.find((p) => p.id === asrDefault)
    if (!target) {
      errors.push(`defaults.asr: references unknown profile "${asrDefault}"`)
    } else if (!target.enabled) {
      errors.push(`defaults.asr: default profile "${asrDefault}" must be enabled`)
    } else if (target.kind !== 'asr') {
      errors.push(`defaults.asr: profile "${asrDefault}" is not an ASR profile`)
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    value: {
      profiles,
      defaults: asrDefault ? { asr: asrDefault } : {},
    },
  }
}

/**
 * Read a live config value from a Cordis Volatile<T> wrapper or plain value.
 * @param {any} field
 * @param {any} fallback
 */
export function readVolatile(field, fallback) {
  if (field && typeof field.get === 'function') {
    const val = field.get()
    return val === undefined ? fallback : val
  }
  return field === undefined ? fallback : field
}

/**
 * Capture a detached configuration snapshot from plugin config.
 * @param {any} config
 * @returns {{ profiles: object[], defaults: { asr?: string } }}
 */
export function snapshotMediaModelsConfig(config) {
  const rawProfiles = readVolatile(config?.profiles, [])
  const rawDefaults = readVolatile(config?.defaults, {})
  const profiles = Array.isArray(rawProfiles)
    ? rawProfiles.map((p) => structuredClone(p))
    : []
  const defaults = rawDefaults && typeof rawDefaults === 'object'
    ? structuredClone(rawDefaults)
    : {}
  return { profiles, defaults }
}
