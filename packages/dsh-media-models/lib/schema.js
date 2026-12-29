/**
 * Schemastery config schema for dsh-media-models (loaded by Host entry).
 */
import z from '@deepseek-ai/schemastery'

const LimitsSchema = z.object({
  maxSeconds: z.number().step(1).min(1).description('Conservative maximum single-request audio duration in seconds (advisory for callers).'),
  maxBytes: z.number().step(1).min(1).description('Maximum upload file size in bytes (enforced before sending).'),
})

const ProfileSchema = z.object({
  id: z.string().required().description('Stable unique profile identifier (not the vendor model ID).'),
  kind: z.union(['asr']).default('asr').description('Capability kind (v1 supports asr).'),
  label: z.string().default('').description('Display label in the Media Models UI.'),
  providerName: z.string().default('').description('Optional editable provider/vendor display name shown in the workbench settings; falls back to the Base URL host when blank.'),
  adapter: z.union(['openai-compatible-asr']).default('openai-compatible-asr').description('Protocol adapter.'),
  baseURL: z.string().required().description('HTTP(S) API base URL, e.g. https://api.siliconflow.com/v1 or http://127.0.0.1:8000/v1.'),
  model: z.string().required().description('Vendor model ID sent to the endpoint.'),
  credentialRef: z.string().default('').description('Optional DSH credential reference (POSIX env var name). Leave blank for unauthenticated local endpoints.'),
  enabled: z.boolean().default(true).description('Whether this profile can be invoked.'),
  limits: LimitsSchema.description('Optional conservative input limits.'),
})

const DefaultsSchema = z.object({
  asr: z.string().default('').description('Default ASR profile id used when a tool omits profile.'),
})

export const Config = z.object({
  profiles: z.array(ProfileSchema).default([]).volatile().description('Configured media model profiles.'),
  defaults: DefaultsSchema.default({}).volatile().description('Default profile ids by capability kind.'),
})
