import { React } from '../react-runtime'

import { API_KEYS_URL } from '../constants'
import {
  CredentialsUnavailableError,
  isManagedSource,
  messageOf,
  sourceLabel,
} from '../helpers'
import { useDynamicConfigForms, useEffectiveApiKeyRef, useRuntimeStatus } from '../hooks'
import type { CardProps, Primitives } from '../types'
import { validateApiKeyDraft } from '../validators'
import { PluginUpdateBanner } from './PluginUpdateBanner'
import { RuntimeStatusCard } from './RuntimeStatusCard'

type Phase = 'idle' | 'saving' | 'clearing' | 'saved' | 'cleared' | 'failed'

interface Draft {
  ref: string
  text: string
}

interface SecretFieldWithPlaceholderProps {
  SecretField: React.ComponentType<Record<string, unknown>>
  text: string
  placeholder: string
  fieldProps: Record<string, unknown>
}

/**
 * DSH's `SettingsSecretField` exposes no `placeholder` prop. A write-only secret
 * field is intentionally blank even when stored, so applying placeholder via the
 * inner `<input>` communicates configured/env state without faking masked dots.
 */
function SecretFieldWithPlaceholder({
  SecretField,
  text,
  placeholder,
  fieldProps,
}: SecretFieldWithPlaceholderProps): React.ReactElement {
  const wrap = React.useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    const input = wrap.current?.querySelector<HTMLInputElement>('input')
    if (input !== null && input !== undefined) {
      input.placeholder = text === '' ? placeholder : ''
    }
  }, [placeholder, text])
  return (
    <div ref={wrap} className="anysearch-secret-wrap">
      {React.createElement(SecretField, fieldProps)}
    </div>
  )
}

function noticeOf(loaded: boolean, phase: Phase, failure: string, t: (key: string) => string): string {
  if (loaded && phase === 'saved') return t('saved')
  if (loaded && phase === 'cleared') return t('cleared')
  return phase === 'failed' ? failure : ''
}

export interface ApiKeyCardComponentProps extends CardProps {
  primitives: Primitives | undefined
}

/**
 * Managed API key configuration card shared by Settings, Plugins row config,
 * and Bundle config pages.
 *
 * Features:
 * - Client-side hygiene validation (Bearer prefix, KEY=VALUE lines, quotes, placeholders, spaces)
 * - Live sync via Host `credentials/reference-updated` events
 * - Automatic `apiKeyEnv` tracking via `configForms` (no stale hardcoded default)
 * - Automatic runtime-status refresh after Save/Clear (paired with Host 0-second cooldown reset)
 */
export function ApiKeyCard(props: ApiKeyCardComponentProps): React.ReactElement | string | null {
  const { t, primitives } = props
  const fieldId = React.useId()
  const forms = useDynamicConfigForms(props.getConfigForms, props.subscribeConfigForms)
  const ref = useEffectiveApiKeyRef(props.fixedRef, props.form, forms)

  const [draft, setDraft] = React.useState<Draft>({ ref, text: '' })
  const [credential, setCredential] = React.useState<{
    loaded: boolean
    configured: boolean
    writable: boolean
    error: string
    source?: string | undefined
  }>({ loaded: false, configured: false, writable: true, error: '', source: undefined })
  const [phase, setPhase] = React.useState<Phase>('idle')
  const [failure, setFailure] = React.useState('')
  const [confirming, setConfirming] = React.useState(false)

  const alive = React.useRef(true)
  const inForce = React.useRef(ref)
  const readToken = React.useRef(0)

  const showInlineRuntime = props.view === 'page' && props.hideRuntimeCard !== true
  const statusCtrl = useRuntimeStatus({
    loadStatus: props.loadStatus,
    verifyConnection: props.verifyConnection,
    isStatusReady: props.isStatusReady,
    isVerifyReady: props.isVerifyReady,
    subscribeStatusRemote: props.subscribeStatusRemote,
    enabled: showInlineRuntime,
  })

  React.useEffect(() => {
    inForce.current = ref
    setCredential({ loaded: false, configured: false, writable: true, error: '', source: undefined })
    setPhase('idle')
    setFailure('')
    setConfirming(false)
  }, [ref])

  React.useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const load = React.useCallback(
    async (stillWanted: () => boolean) => {
      const token = ++readToken.current
      try {
        const next = await props.describe(ref)
        if (!alive.current || !stillWanted() || token !== readToken.current) return
        setCredential({
          loaded: true,
          configured: next.configured,
          writable: next.writable,
          error: '',
          source: next.source,
        })
      } catch (error) {
        if (!alive.current || !stillWanted() || token !== readToken.current) return
        const missingSeam = error instanceof CredentialsUnavailableError
        setCredential({
          loaded: false,
          configured: false,
          writable: true,
          error: missingSeam ? t('unavailable') : messageOf(error),
          source: undefined,
        })
      }
    },
    [props.describe, ref, t],
  )

  // Initial / reference-change load (StrictMode-safe with local cancellation flag).
  React.useEffect(() => {
    if (props.view !== 'page') return
    let cancelled = false
    void load(() => !cancelled)
    return () => {
      cancelled = true
    }
  }, [load, props.view])

  // Live cross-surface sync when the Host emits `credentials/reference-updated`.
  React.useEffect(() => {
    if (props.view !== 'page' || props.subscribeCredentialChanges === undefined) return
    return props.subscribeCredentialChanges((changedRef: string) => {
      if (changedRef !== inForce.current) return
      void load(() => inForce.current === ref)
      if (showInlineRuntime) {
        void statusCtrl.refresh()
      }
      props.onCredentialMutated?.()
    })
  }, [load, props.onCredentialMutated, props.subscribeCredentialChanges, props.view, ref, showInlineRuntime, statusCtrl.refresh])

  const failureCopy = React.useCallback(
    (error: unknown, kind: 'save' | 'clear'): string => {
      if (error instanceof CredentialsUnavailableError) return t('unavailable')
      const message = messageOf(error)
      return kind === 'clear' ? `${t('clearFailed')}${message}` : message
    },
    [t],
  )

  const settle = React.useCallback(
    async (run: () => Promise<void>, kind: 'save' | 'clear') => {
      setPhase(kind === 'save' ? 'saving' : 'clearing')
      setFailure('')
      try {
        await run()
        if (!alive.current || inForce.current !== ref) return
        setDraft({ ref, text: '' })
        setConfirming(false)
        setPhase(kind === 'save' ? 'saved' : 'cleared')
        await load(() => inForce.current === ref)
        if (showInlineRuntime) {
          void statusCtrl.refresh()
        }
        props.onCredentialMutated?.()
      } catch (error) {
        if (!alive.current || inForce.current !== ref) return
        setPhase('failed')
        setFailure(failureCopy(error, kind))
      }
    },
    [failureCopy, load, props.onCredentialMutated, ref, showInlineRuntime, statusCtrl.refresh],
  )

  if (props.view === 'summary') return t('summary')

  if (primitives === undefined) {
    return (
      <p role="status" style={{ margin: '0', fontSize: '13px', lineHeight: '20px' }}>
        {t('uiUnavailable')}
      </p>
    )
  }

  const SettingsSecretField = primitives.SettingsSecretField
  const Button = primitives.Button

  const staged = draft.ref === ref ? draft.text : ''
  const validationErrorKey = validateApiKeyDraft(staged, ref)
  const busy = phase === 'saving' || phase === 'clearing'
  const ambient = credential.loaded && credential.configured && !isManagedSource(credential.source)

  const stateLabel = credential.configured
    ? (ambient ? t('keyEnv') : t('keySet'))
    : t('keyUnset')
  const keyHint = ambient
    ? t('apiKeyEnvHint', { source: sourceLabel(credential.source, t), ref })
    : credential.configured
      ? t('apiKeyHint', { ref })
      : t('apiKeyHintUnset', { ref })
  const keyPlaceholder = ambient
    ? t('apiKeyPlaceholderEnv')
    : credential.configured
      ? t('apiKeyPlaceholderConfigured')
      : t('apiKeyPlaceholderMissing')

  const dirty = staged.trim().length > 0
  const blocked = !dirty || validationErrorKey !== undefined || busy
  const showForm = credential.loaded || credential.error !== ''

  const notice = phase === 'cleared' && ambient
    ? t('clearedAmbient', { source: sourceLabel(credential.source, t) })
    : noticeOf(credential.loaded, phase, failure, t)

  const canClear = credential.configured && credential.writable && !ambient

  const showUpdateBanner = props.view === 'page' && props.hideUpdateBanner !== true

  return (
    <div className="anysearch-page">
      {showUpdateBanner && (
        <PluginUpdateBanner
          t={t}
          primitives={primitives}
          checkPluginUpdate={props.checkPluginUpdate}
          applyPluginUpdate={props.applyPluginUpdate}
          subscribePluginManager={props.subscribePluginManager}
        />
      )}

      <section className="anysearch-card">
        <div className="anysearch-card-head">
          <div className="anysearch-card-text">
            <h4 className="anysearch-card-title">{t('credentialGroup')}</h4>
            <p className="anysearch-hint">{t('summary')}</p>
          </div>
        </div>

        <div className="anysearch-card-body">
          {!credential.loaded && (
            <p
              role="status"
              className={credential.error === '' ? 'anysearch-note' : 'anysearch-error'}
            >
              {credential.error === '' ? t('loading') : `${t('loadFailed')} ${credential.error}`}
            </p>
          )}

          {showForm && (
            <SecretFieldWithPlaceholder
              SecretField={SettingsSecretField}
              text={staged}
              placeholder={keyPlaceholder}
              fieldProps={{
                id: fieldId,
                label: t('apiKey'),
                hint: keyHint,
                disabled: !credential.writable || busy,
                text: staged,
                configured: credential.configured,
                stateLabel,
                onEdit: (text: string) => {
                  setDraft({ ref, text })
                  if (!busy) {
                    setPhase('idle')
                    setFailure('')
                  }
                },
              }}
            />
          )}

          {showForm && validationErrorKey !== undefined && (
            <p role="alert" className="anysearch-error">
              {t(validationErrorKey)}
            </p>
          )}

          {showForm && !credential.writable && (
            <p role="status" className="anysearch-note">
              {t('readOnly')}
            </p>
          )}

          {showForm && (
            <div className="anysearch-actions-row">
              <div className="anysearch-actions">
                {React.createElement(
                  Button,
                  {
                    key: 'save',
                    variant: 'primary',
                    size: 'sm',
                    disabled: blocked,
                    onClick: () => {
                      if (blocked) return
                      void settle(() => props.setKey(ref, staged.trim()), 'save')
                    },
                  },
                  busy ? t('saving') : t('save'),
                )}

                {canClear && (
                  confirming ? (
                    <React.Fragment>
                      <button
                        type="button"
                        className="anysearch-text-button"
                        data-tone="error"
                        disabled={busy}
                        onClick={() => {
                          void settle(() => props.clearKey(ref), 'clear')
                        }}
                      >
                        {t('clearConfirm')}
                      </button>
                      <button
                        type="button"
                        className="anysearch-text-button"
                        disabled={busy}
                        onClick={() => {
                          setConfirming(false)
                        }}
                      >
                        {t('clearCancel')}
                      </button>
                    </React.Fragment>
                  ) : (
                    <button
                      type="button"
                      className="anysearch-text-button"
                      disabled={busy}
                      onClick={() => {
                        setConfirming(true)
                        setPhase('idle')
                        setFailure('')
                      }}
                    >
                      {t('clear')}
                    </button>
                  )
                )}
              </div>

              <p className="anysearch-note anysearch-key-help">
                {`${t('apiKeyGetHint')} `}
                <a
                  className="anysearch-link"
                  href={API_KEYS_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {t('apiKeyGet')}
                </a>
              </p>
            </div>
          )}

          {notice !== '' && (
            <p
              role="status"
              className={
                phase === 'failed'
                  ? 'anysearch-error'
                  : phase === 'saved'
                    ? 'anysearch-success'
                    : 'anysearch-note'
              }
            >
              {notice}
            </p>
          )}
        </div>
      </section>

      {showInlineRuntime && statusCtrl.available && (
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
    </div>
  )
}
