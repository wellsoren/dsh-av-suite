/**
 * Streaming LLM runner over `ctx.llm.stream`.
 *
 * Security & reliability invariants:
 * - NEVER passes `tools` to the LLM (proofread/format models return text only).
 * - Handles both thrown exceptions AND in-band `finish { reason: 'error' | 'aborted' }`.
 * - Implements task-level sticky model selection across units.
 */

function isSharedAuthFailure(err) {
  const status = err?.status ?? err?.failure?.status
  const code = String(err?.code ?? err?.failure?.code ?? '').toLowerCase()
  const msg = String(err?.message ?? err?.failure?.message ?? '').toLowerCase()
  if (status === 401) return true
  if (status === 403 && !/model.*(permission|access|forbidden|not allowed|unavailable)/i.test(msg)) {
    return true
  }
  return code === 'auth' || code === 'unauthorized' || code === 'invalid_api_key'
}

function isRetryableLlmFailure(err) {
  if (isSharedAuthFailure(err)) return false
  const status = err?.status ?? err?.failure?.status
  if (status === 429) return true
  if (typeof status === 'number' && status >= 500 && status <= 599) return true
  const code = String(err?.code ?? err?.failure?.code ?? '').toLowerCase()
  return /rate_limit|timeout|transient|overloaded|network/.test(code)
}

function defaultSleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const err = new Error('aborted')
      err.name = 'AbortError'
      return reject(err)
    }
    const t = setTimeout(resolve, Math.max(0, ms))
    t.unref?.()
    if (signal) {
      const onAbort = () => {
        clearTimeout(t)
        const err = new Error('aborted')
        err.name = 'AbortError'
        reject(err)
      }
      signal.addEventListener('abort', onAbort, { once: true })
    }
  })
}

/**
 * Call `ctx.llm.stream()` once without `tools`, collecting text, usage, and finish reason.
 */
async function callStreamOnce(llm, { provider, model, system, prompt, signal }) {
  let text = ''
  let sawTextDelta = false
  let blockEndText = ''
  let usage
  let finishReason = 'unknown'
  let finishFailure

  // Explicitly omit `tools` so untrusted transcripts can never invoke tool calls.
  const stream = llm.stream({
    provider,
    model,
    system,
    messages: [
      {
        role: 'user',
        content: [{ type: 'text', text: prompt }],
      },
    ],
    signal,
  })

  for await (const chunk of stream) {
    if (!chunk || typeof chunk !== 'object') continue
    if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
      sawTextDelta = true
      text += chunk.text
    } else if (chunk.type === 'block-end' && chunk.block?.type === 'text' && typeof chunk.block.text === 'string') {
      blockEndText += chunk.block.text
    } else if (chunk.type === 'usage') {
      usage = chunk.usage
    } else if (chunk.type === 'finish') {
      // DSH 0.3+ sends `chunk.reason` as `{ kind, failure? }`; keep string fallback for older test doubles.
      if (typeof chunk.reason === 'string') {
        finishReason = chunk.reason
        if (chunk.failure) finishFailure = chunk.failure
      } else if (chunk.reason && typeof chunk.reason === 'object') {
        finishReason = chunk.reason.kind ?? 'unknown'
        if (chunk.reason.failure || chunk.failure) {
          finishFailure = chunk.reason.failure ?? chunk.failure
        }
      }
    }
  }

  if (!sawTextDelta && blockEndText) {
    text = blockEndText
  }

  if (finishReason === 'aborted' || signal?.aborted) {
    const err = new Error(finishFailure?.message || 'LLM stream aborted')
    err.name = 'AbortError'
    throw err
  }
  if (finishReason === 'error') {
    const err = new Error(finishFailure?.message || 'LLM stream finished with error')
    err.code = finishFailure?.code
    err.status = finishFailure?.status
    err.failure = finishFailure
    throw err
  }
  if (finishReason === 'length' || finishReason === 'max-tokens') {
    const err = new Error('LLM output truncated (finish reason: length)')
    err.code = 'TRUNCATED'
    throw err
  }

  return { text, usage, finishReason }
}

/**
 * Create a sticky-model runner scoped to one task/stage.
 * Starts from the last verified successful model in this task instead of resetting
 * to `models[0]` on every unit, reducing cross-chunk style drift and wasted retries.
 */
export function createStickyLlmRunner({
  llm,
  provider,
  models,
  maxAttemptsPerModel = 2,
  initialStickyModel,
  sleepFn = defaultSleep,
}) {
  const modelList = Array.isArray(models) ? models.filter(Boolean) : []
  let stickyModel = initialStickyModel && modelList.includes(initialStickyModel) ? initialStickyModel : modelList[0]
  const switches = []

  function orderedModels() {
    if (!stickyModel || !modelList.includes(stickyModel)) return [...modelList]
    const idx = modelList.indexOf(stickyModel)
    return [...modelList.slice(idx), ...modelList.slice(0, idx)]
  }

  /**
   * Run one unit through the ordered sticky model chain with optional output validator.
   */
  async function runUnit({ unitId, system, prompt, validate, signal }) {
    const candidates = orderedModels()
    const attempts = []
    let authFatalError = null

    for (const model of candidates) {
      for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt += 1) {
        const startedAt = Date.now()
        try {
          const res = await callStreamOnce(llm, { provider, model, system, prompt, signal })
          const check = typeof validate === 'function' ? validate(res.text) : { ok: Boolean(res.text.trim()) }
          attempts.push({
            unitId,
            provider,
            model,
            attempt,
            ok: Boolean(check.ok),
            durationMs: Date.now() - startedAt,
            ...(res.usage ? { usage: res.usage } : {}),
            ...(check.ok ? {} : { reason: check.reason || 'validation_failed' }),
          })
          if (check.ok) {
            if (stickyModel !== model) {
              switches.push({ unitId, from: stickyModel, to: model })
              stickyModel = model
            }
            return { ok: true, model, text: res.text, usage: res.usage, check, attempts }
          }
          // Output failed validation guard — move directly to next model
          break
        } catch (err) {
          if (err?.name === 'AbortError' || signal?.aborted) {
            throw err
          }
          const fatalAuth = isSharedAuthFailure(err)
          attempts.push({
            unitId,
            provider,
            model,
            attempt,
            ok: false,
            durationMs: Date.now() - startedAt,
            errorCode: err?.code ?? null,
            httpStatus: err?.status ?? err?.failure?.status ?? null,
            reason: String(err?.message ?? err).slice(0, 300),
          })
          if (fatalAuth) {
            authFatalError = err
            break
          }
          if (isRetryableLlmFailure(err) && attempt < maxAttemptsPerModel) {
            await sleepFn(500 * attempt, signal)
            continue
          }
          break
        }
      }
      if (authFatalError) break
    }

    return {
      ok: false,
      authFailed: Boolean(authFatalError),
      error: authFatalError
        ? String(authFatalError.message ?? authFatalError)
        : (attempts.length > 0
          ? `All configured models failed (last: ${attempts[attempts.length - 1].reason || 'unknown'})`
          : 'All configured models failed'),
      attempts,
    }
  }

  return {
    runUnit,
    getStickyModel: () => stickyModel,
    getSwitches: () => [...switches],
  }
}
