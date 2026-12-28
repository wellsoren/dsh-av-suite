/**
 * ASR text cleaning, overlap anchor deduplication, and deterministic compare-diff.md generator.
 */

const CONTROL_CHAR_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
// Common special ASR control tokens (e.g. SenseVoice language/emotion/event tags)
const ASR_TAG_RE = /<\|[^|]{1,32}\|>/g

/**
 * Clean control characters and special ASR tags while recording changes.
 * @param {string} raw
 * @returns {{ text: string, removedTags: string[], removedControlCount: number, changed: boolean }}
 */
export function cleanAsrText(raw) {
  const input = String(raw ?? '')
  const removedTags = []
  let text = input.replace(ASR_TAG_RE, (m) => {
    removedTags.push(m)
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
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i]
    if (/[\s\p{P}\p{S}]/u.test(ch)) continue
    const lower = ch.toLowerCase()
    for (let k = 0; k < lower.length; k += 1) {
      norm += lower[k]
      rawIndices.push(i)
    }
  }
  return { norm, rawIndices }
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
        text: rest ? `${prev}${/\s$/.test(prev) || !/^[A-Za-z0-9]/.test(rest) ? '' : ' '}${rest}` : prev,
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
      text: rest ? `${prev}${rest}` : prev,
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
 * Build a deterministic Markdown diff report comparing primary vs compare ASR texts.
 * Does NOT call any LLM.
 * @param {string} primaryText
 * @param {string} compareText
 * @param {{ primaryProfile?: string, compareProfile?: string, compareStatus?: string }} [meta]
 */
export function buildCompareDiffMd(primaryText, compareText, meta = {}) {
  const splitUnits = (s) =>
    String(s ?? '')
      .split(/(?<=[。！？.!?\n])/)
      .map((x) => x.trim())
      .filter(Boolean)

  const a = splitUnits(primaryText)
  const b = splitUnits(compareText)
  const normA = normalizeForMatch(primaryText)
  const normB = normalizeForMatch(compareText)
  const identical = normA === normB

  const lines = [
    '# ASR 双稿差异报告（确定性对比）',
    '',
    `- 主稿 profile: \`${meta.primaryProfile ?? '-'}\``,
    `- 对照 profile: \`${meta.compareProfile ?? '-'}\``,
    `- 对照状态: \`${meta.compareStatus ?? 'ok'}\``,
    `- 去标点空白后字符数: 主稿 ${normA.length} / 对照 ${normB.length}`,
    `- 是否完全一致: ${identical ? '是' : '否'}`,
    '',
  ]

  if (identical) {
    lines.push('主稿与对照稿在去除标点与空白后完全一致。')
    return `${lines.join('\n')}\n`
  }

  const maxLen = Math.max(a.length, b.length)
  lines.push('## 差异片段', '')
  let diffCount = 0
  for (let i = 0; i < maxLen; i += 1) {
    const la = a[i] ?? ''
    const lb = b[i] ?? ''
    if (normalizeForMatch(la) !== normalizeForMatch(lb)) {
      diffCount += 1
      lines.push(`### #${diffCount}（段 ${i + 1}）`)
      lines.push(`- 主稿: ${la || '（空）'}`)
      lines.push(`- 对照: ${lb || '（空）'}`)
      lines.push('')
      if (diffCount >= 200) {
        lines.push(`> 差异超过 200 段，后续已省略。`)
        break
      }
    }
  }
  return `${lines.join('\n')}\n`
}
