/**
 * Human-only slash command `/av-confirm <task-id> [draft|raw]`.
 * Models cannot invoke this command; it is the sole finalization gate for transcript.txt.
 */
export function createAvConfirmCommand(orchestrator) {
  return {
    name: 'av-confirm',
    description: '确认定稿指定转写任务（draft 或 raw），备份并原子写入 transcript.txt，同时异步启动规整任务。',
    input: {
      hint: '<task-id> [draft|raw]',
    },
    async handler(invocation) {
      const tokens = String(invocation?.rawInput ?? '')
        .trim()
        .split(/\s+/)
        .filter(Boolean)

      if (tokens.length === 0) {
        return { kind: 'error', text: '用法：/av-confirm <task-id> [draft|raw]' }
      }
      const taskId = tokens[0]
      const choice = (tokens[1] ?? 'draft').toLowerCase()
      if (choice !== 'draft' && choice !== 'raw') {
        return { kind: 'error', text: `无效选项 "${choice}"。用法：/av-confirm <task-id> [draft|raw]` }
      }

      try {
        const res = await orchestrator.confirmTask({ taskId, choice, operator: 'user' })
        if (res.kind === 'already_confirmed') {
          return {
            kind: 'success',
            text: `任务 ${taskId} 已处于确认定稿状态（already_confirmed）。如需重跑规整阶段，可使用 av_transcribe({ task_id: "${taskId}" })。`,
          }
        }
        const lines = [
          `已确认定稿任务 ${res.taskId}（sourceKind: ${res.sourceKind}）。`,
          `正式稿路径: ${res.transcriptPath}`,
          `已异步启动 Markdown 规整后台任务: ${res.formatJobId}`,
        ]
        if (res.warnings?.length) {
          for (const w of res.warnings) lines.push(`注意: ${w}`)
        }
        return { kind: 'success', text: lines.join('\n') }
      } catch (err) {
        return { kind: 'error', text: String(err?.message ?? err) }
      }
    },
  }
}
