/**
 * Text splitting, diff reporting, and content-preservation guards for
 * machine proofreading and post-confirmation Markdown formatting.
 */
import { computeTokenDiff, normalizeForMatch } from './merge.js'

const NEGATION_TOKENS = ['不', '没', '无', '非', '未', '别', '莫', '勿', 'not', "n't", 'never', 'no']
const NUMBER_RE = /\d+(?:[.,:/-]\d+)*%?/g
export const SUSPECTS_MARKER = '<<<AV_SUSPECTS_JSON>>>'

/**
 * Split structured review suspects appended by the conservative proofreading LLM
 * from the clean transcript body so `proofread/draft.txt` is never polluted.
 * Tolerates missing marker, fenced code blocks, or malformed JSON gracefully.
 * @param {string} rawOutput
 * @returns {{ text: string, suspects: Array<{ snippet: string, reason: string, suggestion?: string }> }}
 */
export function parseProofreadOutput(rawOutput) {
  const raw = String(rawOutput ?? '')
  const idx = raw.lastIndexOf(SUSPECTS_MARKER)
  if (idx === -1) {
    return { text: raw.trim(), suspects: [] }
  }
  const cleanBody = raw.slice(0, idx).trim()
  let tail = raw.slice(idx + SUSPECTS_MARKER.length).trim()
  tail = tail.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  const suspects = []
  if (tail) {
    try {
      const parsed = JSON.parse(tail)
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.suspects)
          ? parsed.suspects
          : []
      for (const item of list) {
        if (!item || typeof item !== 'object') continue
        const snippet = String(item.snippet ?? '').replace(/\s+/g, ' ').trim().slice(0, 120)
        const reason = String(item.reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 160)
        const suggestion = String(item.suggestion ?? '').replace(/\s+/g, ' ').trim().slice(0, 120)
        if (!snippet || !reason) continue
        suspects.push(suggestion ? { snippet, reason, suggestion } : { snippet, reason })
        if (suspects.length >= 10) break
      }
    } catch {
      // Ignore malformed suspect metadata without failing the clean body.
    }
  }
  return { text: cleanBody, suspects }
}

/**
 * Detect severe autoregressive ASR repetition loops (e.g. a sentence repeated dozens of times
 * inside an 8-minute chunk). Conservative thresholds avoid flagging ordinary spoken catchphrases.
 * @param {string} text
 * @param {number} [durationSec]
 * @returns {{ repeated: boolean, reason?: string, maxCount?: number, phrase?: string, cps?: number, normChars?: number }}
 */
export function detectAsrRepetition(text, durationSec = 0) {
  const norm = String(text ?? '').replace(/[\s\p{P}\p{S}]+/gu, '').toLowerCase()
  const normChars = norm.length
  const dur = Number(durationSec)
  const cps = Number.isFinite(dur) && dur >= 30 ? Number((normChars / dur).toFixed(2)) : 0
  if (normChars < 100) {
    return { repeated: false, maxCount: 0, cps, normChars }
  }
  const win = 12
  const counts = new Map()
  let maxCount = 0
  let maxPhrase = ''
  for (let i = 0; i <= normChars - win; i += 1) {
    const gram = norm.slice(i, i + win)
    const next = (counts.get(gram) ?? 0) + 1
    counts.set(gram, next)
    if (next > maxCount) {
      maxCount = next
      maxPhrase = gram
    }
  }
  const coverage = maxCount * win
  if (maxCount >= 12 || (maxCount >= 6 && coverage >= Math.max(72, Math.floor(normChars * 0.25)))) {
    return {
      repeated: true,
      reason: 'ngram_loop',
      maxCount,
      phrase: maxPhrase,
      cps,
      normChars,
    }
  }
  if (Number.isFinite(dur) && dur >= 30 && normChars >= 600 && cps >= 9 && maxCount >= 4) {
    return {
      repeated: true,
      reason: 'high_cps_repetition',
      maxCount,
      phrase: maxPhrase,
      cps,
      normChars,
    }
  }
  return { repeated: false, maxCount, cps, normChars }
}

/**
 * Compute Levenshtein edit distance normalized to [0, 1] over strings up to reasonable size.
 * Uses a two-row DP array for O(min(m, n)) memory. For very long strings, falls back to
 * a chunked ratio estimate to keep CPU bounded.
 */
export function editChangeRatio(a, b) {
  const s = String(a ?? '')
  const t = String(b ?? '')
  if (s === t) return 0
  if (!s.length || !t.length) return 1

  if (s.length * t.length > 4_000_000) {
    // Chunked comparison for very large texts
    const chunks = Math.ceil(Math.max(s.length, t.length) / 500)
    let weightedDiff = 0
    let totalLen = 0
    for (let i = 0; i < chunks; i += 1) {
      const sa = s.slice(i * 500, (i + 1) * 500)
      const sb = t.slice(i * 500, (i + 1) * 500)
      const w = Math.max(sa.length, sb.length)
      if (w === 0) continue
      weightedDiff += editChangeRatio(sa, sb) * w
      totalLen += w
    }
    return totalLen > 0 ? weightedDiff / totalLen : 0
  }

  let prev = new Uint32Array(t.length + 1)
  let curr = new Uint32Array(t.length + 1)
  for (let j = 0; j <= t.length; j += 1) prev[j] = j
  for (let i = 1; i <= s.length; i += 1) {
    curr[0] = i
    const si = s.charCodeAt(i - 1)
    for (let j = 1; j <= t.length; j += 1) {
      const cost = si === t.charCodeAt(j - 1) ? 0 : 1
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
    }
    const tmp = prev
    prev = curr
    curr = tmp
  }
  return prev[t.length] / Math.max(s.length, t.length)
}

function extractNumbers(text) {
  return (String(text ?? '').match(NUMBER_RE) ?? []).sort()
}

function countNegations(text) {
  const lower = String(text ?? '').toLowerCase()
  const counts = {}
  for (const tok of NEGATION_TOKENS) {
    // Use word boundaries for ASCII English negation words so "know"/"now"/"note" never false-positive.
    if (/^[a-z']+$/i.test(tok)) {
      const re = tok === "n't" ? /n't\b/gi : new RegExp(`\\b${tok}\\b`, 'gi')
      const matches = lower.match(re)
      if (matches && matches.length > 0) counts[tok] = matches.length
      continue
    }
    let idx = 0
    let n = 0
    while ((idx = lower.indexOf(tok, idx)) !== -1) {
      n += 1
      idx += tok.length
    }
    if (n > 0) counts[tok] = n
  }
  return counts
}

/**
 * Guard proofreading output against hallucination, truncation, or excessive rewrites.
 * @param {string} source
 * @param {string} candidate
 * @param {{ maxChangeRatio?: number, minLenRatio?: number, maxLenRatio?: number }} [opts]
 */
export function guardProofreadOutput(source, candidate, opts = {}) {
  const maxChangeRatio = opts.maxChangeRatio ?? 0.35
  const minLenRatio = opts.minLenRatio ?? 0.65
  const maxLenRatio = opts.maxLenRatio ?? 1.45

  const src = String(source ?? '').trim()
  const cand = String(candidate ?? '').trim()
  const risks = []

  if (!cand) {
    return { ok: false, reason: 'empty_output', changeRatio: 1, lenRatio: 0, risks }
  }

  const normSrc = normalizeForMatch(src)
  const normCand = normalizeForMatch(cand)
  const lenRatio = normSrc.length > 0 ? normCand.length / normSrc.length : 1

  if (lenRatio < minLenRatio) {
    return {
      ok: false,
      reason: `possible_truncation (lenRatio=${lenRatio.toFixed(2)} < ${minLenRatio})`,
      changeRatio: 1,
      lenRatio,
      risks,
    }
  }
  if (lenRatio > maxLenRatio) {
    return {
      ok: false,
      reason: `possible_expansion (lenRatio=${lenRatio.toFixed(2)} > ${maxLenRatio})`,
      changeRatio: 1,
      lenRatio,
      risks,
    }
  }

  const changeRatio = editChangeRatio(normSrc, normCand)
  if (changeRatio > maxChangeRatio) {
    return {
      ok: false,
      reason: `excessive_substantive_change (ratio=${changeRatio.toFixed(2)} > ${maxChangeRatio})`,
      changeRatio,
      lenRatio,
      risks,
    }
  }

  const srcNums = extractNumbers(src)
  const candNums = extractNumbers(cand)
  if (srcNums.join('|') !== candNums.join('|')) {
    risks.push({
      type: 'number_change',
      before: srcNums.slice(0, 20),
      after: candNums.slice(0, 20),
    })
  }

  const srcNeg = countNegations(src)
  const candNeg = countNegations(cand)
  for (const tok of NEGATION_TOKENS) {
    if ((srcNeg[tok] ?? 0) !== (candNeg[tok] ?? 0)) {
      risks.push({
        type: 'negation_change',
        token: tok,
        before: srcNeg[tok] ?? 0,
        after: candNeg[tok] ?? 0,
      })
    }
  }

  return { ok: true, changeRatio, lenRatio, risks }
}

/**
 * Strict content-preservation guard for post-confirmation Markdown formatting:
 * After stripping punctuation and whitespace, text MUST match the confirmed transcript verbatim.
 * @param {string} confirmedText
 * @param {string} formattedMd
 */
export function guardFormatOutput(confirmedText, formattedMd) {
  const normSrc = normalizeForMatch(confirmedText)
  const normOut = normalizeForMatch(formattedMd)
  if (!String(formattedMd ?? '').trim()) {
    return { ok: false, reason: 'empty_output', srcLen: normSrc.length, outLen: normOut.length }
  }
  const extractCriticalSymbols = (s) => (String(s ?? '').match(/[%$¥€£₹₩]/g) ?? []).join('')
  const symSrc = extractCriticalSymbols(confirmedText)
  const symOut = extractCriticalSymbols(formattedMd)
  if (normSrc === normOut) {
    if (symSrc !== symOut) {
      return {
        ok: false,
        reason: `critical_symbol_mismatch expected="${symSrc}" actual="${symOut}"`,
        srcLen: normSrc.length,
        outLen: normOut.length,
      }
    }
    return { ok: true, srcLen: normSrc.length, outLen: normOut.length }
  }
  // Locate first mismatch offset for clear diagnostics
  let diffAt = 0
  const minLen = Math.min(normSrc.length, normOut.length)
  while (diffAt < minLen && normSrc[diffAt] === normOut[diffAt]) diffAt += 1
  return {
    ok: false,
    reason: `substantive_text_mismatch at normalized index ${diffAt}`,
    srcLen: normSrc.length,
    outLen: normOut.length,
    mismatchAt: diffAt,
    expectedSnippet: normSrc.slice(Math.max(0, diffAt - 12), diffAt + 20),
    actualSnippet: normOut.slice(Math.max(0, diffAt - 12), diffAt + 20),
  }
}

/**
 * Split long text into LLM-sized units preferring paragraph/sentence boundaries.
 * @param {string} text
 * @param {number} maxChars
 * @returns {string[]}
 */
export function splitTextUnits(text, maxChars = 4000) {
  const src = String(text ?? '').trim()
  if (!src) return []
  const safeMax = Math.max(1, Math.floor(Number(maxChars) || 4000))
  if (src.length <= safeMax) return [src]

  const segments = src.split(/(?<=[。！？.!?\n])/)
  const units = []
  let buf = ''
  for (const seg of segments) {
    if (!seg) continue
    if (buf.length + seg.length <= safeMax) {
      buf += seg
    } else {
      if (buf.trim()) units.push(buf.trim())
      if (seg.length <= safeMax) {
        buf = seg
      } else {
        for (let i = 0; i < seg.length; i += safeMax) {
          units.push(seg.slice(i, i + safeMax).trim())
        }
        buf = ''
      }
    }
  }
  if (buf.trim()) units.push(buf.trim())
  return units.filter(Boolean)
}

/**
 * Produce a readable Markdown diff between raw and draft transcripts.
 */
export function buildTextDiffMd(title, beforeText, afterText, extraLines = []) {
  const a = String(beforeText ?? '').split(/\n/)
  const b = String(afterText ?? '').split(/\n/)
  const lines = [`# ${title}`, '', ...extraLines, '']
  const normA = normalizeForMatch(beforeText)
  const normB = normalizeForMatch(afterText)
  lines.push(`- 规范化字符数: 原稿 ${normA.length} / 草稿 ${normB.length}`)
  lines.push(`- 是否实质一致: ${normA === normB ? '是' : '否'}`)
  lines.push('')

  // When text is mostly single-line (common for ASR output), emit readable token-level hunks
  const singleLineHeavy = (a.length <= 2 && String(beforeText ?? '').length > 120) || (b.length <= 2 && String(afterText ?? '').length > 120)
  if (singleLineHeavy) {
    const diff = computeTokenDiff(beforeText, afterText)
    if (diff.diffCount === 0) {
      lines.push(normA === normB ? '无实质文本差异。' : '仅标点或空白有差异。')
      return `${lines.join('\n')}\n`
    }
    let idx = 0
    for (let s = 0; s < diff.segments.length; s += 1) {
      const seg = diff.segments[s]
      if (seg.op === 'eq') continue
      idx += 1
      const prevCtx = s > 0 && diff.segments[s - 1].op === 'eq' ? diff.segments[s - 1].text.slice(-10) : ''
      const nextCtx = s + 1 < diff.segments.length && diff.segments[s + 1].op === 'eq' ? diff.segments[s + 1].text.slice(0, 10) : ''
      const prefix = prevCtx ? `…${prevCtx}` : ''
      const suffix = nextCtx ? `${nextCtx}…` : ''
      lines.push(`## 差异 #${idx}`)
      lines.push(`- 原: ${prefix}**${seg.a || '⟪缺失⟫'}**${suffix}`)
      lines.push(`- 新: ${prefix}**${seg.b || '⟪删除⟫'}**${suffix}`)
      lines.push('')
      if (idx >= 200) {
        lines.push('> 差异超过 200 处，后续已省略。')
        break
      }
    }
    return `${lines.join('\n')}\n`
  }

  const max = Math.max(a.length, b.length)
  let changed = 0
  for (let i = 0; i < max; i += 1) {
    const la = a[i] ?? ''
    const lb = b[i] ?? ''
    if (la !== lb) {
      changed += 1
      lines.push(`## 差异 #${changed}（行 ${i + 1}）`)
      lines.push(`- 原: ${la || '（空）'}`)
      lines.push(`- 新: ${lb || '（空）'}`)
      lines.push('')
      if (changed >= 200) {
        lines.push('> 差异超过 200 行，后续已省略。')
        break
      }
    }
  }
  if (changed === 0) {
    lines.push('无文本差异。')
  }
  return `${lines.join('\n')}\n`
}
