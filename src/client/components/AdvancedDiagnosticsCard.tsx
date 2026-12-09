import { React } from '../react-runtime'

import { DEFAULT_BASE_URL, DEFAULT_MAX_RENDERED_CHARS } from '../constants'
import {
  copyToClipboard,
  fieldOf,
  formatDiagnosticsText,
  pluginEntryOf,
  sourceLabel,
  webEntryOf,
  webSourceOf,
} from '../helpers'
import { useConfigEntrySnapshot } from '../hooks'
import type {
  ConfigFormOp,
  ConfigFormsService,
  CredentialState,
  Primitives,
  StatusSnapshot,
  TranslateFn,
} from '../types'
import { validateBaseUrlDraft, validateMaxCharsDraft } from '../validators'

export interface AdvancedDiagnosticsCardProps {
  t: TranslateFn
  primitives: Primitives | undefined
  forms: ConfigFormsService | undefined
  credentialRef: string
  credential: CredentialState
  snapshot?: StatusSnapshot | undefined
}

/**
 * Collapsible Advanced Settings (`baseURL`, `maxRenderedContentChars`) and
 * one-click Copy Diagnostics panel. Keeps power-user controls and internal
 * troubleshooting codes out of the main visual path while staying one click away.
 */
export function AdvancedDiagnosticsCard({
  t,
  primitives,
  forms,
  credentialRef,
  credential,
  snapshot,
}: AdvancedDiagnosticsCardProps): React.ReactElement {
  const baseUrlId = React.useId()
  const maxCharsId = React.useId()

  const { entryId: pluginEntry, snapshot: pluginSnap } = useConfigEntrySnapshot(
    forms,
    pluginEntryOf,
    forms !== undefined,
  )
  const { snapshot: webSnap } = useConfigEntrySnapshot(
    forms,
    webEntryOf,
    forms !== undefined,
  )

  const liveBaseUrl = fieldOf(pluginSnap.value, 'baseURL') || DEFAULT_BASE_URL
  const rawMaxChars = pluginSnap.value?.maxRenderedContentChars
  const liveMaxChars = typeof rawMaxChars === 'number' && Number.isSafeInteger(rawMaxChars)
    ? rawMaxChars
    : DEFAULT_MAX_RENDERED_CHARS

  const userBaseUrl = fieldOf(pluginSnap.user, 'baseURL')
  const userMaxChars = pluginSnap.user?.maxRenderedContentChars

  const [baseUrlDraft, setBaseUrlDraft] = React.useState<string | null>(null)
  const [maxCharsDraft, setMaxCharsDraft] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [saveMessage, setSaveMessage] = React.useState('')
  const [saveError, setSaveError] = React.useState('')
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle')

  const displayedBaseUrl = baseUrlDraft ?? (userBaseUrl || liveBaseUrl)
  const displayedMaxChars = maxCharsDraft ?? String(userMaxChars ?? liveMaxChars)

  const baseUrlError = validateBaseUrlDraft(displayedBaseUrl)
  const maxCharsError = validateMaxCharsDraft(displayedMaxChars)
  const isDirty = baseUrlDraft !== null || maxCharsDraft !== null
  const formReady = forms !== undefined && pluginEntry !== undefined && pluginSnap.status !== 'absent'
  const readOnly = pluginSnap.writable === false
  const hasOverrides = userBaseUrl !== '' || userMaxChars !== undefined

  async function saveAdvanced(): Promise<void> {
    if (forms === undefined || pluginEntry === undefined || baseUrlError !== undefined || maxCharsError !== undefined) {
      return
    }
    const ops: ConfigFormOp[] = []
    if (baseUrlDraft !== null) {
      const trimmed = baseUrlDraft.trim()
      ops.push(
        trimmed === '' || trimmed === DEFAULT_BASE_URL
          ? { op: 'unset', path: ['baseURL'] }
          : { op: 'set', path: ['baseURL'], value: trimmed },
      )
    }
    if (maxCharsDraft !== null) {
      const trimmed = maxCharsDraft.trim()
      const parsed = trimmed === '' ? DEFAULT_MAX_RENDERED_CHARS : Number(trimmed)
      ops.push(
        trimmed === '' || parsed === DEFAULT_MAX_RENDERED_CHARS
          ? { op: 'unset', path: ['maxRenderedContentChars'] }
          : { op: 'set', path: ['maxRenderedContentChars'], value: parsed },
      )
    }
    if (ops.length === 0) return

    setSaving(true)
    setSaveMessage('')
    setSaveError('')
    try {
      const accepted = await forms.get(pluginEntry).mutate(ops)
      if (!accepted) {
        setSaveError(t('advancedSaveFailed'))
      } else {
        setBaseUrlDraft(null)
        setMaxCharsDraft(null)
        setSaveMessage(t('advancedSaved'))
      }
    } catch {
      setSaveError(t('advancedSaveFailed'))
    } finally {
      setSaving(false)
    }
  }

  async function resetAdvanced(): Promise<void> {
    if (forms === undefined || pluginEntry === undefined) return
    setSaving(true)
    setSaveMessage('')
    setSaveError('')
    try {
      const accepted = await forms.get(pluginEntry).mutate([
        { op: 'unset', path: ['baseURL'] },
        { op: 'unset', path: ['maxRenderedContentChars'] },
      ])
      if (!accepted) {
        setSaveError(t('advancedSaveFailed'))
      } else {
        setBaseUrlDraft(null)
        setMaxCharsDraft(null)
        setSaveMessage(t('advancedSaved'))
      }
    } catch {
      setSaveError(t('advancedSaveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const webRouting = webSnap.status !== 'absent' && webSnap.status !== 'loading'
    ? webSourceOf(webSnap)
    : undefined

  const diagnosticsText = formatDiagnosticsText({
    ref: credentialRef,
    credentialConfigured: credential.configured,
    credentialSource: credential.source,
    baseURL: liveBaseUrl,
    maxRenderedContentChars: liveMaxChars,
    webSearchProvider: webRouting?.search,
    webFetchProvider: webRouting?.fetch,
    snapshot,
  })

  async function handleCopy(): Promise<void> {
    const ok = await copyToClipboard(diagnosticsText, primitives)
    setCopyState(ok ? 'copied' : 'failed')
  }

  const Button = primitives?.Button

  return (
    <details className="anysearch-details">
      <summary className="anysearch-details-summary">{t('advancedTitle')}</summary>
      <div className="anysearch-details-body">
        <div className="anysearch-card-body">
          <h4 className="anysearch-card-title">{t('advancedSettingsTitle')}</h4>
          {!formReady ? (
            <p className="anysearch-note">{t('advancedUnavailable')}</p>
          ) : (
            <React.Fragment>
              <div className="anysearch-field">
                <label className="anysearch-field-label" htmlFor={baseUrlId}>
                  {t('advancedBaseUrl')}
                </label>
                <input
                  id={baseUrlId}
                  type="url"
                  className="anysearch-input"
                  placeholder={DEFAULT_BASE_URL}
                  value={displayedBaseUrl}
                  disabled={readOnly || saving}
                  onChange={(event) => {
                    setBaseUrlDraft(event.target.value)
                    setSaveMessage('')
                    setSaveError('')
                  }}
                />
                <p className="anysearch-note">{t('advancedBaseUrlHint')}</p>
                {baseUrlError !== undefined && (
                  <p role="alert" className="anysearch-error">{t(baseUrlError)}</p>
                )}
              </div>

              <div className="anysearch-field">
                <label className="anysearch-field-label" htmlFor={maxCharsId}>
                  {t('advancedMaxChars')}
                </label>
                <input
                  id={maxCharsId}
                  type="text"
                  inputMode="numeric"
                  className="anysearch-input"
                  placeholder={String(DEFAULT_MAX_RENDERED_CHARS)}
                  value={displayedMaxChars}
                  disabled={readOnly || saving}
                  onChange={(event) => {
                    setMaxCharsDraft(event.target.value)
                    setSaveMessage('')
                    setSaveError('')
                  }}
                />
                <p className="anysearch-note">{t('advancedMaxCharsHint')}</p>
                {maxCharsError !== undefined && (
                  <p role="alert" className="anysearch-error">{t(maxCharsError)}</p>
                )}
              </div>

              {readOnly ? (
                <p className="anysearch-note">{t('advancedReadOnly')}</p>
              ) : (
                <div className="anysearch-actions">
                  {Button !== undefined ? (
                    React.createElement(
                      Button,
                      {
                        key: 'save-advanced',
                        variant: 'primary',
                        size: 'sm',
                        disabled: !isDirty || baseUrlError !== undefined || maxCharsError !== undefined || saving,
                        onClick: () => {
                          void saveAdvanced()
                        },
                      },
                      saving ? t('saving') : t('advancedSave'),
                    )
                  ) : (
                    <button
                      type="button"
                      className="anysearch-text-button"
                      disabled={!isDirty || baseUrlError !== undefined || maxCharsError !== undefined || saving}
                      onClick={() => {
                        void saveAdvanced()
                      }}
                    >
                      {saving ? t('saving') : t('advancedSave')}
                    </button>
                  )}

                  {hasOverrides && (
                    <button
                      type="button"
                      className="anysearch-text-button"
                      disabled={saving}
                      onClick={() => {
                        void resetAdvanced()
                      }}
                    >
                      {t('advancedReset')}
                    </button>
                  )}
                </div>
              )}

              {saveMessage !== '' && <p role="status" className="anysearch-success">{saveMessage}</p>}
              {saveError !== '' && <p role="alert" className="anysearch-error">{saveError}</p>}
            </React.Fragment>
          )}
        </div>

        <div className="anysearch-card-body">
          <div className="anysearch-status-head">
            <h4 className="anysearch-card-title">{t('diagnosticsTitle')}</h4>
            <div className="anysearch-status-action">
              {Button !== undefined ? (
                React.createElement(
                  Button,
                  {
                    key: 'copy-diagnostics',
                    variant: 'outline',
                    size: 'sm',
                    onClick: () => {
                      void handleCopy()
                    },
                  },
                  copyState === 'copied' ? t('diagnosticsCopied') : t('diagnosticsCopy'),
                )
              ) : (
                <button
                  type="button"
                  className="anysearch-text-button"
                  onClick={() => {
                    void handleCopy()
                  }}
                >
                  {copyState === 'copied' ? t('diagnosticsCopied') : t('diagnosticsCopy')}
                </button>
              )}
            </div>
          </div>

          <dl className="anysearch-facts">
            <div>
              <dt>{t('diagnosticsRef')}</dt>
              <dd>{credentialRef}</dd>
            </div>
            <div>
              <dt>{t('diagnosticsSource')}</dt>
              <dd>
                {credential.configured
                  ? (sourceLabel(credential.source, t) || t('sourceFile'))
                  : t('keyUnset')}
              </dd>
            </div>
            <div>
              <dt>{t('diagnosticsBaseUrl')}</dt>
              <dd>{liveBaseUrl}</dd>
            </div>
          </dl>

          <pre className="anysearch-diag-pre">{diagnosticsText}</pre>

          {copyState === 'failed' && (
            <p role="status" className="anysearch-error">{t('diagnosticsCopyFailed')}</p>
          )}

          <p className="anysearch-note">{t('diagnosticsNote')}</p>
          <p className="anysearch-note">{t('diagnosticsErrorHint')}</p>
        </div>
      </div>
    </details>
  )
}
