/**
 * ffmpeg wrapper for extraction and upload-chunk encoding.
 * Strictly NEVER invokes `ffprobe` and strips metadata tags from extracted audio.
 */
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, rename, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { ENCODER_BY_FORMAT } from './config.js'

const DEFAULT_MAX_OUTPUT_BYTES = 2 * 1024 * 1024 // 2 MiB per stream
const DEFAULT_FFMPEG_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes
const SIGKILL_GRACE_MS = 5_000

const TEXT_SUBTITLE_CODECS = new Set([
  'subrip',
  'srt',
  'ass',
  'ssa',
  'mov_text',
  'webvtt',
  'text',
  'tx3g',
  'jacosub',
  'microdvd',
  'realtext',
  'sami',
  'subviewer',
  'subviewer1',
  'vplayer',
  'mpl2',
  'pjs',
  'stl',
  'ttml',
])

const BITMAP_SUBTITLE_CODECS = new Set([
  'hdmv_pgs_subtitle',
  'pgssub',
  'dvd_subtitle',
  'dvdsub',
  'dvb_subtitle',
  'dvbsub',
  'xsub',
  'vobsub',
])

function runProcess(bin, args, { signal, timeoutMs = DEFAULT_FFMPEG_TIMEOUT_MS, maxOutputBytes = DEFAULT_MAX_OUTPUT_BYTES } = {}) {
  if (signal?.aborted) {
    const err = new Error('ffmpeg cancelled before start')
    err.name = 'AbortError'
    return Promise.reject(err)
  }
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    const stdoutDec = new StringDecoder('utf8')
    const stderrDec = new StringDecoder('utf8')
    let stdout = ''
    let stderr = ''
    let stdoutBytes = 0
    let stderrBytes = 0
    let aborted = false
    let timedOut = false
    let settled = false
    let killTimer = null
    let timeoutTimer = null

    const appendBounded = (current, currentBytes, chunk, decoder) => {
      const nextBytes = currentBytes + chunk.byteLength
      const piece = decoder.write(chunk)
      let combined = current + piece
      if (nextBytes > maxOutputBytes && combined.length > maxOutputBytes) {
        combined = combined.slice(-maxOutputBytes)
      }
      return { text: combined, bytes: Math.min(nextBytes, maxOutputBytes * 2) }
    }

    const scheduleKill = () => {
      try { child.kill('SIGTERM') } catch {}
      if (!killTimer) {
        killTimer = setTimeout(() => {
          try { child.kill('SIGKILL') } catch {}
        }, SIGKILL_GRACE_MS)
        killTimer.unref?.()
      }
    }

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', onAbort)
      if (timeoutTimer) { clearTimeout(timeoutTimer); timeoutTimer = null }
      if (killTimer) { clearTimeout(killTimer); killTimer = null }
    }

    const onAbort = () => {
      aborted = true
      scheduleKill()
    }
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true })
    }
    if (typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0) {
      timeoutTimer = setTimeout(() => {
        timedOut = true
        scheduleKill()
      }, timeoutMs)
      timeoutTimer.unref?.()
    }

    child.stdout.on('data', (d) => {
      const next = appendBounded(stdout, stdoutBytes, d, stdoutDec)
      stdout = next.text
      stdoutBytes = next.bytes
    })
    child.stderr.on('data', (d) => {
      const next = appendBounded(stderr, stderrBytes, d, stderrDec)
      stderr = next.text
      stderrBytes = next.bytes
    })

    child.on('error', (err) => {
      if (settled) return
      settled = true
      cleanup()
      reject(err)
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      cleanup()
      stdout += stdoutDec.end()
      stderr += stderrDec.end()
      if (aborted) {
        const err = new Error('ffmpeg cancelled')
        err.name = 'AbortError'
        return reject(err)
      }
      if (timedOut) {
        const err = new Error(`ffmpeg timed out after ${timeoutMs}ms`)
        err.code = 'AV_FFMPEG_TIMEOUT'
        return reject(err)
      }
      if (code === 0) return resolve({ stdout, stderr, code })
      const err = new Error(`ffmpeg exited with code ${code}: ${stderr.trim().slice(-500)}`)
      err.exitCode = code
      err.stderr = stderr
      reject(err)
    })
  })
}

/**
 * Check that `ffmpegPath` is executable and supports the required encoder for `uploadFormat`.
 * @param {string} ffmpegPath
 * @param {string} uploadFormat
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function checkFfmpegCapabilities(ffmpegPath, uploadFormat, opts = {}) {
  const encoder = ENCODER_BY_FORMAT[uploadFormat]
  if (!encoder) {
    return { ok: false, error: `Unknown uploadFormat "${uploadFormat}"` }
  }
  let encodersOut
  try {
    const res = await runProcess(ffmpegPath, ['-hide_banner', '-encoders'], opts)
    encodersOut = res.stdout
  } catch (err) {
    return { ok: false, error: `ffmpeg executable check failed ("${ffmpegPath}"): ${err.message}` }
  }
  const hasEncoder = new RegExp(`^\\s*A[.\\w]{5}\\s+${encoder}\\s`, 'm').test(encodersOut)
  if (!hasEncoder) {
    return {
      ok: false,
      error: `ffmpeg at "${ffmpegPath}" does not include encoder "${encoder}" required for uploadFormat="${uploadFormat}"`,
    }
  }
  return { ok: true, encoder }
}

/**
 * Extract audio from a local media file into a 16kHz mono PCM16 WAV master.
 * Strips all metadata (`-map_metadata -1`) and limits threads.
 */
export async function extractAudioToWav({ ffmpegPath, ffmpegThreads = 2, sourcePath, outWavPath, signal }) {
  if (typeof sourcePath === 'string' && sourcePath.startsWith('-')) {
    throw new Error(`Refusing sourcePath starting with "-": ${sourcePath}`)
  }
  await mkdir(dirname(outWavPath), { recursive: true })
  const tmpWavPath = `${outWavPath}.${randomBytes(4).toString('hex')}.tmp.wav`
  const args = [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-threads',
    String(ffmpegThreads),
    '-protocol_whitelist',
    'file,pipe',
    '-i',
    sourcePath,
    '-vn',
    '-sn',
    '-dn',
    '-map_metadata',
    '-1',
    '-ac',
    '1',
    '-ar',
    '16000',
    '-c:a',
    'pcm_s16le',
    tmpWavPath,
  ]
  try {
    await runProcess(ffmpegPath, args, { signal })
    await rename(tmpWavPath, outWavPath)
    return outWavPath
  } finally {
    await rm(tmpWavPath, { force: true }).catch(() => {})
  }
}

/**
 * Encode a chunk from the WAV master into the decoupled upload format.
 */
export async function encodeUploadChunk({
  ffmpegPath,
  ffmpegThreads = 2,
  wavPath,
  outPath,
  format,
  signal,
}) {
  await mkdir(dirname(outPath), { recursive: true })
  const args = [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-threads',
    String(ffmpegThreads),
    '-i',
    wavPath,
    '-map_metadata',
    '-1',
    '-ac',
    '1',
    '-ar',
    '16000',
  ]
  if (format === 'flac') {
    args.push('-c:a', 'flac', '-compression_level', '5')
  } else if (format === 'mp3') {
    args.push('-c:a', 'libmp3lame', '-b:a', '48k')
  } else if (format === 'opus') {
    args.push('-c:a', 'libopus', '-b:a', '24k', '-application', 'voip')
  } else if (format === 'wav') {
    args.push('-c:a', 'pcm_s16le')
  } else {
    throw new Error(`Unsupported uploadFormat "${format}"`)
  }
  args.push(outPath)
  await runProcess(ffmpegPath, args, { signal })
  return outPath
}

/**
 * Parse subtitle streams from `ffmpeg -hide_banner -i <file>` stderr output.
 * Strictly avoids `ffprobe`.
 */
export function parseSubtitleStreamsFromStderr(stderr) {
  const lines = String(stderr ?? '').replace(/\r\n?/g, '\n').split('\n')
  const tracks = []
  let subtitleIndex = 0

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const m = /^\s*Stream\s+#\d+:(\d+)(?:\[[^\]]*\])?(?:\(([^)]+)\))?:\s*Subtitle:\s*([A-Za-z0-9_+-]+)(.*)$/i.exec(line)
    if (!m) continue
    const streamIndex = Number(m[1])
    const language = (m[2] ?? '').trim() || 'und'
    const codec = (m[3] ?? '').trim().toLowerCase()
    const tail = m[4] ?? ''
    const isDefault = /\(default\)/i.test(tail)
    const isForced = /\(forced\)/i.test(tail)

    let title = ''
    // Look ahead inside the stream's indented Metadata block for a `title` tag
    for (let j = i + 1; j < lines.length; j += 1) {
      const sub = lines[j]
      if (/^\s*Stream\s+#/i.test(sub) || /^\S/.test(sub)) break
      const tm = /^\s*title\s*:\s*(.+?)\s*$/i.exec(sub)
      if (tm) {
        title = tm[1].trim()
        break
      }
    }

    const isBitmap = BITMAP_SUBTITLE_CODECS.has(codec)
    const extractable = !isBitmap && TEXT_SUBTITLE_CODECS.has(codec)
    tracks.push({
      streamIndex,
      subtitleIndex,
      mapSpec: `0:${streamIndex}`,
      language,
      codec,
      ...(title ? { title } : {}),
      isDefault,
      isForced,
      extractable,
      ...(isBitmap ? { reason: 'bitmap_ocr_required' } : !extractable ? { reason: 'unsupported_codec' } : {}),
    })
    subtitleIndex += 1
  }
  return tracks
}

/**
 * Probe embedded subtitle tracks from a local media file using `ffmpeg -i` (zero `ffprobe`).
 */
export async function probeTextSubtitleTracks({ ffmpegPath, sourcePath, signal }) {
  const args = ['-hide_banner', '-nostdin', '-i', sourcePath]
  let stderr = ''
  try {
    const res = await runProcess(ffmpegPath, args, { signal })
    stderr = res.stderr
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    // `ffmpeg -i <file>` with no output file normally exits with code 1 after printing streams
    if (typeof err?.stderr === 'string' && err.stderr.includes('Input #')) {
      stderr = err.stderr
    } else {
      throw err
    }
  }
  return { tracks: parseSubtitleStreamsFromStderr(stderr) }
}

/**
 * Extract one text subtitle track from a local media file into a clean SRT file.
 */
export async function extractSubtitleToSrt({
  ffmpegPath,
  ffmpegThreads = 2,
  sourcePath,
  streamIndex,
  outSrtPath,
  signal,
}) {
  if (!Number.isInteger(streamIndex) || streamIndex < 0) {
    throw new Error(`Invalid subtitle streamIndex: ${streamIndex}`)
  }
  await mkdir(dirname(outSrtPath), { recursive: true })
  const args = [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-threads',
    String(ffmpegThreads),
    '-i',
    sourcePath,
    '-map',
    `0:${streamIndex}`,
    '-map_metadata',
    '-1',
    '-c:s',
    'srt',
    outSrtPath,
  ]
  await runProcess(ffmpegPath, args, { signal })
  return outSrtPath
}
