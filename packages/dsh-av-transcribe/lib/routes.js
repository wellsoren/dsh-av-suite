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
 * - GET  /api/dsh-av-transcribe/llm-options
 * - GET  /api/dsh-av-transcribe/asr-options
 * - GET  /api/dsh-av-transcribe/proofread-diff?taskId=...&base=...&target=...
 * - GET|HEAD /api/dsh-av-transcribe/audio?taskId=...  (HTTP Range 206 streaming)
 * - POST /api/dsh-av-transcribe/start                 (create a new transcription task)
 * - POST /api/dsh-av-transcribe/import-draft          (import existing transcript/subtitle draft)
 * - POST /api/dsh-av-transcribe/upload-audio          (stream audio/video upload for an imported task)
 * - POST /api/dsh-av-transcribe/probe-subtitles       (detect embedded subtitle tracks in local video)
 * - POST /api/dsh-av-transcribe/extract-subtitle      (extract embedded text subtitle track to SRT)
 * - POST /api/dsh-av-transcribe/draft                 (save human edited draft)
 * - POST /api/dsh-av-transcribe/reproofread           (re-run AI proofreading from cached ASR)
 * - POST /api/dsh-av-transcribe/confirm               (human confirmation + async format)
 * - POST /api/dsh-av-transcribe/reopen                (re-open confirmed task for editing)
 * - POST /api/dsh-av-transcribe/retry-format          (retry/rerun format on confirmed task)
 * - POST /api/dsh-av-transcribe/resume                (resume failed/cancelled task)
 * - POST /api/dsh-av-transcribe/rename                (update task displayTitle without moving source file)
 * - POST /api/dsh-av-transcribe/delete                (safely delete task directory, preserving original source)
 * - GET  /api/dsh-av-transcribe/lexicon               (list calibration lexicon & terminology)
 * - POST /api/dsh-av-transcribe/lexicon/upsert        (create or edit a lexicon entry)
 * - POST /api/dsh-av-transcribe/lexicon/status        (approve/reject/clear candidate entries)
 * - POST /api/dsh-av-transcribe/lexicon/delete        (delete a lexicon entry)
 * - POST /api/dsh-av-transcribe/lexicon/import        (import plain-text glossary)
 */
import { createReadStream, createWriteStream } from 'node:fs'
import { rm } from 'node:fs/promises'
import { Readable } from 'node:stream'

export const ROUTE_PREFIX = '/api/dsh-av-transcribe'
const MAX_UPLOAD_AUDIO_BYTES = 512 * 1024 * 1024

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
    case 'AV_LLM_OVERRIDE_INVALID':
    case 'AV_INVALID_ARGS':
    case 'AV_INVALID_SOURCE':
    case 'AV_INVALID_TERMS':
    case 'AV_SUBTITLE_UNSUPPORTED':
    case 'AV_SUBTITLE_EMPTY':
    case 'AV_PROFILE_NOT_FOUND':
    case 'AV_PROFILE_DISABLED':
    case 'AV_CREDENTIAL_MISSING':
    case 'AV_FFMPEG_INVALID':
    case 'AV_LLM_PROVIDER_MISSING':
    case 'AV_LLM_UNAVAILABLE':
    case 'AV_DISK_LOW':
    case 'AV_OUTPUT_UNWRITABLE':
      return 400
    case 'AV_TASK_NOT_FOUND':
    case 'AV_AUDIO_NOT_FOUND':
    case 'AV_ARTIFACT_MISSING':
    case 'AV_SUBTITLE_NOT_FOUND':
      return 404
    case 'AV_ALREADY_CONFIRMED':
    case 'AV_ASR_NOT_READY':
    case 'AV_NOT_CONFIRMED':
    case 'AV_TASK_BUSY':
    case 'AV_LOCK_BUSY':
      return 409
    case 'AV_AUDIO_INVALID':
      return 400
    case 'AV_MEDIA_SERVICE_INCOMPATIBLE':
      return 503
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
  const contentLen = Number(request.headers.get('content-length') ?? 0)
  if (Number.isFinite(contentLen) && contentLen > maxBytes) {
    throw Object.assign(new Error('Request body exceeds maximum allowed size'), { status: 413 })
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
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        throw Object.assign(new Error('Request body exceeds maximum allowed size'), { status: 413 })
      }
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
    }
    text = Buffer.concat(chunks, total).toString('utf8')
  } else {
    text = await request.text()
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw Object.assign(new Error('Request body exceeds maximum allowed size'), { status: 413 })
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
      path: `${ROUTE_PREFIX}/llm-options`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const url = new URL(request.url)
          const refresh = url.searchParams.get('refresh') === '1' || url.searchParams.get('refresh') === 'true'
          const data = await orchestrator.listLlmOptions({ refresh })
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'GET /llm-options')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/asr-options`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => {
        try {
          const data = await orchestrator.listAsrOptions()
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'GET /asr-options')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/proofread-diff`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const url = new URL(request.url)
          const taskId = String(url.searchParams.get('taskId') ?? '').trim()
          const base = String(url.searchParams.get('base') ?? 'primary').trim()
          const target = String(url.searchParams.get('target') ?? 'current').trim()
          const data = await orchestrator.getProofreadDiff({ taskId, base, target })
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'GET /proofread-diff')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/start`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const source = typeof body.source === 'string' ? body.source.trim() : ''
          if (!source) {
            throw Object.assign(new Error('source path is required'), { status: 400, code: 'AV_INVALID_SOURCE' })
          }
          if (body.until !== undefined && body.until !== '' && body.until !== 'asr' && body.until !== 'proofread') {
            throw Object.assign(new Error('until must be "asr" or "proofread"'), { status: 400, code: 'AV_INVALID_ARGS' })
          }
          const until = body.until === 'asr' ? 'asr' : 'proofread'
          const res = await orchestrator.startOrResume({
            source,
            primaryProfile: typeof body.primaryProfile === 'string' && body.primaryProfile.trim() ? body.primaryProfile.trim() : undefined,
            termsPath: typeof body.termsPath === 'string' && body.termsPath.trim() ? body.termsPath.trim() : undefined,
            language: typeof body.language === 'string' && body.language.trim() ? body.language.trim() : undefined,
            until,
            forceNew: Boolean(body.forceNew),
            proofreadOverride: body.proofreadOverride && typeof body.proofreadOverride === 'object' ? body.proofreadOverride : null,
          })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /start')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/import-draft`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const res = await orchestrator.importDraft({
            title: typeof body.title === 'string' ? body.title : '',
            filename: typeof body.filename === 'string' ? body.filename : '',
            text: typeof body.text === 'string' ? body.text : '',
            format: typeof body.format === 'string' && body.format.trim() ? body.format.trim() : 'auto',
            audioSource: typeof body.audioSource === 'string' ? body.audioSource.trim() : '',
            termsPath: typeof body.termsPath === 'string' ? body.termsPath.trim() : '',
            runProofread: body.runProofread !== false,
            proofreadOverride: body.proofreadOverride && typeof body.proofreadOverride === 'object' ? body.proofreadOverride : null,
          })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /import-draft')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/upload-audio`,
      methods: ['POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        let tempFilePath = null
        let ws = null
        let wsClosed = null
        try {
          const url = new URL(request.url)
          const taskId = String(url.searchParams.get('taskId') ?? '').trim()
          const filename = String(url.searchParams.get('filename') ?? '').trim()
          const target = await orchestrator.prepareAudioUploadTarget(taskId, filename)
          tempFilePath = target.tempFilePath

          const contentLen = Number(request.headers.get('content-length') ?? 0)
          if (Number.isFinite(contentLen) && contentLen > MAX_UPLOAD_AUDIO_BYTES) {
            throw Object.assign(new Error('Uploaded audio exceeds 512 MB limit'), { status: 413, code: 'AV_AUDIO_TOO_LARGE' })
          }

          if (!request.body) {
            throw Object.assign(new Error('Empty audio upload body'), { status: 400, code: 'AV_AUDIO_EMPTY' })
          }

          ws = createWriteStream(tempFilePath)
          let streamError = null
          ws.on('error', (err) => {
            streamError = err
          })
          wsClosed = new Promise((resolve) => {
            ws.once('close', resolve)
          })
          let total = 0
          const reader = request.body.getReader()
          try {
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              if (streamError) throw streamError
              total += value.byteLength
              if (total > MAX_UPLOAD_AUDIO_BYTES) {
                await reader.cancel().catch(() => {})
                throw Object.assign(new Error('Uploaded audio exceeds 512 MB limit'), { status: 413, code: 'AV_AUDIO_TOO_LARGE' })
              }
              if (!ws.write(value)) {
                await new Promise((resolve, reject) => {
                  if (streamError) return reject(streamError)
                  const onDrain = () => {
                    ws.off('error', onErr)
                    resolve()
                  }
                  const onErr = (err) => {
                    ws.off('drain', onDrain)
                    reject(err)
                  }
                  ws.once('drain', onDrain)
                  ws.once('error', onErr)
                })
              }
            }
            if (streamError) throw streamError
            await new Promise((resolve, reject) => {
              ws.end((err) => (err ? reject(err) : resolve()))
            })
            if (streamError) throw streamError
          } catch (err) {
            await reader.cancel().catch(() => {})
            ws.destroy()
            throw err
          }

          if (total === 0) {
            throw Object.assign(new Error('Empty audio upload body'), { status: 400, code: 'AV_AUDIO_EMPTY' })
          }

          const res = await orchestrator.attachUploadedAudio({
            taskId,
            tempFilePath,
            originalFilename: filename,
          })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /upload-audio')
        } finally {
          if (ws && !ws.destroyed) {
            ws.destroy()
          }
          if (wsClosed) {
            await wsClosed.catch(() => {})
          }
          if (tempFilePath) {
            await rm(tempFilePath, { force: true }).catch(() => {})
          }
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/probe-subtitles`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const source = typeof body.source === 'string' ? body.source.trim() : ''
          const res = await orchestrator.probeSubtitles({ source })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /probe-subtitles')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/extract-subtitle`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const source = typeof body.source === 'string' ? body.source.trim() : ''
          const rawIdx = body.streamIndex
          if (rawIdx !== undefined && rawIdx !== null && (!Number.isInteger(rawIdx) || rawIdx < 0)) {
            throw Object.assign(new Error('streamIndex must be a non-negative integer'), { status: 400, code: 'AV_INVALID_ARGS' })
          }
          const streamIndex = Number.isInteger(rawIdx) && rawIdx >= 0 ? rawIdx : undefined
          const res = await orchestrator.extractSubtitle({ source, streamIndex })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /extract-subtitle')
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
      path: `${ROUTE_PREFIX}/reproofread`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : ''
          const llmOverride = body.llmOverride && typeof body.llmOverride === 'object' ? body.llmOverride : null
          const res = await orchestrator.reproofread({ taskId, llmOverride })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /reproofread')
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
          const formatOverride = body.formatOverride && typeof body.formatOverride === 'object' ? body.formatOverride : null
          const res = await orchestrator.confirmTask({
            taskId,
            choice,
            editedText,
            formatOverride,
            operator: 'user',
          })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /confirm')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/reopen`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : ''
          const res = await orchestrator.reopenForEdit({ taskId, operator: 'user' })
          return jsonResponse({ ok: true, ...res }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /reopen')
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
          const llmOverride = body.llmOverride && typeof body.llmOverride === 'object' ? body.llmOverride : null
          const force = Boolean(body.force)
          const res = await orchestrator.retryFormat({ taskId, llmOverride, force })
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
    {
      path: `${ROUTE_PREFIX}/rename`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : ''
          const res = await orchestrator.renameTask({
            taskId,
            displayTitle: typeof body.displayTitle === 'string' ? body.displayTitle : '',
            reset: Boolean(body.reset),
          })
          return jsonResponse(res, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /rename')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/delete`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : ''
          const res = await orchestrator.deleteTask({ taskId })
          return jsonResponse(res, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /delete')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/lexicon`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => {
        try {
          const data = await orchestrator.getLexicon()
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'GET /lexicon')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/lexicon/upsert`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const data = await orchestrator.upsertLexicon(body)
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /lexicon/upsert')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/lexicon/status`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const data = await orchestrator.updateLexiconEntryStatus({
            ids: Array.isArray(body.ids) ? body.ids : [],
            action: typeof body.action === 'string' ? body.action.trim() : 'activate',
          })
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /lexicon/status')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/lexicon/delete`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          const data = await orchestrator.removeLexiconEntry({
            id: typeof body.id === 'string' ? body.id.trim() : '',
          })
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /lexicon/delete')
        }
      },
    },
    {
      path: `${ROUTE_PREFIX}/lexicon/import`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request)
          if (
            body.defaultStatus !== undefined &&
            body.defaultStatus !== '' &&
            body.defaultStatus !== 'active' &&
            body.defaultStatus !== 'candidate'
          ) {
            throw Object.assign(new Error('defaultStatus must be "active" or "candidate"'), { status: 400, code: 'AV_INVALID_ARGS' })
          }
          const data = await orchestrator.importLexicon({
            text: typeof body.text === 'string' ? body.text : '',
            defaultStatus: body.defaultStatus === 'candidate' ? 'candidate' : 'active',
          })
          return jsonResponse({ ok: true, ...data }, 200)
        } catch (err) {
          return errorResponse(err, logger, 'POST /lexicon/import')
        }
      },
    },
  ]
}
