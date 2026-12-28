/**
 * Authenticated same-origin HTTP route for the dsh-media-models sidebar UI.
 * Registered via `ctx.connection.fetch.register()`, which automatically enforces
 * DSH's Host/Origin trust checks and owner-only authentication (works identically
 * on localhost, LAN, Desktop, and behind reverse proxies with --trusted-host).
 *
 * Security invariants:
 * - Never accepts or returns raw API keys.
 * - Never exposes credentials.set/unset (the UI uses DSH standard ctx.remote.credentials).
 */
import { redactSecret } from './errors.js'

export const ROUTE_PREFIX = '/api/dsh-media-models'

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
  const text = await request.text()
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
        try {
          const body = await readJsonBody(request)
          // Strictly whitelist fields; never accept raw secret/apiKey/token fields.
          const payload = {
            mode: body.mode === 'transcribe' ? 'transcribe' : 'models',
            signal: request.signal,
          }
          if (typeof body.profileId === 'string' && body.profileId.trim()) {
            payload.profileId = body.profileId.trim()
          } else {
            if (typeof body.baseURL === 'string') payload.baseURL = body.baseURL
            if (typeof body.model === 'string') payload.model = body.model
            if (typeof body.adapter === 'string') payload.adapter = body.adapter
            if (typeof body.credentialRef === 'string') payload.credentialRef = body.credentialRef
          }
          const result = await service.testConnection(payload)
          return jsonResponse(result, 200)
        } catch (err) {
          const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500
          const message = redactSecret(err)
          logger?.warn?.(`dsh-media-models test-connection error: ${message}`)
          return jsonResponse({ ok: false, category: 'invalid_request', latencyMs: 0, message }, status)
        }
      },
    },
  ]
}
