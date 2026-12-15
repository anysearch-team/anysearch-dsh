import {
  ANYSEARCH_PROVIDER,
  DEFAULT_API_KEY_REF,
  DEFAULT_BASE_URL,
  PACKAGE,
  PROVIDER_PRESETS,
  ROW_ID,
  STYLE_ID,
} from './constants'
import CLIENT_CSS from './styles.css'
import type {
  ClientContext,
  ConfigFormSnapshot,
  ConfigFormsService,
  ConfigPageForm,
  CredentialsSeam,
  CredentialState,
  LiveField,
  PluginManagerVersionEntry,
  Primitives,
  ProviderPresetId,
  RemoteResult,
  RuntimeBadgeState,
  StatusFailure,
  StatusSnapshot,
  TranslateFn,
} from './types'

/**
 * Thrown when the Host deployment exposes no `ctx.remote.credentials` namespace.
 * Kept distinct so UI renders localized copy instead of raw property errors.
 */
export class CredentialsUnavailableError extends Error {
  constructor() {
    super('ctx.remote.credentials is unavailable in this deployment')
    this.name = 'CredentialsUnavailableError'
  }
}

/**
 * Resolve `@deepseek-ai/dsh-client-ui-primitives` safely inside a try/catch.
 * A future host that removes the specifier will degrade to a readable notice
 * instead of throwing during factory materialization.
 */
export function tryRequirePrimitives(): Primitives | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@deepseek-ai/dsh-client-ui-primitives') as Partial<Primitives> | undefined
    if (
      mod === undefined
      || mod.SettingsForm === undefined
      || mod.SettingsSecretField === undefined
      || mod.Button === undefined
    ) {
      return undefined
    }
    return mod as Primitives
  } catch {
    return undefined
  }
}

/** Inject this plugin's scoped stylesheet once per document and return its disposer. */
export function injectStyles(): () => void {
  const doc = (globalThis as unknown as {
    document?: {
      head?: { appendChild(node: unknown): void }
      createElement(tag: string): {
        id?: string
        textContent?: string
        setAttribute(name: string, value: string): void
        remove?: () => void
      }
      getElementById?: (id: string) => unknown
    }
  }).document
  if (doc === undefined || doc.head === undefined) return () => undefined
  const existing = doc.getElementById?.(STYLE_ID)
  if (existing !== null && existing !== undefined) return () => undefined
  const style = doc.createElement('style')
  style.id = STYLE_ID
  style.setAttribute('data-anysearch', 'client')
  style.textContent = CLIENT_CSS
  doc.head.appendChild(style)
  return () => {
    style.remove?.()
  }
}

function extractMessage(value: unknown, seen: Set<object>, depth: number): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value !== 'object') return String(value)
  if (depth > 4 || seen.has(value)) return ''
  seen.add(value)

  if (Array.isArray(value)) {
    const parts = value
      .map(item => extractMessage(item, seen, depth + 1))
      .filter(part => part.length > 0)
    return parts.join('; ')
  }

  const record = value as Record<string, unknown>
  const code = typeof record.code === 'string' ? record.code.trim() : ''
  let body = ''
  for (const key of ['message', 'diagnostic', 'reason', 'detail', 'details', 'error', 'cause']) {
    if (!(key in record)) continue
    const candidate = extractMessage(record[key], seen, depth + 1)
    if (candidate.length > 0) {
      body = candidate
      break
    }
  }
  if (body.length === 0 && Array.isArray(record.platforms)) {
    const platforms = record.platforms
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map(item => item.trim())
    if (platforms.length > 0) {
      body = platforms.join(', ')
    }
  }

  if (body.length > 0) {
    return code.length > 0 && !body.includes(code) ? `${code}: ${body}` : body
  }
  return code
}

/** Flatten any thrown error or structured host refusal (`ManagementError`) into one readable line. */
export function messageOf(error: unknown): string {
  return extractMessage(error, new Set<object>(), 0)
}

/** Unwrap a Gateway `{ ok, value, error }` envelope or throw its refusal message. */
export function unwrap<T>(result: RemoteResult<T> | undefined, method: string): RemoteResult<T> | undefined {
  if (result === undefined || result === null || result.ok === undefined || result.ok === true) return result
  throw new Error(messageOf(result.error) || `${method} was refused`)
}

/** Resolve the Host credentials namespace or throw `CredentialsUnavailableError`. */
export function credentialsSeam(ctx: ClientContext): CredentialsSeam {
  const seam = ctx.remote === undefined ? undefined : ctx.remote.credentials
  if (
    seam === undefined
    || typeof seam.describe !== 'function'
    || typeof seam.set !== 'function'
    || typeof seam.unset !== 'function'
  ) {
    throw new CredentialsUnavailableError()
  }
  return seam
}

/** Query credential metadata (`configured`, `writable`, `source`) without ever fetching the secret. */
export async function readCredential(ctx: ClientContext, ref: string): Promise<CredentialState> {
  const response = unwrap(await credentialsSeam(ctx).describe([ref]), 'credentials.describe')
  const view = response === undefined || response.value === undefined ? undefined : response.value[ref]
  return {
    configured: view !== undefined && view.configured === true,
    writable: !(view !== undefined && view.writable === false),
    ...view?.source === undefined ? {} : { source: view.source },
  }
}

/** `file` (or omitted on legacy hosts) is the provider-managed store that `unset` can delete. */
export function isManagedSource(source: string | undefined): boolean {
  return source === undefined || source === 'file'
}

/** Translate a Host credential source layer name. */
export function sourceLabel(source: string | undefined, t: TranslateFn): string {
  switch (source) {
    case 'file': return t('sourceFile')
    case 'env': return t('sourceEnv')
    case 'user-env': return t('sourceUserEnv')
    case 'project-env': return t('sourceProjectEnv')
    default: return source ?? ''
  }
}

/** Unwrap either a plain string or a Cordis volatile `LiveField<string>`. */
export function readLiveString(raw: unknown): string {
  const value = typeof raw === 'string'
    ? raw
    : raw !== null && typeof raw === 'object' && typeof (raw as { get?: unknown }).get === 'function'
      ? (raw as LiveField<string>).get()
      : ''
  return typeof value === 'string' ? value.trim() : ''
}

/** Extract the effective `apiKeyEnv` reference from a row form or snapshot value map. */
export function credentialRefFromRecord(record: Record<string, unknown> | undefined): string {
  const name = readLiveString(record?.apiKeyEnv)
  return name.length > 0 ? name : DEFAULT_API_KEY_REF
}

/** Extract the effective `apiKeyEnv` reference from a `plugins.row.config` form prop. */
export function credentialRefOf(form: ConfigPageForm | undefined): string {
  return credentialRefFromRecord(form?.state?.value)
}

/** Whether an object layer declares a given property name. */
export function layerHas(layer: unknown, field: string): boolean {
  return layer !== null && typeof layer === 'object' && field in (layer as Record<string, unknown>)
}

/** Walk a serialized schemastery reference envelope to see whether it declares `field`. */
export function schemaDeclares(schema: unknown, field: string): boolean {
  const seen = new Set<object>()
  const visit = (node: unknown): boolean => {
    if (node === null || typeof node !== 'object' || seen.has(node)) return false
    seen.add(node)
    const record = node as Record<string, unknown>
    for (const key of ['dict', 'properties']) {
      const map = record[key]
      if (map !== null && typeof map === 'object' && field in (map as Record<string, unknown>)) return true
    }
    for (const value of Object.values(record)) {
      if (value !== null && typeof value === 'object' && visit(value)) return true
    }
    return false
  }
  return visit(schema)
}

/** Discover the Host `web` config namespace carrying `searchProvider` / `fetchProvider`. */
export function webEntryOf(forms: ConfigFormsService): string | undefined {
  const snapshot = forms.describe().getSnapshot()
  const rows = snapshot?.view?.namespaces ?? []
  for (const row of rows) {
    if (layerHas(row.value, 'searchProvider') || layerHas(row.value, 'fetchProvider')) return row.ns
  }
  for (const row of rows) {
    if (schemaDeclares(row.schema, 'searchProvider')) return row.ns
  }
  return undefined
}

/** Discover this plugin's own config namespace (`web-search-anysearch`) in `configForms`. */
export function pluginEntryOf(forms: ConfigFormsService): string | undefined {
  const snapshot = forms.describe().getSnapshot()
  const rows = snapshot?.view?.namespaces ?? []
  for (const row of rows) {
    if (row.ns === ROW_ID) return row.ns
  }
  for (const row of rows) {
    if (
      layerHas(row.value, 'maxRenderedContentChars')
      || schemaDeclares(row.schema, 'maxRenderedContentChars')
    ) {
      return row.ns
    }
  }
  return undefined
}

/**
 * Determine which official provider presets are actually available in this DSH
 * deployment by inspecting the served namespaces in `configForms.describe()`.
 */
export function availableOfficialPresets(forms: ConfigFormsService): ProviderPresetId[] {
  const snapshot = forms.describe().getSnapshot()
  const served = new Set((snapshot?.view?.namespaces ?? []).map(row => row.ns))
  const presets: ProviderPresetId[] = ['anysearch']
  // DeepSeek official default (`deepseek-official` + `http`) is DSH's default
  // out-of-the-box web provider whenever `web-search-deepseek` is present (or
  // when neither specific namespace is listed, keep it as the safe fallback).
  if (served.has('web-search-deepseek') || !served.has('web-deepseek-api')) {
    presets.push('deepseek-official')
  }
  if (served.has('web-deepseek-api')) {
    presets.push('deepseek-search-api')
  }
  return presets
}

/** One string field out of a form layer, or `''` when absent. */
export function fieldOf(layer: Record<string, unknown> | undefined, field: string): string {
  const value = layer === undefined ? undefined : layer[field]
  return typeof value === 'string' ? value : ''
}

export interface WebSourceState {
  search: string
  fetch: string
  overridden: boolean
  pointing: boolean
  activePreset: ProviderPresetId | 'custom'
}

/** Fold a `web` ConfigFormSnapshot into display and routing facts. */
export function webSourceOf(snapshot: ConfigFormSnapshot): WebSourceState {
  const search = fieldOf(snapshot.value, 'searchProvider')
  const fetchProvider = fieldOf(snapshot.value, 'fetchProvider')
  const user = snapshot.user ?? {}
  const pointing = search === ANYSEARCH_PROVIDER && fetchProvider === ANYSEARCH_PROVIDER
  let activePreset: ProviderPresetId | 'custom' = 'custom'
  if (pointing) {
    activePreset = 'anysearch'
  } else if (
    search === PROVIDER_PRESETS.deepseekOfficial.searchProvider
    && fetchProvider === PROVIDER_PRESETS.deepseekOfficial.fetchProvider
  ) {
    activePreset = 'deepseek-official'
  } else if (
    search === PROVIDER_PRESETS.deepseekSearchApi.searchProvider
    && fetchProvider === PROVIDER_PRESETS.deepseekSearchApi.fetchProvider
  ) {
    activePreset = 'deepseek-search-api'
  }
  return {
    search,
    fetch: fetchProvider,
    overridden: user.searchProvider !== undefined || user.fetchProvider !== undefined,
    pointing,
    activePreset,
  }
}

/** True when a `plugins.detail.*` subject targets this package. */
export function isAnySearchSubject(subject: { pkg?: string | { name?: string } | undefined } | undefined): boolean {
  const pkg = subject?.pkg
  return pkg === PACKAGE || (typeof pkg === 'object' && pkg !== null && pkg.name === PACKAGE)
}

const TARGET_ERROR_CODES = new Set([
  'invalid_extract_url',
  'extract_target_blocked',
  'extract_content_too_large',
  'extract_unsupported_content',
  'extract_proxy_unavailable',
])

export interface ClassifiedRuntime {
  state: RuntimeBadgeState
  isQuota: boolean
  isAnonymousQuota: boolean
  isCredentialFailure: boolean
  failureLine: string
  quotaHint?: string | undefined
}

/** Classify a `StatusSnapshot` into consistent badge tone, label, and failure summary. */
export function classifyRuntimeStatus(
  snapshot: StatusSnapshot | undefined,
  t: TranslateFn,
  now = Date.now(),
): ClassifiedRuntime {
  if (snapshot === undefined) {
    return {
      state: 'error',
      isQuota: false,
      isAnonymousQuota: false,
      isCredentialFailure: false,
      failureLine: t('statusNoFailure'),
    }
  }
  const failure = snapshot.lastFailure
  const targetFailure = failure?.errorCode !== undefined && TARGET_ERROR_CODES.has(failure.errorCode)
  const credentialFailure = failure !== undefined && (
    failure.httpStatus === 401
    || (failure.httpStatus === 403 && !targetFailure)
    || failure.kind === 'credential'
  )
  const quotaFailure = failure !== undefined && failure.httpStatus === 402
  const isAnonymousQuota = quotaFailure && failure?.authentication === 'anonymous'
  const coolingDown = !snapshot.available
    && (snapshot.unavailableUntil === undefined || now < snapshot.unavailableUntil)
  const state: RuntimeBadgeState = !snapshot.available
    ? (credentialFailure || coolingDown ? 'cooldown' : 'error')
    : quotaFailure
      ? 'quota'
      : credentialFailure
        ? 'retry'
        : failure !== undefined && failure.httpStatus === undefined
          ? 'retry'
          : 'ok'

  const failureLine = failure === undefined
    ? t('statusNoFailure')
    : `${t('statusLastFailure')}: ${formatFailureSummary(failure, t)}`
  const quotaHint = quotaFailure
    ? (isAnonymousQuota ? t('statusQuotaAnonymousHint') : t('statusQuotaCredentialHint'))
    : undefined

  return {
    state,
    isQuota: quotaFailure,
    isAnonymousQuota,
    isCredentialFailure: credentialFailure,
    failureLine,
    quotaHint,
  }
}

function formatFailureSummary(failure: StatusFailure, t: TranslateFn): string {
  const parts: string[] = []
  if (failure.httpStatus !== undefined) {
    parts.push(`HTTP ${failure.httpStatus}`)
  } else if (failure.kind !== undefined) {
    switch (failure.kind) {
      case 'timeout': parts.push(t('statusFailureTimeout')); break
      case 'network': parts.push(t('statusFailureNetwork')); break
      case 'credential': parts.push(t('statusFailureCredential')); break
      case 'invalid_response': parts.push(t('statusFailureInvalidResponse')); break
      default: parts.push(failure.kind)
    }
  }
  if (failure.authentication !== undefined) parts.push(failure.authentication)
  if (failure.errorCode !== undefined && failure.errorCode !== '') parts.push(failure.errorCode)
  if (failure.requestId !== undefined && failure.requestId !== '') parts.push(`request_id ${failure.requestId}`)
  if (failure.retryAfter !== undefined && failure.retryAfter !== '') parts.push(`retry-after ${failure.retryAfter}`)
  if (failure.httpStatus === undefined && failure.message !== undefined && failure.message !== '') {
    parts.push(failure.message)
  }
  return parts.join(' · ')
}

/** Build a secret-free diagnostic summary suitable for one-click copy to clipboard. */
export function formatDiagnosticsText(params: {
  ref: string
  credentialConfigured: boolean
  credentialSource?: string | undefined
  baseURL?: string | undefined
  maxRenderedContentChars?: number | undefined
  webSearchProvider?: string | undefined
  webFetchProvider?: string | undefined
  snapshot?: StatusSnapshot | undefined
}): string {
  const lines = [
    `package: ${PACKAGE}`,
    `credential_ref: ${params.ref}`,
    `credential_configured: ${params.credentialConfigured}`,
    `credential_source: ${params.credentialSource ?? (params.credentialConfigured ? 'file' : 'none')}`,
    `base_url: ${params.baseURL || params.snapshot?.baseURL || DEFAULT_BASE_URL}`,
  ]
  if (params.maxRenderedContentChars !== undefined) {
    lines.push(`max_rendered_content_chars: ${params.maxRenderedContentChars}`)
  }
  if (params.webSearchProvider !== undefined || params.webFetchProvider !== undefined) {
    lines.push(`native_web_search: ${params.webSearchProvider || '(unset)'}`)
    lines.push(`native_web_fetch: ${params.webFetchProvider || '(unset)'}`)
  }
  if (params.snapshot !== undefined) {
    lines.push(`runtime_available: ${params.snapshot.available}`)
    if (params.snapshot.unavailableReason !== undefined) {
      lines.push(`unavailable_reason: ${params.snapshot.unavailableReason}`)
    }
    if (params.snapshot.unavailableUntil !== undefined) {
      lines.push(`cooldown_until: ${new Date(params.snapshot.unavailableUntil).toISOString()}`)
    }
    if (params.snapshot.lastFailure !== undefined) {
      const f = params.snapshot.lastFailure
      lines.push(
        `last_failure: op=${f.operation}`
          + (f.httpStatus !== undefined ? ` status=${f.httpStatus}` : '')
          + (f.kind !== undefined ? ` kind=${f.kind}` : '')
          + (f.authentication !== undefined ? ` auth=${f.authentication}` : '')
          + (f.errorCode !== undefined ? ` code=${f.errorCode}` : '')
          + (f.requestId !== undefined ? ` request_id=${f.requestId}` : '')
          + (f.retryAfter !== undefined ? ` retry_after=${f.retryAfter}` : ''),
      )
    } else {
      lines.push('last_failure: none')
    }
    lines.push(`checked_at: ${new Date(params.snapshot.checkedAt).toISOString()}`)
  }
  return lines.join('\n')
}

/** Copy plain text using DSH's `writeClipboard` primitive or the browser Clipboard API. */
export async function copyToClipboard(text: string, primitives: Primitives | undefined): Promise<boolean> {
  try {
    if (typeof primitives?.writeClipboard === 'function') {
      const result = await primitives.writeClipboard(text)
      if (result !== false) return true
    }
    const nav = (globalThis as unknown as {
      navigator?: { clipboard?: { writeText?: (value: string) => Promise<void> } }
    }).navigator
    if (typeof nav?.clipboard?.writeText === 'function') {
      await nav.clipboard.writeText(text)
      return true
    }
  } catch {
    return false
  }
  return false
}

/** Format a `checkedAt` epoch timestamp safely across DSH's `{ unit, n }` bucket API and string shims. */
export function formatCheckedAt(
  checkedAt: number,
  primitives: Primitives | undefined,
  t: TranslateFn,
  now = Date.now(),
): string | undefined {
  if (!Number.isFinite(checkedAt)) return undefined
  let bucket: { unit: string; n?: number } | undefined
  if (typeof primitives?.relativeTime === 'function') {
    const raw = primitives.relativeTime(checkedAt, now)
    if (typeof raw === 'string' && raw.length > 0) {
      return t('statusCheckedAt', { time: raw })
    }
    if (raw !== null && typeof raw === 'object' && typeof raw.unit === 'string') {
      bucket = raw
    }
  }
  if (bucket === undefined) {
    const elapsed = Math.max(0, now - checkedAt)
    if (elapsed < 60_000) bucket = { unit: 'now', n: 0 }
    else if (elapsed < 3_600_000) bucket = { unit: 'minutes', n: Math.floor(elapsed / 60_000) }
    else if (elapsed < 86_400_000) bucket = { unit: 'hours', n: Math.floor(elapsed / 3_600_000) }
    else if (elapsed < 30 * 86_400_000) bucket = { unit: 'days', n: Math.floor(elapsed / 86_400_000) }
    else if (elapsed < 365 * 86_400_000) bucket = { unit: 'months', n: Math.floor(elapsed / (30 * 86_400_000)) }
    else bucket = { unit: 'years', n: Math.floor(elapsed / (365 * 86_400_000)) }
  }

  const n = typeof bucket.n === 'number' && Number.isFinite(bucket.n) ? Math.max(1, Math.floor(bucket.n)) : 1
  let relative: string
  switch (bucket.unit) {
    case 'now': relative = t('timeNow'); break
    case 'minutes': relative = t('timeMinutes', { n: String(n) }); break
    case 'hours': relative = t('timeHours', { n: String(n) }); break
    case 'days': relative = t('timeDays', { n: String(n) }); break
    case 'months': relative = t('timeMonths', { n: String(n) }); break
    case 'years': relative = t('timeYears', { n: String(n) }); break
    default: relative = t('timeNow'); break
  }
  return t('statusCheckedAt', { time: relative })
}

/**
 * Parse and compare two stable `major.minor.patch` version strings (optional leading `v`).
 * Prerelease or malformed versions return `undefined` so unstable releases are skipped.
 */
export function compareStableSemver(a: string, b: string): number | undefined {
  const parse = (raw: string): [number, number, number] | undefined => {
    const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(raw.trim())
    if (match === null) return undefined
    const major = Number(match[1])
    const minor = Number(match[2])
    const patch = Number(match[3])
    if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch)) {
      return undefined
    }
    return [major, minor, patch]
  }
  const pa = parse(a)
  const pb = parse(b)
  if (pa === undefined || pb === undefined) return undefined
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

/**
 * Select the best upgradable stable bundle release strictly newer than `installed`.
 * Prefers the entry tagged `latest`, otherwise picks the highest eligible version.
 */
export function pickUpgradableVersion(
  versions: readonly PluginManagerVersionEntry[],
  installed: string,
): PluginManagerVersionEntry | undefined {
  const eligible = versions.filter((entry) => {
    if (entry.bundle === false) return false
    if (entry.incompatible !== undefined) return false
    if (entry.deprecated !== undefined && entry.deprecated !== '') return false
    if (entry.prerelease === true) return false
    const cmp = compareStableSemver(entry.version, installed)
    return cmp !== undefined && cmp > 0
  })
  if (eligible.length === 0) return undefined
  const latestTagged = eligible.find(entry => Array.isArray(entry.tags) && entry.tags.includes('latest'))
  if (latestTagged !== undefined) return latestTagged
  return eligible.reduce((best, candidate) => {
    const cmp = compareStableSemver(candidate.version, best.version)
    return cmp !== undefined && cmp > 0 ? candidate : best
  })
}

/** Stable fallback snapshots for `useSyncExternalStore`. */
export const ABSENT_SNAPSHOT: ConfigFormSnapshot = Object.freeze({ status: 'absent' })
export const LOADING_SNAPSHOT: ConfigFormSnapshot = Object.freeze({ status: 'loading' })
