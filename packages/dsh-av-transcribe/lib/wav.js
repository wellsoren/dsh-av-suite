/**
 * Pure PCM16 WAV parser, duration calculation, silence-aware chunk planner,
 * dynamic resplit planner, and WAV slicer.
 * Strictly zero `ffprobe` dependency — reads header & raw PCM samples directly.
 */
import { open, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

async function readExact(fh, buf, offset, length, position) {
  let total = 0
  while (total < length) {
    const { bytesRead } = await fh.read(buf, offset + total, length - total, position + total)
    if (bytesRead <= 0) break
    total += bytesRead
  }
  return total
}

/**
 * Parse a standard WAV file header and locate the `data` chunk.
 * @param {string} wavPath
 * @returns {Promise<{
 *   audioFormat: number,
 *   channels: number,
 *   sampleRate: number,
 *   bitsPerSample: number,
 *   byteRate: number,
 *   blockAlign: number,
 *   dataOffset: number,
 *   dataSize: number,
 *   durationSeconds: number,
 * }>}
 */
export async function parseWavHeader(wavPath) {
  const fh = await open(wavPath, 'r')
  try {
    const info = await fh.stat()
    const head = Buffer.alloc(Math.min(12, info.size))
    const headRead = await readExact(fh, head, 0, head.length, 0)
    if (headRead < 12 || head.toString('ascii', 0, 4) !== 'RIFF' || head.toString('ascii', 8, 12) !== 'WAVE') {
      throw new Error(`Invalid WAV file header: ${wavPath}`)
    }

    let offset = 12
    let fmt = null
    let dataOffset = -1
    let dataSize = 0
    const chunkHdr = Buffer.alloc(8)

    while (offset + 8 <= info.size) {
      const hdrRead = await readExact(fh, chunkHdr, 0, 8, offset)
      if (hdrRead < 8) break
      const id = chunkHdr.toString('ascii', 0, 4)
      const size = chunkHdr.readUInt32LE(4)
      const payloadStart = offset + 8

      if (id === 'fmt ' && size >= 16) {
        const fmtBuf = Buffer.alloc(16)
        const fmtRead = await readExact(fh, fmtBuf, 0, 16, payloadStart)
        if (fmtRead < 16) {
          throw new Error(`Truncated WAV fmt chunk: ${wavPath}`)
        }
        fmt = {
          audioFormat: fmtBuf.readUInt16LE(0),
          channels: fmtBuf.readUInt16LE(2),
          sampleRate: fmtBuf.readUInt32LE(4),
          byteRate: fmtBuf.readUInt32LE(8),
          blockAlign: fmtBuf.readUInt16LE(12),
          bitsPerSample: fmtBuf.readUInt16LE(14),
        }
      } else if (id === 'data') {
        dataOffset = payloadStart
        dataSize = Math.min(size, Math.max(0, info.size - payloadStart))
        // Handle streaming WAV where size may be 0xFFFFFFFF
        if (size === 0 || size === 0xffffffff) {
          dataSize = Math.max(0, info.size - payloadStart)
        }
        break
      }

      offset = payloadStart + size + (size % 2)
    }

    if (!fmt || dataOffset < 0) {
      throw new Error(`WAV missing fmt or data chunk: ${wavPath}`)
    }
    if (fmt.audioFormat !== 1 || fmt.bitsPerSample !== 16 || fmt.byteRate <= 0) {
      throw new Error(`Unsupported WAV format (expected PCM16): format=${fmt.audioFormat} bits=${fmt.bitsPerSample}`)
    }
    if (
      fmt.channels <= 0 ||
      fmt.sampleRate <= 0 ||
      fmt.blockAlign <= 0 ||
      fmt.blockAlign !== fmt.channels * (fmt.bitsPerSample / 8)
    ) {
      throw new Error(
        `Invalid WAV fmt parameters: channels=${fmt.channels} sampleRate=${fmt.sampleRate} blockAlign=${fmt.blockAlign}`,
      )
    }

    return {
      ...fmt,
      dataOffset,
      dataSize,
      durationSeconds: dataSize / fmt.byteRate,
    }
  } finally {
    await fh.close()
  }
}

/**
 * Compute RMS energy inside `[startSec, endSec]` sampled in fixed windows,
 * returning the quietest window center. Prefers windows below `silenceThreshold`.
 */
async function findQuietCutPoint(wavPath, header, searchStartSec, searchEndSec, opts = {}) {
  const windowSec = opts.windowSec ?? 0.5
  const silenceThreshold = opts.silenceThreshold ?? 0.012 // ~ -38 dBFS for PCM16 normalized to [-1, 1]
  const clampedStart = Math.max(0, searchStartSec)
  const clampedEnd = Math.min(header.durationSeconds, searchEndSec)
  if (clampedEnd <= clampedStart) {
    return { timeSec: clampedEnd, reason: 'end' }
  }

  const windowBytes = Math.max(
    header.blockAlign,
    Math.floor((windowSec * header.byteRate) / header.blockAlign) * header.blockAlign,
  )
  const stepBytes = windowBytes
  const startByte = Math.floor((clampedStart * header.byteRate) / header.blockAlign) * header.blockAlign
  const endByte = Math.min(
    header.dataSize,
    Math.floor((clampedEnd * header.byteRate) / header.blockAlign) * header.blockAlign,
  )

  const fh = await open(wavPath, 'r')
  try {
    const buf = Buffer.alloc(windowBytes)
    let bestRms = Infinity
    let bestByte = endByte

    for (let pos = startByte; pos + header.blockAlign <= endByte; pos += stepBytes) {
      const toRead = Math.min(windowBytes, endByte - pos)
      const { bytesRead } = await fh.read(buf, 0, toRead, header.dataOffset + pos)
      const sampleCount = Math.floor(bytesRead / 2)
      if (sampleCount === 0) continue
      let sumSq = 0
      for (let i = 0; i < sampleCount; i += 1) {
        const s = buf.readInt16LE(i * 2) / 32768
        sumSq += s * s
      }
      const rms = Math.sqrt(sumSq / sampleCount)
      if (rms < bestRms) {
        bestRms = rms
        bestByte = pos + Math.floor(bytesRead / 2 / header.blockAlign) * header.blockAlign
      }
    }

    const timeSec = Number((bestByte / header.byteRate).toFixed(3))
    const isSilence = bestRms <= silenceThreshold
    return {
      timeSec,
      rms: Number((Number.isFinite(bestRms) ? bestRms : 0).toFixed(6)),
      reason: isSilence ? 'silence' : 'min_energy',
    }
  } finally {
    await fh.close()
  }
}

/**
 * Format chunk IDs like "0001", "0002", ...
 */
export function formatChunkId(index1Based) {
  return String(index1Based).padStart(4, '0')
}

/**
 * Plan silence-aware overlapping chunks over a PCM16 WAV master.
 * @param {string} wavPath
 * @param {{
 *   targetChunkSeconds?: number,
 *   overlapSeconds?: number,
 *   searchWindowSeconds?: number,
 *   silenceThreshold?: number,
 *   startSec?: number,
 *   endSec?: number,
 *   parentChunkId?: string,
 * }} [opts]
 */
export async function planChunksFromWav(wavPath, opts = {}) {
  const header = await parseWavHeader(wavPath)
  const target = Math.max(1, Number(opts.targetChunkSeconds ?? 480))
  const overlap = Math.max(0, Math.min(Number(opts.overlapSeconds ?? 10), target * 0.4))
  const searchWindow = Math.min(Number(opts.searchWindowSeconds ?? 30), target * 0.25)
  const totalStart = Math.max(0, Number(opts.startSec ?? 0))
  const totalEnd = Math.min(header.durationSeconds, Number(opts.endSec ?? header.durationSeconds))

  const chunks = []
  let cursor = totalStart
  let idx = 1

  while (cursor < totalEnd - 0.001) {
    const idealEnd = cursor + target
    let endSec
    let boundaryReason = 'end'
    let boundaryRms

    if (idealEnd >= totalEnd - 0.5) {
      endSec = totalEnd
      boundaryReason = 'end'
    } else {
      const cut = await findQuietCutPoint(
        wavPath,
        header,
        Math.max(cursor + target * 0.5, idealEnd - searchWindow),
        Math.min(totalEnd, idealEnd + searchWindow * 0.5),
        { silenceThreshold: opts.silenceThreshold },
      )
      endSec = cut.timeSec
      boundaryReason = cut.reason
      boundaryRms = cut.rms
      if (endSec <= cursor + 0.5) {
        endSec = Math.min(totalEnd, idealEnd)
        boundaryReason = 'forced'
      }
    }

    const startRounded = Number(cursor.toFixed(3))
    const endRounded = Number(endSec.toFixed(3))
    const id = opts.parentChunkId ? `${opts.parentChunkId}.${idx}` : formatChunkId(idx)

    chunks.push({
      id,
      ...(opts.parentChunkId ? { parentChunkId: opts.parentChunkId } : {}),
      startSec: startRounded,
      endSec: endRounded,
      durationSec: Number((endRounded - startRounded).toFixed(3)),
      boundaryReason,
      ...(boundaryRms !== undefined ? { boundaryRms } : {}),
      pcmBytes: Math.round((endRounded - startRounded) * header.byteRate),
    })

    if (endSec >= totalEnd - 0.001) break
    cursor = Math.max(cursor + 0.5, endSec - overlap)
    idx += 1
  }

  return { header, chunks }
}

/**
 * Split an existing chunk into smaller child chunks (e.g. 0003 -> 0003.1, 0003.2)
 * when a profile reports payload_too_large or has a tighter maxSeconds limit.
 */
export async function planResplitChunk(wavPath, parentChunk, opts = {}) {
  const target = Math.max(5, Number(opts.targetChunkSeconds ?? Math.floor(parentChunk.durationSec / 2)))
  const overlap = Math.max(0, Math.min(Number(opts.overlapSeconds ?? 5), target * 0.25))
  const { chunks } = await planChunksFromWav(wavPath, {
    targetChunkSeconds: target,
    overlapSeconds: overlap,
    searchWindowSeconds: Math.min(10, target * 0.2),
    startSec: parentChunk.startSec,
    endSec: parentChunk.endSec,
    parentChunkId: parentChunk.id,
  })
  if (chunks.length <= 1) {
    // Force a clean midpoint split if silence search collapsed it to one chunk
    const mid = parentChunk.startSec + parentChunk.durationSec / 2
    const ov = Math.min(overlap / 2, parentChunk.durationSec * 0.1)
    return [
      {
        id: `${parentChunk.id}.1`,
        parentChunkId: parentChunk.id,
        startSec: Number(parentChunk.startSec.toFixed(3)),
        endSec: Number(Math.min(parentChunk.endSec, mid + ov).toFixed(3)),
        durationSec: Number((Math.min(parentChunk.endSec, mid + ov) - parentChunk.startSec).toFixed(3)),
        boundaryReason: 'resplit_midpoint',
      },
      {
        id: `${parentChunk.id}.2`,
        parentChunkId: parentChunk.id,
        startSec: Number(Math.max(parentChunk.startSec, mid - ov).toFixed(3)),
        endSec: Number(parentChunk.endSec.toFixed(3)),
        durationSec: Number((parentChunk.endSec - Math.max(parentChunk.startSec, mid - ov)).toFixed(3)),
        boundaryReason: 'resplit_midpoint',
      },
    ]
  }
  return chunks
}

/**
 * Slice a `[startSec, endSec]` range from a PCM16 WAV master into a standalone WAV file.
 */
export async function sliceWavChunk(srcWavPath, outWavPath, startSec, endSec) {
  const header = await parseWavHeader(srcWavPath)
  const startByte = Math.max(
    0,
    Math.floor((startSec * header.byteRate) / header.blockAlign) * header.blockAlign,
  )
  const endByte = Math.min(
    header.dataSize,
    Math.ceil((endSec * header.byteRate) / header.blockAlign) * header.blockAlign,
  )
  const dataBytes = Math.max(0, endByte - startByte)

  const wavHeader = Buffer.alloc(44)
  wavHeader.write('RIFF', 0, 'ascii')
  wavHeader.writeUInt32LE(36 + dataBytes, 4)
  wavHeader.write('WAVE', 8, 'ascii')
  wavHeader.write('fmt ', 12, 'ascii')
  wavHeader.writeUInt32LE(16, 16)
  wavHeader.writeUInt16LE(1, 20)
  wavHeader.writeUInt16LE(header.channels, 22)
  wavHeader.writeUInt32LE(header.sampleRate, 24)
  wavHeader.writeUInt32LE(header.byteRate, 28)
  wavHeader.writeUInt16LE(header.blockAlign, 32)
  wavHeader.writeUInt16LE(header.bitsPerSample, 34)
  wavHeader.write('data', 36, 'ascii')
  wavHeader.writeUInt32LE(dataBytes, 40)

  await mkdir(dirname(outWavPath), { recursive: true })
  const srcFh = await open(srcWavPath, 'r')
  let dstFh
  try {
    dstFh = await open(outWavPath, 'w')
    await dstFh.write(wavHeader, 0, 44, 0)
    const chunkSize = 1024 * 1024 // 1 MiB streaming copy to avoid 2x memory peak
    const buf = Buffer.allocUnsafe(Math.min(chunkSize, Math.max(1, dataBytes)))
    let remaining = dataBytes
    let srcPos = header.dataOffset + startByte
    let dstPos = 44
    let actualDataBytes = 0
    while (remaining > 0) {
      const toRead = Math.min(buf.length, remaining)
      const { bytesRead } = await srcFh.read(buf, 0, toRead, srcPos)
      if (bytesRead <= 0) break
      await dstFh.write(buf, 0, bytesRead, dstPos)
      srcPos += bytesRead
      dstPos += bytesRead
      actualDataBytes += bytesRead
      remaining -= bytesRead
    }
    if (actualDataBytes !== dataBytes) {
      // Patch header with actual copied bytes if source was shorter than expected.
      wavHeader.writeUInt32LE(36 + actualDataBytes, 4)
      wavHeader.writeUInt32LE(actualDataBytes, 40)
      await dstFh.write(wavHeader, 0, 44, 0)
    }
    return { sizeBytes: 44 + actualDataBytes, durationSec: actualDataBytes / header.byteRate }
  } finally {
    if (dstFh) await dstFh.close().catch(() => {})
    await srcFh.close().catch(() => {})
  }
}

/**
 * Detect speech boundaries and silence pauses from a PCM16 WAV master using streaming reads
 * (bounded memory even for multi-hour recordings; zero ffprobe dependency).
 *
 * @param {string} wavPath
 * @param {{ frameSec?: number, minPauseSec?: number }} [opts]
 * @returns {Promise<{
 *   durationSeconds: number,
 *   speechStartSec: number,
 *   speechEndSec: number,
 *   threshold: number,
 *   pauses: Array<{ startSec: number, endSec: number, midSec: number, durationSec: number }>,
 * }>}
 */
export async function detectSpeechPauses(wavPath, opts = {}) {
  const header = await parseWavHeader(wavPath)
  const frameSec = opts.frameSec ?? 0.05
  const minPauseSec = opts.minPauseSec ?? 0.24
  const frameBytes = Math.max(
    header.blockAlign,
    Math.floor((frameSec * header.byteRate) / header.blockAlign) * header.blockAlign,
  )
  const batchFrames = 200 // ~10s per read call for fast streaming I/O
  const batchBytes = frameBytes * batchFrames
  const rmsValues = []

  const fh = await open(wavPath, 'r')
  try {
    const buf = Buffer.alloc(batchBytes)
    let leftover = 0
    let pos = 0
    while (pos < header.dataSize) {
      const toRead = Math.min(batchBytes - leftover, header.dataSize - pos)
      const { bytesRead } = await fh.read(buf, leftover, toRead, header.dataOffset + pos)
      if (bytesRead <= 0) break
      pos += bytesRead
      const avail = leftover + bytesRead
      const isEof = pos >= header.dataSize
      const alignedEnd = isEof ? avail : Math.floor(avail / frameBytes) * frameBytes
      for (let off = 0; off + header.blockAlign <= alignedEnd; off += frameBytes) {
        const end = Math.min(alignedEnd, off + frameBytes)
        let sumSq = 0
        let count = 0
        for (let i = off; i + 1 < end; i += 2) {
          const sample = buf.readInt16LE(i) / 32768
          sumSq += sample * sample
          count += 1
        }
        rmsValues.push(count > 0 ? Math.sqrt(sumSq / count) : 0)
      }
      leftover = avail - alignedEnd
      if (leftover > 0) {
        buf.copy(buf, 0, alignedEnd, avail)
      }
    }
  } finally {
    await fh.close()
  }

  const totalFrames = rmsValues.length
  if (totalFrames === 0) {
    return {
      durationSeconds: header.durationSeconds,
      speechStartSec: 0,
      speechEndSec: header.durationSeconds,
      threshold: 0.012,
      pauses: [],
    }
  }

  // Adaptive silence threshold from non-zero frame distribution (handles quiet & loud recordings)
  const sorted = rmsValues.filter((v) => v > 0.0005).sort((a, b) => a - b)
  let threshold = 0.012
  if (sorted.length >= 20) {
    const p20 = sorted[Math.floor(sorted.length * 0.2)]
    const p75 = sorted[Math.floor(sorted.length * 0.75)]
    threshold = Math.max(0.006, Math.min(0.035, Math.max(p20 * 1.4, p75 * 0.16)))
  }

  const frameDuration = frameBytes / header.byteRate
  let firstSpeech = 0
  while (firstSpeech < totalFrames && rmsValues[firstSpeech] < threshold) firstSpeech += 1
  let lastSpeech = totalFrames - 1
  while (lastSpeech > firstSpeech && rmsValues[lastSpeech] < threshold) lastSpeech -= 1

  const speechStartSec = firstSpeech >= totalFrames ? 0 : Number((firstSpeech * frameDuration).toFixed(3))
  const speechEndSec = firstSpeech >= totalFrames
    ? header.durationSeconds
    : Number(Math.min(header.durationSeconds, (lastSpeech + 1) * frameDuration).toFixed(3))

  const pauses = []
  let runStart = -1
  for (let i = firstSpeech; i <= lastSpeech; i += 1) {
    if (rmsValues[i] < threshold) {
      if (runStart === -1) runStart = i
    } else if (runStart !== -1) {
      const dur = (i - runStart) * frameDuration
      if (dur >= minPauseSec) {
        const startSec = Number((runStart * frameDuration).toFixed(3))
        const endSec = Number((i * frameDuration).toFixed(3))
        pauses.push({
          startSec,
          endSec,
          midSec: Number(((startSec + endSec) / 2).toFixed(3)),
          durationSec: Number(dur.toFixed(3)),
        })
      }
      runStart = -1
    }
  }

  return {
    durationSeconds: Number(header.durationSeconds.toFixed(3)),
    speechStartSec,
    speechEndSec,
    threshold: Number(threshold.toFixed(5)),
    pauses,
  }
}

/**
 * Create a tiny valid PCM16 mono WAV file (useful for unit tests and diagnostics).
 */
export function buildPcm16WavBuffer({ durationSec = 1, sampleRate = 16000, fillFn } = {}) {
  const numSamples = Math.max(1, Math.round(sampleRate * durationSec))
  const dataBytes = numSamples * 2
  const buf = Buffer.alloc(44 + dataBytes)
  buf.write('RIFF', 0, 'ascii')
  buf.writeUInt32LE(36 + dataBytes, 4)
  buf.write('WAVE', 8, 'ascii')
  buf.write('fmt ', 12, 'ascii')
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36, 'ascii')
  buf.writeUInt32LE(dataBytes, 40)
  if (typeof fillFn === 'function') {
    for (let i = 0; i < numSamples; i += 1) {
      const sample = Math.max(-1, Math.min(1, fillFn(i / sampleRate, i)))
      buf.writeInt16LE(Math.round(sample * 32767), 44 + i * 2)
    }
  }
  return buf
}
