/**
 * Filesystem utilities: atomic writes, disk checks, nearest existing parent lookup,
 * and dual exclusive locks (.runner.lock + .task.lock) with heartbeat & stale lock recovery.
 */
import { randomBytes } from 'node:crypto'
import {
  access,
  link,
  mkdir,
  readFile,
  rename,
  stat,
  statfs,
  unlink,
  writeFile,
} from 'node:fs/promises'
import { constants as FS_CONSTANTS } from 'node:fs'
import { dirname, join } from 'node:path'

export const DEFAULT_HEARTBEAT_MS = 10_000
export const DEFAULT_STALE_MS = 60_000

/**
 * Atomically write UTF-8 text or Buffer to `targetPath` via sibling temp file + rename.
 * @param {string} targetPath
 * @param {string | Buffer} data
 */
export async function atomicWriteFile(targetPath, data) {
  await mkdir(dirname(targetPath), { recursive: true })
  const tmpPath = `${targetPath}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`
  try {
    await writeFile(tmpPath, data)
    await rename(tmpPath, targetPath)
  } catch (err) {
    try { await unlink(tmpPath) } catch {}
    throw err
  }
}

export async function atomicWriteJson(targetPath, obj) {
  const content = `${JSON.stringify(obj, null, 2)}\n`
  await atomicWriteFile(targetPath, content)
}

export async function readJsonIfExists(filePath) {
  try {
    const raw = await readFile(filePath, 'utf8')
    return JSON.parse(raw)
  } catch (err) {
    if (err?.code === 'ENOENT') return undefined
    throw err
  }
}

export async function fileExists(filePath) {
  try {
    await access(filePath, FS_CONSTANTS.F_OK)
    return true
  } catch {
    return false
  }
}

export async function isRegularFile(filePath) {
  try {
    const st = await stat(filePath)
    return st.isFile()
  } catch {
    return false
  }
}

/**
 * Walk upward from `dirPath` until an existing directory is found.
 * Used during preflight when `outputRoot` has not been created yet.
 * @param {string} dirPath
 * @returns {Promise<string>}
 */
export async function findNearestExistingDir(dirPath) {
  let current = dirPath
  for (;;) {
    try {
      const st = await stat(current)
      if (st.isDirectory()) return current
    } catch {}
    const parent = dirname(current)
    if (parent === current) return current
    current = parent
  }
}

export async function checkDirWritable(dirPath) {
  const existing = await findNearestExistingDir(dirPath)
  await access(existing, FS_CONSTANTS.W_OK | FS_CONSTANTS.R_OK)
  return existing
}

/**
 * Query free disk bytes on the filesystem containing `dirPath`.
 * @param {string} dirPath
 * @returns {Promise<number | undefined>}
 */
export async function getFreeDiskBytes(dirPath) {
  const existing = await findNearestExistingDir(dirPath)
  try {
    const info = await statfs(existing)
    return Number(info.bavail) * Number(info.bsize)
  } catch {
    return undefined
  }
}

/**
 * Check whether an OS process ID currently exists.
 * @param {number} pid
 * @returns {boolean}
 */
export function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    // EPERM means the process exists under another user.
    return err?.code === 'EPERM'
  }
}

/**
 * Determine whether a lock payload is stale (dead PID or expired heartbeat).
 * @param {any} lockData
 * @param {{ nowMs?: number, staleMs?: number, pidAliveFn?: (pid: number) => boolean }} [opts]
 */
export function isStaleLock(lockData, opts = {}) {
  const nowMs = opts.nowMs ?? Date.now()
  const staleMs = opts.staleMs ?? DEFAULT_STALE_MS
  const pidAlive = opts.pidAliveFn ?? isPidAlive
  if (!lockData || typeof lockData !== 'object') return true
  if (typeof lockData.pid === 'number' && !pidAlive(lockData.pid)) return true
  const hb = Date.parse(lockData.heartbeatAt || lockData.startedAt || '')
  if (Number.isNaN(hb)) return true
  return nowMs - hb > staleMs
}

/**
 * Check whether an on-disk lock file is currently held by a live, non-stale process.
 * @param {string} lockPath
 * @param {{ staleMs?: number, pidAliveFn?: (pid: number) => boolean }} [opts]
 */
export async function isLockFileLive(lockPath, opts = {}) {
  let existing
  try {
    existing = await readJsonIfExists(lockPath)
  } catch {
    return false
  }
  if (!existing) return false
  return !isStaleLock(existing, opts)
}

/**
 * Acquire an exclusive lock file with heartbeat renewal and safe stale-lock recovery.
 * @param {string} lockPath
 * @param {{
 *   taskId?: string,
 *   jobId?: string,
 *   pid?: number,
 *   staleMs?: number,
 *   heartbeatMs?: number,
 *   createDir?: boolean,
 *   pidAliveFn?: (pid: number) => boolean,
 *   onStaleRecovered?: (previous: any) => void,
 * }} [meta]
 */
export async function acquireExclusiveLock(lockPath, meta = {}) {
  const lockDir = dirname(lockPath)
  if (meta.createDir === false) {
    const dirInfo = await stat(lockDir)
    if (!dirInfo.isDirectory()) {
      const err = new Error(`Lock directory is not a directory: ${lockDir}`)
      err.code = 'ENOTDIR'
      throw err
    }
  } else {
    await mkdir(lockDir, { recursive: true })
  }
  const pid = meta.pid ?? process.pid
  const staleMs = meta.staleMs ?? DEFAULT_STALE_MS
  const heartbeatMs = meta.heartbeatMs ?? DEFAULT_HEARTBEAT_MS
  const token = randomBytes(6).toString('hex')
  const startedAt = new Date().toISOString()

  const buildPayload = () => ({
    pid,
    token,
    taskId: meta.taskId ?? null,
    jobId: meta.jobId ?? null,
    startedAt,
    heartbeatAt: new Date().toISOString(),
  })

  let recovered = false
  let acquired = false
  for (let attempt = 0; attempt < 3; attempt += 1) {
    // Write full JSON payload to a sibling temp file, then atomically publish via hard link
    // so concurrent readers never observe a 0-byte lock file and mistakenly treat a live lock as stale.
    const tmpPath = `${lockPath}.${pid}.${randomBytes(4).toString('hex')}.tmp`
    try {
      await writeFile(tmpPath, `${JSON.stringify(buildPayload(), null, 2)}\n`, { encoding: 'utf8', flag: 'wx' })
      await link(tmpPath, lockPath)
      acquired = true
      break
    } catch (err) {
      if (err?.code !== 'EEXIST') throw err

      let existing
      let isEmptyCorrupt = false
      try {
        existing = await readJsonIfExists(lockPath)
        if (existing === undefined) {
          // Vanished between link EEXIST and read: retry immediately.
          continue
        }
      } catch {
        existing = null
        isEmptyCorrupt = true
      }

      if (isEmptyCorrupt) {
        // Give a freshly created/corrupted lock file a short grace period before reclaiming.
        try {
          const st = await stat(lockPath)
          if (Date.now() - st.mtimeMs < 2000) {
            const holder = new Error(`Lock busy: ${lockPath} (initializing)`)
            holder.code = 'AV_LOCK_BUSY'
            throw holder
          }
        } catch (stErr) {
          if (stErr?.code === 'AV_LOCK_BUSY') throw stErr
          if (stErr?.code === 'ENOENT') continue
        }
      }

      if (!isStaleLock(existing, { staleMs, pidAliveFn: meta.pidAliveFn })) {
        const holder = new Error(
          `Lock busy: ${lockPath} held by pid=${existing?.pid ?? '?'} taskId=${existing?.taskId ?? '?'} jobId=${existing?.jobId ?? '?'}`,
        )
        holder.code = 'AV_LOCK_BUSY'
        holder.holder = existing
        throw holder
      }

      // Recover stale lock safely: re-read token check isn't atomic on POSIX, so check mtime/token
      // right before unlink to minimize TOCTOU against a newly acquired lock.
      try {
        const recheck = await readJsonIfExists(lockPath).catch(() => null)
        const sameHolder =
          (recheck === null && existing === null) ||
          (recheck && existing && recheck.token === existing.token && recheck.pid === existing.pid)
        if (recheck === undefined) continue
        if (sameHolder || isStaleLock(recheck, { staleMs, pidAliveFn: meta.pidAliveFn })) {
          await unlink(lockPath)
          recovered = true
          meta.onStaleRecovered?.(existing)
        } else {
          const holder = new Error(
            `Lock busy: ${lockPath} held by pid=${recheck?.pid ?? '?'} taskId=${recheck?.taskId ?? '?'} jobId=${recheck?.jobId ?? '?'}`,
          )
          holder.code = 'AV_LOCK_BUSY'
          holder.holder = recheck
          throw holder
        }
      } catch (unlinkErr) {
        if (unlinkErr?.code !== 'ENOENT') throw unlinkErr
      }
    } finally {
      await unlink(tmpPath).catch(() => {})
    }
  }

  if (!acquired) {
    const err = new Error(`Lock busy: failed to acquire ${lockPath} after 3 attempts`)
    err.code = 'AV_LOCK_BUSY'
    throw err
  }

  let released = false
  let heartbeatInFlight = null
  const runHeartbeat = () => {
    if (released || heartbeatInFlight) return heartbeatInFlight
    heartbeatInFlight = (async () => {
      try {
        const current = await readJsonIfExists(lockPath)
        if (released || !current || current.token !== token) return
        await atomicWriteJson(lockPath, buildPayload())
      } catch {}
    })().finally(() => {
      heartbeatInFlight = null
    })
    return heartbeatInFlight
  }
  const timer =
    heartbeatMs > 0
      ? setInterval(() => {
          void runHeartbeat()
        }, heartbeatMs)
      : null
  timer?.unref?.()

  return {
    lockPath,
    recoveredStale: recovered,
    async updateMeta(patch) {
      if (released) return
      if (heartbeatInFlight) await heartbeatInFlight.catch(() => {})
      if (released) return
      Object.assign(meta, patch)
      const current = await readJsonIfExists(lockPath).catch(() => null)
      if (!released && current && current.token === token) {
        await atomicWriteJson(lockPath, buildPayload())
      }
    },
    async release() {
      if (released) return
      released = true
      if (timer) clearInterval(timer)
      if (heartbeatInFlight) await heartbeatInFlight.catch(() => {})
      try {
        const current = await readJsonIfExists(lockPath)
        if (!current || current.token === token) {
          await unlink(lockPath)
        }
      } catch {}
    },
  }
}

/**
 * Acquire ONLY the task directory lock (`<outputRoot>/<taskId>/.task.lock`) without blocking
 * unrelated tasks on the global `.runner.lock`. Never creates a missing/deleted task directory.
 */
export async function acquireTaskLockOnly(outputRoot, taskId, opts = {}) {
  const taskLockPath = join(outputRoot, taskId, '.task.lock')
  return acquireExclusiveLock(taskLockPath, { ...opts, taskId, createDir: false })
}

/**
 * Acquire both the global runner lock (`<outputRoot>/.runner.lock`) and
 * the task directory lock (`<outputRoot>/<taskId>/.task.lock`).
 */
export async function acquireTaskLocks(outputRoot, taskId, opts = {}) {
  const runnerLockPath = join(outputRoot, '.runner.lock')
  const taskLockPath = join(outputRoot, taskId, '.task.lock')
  const runnerLock = await acquireExclusiveLock(runnerLockPath, { ...opts, taskId })
  try {
    const taskLock = await acquireExclusiveLock(taskLockPath, { ...opts, taskId })
    return {
      runnerLock,
      taskLock,
      recoveredStale: runnerLock.recoveredStale || taskLock.recoveredStale,
      async updateJobId(jobId) {
        await runnerLock.updateMeta({ jobId })
        await taskLock.updateMeta({ jobId })
      },
      async release() {
        await taskLock.release()
        await runnerLock.release()
      },
    }
  } catch (err) {
    await runnerLock.release()
    throw err
  }
}
