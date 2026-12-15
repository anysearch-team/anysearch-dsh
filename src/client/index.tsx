/**
 * Client (browser) entry for `@anysearch/anysearch-dsh`.
 *
 * Bundled by `scripts/build-client.mjs` into `lib/row-page.js` as a classic
 * script registering a lazy factory with `window.__ModuleLoader__.load`.
 *
 * Contributes five DSH slots:
 * - `settings.section` (`anysearch`) — full Settings panel
 * - `plugins.row.config` (`@anysearch/anysearch-dsh#web-search-anysearch`) — component row config
 * - `plugins.bundle.config` (`@anysearch/anysearch-dsh`) — inline config on the plugin detail page
 * - `plugins.detail.badge` (`@anysearch/anysearch-dsh.status-badge`) — compact status Tag beside version
 * - `plugins.detail.section` (`@anysearch/anysearch-dsh.web-source`) — native provider routing card
 *
 * `configForms` is injected optionally so older DSH hosts (e.g. 0.1.6-alpha.2)
 * still activate the Settings and Plugins API key UI while gracefully hiding
 * config-form-backed sections. Typert remote mounting (`anysearchStatus`) runs
 * asynchronously without blocking slot registration.
 */
import { React } from './react-runtime'

import { ApiKeyCard } from './components/ApiKeyCard'
import { PluginDetailBadge } from './components/PluginDetailBadge'
import { AnySearchSettingsSection } from './components/SettingsSection'
import { WebSourceCard } from './components/WebSourceCard'
import {
  CURRENT_PLUGIN_VERSION,
  NPM_LATEST_URL,
  NS,
  PACKAGE,
  ROW_KEY,
  STATUS_CONTRIBUTION,
  UPDATE_CHECK_TTL_MS,
  UPDATE_FETCH_TIMEOUT_MS,
} from './constants'
import {
  compareStableSemver,
  credentialsSeam,
  injectStyles,
  messageOf,
  pickUpgradableVersion,
  readCredential,
  tryRequirePrimitives,
  unwrap,
} from './helpers'
import { en, zh } from './locales'
import type {
  CardProps,
  ClientActions,
  ClientContext,
  ConfigFormsService,
  DetailSubjectProps,
  PluginManagerRemote,
  PluginUpdateApplyResult,
  PluginUpdateInfo,
  StatusRemote,
  StatusSnapshot,
  VerifyResult,
} from './types'

/**
 * Required Client services. `configForms` is intentionally omitted here and
 * attached optionally inside `apply` so older DSH releases without `configForms`
 * still render the credential management UI.
 */
export const inject = ['slots', 'locale', 'remote', 'remote.credentials']

function isValidConfigForms(value: unknown): value is ConfigFormsService {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as Partial<ConfigFormsService>
  return typeof candidate.get === 'function' && typeof candidate.describe === 'function'
}

function resolveStatusRemote(ctx: ClientContext): StatusRemote | undefined {
  // Real Cordis contexts throw on un-injected nested service accesses like
  // `ctx.remote.anysearchStatus`; always read via `ctx.get(...)` when present.
  if (typeof ctx.get === 'function') {
    const fromGet = ctx.get('remote.anysearchStatus') as StatusRemote | undefined
    return fromGet !== undefined && typeof fromGet.status === 'function' ? fromGet : undefined
  }
  const direct = ctx.remote?.anysearchStatus
  return direct !== undefined && typeof direct.status === 'function' ? direct : undefined
}

function resolvePluginManager(ctx: ClientContext): PluginManagerRemote | undefined {
  const candidate = typeof ctx.get === 'function'
    ? (ctx.get('remote.pluginManager') as PluginManagerRemote | undefined)
    : ctx.remote?.pluginManager
  if (candidate === null || typeof candidate !== 'object') return undefined
  return typeof candidate.listVersions === 'function' || typeof candidate.updateBundle === 'function'
    ? candidate
    : undefined
}

async function fetchNpmLatestVersion(): Promise<PluginUpdateInfo> {
  const fetchFn = (globalThis as {
    fetch?: (
      input: string,
      init?: { signal?: unknown; headers?: Record<string, string> },
    ) => Promise<{ ok: boolean; json(): Promise<unknown> }>
  }).fetch
  if (typeof fetchFn !== 'function') {
    return { status: 'unavailable', currentVersion: CURRENT_PLUGIN_VERSION }
  }
  const AbortCtrl = (globalThis as { AbortController?: new () => { signal: unknown; abort(): void } }).AbortController
  const controller = typeof AbortCtrl === 'function' ? new AbortCtrl() : undefined
  const timer = controller !== undefined && typeof setTimeout === 'function'
    ? setTimeout(() => {
        controller.abort()
      }, UPDATE_FETCH_TIMEOUT_MS)
    : undefined
  try {
    const response = await fetchFn(NPM_LATEST_URL, {
      ...(controller !== undefined ? { signal: controller.signal } : {}),
      headers: { accept: 'application/json' },
    })
    if (!response.ok) {
      return { status: 'unavailable', currentVersion: CURRENT_PLUGIN_VERSION }
    }
    const body = (await response.json()) as { version?: unknown; deprecated?: unknown } | null
    if (
      body === null
      || typeof body !== 'object'
      || typeof body.version !== 'string'
      || (typeof body.deprecated === 'string' && body.deprecated !== '')
    ) {
      return { status: 'unavailable', currentVersion: CURRENT_PLUGIN_VERSION }
    }
    const latest = body.version.trim()
    const cmp = compareStableSemver(latest, CURRENT_PLUGIN_VERSION)
    if (cmp !== undefined && cmp > 0) {
      return {
        status: 'available',
        currentVersion: CURRENT_PLUGIN_VERSION,
        latestVersion: latest,
        canAutoUpdate: false,
        source: 'npm-registry',
      }
    }
    return { status: 'up-to-date', currentVersion: CURRENT_PLUGIN_VERSION }
  } catch {
    return { status: 'unavailable', currentVersion: CURRENT_PLUGIN_VERSION }
  } finally {
    if (timer !== undefined && typeof clearTimeout === 'function') {
      clearTimeout(timer)
    }
  }
}

/** Register dictionaries, styles, live event relays, optional seams, and UI slots. */
export function apply(ctx: ClientContext): void {
  const primitives = tryRequirePrimitives()
  const t = ctx.locale.bind(NS)

  ctx.effect(() => ctx.locale.register(NS, { zh, en }), `${PACKAGE}: dictionaries`)
  ctx.effect(() => injectStyles(), `${PACKAGE}: styles`)

  // Relay Host `credentials/reference-updated` broadcasts to all active AnySearch surfaces.
  const credentialListeners = new Set<(ref: string) => void>()
  ctx.effect(() => {
    const remote = ctx.remote
    if (remote === undefined || typeof remote.$on !== 'function') return () => undefined
    return remote.$on('credentials/reference-updated', (ref: unknown) => {
      if (typeof ref !== 'string') return
      for (const listener of credentialListeners) listener(ref)
    })
  }, `${PACKAGE}: credential invalidations`)

  // Dynamic optional `anysearchStatus` Typert remote: mounts asynchronously without
  // blocking UI slot registration, and notifies mounted cards once ready.
  const statusRemoteListeners = new Set<() => void>()
  let activeStatusRemote: StatusRemote | undefined = resolveStatusRemote(ctx)

  const notifyStatusRemote = (): void => {
    for (const listener of statusRemoteListeners) listener()
  }

  ctx.effect(() => {
    let disposed = false
    let unmountRemote: (() => void) | undefined
    const remote = ctx.remote
    if (activeStatusRemote === undefined && remote !== undefined && typeof remote.$mount === 'function') {
      void remote.$mount(STATUS_CONTRIBUTION).then(
        (dispose) => {
          if (disposed) {
            dispose?.()
            return
          }
          unmountRemote = dispose
          const mounted = resolveStatusRemote(ctx)
          if (mounted !== undefined) {
            activeStatusRemote = mounted
            notifyStatusRemote()
          }
        },
        () => {
          // Host without Typert or conflicting namespace keeps credential UI intact.
        },
      )
    }
    return () => {
      disposed = true
      activeStatusRemote = undefined
      unmountRemote?.()
    }
  }, `${PACKAGE}: status remote`)

  const loadStatus = (): Promise<StatusSnapshot> => {
    const statusRemote = activeStatusRemote ?? resolveStatusRemote(ctx)
    if (statusRemote === undefined) {
      return Promise.reject(new Error('AnySearch status remote is unavailable'))
    }
    return statusRemote.status().then((raw) => {
      const result = unwrap(raw, 'anysearchStatus.status')
      if (result?.value === undefined) throw new Error('AnySearch status returned no value')
      return result.value
    })
  }

  const verifyConnection = (): Promise<VerifyResult> => {
    const statusRemote = activeStatusRemote ?? resolveStatusRemote(ctx)
    if (statusRemote === undefined || typeof statusRemote.verify !== 'function') {
      return Promise.reject(new Error('AnySearch verify remote is unavailable'))
    }
    return statusRemote.verify().then((raw) => {
      const result = unwrap(raw, 'anysearchStatus.verify')
      if (result?.value === undefined) throw new Error('AnySearch verify returned no value')
      return result.value
    })
  }

  // Optional `configForms` attachment: works synchronously when already served
  // or dynamically via `ctx.inject(['configForms'], ...)` without blocking activation.
  const configFormsListeners = new Set<() => void>()
  let activeConfigForms: ConfigFormsService | undefined
  let detailSectionRegistered = false

  const attachConfigForms = (forms: ConfigFormsService | undefined): void => {
    if (!isValidConfigForms(forms)) return
    activeConfigForms = forms
    for (const listener of configFormsListeners) listener()
    if (!detailSectionRegistered) {
      detailSectionRegistered = true
      const WebSourceSection = (props: DetailSubjectProps): React.ReactElement | null => (
        <WebSourceCard
          {...props}
          forms={forms}
          t={t}
          primitives={primitives}
        />
      )
      ctx.slots.inject('plugins.detail.section', () =>
        ctx.slots.register(
          {
            name: 'plugins.detail.section',
            id: `${PACKAGE}.web-source`,
            order: 50,
            locale: NS,
          },
          WebSourceSection,
        ),
      )
    }
  }

  // Never touch `ctx.configForms` directly on a Cordis context whose `inject`
  // omits `'configForms'`: Cordis 4 throws on un-injected property access.
  const initialConfigForms = typeof ctx.get === 'function'
    ? ctx.get('configForms')
    : ctx.configForms
  if (isValidConfigForms(initialConfigForms)) {
    attachConfigForms(initialConfigForms)
  } else if (typeof ctx.inject === 'function') {
    ctx.inject(['configForms'], (subCtx) => {
      attachConfigForms(subCtx.configForms)
    })
  }

  // Optional `remote.pluginManager` attachment: enables version checks and
  // user-confirmed in-app upgrades without requiring DSH 0.3.0+ at startup.
  const pluginManagerListeners = new Set<() => void>()
  let activePluginManager: PluginManagerRemote | undefined = resolvePluginManager(ctx)
  let cachedUpdate: { at: number; info: PluginUpdateInfo } | undefined
  let inFlightUpdate: Promise<PluginUpdateInfo> | undefined
  let inFlightApply: Promise<PluginUpdateApplyResult> | undefined

  if (activePluginManager === undefined && typeof ctx.inject === 'function') {
    ctx.inject(['remote.pluginManager'], (subCtx) => {
      const resolved = resolvePluginManager(subCtx)
      if (resolved === undefined) return
      activePluginManager = resolved
      if (
        cachedUpdate !== undefined
        && (cachedUpdate.info.status !== 'available' || !cachedUpdate.info.canAutoUpdate)
      ) {
        cachedUpdate = undefined
      }
      for (const listener of pluginManagerListeners) listener()
    })
  }

  const checkPluginUpdate = (force = false): Promise<PluginUpdateInfo> => {
    if (!force && cachedUpdate !== undefined && Date.now() - cachedUpdate.at < UPDATE_CHECK_TTL_MS) {
      return Promise.resolve(cachedUpdate.info)
    }
    if (!force && inFlightUpdate !== undefined) {
      return inFlightUpdate
    }

    const run = (async (): Promise<PluginUpdateInfo> => {
      const pm = activePluginManager ?? resolvePluginManager(ctx)
      let info: PluginUpdateInfo
      if (typeof pm?.listVersions === 'function') {
        try {
          const raw = await pm.listVersions(PACKAGE, {})
          const list = unwrap(raw, 'pluginManager.listVersions')?.value
          if (list === undefined) {
            info = { status: 'unavailable', currentVersion: CURRENT_PLUGIN_VERSION }
          } else if (list.status === 'refused') {
            info = {
              status: list.problem === 'not-updatable' ? 'up-to-date' : 'unavailable',
              currentVersion: CURRENT_PLUGIN_VERSION,
            }
          } else {
            const installed = typeof list.installed === 'string' && list.installed.trim() !== ''
              ? list.installed.trim()
              : CURRENT_PLUGIN_VERSION
            const candidate = pickUpgradableVersion(list.versions, installed)
            if (candidate === undefined) {
              info = { status: 'up-to-date', currentVersion: installed }
            } else {
              info = {
                status: 'available',
                currentVersion: installed,
                latestVersion: candidate.version,
                canAutoUpdate: typeof pm.updateBundle === 'function',
                ...(list.registry !== undefined ? { registry: list.registry } : {}),
                source: 'plugin-manager',
              }
            }
          }
        } catch {
          info = { status: 'unavailable', currentVersion: CURRENT_PLUGIN_VERSION }
        }
      } else {
        info = await fetchNpmLatestVersion()
      }
      cachedUpdate = { at: Date.now(), info }
      return info
    })().finally(() => {
      if (inFlightUpdate === run) {
        inFlightUpdate = undefined
      }
    })

    inFlightUpdate = run
    return run
  }

  const applyPluginUpdate = (
    targetVersion: string,
    registry?: unknown,
  ): Promise<PluginUpdateApplyResult> => {
    if (inFlightApply !== undefined) {
      return inFlightApply
    }
    const run = (async (): Promise<PluginUpdateApplyResult> => {
      const pm = activePluginManager ?? resolvePluginManager(ctx)
      if (typeof pm?.updateBundle !== 'function') {
        return {
          ok: false,
          restartRequired: false,
          cancelled: false,
          version: targetVersion,
          error: 'Host pluginManager.updateBundle is unavailable',
        }
      }
      try {
        const raw = await pm.updateBundle(
          PACKAGE,
          targetVersion,
          registry !== undefined ? { registry } : {},
        )
        const outcome = unwrap(raw, 'pluginManager.updateBundle')?.value
        if (outcome === undefined) {
          return {
            ok: false,
            restartRequired: false,
            cancelled: false,
            version: targetVersion,
            error: 'pluginManager.updateBundle returned no result',
          }
        }
        const application = outcome.result?.application
        if (application === 'cancelled') {
          return {
            ok: false,
            restartRequired: false,
            cancelled: true,
            version: targetVersion,
          }
        }
        if (application === 'applied' || application === 'restart-required') {
          const nextVersion = outcome.to || targetVersion
          cachedUpdate = undefined
          inFlightUpdate = undefined
          return {
            ok: true,
            restartRequired: true,
            cancelled: false,
            version: nextVersion,
          }
        }
        return {
          ok: false,
          restartRequired: false,
          cancelled: false,
          version: targetVersion,
          error: messageOf(outcome.result?.error) || `Update ${String(application ?? 'failed')}`,
        }
      } catch (error: unknown) {
        return {
          ok: false,
          restartRequired: false,
          cancelled: false,
          version: targetVersion,
          error: messageOf(error) || 'Update failed',
        }
      }
    })().finally(() => {
      if (inFlightApply === run) {
        inFlightApply = undefined
      }
    })

    inFlightApply = run
    return run
  }

  const buildActions = (): ClientActions => ({
    t,
    describe: (ref: string) => readCredential(ctx, ref),
    setKey: async (ref: string, value: string) => {
      unwrap(await credentialsSeam(ctx).set(ref, value), 'credentials.set')
    },
    clearKey: async (ref: string) => {
      unwrap(await credentialsSeam(ctx).unset(ref), 'credentials.unset')
    },
    subscribeCredentialChanges: (listener: (ref: string) => void) => {
      credentialListeners.add(listener)
      return () => {
        credentialListeners.delete(listener)
      }
    },
    subscribeStatusRemote: (listener: () => void) => {
      statusRemoteListeners.add(listener)
      return () => {
        statusRemoteListeners.delete(listener)
      }
    },
    getConfigForms: () => activeConfigForms,
    subscribeConfigForms: (listener: () => void) => {
      configFormsListeners.add(listener)
      return () => {
        configFormsListeners.delete(listener)
      }
    },
    loadStatus,
    verifyConnection,
    isStatusReady: () => (activeStatusRemote ?? resolveStatusRemote(ctx)) !== undefined,
    isVerifyReady: () => typeof (activeStatusRemote ?? resolveStatusRemote(ctx))?.verify === 'function',
    checkPluginUpdate,
    applyPluginUpdate,
    subscribePluginManager: (listener: () => void) => {
      pluginManagerListeners.add(listener)
      return () => {
        pluginManagerListeners.delete(listener)
      }
    },
  })

  const RowConfigPage = (props: CardProps): React.ReactElement | string | null => (
    <ApiKeyCard {...props} primitives={primitives} />
  )

  const BundleConfigPage = (props: CardProps): React.ReactElement | string | null => (
    <ApiKeyCard {...props} view="page" primitives={primitives} />
  )

  const SettingsPage = (props: CardProps): React.ReactElement => (
    <AnySearchSettingsSection {...props} primitives={primitives} />
  )

  const DetailBadge = (props: DetailSubjectProps & ClientActions): React.ReactElement | null => (
    <PluginDetailBadge {...props} primitives={primitives} />
  )

  // 1. Plugins -> AnySearch -> Component row -> Configure
  ctx.slots.inject('plugins.row.config', () =>
    ctx.slots.register(
      {
        name: 'plugins.row.config',
        key: ROW_KEY,
        locale: NS,
        inject: buildActions,
      },
      RowConfigPage,
    ),
  )

  // 2. Plugins -> AnySearch detail page inline bundle config (one fewer click!)
  ctx.slots.inject('plugins.bundle.config', () =>
    ctx.slots.register(
      {
        name: 'plugins.bundle.config',
        key: PACKAGE,
        locale: NS,
        inject: buildActions,
      },
      BundleConfigPage,
    ),
  )

  // 3. Plugins -> AnySearch detail page status badge beside title & version
  ctx.slots.inject('plugins.detail.badge', () =>
    ctx.slots.register(
      {
        name: 'plugins.detail.badge',
        id: `${PACKAGE}.status-badge`,
        order: 10,
        locale: NS,
        inject: buildActions,
      },
      DetailBadge,
    ),
  )

  // 4. Settings sidebar -> AnySearch
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      {
        name: 'settings.section',
        id: 'anysearch',
        order: 40,
        label: () => t('nav'),
        locale: NS,
        inject: buildActions,
      },
      SettingsPage,
    ),
  )
}
