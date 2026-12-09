import { React } from '../react-runtime'

import { classifyRuntimeStatus, isAnySearchSubject, isManagedSource } from '../helpers'
import { useDynamicConfigForms, useEffectiveApiKeyRef, useRuntimeStatus } from '../hooks'
import type { ClientActions, CredentialState, DetailSubjectProps, Primitives } from '../types'

export interface PluginDetailBadgeProps extends DetailSubjectProps, ClientActions {
  primitives: Primitives | undefined
}

/**
 * Compact status Tag mounted in `plugins.detail.badge` beside the plugin title
 * and version on AnySearch's plugin detail page. Silent on all other plugins.
 */
export function PluginDetailBadge(props: PluginDetailBadgeProps): React.ReactElement | null {
  const { subject, t, primitives } = props
  const active = isAnySearchSubject(subject)
  const forms = useDynamicConfigForms(props.getConfigForms, props.subscribeConfigForms)
  const ref = useEffectiveApiKeyRef(undefined, undefined, forms)
  const [credential, setCredential] = React.useState<CredentialState | undefined>(undefined)

  const statusCtrl = useRuntimeStatus({
    loadStatus: props.loadStatus,
    isStatusReady: props.isStatusReady,
    subscribeStatusRemote: props.subscribeStatusRemote,
    enabled: active,
  })

  React.useEffect(() => {
    if (!active) return
    let cancelled = false
    const read = (): void => {
      void props.describe(ref).then(
        (state) => {
          if (!cancelled) setCredential(state)
        },
        () => {
          if (!cancelled) setCredential(undefined)
        },
      )
    }
    read()
    const off = props.subscribeCredentialChanges?.((changedRef: string) => {
      if (changedRef === ref) {
        read()
        void statusCtrl.refresh()
      }
    })
    return () => {
      cancelled = true
      off?.()
    }
  }, [active, props.describe, props.subscribeCredentialChanges, ref, statusCtrl.refresh])

  if (!active || credential === undefined) return null

  const runtimeSnapshot = statusCtrl.runtime.value
  const classified = runtimeSnapshot !== undefined ? classifyRuntimeStatus(runtimeSnapshot, t) : undefined

  let label: string
  let tone: 'ok' | 'warn' | 'neutral'
  if (classified?.state === 'cooldown') {
    label = t('badgeCooldown')
    tone = 'warn'
  } else if (classified?.state === 'quota') {
    label = t('badgeQuota')
    tone = 'warn'
  } else if (credential.configured && !isManagedSource(credential.source)) {
    label = t('badgeEnv')
    tone = 'ok'
  } else if (credential.configured) {
    label = t('badgeConfigured')
    tone = 'ok'
  } else {
    label = t('badgeAnonymous')
    tone = 'neutral'
  }

  const Tag = primitives?.Tag
  if (Tag !== undefined) {
    return React.createElement(
      Tag,
      {
        tone: tone === 'ok' ? 'success' : tone === 'warn' ? 'warning' : 'neutral',
      },
      label,
    )
  }

  return (
    <span className="anysearch-detail-badge" data-tone={tone}>
      {label}
    </span>
  )
}
