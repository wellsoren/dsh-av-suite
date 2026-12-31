/**
 * Parser for importing existing transcripts and timestamped subtitle files
 * (SRT, WebVTT, LRC, timestamped plain text, and raw TXT/MD drafts) into
 * dsh-av-transcribe for AI proofreading, human review, and audio sync.
 */

const VALID_FORMATS = new Set(['auto', 'srt', 'vtt', 'lrc', 'timestamped_text', 'plain'])
const CJK_CHAR_RE = /[\u3400-\u9fff\uf900-\ufaff]/

function parseClockToSeconds(raw) {
  const s = String(raw ?? '').trim().replace(',', '.')
  const parts = s.split(':')
  if (parts.length === 2) {
    const m = Number(parts[0])
    const sec = Number(parts[1])
    if (!Number.isFinite(m) || !Number.isFinite(sec) || m < 0 || sec < 0 || sec >= 60) return null
    return m * 60 + sec
  }
  if (parts.length === 3) {
    const h = Number(parts[0])
    const m = Number(parts[1])
    const sec = Number(parts[2])
    if (!Number.isFinite(h) || !Number.isFinite(m) || !Number.isFinite(sec) || h < 0 || m < 0 || m >= 60 || sec < 0 || sec >= 60) return null
    return h * 3600 + m * 60 + sec
  }
  return null
}

function stripInlineTags(line, { isVtt = false } = {}) {
  let out = String(line ?? '')
  // Remove ASS/SSA override tags like `{\an8}` and inline timestamp tags first so spaces stay intact
  out = out.replace(/\{\\[^}]*\}/g, '')
  out = out.replace(/<\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?>/g, '')
  if (isVtt) {
    // Convert `<v Speaker>hello` into `Speaker: hello` before stripping remaining tags
    out = out.replace(/<v(?:\.[^.>\s]+)*\s+([^>]+)>([^<]*)/gi, (_, speaker, text) => {
      const sp = String(speaker ?? '').trim()
      const tx = String(text ?? '').trim()
      if (!sp) return tx
      return tx.startsWith(`${sp}:`) || tx.startsWith(`${sp}：`) ? tx : `${sp}: ${tx}`
    })
  }
  out = out.replace(/<\/?[A-Za-z][^>]*>/g, '')
  out = out
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
  return out.replace(/[ \t]+/g, ' ').trim()
}

function joinCueLines(lines) {
  let result = ''
  for (const raw of lines) {
    const line = String(raw ?? '').trim()
    if (!line) continue
    if (!result) {
      result = line
      continue
    }
    const prevLast = result[result.length - 1]
    const nextFirst = line[0]
    const glue = CJK_CHAR_RE.test(prevLast) && CJK_CHAR_RE.test(nextFirst) ? '' : ' '
    result += glue + line
  }
  return result.trim()
}

function finalizeSegments(rawSegments, defaultLastDurationSec = 4) {
  const cleaned = rawSegments
    .filter((s) => s && Number.isFinite(s.start) && s.start >= 0 && typeof s.text === 'string' && s.text.trim())
    .map((s) => ({
      start: Number(Math.max(0, s.start).toFixed(3)),
      end: Number.isFinite(s.end) ? Number(Math.max(0, s.end).toFixed(3)) : null,
      text: s.text.trim(),
    }))
    .sort((a, b) => a.start - b.start || (a.end ?? Infinity) - (b.end ?? Infinity))

  const out = []
  let maxEnd = 0
  for (let i = 0; i < cleaned.length; i += 1) {
    const cur = cleaned[i]
    const next = cleaned[i + 1]
    let start = cur.start
    let end = cur.end
    if (end === null || end <= start) {
      if (next && next.start > start + 0.05) {
        end = next.start
      } else {
        end = start + defaultLastDurationSec
      }
    }
    start = Number(start.toFixed(3))
    end = Number(Math.max(start + 0.05, end).toFixed(3))
    if (end > maxEnd) maxEnd = end
    out.push({ start, end, text: cur.text })
  }
  return {
    segments: out,
    durationSeconds: Number(maxEnd.toFixed(3)),
  }
}

const SRT_ARROW_RE = /^(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})(?:\s.*)?$/
const VTT_ARROW_RE = /^((?:\d{1,2}:)?\d{2}:\d{2}\.\d{1,3})\s*-->\s*((?:\d{1,2}:)?\d{2}:\d{2}\.\d{1,3})(?:\s.*)?$/
const LRC_META_RE = /^\[(?:ti|ar|al|by|offset|re|ve|length|id):[^\]]*\]$/i
const LRC_TIME_TAG_RE = /\[(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\]/g
const STAMP_RANGE_LINE_RE =
  /^\s*[\[(]?((?:\d{1,2}:)?\d{2}:\d{2}(?:[.,]\d{1,3})?)\s*(?:-->|->|–|—|-|~|至)\s*((?:\d{1,2}:)?\d{2}:\d{2}(?:[.,]\d{1,3})?)[\])]?\s*[:：\-]?\s*(.+?)\s*$/
const STAMP_SINGLE_LINE_RE =
  /^\s*[\[(]((?:\d{1,2}:)?\d{2}:\d{2}(?:[.,]\d{1,3})?)[\])]\s*[:：\-]?\s*(.+?)\s*$/
const BARE_STAMP_LINE_RE =
  /^\s*((?:\d{1,2}:)\d{2}:\d{2}(?:[.,]\d{1,3})?|\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\s+(.+?)\s*$/

function parseSrtOrVtt(normalized, { isVtt = false } = {}) {
  const lines = normalized.split('\n')
  const rawCues = []
  let i = 0
  if (isVtt && /^WEBVTT(?:\s|$)/i.test(lines[0] ?? '')) {
    i = 1
  }
  const arrowRe = isVtt ? VTT_ARROW_RE : SRT_ARROW_RE

  while (i < lines.length) {
    const line = lines[i].trim()
    if (!line) {
      i += 1
      continue
    }
    // Skip WebVTT NOTE / STYLE / REGION blocks
    if (isVtt && /^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(line)) {
      i += 1
      while (i < lines.length && lines[i].trim()) i += 1
      continue
    }

    let timingLine = line
    let timingIdx = i
    let match = arrowRe.exec(timingLine)
    // Optional cue identifier / SRT sequence number immediately before the timestamp line
    if (!match && i + 1 < lines.length) {
      const nextMatch = arrowRe.exec(lines[i + 1].trim())
      if (nextMatch) {
        timingIdx = i + 1
        timingLine = lines[timingIdx].trim()
        match = nextMatch
      }
    }
    if (!match) {
      i += 1
      continue
    }

    const start = parseClockToSeconds(match[1])
    const end = parseClockToSeconds(match[2])
    const cueLines = []
    i = timingIdx + 1
    while (i < lines.length && lines[i].trim()) {
      const cleaned = stripInlineTags(lines[i], { isVtt })
      if (cleaned) cueLines.push(cleaned)
      i += 1
    }
    const text = joinCueLines(cueLines)
    if (start !== null && end !== null && text) {
      rawCues.push({ start, end, text })
    }
  }

  return finalizeSegments(rawCues)
}

function parseLrc(normalized) {
  const lines = normalized.split('\n')
  const rawCues = []
  let offsetSec = 0

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    const offsetMatch = /^\[offset:\s*([+-]?\d+)\s*\]$/i.exec(line)
    if (offsetMatch) {
      offsetSec = Number(offsetMatch[1]) / 1000
      continue
    }
    if (LRC_META_RE.test(line)) continue

    const times = []
    let rest = line
    // Only consume consecutive leading `[mm:ss]` / `[hh:mm:ss]` tags so mid-line timestamps stay intact.
    while (true) {
      const m = /^\[(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\]/.exec(rest)
      if (!m) break
      const t = parseClockToSeconds(m[1])
      if (t !== null) {
        times.push(Math.max(0, t + offsetSec))
      }
      rest = rest.slice(m[0].length)
    }
    if (times.length === 0) continue
    // Strip enhanced LRC inline word-level timestamps like `<00:12.34>`
    const text = rest.replace(/<\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?>/g, '').trim()
    if (!text) continue
    for (const start of times) {
      rawCues.push({ start, end: null, text })
    }
  }

  return finalizeSegments(rawCues)
}

function parseTimestampedText(normalized) {
  const lines = normalized.split('\n')
  const rawCues = []
  let matchedCount = 0

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    let m = STAMP_RANGE_LINE_RE.exec(line)
    if (m) {
      const start = parseClockToSeconds(m[1])
      const end = parseClockToSeconds(m[2])
      const text = stripInlineTags(m[3])
      if (start !== null && end !== null && text) {
        matchedCount += 1
        rawCues.push({ start, end, text })
        continue
      }
    }

    m = STAMP_SINGLE_LINE_RE.exec(line)
    if (m) {
      const start = parseClockToSeconds(m[1])
      const text = stripInlineTags(m[2])
      if (start !== null && text) {
        matchedCount += 1
        rawCues.push({ start, end: null, text })
        continue
      }
    }

    m = BARE_STAMP_LINE_RE.exec(line)
    if (m) {
      const start = parseClockToSeconds(m[1])
      const text = stripInlineTags(m[2])
      if (start !== null && text) {
        matchedCount += 1
        rawCues.push({ start, end: null, text })
        continue
      }
    }
  }

  // Require at least 2 timestamped lines so stray prose like "12:30 meeting" isn't misread
  if (matchedCount < 2) {
    return { segments: [], durationSeconds: 0 }
  }
  return finalizeSegments(rawCues)
}

export function detectTranscriptFormat(rawText, filename = '') {
  const ext = String(filename ?? '').trim().toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? ''
  const text = String(rawText ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const trimmed = text.trim()
  if (!trimmed) return 'plain'

  if (ext === '.vtt' || /^WEBVTT(?:\s|$)/i.test(trimmed)) return 'vtt'
  if (ext === '.srt') return 'srt'
  if (ext === '.lrc') return 'lrc'

  if (/^\s*(?:\d+\s*\n)?\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}/m.test(text)) {
    return 'srt'
  }
  if (/^\s*\[\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\]\S/m.test(text)) {
    const lrcTest = parseLrc(text)
    if (lrcTest.segments.length >= 2) return 'lrc'
  }
  const tsTest = parseTimestampedText(text)
  if (tsTest.segments.length >= 2) return 'timestamped_text'

  return 'plain'
}

/**
 * Parse an imported transcript or subtitle file into clean text + optional real-time segments.
 *
 * @param {string} rawText
 * @param {{ filename?: string, format?: string }} [opts]
 * @returns {{ format: string, text: string, segments: Array<{ start: number, end: number, text: string }>, durationSeconds: number }}
 */
export function parseImportedTranscript(rawText, { filename = '', format = 'auto' } = {}) {
  const normalized = String(rawText ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const reqFormat = VALID_FORMATS.has(format) ? format : 'auto'
  const chosen = reqFormat === 'auto' ? detectTranscriptFormat(normalized, filename) : reqFormat

  if (chosen === 'srt') {
    const parsed = parseSrtOrVtt(normalized, { isVtt: false })
    if (parsed.segments.length > 0) {
      return {
        format: 'srt',
        text: parsed.segments.map((s) => s.text).join('\n'),
        segments: parsed.segments,
        durationSeconds: parsed.durationSeconds,
      }
    }
  } else if (chosen === 'vtt') {
    const parsed = parseSrtOrVtt(normalized, { isVtt: true })
    if (parsed.segments.length > 0) {
      return {
        format: 'vtt',
        text: parsed.segments.map((s) => s.text).join('\n'),
        segments: parsed.segments,
        durationSeconds: parsed.durationSeconds,
      }
    }
  } else if (chosen === 'lrc') {
    const parsed = parseLrc(normalized)
    if (parsed.segments.length > 0) {
      return {
        format: 'lrc',
        text: parsed.segments.map((s) => s.text).join('\n'),
        segments: parsed.segments,
        durationSeconds: parsed.durationSeconds,
      }
    }
  } else if (chosen === 'timestamped_text') {
    const parsed = parseTimestampedText(normalized)
    if (parsed.segments.length > 0) {
      return {
        format: 'timestamped_text',
        text: parsed.segments.map((s) => s.text).join('\n'),
        segments: parsed.segments,
        durationSeconds: parsed.durationSeconds,
      }
    }
  }

  return {
    format: 'plain',
    text: normalized.trim(),
    segments: [],
    durationSeconds: 0,
  }
}
