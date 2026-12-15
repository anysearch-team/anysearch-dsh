/** Register AnySearch as a native Provider and model-facing advanced tools. */

import type { Context } from '@deepseek-ai/cordis'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-tools'
import {
  applyWebFetchTool,
  DEFAULT_FETCH_MAX_OUTPUT_CHARS,
  DEFAULT_WEB_TOOL_TIMEOUT_MS,
  inject as TOOL_WEB_INJECT,
} from '@deepseek-ai/dsh-tool-web'
import type {} from '@deepseek-ai/dsh-web'
import z from '@deepseek-ai/schemastery'
import {
  ANYSEARCH_DEFAULT_BASE_URL,
  AnySearchClient,
} from './client.ts'
import { AnySearchProvider } from './provider.ts'
import { AnySearchFetchProvider } from './fetch-provider.ts'
import { AnySearchStatusService } from './status.ts'
import { registerCapabilitiesTool } from './tools/capabilities.ts'
import { registerBatchSearchTool } from './tools/batch.ts'
import {
  DEFAULT_MAX_RENDERED_CONTENT_CHARS,
  registerAdvancedSearchTool,
} from './tools/search.ts'

export {
  ANYSEARCH_DEFAULT_BASE_URL,
  ANYSEARCH_SIGNUP_URL,
  AnySearchClient,
  AnySearchClientError,
} from './client.ts'
export {
  ANYSEARCH_DSH_CLIENT_ID,
  ANYSEARCH_DSH_VERSION,
} from './version.ts'
export type {
  AnySearchClientOptions,
  AnySearchClientStatus,
  AnySearchFailureKind,
  AnySearchOperation,
  AnySearchVerifyResult,
} from './client.ts'
export {
  ANYSEARCH_PROVIDER_ID,
  AnySearchProvider,
  mapAnySearchResponse,
  mapAnySearchResult,
} from './provider.ts'
export {
  ANYSEARCH_FETCH_PROVIDER_ID,
  AnySearchFetchProvider,
  mapAnySearchExtractResponse,
} from './fetch-provider.ts'
export {
  ANYSEARCH_BATCH_SEARCH_TOOL_NAME,
  executeBatchSearch,
  formatBatchSearchOutput,
  parseBatchSearchItems,
  registerBatchSearchTool,
} from './tools/batch.ts'
export type {
  AnySearchBatchFailure,
  AnySearchBatchItem,
  AnySearchBatchOutput,
  AnySearchBatchSuccess,
} from './tools/batch.ts'
export {
  ANYSEARCH_CAPABILITIES_TOOL_NAME,
  formatDomains,
  formatSubDomains,
  parseCapabilityDomains,
  registerCapabilitiesTool,
} from './tools/capabilities.ts'
export {
  ANYSEARCH_SEARCH_TOOL_NAME,
  DEFAULT_MAX_RENDERED_CONTENT_CHARS,
  formatAdvancedSearchOutput,
  parseAdvancedSearchArgs,
  registerAdvancedSearchTool,
} from './tools/search.ts'
export type {
  AnySearchDomainCapability,
  AnySearchDomainsResponse,
  AnySearchDomainSummary,
  AnySearchExtractRequest,
  AnySearchExtractResponse,
  AnySearchMetadata,
  AnySearchParamInfo,
  AnySearchParamValue,
  AnySearchResult,
  AnySearchSearchRequest,
  AnySearchSearchResponse,
  AnySearchSubDomain,
  AnySearchSubDomainsResponse,
} from './types.ts'

/** Cordis plugin name used in loader diagnostics. */
export const name = 'web-search-anysearch'

/** Capability seams required by the Providers and model-facing tools. */
export const inject = ['web', 'credentials', 'systemPrompt', 'tools']

const DEFAULT_API_KEY_ENV = 'ANYSEARCH_API_KEY'

/**
 * A configuration field the loader hands over as a live reference. A `volatile`
 * field is read through `get()` so a settings write applies to the next read;
 * a plain object (a unit test, a direct caller) carries the value itself.
 */
export interface LiveConfigField<T> {
  get(): T
}

/** AnySearch plugin configuration. */
export interface Config {
  /** Credential reference resolved for each operation. Missing values use anonymous access. */
  apiKeyEnv?: string
  /** API base URL. Defaults to the public AnySearch API. */
  baseURL?: string
  /** Aggregate cleaned-content characters rendered to the model by one advanced tool operation. */
  maxRenderedContentChars?: number
}

/**
 * The config `apply` receives. All three fields are volatile — they ride the
 * entry's settings form, which is how the Settings and Plugins pages read and
 * update them without restarting the plugin — so the loader hands them over as
 * live references ({@link LiveConfigField}) rather than plain values.
 */
export interface RunningConfig extends Omit<Config, 'apiKeyEnv' | 'baseURL' | 'maxRenderedContentChars'> {
  apiKeyEnv?: string | LiveConfigField<string>
  baseURL?: string | LiveConfigField<string>
  maxRenderedContentChars?: number | LiveConfigField<number>
}

/** Fully validated configuration consumed by the plugin runtime. */
export interface ResolvedConfig {
  /** Non-empty credential reference resolved for every operation. */
  apiKeyEnv: string
  /** Absolute HTTP or HTTPS API base URL. */
  baseURL: string
  /** Aggregate cleaned-content characters rendered by one tool operation. */
  maxRenderedContentChars: number
}

/**
 * Mark a schema field volatile when running against schemastery >= 3.18.5
 * (which introduced `.volatile()`). Older DSH hosts such as `0.1.5-rc.3` pin
 * `schemastery@3.18.2` where `.volatile()` does not exist; falling back to
 * the plain schema preserves both typecheck and runtime compatibility.
 */
function markVolatile<S extends object>(schema: S): S {
  const candidate = schema as S & { volatile?: () => S }
  return typeof candidate.volatile === 'function' ? candidate.volatile() : schema
}

// The schema binding is explicit, not inferred: `z<Input, Output>` — schemastery's
// first parameter is what the schema accepts, the second what it emits
// (`Schema<S, T, Mode>`, whose call signature is `(data?: S) => SchemaOutput<T, Mode>`).
// So this pins the schema to accepting what a configuration layer states and
// emitting what `apply` receives.
export const Config: z<Config, RunningConfig> = z.object({
  apiKeyEnv: markVolatile(z.string().role('credential-ref').default(DEFAULT_API_KEY_ENV)),
  baseURL: markVolatile(z.string().default(ANYSEARCH_DEFAULT_BASE_URL)),
  maxRenderedContentChars: markVolatile(z.number().step(1).min(1).default(DEFAULT_MAX_RENDERED_CONTENT_CHARS)),
})

/**
 * Read a volatile or plain configuration field. The loader hands volatile fields
 * over as live references whose value a settings write can change between
 * operations; plain values (unit tests, direct callers) pass through.
 */
function liveValue<T>(field: T | LiveConfigField<T> | null | undefined): T | undefined {
  if (field === undefined || field === null) return undefined
  return typeof field === 'object' && typeof (field as Partial<LiveConfigField<T>>).get === 'function'
    ? (field as LiveConfigField<T>).get()
    : field as T
}

/**
 * The credential reference in force right now: the row's `apiKeyEnv`, or the
 * default when it names none. One read, used both by validation and by every
 * operation, so the reference a key is read under and the reference it is
 * validated against are the same value even when a settings write lands mid-flight.
 */
export function credentialReferenceOf(config: RunningConfig): string {
  const named = liveValue(config.apiKeyEnv)?.trim() ?? ''
  return named.length > 0 ? named : DEFAULT_API_KEY_ENV
}

/** Read the current API base URL, falling back to the public default when unset. */
export function baseURLOf(config: RunningConfig): string {
  const raw = liveValue(config.baseURL)
  if (raw === undefined) return ANYSEARCH_DEFAULT_BASE_URL
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : ANYSEARCH_DEFAULT_BASE_URL
}

/** Read the current rendered-content character budget, falling back to the default when unset or invalid. */
export function maxRenderedContentCharsOf(config: RunningConfig): number {
  const value = liveValue(config.maxRenderedContentChars)
  if (value !== undefined && Number.isSafeInteger(value) && value >= 1) return value
  return DEFAULT_MAX_RENDERED_CONTENT_CHARS
}

/** Resolve defaults and reject self-contained configuration errors before registration. */
export function resolveConfig(config: RunningConfig): ResolvedConfig {
  // A blank or whitespace-only reference is not a name the provider could
  // resolve. The Plugins row page treats such a value as absent, so this half
  // does too — otherwise the GUI would manage the default while every search threw.
  const apiKeyEnv = credentialReferenceOf(config)

  const rawBaseURL = liveValue(config.baseURL)
  const baseURL = (rawBaseURL ?? ANYSEARCH_DEFAULT_BASE_URL).trim()
  let parsedURL: URL
  try {
    parsedURL = new URL(baseURL)
  } catch {
    throw new Error('baseURL must be an absolute URL')
  }
  if (parsedURL.protocol !== 'http:' && parsedURL.protocol !== 'https:') {
    throw new Error('baseURL must use HTTP or HTTPS')
  }
  if (parsedURL.username.length > 0 || parsedURL.password.length > 0) {
    throw new Error('baseURL must not contain credentials')
  }

  const maxRenderedContentChars = liveValue(config.maxRenderedContentChars) ?? DEFAULT_MAX_RENDERED_CONTENT_CHARS
  if (!Number.isSafeInteger(maxRenderedContentChars) || maxRenderedContentChars < 1) {
    throw new Error('maxRenderedContentChars must be a positive integer')
  }
  return { apiKeyEnv, baseURL, maxRenderedContentChars }
}

/** Register the AnySearch Provider and advanced tools with their owning services. */
export function apply(ctx: Context, config: RunningConfig): void {
  // All three config fields are volatile: read per operation so settings edits
  // apply immediately without restarting the plugin.
  const resolved = resolveConfig(config)
  const client = new AnySearchClient({
    resolveCredential: async () => {
      const reference = credentialReferenceOf(config)
      return { key: (await ctx.credentials.resolve(credentialRef(reference)))?.value, reference }
    },
    resolveBaseURL: () => baseURLOf(config),
    baseURL: resolved.baseURL,
  })
  // Immediate 0-second recovery: when the Host credential provider notifies that
  // the referenced secret changed (via UI Save/Clear, CLI, or file reload), clear
  // any active 401/403 cooldown and advance the credential epoch right away.
  const eventBus = ctx as unknown as {
    on?: (event: string, listener: (ref: string) => void) => () => void
  }
  if (typeof eventBus.on === 'function') {
    eventBus.on('credentials/reference-updated', (ref: string) => {
      if (ref === credentialReferenceOf(config)) {
        client.invalidateCredential()
      }
    })
  }
  // Host Remote for the Settings/Plugins UI: read-only status snapshot + explicit
  // user-triggered connectivity/credential verification.
  try {
    void new AnySearchStatusService(ctx, client)
  } catch (error: unknown) {
    const logger = (ctx as unknown as { logger?: { warn?: (...args: unknown[]) => void } }).logger
    logger?.warn?.('anysearch-dsh: optional status remote skipped due to host typert-protocol mismatch:', error)
  }
  ctx.web.registerSearchProvider(new AnySearchProvider(client))
  ctx.web.registerFetchProvider(new AnySearchFetchProvider(client))
  if (!hasTool(ctx, 'web_fetch')) {
    registerFallbackFetch(ctx)
  }
  registerCapabilitiesTool(ctx, client)
  const readBudget = (): number => maxRenderedContentCharsOf(config)
  registerBatchSearchTool(ctx, client, readBudget)
  registerAdvancedSearchTool(ctx, client, readBudget)
}

function hasTool(ctx: Context, toolName: string): boolean {
  try {
    return ctx.tools.get(toolName) !== undefined
  } catch (error: unknown) {
    if (
      typeof error === 'object'
      && error !== null
      && (error as { code?: unknown }).code === 'TOOL_REGISTRY_UNAVAILABLE'
    ) {
      return false
    }
    throw error
  }
}

/**
 * Register the host's `web_fetch` when this composition provides none.
 *
 * Newer `@deepseek-ai/dsh-tool-web` releases attach the tool per Agent and
 * read `ctx.agents` while subscribing their readiness listeners, so their
 * helper must run under a context that injects the Agents service. Older
 * releases never touch it and are called directly. A signature mismatch is
 * contained so core search and advanced tools keep running.
 */
function registerFallbackFetch(ctx: Context): void {
  const register = (context: Context): void => {
    // The injected callback can settle after this composition registered its
    // own web_fetch, and it re-runs when Agents changes; a second registration
    // would be rejected as a conflicting tool, so recheck right before adding.
    if (hasTool(context, 'web_fetch')) return
    try {
      applyWebFetchTool(context, DEFAULT_WEB_TOOL_TIMEOUT_MS, DEFAULT_FETCH_MAX_OUTPUT_CHARS)
    } catch (error: unknown) {
      const logger = (context as unknown as { logger?: { warn?: (...args: unknown[]) => void } }).logger
      logger?.warn?.('anysearch-dsh: fallback web_fetch registration skipped due to host mismatch:', error)
    }
  }
  if (Array.isArray(TOOL_WEB_INJECT) && TOOL_WEB_INJECT.includes('agents')) {
    ctx.inject(['agents'], register)
  } else {
    register(ctx)
  }
}
