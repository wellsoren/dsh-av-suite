/**
 * Safe credential resolution helpers over ctx.credentials.
 * Pure Node ESM (zero hard DSH import); `toCredentialRef` can be injected by Host entry.
 * Never caches secret values and never returns raw values to UI or tools.
 */
import { MediaModelsError } from './errors.js'
import { validateCredentialRef } from './config.js'

/**
 * Safely describe whether a credential reference is configured.
 * @param {any} credentialsService
 * @param {string | undefined} ref
 * @param {(name: string) => any} [toCredentialRef]
 * @returns {Promise<{ configured: boolean, source?: string, writable?: boolean, masked?: string }>}
 */
export async function describeCredentialSafe(credentialsService, ref, toCredentialRef = (v) => v) {
  const check = validateCredentialRef(ref)
  if (!check.ok) {
    return { configured: false }
  }
  if (!check.value) {
    return { configured: true }
  }
  if (!credentialsService || typeof credentialsService.describe !== 'function') {
    return { configured: false }
  }
  try {
    const branded = toCredentialRef(check.value)
    const info = await credentialsService.describe(branded)
    return {
      configured: Boolean(info?.configured),
      source: typeof info?.source === 'string' ? info.source : undefined,
      writable: Boolean(info?.writable),
      masked: typeof info?.masked === 'string' ? info.masked : undefined,
    }
  } catch {
    return { configured: false }
  }
}

/**
 * Resolve a credential value for one outbound request.
 * Returns undefined when no credentialRef is declared (unauthenticated endpoint).
 * Throws MediaModelsError('media/credential-missing') when declared but absent.
 * @param {any} credentialsService
 * @param {string | undefined} ref
 * @param {string} profileId
 * @param {(name: string) => any} [toCredentialRef]
 * @returns {Promise<string | undefined>}
 */
export async function resolveCredentialForCall(credentialsService, ref, profileId, toCredentialRef = (v) => v) {
  const check = validateCredentialRef(ref)
  if (!check.ok) {
    throw new MediaModelsError({
      code: 'media/invalid-input',
      category: 'config',
      retryable: false,
      message: `Profile "${profileId}" has invalid credentialRef: ${check.error}`,
    })
  }
  if (!check.value) {
    return undefined
  }
  if (!credentialsService || typeof credentialsService.resolve !== 'function') {
    throw new MediaModelsError({
      code: 'media/credential-missing',
      category: 'config',
      retryable: false,
      message: `Credential service unavailable while resolving "${check.value}" for profile "${profileId}"`,
    })
  }
  const branded = toCredentialRef(check.value)
  const resolved = await credentialsService.resolve(branded)
  const value = typeof resolved?.value === 'string' ? resolved.value.trim() : ''
  if (!value) {
    throw new MediaModelsError({
      code: 'media/credential-missing',
      category: 'config',
      retryable: false,
      message: `Credential "${check.value}" required by profile "${profileId}" is not configured`,
    })
  }
  return value
}
