import { React } from '../react-runtime'

import { PACKAGE } from '../constants'
import {
  classifyRuntimeStatus,
  isManagedSource,
  webEntryOf,
  webSourceOf,
} from '../helpers'
import {
  useConfigEntrySnapshot,
  useDynamicConfigForms,
  useEffectiveApiKeyRef,
  useRuntimeStatus,
} from '../hooks'
import type { CardProps, CredentialState, Primitives } from '../types'
import { AdvancedDiagnosticsCard } from './AdvancedDiagnosticsCard'
import { ApiKeyCard } from './ApiKeyCard'
import { PluginUpdateBanner } from './PluginUpdateBanner'
import { RuntimeStatusCard } from './RuntimeStatusCard'
import { WebSourceCard } from './WebSourceCard'

export interface SettingsSectionProps extends CardProps {
  primitives: Primitives | undefined
}

/**
 * Top-level Settings -> AnySearch section (`settings.section`).
 *
 * Composes:
 * 1. Compact header + at-a-glance status summary strip (auth / health / routing)
 * 2. Managed API key card (follows live `apiKeyEnv` from `configForms`)
 * 3. Runtime status & Test Connection card (auto-refreshed on key save/clear)
 * 4. Native web tool routing card (when `configForms` is available)
 * 5. Collapsible Advanced Settings (`baseURL`, `maxRenderedContentChars`) & Copy Diagnostics
 */
export function AnySearchSettingsSection(props: SettingsSectionProps): React.ReactElement {
  const { t, primitives } = props
  const forms = useDynamicConfigForms(props.getConfigForms, props.subscribeConfigForms)
  const effectiveRef = useEffectiveApiKeyRef(props.fixedRef, undefined, forms)

  const [summaryCred, setSummaryCred] = React.useState<CredentialState>({
    configured: false,
    writable: true,
    source: undefined,
  })
  const [credLoaded, setCredLoaded] = React.useState(false)

  const statusCtrl = useRuntimeStatus({
    loadStatus: props.loadStatus,
    verifyConnection: props.verifyConnection,
    isStatusReady: props.isStatusReady,
    isVerifyReady: props.isVerifyReady,
    subscribeStatusRemote: props.subscribeStatusRemote,
    enabled: true,
  })

  const { snapshot: webSnapshot } = useConfigEntrySnapshot(forms, webEntryOf, forms !== undefined)

  const refreshSummaryCred = React.useCallback(async () => {
    try {
      const state = await props.describe(effectiveRef)
      setSummaryCred(state)
      setCredLoaded(true)
    } catch {
      setCredLoaded(false)
    }
  }, [effectiveRef, props.describe])

  React.useEffect(() => {
    let cancelled = false
    void props.describe(effectiveRef).then(
      (state) => {
        if (!cancelled) {
          setSummaryCred(state)
          setCredLoaded(true)
        }
      },
      () => {
        if (!cancelled) setCredLoaded(false)
      },
    )
    return () => {
      cancelled = true
    }
  }, [effectiveRef, props.describe])

  const handleCredentialMutated = React.useCallback(() => {
    void refreshSummaryCred()
    void statusCtrl.refresh()
  }, [refreshSummaryCred, statusCtrl.refresh])

  const runtimeSnapshot = statusCtrl.runtime.value
  const classified = runtimeSnapshot !== undefined
    ? classifyRuntimeStatus(runtimeSnapshot, t)
    : undefined

  const authPillLabel = !credLoaded
    ? t('loading')
    : summaryCred.configured && !isManagedSource(summaryCred.source)
      ? t('badgeEnv')
      : summaryCred.configured
        ? t('badgeConfigured')
        : t('badgeAnonymous')
  const authPillTone = !credLoaded
    ? 'neutral'
    : summaryCred.configured
      ? 'ok'
      : 'neutral'

  const healthPillLabel = classified === undefined
    ? undefined
    : classified.state === 'ok'
      ? t('statusAvailable')
      : classified.state === 'cooldown'
        ? (statusCtrl.remainingSeconds > 0
            ? t('statusCoolingCountdown', { seconds: String(statusCtrl.remainingSeconds) })
            : t('statusCooling'))
        : classified.state === 'quota'
          ? (classified.isAnonymousQuota ? t('statusQuotaAnonymous') : t('statusQuotaCredential'))
          : classified.state === 'retry'
            ? t('statusRetry')
            : t('statusUnavailable')
  const healthPillTone = classified === undefined
    ? 'neutral'
    : classified.state === 'ok'
      ? 'ok'
      : classified.state === 'error'
        ? 'error'
        : 'warn'

  const webRoutingReady = forms !== undefined && webSnapshot.status !== 'absent' && webSnapshot.status !== 'loading'
  const webRouting = webRoutingReady ? webSourceOf(webSnapshot) : undefined

  return (
    <div className="anysearch-settings">
      <header className="anysearch-settings-head">
        <h2 className="anysearch-settings-title">{t('settingsTitle')}</h2>
        <p className="anysearch-settings-hint">{t('settingsHint')}</p>
        <div className="anysearch-summary-strip" aria-label={t('statusTitle')}>
          <span className="anysearch-pill" data-tone={authPillTone}>
            {authPillLabel}
          </span>
          {healthPillLabel !== undefined && (
            <span className="anysearch-pill" data-tone={healthPillTone}>
              <span className="anysearch-status-dot" data-state={classified?.state ?? 'ok'} />
              {healthPillLabel}
            </span>
          )}
          {webRouting !== undefined && (
            <span className="anysearch-pill" data-tone={webRouting.pointing ? 'ok' : 'neutral'}>
              {webRouting.pointing ? t('summaryBarRoutingAnysearch') : t('summaryBarRoutingOther')}
            </span>
          )}
        </div>
      </header>

      <PluginUpdateBanner
        t={t}
        primitives={primitives}
        checkPluginUpdate={props.checkPluginUpdate}
        applyPluginUpdate={props.applyPluginUpdate}
        subscribePluginManager={props.subscribePluginManager}
      />

      <ApiKeyCard
        {...props}
        view="page"
        hideRuntimeCard={true}
        hideUpdateBanner={true}
        onCredentialMutated={handleCredentialMutated}
      />

      {statusCtrl.available && (
        <RuntimeStatusCard
          t={t}
          primitives={primitives}
          runtime={statusCtrl.runtime}
          verify={statusCtrl.verify}
          remainingSeconds={statusCtrl.remainingSeconds}
          onRefresh={() => {
            void statusCtrl.refresh()
          }}
          onVerify={statusCtrl.runVerify === undefined ? undefined : () => {
            void statusCtrl.runVerify?.()
          }}
        />
      )}

      {forms !== undefined && (
        <WebSourceCard
          subject={{ pkg: PACKAGE }}
          forms={forms}
          t={t}
          primitives={primitives}
        />
      )}

      <AdvancedDiagnosticsCard
        t={t}
        primitives={primitives}
        forms={forms}
        credentialRef={effectiveRef}
        credential={summaryCred}
        snapshot={runtimeSnapshot}
      />
    </div>
  )
}
