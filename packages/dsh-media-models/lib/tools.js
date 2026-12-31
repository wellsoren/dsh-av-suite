/**
 * Model-facing tools for dsh-media-models:
 * - media_model_list
 * - media_asr_transcribe
 */
import { realpath } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { MediaModelsError } from './errors.js'
import { isAllowedAudioExtension, MIME_BY_EXT } from './adapters/asr-openai.js'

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

/**
 * Create the pair of tools backed by a MediaModelsService / core instance.
 * @param {{ list: Function, resolveDefaultProfileId: Function, transcribe: Function }} service
 */
export function createMediaModelTools(service) {
  const listTool = defineTool({
    name: 'media_model_list',
    description: 'List configured media model profiles (v1 supports ASR). Returns safe metadata without any credential values.',
    parameters: {
      kind: {
        type: 'string',
        description: 'Optional capability filter. v1 supports "asr".',
      },
    },
    output: JSON_OBJECT_OUTPUT,
    async execute(args) {
      const kind = typeof args?.kind === 'string' && args.kind.trim() ? args.kind.trim() : undefined
      const profiles = await service.list(kind)
      return {
        apiVersion: 1,
        count: profiles.length,
        profiles,
      }
    },
  })

  const transcribeTool = defineTool({
    name: 'media_asr_transcribe',
    description: 'Transcribe a single local audio file using a configured ASR profile (or defaults.asr when profile is omitted). Makes one request with no retries or fallback.',
    parameters: {
      audio_path: {
        type: 'string',
        required: true,
        description: 'Local absolute path to a readable audio file (URLs are rejected).',
      },
      profile: {
        type: 'string',
        description: 'Optional ASR profile id. Defaults to defaults.asr when omitted.',
      },
      language: {
        type: 'string',
        description: 'Optional language hint supported by the endpoint.',
      },
      prompt: {
        type: 'string',
        description: 'Optional transcription prompt/terms supported by the endpoint.',
      },
    },
    output: JSON_OBJECT_OUTPUT,
    async execute(args, exec) {
      const rawPath = typeof args?.audio_path === 'string' ? args.audio_path.trim() : ''
      if (!rawPath || !isAbsolute(rawPath)) {
        throw new MediaModelsError({
          code: 'media/invalid-input',
          category: 'invalid_request',
          retryable: false,
          message: 'audio_path must be an absolute local audio file path',
        })
      }
      if (!isAllowedAudioExtension(rawPath)) {
        throw new MediaModelsError({
          code: 'media/invalid-input',
          category: 'invalid_request',
          retryable: false,
          message: `Unsupported audio file extension. Allowed: ${Object.keys(MIME_BY_EXT).join(', ')}`,
        })
      }
      let resolvedPath = rawPath
      try {
        resolvedPath = await realpath(rawPath)
      } catch (err) {
        throw new MediaModelsError({
          code: 'media/invalid-input',
          category: 'invalid_request',
          retryable: false,
          message: `Cannot access audio file: ${err?.code ?? 'ENOENT'}`,
          cause: err,
        })
      }
      if (!isAllowedAudioExtension(resolvedPath)) {
        throw new MediaModelsError({
          code: 'media/invalid-input',
          category: 'invalid_request',
          retryable: false,
          message: `Resolved audio target must have a supported audio extension (${Object.keys(MIME_BY_EXT).join(', ')})`,
        })
      }

      let profileId = typeof args?.profile === 'string' ? args.profile.trim() : ''
      if (!profileId) {
        const defaultId = await service.resolveDefaultProfileId('asr')
        if (!defaultId) {
          throw new MediaModelsError({
            code: 'media/profile-not-found',
            category: 'config',
            retryable: false,
            message: 'No profile specified and defaults.asr is not configured',
          })
        }
        profileId = defaultId
      }

      return service.transcribe({
        profileId,
        audioPath: resolvedPath,
        language: args.language,
        prompt: args.prompt,
        signal: exec?.signal,
        timeoutMs: 300_000,
      })
    },
  })

  return [listTool, transcribeTool]
}
