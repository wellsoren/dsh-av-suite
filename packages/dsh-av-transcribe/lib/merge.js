/**
 * ASR text cleaning, overlap anchor deduplication, and token-level diff helper.
 */

const CONTROL_CHAR_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
// Common special ASR control tokens (e.g. SenseVoice language/emotion/event tags)
const ASR_TAG_RE = /<\|[^|]{1,32}\|>/g
// Emoji presentation sequences emitted by models like SenseVoiceSmall (leaves CJK, Latin, digits, ©®™ and punctuation intact)
const EMOJI_RE = /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)(?:\u200D(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F?)|\p{Emoji_Modifier})*/gu

/**
 * Clean control characters, special ASR tags, and stray emotion emojis while recording changes.
 * @param {string} raw
 * @returns {{ text: string, removedTags: string[], removedEmojis: string[], removedControlCount: number, changed: boolean }}
 */
export function cleanAsrText(raw) {
  const input = String(raw ?? '')
  const removedTags = []
  let text = input.replace(ASR_TAG_RE, (m) => {
    removedTags.push(m)
    return ''
  })
  const removedEmojis = []
  text = text.replace(EMOJI_RE, (m) => {
    removedEmojis.push(m)
    return ''
  })
  let removedControlCount = 0
  text = text.replace(CONTROL_CHAR_RE, () => {
    removedControlCount += 1
    return ''
  })
  text = text.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return {
    text,
    removedTags,
    removedEmojis,
    removedControlCount,
    changed: text !== input,
  }
}

/**
 * Strip punctuation and whitespace for overlap anchor comparison.
 */
export function normalizeForMatch(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
}

/**
 * Build a map from normalized character index back to raw string index.
 */
function buildNormalizedIndex(str) {
  let norm = ''
  const rawIndices = []
  let i = 0
  for (const ch of str) {
    if (!/[\s\p{P}\p{S}]/u.test(ch)) {
      const lower = ch.toLowerCase()
      for (let k = 0; k < lower.length; k += 1) {
        norm += lower[k]
        rawIndices.push(i)
      }
    }
    i += ch.length
  }
  return { norm, rawIndices }
}

function joinWithAsciiSpaceGuard(prev, rest) {
  if (!rest) return prev
  return `${prev}${/\s$/.test(prev) || !/^[A-Za-z0-9]/.test(rest) ? '' : ' '}${rest}`
}
/**
 * Deduplicate the overlap between `prevText` tail and `nextText` head using
 * normalized anchor matching. When confidence is low, keeps both sides and
 * marks the boundary so repeated spoken words are never silently swallowed.
 *
 * @param {string} prevText
 * @param {string} nextText
 * @param {{ minAnchorChars?: number, windowChars?: number }} [opts]
 */
export function mergePairWithOverlap(prevText, nextText, opts = {}) {
  const prev = String(prevText ?? '').trim()
  const next = String(nextText ?? '').trim()
  if (!prev) return { text: next, status: 'empty_prev', overlapChars: 0 }
  if (!next) return { text: prev, status: 'empty_next', overlapChars: 0 }

  const minAnchor = opts.minAnchorChars ?? 6
  const windowChars = opts.windowChars ?? 180

  const tailStart = Math.max(0, prev.length - windowChars)
  const tailSlice = prev.slice(tailStart)
  const headSlice = next.slice(0, Math.min(next.length, windowChars))

  const normTail = buildNormalizedIndex(tailSlice)
  const normHead = buildNormalizedIndex(headSlice)

  if (normTail.norm.length < minAnchor || normHead.norm.length < minAnchor) {
    return {
      text: `${prev}\n${next}`,
      status: 'no_anchor_short',
      overlapChars: 0,
    }
  }

  // Exact suffix-prefix match on normalized strings
  const maxLen = Math.min(normTail.norm.length, normHead.norm.length)
  for (let len = maxLen; len >= minAnchor; len -= 1) {
    const suffix = normTail.norm.slice(normTail.norm.length - len)
    const prefix = normHead.norm.slice(0, len)
    if (suffix === prefix) {
      const cutRawIdx = normHead.rawIndices[len - 1] + 1
      const rest = next.slice(cutRawIdx).replace(/^[，。、；：！？,.;:!?\s]+/, '')
      return {
        text: joinWithAsciiSpaceGuard(prev, rest),
        status: 'exact_overlap',
        overlapChars: len,
      }
    }
  }

  // Fuzzy anchor search: longest common substring near tail end & head start
  let best = null
  const seedLen = minAnchor
  for (let i = 0; i <= normTail.norm.length - seedLen; i += 1) {
    const seed = normTail.norm.slice(i, i + seedLen)
    const headIdx = normHead.norm.indexOf(seed)
    if (headIdx === -1) continue
    let matchLen = seedLen
    while (
      i + matchLen < normTail.norm.length &&
      headIdx + matchLen < normHead.norm.length &&
      normTail.norm[i + matchLen] === normHead.norm[headIdx + matchLen]
    ) {
      matchLen += 1
    }
    const tailGap = normTail.norm.length - (i + matchLen)
    const headGap = headIdx
    // Accept only if anchor sits close to the boundary on both sides
    if (tailGap <= 18 && headGap <= 18) {
      const score = matchLen - (tailGap + headGap) * 0.4
      if (!best || score > best.score) {
        best = { score, matchLen, tailEnd: i + matchLen, headEnd: headIdx + matchLen }
      }
    }
  }

  if (best && best.matchLen >= minAnchor) {
    const cutRawIdx = normHead.rawIndices[best.headEnd - 1] + 1
    const rest = next.slice(cutRawIdx).replace(/^[，。、；：！？,.;:!?\s]+/, '')
    return {
      text: joinWithAsciiSpaceGuard(prev, rest),
      status: 'anchor_overlap',
      overlapChars: best.matchLen,
    }
  }

  // Low confidence: keep both sides and insert an explicit review marker
  return {
    text: `${prev}\n【待核：块边界重叠未对齐】\n${next}`,
    status: 'ambiguous_kept_both',
    overlapChars: 0,
  }
}

/**
 * Merge ordered chunk texts into a single transcript string with boundary diagnostics.
 * @param {Array<{ id: string, text: string }>} chunks
 */
export function mergeChunkTexts(chunks) {
  if (!Array.isArray(chunks) || chunks.length === 0) {
    return { text: '', boundaries: [] }
  }
  let merged = String(chunks[0].text ?? '').trim()
  const boundaries = []

  for (let i = 1; i < chunks.length; i += 1) {
    const prevChunk = chunks[i - 1]
    const nextChunk = chunks[i]
    const res = mergePairWithOverlap(merged, nextChunk.text)
    merged = res.text
    boundaries.push({
      from: prevChunk.id,
      to: nextChunk.id,
      status: res.status,
      overlapChars: res.overlapChars,
    })
  }

  return { text: merged, boundaries }
}

/**
 * Tokenize a text into matchable units (1 CJK char or 1 ASCII word/number) with raw offsets.
 * Punctuation and whitespace are skipped for matching so differing sentence boundaries never cause drift.
 */
export function tokenizeForDiff(raw) {
  const str = String(raw ?? '')
  const tokens = []
  const re = /[a-zA-Z0-9]+|[^\s\p{P}\p{S}]/gu
  let m
  while ((m = re.exec(str)) !== null) {
    tokens.push({ norm: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length })
  }
  return tokens
}

/**
 * Compute longest common subsequence matched index pairs for one bounded token slice.
 * Uses Uint32 typed rows for low memory overhead.
 */
function computeLcsPairs(a, b, offsetA = 0, offsetB = 0) {
  const n = a.length
  const m = b.length
  if (n === 0 || m === 0) return []
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i -= 1) {
    const ai = a[i].norm
    const row = dp[i]
    const next = dp[i + 1]
    for (let j = m - 1; j >= 0; j -= 1) {
      if (ai === b[j].norm) {
        row[j] = next[j + 1] + 1
      } else {
        row[j] = next[j] >= row[j + 1] ? next[j] : row[j + 1]
      }
    }
  }
  const pairs = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i].norm === b[j].norm) {
      pairs.push([offsetA + i, offsetB + j])
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1
    } else {
      j += 1
    }
  }
  return pairs
}

/**
 * Compute aligned token pairs across arbitrarily long transcripts by windowing whenever either side exceeds `windowSize`.
 */
export function alignTokens(tokensA, tokensB, windowSize = 1800) {
  const pairs = []
  let iA = 0
  let iB = 0

  while (iA < tokensA.length && iB < tokensB.length) {
    const remA = tokensA.length - iA
    const remB = tokensB.length - iB
    if (remA <= windowSize && remB <= windowSize) {
      pairs.push(...computeLcsPairs(tokensA.slice(iA), tokensB.slice(iB), iA, iB))
      break
    }
    const endA = Math.min(iA + windowSize, tokensA.length)
    const endB = Math.min(iB + windowSize, tokensB.length)
    const winPairs = computeLcsPairs(tokensA.slice(iA, endA), tokensB.slice(iB, endB), iA, iB)
    if (winPairs.length === 0) {
      iA = endA
      iB = endB
      continue
    }
    const lastMatch = winPairs[winPairs.length - 1]
    pairs.push(...winPairs)
    iA = lastMatch[0] + 1
    iB = lastMatch[1] + 1
  }
  return pairs
}

/**
 * Compute inline token-level diff segments between two texts while preserving
 * original punctuation and whitespace for comfortable human proofreading in the UI.
 *
 * Returned segments have shape:
 * - `{ op: 'eq', text: string }`
 * - `{ op: 'del' | 'ins' | 'rep', id: number, a: string, b: string }`
 *
 * @param {string} textA - Reference/before text (e.g. primary ASR)
 * @param {string} textB - Candidate/after text (e.g. AI draft or human edit)
 */
export function computeTokenDiff(textA, textB) {
  const rawA = String(textA ?? '')
  const rawB = String(textB ?? '')
  const normA = normalizeForMatch(rawA)
  const normB = normalizeForMatch(rawB)

  if (!rawA && !rawB) {
    return {
      identical: true,
      diffCount: 0,
      stats: { aChars: 0, bChars: 0 },
      segments: [],
    }
  }
  if (rawA === rawB) {
    return {
      identical: true,
      diffCount: 0,
      stats: { aChars: normA.length, bChars: normB.length },
      segments: [{ op: 'eq', text: rawB }],
    }
  }

  const tokensA = tokenizeForDiff(rawA)
  const tokensB = tokenizeForDiff(rawB)
  const pairs = alignTokens(tokensA, tokensB)

  const rawHunks = []
  let prevA = 0
  let prevB = 0
  for (const [mA, mB] of pairs) {
    if (mA > prevA || mB > prevB) {
      rawHunks.push({ aStart: prevA, aEnd: mA, bStart: prevB, bEnd: mB })
    }
    prevA = mA + 1
    prevB = mB + 1
  }
  if (prevA < tokensA.length || prevB < tokensB.length) {
    rawHunks.push({ aStart: prevA, aEnd: tokensA.length, bStart: prevB, bEnd: tokensB.length })
  }

  // Coalesce closely adjacent hunks (<= 2 matching tokens between them) so phrases read cleanly
  const hunks = []
  for (const h of rawHunks) {
    const last = hunks[hunks.length - 1]
    if (last && h.aStart - last.aEnd <= 2 && h.bStart - last.bEnd <= 2) {
      last.aEnd = h.aEnd
      last.bEnd = h.bEnd
    } else {
      hunks.push({ ...h })
    }
  }

  const segments = []
  let cursorB = 0
  let diffCount = 0

  for (const h of hunks) {
    const hasA = h.aStart < h.aEnd
    const hasB = h.bStart < h.bEnd

    const bSliceStart = hasB
      ? tokensB[h.bStart].start
      : h.bStart < tokensB.length
        ? tokensB[h.bStart].start
        : rawB.length
    const bSliceEnd = hasB ? tokensB[h.bEnd - 1].end : bSliceStart

    if (bSliceStart > cursorB) {
      segments.push({ op: 'eq', text: rawB.slice(cursorB, bSliceStart) })
    }

    const aStr = hasA ? rawA.slice(tokensA[h.aStart].start, tokensA[h.aEnd - 1].end) : ''
    const bStr = hasB ? rawB.slice(bSliceStart, bSliceEnd) : ''

    diffCount += 1
    const op = hasA && hasB ? 'rep' : hasA ? 'del' : 'ins'
    segments.push({ op, id: diffCount, a: aStr, b: bStr })
    cursorB = bSliceEnd
  }

  if (cursorB < rawB.length) {
    segments.push({ op: 'eq', text: rawB.slice(cursorB) })
  }

  return {
    identical: normA === normB,
    diffCount,
    stats: { aChars: normA.length, bChars: normB.length },
    segments,
  }
}
