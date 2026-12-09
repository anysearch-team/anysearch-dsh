import { React } from '../react-runtime'

import { PROVIDER_PRESETS } from '../constants'
import {
  availableOfficialPresets,
  fieldOf,
  isAnySearchSubject,
  webEntryOf,
  webSourceOf,
} from '../helpers'
import { useConfigEntrySnapshot } from '../hooks'
import type {
  ConfigFormOp,
  ConfigFormsService,
  DetailSubjectProps,
  Primitives,
  ProviderPresetId,
  TranslateFn,
} from '../types'

export interface WebSourceCardProps extends DetailSubjectProps {
  forms: ConfigFormsService
  t: TranslateFn
  primitives: Primitives | undefined
}

const PRESET_MAP = {
  anysearch: PROVIDER_PRESETS.anysearch,
  'deepseek-official': PROVIDER_PRESETS.deepseekOfficial,
  'deepseek-search-api': PROVIDER_PRESETS.deepseekSearchApi,
} as const

/**
 * Native `web_search` / `web_fetch` routing card.
 *
 * Replaces the previous blind "restore deepseek-search-api" toggle with a
 * deployment-aware preset switcher that defaults official restoration to
 * `deepseek-official` + `http` (DSH's real out-of-the-box default) while also
 * offering `deepseek-search-api` when `web-deepseek-api` is served.
 */
export function WebSourceCard({ subject, forms, t, primitives }: WebSourceCardProps): React.ReactElement | null {
  const active = isAnySearchSubject(subject)
  const { snapshot } = useConfigEntrySnapshot(forms, webEntryOf, active)
  const [busy, setBusy] = React.useState(false)
  const [failure, setFailure] = React.useState('')

  if (!active) return null

  if (snapshot.status === 'absent') {
    return (
      <p role="status" className="anysearch-status-note">
        {t('webSourceUnavailable')}
      </p>
    )
  }

  if (snapshot.status === 'loading') {
    return (
      <p role="status" className="anysearch-status-note">
        {t('webSourceLoading')}
      </p>
    )
  }

  const Button = primitives?.Button
  const source = webSourceOf(snapshot)
  const readOnly = snapshot.writable === false
  const presets = availableOfficialPresets(forms)
  const composed = {
    searchProvider: fieldOf(snapshot.base, 'searchProvider'),
    fetchProvider: fieldOf(snapshot.base, 'fetchProvider'),
  }

  function opsForPreset(presetId: ProviderPresetId): ConfigFormOp[] {
    const target = PRESET_MAP[presetId]
    const ops: ConfigFormOp[] = []
    for (const field of ['searchProvider', 'fetchProvider'] as const) {
      const value: string = target[field]
      ops.push(
        value === composed[field] && composed[field] !== ''
          ? { op: 'unset', path: [field] }
          : { op: 'set', path: [field], value },
      )
    }
    return ops
  }

  async function applyPreset(presetId: ProviderPresetId): Promise<void> {
    const entry = webEntryOf(forms)
    if (entry === undefined) return
    setBusy(true)
    setFailure('')
    try {
      const accepted = await forms.get(entry).mutate(opsForPreset(presetId))
      if (!accepted) setFailure(t('webSourceRefused'))
    } catch {
      setFailure(t('webSourceRefused'))
    } finally {
      setBusy(false)
    }
  }

  const quickTarget: ProviderPresetId = source.pointing
    ? (presets.includes('deepseek-official') ? 'deepseek-official' : 'deepseek-search-api')
    : 'anysearch'

  const leadCopy = source.pointing
    ? t('webSourceLeadAnysearch')
    : source.activePreset === 'deepseek-official' || source.activePreset === 'deepseek-search-api'
      ? t('webSourceLeadOfficial')
      : t('webSourceLeadCustom', {
          search: source.search || t('webSourceNone'),
          fetch: source.fetch || t('webSourceNone'),
        })

  const presetMeta = (id: ProviderPresetId): { name: string; desc: string } => {
    switch (id) {
      case 'anysearch':
        return { name: t('webSourcePresetAnysearch'), desc: t('webSourcePresetAnysearchDesc') }
      case 'deepseek-official':
        return { name: t('webSourcePresetOfficial'), desc: t('webSourcePresetOfficialDesc') }
      case 'deepseek-search-api':
        return { name: t('webSourcePresetSearchApi'), desc: t('webSourcePresetSearchApiDesc') }
    }
  }

  return (
    <section className="anysearch-card" aria-label={t('webSourceTitle')}>
      <div className="anysearch-status-head">
        <h3 className="anysearch-status-title">{t('webSourceTitle')}</h3>
        {Button !== undefined && !readOnly && (
          <div className="anysearch-status-action">
            {React.createElement(
              Button,
              {
                key: 'quick-switch',
                variant: 'outline',
                size: 'sm',
                disabled: busy,
                onClick: () => {
                  void applyPreset(quickTarget)
                },
              },
              busy
                ? t('webSourceBusy')
                : source.pointing
                  ? t('webSourceRestore')
                  : t('webSourceSwitch'),
            )}
          </div>
        )}
      </div>

      <div className="anysearch-card-body">
        <p className="anysearch-lead">{leadCopy}</p>

        {!readOnly && (
          <div className="anysearch-presets-wrap">
            <div
              className="anysearch-presets"
              role="radiogroup"
              aria-label={t('webSourceModeLabel')}
            >
              {presets.map((presetId) => {
                const info = presetMeta(presetId)
                const selected = source.activePreset === presetId
                return (
                  <button
                    key={presetId}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className="anysearch-preset-btn"
                    data-preset={presetId}
                    data-active={selected ? 'true' : 'false'}
                    disabled={busy}
                    onClick={() => {
                      if (selected || busy) return
                      void applyPreset(presetId)
                    }}
                  >
                    <span className="anysearch-preset-head">
                      <span className="anysearch-preset-radio" aria-hidden="true" />
                      <span className="anysearch-preset-name">{info.name}</span>
                    </span>
                    <span className="anysearch-preset-desc">{info.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <dl className="anysearch-facts">
          <div>
            <dt>{t('webSourceSearch')}</dt>
            <dd title={source.search || t('webSourceNone')}>
              {source.search || t('webSourceNone')}
            </dd>
          </div>
          <div>
            <dt>{t('webSourceFetch')}</dt>
            <dd title={source.fetch || t('webSourceNone')}>
              {source.fetch || t('webSourceNone')}
            </dd>
          </div>
          <div>
            <dt>{t('webSourceLayer')}</dt>
            <dd>{source.overridden ? t('webSourceProfile') : t('webSourceBundle')}</dd>
          </div>
        </dl>

        <p className="anysearch-status-note">
          {readOnly ? t('webSourceReadOnly') : t('webSourceHint')}
        </p>

        {failure !== '' && (
          <p role="alert" className="anysearch-error">
            {failure}
          </p>
        )}
      </div>
    </section>
  )
}
