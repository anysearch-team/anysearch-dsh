import { React } from './react-runtime'

import { DEFAULT_API_KEY_REF } from './constants'
import {
  ABSENT_SNAPSHOT,
  credentialRefFromRecord,
  credentialRefOf,
  LOADING_SNAPSHOT,
  messageOf,
  pluginEntryOf,
} from './helpers'
import type {
  ConfigFormSnapshot,
  ConfigFormsService,
  ConfigPageForm,
  PluginUpdateApplyResult,
  PluginUpdateInfo,
  StatusSnapshot,
  StatusView,
  VerifyResult,
  VerifyView,
} from './types'

/**
 * Subscribe to the optional `ctx.configForms` service so UI panels upgrade live
 * when `configForms` becomes available without making it a hard startup inject.
 */
export function useDynamicConfigForms(
  getConfigForms: (() => ConfigFormsService | undefined) | undefined,
  subscribeConfigForms: ((listener: () => void) => () => void) | undefined,
): ConfigFormsService | undefined {
  const subscribe = React.useCallback(
    (listener: () => void) => (subscribeConfigForms === undefined ? () => undefined : subscribeConfigForms(listener)),
    [subscribeConfigForms],
  )
  const getSnapshot = React.useCallback(
    () => getConfigForms?.(),
    [getConfigForms],
  )
  return React.useSyncExternalStore(subscribe, getSnapshot)
}

/**
 * Safely observe one Host entry in `ctx.configForms`:
 * - Triggers `mirror.ensure()` inside `useEffect` (never inside `getSnapshot`).
 * - Keeps a stable `subscribe` callback that dynamically tracks both the mirror
 *   and the discovered entry controller without thrashing subscriptions per render.
 */
export function useConfigEntrySnapshot(
  forms: ConfigFormsService | undefined,
  resolveEntry: (forms: ConfigFormsService) => string | undefined,
  active = true,
): { entryId: string | undefined; snapshot: ConfigFormSnapshot } {
  React.useEffect(() => {
    if (!active || forms === undefined) return
    void forms.describe().ensure()
  }, [active, forms])

  const subscribe = React.useCallback(
    (listener: () => void): (() => void) => {
      if (!active || forms === undefined) return () => undefined
      const mirror = forms.describe()
      let currentEntry: string | undefined
      let offForm: (() => void) | undefined

      const syncFormSubscription = (): void => {
        const nextEntry = resolveEntry(forms)
        if (nextEntry === currentEntry) return
        offForm?.()
        offForm = undefined
        currentEntry = nextEntry
        if (nextEntry !== undefined) {
          offForm = forms.get(nextEntry).subscribe(listener)
        }
      }

      syncFormSubscription()
      const offMirror = mirror.subscribe(() => {
        syncFormSubscription()
        listener()
      })

      return () => {
        offMirror()
        offForm?.()
      }
    },
    [active, forms, resolveEntry],
  )

  const getSnapshot = React.useCallback((): ConfigFormSnapshot => {
    if (!active || forms === undefined) return ABSENT_SNAPSHOT
    const state = forms.describe().getSnapshot()
    if (state.view === undefined) {
      return state.status === 'error' ? ABSENT_SNAPSHOT : LOADING_SNAPSHOT
    }
    const entry = resolveEntry(forms)
    return entry === undefined ? ABSENT_SNAPSHOT : forms.get(entry).getSnapshot()
  }, [active, forms, resolveEntry])

  const snapshot = React.useSyncExternalStore(subscribe, getSnapshot)
  const entryId = active && forms !== undefined ? resolveEntry(forms) : undefined
  return { entryId, snapshot }
}

/**
 * Resolve the effective `apiKeyEnv` reference:
 * - Row config page follows its `form` prop;
 * - Settings / Bundle / Badge pages follow `ctx.configForms.get('web-search-anysearch')`
 *   when served, falling back to `fixedRef` or `ANYSEARCH_API_KEY`.
 */
export function useEffectiveApiKeyRef(
  fixedRef: string | undefined,
  form: ConfigPageForm | undefined,
  forms: ConfigFormsService | undefined,
): string {
  const shouldReadFromConfigForms = form === undefined && forms !== undefined
  const { snapshot } = useConfigEntrySnapshot(forms, pluginEntryOf, shouldReadFromConfigForms)
  if (form !== undefined) return credentialRefOf(form)
  if (shouldReadFromConfigForms && snapshot.value !== undefined) {
    return credentialRefFromRecord(snapshot.value)
  }
  return fixedRef ?? DEFAULT_API_KEY_REF
}

export interface RuntimeStatusController {
  runtime: StatusView
  verify: VerifyView
  remainingSeconds: number
  refresh: () => Promise<void>
  runVerify: (() => Promise<void>) | undefined
  available: boolean
}

/**
 * Manage read-only status snapshots, explicit Test Connection probes, StrictMode-safe
 * initial load, and a zero-network local 1s cooldown countdown timer.
 */
export function useRuntimeStatus(options: {
  loadStatus?: (() => Promise<StatusSnapshot>) | undefined
  verifyConnection?: (() => Promise<VerifyResult>) | undefined
  isStatusReady?: (() => boolean) | undefined
  isVerifyReady?: (() => boolean) | undefined
  subscribeStatusRemote?: ((listener: () => void) => () => void) | undefined
  enabled: boolean
}): RuntimeStatusController {
  const { loadStatus, verifyConnection, isStatusReady, isVerifyReady, subscribeStatusRemote, enabled } = options
  const [remoteRevision, setRemoteRevision] = React.useState(0)
  const [runtime, setRuntime] = React.useState<StatusView>({
    loaded: false,
    loading: false,
    error: '',
    value: undefined,
  })
  const [verify, setVerify] = React.useState<VerifyView>({
    running: false,
    result: undefined,
    error: '',
  })
  const [remainingSeconds, setRemainingSeconds] = React.useState(0)

  const alive = React.useRef(true)
  const runtimeToken = React.useRef(0)
  const verifyToken = React.useRef(0)

  const statusReady = loadStatus !== undefined && (isStatusReady === undefined || isStatusReady())
  const verifyReady = verifyConnection !== undefined && (isVerifyReady === undefined || isVerifyReady())

  React.useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Re-evaluate once the non-blocking Typert remote finishes mounting.
  React.useEffect(() => {
    if (subscribeStatusRemote === undefined) return
    return subscribeStatusRemote(() => {
      setRemoteRevision(prev => prev + 1)
    })
  }, [subscribeStatusRemote])

  const refresh = React.useCallback(async () => {
    if (!statusReady || loadStatus === undefined) return
    const token = ++runtimeToken.current
    setRuntime(prev => ({ loaded: prev.loaded, loading: true, error: '', value: prev.value }))
    try {
      const value = await loadStatus()
      if (!alive.current || token !== runtimeToken.current) return
      setRuntime({ loaded: true, loading: false, error: '', value })
    } catch (error) {
      if (!alive.current || token !== runtimeToken.current) return
      setRuntime({ loaded: true, loading: false, error: messageOf(error), value: undefined })
    }
  }, [loadStatus, statusReady])

  // StrictMode-safe initial load: local cancellation flag instead of a sticky ref
  // guarantees the second mount in StrictMode issues and paints its read cleanly.
  React.useEffect(() => {
    if (!enabled || !statusReady || loadStatus === undefined) return
    let cancelled = false
    const token = ++runtimeToken.current
    setRuntime(prev => ({ loaded: prev.loaded, loading: true, error: '', value: prev.value }))
    void loadStatus().then(
      (value) => {
        if (cancelled || !alive.current || token !== runtimeToken.current) return
        setRuntime({ loaded: true, loading: false, error: '', value })
      },
      (error: unknown) => {
        if (cancelled || !alive.current || token !== runtimeToken.current) return
        setRuntime({ loaded: true, loading: false, error: messageOf(error), value: undefined })
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled, loadStatus, statusReady, remoteRevision])

  // Local 1-second cooldown countdown: needs zero server streaming; refreshes
  // the status snapshot once when the cooldown window expires.
  const unavailableUntil = runtime.value?.unavailableUntil
  React.useEffect(() => {
    if (!enabled || unavailableUntil === undefined) {
      setRemainingSeconds(0)
      return
    }
    const computeRemaining = (): number => Math.max(0, Math.ceil((unavailableUntil - Date.now()) / 1_000))
    const initial = computeRemaining()
    setRemainingSeconds(initial)
    if (initial <= 0) return

    const timer = setInterval(() => {
      const next = computeRemaining()
      setRemainingSeconds(next)
      if (next <= 0) {
        clearInterval(timer)
        void refresh()
      }
    }, 1_000)

    return () => {
      clearInterval(timer)
    }
  }, [enabled, unavailableUntil, refresh])

  const runVerify = React.useMemo(() => {
    if (!verifyReady || verifyConnection === undefined) return undefined
    return async () => {
      const token = ++verifyToken.current
      setVerify({ running: true, result: undefined, error: '' })
      try {
        const result = await verifyConnection()
        if (!alive.current || token !== verifyToken.current) return
        setVerify({ running: false, result, error: '' })
        await refresh()
      } catch (error) {
        if (!alive.current || token !== verifyToken.current) return
        setVerify({ running: false, result: undefined, error: messageOf(error) })
      }
    }
  }, [verifyReady, verifyConnection, refresh])

  return {
    runtime,
    verify,
    remainingSeconds,
    refresh,
    runVerify,
    available: statusReady,
  }
}

export type PluginUpdatePhase = 'idle' | 'confirming' | 'updating' | 'updated' | 'failed'

export interface PluginUpdateController {
  info: PluginUpdateInfo | undefined
  phase: PluginUpdatePhase
  updatedVersion: string
  error: string
  requestConfirm: () => void
  cancelConfirm: () => void
  confirmUpdate: () => Promise<void>
}

/**
 * Check for newer `@anysearch/anysearch-dsh` releases once on mount (and when
 * `remote.pluginManager` finishes attaching) and coordinate user-confirmed updates.
 */
export function usePluginUpdate(options: {
  checkPluginUpdate?: ((force?: boolean) => Promise<PluginUpdateInfo>) | undefined
  applyPluginUpdate?: ((targetVersion: string, registry?: unknown) => Promise<PluginUpdateApplyResult>) | undefined
  subscribePluginManager?: ((listener: () => void) => () => void) | undefined
  enabled: boolean
}): PluginUpdateController {
  const { checkPluginUpdate, applyPluginUpdate, subscribePluginManager, enabled } = options
  const [pmRevision, setPmRevision] = React.useState(0)
  const [info, setInfo] = React.useState<PluginUpdateInfo | undefined>(undefined)
  const [phase, setPhase] = React.useState<PluginUpdatePhase>('idle')
  const [updatedVersion, setUpdatedVersion] = React.useState('')
  const [error, setError] = React.useState('')

  const alive = React.useRef(true)
  const updatedRef = React.useRef(false)
  const applyingRef = React.useRef(false)
  const infoRef = React.useRef<PluginUpdateInfo | undefined>(undefined)
  infoRef.current = info

  React.useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  React.useEffect(() => {
    if (subscribePluginManager === undefined) return
    return subscribePluginManager(() => {
      setPmRevision(prev => prev + 1)
    })
  }, [subscribePluginManager])

  React.useEffect(() => {
    if (!enabled || checkPluginUpdate === undefined || updatedRef.current) return
    let cancelled = false
    void checkPluginUpdate().then(
      (next) => {
        if (cancelled || !alive.current || updatedRef.current) return
        setInfo(next)
      },
      () => {
        // Keep update checks silent on transient errors.
      },
    )
    return () => {
      cancelled = true
    }
  }, [checkPluginUpdate, enabled, pmRevision])

  const requestConfirm = React.useCallback(() => {
    if (applyingRef.current) return
    setError('')
    setPhase('confirming')
  }, [])

  const cancelConfirm = React.useCallback(() => {
    if (applyingRef.current) return
    setError('')
    setPhase('idle')
  }, [])

  const confirmUpdate = React.useCallback(async () => {
    const current = infoRef.current
    if (applyingRef.current || applyPluginUpdate === undefined || current?.status !== 'available') return
    applyingRef.current = true
    setPhase('updating')
    setError('')
    try {
      const result = await applyPluginUpdate(current.latestVersion, current.registry)
      if (!alive.current) return
      if (result.ok) {
        updatedRef.current = true
        setUpdatedVersion(result.version)
        setPhase('updated')
        return
      }
      if (result.cancelled) {
        setPhase('idle')
        return
      }
      setPhase('failed')
      setError(result.error ?? 'Unknown error')
    } catch (err: unknown) {
      if (!alive.current) return
      setPhase('failed')
      setError(messageOf(err) || 'Unknown error')
    } finally {
      applyingRef.current = false
    }
  }, [applyPluginUpdate])

  return {
    info,
    phase,
    updatedVersion,
    error,
    requestConfirm,
    cancelConfirm,
    confirmUpdate,
  }
}
