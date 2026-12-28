/**
 * Model-facing tools for dsh-av-transcribe:
 * - av_transcribe
 * - av_status
 *
 * Notice: NO confirm tool exists here. Only human confirmation in the sidebar "转写工作台" (Transcripts) workbench can finalize transcript.txt.
 */
import { defineTool } from '@deepseek-ai/dsh-tools'

const JSON_OBJECT_OUTPUT = {
  schema: {
    type: 'object',
    properties: {},
    additionalProperties: true,
  },
  render(_args, value) {
    return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
  },
}

export function createAvTools(orchestrator) {
  const transcribeTool = defineTool({
    name: 'av_transcribe',
    description: 'Start a new local audio/video transcription task or resume an existing task_id in an unowned background job. Returns immediately with task_id and job_id. Never confirms or finalizes transcripts (users review, edit, and confirm in the sidebar Transcripts workbench).',
    parameters: {
      source: {
        type: 'string',
        description: 'Local absolute path to an audio or video file (required when starting a new task). URLs are rejected.',
      },
      task_id: {
        type: 'string',
        description: 'Existing task ID to resume (or retry failed/pending/skipped format on an already-confirmed task).',
      },
      primary_profile: {
        type: 'string',
        description: 'Optional per-task override for primary ASR profile id (from dsh-media-models).',
      },
      compare_profile: {
        type: 'string',
        description: 'Optional per-task override for compare ASR profile id.',
      },
      terms_path: {
        type: 'string',
        description: 'Optional local absolute path to a terminology glossary file.',
      },
      language: {
        type: 'string',
        description: 'Optional language hint passed to ASR.',
      },
      until: {
        type: 'string',
        description: 'Stop stage: "asr" (skip proofreading) or "proofread" (default).',
      },
      force_new: {
        type: 'boolean',
        description: 'Force creating a new task even if an unconfirmed task exists for the same source.',
      },
    },
    output: JSON_OBJECT_OUTPUT,
    async execute(args) {
      const hasSource = typeof args?.source === 'string' && args.source.trim().length > 0
      const hasTaskId = typeof args?.task_id === 'string' && args.task_id.trim().length > 0
      if (!hasSource && !hasTaskId) {
        const err = new Error('Either "source" (new task) or "task_id" (resume) must be provided')
        err.code = 'AV_INVALID_ARGS'
        throw err
      }
      if (hasSource && hasTaskId) {
        const err = new Error('Provide either "source" or "task_id", not both')
        err.code = 'AV_INVALID_ARGS'
        throw err
      }
      const until = args?.until === 'asr' ? 'asr' : 'proofread'
      return orchestrator.startOrResume({
        source: hasSource ? args.source.trim() : undefined,
        taskId: hasTaskId ? args.task_id.trim() : undefined,
        primaryProfile: typeof args?.primary_profile === 'string' && args.primary_profile.trim() ? args.primary_profile.trim() : undefined,
        compareProfile: typeof args?.compare_profile === 'string' ? args.compare_profile.trim() : undefined,
        termsPath: typeof args?.terms_path === 'string' && args.terms_path.trim() ? args.terms_path.trim() : undefined,
        language: typeof args?.language === 'string' && args.language.trim() ? args.language.trim() : undefined,
        until,
        forceNew: Boolean(args?.force_new),
      })
    },
  })

  const statusTool = defineTool({
    name: 'av_status',
    description: 'Read semantic task status from disk (asr/compare/proofread/format statuses and artifact paths). Lists recent tasks when task_id is omitted.',
    parameters: {
      task_id: {
        type: 'string',
        description: 'Optional task ID to inspect.',
      },
      limit: {
        type: 'number',
        description: 'Maximum recent tasks to return when task_id is omitted (default 20).',
      },
    },
    output: JSON_OBJECT_OUTPUT,
    async execute(args) {
      const taskId = typeof args?.task_id === 'string' && args.task_id.trim() ? args.task_id.trim() : undefined
      const limit = typeof args?.limit === 'number' && args.limit > 0 ? Math.min(100, Math.floor(args.limit)) : 20
      return orchestrator.getStatus({ taskId, limit })
    },
  })

  return [transcribeTool, statusTool]
}
