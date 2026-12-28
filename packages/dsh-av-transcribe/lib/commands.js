/**
 * Human-only slash command `/av-confirm [task-id] [human|draft|raw]`.
 * Recommended workflow: use the sidebar "转写工作台" (Transcripts) panel to listen,
 * compare diffs, edit text, and confirm with one click. This command stays available
 * as a fast shortcut and lists pending tasks when called with no arguments.
 */
export function createAvConfirmCommand(orchestrator) {
  return {
    name: 'av-confirm',
    description: '查看待定稿任务，或快捷确认定稿指定转写任务并异步启动规整（推荐在左侧栏「转写工作台」听音频校对定稿）。',
    input: {
      hint: '[任务ID] [human|draft|raw]（留空列出待校对任务）',
    },
    async handler(invocation) {
      const tokens = String(invocation?.rawInput ?? '')
        .trim()
        .split(/\s+/)
        .filter(Boolean)

      if (tokens.length === 0) {
        try {
          if (typeof orchestrator.listTasksDetail !== 'function') {
            return { kind: 'error', text: '用法：/av-confirm <任务ID> [human|draft|raw]（推荐直接打开左侧栏「转写工作台」）' }
          }
          const list = await orchestrator.listTasksDetail({ limit: 20 })
          if (!list.outputRootConfigured) {
            return { kind: 'error', text: '尚未配置 outputRoot，请先在插件设置中指定输出目录。' }
          }
          const pending = list.tasks.filter((t) => t.needs_review)
          if (pending.length === 0) {
            return {
              kind: 'success',
              text: '当前没有待人工校对定稿的任务。\n提示：你也可以随时在左侧栏打开「转写工作台」查看历史任务与排版结果。',
            }
          }
          const lines = [
            '推荐直接打开左侧栏「转写工作台」，可边听音频边对比差异、编辑修改并一键定稿。',
            '',
            `待人工校对任务（${pending.length} 个）：`,
          ]
          for (const t of pending) {
            const defaultChoice = t.has_human_draft ? 'human' : t.has_draft ? 'draft' : 'raw'
            const label = t.has_human_draft ? '已有人改草稿' : t.has_draft ? '有 AI 校对稿' : '仅主 ASR 原稿'
            lines.push(`- ${t.source_name}（${t.created_at ?? ''}，${label}）`)
            lines.push(`  快捷命令：/av-confirm ${t.task_id} ${defaultChoice}`)
          }
          return { kind: 'success', text: lines.join('\n') }
        } catch (err) {
          return { kind: 'error', text: String(err?.message ?? err) }
        }
      }

      const taskId = tokens[0]
      let choice = tokens[1] ? tokens[1].toLowerCase() : null
      if (choice && choice !== 'draft' && choice !== 'raw' && choice !== 'human') {
        return {
          kind: 'error',
          text: `无效选项 "${choice}"。可选：human（人工编辑稿）、draft（AI 校对稿）、raw（原始主稿）。推荐在左侧栏「转写工作台」操作。`,
        }
      }

      try {
        if (!choice && typeof orchestrator.getTaskDetail === 'function') {
          const detail = await orchestrator.getTaskDetail({ taskId })
          if (detail.texts.human !== null) choice = 'human'
          else if (detail.texts.draft !== null) choice = 'draft'
          else choice = 'raw'
        } else if (!choice) {
          choice = 'draft'
        }

        const res = await orchestrator.confirmTask({ taskId, choice, operator: 'user' })
        if (res.kind === 'already_confirmed') {
          return {
            kind: 'success',
            text: `任务 ${taskId} 已定稿。如需重新执行 Markdown 排版规整，请在「转写工作台」点击「重新规整」，或调用 av_transcribe({ task_id: "${taskId}" })。`,
          }
        }
        const kindLabel = {
          human_edited: '人工校对稿',
          llm_draft: 'AI 校对稿',
          rule_fallback_draft: '规则回退稿',
          raw_asr: '主 ASR 原稿',
        }[res.sourceKind] ?? res.sourceKind
        const lines = [
          `已确认定稿任务 ${res.taskId}（来源：${kindLabel}）。`,
          `正式稿路径：${res.transcriptPath}`,
          `已异步启动 Markdown 排版规整（可在左侧栏「转写工作台」实时查看结果）：${res.formatJobId}`,
        ]
        if (res.warnings?.length) {
          for (const w of res.warnings) lines.push(`注意：${w}`)
        }
        return { kind: 'success', text: lines.join('\n') }
      } catch (err) {
        return { kind: 'error', text: String(err?.message ?? err) }
      }
    },
  }
}
