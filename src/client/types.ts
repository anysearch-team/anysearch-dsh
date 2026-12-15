import type * as React from 'react'

/** Live volatile field shape delivered by Cordis / DSH forms. */
export interface LiveField<T> {
  get(): T
}

/** Row form prop handed to `plugins.row.config`. */
export interface ConfigPageForm {
  state?: { value?: Record<string, unknown> }
}

/** One credential reference as Host `credentials.describe` reports it. */
export interface CredentialView {
  configured: boolean
  writable: boolean
  source?: string | undefined
}

/** Normalized credential state held in the UI. */
export interface CredentialState {
  configured: boolean
  writable: boolean
  source?: string | undefined
}

/** Remote RPC envelope returned by DSH Gateway. */
export interface RemoteResult<T> {
  ok?: boolean
  value?: T
  error?: unknown
}

/** Non-HTTP or HTTP failure class returned by Host status snapshots. */
export type FailureKind = 'http' | 'timeout' | 'network' | 'credential' | 'invalid_response'

/** Last upstream or transport failure exposed by `anysearchStatus/status`. */
export interface StatusFailure {
  operation: string
  kind?: FailureKind | undefined
  httpStatus?: number | undefined
  errorCode?: string | undefined
  authentication?: 'anonymous' | 'credential' | undefined
  requestId?: string | undefined
  retryAfter?: string | undefined
  message?: string | undefined
}

/** Read-only availability snapshot exposed by `anysearchStatus/status`. */
export interface StatusSnapshot {
  available: boolean
  unavailableReason?: string | undefined
  unavailableUntil?: number | undefined
  baseURL?: string | undefined
  lastFailure?: StatusFailure | undefined
  checkedAt: number
}

/** Result of one user-triggered `anysearchStatus/verify` probe. */
export interface VerifyResult {
  ok: boolean
  authentication: 'anonymous' | 'credential'
  latencyMs: number
  baseURL: string
  domainCount?: number | undefined
  httpStatus?: number | undefined
  errorCode?: string | undefined
  requestId?: string | undefined
  message?: string | undefined
  checkedAt: number
}

/** Component state for one status read. */
export interface StatusView {
  loaded: boolean
  loading: boolean
  error: string
  value?: StatusSnapshot | undefined
}

/** Component state for one Test Connection probe. */
export interface VerifyView {
  running: boolean
  result?: VerifyResult | undefined
  error: string
}

/** Host Remote namespace mounted by this plugin. */
export interface StatusRemote {
  status(): Promise<RemoteResult<StatusSnapshot>>
  verify?: () => Promise<RemoteResult<VerifyResult>>
}

/** Client-side Typert contribution registered via `remote.$mount`. */
export interface StatusContribution {
  package: string
  descriptors: readonly unknown[]
}

/** Host credentials remote seam. */
export interface CredentialsSeam {
  describe(refs: string[]): Promise<RemoteResult<Record<string, CredentialView>>>
  set(ref: string, value: string): Promise<RemoteResult<unknown>>
  unset(ref: string): Promise<RemoteResult<unknown>>
}

/** One namespace row of the official settings describe mirror. */
export interface ConfigNamespaceView {
  ns: string
  value?: unknown
  schema?: unknown
}

/** Live snapshot of one Host entry's shared config form. */
export interface ConfigFormSnapshot {
  status?: string | undefined
  value?: Record<string, unknown> | undefined
  base?: Record<string, unknown> | undefined
  user?: Record<string, unknown> | undefined
  revision?: number | undefined
  writable?: boolean | undefined
}

/** One field operation accepted by `ConfigFormController.mutate`. */
export type ConfigFormOp =
  | { op: 'set'; path: string[]; value: unknown }
  | { op: 'unset'; path: string[] }

/** Shared form controller returned by `ctx.configForms.get(entryId)`. */
export interface ConfigFormController {
  getSnapshot(): ConfigFormSnapshot
  subscribe(listener: () => void): () => void
  mutate(ops: ConfigFormOp[], expectedRevision?: number): Promise<boolean>
}

/** Official shared configuration-form service (`ctx.configForms`). */
export interface ConfigFormsService {
  describe(): {
    getSnapshot(): {
      status?: string | undefined
      view?: { namespaces?: ConfigNamespaceView[]; writable?: boolean } | null | undefined
    }
    subscribe(listener: () => void): () => void
    ensure(): unknown
  }
  get(entryId: string): ConfigFormController
}

/** One published version entry returned by `remote.pluginManager.listVersions`. */
export interface PluginManagerVersionEntry {
  readonly version: string
  readonly publishedAt?: string | undefined
  readonly tags?: readonly string[] | undefined
  readonly prerelease?: boolean | undefined
  readonly deprecated?: string | undefined
  readonly bundle?: boolean | undefined
  readonly incompatible?: unknown
}

/** Response payload of `remote.pluginManager.listVersions`. */
export type PluginManagerVersionList =
  | {
      readonly status: 'listed'
      readonly installed: string
      readonly registry?: unknown
      readonly versions: readonly PluginManagerVersionEntry[]
    }
  | {
      readonly status: 'refused'
      readonly problem: 'not-updatable' | 'not-found' | 'network' | 'unknown' | string
      readonly reason?: string | undefined
    }

/** Structured management error payload returned by DSH `pluginManager` (`ManagementError`). */
export interface PluginManagerError {
  readonly code?: string | undefined
  readonly diagnostic?: string | undefined
  readonly message?: string | undefined
  readonly reason?: string | undefined
  readonly detail?: unknown
  readonly details?: unknown
  readonly error?: unknown
  readonly cause?: unknown
  readonly incompatible?: readonly unknown[] | undefined
  readonly platforms?: readonly string[] | undefined
}

/** Response payload of `remote.pluginManager.updateBundle`. */
export interface PluginManagerUpdateResult {
  readonly from: string
  readonly to: string
  readonly step?: 'check' | 'remove' | 'install' | undefined
  readonly result: {
    readonly changed: boolean
    readonly application: 'applied' | 'restart-required' | 'overridden' | 'failed' | 'cancelled'
    readonly restartReason?: unknown
    readonly error?: PluginManagerError | string | undefined
  }
  readonly restore?: {
    readonly changed: boolean
    readonly application: string
    readonly error?: PluginManagerError | string | undefined
  } | undefined
}

/** Optional Host plugin manager remote seam (`@deepseek-ai/dsh-plugin-manager`). */
export interface PluginManagerRemote {
  listVersions?: ((name: string, options?: { registry?: unknown }) => Promise<RemoteResult<PluginManagerVersionList>>) | undefined
  updateBundle?: ((name: string, version: string, options?: { registry?: unknown }) => Promise<RemoteResult<PluginManagerUpdateResult>>) | undefined
}

/** Normalized client-side plugin update check state. */
export type PluginUpdateInfo =
  | {
      readonly status: 'available'
      readonly currentVersion: string
      readonly latestVersion: string
      readonly canAutoUpdate: boolean
      readonly registry?: unknown
      readonly source: 'plugin-manager' | 'npm-registry'
    }
  | {
      readonly status: 'up-to-date' | 'unavailable'
      readonly currentVersion: string
    }

/** Outcome of one user-confirmed `applyPluginUpdate` invocation. */
export interface PluginUpdateApplyResult {
  readonly ok: boolean
  readonly restartRequired: boolean
  readonly cancelled: boolean
  readonly version: string
  readonly error?: string | undefined
}

/** Slice of the Client Cordis context used by this plugin. */
export interface ClientContext {
  effect(callback: (() => void) | void, label?: string): void
  get?: (key: string) => unknown
  inject?: (deps: string[], callback: (ctx: ClientContext) => void) => unknown
  locale: {
    bind(ns: string): (key: string, params?: Record<string, unknown>) => string
    register(ns: string, dictionaries: { zh: Record<string, string>; en: Record<string, string> }): () => void
  }
  slots: {
    inject(name: string, callback: () => unknown): () => void
    register(
      options: {
        name: string
        key?: string
        id?: string
        order?: number
        label?: () => string
        locale: string
        inject?: () => object
      },
      component: unknown,
    ): unknown
  }
  remote?: {
    credentials?: CredentialsSeam
    $mount?: (contribution: StatusContribution) => Promise<() => void>
    $on?: (event: string, listener: (...args: unknown[]) => void) => () => void
    anysearchStatus?: StatusRemote
    pluginManager?: PluginManagerRemote | undefined
  }
  configForms?: ConfigFormsService | undefined
}

/** Shared primitives imported dynamically from `@deepseek-ai/dsh-client-ui-primitives`. */
export interface Primitives {
  SettingsForm: React.ComponentType<Record<string, unknown>>
  SettingsSecretField: React.ComponentType<Record<string, unknown>>
  Button: React.ComponentType<Record<string, unknown>>
  Tag?: React.ComponentType<Record<string, unknown>> | undefined
  StateDot?: React.ComponentType<Record<string, unknown>> | undefined
  writeClipboard?: ((text: string) => Promise<boolean> | boolean | void) | undefined
  relativeTime?: ((timestamp: number, now?: number) => string | { unit: string; n?: number }) | undefined
}

/** Translator function returned by `ctx.locale.bind(NS)`. */
export type TranslateFn = (key: string, params?: Record<string, unknown>) => string

/** Shared client actions injected into Settings, Row, Bundle, and Badge surfaces. */
export interface ClientActions {
  t: TranslateFn
  describe(ref: string): Promise<CredentialState>
  setKey(ref: string, value: string): Promise<void>
  clearKey(ref: string): Promise<void>
  subscribeCredentialChanges?: ((listener: (ref: string) => void) => () => void) | undefined
  loadStatus?: (() => Promise<StatusSnapshot>) | undefined
  verifyConnection?: (() => Promise<VerifyResult>) | undefined
  isStatusReady?: (() => boolean) | undefined
  isVerifyReady?: (() => boolean) | undefined
  subscribeStatusRemote?: ((listener: () => void) => () => void) | undefined
  getConfigForms?: (() => ConfigFormsService | undefined) | undefined
  subscribeConfigForms?: ((listener: () => void) => () => void) | undefined
  checkPluginUpdate?: ((force?: boolean) => Promise<PluginUpdateInfo>) | undefined
  applyPluginUpdate?: ((targetVersion: string, registry?: unknown) => Promise<PluginUpdateApplyResult>) | undefined
  subscribePluginManager?: ((listener: () => void) => () => void) | undefined
}

/** Props passed to `ApiKeyCard` / settings surfaces. */
export interface CardProps extends ClientActions {
  view: 'summary' | 'page'
  form?: ConfigPageForm | undefined
  fixedRef?: string | undefined
  /** Hide the runtime status card when rendered inside a composite container that mounts it separately. */
  hideRuntimeCard?: boolean | undefined
  /** Hide the plugin update banner when rendered inside a composite container that mounts it separately. */
  hideUpdateBanner?: boolean | undefined
  /** Callback fired after a credential save or clear succeeds. */
  onCredentialMutated?: (() => void) | undefined
}

/** Props handed by DSH plugin manager to `plugins.detail.section` / `plugins.detail.badge`. */
export interface DetailSubjectProps {
  subject?: {
    kind?: string | undefined
    pkg?: string | { name?: string } | undefined
  } | undefined
}

/** Provider mode options displayed on the native provider card. */
export type ProviderPresetId = 'anysearch' | 'deepseek-official' | 'deepseek-search-api'

/** Derived runtime health badge state. */
export type RuntimeBadgeState = 'ok' | 'quota' | 'cooldown' | 'retry' | 'error'
