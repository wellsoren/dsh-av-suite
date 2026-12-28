/**
 * dsh-av-transcribe — Deterministic local audio/video transcription orchestrator.
 * Host-only plugin depending on `ctx.mediaModels` (apiVersion: 1).
 */
import { createAvConfirmCommand } from './lib/commands.js'
import { snapshotAvConfig, validateStaticConfig } from './lib/config.js'
import { createOrchestrator } from './lib/orchestrator.js'
import { createAvTranscribeRoutes } from './lib/routes.js'
import { Config } from './lib/schema.js'
import { createAvTools } from './lib/tools.js'

export const name = 'dsh-av-transcribe'
export const inject = ['tools', 'commands', 'jobs', 'llm', 'mediaModels']
export { Config }
export { snapshotAvConfig, validateStaticConfig } from './lib/config.js'
export { createOrchestrator } from './lib/orchestrator.js'

export function apply(ctx, config) {
  const logger = ctx.logger ?? console

  // Verify host service contract compatibility on startup
  if (ctx.mediaModels?.apiVersion !== 1) {
    throw new Error(
      `dsh-av-transcribe requires ctx.mediaModels apiVersion 1, got ${ctx.mediaModels?.apiVersion}`,
    )
  }

  const getConfig = () => snapshotAvConfig(config)
  const initial = validateStaticConfig(getConfig(), { requireRuntimeFields: false })
  if (!initial.ok) {
    logger.warn?.(`dsh-av-transcribe: initial config validation issues: ${initial.errors.join('; ')}`)
  }

  const orchestrator = createOrchestrator({
    getConfig,
    mediaModels: ctx.mediaModels,
    llm: ctx.llm,
    jobs: ctx.jobs,
    logger,
  })
  ctx.effect?.(() => () => orchestrator.dispose())

  // Register model-facing tools (av_transcribe, av_status — NO confirm tool)
  for (const tool of createAvTools(orchestrator)) {
    ctx.tools.register(tool)
  }

  // Register human-only slash command /av-confirm
  ctx.commands.register(createAvConfirmCommand(orchestrator))

  // Register authenticated same-origin routes for the Human Proofreading Workbench sidebar UI
  ctx.inject(['connection'], (connCtx) => {
    const routes = createAvTranscribeRoutes({ orchestrator, logger })
    const disposers = []
    for (const route of routes) {
      disposers.push(connCtx.connection.fetch.register(route))
    }
    connCtx.effect(() => () => {
      for (const dispose of disposers) {
        void Promise.resolve(dispose?.()).catch(() => {})
      }
    }, 'dsh-av-transcribe: workbench routes')
  })

  ctx.on('loader/volatile-update', () => {
    const checked = validateStaticConfig(getConfig(), { requireRuntimeFields: false })
    if (!checked.ok) {
      logger.warn?.(`dsh-av-transcribe: updated config has validation issues: ${checked.errors.join('; ')}`)
    }
  })
}
