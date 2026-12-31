/**
 * Persistent calibration lexicon & terminology glossary for dsh-av-transcribe.
 *
 * Stored at `<outputRoot>/lexicon.json` using atomic writes.
 * Entries have two statuses:
 * - `active`: human-approved / manually added / imported terminology. Reused in ASR prompts
 *   and conservative LLM proofreading prompts.
 * - `candidate`: automatically extracted short replacements from LLM proofreading diffs or
 *   human edits. Kept separate until approved so occasional LLM mistakes never self-pollute
 *   the active lexicon.
 */
import { randomBytes } from 'node:crypto'
import { join, resolve } from 'node:path'
import { atomicWriteJson, readJsonIfExists } from './fs-utils.js'
import { computeTokenDiff, normalizeForMatch } from './merge.js'

const LEXICON_FILENAME = 'lexicon.json'
const LEXICON_VERSION = 1
const MAX_ENTRIES = 2000
const MAX_WRONG_PER_ENTRY = 20
const MAX_TERM_LEN = 48
const MAX_CANDIDATE_TOKEN_LEN = 16
const MAX_NOTE_LEN = 160
const SENTENCE_PUNCT_RE = /(?:[。！？!?；;\n\r]|(?<![A-Za-z0-9])\.(?![A-Za-z0-9]))/
const PURE_NUMBER_RE = /^[\d.,:/%\s-]+$/
const VALID_SOURCES = new Set(['manual', 'terms_import', 'human_diff', 'llm'])
const VALID_STATUSES = new Set(['active', 'candidate'])

// Simple per-outputRoot write serialization queue to avoid lost updates on concurrent routes.
const writeQueues = new Map()

function withLexiconWriteLock(outputRoot, fn) {
  const key = resolve(String(outputRoot ?? ''))
  const prev = writeQueues.get(key) ?? Promise.resolve()
  const next = prev.then(fn, fn)
  const tail = next.catch(() => {})
  writeQueues.set(key, tail)
  tail.finally(() => {
    if (writeQueues.get(key) === tail) writeQueues.delete(key)
  })
  return next
}

export function lexiconPath(outputRoot) {
  return join(String(outputRoot ?? ''), LEXICON_FILENAME)
}

function makeEntryId() {
  return `lx_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`
}

function cleanTerm(raw, maxLen = MAX_TERM_LEN) {
  return String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

function normalizeWrongList(rawWrong, correct) {
  const list = Array.isArray(rawWrong)
    ? rawWrong
    : typeof rawWrong === 'string'
      ? rawWrong.split(/[,，、;；\n]+/)
      : []
  const corrNorm = normalizeForMatch(correct)
  const seen = new Set()
  const out = []
  for (const item of list) {
    const cleaned = cleanTerm(item, MAX_TERM_LEN)
    if (!cleaned) continue
    const norm = normalizeForMatch(cleaned)
    if (!norm || norm === corrNorm || seen.has(norm)) continue
    seen.add(norm)
    out.push(cleaned)
    if (out.length >= MAX_WRONG_PER_ENTRY) break
  }
  return out
}

function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const correct = cleanTerm(raw.correct)
  if (!correct) return null
  const source = VALID_SOURCES.has(raw.source) ? raw.source : 'manual'
  const status = VALID_STATUSES.has(raw.status) ? raw.status : 'active'
  const wrong = normalizeWrongList(raw.wrong, correct)
  const note = cleanTerm(raw.note ?? '', MAX_NOTE_LEN)
  const count = Number.isInteger(raw.count) && raw.count > 0 ? raw.count : 1
  const now = new Date().toISOString()
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : makeEntryId(),
    correct,
    wrong,
    source,
    status,
    ...(note ? { note } : {}),
    count,
    ...(typeof raw.lastTaskId === 'string' && raw.lastTaskId.trim() ? { lastTaskId: raw.lastTaskId.trim() } : {}),
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.trim() ? raw.updatedAt.trim() : now,
  }
}

function sortEntries(entries) {
  return [...entries].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1
    const timeCmp = String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? ''))
    if (a.status === 'candidate') {
      if ((b.count ?? 1) !== (a.count ?? 1)) return (b.count ?? 1) - (a.count ?? 1)
    }
    return timeCmp
  })
}

export function summarizeLexicon(entries) {
  let activeCount = 0
  let candidateCount = 0
  let mappingCount = 0
  for (const e of entries) {
    if (e.status === 'active') {
      activeCount += 1
      if (e.wrong?.length) mappingCount += e.wrong.length
    } else if (e.status === 'candidate') {
      candidateCount += 1
    }
  }
  return {
    total: entries.length,
    activeCount,
    candidateCount,
    mappingCount,
  }
}

export async function loadLexicon(outputRoot) {
  if (!outputRoot) {
    return { version: LEXICON_VERSION, updatedAt: null, entries: [], stats: summarizeLexicon([]) }
  }
  // Only treat ENOENT (undefined) as an empty lexicon; surface parse/permission errors so
  // subsequent write operations never silently wipe existing entries.
  const raw = await readJsonIfExists(lexiconPath(outputRoot))
  if (raw === undefined) {
    return { version: LEXICON_VERSION, updatedAt: null, entries: [], stats: summarizeLexicon([]) }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`Lexicon file is corrupted (expected JSON object): ${lexiconPath(outputRoot)}`)
  }
  const entries = Array.isArray(raw?.entries)
    ? raw.entries.map(normalizeEntry).filter(Boolean)
    : []
  const sorted = sortEntries(entries)
  return {
    version: LEXICON_VERSION,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : null,
    entries: sorted,
    stats: summarizeLexicon(sorted),
  }
}

async function saveLexiconEntries(outputRoot, entries) {
  const trimmed = sortEntries(entries).slice(0, MAX_ENTRIES)
  const payload = {
    version: LEXICON_VERSION,
    updatedAt: new Date().toISOString(),
    entries: trimmed,
  }
  await atomicWriteJson(lexiconPath(outputRoot), payload)
  return {
    ...payload,
    stats: summarizeLexicon(trimmed),
  }
}

/**
 * Extract clean, reusable short replacement pairs from a before -> after transcript diff.
 * Filters out punctuation-only changes, insertions/deletions, long rewrites, and pure numbers.
 */
export function extractCorrectionPairs(beforeText, afterText, { maxPairs = 30, maxLen = MAX_CANDIDATE_TOKEN_LEN } = {}) {
  const src = String(beforeText ?? '')
  const dst = String(afterText ?? '')
  if (!src.trim() || !dst.trim() || src === dst) return []

  const diff = computeTokenDiff(src, dst)
  if (!diff || !Array.isArray(diff.segments)) return []

  const counts = new Map()
  for (const seg of diff.segments) {
    if (seg.op !== 'rep') continue
    const wrong = String(seg.a ?? '').trim()
    const correct = String(seg.b ?? '').trim()
    if (!wrong || !correct) continue
    if (SENTENCE_PUNCT_RE.test(wrong) || SENTENCE_PUNCT_RE.test(correct)) continue

    // Strip wrapping punctuation/spaces for cleaner reusable terms
    const cleanW = wrong.replace(/^[\s"'“”‘’「」『』《》【】（）(),，、:：]+|[\s"'“”‘’「」『』《》【】（）(),，、:：]+$/g, '').trim()
    const cleanC = correct.replace(/^[\s"'“”‘’「」『』《》【】（）(),，、:：]+|[\s"'“”‘’「」『』《》【】（）(),，、:：]+$/g, '').trim()
    if (!cleanW || !cleanC) continue

    const normW = normalizeForMatch(cleanW)
    const normC = normalizeForMatch(cleanC)
    if (!normW || !normC || normW === normC) continue
    if (normW.length > maxLen || normC.length > maxLen) continue
    if (PURE_NUMBER_RE.test(cleanW) && PURE_NUMBER_RE.test(cleanC)) continue

    const key = `${normW}=>${normC}`
    const prev = counts.get(key)
    if (prev) {
      prev.count += 1
    } else {
      counts.set(key, { wrong: cleanW, correct: cleanC, count: 1 })
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.correct.length - b.correct.length)
    .slice(0, maxPairs)
}

/**
 * Record extracted correction pairs as `candidate` entries (never auto-activating LLM guesses).
 * Existing `active` entries that already cover the pair only increment their reuse counter.
 */
export async function recordCandidatePairs(outputRoot, pairs, { source = 'llm', taskId = '' } = {}) {
  if (!outputRoot || !Array.isArray(pairs) || pairs.length === 0) {
    return { added: 0, updated: 0 }
  }
  const safeSource = VALID_SOURCES.has(source) ? source : 'llm'
  return withLexiconWriteLock(outputRoot, async () => {
    const data = await loadLexicon(outputRoot)
    const entries = [...data.entries]
    const now = new Date().toISOString()
    let added = 0
    let updated = 0

    for (const pair of pairs) {
      const correct = cleanTerm(pair?.correct, MAX_CANDIDATE_TOKEN_LEN)
      const wrong = cleanTerm(pair?.wrong, MAX_CANDIDATE_TOKEN_LEN)
      const delta = Number.isInteger(pair?.count) && pair.count > 0 ? pair.count : 1
      if (!correct || !wrong) continue
      const corrNorm = normalizeForMatch(correct)
      const wrongNorm = normalizeForMatch(wrong)
      if (!corrNorm || !wrongNorm || corrNorm === wrongNorm) continue

      // 1. Already covered by an active entry? Just bump usage stats.
      const activeMatch = entries.find(
        (e) =>
          e.status === 'active'
          && normalizeForMatch(e.correct) === corrNorm
          && (e.wrong ?? []).some((w) => normalizeForMatch(w) === wrongNorm),
      )
      if (activeMatch) {
        activeMatch.count = (activeMatch.count ?? 1) + delta
        activeMatch.updatedAt = now
        if (taskId) activeMatch.lastTaskId = taskId
        updated += 1
        continue
      }

      // 2. Already in candidate queue for the same `correct`? Merge wrong form & bump count.
      const candMatch = entries.find(
        (e) => e.status === 'candidate' && normalizeForMatch(e.correct) === corrNorm,
      )
      if (candMatch) {
        const mergedWrong = normalizeWrongList([...(candMatch.wrong ?? []), wrong], candMatch.correct)
        candMatch.wrong = mergedWrong
        candMatch.count = (candMatch.count ?? 1) + delta
        // Upgrade candidate source label from llm -> human_diff when a human made the same fix.
        if (safeSource === 'human_diff' && candMatch.source === 'llm') {
          candMatch.source = 'human_diff'
        }
        candMatch.updatedAt = now
        if (taskId) candMatch.lastTaskId = taskId
        updated += 1
        continue
      }

      // 3. Otherwise create a fresh candidate entry for human review.
      entries.push({
        id: makeEntryId(),
        correct,
        wrong: [wrong],
        source: safeSource,
        status: 'candidate',
        count: delta,
        ...(taskId ? { lastTaskId: taskId } : {}),
        updatedAt: now,
      })
      added += 1
    }

    if (added > 0 || updated > 0) {
      await saveLexiconEntries(outputRoot, entries)
    }
    return { added, updated }
  })
}

/**
 * Add or update a lexicon entry directly (manual edit/create).
 */
export async function upsertLexiconEntry(outputRoot, input = {}) {
  const correct = cleanTerm(input.correct)
  if (!correct) {
    const err = new Error('correct term is required')
    err.code = 'AV_INVALID_ARGS'
    throw err
  }
  const wrong = normalizeWrongList(input.wrong, correct)
  const note = cleanTerm(input.note ?? '', MAX_NOTE_LEN)
  const status = VALID_STATUSES.has(input.status) ? input.status : 'active'
  const source = VALID_SOURCES.has(input.source) ? input.source : 'manual'
  const corrNorm = normalizeForMatch(correct)

  return withLexiconWriteLock(outputRoot, async () => {
    const data = await loadLexicon(outputRoot)
    const entries = [...data.entries]
    const now = new Date().toISOString()

    let target = null
    if (typeof input.id === 'string' && input.id.trim()) {
      target = entries.find((e) => e.id === input.id.trim())
    }
    if (!target) {
      // Merge into an existing entry with the same normalized correct term and status if present.
      target = entries.find((e) => normalizeForMatch(e.correct) === corrNorm && e.status === status)
    }

    if (target) {
      target.correct = correct
      if (input.id) {
        if (input.wrong !== undefined) {
          target.wrong = normalizeWrongList(wrong, correct)
        }
      } else {
        target.wrong = normalizeWrongList([...(target.wrong ?? []), ...wrong], correct)
      }
      if (input.note !== undefined) {
        if (note) target.note = note
        else delete target.note
      }
      target.status = status
      if (input.source && VALID_SOURCES.has(input.source)) target.source = input.source
      target.updatedAt = now
    } else {
      target = {
        id: makeEntryId(),
        correct,
        wrong,
        source,
        status,
        ...(note ? { note } : {}),
        count: 1,
        updatedAt: now,
      }
      entries.push(target)
    }

    const saved = await saveLexiconEntries(outputRoot, entries)
    return { entry: target, ...saved }
  })
}

/**
 * Approve/reject candidate entries or bulk-manage candidate queue.
 */
export async function updateLexiconStatus(outputRoot, { ids = [], action = 'activate' } = {}) {
  return withLexiconWriteLock(outputRoot, async () => {
    const data = await loadLexicon(outputRoot)
    const now = new Date().toISOString()
    let entries = [...data.entries]
    let affected = 0

    const idSet = new Set((Array.isArray(ids) ? ids : []).map((x) => String(x ?? '').trim()).filter(Boolean))

    const promoteOne = (cand) => {
      const corrNorm = normalizeForMatch(cand.correct)
      const existingActive = entries.find(
        (e) => e.id !== cand.id && e.status === 'active' && normalizeForMatch(e.correct) === corrNorm,
      )
      if (existingActive) {
        existingActive.wrong = normalizeWrongList([...(existingActive.wrong ?? []), ...(cand.wrong ?? [])], existingActive.correct)
        existingActive.count = (existingActive.count ?? 1) + (cand.count ?? 1)
        existingActive.updatedAt = now
        if (!existingActive.note && cand.note) existingActive.note = cand.note
        entries = entries.filter((e) => e.id !== cand.id)
      } else {
        cand.status = 'active'
        cand.updatedAt = now
      }
      affected += 1
    }

    if (action === 'activate_all_candidates') {
      const candidates = entries.filter((e) => e.status === 'candidate')
      for (const c of candidates) promoteOne(c)
    } else if (action === 'clear_candidates') {
      const before = entries.length
      entries = entries.filter((e) => e.status !== 'candidate')
      affected = before - entries.length
    } else if (action === 'activate') {
      for (const id of idSet) {
        const target = entries.find((e) => e.id === id)
        if (!target) continue
        if (target.status !== 'active') promoteOne(target)
      }
    } else if (action === 'reject') {
      const before = entries.length
      entries = entries.filter((e) => !idSet.has(e.id))
      affected = before - entries.length
    } else {
      const err = new Error(`Unsupported lexicon action "${action}"`)
      err.code = 'AV_INVALID_ARGS'
      throw err
    }

    const saved = await saveLexiconEntries(outputRoot, entries)
    return { affected, ...saved }
  })
}

export async function deleteLexiconEntry(outputRoot, id) {
  const targetId = String(id ?? '').trim()
  if (!targetId) {
    const err = new Error('entry id is required')
    err.code = 'AV_INVALID_ARGS'
    throw err
  }
  return withLexiconWriteLock(outputRoot, async () => {
    const data = await loadLexicon(outputRoot)
    const entries = data.entries.filter((e) => e.id !== targetId)
    const removed = entries.length !== data.entries.length
    const saved = await saveLexiconEntries(outputRoot, entries)
    return { removed, ...saved }
  })
}

/**
 * Parse and import a plain-text terminology glossary.
 * Supported line formats:
 * - `正写` (single term)
 * - `误写 => 正写` / `误写 -> 正写` / `误写=正写`
 * - `正写 | 误写1, 误写2`
 * Lines starting with `#` are ignored as comments.
 */
export async function importLexiconText(outputRoot, rawText, { defaultStatus = 'active' } = {}) {
  const lines = String(rawText ?? '').split(/\r?\n/)
  const status = VALID_STATUSES.has(defaultStatus) ? defaultStatus : 'active'
  const parsedItems = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    const pipeMatch = line.split(/[|｜]/)
    if (pipeMatch.length >= 2) {
      const correct = cleanTerm(pipeMatch[0])
      const wrong = normalizeWrongList(pipeMatch.slice(1).join(','), correct)
      if (correct) parsedItems.push({ correct, wrong })
      continue
    }

    const arrowMatch = /^(.+?)\s*(?:=>|->|→|=)\s*(.+)$/.exec(line)
    if (arrowMatch) {
      const wrongRaw = cleanTerm(arrowMatch[1])
      const correct = cleanTerm(arrowMatch[2])
      if (correct) {
        parsedItems.push({ correct, wrong: normalizeWrongList(wrongRaw, correct) })
      }
      continue
    }

    const correct = cleanTerm(line)
    if (correct) parsedItems.push({ correct, wrong: [] })
  }

  if (parsedItems.length === 0) {
    const data = await loadLexicon(outputRoot)
    return { added: 0, merged: 0, ...data }
  }

  return withLexiconWriteLock(outputRoot, async () => {
    const data = await loadLexicon(outputRoot)
    const entries = [...data.entries]
    const now = new Date().toISOString()
    let added = 0
    let merged = 0

    for (const item of parsedItems) {
      const corrNorm = normalizeForMatch(item.correct)
      if (!corrNorm) continue
      const existing = entries.find((e) => normalizeForMatch(e.correct) === corrNorm && e.status === status)
      if (existing) {
        const beforeLen = existing.wrong.length
        existing.wrong = normalizeWrongList([...(existing.wrong ?? []), ...(item.wrong ?? [])], existing.correct)
        if (existing.wrong.length > beforeLen) {
          existing.updatedAt = now
          merged += 1
        }
      } else {
        entries.push({
          id: makeEntryId(),
          correct: item.correct,
          wrong: item.wrong ?? [],
          source: 'terms_import',
          status,
          count: 1,
          updatedAt: now,
        })
        added += 1
      }
    }

    const saved = await saveLexiconEntries(outputRoot, entries)
    return { added, merged, ...saved }
  })
}

/**
 * Build an ASR hint prompt from task `termsText` + active lexicon canonical terms.
 * Bounded to `maxLen` characters for API safety.
 */
export function buildAsrPrompt(termsText, entries = [], maxLen = 500) {
  const parts = []
  const seen = new Set()
  let usedLen = 0

  const tryPush = (token) => {
    const clean = cleanTerm(token, 80)
    if (!clean) return false
    const norm = normalizeForMatch(clean)
    if (!norm || seen.has(norm)) return false
    const addLen = (parts.length > 0 ? 1 : 0) + clean.length
    if (usedLen + addLen > maxLen) return false
    seen.add(norm)
    parts.push(clean)
    usedLen += addLen
    return true
  }

  if (termsText) {
    const rawTokens = String(termsText).split(/[\r\n,，、;；]+/)
    for (const tok of rawTokens) tryPush(tok)
  }

  for (const e of entries) {
    if (e?.status !== 'active') continue
    tryPush(e.correct)
    if (usedLen >= maxLen - 2) break
  }

  return parts.join('、') || undefined
}

/**
 * Build compact, relevance-sorted lexicon guidance for a single proofreading unit.
 * Always prioritizes entries whose `wrong` forms appear in `unitText`.
 */
export function buildLexiconHintForUnit(unitText, entries = [], { maxMappings = 40, maxTerms = 80 } = {}) {
  const active = (Array.isArray(entries) ? entries : []).filter((e) => e?.status === 'active' && e.correct)
  if (active.length === 0) return ''

  const textLower = String(unitText ?? '').toLowerCase()
  const matchedMappings = []
  const otherMappings = []
  const terms = []
  const seenTerms = new Set()

  for (const e of active) {
    const wrongs = Array.isArray(e.wrong) ? e.wrong : []
    for (const w of wrongs) {
      if (!w) continue
      const pairStr = `${w} => ${e.correct}`
      if (textLower.includes(w.toLowerCase())) matchedMappings.push(pairStr)
      else otherMappings.push(pairStr)
    }
    const norm = normalizeForMatch(e.correct)
    if (norm && !seenTerms.has(norm)) {
      seenTerms.add(norm)
      terms.push(e.note ? `${e.correct}（${e.note}）` : e.correct)
    }
  }

  const lines = []
  const chosenMappings = [...matchedMappings, ...otherMappings].slice(0, maxMappings)
  if (chosenMappings.length > 0) {
    lines.push('常见误写纠错（命中时优先修正）：')
    lines.push(...chosenMappings.map((m) => `- ${m}`))
  }
  const chosenTerms = terms.slice(0, maxTerms)
  if (chosenTerms.length > 0) {
    if (lines.length > 0) lines.push('')
    lines.push(`规范术语：${chosenTerms.join('、')}`)
  }
  return lines.join('\n')
}
