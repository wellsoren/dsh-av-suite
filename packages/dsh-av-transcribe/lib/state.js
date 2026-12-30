/**
 * Task directory layout, task.json snapshot management, and status listing.
 */
import { readdir } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { atomicWriteJson, fileExists, readJsonIfExists } from './fs-utils.js'

export const TASK_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
export const ARCHIVE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/

export function isValidTaskId(taskId) {
  return typeof taskId === 'string' && TASK_ID_RE.test(taskId) && !taskId.includes('..')
}

export function isValidArchiveId(archiveId) {
  return typeof archiveId === 'string' && ARCHIVE_ID_RE.test(archiveId) && !archiveId.includes('..')
}

export function resolveSafeTaskDir(outputRoot, taskId) {
  if (!isValidTaskId(taskId)) return null
  const root = resolve(String(outputRoot ?? ''))
  const dir = resolve(root, taskId)
  const rel = relative(root, dir)
  if (!rel || rel.startsWith('..') || rel.includes('/') || rel.includes('\\')) return null
  return dir
}

export function taskPaths(outputRoot, taskId) {
  const dir = join(outputRoot, taskId)
  return {
    dir,
    taskJson: join(dir, 'task.json'),
    taskLock: join(dir, '.task.lock'),
    audioWav: join(dir, 'audio.wav'),
    chunksDir: join(dir, 'chunks'),
    manifestJson: join(dir, 'chunks', 'manifest.json'),
    pausesJson: join(dir, 'chunks', 'pauses.json'),
    uploadDir: join(dir, 'chunks', 'upload'),
    asrDir: join(dir, 'asr'),
    asrPrimaryDir: join(dir, 'asr', 'primary'),
    asrPrimaryTxt: join(dir, 'asr', 'primary.txt'),
    asrReportJson: join(dir, 'asr', 'report.json'),
    asrEmbeddedSrt: join(dir, 'asr', 'embedded.srt'),
    proofreadDir: join(dir, 'proofread'),
    proofreadAttemptsDir: join(dir, 'proofread', 'attempts'),
    proofreadRawTxt: join(dir, 'proofread', 'raw.txt'),
    proofreadDraftTxt: join(dir, 'proofread', 'draft.txt'),
    proofreadHumanTxt: join(dir, 'proofread', 'human.txt'),
    proofreadDiffMd: join(dir, 'proofread', 'diff.md'),
    proofreadReportJson: join(dir, 'proofread', 'report.json'),
    proofreadSuspectsJson: join(dir, 'proofread', 'suspects.json'),
    formatDir: join(dir, 'format'),
    formatReportJson: join(dir, 'format', 'report.json'),
    formatFailedDraftMd: join(dir, 'format', 'failed-draft.md'),
    historyDir: join(dir, 'history'),
    transcriptTxt: join(dir, 'transcript.txt'),
    transcriptMd: join(dir, 'transcript.md'),
  }
}

export async function loadTask(outputRoot, taskId) {
  const paths = taskPaths(outputRoot, taskId)
  return readJsonIfExists(paths.taskJson)
}

export async function saveTask(outputRoot, task) {
  const paths = taskPaths(outputRoot, task.taskId)
  task.updatedAt = new Date().toISOString()
  await atomicWriteJson(paths.taskJson, task)
  return task
}

export async function listRecentTasks(outputRoot, limit = 20) {
  if (!(await fileExists(outputRoot))) return []
  const entries = await readdir(outputRoot, { withFileTypes: true })
  const tasks = []
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue
    try {
      const task = await loadTask(outputRoot, e.name)
      if (task && task.taskId) tasks.push(task)
    } catch {}
  }
  tasks.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
  return tasks.slice(0, limit)
}

export async function listHistoryEntries(outputRoot, taskId) {
  const dir = resolveSafeTaskDir(outputRoot, taskId)
  if (!dir) return []
  const historyDir = join(dir, 'history')
  if (!(await fileExists(historyDir))) return []
  const files = await readdir(historyDir, { withFileTypes: true }).catch(() => [])
  const entries = []
  for (const f of files) {
    if (!f.isFile()) continue
    if (f.name.endsWith('-confirm.json')) {
      const meta = await readJsonIfExists(join(historyDir, f.name)).catch(() => null)
      entries.push({
        file: f.name,
        kind: 'confirm',
        timestamp: meta?.confirmedAt ?? f.name.replace(/-confirm\.json$/, ''),
        choice: meta?.choice ?? null,
        sourceKind: meta?.sourceKind ?? null,
        operator: meta?.operator ?? null,
        warnings: Array.isArray(meta?.warnings) ? meta.warnings : [],
      })
    } else if (f.name.endsWith('-transcript.txt')) {
      entries.push({
        file: f.name,
        kind: 'backup',
        timestamp: f.name.replace(/-transcript\.txt$/, ''),
      })
    } else if (f.name.endsWith('-reopen.json')) {
      const meta = await readJsonIfExists(join(historyDir, f.name)).catch(() => null)
      entries.push({
        file: f.name,
        kind: 'reopen',
        timestamp: meta?.reopenedAt ?? f.name.replace(/-reopen\.json$/, ''),
        operator: meta?.operator ?? null,
      })
    } else if (f.name.endsWith('-proofread.json')) {
      const archiveId = f.name.replace(/-proofread\.json$/, '')
      const meta = await readJsonIfExists(join(historyDir, f.name)).catch(() => null)
      const hasText = await fileExists(join(historyDir, `${archiveId}-proofread-draft.txt`))
      entries.push({
        file: f.name,
        archiveId,
        kind: 'proofread',
        timestamp: meta?.archivedAt ?? meta?.updatedAt ?? archiveId,
        provider: meta?.provider ?? null,
        model: meta?.stickyModel ?? null,
        stickyKey: meta?.stickyKey ?? null,
        status: meta?.status ?? null,
        charCount: typeof meta?.charCount === 'number' ? meta.charCount : null,
        riskCount: typeof meta?.riskCount === 'number' ? meta.riskCount : 0,
        hasText,
      })
    }
  }
  entries.sort((a, b) => String(b.file).localeCompare(String(a.file)))
  return entries
}

export async function listProofreadVersions(outputRoot, taskId) {
  const entries = await listHistoryEntries(outputRoot, taskId)
  return entries.filter((e) => e.kind === 'proofread' && e.hasText)
}

export function summarizeTask(task) {
  return {
    task_id: task.taskId,
    phase: task.phase,
    source: task.source,
    ...(task.displayTitle ? { display_title: task.displayTitle } : {}),
    ...(task.imported ? { imported: task.imported } : {}),
    created_at: task.createdAt,
    updated_at: task.updatedAt,
    time_zone: task.timeZone,
    asr: task.asr,
    proofread: task.proofread,
    format: task.format,
    confirmation: task.confirmation ?? null,
    output_dir: task.outputDir,
    last_job_id: task.lastJobId ?? null,
    last_error: task.lastError ?? null,
    warnings: task.warnings ?? [],
  }
}
