import { React } from '../react-runtime'

import { API_KEYS_URL } from '../constants'
import { classifyRuntimeStatus, formatCheckedAt } from '../helpers'
import type { Primitives, StatusView, TranslateFn, VerifyResult, VerifyView } from '../types'

export interface RuntimeStatusCardProps {
  t: TranslateFn
  primitives: Primitives | undefined
  runtime: StatusView
  verify: VerifyView
  remainingSeconds: number
  onRefresh: () => void
  onVerify?: (() => void) | undefined
}

function formatVerifyMessage(result: VerifyResult, t: TranslateFn): string {
  if (result.ok) {
    const key = result.authentication === 'credential' ? 'verifyOkCredential' : 'verifyOkAnonymous'
    return t(key, {
      latencyMs: String(result.latencyMs),
      domains: String(result.domainCount ?? 0),
    })
  }
  if (result.httpStatus === 401 || result.httpStatus === 403) {
    return `${t('verifyFailedPrefix')}${t('verifyFailedAuth', { status: String(result.httpStatus) })}`
  }
  if (result.httpStatus === 402) {
    return `${t('verifyFailedPrefix')}${t('verifyFailedQuota')}`
  }
  const detail = result.httpStatus !== undefined
    ? `HTTP ${result.httpStatus}${result.errorCode ? ` (${result.errorCode})` : ''}`
    : (result.message ?? 'unknown error')
  return `${t('verifyFailedPrefix')}${t('verifyFailedNetwork', { detail })}`
}

/**
 * Runtime health & connectivity card with local cooldown countdown,
 * explicit Test Connection trigger, and actionable quota CTA.
 */
export function RuntimeStatusCard(props: RuntimeStatusCardProps): React.ReactElement {
  const { t, primitives, runtime, verify, remainingSeconds, onRefresh, onVerify } = props
  const Button = primitives?.Button
  const StateDot = primitives?.StateDot
  const snapshot = runtime.value
  const classified = classifyRuntimeStatus(snapshot, t)

  const runtimeLabel = classified.state === 'quota'
    ? (classified.isAnonymousQuota ? t('statusQuotaAnonymous') : t('statusQuotaCredential'))
    : classified.state === 'cooldown'
      ? (remainingSeconds > 0
          ? t('statusCoolingCountdown', { seconds: String(remainingSeconds) })
          : t('statusCooling'))
      : classified.state === 'retry'
        ? t('statusRetry')
        : classified.state === 'ok'
          ? t('statusAvailable')
          : t('statusUnavailable')

  const checkedText = snapshot !== undefined
    ? formatCheckedAt(snapshot.checkedAt, primitives, t)
    : undefined

  // DSH `StateDot` uses `state: 'done' | 'warning' | 'error' | 'ongoing' | 'idle'`.
  const dotElement = StateDot !== undefined
    ? React.createElement(StateDot, {
        state: classified.state === 'ok'
          ? 'done'
          : classified.state === 'error'
            ? 'error'
            : 'warning',
        'data-state': classified.state,
      })
    : <span className="anysearch-status-dot" data-state={classified.state} />

  return (
    <section className="anysearch-card" aria-label={t('statusTitle')}>
      <div className="anysearch-status-head">
        <h3 className="anysearch-status-title">{t('statusTitle')}</h3>
        <div className="anysearch-status-action">
          {onVerify !== undefined && (
            Button !== undefined
              ? React.createElement(
                  Button,
                  {
                    key: 'verify',
                    variant: 'outline',
                    size: 'sm',
                    disabled: verify.running,
                    onClick: onVerify,
                  },
                  verify.running ? t('verifyRunning') : t('verifyAction'),
                )
              : (
                <button
                  type="button"
                  className="anysearch-text-button"
                  disabled={verify.running}
                  onClick={onVerify}
                >
                  {verify.running ? t('verifyRunning') : t('verifyAction')}
                </button>
              )
          )}
          {Button !== undefined
            ? React.createElement(
                Button,
                {
                  key: 'refresh',
                  variant: 'ghost',
                  size: 'sm',
                  disabled: runtime.loading,
                  onClick: onRefresh,
                },
                runtime.loading ? t('statusLoading') : t('statusRefresh'),
              )
            : (
              <button
                type="button"
                className="anysearch-text-button"
                disabled={runtime.loading}
                onClick={onRefresh}
              >
                {runtime.loading ? t('statusLoading') : t('statusRefresh')}
              </button>
            )}
        </div>
      </div>

      <div className="anysearch-card-body">
        {runtime.error !== '' ? (
          <p role="alert" className="anysearch-error">
            {`${t('statusFailed')}${runtime.error}`}
          </p>
        ) : runtime.loaded && snapshot !== undefined ? (
          <div className="anysearch-page">
            <div className="anysearch-status-row">
              {dotElement}
              <span className="anysearch-status-label">{runtimeLabel}</span>
              {checkedText !== undefined && (
                <span className="anysearch-note">{checkedText}</span>
              )}
            </div>

            {verify.error !== '' && (
              <p role="alert" className="anysearch-error">
                {`${t('verifyFailedPrefix')}${verify.error}`}
              </p>
            )}

            {verify.result !== undefined && (
              <p
                role="status"
                className={verify.result.ok ? 'anysearch-success' : 'anysearch-error'}
              >
                {formatVerifyMessage(verify.result, t)}
              </p>
            )}

            <p className="anysearch-note">{classified.failureLine}</p>

            {classified.isAnonymousQuota ? (
              <div className="anysearch-cta-banner" role="status">
                <p className="anysearch-note">{classified.quotaHint}</p>
                <a
                  className="anysearch-cta-link"
                  href={API_KEYS_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {t('apiKeySignupCta')}
                </a>
              </div>
            ) : classified.quotaHint !== undefined ? (
              <p className="anysearch-note">{classified.quotaHint}</p>
            ) : null}

            {snapshot.unavailableReason !== undefined && (
              <p className="anysearch-note">
                {`${t('statusReason')}${snapshot.unavailableReason}`}
              </p>
            )}

            <p className="anysearch-note">{t('statusHint')}</p>
          </div>
        ) : (
          <p className="anysearch-note">{t('statusLoading')}</p>
        )}
      </div>
    </section>
  )
}
