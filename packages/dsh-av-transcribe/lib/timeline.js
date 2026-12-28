/**
 * Sentence-level audio-text timeline builder for lyric-sync proofreading in the Workbench.
 *
 * Strategy priority ("Plan B + Plan A fallback"):
 * 1. `asr_primary`           — Real `verbose_json` segment timestamps from the primary ASR track.
 * 2. `asr_compare_projected` — Real segment timestamps from the compare ASR track, projected onto
 *                              the target text via windowed LCS token alignment (e.g. Qwen3 text +
 *                              SenseVoice timestamps).
 * 3. `estimated`             — Local WAV silence-pause detection + spoken-weight proportional
 *                              alignment (zero extra API cost; works on all historical tasks).
 */
import { alignTokens, normalizeForMatch, tokenizeForDiff } from './merge.js'

const HARD_BREAK_RE = /[。！？!?；;\n]/
const SOFT_BREAK_RE = /[，,]/
const TRAILING_CLOSE_RE = /^[”’"'」』》】）)\] \t\r]+/

/**
 * Losslessly split transcript text into readable sentence rows while preserving every
 * original character (joining `sentences.map(s => s.raw).join('') === text`).
 *
 * @param {string} rawText
 * @param {{ maxSoftLen?: number, minMergeLen?: number }} [opts]
 * @returns {Array<{ index: number, raw: string, text: string, startChar: number, endChar: number }>}
 */
export function splitIntoSentences(rawText, opts = {}) {
  const input = String(rawText ?? '')
  if (!input) return []
  const maxSoftLen = opts.maxSoftLen ?? 75
  const minMergeLen = opts.minMergeLen ?? 5

  // Step 1: initial split on hard sentence boundaries (keeping trailing closing quotes/spaces attached)
  const rawParts = []
  let start = 0
  let i = 0
  while (i < input.length) {
    const ch = input[i]
    if (HARD_BREAK_RE.test(ch)) {
      let end = i + 1
      // Group consecutive punctuation (e.g. `！？` or `...`)
      while (end < input.length && HARD_BREAK_RE.test(input[end]) && input[end] !== '\n') {
        end += 1
      }
      // Attach trailing closing quote/bracket/space (stop before newline if we already ended on newline)
      if (ch !== '\n') {
        const rest = input.slice(end)
        const m = TRAILING_CLOSE_RE.exec(rest)
        if (m) end += m[0].length
      }
      rawParts.push(input.slice(start, end))
      start = end
      i = end
      continue
    }
    i += 1
  }
  if (start < input.length) {
    rawParts.push(input.slice(start))
  }

  // Step 2: split overly long unpunctuated spans on commas/soft breaks
  const sizedParts = []
  for (const part of rawParts) {
    if (normalizeForMatch(part).length <= maxSoftLen) {
      sizedParts.push(part)
      continue
    }
    let segStart = 0
    let lastSoftEnd = -1
    for (let k = 0; k < part.length; k += 1) {
      if (SOFT_BREAK_RE.test(part[k])) {
        lastSoftEnd = k + 1
        if (normalizeForMatch(part.slice(segStart, lastSoftEnd)).length >= Math.floor(maxSoftLen * 0.55)) {
          sizedParts.push(part.slice(segStart, lastSoftEnd))
          segStart = lastSoftEnd
          lastSoftEnd = -1
        }
      }
    }
    if (segStart < part.length) {
      sizedParts.push(part.slice(segStart))
    }
  }

  // Step 3: merge tiny non-newline fragments (e.g. "看，") with the next sentence for calm display
  const merged = []
  let pending = ''
  for (const part of sizedParts) {
    if (!part) continue
    const candidate = pending + part
    const isBlankLine = !part.trim()
    if (isBlankLine) {
      if (merged.length > 0 && !pending) {
        merged[merged.length - 1] += part
      } else {
        pending = candidate
      }
      continue
    }
    if (normalizeForMatch(candidate).length < minMergeLen && !part.includes('\n')) {
      pending = candidate
      continue
    }
    merged.push(candidate)
    pending = ''
  }
  if (pending) {
    if (merged.length > 0) merged[merged.length - 1] += pending
    else merged.push(pending)
  }

  // Build indexed descriptors with exact character spans
  const sentences = []
  let cursor = 0
  for (const raw of merged) {
    const endChar = cursor + raw.length
    sentences.push({
      index: sentences.length,
      raw,
      text: raw.trim(),
      startChar: cursor,
      endChar,
    })
    cursor = endChar
  }
  return sentences
}

/**
 * Flatten chunk checkpoint records with real `segments` into globally offset, sorted segments.
 * Handles overlapping chunks by trimming/deduplicating segments that fall inside an earlier chunk's span.
 *
 * @param {Array<{ chunkId: string, ok?: boolean, segments?: Array<{ start: number, end: number, text: string }> }>} chunkRecords
 * @param {Array<{ id: string, startSec: number, endSec: number }>} manifestChunks
 * @returns {Array<{ startSec: number, endSec: number, text: string }>}
 */
export function collectGlobalSegments(chunkRecords, manifestChunks = []) {
  if (!Array.isArray(chunkRecords) || chunkRecords.length === 0) return []
  const chunkMap = new Map()
  for (const c of manifestChunks) {
    if (c?.id) chunkMap.set(c.id, c)
  }

  const shifted = []
  for (const rec of chunkRecords) {
    if (!rec?.ok || !Array.isArray(rec.segments) || rec.segments.length === 0) continue
    const meta = chunkMap.get(rec.chunkId)
    const offset = typeof meta?.startSec === 'number' ? meta.startSec : 0
    const maxEnd = typeof meta?.endSec === 'number' ? meta.endSec : Infinity
    for (const seg of rec.segments) {
      const start = Number(seg?.start)
      const end = Number(seg?.end)
      const text = String(seg?.text ?? '').trim()
      if (!Number.isFinite(start) || !Number.isFinite(end) || !text) continue
      const gStart = Math.max(offset, Math.min(maxEnd, offset + Math.max(0, start)))
      const gEnd = Math.max(gStart, Math.min(maxEnd, offset + Math.max(0, end)))
      shifted.push({
        startSec: Number(gStart.toFixed(3)),
        endSec: Number(gEnd.toFixed(3)),
        text,
      })
    }
  }

  if (shifted.length === 0) return []
  shifted.sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec)

  // Deduplicate overlapping segments from adjacent chunks
  const deduped = []
  for (const seg of shifted) {
    const prev = deduped[deduped.length - 1]
    if (prev && seg.startSec < prev.endSec - 0.15) {
      const normPrev = normalizeForMatch(prev.text)
      const normSeg = normalizeForMatch(seg.text)
      if (normPrev === normSeg || (normSeg && normPrev.endsWith(normSeg))) {
        continue
      }
      if (normPrev && normSeg.startsWith(normPrev) && seg.endSec > prev.endSec) {
        deduped[deduped.length - 1] = seg
        continue
      }
      // Adjust start monotonically if it's genuinely new speech
      deduped.push({ ...seg, startSec: Number(Math.max(seg.startSec, prev.endSec).toFixed(3)) })
    } else {
      deduped.push(seg)
    }
  }
  return deduped
}

/**
 * Project timed reference segments onto `targetText`'s sentences via windowed LCS alignment.
 * Ensures strictly non-decreasing timestamps covering `[0, totalDurationSec]`.
 */
export function projectSegmentsToText(targetText, timedSegments, totalDurationSec = 0) {
  const sentences = splitIntoSentences(targetText)
  if (sentences.length === 0) {
    return { matchRatio: 0, sentences: [] }
  }

  // Build reference token stream with linearly interpolated token timestamps
  let refText = ''
  const refTokenTimes = []
  for (const seg of timedSegments) {
    const segTokens = tokenizeForDiff(seg.text)
    const span = Math.max(0.05, seg.endSec - seg.startSec)
    const n = Math.max(1, segTokens.length)
    for (let i = 0; i < segTokens.length; i += 1) {
      const t0 = seg.startSec + (span * i) / n
      const t1 = seg.startSec + (span * (i + 1)) / n
      refTokenTimes.push({ startSec: t0, endSec: t1 })
    }
    refText += seg.text
  }

  const refTokens = tokenizeForDiff(refText)
  const tgtTokens = tokenizeForDiff(targetText)
  const pairs = alignTokens(refTokens, tgtTokens)
  const matchRatio = tgtTokens.length > 0 ? Number((pairs.length / tgtTokens.length).toFixed(3)) : 0

  // Map target token index -> ref time
  const tgtTimeByIdx = new Map()
  for (const [ri, ti] of pairs) {
    if (refTokenTimes[ri]) tgtTimeByIdx.set(ti, refTokenTimes[ri])
  }

  // Assign sentence bounds from matched tokens inside each sentence char span
  const rawBounds = sentences.map((sent) => {
    let minStart = Infinity
    let maxEnd = -Infinity
    for (let ti = 0; ti < tgtTokens.length; ti += 1) {
      const tok = tgtTokens[ti]
      if (tok.end <= sent.startChar || tok.start >= sent.endChar) continue
      const mapped = tgtTimeByIdx.get(ti)
      if (!mapped) continue
      if (mapped.startSec < minStart) minStart = mapped.startSec
      if (mapped.endSec > maxEnd) maxEnd = mapped.endSec
    }
    return {
      ...sent,
      startSec: Number.isFinite(minStart) ? minStart : null,
      endSec: Number.isFinite(maxEnd) ? maxEnd : null,
    }
  })

  const duration = Math.max(
    totalDurationSec || 0,
    timedSegments.length > 0 ? timedSegments[timedSegments.length - 1].endSec : 0,
  )

  // Interpolate any unmatched sentences monotonically between matched neighbors
  for (let i = 0; i < rawBounds.length; i += 1) {
    if (rawBounds[i].startSec !== null && rawBounds[i].endSec !== null) continue
    let prevIdx = i - 1
    while (prevIdx >= 0 && rawBounds[prevIdx].endSec === null) prevIdx -= 1
    let nextIdx = i + 1
    while (nextIdx < rawBounds.length && rawBounds[nextIdx].startSec === null) nextIdx += 1

    const spanStart = prevIdx >= 0 ? rawBounds[prevIdx].endSec : 0
    const spanEnd = nextIdx < rawBounds.length ? rawBounds[nextIdx].startSec : duration
    const count = nextIdx - prevIdx - 1
    const step = count > 0 ? Math.max(0.05, spanEnd - spanStart) / count : 0.5
    const pos = i - prevIdx - 1
    rawBounds[i].startSec = spanStart + step * pos
    rawBounds[i].endSec = spanStart + step * (pos + 1)
  }

  // Clamp and guarantee monotonic order
  let lastEnd = 0
  const finalized = rawBounds.map((s) => {
    const startSec = Number(Math.max(lastEnd, Math.min(duration || s.startSec, s.startSec)).toFixed(3))
    const endSec = Number(Math.max(startSec + 0.05, Math.min(duration || Math.max(startSec + 0.05, s.endSec), s.endSec)).toFixed(3))
    lastEnd = startSec === endSec ? endSec : Math.min(duration || endSec, endSec)
    return {
      index: s.index,
      startSec,
      endSec,
      raw: s.raw,
      text: s.text,
    }
  })

  return { matchRatio, sentences: finalized }
}

/**
 * Plan A fallback: estimate sentence timestamps using detected WAV silence pauses
 * plus spoken-length proportional weighting.
 */
export function estimateSentencesTimeline(targetText, pauseInfo) {
  const sentences = splitIntoSentences(targetText)
  if (sentences.length === 0) return []

  const duration = Number(pauseInfo?.durationSeconds ?? 0)
  const speechStart = Math.max(0, Number(pauseInfo?.speechStartSec ?? 0))
  const speechEnd = Math.max(speechStart + 0.1, Number(pauseInfo?.speechEndSec ?? duration))
  const totalSpan = Math.max(0.1, speechEnd - speechStart)
  const pauses = Array.isArray(pauseInfo?.pauses) ? pauseInfo.pauses : []

  // Spoken weight per sentence: normalized char count + natural pause bonus for punctuation
  const weights = sentences.map((s) => {
    const chars = normalizeForMatch(s.raw).length
    const hardBonus = /[。！？!?]/.test(s.raw) ? 2.6 : /[；;]/.test(s.raw) ? 1.4 : /[，,]/.test(s.raw) ? 0.7 : 0
    return Math.max(1, chars + hardBonus)
  })
  const totalWeight = weights.reduce((acc, w) => acc + w, 0)

  // Proportional target boundaries between sentences
  const boundaries = [speechStart]
  let cum = 0
  const maxSnapSec = 2.6
  let minPauseMid = speechStart

  for (let i = 0; i < sentences.length - 1; i += 1) {
    cum += weights[i]
    const target = speechStart + (totalSpan * cum) / totalWeight

    // Snap boundary to the best silence pause within ±maxSnapSec while keeping monotonic order
    let bestPause = null
    let bestScore = Infinity
    for (const p of pauses) {
      if (p.midSec <= minPauseMid + 0.25 || p.midSec >= speechEnd - 0.15) continue
      const dist = Math.abs(p.midSec - target)
      if (dist > maxSnapSec) continue
      // Favor pauses that are close AND slightly longer (more likely real sentence breaks)
      const score = dist - Math.min(0.6, p.durationSec * 0.45)
      if (score < bestScore) {
        bestScore = score
        bestPause = p
      }
    }

    const chosen = bestPause ? bestPause.midSec : Math.max(minPauseMid + 0.2, Math.min(speechEnd - 0.1, target))
    boundaries.push(Number(chosen.toFixed(3)))
    minPauseMid = chosen
  }
  boundaries.push(Number(speechEnd.toFixed(3)))

  return sentences.map((s, idx) => ({
    index: s.index,
    startSec: boundaries[idx],
    endSec: Math.max(boundaries[idx] + 0.05, boundaries[idx + 1]),
    raw: s.raw,
    text: s.text,
  }))
}

/**
 * Build the best available sentence timeline for a task using "Plan B + Plan A fallback".
 */
export function buildTaskTimeline({
  targetText,
  primaryChunkRecords = [],
  compareChunkRecords = [],
  manifest = null,
  pauseInfo = null,
  totalDurationSec = 0,
}) {
  if (!String(targetText ?? '').trim()) {
    return { timingSource: 'none', matchRatio: 0, sentences: [] }
  }

  const manifestChunks = Array.isArray(manifest?.chunks) ? manifest.chunks : []
  const duration = Number(totalDurationSec || manifest?.durationSeconds || pauseInfo?.durationSeconds || 0)

  // Priority 1: primary ASR real timestamps
  const primarySegs = collectGlobalSegments(primaryChunkRecords, manifestChunks)
  if (primarySegs.length > 0) {
    const projected = projectSegmentsToText(targetText, primarySegs, duration)
    if (projected.sentences.length > 0) {
      return {
        timingSource: 'asr_primary',
        matchRatio: projected.matchRatio,
        segmentCount: primarySegs.length,
        sentences: projected.sentences,
      }
    }
  }

  // Priority 2: compare ASR real timestamps projected onto target text via LCS
  const compareSegs = collectGlobalSegments(compareChunkRecords, manifestChunks)
  if (compareSegs.length > 0) {
    const projected = projectSegmentsToText(targetText, compareSegs, duration)
    if (projected.sentences.length > 0 && projected.matchRatio >= 0.35) {
      return {
        timingSource: 'asr_compare_projected',
        matchRatio: projected.matchRatio,
        segmentCount: compareSegs.length,
        sentences: projected.sentences,
      }
    }
  }

  // Priority 3: Plan A fallback — WAV silence pauses + spoken weight estimation
  const estimated = estimateSentencesTimeline(targetText, pauseInfo ?? { durationSeconds: duration, speechStartSec: 0, speechEndSec: duration, pauses: [] })
  return {
    timingSource: 'estimated',
    matchRatio: 0,
    pauseCount: Array.isArray(pauseInfo?.pauses) ? pauseInfo.pauses.length : 0,
    sentences: estimated,
  }
}
