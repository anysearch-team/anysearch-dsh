import { React } from '../react-runtime'

import { UPDATE_COMMAND } from '../constants'
import { copyToClipboard } from '../helpers'
import { usePluginUpdate } from '../hooks'
import type {
  PluginUpdateApplyResult,
  PluginUpdateInfo,
  Primitives,
  TranslateFn,
} from '../types'

export interface PluginUpdateBannerProps {
  t: TranslateFn
  primitives: Primitives | undefined
  checkPluginUpdate?: ((force?: boolean) => Promise<PluginUpdateInfo>) | undefined
  applyPluginUpdate?: ((targetVersion: string, registry?: unknown) => Promise<PluginUpdateApplyResult>) | undefined
  subscribePluginManager?: ((listener: () => void) => () => void) | undefined
  enabled?: boolean | undefined
}

/**
 * Compact in-card notification banner shown only when a newer stable
 * `@anysearch/anysearch-dsh` release is detected (or immediately after an
 * update completes and awaits a DSH restart).
 */
export function PluginUpdateBanner(props: PluginUpdateBannerProps): React.ReactElement | null {
  const {
    t,
    primitives,
    checkPluginUpdate,
    applyPluginUpdate,
    subscribePluginManager,
    enabled = true,
  } = props

  const ctrl = usePluginUpdate({
    checkPluginUpdate,
    applyPluginUpdate,
    subscribePluginManager,
    enabled,
  })
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle')

  const handleCopyCommand = React.useCallback(async () => {
    const ok = await copyToClipboard(UPDATE_COMMAND, primitives)
    setCopyState(ok ? 'copied' : 'failed')
  }, [primitives])

  if (ctrl.phase === 'updated') {
    return (
      <div
        className="anysearch-update-banner"
        data-state="updated"
        role="status"
        aria-label={t('updateBannerLabel')}
      >
        <div className="anysearch-update-head">
          <div className="anysearch-update-text">
            <p className="anysearch-update-title">
              {t('updateSucceededRestart', { version: ctrl.updatedVersion })}
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (ctrl.info?.status !== 'available') {
    return null
  }

  const { latestVersion, currentVersion, canAutoUpdate } = ctrl.info
  const Button = primitives?.Button
  const supportsAutoUpdate = canAutoUpdate && applyPluginUpdate !== undefined
  const isBusy = ctrl.phase === 'updating'
  const copyLabel = copyState === 'copied' ? t('updateCommandCopied') : t('updateCopyCommand')

  const renderPrimaryButton = (
    label: string,
    onClick: (event?: { detail?: number }) => void,
    disabled = false,
  ): React.ReactElement => (
    Button !== undefined
      ? React.createElement(
          Button,
          {
            key: label,
            variant: 'primary',
            size: 'sm',
            disabled,
            onClick,
          },
          label,
        )
      : (
        <button
          type="button"
          className="anysearch-text-button"
          disabled={disabled}
          onClick={onClick}
        >
          {label}
        </button>
      )
  )

  const renderCopyButton = (asTextAction: boolean): React.ReactElement => (
    !asTextAction && Button !== undefined
      ? React.createElement(
          Button,
          {
            key: 'copy-update-cmd',
            variant: 'outline',
            size: 'sm',
            onClick: () => {
              void handleCopyCommand()
            },
          },
          copyLabel,
        )
      : (
        <button
          type="button"
          className="anysearch-text-button"
          onClick={() => {
            void handleCopyCommand()
          }}
        >
          {copyLabel}
        </button>
      )
  )

  const inConfirmOrUpdating = supportsAutoUpdate && (ctrl.phase === 'confirming' || ctrl.phase === 'updating')

  return (
    <div
      className="anysearch-update-banner"
      data-state={ctrl.phase === 'failed' ? 'error' : 'available'}
      role="status"
      aria-label={t('updateBannerLabel')}
    >
      <div className="anysearch-update-head">
        <div className="anysearch-update-text">
          <p className="anysearch-update-title">
            {t('updateAvailableTitle', { version: latestVersion })}
          </p>
          <p className="anysearch-note">
            {t('updateAvailableHint', { current: currentVersion })}
          </p>
        </div>

        <div className="anysearch-update-actions">
          {supportsAutoUpdate ? (
            ctrl.phase === 'failed' ? (
              <React.Fragment>
                {renderPrimaryButton(t('updateRetry'), (event) => {
                  if (event?.detail !== undefined && event.detail >= 2) return
                  void ctrl.confirmUpdate()
                }, isBusy)}
                {renderCopyButton(true)}
              </React.Fragment>
            ) : (
              <React.Fragment>
                {/* Keep the trigger button disabled in place during confirming/updating so a native dblclick never hits the confirm control. */}
                {renderPrimaryButton(
                  t('updateAction'),
                  () => {
                    ctrl.requestConfirm()
                  },
                  inConfirmOrUpdating,
                )}
                {renderCopyButton(true)}
              </React.Fragment>
            )
          ) : (
            renderCopyButton(false)
          )}
        </div>
      </div>

      {inConfirmOrUpdating && (
        <div className="anysearch-update-confirm-row" role="group" aria-label={t('updateBannerLabel')}>
          {renderPrimaryButton(
            isBusy ? t('updating') : t('updateConfirm', { version: latestVersion }),
            (event) => {
              if (event?.detail !== undefined && event.detail >= 2) return
              void ctrl.confirmUpdate()
            },
            isBusy,
          )}
          <button
            type="button"
            className="anysearch-text-button"
            disabled={isBusy}
            onClick={ctrl.cancelConfirm}
          >
            {t('updateCancel')}
          </button>
        </div>
      )}

      {(!supportsAutoUpdate || ctrl.phase === 'failed') && (
        <code className="anysearch-update-cmd">{UPDATE_COMMAND}</code>
      )}

      {ctrl.phase === 'failed' && ctrl.error !== '' && (
        <p role="alert" className="anysearch-error">
          {`${t('updateFailedPrefix')}${ctrl.error}`}
        </p>
      )}

      {copyState === 'failed' && (
        <p role="status" className="anysearch-error">
          {t('diagnosticsCopyFailed')}
        </p>
      )}
    </div>
  )
}
