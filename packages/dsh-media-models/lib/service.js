/**
 * Pure media-model core operations (zero @deepseek-ai/* imports).
 * Wrapped as Cordis Service `ctx.mediaModels` (apiVersion: 1) inside index.js.
 */
import {
  SUPPORTED_ASR_ADAPTERS,
  SUPPORTED_MEDIA_KINDS,
  snapshotMediaModelsConfig,
  validateBaseURL,
  validateMediaModelsConfig,
} from './config.js'
import { describeCredentialSafe, resolveCredentialForCall } from './credentials.js'
import { MediaModelsError } from './errors.js'
import { testOpenAiAsrConnection, transcribeOpenAiCompatible } from './adapters/asr-openai.js'

/**
 * Convert a raw profile + default flag + credential info into a safe public view.
 * Never includes any credential value.
 * @param {object} profile
 * @param {string | undefined} defaultAsrId
 * @param {object} credInfo
 */
function toProfileView(profile, defaultAsrId, credInfo) {
  const view = {
    id: profile.id,
    kind: profile.kind,
    label: profile.label || profile.id,
    adapter: profile.adapter,
    baseURL: profile.baseURL,
    model: profile.model,
    enabled: Boolean(profile.enabled),
    isDefault: profile.kind === 'asr' && profile.id === defaultAsrId,
    credentialConfigured: Boolean(credInfo?.configured),
  }
  if (profile.providerName) view.providerName = profile.providerName
  if (profile.credentialRef) view.credentialRef = profile.credentialRef
  if (profile.limits) view.limits = structuredClone(profile.limits)
  return view
}

/**
 * Core media-model operations usable both as a Cordis Service and directly in unit tests.
 */
export function createMediaModelsCore({ getConfig, credentials, fetchImpl, toCredentialRef }) {
  function readValidatedSnapshot() {
    const raw = getConfig()
    const checked = validateMediaModelsConfig(raw)
    if (checked.ok) return checked.value
    // Fall back to sanitized raw snapshot only for non-fatal list/get reads; invalid profiles are surfaced on invoke.
    const snap = snapshotMediaModelsConfig(raw)
    return {
      profiles: Array.isArray(snap.profiles) ? snap.profiles : [],
      defaults: snap.defaults && typeof snap.defaults === 'object' ? snap.defaults : {},
      validationErrors: checked.errors,
    }
  }

  async function list(kind) {
    if (kind !== undefined && !SUPPORTED_MEDIA_KINDS.includes(kind)) {
      throw new MediaModelsError({
        code: 'media/unsupported-kind',
        category: 'config',
        retryable: false,
        message: `Unsupported media kind "${kind}"`,
      })
    }
    const snap = readValidatedSnapshot()
    const defaultAsr = snap.defaults?.asr
    const filtered = snap.profiles.filter((p) => (kind === undefined ? true : p.kind === kind))
    const views = await Promise.all(
      filtered.map(async (p) => {
        const credInfo = p.credentialRef
          ? await describeCredentialSafe(credentials, p.credentialRef, toCredentialRef)
          : { configured: true }
        return toProfileView(p, defaultAsr, credInfo)
      }),
    )
    return views
  }

  async function get(profileId) {
    if (typeof profileId !== 'string' || !profileId.trim()) return undefined
    const snap = readValidatedSnapshot()
    const profile = snap.profiles.find((p) => p.id === profileId.trim())
    if (!profile) return undefined
    const credInfo = profile.credentialRef
      ? await describeCredentialSafe(credentials, profile.credentialRef, toCredentialRef)
      : { configured: true }
    return toProfileView(profile, snap.defaults?.asr, credInfo)
  }

  async function resolveDefaultProfileId(kind = 'asr') {
    const snap = readValidatedSnapshot()
    const id = snap.defaults?.[kind]
    if (typeof id === 'string' && id.trim()) return id.trim()
    return undefined
  }

  async function transcribe(request) {
    if (!request || typeof request !== 'object') {
      throw new MediaModelsError({
        code: 'media/invalid-input',
        category: 'invalid_request',
        retryable: false,
        message: 'transcribe request must be an object',
      })
    }
    const profileId = typeof request.profileId === 'string' ? request.profileId.trim() : ''
    if (!profileId) {
      throw new MediaModelsError({
        code: 'media/profile-not-found',
        category: 'config',
        retryable: false,
        message: 'profileId is required for ctx.mediaModels.transcribe()',
      })
    }

    const snap = readValidatedSnapshot()
    const profile = snap.profiles.find((p) => p.id === profileId)
    if (!profile) {
      throw new MediaModelsError({
        code: 'media/profile-not-found',
        category: 'config',
        retryable: false,
        message: `Media model profile "${profileId}" not found`,
      })
    }
    if (profile.kind !== 'asr') {
      throw new MediaModelsError({
        code: 'media/unsupported-kind',
        category: 'config',
        retryable: false,
        message: `Profile "${profileId}" has unsupported kind "${profile.kind}"`,
      })
    }
    if (!profile.enabled) {
      throw new MediaModelsError({
        code: 'media/profile-disabled',
        category: 'config',
        retryable: false,
        message: `Media model profile "${profileId}" is disabled`,
      })
    }
    if (!SUPPORTED_ASR_ADAPTERS.includes(profile.adapter)) {
      throw new MediaModelsError({
        code: 'media/invalid-input',
        category: 'config',
        retryable: false,
        message: `Profile "${profileId}" uses unsupported adapter "${profile.adapter}"`,
      })
    }
    if (typeof profile.model !== 'string' || !profile.model.trim()) {
      throw new MediaModelsError({
        code: 'media/invalid-input',
        category: 'config',
        retryable: false,
        message: `Profile "${profileId}" is missing a valid model name`,
      })
    }

    const apiKey = await resolveCredentialForCall(credentials, profile.credentialRef, profile.id, toCredentialRef)
    return transcribeOpenAiCompatible({
      profile,
      apiKey,
      audioPath: request.audioPath,
      language: request.language,
      prompt: request.prompt,
      responseFormat: request.responseFormat,
      signal: request.signal,
      timeoutMs: request.timeoutMs,
      fetchImpl,
    })
  }

  /**
   * Test connectivity for either a saved profileId or unsaved draft fields.
   * For draft checks, accepts an optional one-shot in-memory apiKey (never stored, logged, or returned).
   */
  async function testConnection(request = {}) {
    const mode = request.mode === 'transcribe' ? 'transcribe' : 'models'
    let baseURL
    let model
    let adapter = 'openai-compatible-asr'
    let credentialRef
    let profileId
    let draftApiKey

    if (typeof request.profileId === 'string' && request.profileId.trim()) {
      profileId = request.profileId.trim()
      const snap = readValidatedSnapshot()
      const profile = snap.profiles.find((p) => p.id === profileId)
      if (!profile) {
        return {
          ok: false,
          mode,
          category: 'config',
          latencyMs: 0,
          message: `Profile "${profileId}" not found`,
        }
      }
      baseURL = profile.baseURL
      model = profile.model
      adapter = profile.adapter
      credentialRef = profile.credentialRef
    } else {
      baseURL = request.baseURL
      model = request.model
      adapter = typeof request.adapter === 'string' && request.adapter.trim()
        ? request.adapter.trim()
        : 'openai-compatible-asr'
      credentialRef = typeof request.credentialRef === 'string' && request.credentialRef.trim()
        ? request.credentialRef.trim()
        : undefined
      if (typeof request.apiKey === 'string') {
        const trimmedKey = request.apiKey.trim()
        if (trimmedKey && trimmedKey.length <= 4096) draftApiKey = trimmedKey
      }
    }

    if (!SUPPORTED_ASR_ADAPTERS.includes(adapter)) {
      return {
        ok: false,
        mode,
        category: 'config',
        latencyMs: 0,
        message: `Unsupported adapter "${adapter}"`,
      }
    }

    const urlCheck = validateBaseURL(baseURL)
    if (!urlCheck.ok) {
      return {
        ok: false,
        mode,
        category: 'invalid_request',
        latencyMs: 0,
        message: urlCheck.error,
      }
    }

    let apiKey
    let usedDraftKey = false
    if (!profileId && draftApiKey) {
      apiKey = draftApiKey
      usedDraftKey = true
    } else if (!profileId && credentialRef) {
      // Security guard: in draft mode without a one-shot apiKey, only reuse a saved credential
      // if it is already bound to a saved profile sharing the exact same origin.
      const targetOrigin = (() => {
        try { return new URL(urlCheck.normalized).origin } catch { return null }
      })()
      const snap = readValidatedSnapshot()
      const matchedSaved = Boolean(
        targetOrigin &&
          snap.profiles.some((p) => {
            if (p.credentialRef !== credentialRef) return false
            const pUrl = validateBaseURL(p.baseURL)
            if (!pUrl.ok) return false
            try { return new URL(pUrl.normalized).origin === targetOrigin } catch { return false }
          }),
      )
      if (!matchedSaved) {
        return {
          ok: false,
          mode,
          category: 'config',
          latencyMs: 0,
          message: `Cannot reuse saved credential "${credentialRef}" for an unsaved or different-origin Base URL. Paste an API key in the form above to test before saving, or save the provider first.`,
        }
      }
      try {
        apiKey = await resolveCredentialForCall(credentials, credentialRef, '(draft)', toCredentialRef)
      } catch (err) {
        const baseMsg = err?.message ?? 'Credential missing'
        const message = err?.code === 'media/credential-missing'
          ? `${baseMsg}. Paste an API key in the form above to test before saving, or save the credential first.`
          : baseMsg
        return {
          ok: false,
          mode,
          category: err?.category ?? 'config',
          latencyMs: 0,
          message,
        }
      }
    } else {
      try {
        apiKey = await resolveCredentialForCall(credentials, credentialRef, profileId ?? '(draft)', toCredentialRef)
      } catch (err) {
        const baseMsg = err?.message ?? 'Credential missing'
        const message = !profileId && credentialRef && err?.code === 'media/credential-missing'
          ? `${baseMsg}. Paste an API key in the form above to test before saving, or save the credential first.`
          : baseMsg
        return {
          ok: false,
          mode,
          category: err?.category ?? 'config',
          latencyMs: 0,
          message,
        }
      }
    }

    const result = await testOpenAiAsrConnection({
      baseURL: urlCheck.normalized,
      model,
      apiKey,
      mode,
      signal: request.signal,
      timeoutMs: request.timeoutMs ?? 15_000,
      fetchImpl,
    })
    return usedDraftKey ? { ...result, usedDraftKey: true } : result
  }

  return {
    apiVersion: 1,
    list,
    get,
    resolveDefaultProfileId,
    transcribe,
    testConnection,
  }
}
