/**
 * OpenAI-compatible ASR adapter (`POST <baseURL>/audio/transcriptions`).
 * Also provides free `/models` connection check and optional 0.5s silent WAV probe.
 *
 * Invariants:
 * - Reads audio as raw bytes only (no ffmpeg, no ffprobe, no decoding).
 * - Makes exactly one HTTP request per call (no retries, no model switching).
 * - Never includes Authorization header or secret value in logs or errors.
 */
import { open } from 'node:fs/promises'
import { basename, extname, isAbsolute } from 'node:path'
import {
  MediaModelsError,
  extractRequestId,
  parseRetryAfterMs,
  redactSecret,
} from '../errors.js'
import { validateBaseURL } from '../config.js'

export const MIME_BY_EXT = Object.freeze({
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.mp3': 'audio/mpeg',
  '.opus': 'audio/opus',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.webm': 'audio/webm',
  '.aac': 'audio/aac',
})

export function isAllowedAudioExtension(filePath) {
  return Object.hasOwn(MIME_BY_EXT, extname(String(filePath ?? '')).toLowerCase())
}

const PAYLOAD_TOO_LARGE_RE = /too large|file size|max(?:imum)?\s*(?:size|duration|length)|exceeds?\s*(?:limit|max)|duration\s*limit/i

function inferMimeType(filePath) {
  return MIME_BY_EXT[extname(filePath).toLowerCase()] ?? 'application/octet-stream'
}

/**
 * Validate a local audio path and read its raw bytes after enforcing maxBytes.
 * @param {string} audioPath
 * @param {number | undefined} maxBytes
 * @returns {Promise<{ bytes: Buffer, filename: string, mimeType: string, size: number }>}
 */
export async function readAudioBytes(audioPath, maxBytes) {
  if (typeof audioPath !== 'string' || !audioPath.trim()) {
    throw new MediaModelsError({
      code: 'media/invalid-input',
      category: 'invalid_request',
      retryable: false,
      message: 'audioPath must be a non-empty local absolute path',
    })
  }
  const trimmed = audioPath.trim()
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    throw new MediaModelsError({
      code: 'media/invalid-input',
      category: 'invalid_request',
      retryable: false,
      message: 'URLs are not supported; audioPath must be a local absolute file path',
    })
  }
  if (!isAbsolute(trimmed)) {
    throw new MediaModelsError({
      code: 'media/invalid-input',
      category: 'invalid_request',
      retryable: false,
      message: 'audioPath must be an absolute path',
    })
  }

  let fh
  let st
  let bytes
  try {
    fh = await open(trimmed, 'r')
    st = await fh.stat()
    if (!st.isFile()) {
      throw new MediaModelsError({
        code: 'media/invalid-input',
        category: 'invalid_request',
        retryable: false,
        message: 'audioPath must point to a regular file',
      })
    }
    if (typeof maxBytes === 'number' && maxBytes > 0 && st.size > maxBytes) {
      throw new MediaModelsError({
        code: 'media/request-failed',
        category: 'payload_too_large',
        retryable: false,
        message: `Audio file size (${st.size} bytes) exceeds profile limits.maxBytes (${maxBytes} bytes)`,
      })
    }
    if (st.size === 0) {
      throw new MediaModelsError({
        code: 'media/invalid-input',
        category: 'invalid_request',
        retryable: false,
        message: 'Audio file is empty (0 bytes)',
      })
    }
    const readLimit = typeof maxBytes === 'number' && maxBytes > 0 ? maxBytes : Number.MAX_SAFE_INTEGER
    const chunks = []
    let total = 0
    const chunkSize = 64 * 1024
    while (true) {
      const buf = Buffer.allocUnsafe(chunkSize)
      const { bytesRead } = await fh.read(buf, 0, chunkSize, null)
      if (bytesRead === 0) break
      total += bytesRead
      if (total > readLimit) {
        throw new MediaModelsError({
          code: 'media/request-failed',
          category: 'payload_too_large',
          retryable: false,
          message: `Audio file size exceeds profile limits.maxBytes (${maxBytes} bytes)`,
        })
      }
      chunks.push(bytesRead === chunkSize ? buf : buf.subarray(0, bytesRead))
    }
    if (total === 0) {
      throw new MediaModelsError({
        code: 'media/invalid-input',
        category: 'invalid_request',
        retryable: false,
        message: 'Audio file is empty (0 bytes)',
      })
    }
    bytes = Buffer.concat(chunks, total)
  } catch (err) {
    if (err instanceof MediaModelsError) throw err
    throw new MediaModelsError({
      code: 'media/invalid-input',
      category: 'invalid_request',
      retryable: false,
      message: `Cannot access audio file: ${err?.code ?? 'ENOENT'}`,
      cause: err,
    })
  } finally {
    if (fh) await fh.close().catch(() => {})
  }

  return {
    bytes,
    filename: basename(trimmed) || 'audio.wav',
    mimeType: inferMimeType(trimmed),
    size: bytes.length,
  }
}

/**
 * Safely extract public error message text from an HTTP error response body.
 * @param {string} rawText
 * @param {string | undefined} secret
 * @returns {string}
 */
function extractSafeErrorMessage(rawText, secret) {
  if (!rawText) return ''
  let candidate = ''
  try {
    const parsed = JSON.parse(rawText)
    if (typeof parsed?.error?.message === 'string') candidate = parsed.error.message
    else if (typeof parsed?.message === 'string') candidate = parsed.message
    else if (typeof parsed?.error === 'string') candidate = parsed.error
  } catch {
    candidate = rawText
  }
  // Redact BEFORE clipping so a secret crossing the 300-char boundary never leaks its prefix.
  return redactSecret(candidate, secret).replace(/\s+/g, ' ').trim().slice(0, 300)
}

/**
 * Classify an HTTP error response into a structured MediaModelsError.
 * @param {Response} response
 * @param {string} rawBody
 * @param {string | undefined} secret
 * @param {string} contextLabel
 * @returns {MediaModelsError}
 */
export function classifyHttpError(response, rawBody, secret, contextLabel) {
  const status = response.status
  const requestId = extractRequestId(response.headers)
  const retryAfterMs = parseRetryAfterMs(response.headers?.get?.('retry-after'))
  const detail = extractSafeErrorMessage(rawBody, secret)
  const suffix = detail ? `: ${detail}` : ''

  if (status === 401 || status === 403) {
    return new MediaModelsError({
      code: 'media/request-failed',
      category: 'auth',
      retryable: false,
      httpStatus: status,
      requestId,
      secretToRedact: secret,
      message: `${contextLabel} authentication failed (HTTP ${status})${suffix}`,
    })
  }
  if (status === 402) {
    return new MediaModelsError({
      code: 'media/request-failed',
      category: 'billing',
      retryable: false,
      httpStatus: status,
      requestId,
      secretToRedact: secret,
      message: `${contextLabel} insufficient balance / billing required (HTTP 402)${suffix}`,
    })
  }
  if (status === 413) {
    return new MediaModelsError({
      code: 'media/request-failed',
      category: 'payload_too_large',
      retryable: false,
      httpStatus: status,
      requestId,
      secretToRedact: secret,
      message: `${contextLabel} payload too large (HTTP 413)${suffix}`,
    })
  }
  if (status === 429) {
    return new MediaModelsError({
      code: 'media/request-failed',
      category: 'rate_limit',
      retryable: true,
      httpStatus: status,
      retryAfterMs,
      requestId,
      secretToRedact: secret,
      message: `${contextLabel} rate limited (HTTP 429)${suffix}`,
    })
  }
  if (status >= 500 && status <= 599) {
    return new MediaModelsError({
      code: 'media/request-failed',
      category: 'transient',
      retryable: true,
      httpStatus: status,
      retryAfterMs,
      requestId,
      secretToRedact: secret,
      message: `${contextLabel} server error (HTTP ${status})${suffix}`,
    })
  }
  if ((status === 400 || status === 422) && PAYLOAD_TOO_LARGE_RE.test(detail)) {
    return new MediaModelsError({
      code: 'media/request-failed',
      category: 'payload_too_large',
      retryable: false,
      httpStatus: status,
      requestId,
      secretToRedact: secret,
      message: `${contextLabel} rejected as oversized (HTTP ${status})${suffix}`,
    })
  }
  return new MediaModelsError({
    code: 'media/request-failed',
    category: 'invalid_request',
    retryable: false,
    httpStatus: status,
    requestId,
    secretToRedact: secret,
    message: `${contextLabel} request failed (HTTP ${status})${suffix}`,
  })
}

/**
 * Wrap a fetch failure (abort, timeout, network) into MediaModelsError.
 * @param {unknown} err
 * @param {AbortSignal | undefined} externalSignal
 * @param {string | undefined} secret
 * @param {string} contextLabel
 * @returns {MediaModelsError}
 */
function classifyFetchException(err, externalSignal, secret, contextLabel) {
  if (err instanceof MediaModelsError) return err
  const name = err?.name ?? ''
  if (externalSignal?.aborted || (name === 'AbortError' && !err?.isTimeout)) {
    return new MediaModelsError({
      code: 'media/request-failed',
      category: 'aborted',
      retryable: false,
      secretToRedact: secret,
      message: `${contextLabel} aborted`,
      cause: err,
    })
  }
  if (name === 'TimeoutError' || name === 'AbortError') {
    return new MediaModelsError({
      code: 'media/request-failed',
      category: 'timeout',
      retryable: true,
      secretToRedact: secret,
      message: `${contextLabel} timed out`,
      cause: err,
    })
  }
  return new MediaModelsError({
    code: 'media/request-failed',
    category: 'transient',
    retryable: true,
    secretToRedact: secret,
    message: `${contextLabel} network error: ${redactSecret(err, secret)}`,
    cause: err,
  })
}

/**
 * Generate a tiny in-memory PCM16 mono silent WAV buffer for connection probing.
 * Avoids any dependency on ffmpeg for the Test Connection action.
 * @param {{ durationMs?: number, sampleRate?: number }} [opts]
 * @returns {Buffer}
 */
export function buildSilentWavBuffer({ durationMs = 500, sampleRate = 16000 } = {}) {
  const numSamples = Math.max(160, Math.round((sampleRate * durationMs) / 1000))
  const dataBytes = numSamples * 2
  const buf = Buffer.alloc(44 + dataBytes)
  buf.write('RIFF', 0, 'ascii')
  buf.writeUInt32LE(36 + dataBytes, 4)
  buf.write('WAVE', 8, 'ascii')
  buf.write('fmt ', 12, 'ascii')
  buf.writeUInt32LE(16, 16) // PCM fmt chunk size
  buf.writeUInt16LE(1, 20) // PCM format
  buf.writeUInt16LE(1, 22) // mono
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28) // byte rate
  buf.writeUInt16LE(2, 32) // block align
  buf.writeUInt16LE(16, 34) // bits per sample
  buf.write('data', 36, 'ascii')
  buf.writeUInt32LE(dataBytes, 40)
  return buf
}

/**
 * Call an OpenAI-compatible `/audio/transcriptions` endpoint exactly once.
 * @param {{
 *   profile: { id: string, baseURL: string, model: string, limits?: { maxBytes?: number } },
 *   apiKey?: string,
 *   audioPath: string,
 *   language?: string,
 *   prompt?: string,
 *   responseFormat?: 'json' | 'verbose_json',
 *   signal?: AbortSignal,
 *   timeoutMs?: number,
 *   fetchImpl?: typeof fetch,
 * }} opts
 */
function normalizeSegments(rawSegments) {
  if (!Array.isArray(rawSegments)) return undefined
  const out = []
  for (const seg of rawSegments) {
    if (!seg || typeof seg !== 'object') continue
    const start = typeof seg.start === 'number' ? seg.start : (typeof seg.start === 'string' && seg.start.trim() ? Number(seg.start) : NaN)
    const end = typeof seg.end === 'number' ? seg.end : (typeof seg.end === 'string' && seg.end.trim() ? Number(seg.end) : NaN)
    const text = typeof seg.text === 'string' ? seg.text.trim() : ''
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || !text) continue
    out.push({ start, end, text })
  }
  return out.length > 0 ? out : undefined
}

async function readResponseTextBounded(response, maxBytes) {
  if (!response?.body || typeof response.body.getReader !== 'function') {
    const text = await response.text()
    return Buffer.byteLength(text, 'utf8') > maxBytes ? text.slice(0, maxBytes) : text
  }
  const reader = response.body.getReader()
  const chunks = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const remain = maxBytes - total
    if (remain <= 0) {
      await reader.cancel().catch(() => {})
      break
    }
    if (value.byteLength > remain) {
      chunks.push(Buffer.from(value.buffer, value.byteOffset, remain))
      total += remain
      await reader.cancel().catch(() => {})
      break
    }
    chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
    total += value.byteLength
  }
  return Buffer.concat(chunks, total).toString('utf8')
}

export async function transcribeOpenAiCompatible(opts) {
  const {
    profile,
    apiKey,
    audioPath,
    language,
    prompt,
    responseFormat,
    signal,
    timeoutMs,
    fetchImpl = globalThis.fetch,
  } = opts
  const urlCheck = validateBaseURL(profile.baseURL)
  if (!urlCheck.ok) {
    throw new MediaModelsError({
      code: 'media/invalid-input',
      category: 'invalid_request',
      retryable: false,
      message: `Invalid baseURL for profile "${profile.id}": ${urlCheck.error}`,
    })
  }

  const audio = await readAudioBytes(audioPath, profile.limits?.maxBytes)
  const form = new FormData()
  form.append('file', new Blob([audio.bytes], { type: audio.mimeType }), audio.filename)
  form.append('model', profile.model)
  if (typeof language === 'string' && language.trim()) {
    form.append('language', language.trim())
  }
  if (typeof prompt === 'string' && prompt.trim()) {
    form.append('prompt', prompt.trim())
  }
  if (responseFormat === 'verbose_json' || responseFormat === 'json') {
    form.append('response_format', responseFormat)
  }

  const headers = {}
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }

  const endpoint = `${urlCheck.normalized}/audio/transcriptions`
  const startedAt = Date.now()
  let combinedSignal = signal
  if (typeof timeoutMs === 'number' && timeoutMs > 0) {
    const timeoutSignal = AbortSignal.timeout(timeoutMs)
    combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal
  }

  let response
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: form,
      signal: combinedSignal,
    })
  } catch (err) {
    throw classifyFetchException(err, signal, apiKey, `ASR "${profile.id}"`)
  }

  const requestId = extractRequestId(response.headers)
  let rawBody = ''
  try {
    rawBody = await readResponseTextBounded(response, 8 * 1024 * 1024)
  } catch (err) {
    throw classifyFetchException(err, signal, apiKey, `ASR "${profile.id}" response read`)
  }

  if (!response.ok) {
    throw classifyHttpError(response, rawBody, apiKey, `ASR "${profile.id}"`)
  }

  let parsed
  try {
    parsed = JSON.parse(rawBody)
  } catch (err) {
    throw new MediaModelsError({
      code: 'media/response-invalid',
      category: 'invalid_response',
      retryable: false,
      httpStatus: response.status,
      requestId,
      secretToRedact: apiKey,
      message: `ASR "${profile.id}" returned invalid JSON response`,
      cause: err,
    })
  }

  if (!parsed || typeof parsed !== 'object' || typeof parsed.text !== 'string') {
    throw new MediaModelsError({
      code: 'media/response-invalid',
      category: 'invalid_response',
      retryable: false,
      httpStatus: response.status,
      requestId,
      secretToRedact: apiKey,
      message: `ASR "${profile.id}" response missing string "text" field`,
    })
  }

  const text = parsed.text
  if (!text.trim()) {
    throw new MediaModelsError({
      code: 'media/response-invalid',
      category: 'invalid_response',
      retryable: false,
      httpStatus: response.status,
      requestId,
      secretToRedact: apiKey,
      message: `ASR "${profile.id}" returned empty transcript text`,
    })
  }

  const result = {
    text,
    profileId: profile.id,
    model: profile.model,
    durationMs: Date.now() - startedAt,
  }
  if (requestId) result.requestId = requestId
  if (parsed.usage !== undefined) result.usage = parsed.usage
  const segments = normalizeSegments(parsed.segments)
  if (segments) result.segments = segments
  if (responseFormat === 'verbose_json') {
    result.responseFormat = segments ? 'verbose_json' : 'json'
  }
  return result
}

/**
 * Test connectivity to an OpenAI-compatible ASR endpoint.
 * - `mode: 'models'` (default, free): GET <baseURL>/models and check whether `model` is listed.
 * - `mode: 'transcribe'`: POST a 0.5s silent PCM16 WAV to <baseURL>/audio/transcriptions.
 *
 * Returns a safe structured diagnostic object (never includes secrets).
 * @param {{
 *   baseURL: string,
 *   model: string,
 *   apiKey?: string,
 *   mode?: 'models' | 'transcribe',
 *   signal?: AbortSignal,
 *   timeoutMs?: number,
 *   fetchImpl?: typeof fetch,
 * }} opts
 */
export async function testOpenAiAsrConnection(opts) {
  const {
    baseURL,
    model,
    apiKey,
    mode = 'models',
    signal,
    timeoutMs = 15_000,
    fetchImpl = globalThis.fetch,
  } = opts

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
  const trimmedModel = typeof model === 'string' ? model.trim() : ''
  if (!trimmedModel) {
    return {
      ok: false,
      mode,
      category: 'config',
      latencyMs: 0,
      message: 'model must be a non-empty string',
    }
  }

  const headers = {}
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`

  const safeTimeoutMs = typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 15_000
  const timeoutSignal = AbortSignal.timeout(safeTimeoutMs)
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal
  const startedAt = Date.now()

  try {
    if (mode === 'transcribe') {
      const wav = buildSilentWavBuffer({ durationMs: 500, sampleRate: 16000 })
      const form = new FormData()
      form.append('file', new Blob([wav], { type: 'audio/wav' }), 'probe-silence.wav')
      form.append('model', trimmedModel)

      const response = await fetchImpl(`${urlCheck.normalized}/audio/transcriptions`, {
        method: 'POST',
        headers,
        body: form,
        signal: combinedSignal,
        redirect: 'manual',
      })
      const latencyMs = Date.now() - startedAt
      const requestId = extractRequestId(response.headers)
      const rawBody = await readResponseTextBounded(response, 256 * 1024)
      if (!response.ok) {
        const err = classifyHttpError(response, rawBody, apiKey, 'Connection probe')
        return {
          ok: false,
          mode,
          latencyMs,
          httpStatus: response.status,
          category: err.category,
          ...(requestId ? { requestId } : {}),
          message: err.message,
        }
      }
      let parsed
      try {
        parsed = JSON.parse(rawBody)
      } catch {
        return {
          ok: false,
          mode,
          latencyMs,
          httpStatus: response.status,
          category: 'invalid_response',
          ...(requestId ? { requestId } : {}),
          message: 'Endpoint responded HTTP 200 but returned invalid JSON',
        }
      }
      const hasTextField = parsed && typeof parsed === 'object' && typeof parsed.text === 'string'
      if (!hasTextField) {
        return {
          ok: false,
          mode,
          latencyMs,
          httpStatus: response.status,
          category: 'invalid_response',
          ...(requestId ? { requestId } : {}),
          message: 'Endpoint responded HTTP 200 but JSON lacks string "text" field',
        }
      }
      return {
        ok: true,
        mode,
        latencyMs,
        httpStatus: response.status,
        ...(requestId ? { requestId } : {}),
        emptyText: !parsed.text.trim(),
        message: 'Transcription endpoint accepted the 0.5s silent WAV probe.',
      }
    }

    // Default free check: GET <baseURL>/models
    const response = await fetchImpl(`${urlCheck.normalized}/models`, {
      method: 'GET',
      headers,
      signal: combinedSignal,
      redirect: 'manual',
    })
    const latencyMs = Date.now() - startedAt
    const requestId = extractRequestId(response.headers)

    if (response.status === 404 || response.status === 405 || response.status === 501) {
      await response.body?.cancel?.().catch(() => {})
      return {
        ok: true,
        mode,
        latencyMs,
        httpStatus: response.status,
        ...(requestId ? { requestId } : {}),
        modelCheckUnsupported: true,
        message: `Endpoint is reachable (HTTP ${response.status}), but /models is not exposed. Use the 0.5s audio probe to verify /audio/transcriptions directly.`,
      }
    }

    const rawBody = await readResponseTextBounded(response, 5 * 1024 * 1024)
    if (!response.ok) {
      const err = classifyHttpError(response, rawBody, apiKey, 'Models probe')
      return {
        ok: false,
        mode,
        latencyMs,
        httpStatus: response.status,
        category: err.category,
        ...(requestId ? { requestId } : {}),
        message: err.message,
      }
    }

    let modelListed
    let totalModels
    try {
      const parsed = JSON.parse(rawBody)
      const list = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed?.models) ? parsed.models : null
      if (list) {
        totalModels = list.length
        modelListed = list.some((m) => (typeof m === 'string' ? m : m?.id) === trimmedModel)
      }
    } catch {
      // Non-JSON /models response still confirms HTTP 200 reachability
    }

    return {
      ok: true,
      mode,
      latencyMs,
      httpStatus: response.status,
      ...(requestId ? { requestId } : {}),
      ...(typeof modelListed === 'boolean' ? { modelListed } : {}),
      ...(typeof totalModels === 'number' ? { totalModels } : {}),
      message:
        modelListed === true
          ? `Connected and found model "${trimmedModel}" (${totalModels} listed).`
          : modelListed === false
            ? `Connected (${totalModels} models listed), but "${trimmedModel}" was not found in /models. Some providers omit ASR models from /models; run the 0.5s audio probe to confirm.`
            : 'Connected to endpoint (HTTP 200).',
    }
  } catch (err) {
    const wrapped = classifyFetchException(err, signal, apiKey, 'Connection test')
    return {
      ok: false,
      mode,
      latencyMs: Date.now() - startedAt,
      category: wrapped.category,
      message: wrapped.message,
    }
  }
}
