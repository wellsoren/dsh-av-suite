/**
 * ffmpeg wrapper for extraction and upload-chunk encoding.
 * Strictly NEVER invokes `ffprobe` and strips metadata tags from extracted audio.
 */
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { ENCODER_BY_FORMAT } from './config.js'

function runProcess(bin, args, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    let aborted = false

    const onAbort = () => {
      aborted = true
      try { child.kill('SIGTERM') } catch {}
    }
    if (signal) {
      if (signal.aborted) {
        onAbort()
        const err = new Error('ffmpeg cancelled before start')
        err.name = 'AbortError'
        return reject(err)
      }
      signal.addEventListener('abort', onAbort, { once: true })
    }

    child.stdout.on('data', (d) => { stdout += d.toString('utf8') })
    child.stderr.on('data', (d) => { stderr += d.toString('utf8') })

    child.on('error', (err) => {
      if (signal) signal.removeEventListener('abort', onAbort)
      reject(err)
    })
    child.on('close', (code) => {
      if (signal) signal.removeEventListener('abort', onAbort)
      if (aborted) {
        const err = new Error('ffmpeg cancelled')
        err.name = 'AbortError'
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
  const hasEncoder = new RegExp(`\\s${encoder}\\s`).test(encodersOut)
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
  await mkdir(dirname(outWavPath), { recursive: true })
  const args = [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-threads',
    String(ffmpegThreads),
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
    outWavPath,
  ]
  await runProcess(ffmpegPath, args, { signal })
  return outWavPath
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
  } else {
    args.push('-c:a', 'pcm_s16le')
  }
  args.push(outPath)
  await runProcess(ffmpegPath, args, { signal })
  return outPath
}
