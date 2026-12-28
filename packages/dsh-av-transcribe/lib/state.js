/**
 * Task directory layout, task.json snapshot management, and status listing.
 */
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { atomicWriteJson, fileExists, readJsonIfExists } from './fs-utils.js'

export function taskPaths(outputRoot, taskId) {
  const dir = join(outputRoot, taskId)
  return {
    dir,
    taskJson: join(dir, 'task.json'),
    taskLock: join(dir, '.task.lock'),
    audioWav: join(dir, 'audio.wav'),
    chunksDir: join(dir, 'chunks'),
    manifestJson: join(dir, 'chunks', 'manifest.json'),
    uploadDir: join(dir, 'chunks', 'upload'),
    asrDir: join(dir, 'asr'),
    asrPrimaryDir: join(dir, 'asr', 'primary'),
    asrCompareDir: join(dir, 'asr', 'compare'),
    asrPrimaryTxt: join(dir, 'asr', 'primary.txt'),
    asrCompareTxt: join(dir, 'asr', 'compare.txt'),
    asrCompareDiffMd: join(dir, 'asr', 'compare-diff.md'),
    asrReportJson: join(dir, 'asr', 'report.json'),
    proofreadDir: join(dir, 'proofread'),
    proofreadAttemptsDir: join(dir, 'proofread', 'attempts'),
    proofreadRawTxt: join(dir, 'proofread', 'raw.txt'),
    proofreadDraftTxt: join(dir, 'proofread', 'draft.txt'),
    proofreadDiffMd: join(dir, 'proofread', 'diff.md'),
    proofreadReportJson: join(dir, 'proofread', 'report.json'),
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

export function summarizeTask(task) {
  return {
    task_id: task.taskId,
    phase: task.phase,
    source: task.source,
    created_at: task.createdAt,
    updated_at: task.updatedAt,
    time_zone: task.timeZone,
    asr: task.asr,
    compare: task.compare,
    proofread: task.proofread,
    format: task.format,
    confirmation: task.confirmation ?? null,
    output_dir: task.outputDir,
    last_job_id: task.lastJobId ?? null,
    last_error: task.lastError ?? null,
    warnings: task.warnings ?? [],
  }
}
