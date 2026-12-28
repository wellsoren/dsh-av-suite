/**
 * Filesystem utilities: atomic writes, disk checks, nearest existing parent lookup,
 * and dual exclusive locks (.runner.lock + .task.lock) with heartbeat & stale lock recovery.
 */
import { randomBytes } from 'node:crypto'
import {
  access,
  mkdir,
  open,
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
 * Acquire an exclusive lock file with heartbeat renewal and safe stale-lock recovery.
 * @param {string} lockPath
 * @param {{
 *   taskId?: string,
 *   jobId?: string,
 *   pid?: number,
 *   staleMs?: number,
 *   heartbeatMs?: number,
 *   pidAliveFn?: (pid: number) => boolean,
 *   onStaleRecovered?: (previous: any) => void,
 * }} [meta]
 */
export async function acquireExclusiveLock(lockPath, meta = {}) {
  await mkdir(dirname(lockPath), { recursive: true })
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
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let fh
    try {
      fh = await open(lockPath, 'wx')
      await fh.writeFile(`${JSON.stringify(buildPayload(), null, 2)}\n`, 'utf8')
      await fh.close()
      fh = undefined
      break
    } catch (err) {
      if (fh) {
        try { await fh.close() } catch {}
      }
      if (err?.code !== 'EEXIST') throw err

      let existing
      try {
        existing = JSON.parse(await readFile(lockPath, 'utf8'))
      } catch {
        existing = null
      }

      if (!isStaleLock(existing, { staleMs, pidAliveFn: meta.pidAliveFn })) {
        const holder = new Error(
          `Lock busy: ${lockPath} held by pid=${existing?.pid ?? '?'} taskId=${existing?.taskId ?? '?'} jobId=${existing?.jobId ?? '?'}`,
        )
        holder.code = 'AV_LOCK_BUSY'
        holder.holder = existing
        throw holder
      }

      // Recover stale lock safely
      try {
        await unlink(lockPath)
        recovered = true
        meta.onStaleRecovered?.(existing)
      } catch (unlinkErr) {
        if (unlinkErr?.code !== 'ENOENT') throw unlinkErr
      }
    }
  }

  let released = false
  const timer =
    heartbeatMs > 0
      ? setInterval(() => {
          if (released) return
          void atomicWriteJson(lockPath, buildPayload()).catch(() => {})
        }, heartbeatMs)
      : null
  timer?.unref?.()

  return {
    lockPath,
    recoveredStale: recovered,
    async updateMeta(patch) {
      if (released) return
      Object.assign(meta, patch)
      await atomicWriteJson(lockPath, buildPayload())
    },
    async release() {
      if (released) return
      released = true
      if (timer) clearInterval(timer)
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
