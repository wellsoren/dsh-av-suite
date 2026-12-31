/**
 * Authenticated same-origin HTTP route for the embedded dsh-media-models ASR settings panel.
 * Registered via `ctx.connection.fetch.register()`, which automatically enforces
 * DSH's Host/Origin trust checks and owner-only authentication (works identically
 * on localhost, LAN, Desktop, and behind reverse proxies with --trusted-host).
 *
 * Security invariants:
 * - Saved-profile tests strictly ignore any raw apiKey field and always resolve from ctx.credentials.
 * - Draft tests (no profileId) may include a one-shot in-memory apiKey for probing only
 *   (same pattern as DSH remote.llm.discoverModels); it is never stored, logged, or returned.
 * - Never exposes credentials.set/unset (the UI uses DSH standard ctx.remote.credentials).
 */
import { redactSecret } from './errors.js'

export const ROUTE_PREFIX = '/api/dsh-media-models'
const MAX_JSON_BODY_BYTES = 64 * 1024

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

async function readJsonBody(request) {
  const contentLen = Number(request.headers.get('content-length') ?? 0)
  if (Number.isFinite(contentLen) && contentLen > MAX_JSON_BODY_BYTES) {
    throw Object.assign(new Error('Request body exceeds 64 KiB limit'), { status: 413 })
  }
  let text = ''
  if (request.body && typeof request.body.getReader === 'function') {
    const reader = request.body.getReader()
    const chunks = []
    let total = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_JSON_BODY_BYTES) {
        await reader.cancel().catch(() => {})
        throw Object.assign(new Error('Request body exceeds 64 KiB limit'), { status: 413 })
      }
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
    }
    text = Buffer.concat(chunks, total).toString('utf8')
  } else {
    text = await request.text()
    if (Buffer.byteLength(text, 'utf8') > MAX_JSON_BODY_BYTES) {
      throw Object.assign(new Error('Request body exceeds 64 KiB limit'), { status: 413 })
    }
  }
  if (!text.trim()) return {}
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw Object.assign(new Error('Invalid JSON request body'), { status: 400 })
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw Object.assign(new Error('Request body must be a JSON object'), { status: 400 })
  }
  return parsed
}

/**
 * Create route definitions bound to the MediaModelsService.
 * @param {{ service: { testConnection: Function, list: Function }, logger?: any }} deps
 */
export function createMediaModelsRoutes({ service, logger }) {
  return [
    {
      path: `${ROUTE_PREFIX}/test-connection`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        let draftApiKey
        try {
          const body = await readJsonBody(request)
          // Strictly whitelist fields.
          const payload = {
            mode: body.mode === 'transcribe' ? 'transcribe' : 'models',
            signal: request.signal,
          }
          if (typeof body.profileId === 'string' && body.profileId.trim()) {
            // Saved profiles always resolve credentials from DSH storage; ignore any raw apiKey.
            payload.profileId = body.profileId.trim()
          } else {
            if (typeof body.baseURL === 'string') payload.baseURL = body.baseURL
            if (typeof body.model === 'string') payload.model = body.model
            if (typeof body.adapter === 'string') payload.adapter = body.adapter
            if (typeof body.credentialRef === 'string') payload.credentialRef = body.credentialRef
            if (typeof body.apiKey === 'string') {
              const trimmedKey = body.apiKey.trim()
              if (trimmedKey.length > 4096) {
                throw Object.assign(new Error('apiKey exceeds maximum allowed length (4096)'), { status: 400 })
              }
              if (trimmedKey) {
                draftApiKey = trimmedKey
                payload.apiKey = trimmedKey
              }
            }
          }
          const result = await service.testConnection(payload)
          return jsonResponse(result, 200)
        } catch (err) {
          const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500
          const message = redactSecret(err, draftApiKey)
          logger?.warn?.(`dsh-media-models test-connection error: ${message}`)
          return jsonResponse({ ok: false, category: 'invalid_request', latencyMs: 0, message }, status)
        }
      },
    },
  ]
}
