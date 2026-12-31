/**
 * Structured error contract for dsh-media-models and ctx.mediaModels consumers.
 * Callers branch on `code`, `category`, and `retryable` rather than parsing `message`.
 */

export const MEDIA_ERROR_CODES = Object.freeze([
  'media/profile-not-found',
  'media/profile-disabled',
  'media/credential-missing',
  'media/unsupported-kind',
  'media/invalid-input',
  'media/request-failed',
  'media/response-invalid',
])

export const MEDIA_ERROR_CATEGORIES = Object.freeze([
  'config',
  'auth',
  'billing',
  'rate_limit',
  'transient',
  'payload_too_large',
  'invalid_request',
  'timeout',
  'aborted',
  'invalid_response',
])

/**
 * Redact potential bearer tokens, API keys, and any caller-supplied secret value.
 * @param {unknown} input
 * @param {string | undefined} secret
 * @returns {string}
 */
export function redactSecret(input, secret) {
  let text = input instanceof Error ? input.message : String(input ?? '')
  if (secret && secret.length > 0) {
    text = text.split(secret).join('[REDACTED]')
  }
  text = text
    .replace(/Authorization\s*:\s*(?:(?:Bearer|Basic|Token|ApiKey|Digest)\s+)?[^\s,;]+/gi, 'Authorization: [REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\b(sk-[A-Za-z0-9_-]{8,})\b/g, '[REDACTED]')
  return text
}

/**
 * Parse a Retry-After HTTP header into milliseconds.
 * Supports both delta-seconds and HTTP-date formats.
 * @param {string | null | undefined} header
 * @param {number} [nowMs]
 * @returns {number | undefined}
 */
export function parseRetryAfterMs(header, nowMs = Date.now()) {
  if (!header) return undefined
  const trimmed = String(header).trim()
  if (!trimmed) return undefined
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const ms = Math.ceil(Number(trimmed) * 1000)
    return Number.isFinite(ms) && ms > 0 ? ms : undefined
  }
  const dateMs = Date.parse(trimmed)
  if (!Number.isNaN(dateMs)) {
    const diff = dateMs - nowMs
    return diff > 0 ? diff : undefined
  }
  return undefined
}

/**
 * Extract a request id from common HTTP response headers.
 * @param {Headers | Record<string, string> | null | undefined} headers
 * @returns {string | undefined}
 */
export function extractRequestId(headers) {
  if (!headers) return undefined
  const get = (k) => {
    if (typeof headers.get === 'function') return headers.get(k)
    return headers[k] ?? headers[k.toLowerCase()]
  }
  for (const name of ['x-request-id', 'request-id', 'x-siliconcloud-trace-id', 'x-trace-id', 'openai-request-id']) {
    const val = get(name)
    if (typeof val === 'string' && val.trim()) return val.trim()
  }
  return undefined
}

export class MediaModelsError extends Error {
  /**
   * @param {{
   *   code: string,
   *   category: string,
   *   retryable: boolean,
   *   message: string,
   *   httpStatus?: number,
   *   retryAfterMs?: number,
   *   requestId?: string,
   *   secretToRedact?: string,
   *   cause?: unknown,
   * }} opts
   */
  constructor(opts) {
    const safeMessage = redactSecret(opts.message, opts.secretToRedact)
    super(safeMessage, opts.cause !== undefined ? { cause: opts.cause } : undefined)
    this.name = 'MediaModelsError'
    this.code = opts.code
    this.category = opts.category
    this.retryable = Boolean(opts.retryable)
    if (typeof opts.httpStatus === 'number' && Number.isFinite(opts.httpStatus)) {
      this.httpStatus = opts.httpStatus
    }
    if (typeof opts.retryAfterMs === 'number' && Number.isFinite(opts.retryAfterMs) && opts.retryAfterMs > 0) {
      this.retryAfterMs = Math.ceil(opts.retryAfterMs)
    }
    if (typeof opts.requestId === 'string' && opts.requestId.trim()) {
      this.requestId = opts.requestId.trim()
    }
  }

  toJSON() {
    const out = {
      code: this.code,
      category: this.category,
      retryable: this.retryable,
      message: this.message,
    }
    if (this.httpStatus !== undefined) out.httpStatus = this.httpStatus
    if (this.retryAfterMs !== undefined) out.retryAfterMs = this.retryAfterMs
    if (this.requestId !== undefined) out.requestId = this.requestId
    return out
  }
}

/**
 * Determine whether an unknown value satisfies the MediaModelsError contract.
 * @param {unknown} err
 * @returns {err is MediaModelsError}
 */
export function isMediaModelsError(err) {
  return Boolean(
    err &&
      typeof err === 'object' &&
      typeof err.code === 'string' &&
      err.code.startsWith('media/') &&
      typeof err.category === 'string' &&
      typeof err.retryable === 'boolean',
  )
}
