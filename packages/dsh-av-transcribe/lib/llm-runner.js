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
  if (
    status === 403 &&
    !/model.*(permission|access|forbidden|not allowed|unavailable|quota|region)/i.test(msg) &&
    !/(permission|access|forbidden|not allowed|unavailable|quota|region).*model/i.test(msg)
  ) {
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
    const delay = Math.max(0, ms)
    if (signal) {
      let t
      const onAbort = () => {
        clearTimeout(t)
        const err = new Error('aborted')
        err.name = 'AbortError'
        reject(err)
      }
      signal.addEventListener('abort', onAbort, { once: true })
      t = setTimeout(() => {
        signal.removeEventListener('abort', onAbort)
        resolve()
      }, delay)
      t.unref?.()
      return
    }
    const t = setTimeout(resolve, delay)
    t.unref?.()
  })
}

/**
 * Call `ctx.llm.stream()` once without `tools`, collecting text, usage, and finish reason.
 */
const DEFAULT_LLM_REQUEST_TIMEOUT_MS = 180_000

async function callStreamOnce(llm, { provider, model, system, prompt, signal, timeoutMs = DEFAULT_LLM_REQUEST_TIMEOUT_MS }) {
  let text = ''
  let sawTextDelta = false
  let blockEndText = ''
  let usage
  let finishReason = 'unknown'
  let finishFailure
  const timeoutSignal =
    typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0
      ? AbortSignal.timeout(timeoutMs)
      : null
  const reqSignal = timeoutSignal
    ? (signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal)
    : signal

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
    signal: reqSignal,
  })

  try {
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
  } catch (err) {
    if (timeoutSignal?.aborted && !signal?.aborted) {
      const timeoutErr = new Error(`LLM stream timed out after ${timeoutMs}ms`)
      timeoutErr.code = 'TIMEOUT'
      throw timeoutErr
    }
    throw err
  }

  if (!sawTextDelta && blockEndText) {
    text = blockEndText
  }

  // Check per-request timeout BEFORE finishReason === 'aborted': DSH llm.stream reports
  // AbortSignal.timeout() as finish { reason: 'aborted' }, which must retry/fallback as TIMEOUT
  // instead of masquerading as a caller AbortError that cancels the whole task.
  if (timeoutSignal?.aborted && !signal?.aborted) {
    const err = new Error(`LLM stream timed out after ${timeoutMs}ms`)
    err.code = 'TIMEOUT'
    throw err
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
 * Supports both cross-provider `candidates: [{ provider, model }]` and legacy `{ provider, models }`.
 * Starts from the last verified successful candidate in this task instead of resetting
 * to index 0 on every unit, reducing cross-chunk style drift and wasted retries.
 */
export function createStickyLlmRunner({
  llm,
  provider,
  models,
  candidates: rawCandidates,
  maxAttemptsPerModel = 2,
  initialStickyModel,
  initialStickyKey,
  sleepFn = defaultSleep,
  requestTimeoutMs = DEFAULT_LLM_REQUEST_TIMEOUT_MS,
}) {
  const candidateList = []
  const seenKeys = new Set()
  const pushCandidate = (p, m) => {
    const prov = String(p ?? '').trim()
    const mod = String(m ?? '').trim()
    if (!prov || !mod) return
    const key = `${prov}/${mod}`
    if (seenKeys.has(key)) return
    seenKeys.add(key)
    candidateList.push({ provider: prov, model: mod, key })
  }
  if (Array.isArray(rawCandidates) && rawCandidates.length > 0) {
    for (const c of rawCandidates) {
      if (c && typeof c === 'object') pushCandidate(c.provider, c.model)
    }
  } else if (Array.isArray(models)) {
    for (const m of models) pushCandidate(provider, m)
  }

  let sticky = null
  if (initialStickyKey) {
    sticky = candidateList.find((c) => c.key === initialStickyKey) ?? null
  }
  if (!sticky && initialStickyModel) {
    sticky = candidateList.find((c) => c.model === initialStickyModel && (!provider || c.provider === provider)) ?? null
  }
  if (!sticky && candidateList.length > 0) {
    sticky = candidateList[0]
  }

  const switches = []
  const failedAuthProviders = new Set()

  function orderedCandidates() {
    if (!sticky) return [...candidateList]
    const idx = candidateList.findIndex((c) => c.key === sticky.key)
    if (idx <= 0) return [...candidateList]
    return [...candidateList.slice(idx), ...candidateList.slice(0, idx)]
  }

  /**
   * Run one unit through the ordered sticky model chain with optional output validator.
   */
  async function runUnit({ unitId, system, prompt, validate, signal }) {
    const candidates = orderedCandidates()
    const attempts = []
    let lastAuthError = null

    for (const cand of candidates) {
      // Skip remaining models on a provider that already failed with shared auth error (401/403),
      // while still allowing fallback to other providers in the candidate chain.
      if (failedAuthProviders.has(cand.provider)) continue

      for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt += 1) {
        const startedAt = Date.now()
        try {
          const res = await callStreamOnce(llm, {
            provider: cand.provider,
            model: cand.model,
            system,
            prompt,
            signal,
            timeoutMs: requestTimeoutMs,
          })
          const check = typeof validate === 'function' ? validate(res.text) : { ok: Boolean(res.text.trim()) }
          attempts.push({
            unitId,
            provider: cand.provider,
            model: cand.model,
            attempt,
            ok: Boolean(check.ok),
            durationMs: Date.now() - startedAt,
            ...(res.usage ? { usage: res.usage } : {}),
            ...(check.ok ? {} : { reason: check.reason || 'validation_failed' }),
          })
          if (check.ok) {
            if (!sticky || sticky.key !== cand.key) {
              switches.push({
                unitId,
                from: sticky?.key ?? null,
                to: cand.key,
              })
              sticky = cand
            }
            return {
              ok: true,
              provider: cand.provider,
              model: cand.model,
              stickyKey: cand.key,
              text: res.text,
              usage: res.usage,
              check,
              attempts,
            }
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
            provider: cand.provider,
            model: cand.model,
            attempt,
            ok: false,
            durationMs: Date.now() - startedAt,
            errorCode: err?.code ?? null,
            httpStatus: err?.status ?? err?.failure?.status ?? null,
            reason: String(err?.message ?? err).slice(0, 300),
          })
          if (fatalAuth) {
            failedAuthProviders.add(cand.provider)
            lastAuthError = err
            break
          }
          if (isRetryableLlmFailure(err) && attempt < maxAttemptsPerModel) {
            await sleepFn(500 * attempt, signal)
            continue
          }
          break
        }
      }
    }

    const remainingNonAuth = attempts.some((a) => !a.ok && !failedAuthProviders.has(a.provider))
    const allFailedByAuth = candidateList.length > 0 && candidateList.every((c) => failedAuthProviders.has(c.provider))
    const lastAttempt = attempts.length > 0 ? attempts[attempts.length - 1] : null

    return {
      ok: false,
      authFailed: allFailedByAuth && !remainingNonAuth,
      failedTarget: lastAttempt ? { provider: lastAttempt.provider, model: lastAttempt.model, httpStatus: lastAttempt.httpStatus, reason: lastAttempt.reason } : null,
      error: allFailedByAuth && lastAuthError
        ? String(lastAuthError.message ?? lastAuthError)
        : (lastAttempt
          ? `All configured models failed (last ${lastAttempt.provider}/${lastAttempt.model}: ${lastAttempt.reason || 'unknown'})`
          : 'All configured models failed'),
      attempts,
    }
  }

  return {
    runUnit,
    getStickyProvider: () => sticky?.provider ?? null,
    getStickyModel: () => sticky?.model ?? null,
    getStickyKey: () => sticky?.key ?? null,
    getSwitches: () => [...switches],
  }
}
