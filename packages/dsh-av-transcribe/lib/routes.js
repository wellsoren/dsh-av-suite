/**
 * Authenticated same-origin HTTP routes for the dsh-av-transcribe Human Proofreading Workbench.
 *
 * Registered via `ctx.connection.fetch.register()`, which enforces DSH's Host/Origin trust
 * checks and owner-only authentication automatically (works on localhost, LAN, Desktop, and
 * behind reverse proxies with --trusted-host).
 *
 * Endpoints:
 * - GET  /api/dsh-av-transcribe/tasks
 * - GET  /api/dsh-av-transcribe/task?taskId=...
 * - GET|HEAD /api/dsh-av-transcribe/audio?taskId=...  (HTTP Range 206 streaming)
 * - POST /api/dsh-av-transcribe/draft                 (save human edited draft)
 * - POST /api/dsh-av-transcribe/confirm               (human confirmation + async format)
 * - POST /api/dsh-av-transcribe/retry-format          (retry format on confirmed task)
 * - POST /api/dsh-av-transcribe/resume                (resume failed/cancelled task)
 */
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'

export const ROUTE_PREFIX = '/api/dsh-av-transcribe'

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

function errorStatusFromCode(code) {
  switch (code) {
    case 'AV_INVALID_TASK_ID':
    case 'AV_CONFIRM_INVALID':
    case 'AV_DRAFT_EMPTY':
    case 'AV_CONFIG_INVALID':
      return 400
    case 'AV_TASK_NOT_FOUND':
    case 'AV_AUDIO_NOT_FOUND':
    case 'AV_ARTIFACT_MISSING':
      return 404
    case 'AV_ALREADY_CONFIRMED':
    case 'AV_ASR_NOT_READY':
    case 'AV_NOT_CONFIRMED':
      return 409
    default:
      return 500
  }
}

function errorResponse(err, logger, label) {
  const explicit = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : null
  const status = explicit ?? errorStatusFromCode(err?.code)
  const message = String(err?.message ?? err)
  if (status >= 500) {
    logger?.warn?.(`dsh-av-transcribe ${label} error: ${message}`)
  }
  return jsonResponse({ ok: false, code: err?.code ?? 'AV_ERROR', message }, status)
}

async function readJsonBody(request, maxBytes = 10 * 1024 * 1024) {
  const text = await request.text()
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw Object.assign(new Error('Request body exceeds maximum allowed size'), { status: 413 })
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
 * Parse a single RFC 7233 byte range header (`bytes=start-end`, `bytes=start-`, `bytes=-suffix`).
 */
export function parseByteRange(rangeHeader, totalSize) {
  if (!rangeHeader || !Number.isFinite(totalSize) || totalSize <= 0) return null
  const m = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader).trim())
  if (!m) return { invalid: true }
  const [, rawStart, rawEnd] = m
  if (rawStart === '' && rawEnd === '') return { invalid: true }

  let start
  let end
  if (rawStart === '') {
    const suffix = Number(rawEnd)
    if (!Number.isInteger(suffix) || suffix <= 0) return { invalid: true }
    start = Math.max(0, totalSize - suffix)
    end = totalSize - 1
  } else {
    start = Number(rawStart)
    end = rawEnd === '' ? totalSize - 1 : Number(rawEnd)
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= totalSize || end < start) {
      return { invalid: true }
    }
    end = Math.min(end, totalSize - 1)
  }
  return { start, end }
}

/**
 * Create authenticated route definitions bound to the orchestrator.
 */
export function createAvTranscribeRoutes({ orchestrator, logger }) {
  return [
    {
      path: `${ROUTE_PREFIX}/tasks`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const url = new URL(request.url)
          const rawLimit = Number(url.searchParams.get('limit') ?? 50)
          const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 50
          const data = await orchestrator.listTasksDetail({ limit })
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'GET /tasks')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/task`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const url = new URL(request.url)
          const taskId = String(url.searchParams.get('taskId') ?? '').trim()
          const data = await orchestrator.getTaskDetail({ taskId })
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'GET /task')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/audio`,
      methods: ['GET', 'HEAD'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const url = new URL(request.url)
          const taskId = String(url.searchParams.get('taskId') ?? '').trim()
          const info = await orchestrator.getAudioFileInfo({ taskId })
          const baseHeaders = {
            'Content-Type': info.contentType,
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'private, no-cache',
            'X-Content-Type-Options': 'nosniff',
          }

          const rangeHeader = request.headers.get('range')
          if (rangeHeader) {
            const parsed = parseByteRange(rangeHeader, info.sizeBytes)
            if (parsed?.invalid) {
              return new Response(null, {
                status: 416,
                headers: {
                  ...baseHeaders,
                  'Content-Range': `bytes */${info.sizeBytes}`,
                },
              })
            }
            if (parsed) {
              const chunkSize = parsed.end - parsed.start + 1
              const headers = {
                ...baseHeaders,
                'Content-Range': `bytes ${parsed.start}-${parsed.end}/${info.sizeBytes}`,
                'Content-Length': String(chunkSize),
              }
              if (request.method === 'HEAD') {
                return new Response(null, { status: 206, headers })
              }
              const stream = Readable.toWeb(createReadStream(info.path, { start: parsed.start, end: parsed.end }))
              return new Response(stream, { status: 206, headers })
            }
          }

          const headers = {
            ...baseHeaders,
            'Content-Length': String(info.sizeBytes),
          }
          if (request.method === 'HEAD') {
            return new Response(null, { status: 200, headers })
          }
          const stream = Readable.toWeb(createReadStream(info.path))
          return new Response(stream, { status: 200, headers })
        } catch (err) {
          return errorResponse(err, logger, 'GET /audio')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/draft`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : ''
          const text = typeof body.text === 'string' ? body.text : ''
          const res = await orchestrator.saveHumanDraft({ taskId, text, operator: 'user' })
          return jsonResponse(res, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /draft')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/confirm`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : ''
          const choice = typeof body.choice === 'string' ? body.choice.trim().toLowerCase() : 'draft'
          const editedText = typeof body.editedText === 'string' ? body.editedText : undefined
          const res = await orchestrator.confirmTask({
            taskId,
            choice,
            editedText,
            operator: 'user',
          })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /confirm')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/retry-format`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : ''
          const res = await orchestrator.retryFormat({ taskId })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /retry-format')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/resume`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : ''
          const res = await orchestrator.startOrResume({ taskId })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /resume')
        }
      },
    },
  ]
}
