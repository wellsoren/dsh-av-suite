/**
 * dsh-media-models — Configurable media model capability layer for DeepSeek Harness.
 *
 * Exposes:
 * - Host service: `ctx.mediaModels` (apiVersion: 1)
 * - Model tools: `media_model_list`, `media_asr_transcribe`
 * - Embedded Client UI: `./client` (injected into `av-transcribe.settings.asr` slot)
 * - Authenticated same-origin route: `POST /api/dsh-media-models/test-connection`
 */
import { Service } from '@deepseek-ai/cordis'
import { credentialRef as toCredentialRef } from '@deepseek-ai/dsh-credentials'
import { snapshotMediaModelsConfig, validateMediaModelsConfig } from './lib/config.js'
import { createMediaModelsRoutes } from './lib/routes.js'
import { Config } from './lib/schema.js'
import { createMediaModelsCore } from './lib/service.js'
import { createMediaModelTools } from './lib/tools.js'

export const name = 'dsh-media-models'
export const inject = ['tools', 'credentials']
export { Config }
export { MediaModelsError, isMediaModelsError } from './lib/errors.js'
export { validateMediaModelsConfig, validateBaseURL, validateCredentialRef } from './lib/config.js'
export { createMediaModelsCore } from './lib/service.js'

export class MediaModelsService extends Service {
  constructor(ctx, opts) {
    super(ctx, 'mediaModels')
    this.apiVersion = 1
    this._core = createMediaModelsCore(opts)
  }

  list(kind) {
    return this._core.list(kind)
  }

  get(profileId) {
    return this._core.get(profileId)
  }

  resolveDefaultProfileId(kind) {
    return this._core.resolveDefaultProfileId(kind)
  }

  transcribe(request) {
    return this._core.transcribe(request)
  }

  testConnection(request) {
    return this._core.testConnection(request)
  }
}

export function apply(ctx, config) {
  const logger = ctx.logger ?? console

  const getConfig = () => snapshotMediaModelsConfig(config)

  // Validate initial config and log actionable warnings without crashing read paths
  const initial = validateMediaModelsConfig(getConfig())
  if (!initial.ok) {
    logger.warn?.(`dsh-media-models: initial config validation issues: ${initial.errors.join('; ')}`)
  }

  // Expose Host service ctx.mediaModels
  const service = new MediaModelsService(ctx, {
    getConfig,
    credentials: ctx.credentials,
    toCredentialRef,
  })

  // Register model tools
  const tools = createMediaModelTools(service)
  for (const tool of tools) {
    ctx.tools.register(tool)
  }

  // Hide the auto-generated settings form because configuration lives in the embedded workbench settings tab
  ctx.inject(['settings'], (settingsCtx) => {
    if (typeof settingsCtx.settings?.configure === 'function') {
      const disposePolicy = settingsCtx.settings.configure({ auto: false }, ctx.fiber)
      settingsCtx.effect(() => disposePolicy, 'dsh-media-models: settings page policy')
    }
  })

  // Register authenticated same-origin HTTP route for the "Test Connection" button
  ctx.inject(['connection'], (connCtx) => {
    const routes = createMediaModelsRoutes({ service, logger })
    const disposers = []
    for (const route of routes) {
      disposers.push(connCtx.connection.fetch.register(route))
    }
    connCtx.effect(() => () => {
      for (const dispose of disposers) {
        void Promise.resolve(dispose?.()).catch(() => {})
      }
    }, 'dsh-media-models: connection test route')
  })

  // Log volatile configuration updates safely (no secret values)
  ctx.on('loader/volatile-update', () => {
    const checked = validateMediaModelsConfig(getConfig())
    if (!checked.ok) {
      logger.warn?.(`dsh-media-models: updated config has validation issues: ${checked.errors.join('; ')}`)
    }
  })
}
