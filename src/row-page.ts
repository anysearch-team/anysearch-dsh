/**
 * Client (browser) half of `@anysearch/anysearch-dsh`.
 *
 * The provider is a Host-plane plugin; the one thing a browser can add for it is
 * the API-key row on the plugin's own page in the Plugins section. DSH gives a
 * bundle row a "Configure" control only while some Client half claims the keyed
 * `plugins.row.config` slot under `<package name>#<row id>`, so this file claims
 * this package's own row — the id `cordis.patch.yml` declares.
 *
 * The key never enters a configuration file: it is written through the official
 * `ctx.remote.credentials` namespace into the Host's managed credentials
 * document. The reference is the entry's own `apiKeyEnv` — the volatile config
 * value the Plugins page hands this row — falling back to the provider's
 * documented default (`ANYSEARCH_API_KEY`) only when the owner delivers no form.
 * The provider re-resolves that reference on every search, so a saved (or
 * cleared) key applies to the next request the host actually sends, with no
 * restart, and re-pointing `apiKeyEnv` moves the row and the provider together
 * instead of splitting them; a rejected-credential cooldown can delay that
 * request.
 *
 * Artifact form: the browser module table loads a classic script that registers a
 * lazy factory with `window.__ModuleLoader__.load`. This source is therefore a
 * global script — no imports, no exports — which the existing `tsc` build emits
 * verbatim, so no Client bundler is added to this repository. The IIFE keeps
 * every name out of the page's global namespace and out of the generated
 * declaration file.
 *
 * A second contribution, `plugins.detail.section`, reports which provider the
 * native `web_search` / `web_fetch` resolve and offers the one reversible
 * switch. It reads and writes through the official `ctx.configForms` service —
 * the same settings mirror every official settings page derives from — so no
 * profile patch is parsed and no write path is invented here.
 */
void (function anysearchApiKeyRow() {
  /** Package name; also the id this Client artifact must register its factory under. */
  const PACKAGE = '@anysearch/anysearch-dsh'

  /** Row id this package's bundle patch declares — the row whose page this registers. */
  const ROW_ID = 'web-search-anysearch'

  /** `plugins.row.config` key: `<package name>#<row id>`. */
  const ROW_KEY = `${PACKAGE}#${ROW_ID}`

  /**
   * Reference this row manages when the row configuration names no usable one
   * (no form, an empty value, or a blank/non-string `apiKeyEnv`). Spelled out
   * rather than imported: a Client half must not depend on a Host package, and
   * this is the provider's documented `apiKeyEnv` default (`src/index.ts`) —
   * which falls back the same way, so both halves agree. A configured
   * `apiKeyEnv` wins over it; see {@link credentialRefOf}.
   */
  const DEFAULT_API_KEY_REF = 'ANYSEARCH_API_KEY'

  /** Public console page for creating and rotating AnySearch API keys. */
  const API_KEYS_URL = 'https://www.anysearch.com/console/api-keys'

  /**
   * The Client face of the read-only status Remote. The Host manifest owns the
   * strict result codec; this side only needs the endpoint identity and passes
   * the JSON value through (`src-json`), so no schema runtime is shipped to the
   * browser.
   */
  const STATUS_CONTRIBUTION = Object.freeze({
    package: PACKAGE,
    descriptors: [Object.freeze({
      id: `${PACKAGE}#anysearchStatus/status`,
      service: 'anysearchStatus',
      namespace: 'anysearchStatus',
      method: 'status',
      invocation: Object.freeze({ kind: 'direct' }),
      parameters: Object.freeze([]),
      result: Object.freeze({ mode: 'src-json' }),
    })],
  })

  /** Dictionary namespace owned by this page. */
  const NS = 'settings.anysearchApiKey'

  /**
   * This plugin's provider id. The Host half registers the same id for native
   * search and native fetch, so one switch covers both tools.
   */
  const ANYSEARCH_PROVIDER = 'anysearch'

  /**
   * The pair the native Web-search settings switch writes for its "Search API"
   * mode — copied from that page's own `PROVIDERS` map
   * (`@deepseek-ai/dsh-client-ui-settings-web-search`). The other official mode
   * is `deepseek-official` / `http` (Messages search + local HTTP fetch); this
   * card restores the Search API pair because that is the switch's own default
   * target, and it is a native constant rather than a guess about a deployment.
   */
  const OFFICIAL_PROVIDERS = {
    searchProvider: 'deepseek-search-api',
    fetchProvider: 'deepseek-fetch-api',
  } as const

  /**
   * A configuration field the loader hands over as a live reference instead of a
   * value: a `volatile` field is read through `get()` so a settings write applies
   * to the next read. Mirrors the Host half's own live-reference shape.
   */
  interface LiveField<T> {
    get(): T
  }

  /**
   * The row's configuration as the owner hands it to this page. Only volatile
   * fields ride the entry's settings form, and `apiKeyEnv` is the volatile field
   * this page reads: it names the credential the provider resolves, so the page
   * must write that same reference.
   */
  interface ConfigPageForm {
    state?: { value?: Record<string, unknown> }
  }

  /** One credential reference as the Host reports it. */
  interface CredentialView {
    configured: boolean
    writable: boolean
    /** Source layer supplying the value; `file` is the managed writable source. */
    source?: string | undefined
  }

  /** What the row learns about the reference it writes. */
  interface CredentialState {
    configured: boolean
    writable: boolean
    /** Source layer supplying the value; `file` is the managed writable source. */
    source?: string | undefined
  }

  /** A Remote call's envelope: a value, or a refusal the page shows verbatim. */
  interface RemoteResult<T> {
    ok?: boolean
    value?: T
    error?: unknown
  }

  /** Last upstream failure exposed by the status Remote. */
  interface StatusFailure {
    operation: string
    httpStatus: number
    errorCode?: string | undefined
    authentication?: 'anonymous' | 'credential' | undefined
    requestId?: string | undefined
    retryAfter?: string | undefined
  }

  /** Read-only availability snapshot exposed by the status Remote. */
  interface StatusSnapshot {
    available: boolean
    unavailableReason?: string | undefined
    lastFailure?: StatusFailure | undefined
    checkedAt: number
  }

  /** Component state for one status read. */
  interface StatusView {
    loaded: boolean
    loading: boolean
    error: string
    value?: StatusSnapshot | undefined
  }

  /** The read-only status namespace this page mounts. */
  interface StatusRemote {
    status(): Promise<RemoteResult<StatusSnapshot>>
  }

  /** A Client-side Typert contribution; only the fields the gateway reads. */
  interface StatusContribution {
    package: string
    descriptors: readonly unknown[]
  }

  /** The credentials namespace this row writes through. */
  interface CredentialsSeam {
    describe(refs: string[]): Promise<RemoteResult<Record<string, CredentialView>>>
    set(ref: string, value: string): Promise<RemoteResult<unknown>>
    unset(ref: string): Promise<RemoteResult<unknown>>
  }

  /** The slice of the Client context this page uses. */
  interface ClientContext {
    effect(callback: (() => void) | void, label?: string): void
    /** Read a dynamically mounted service without declaring it in the static inject list. */
    get?: (key: string) => unknown
    locale: {
      bind(ns: string): (key: string, params?: Record<string, unknown>) => string
      register(ns: string, dictionaries: { zh: Record<string, string>; en: Record<string, string> }): () => void
    }
    slots: {
      inject(name: string, callback: () => unknown): () => void
      register(
        options: {
          name: string
          /** Row contributions claim a keyed slot; section contributions carry an id instead. */
          key?: string
          /** Stable id for `plugins.detail.section` contributions. */
          id?: string
          /** Position among the detail page's sections. */
          order?: number
          /** Settings navigation label; the host renders it in the Settings sidebar. */
          label?: () => string
          locale: string
          inject?: () => Record<string, unknown>
        },
        component: unknown,
      ): unknown
    }
    remote?: {
      credentials?: CredentialsSeam
      /** Mount one Client Remote contribution; absent on older hosts. */
      $mount?: (contribution: StatusContribution) => Promise<() => void>
      /** Present after the contribution mounts. */
      anysearchStatus?: StatusRemote
    }
    /**
     * The official shared configuration-form service. Absent on a host that does
     * not serve the settings UI; the detail section then registers nothing.
     */
    configForms?: ConfigFormsService | undefined
  }

  /** The slot's own props plus this page's inject face. */
  interface CardProps {
    /** `summary` asks for the row's one-liner; `page` for the form. */
    view: 'summary' | 'page'
    /** The row's own configuration, delivered while the entry's settings form is served. */
    form?: ConfigPageForm | undefined
    /** Fixed credential reference for the Settings page; the row page derives it from `form`. */
    fixedRef?: string | undefined
    t(key: string, params?: Record<string, unknown>): string
    describe(ref: string): Promise<CredentialState>
    setKey(ref: string, value: string): Promise<void>
    clearKey(ref: string): Promise<void>
    /** Read the Host's read-only availability snapshot; absent when no Remote is mounted. */
    loadStatus?: (() => Promise<StatusSnapshot>) | undefined
  }

  /** A staged key, tagged with the reference it was typed under. */
  interface Draft {
    ref: string
    text: string
  }

  /** The pieces of `@deepseek-ai/dsh-client-ui-primitives` this page renders with. */
  interface Primitives {
    SettingsForm: unknown
    SettingsSecretField: unknown
    Button: unknown
  }

  /**
   * This page's own chrome, in the card language the native settings and
   * status pages use: a hairline card holding a sunken body, a 13/600 title, a
   * 12 tertiary hint, and a facts grid with a max-content label column. Every
   * colour, radius and border is a host token — no hex fallback, because a
   * token that disappears must fail in review instead of quietly painting a
   * colour that belongs to no theme. The 32px rhythm between detail sections is
   * the Host's, so nothing here adds section margins.
   *
   * Class names carry this package's prefix: these rules live in the same page
   * as the Host's and every other plugin's, and an `ops-`-style name would read
   * as somebody else's.
   */
  const CLIENT_CSS = `
.anysearch-page{display:flex;flex-direction:column;gap:12px;min-width:0;color:var(--dsw-alias-label-primary);font:inherit}
.anysearch-card{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg)}
.anysearch-card-head{display:flex;align-items:flex-start;gap:16px;min-width:0}
.anysearch-card-text{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}
.anysearch-card-title{margin:0;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-secondary)}
.anysearch-hint{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.anysearch-card-body{display:flex;flex-direction:column;gap:10px;min-width:0;padding:12px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-interactive-bg-hover)}
.anysearch-secret-wrap{display:contents}
.anysearch-secret-wrap input::placeholder{color:var(--dsw-alias-label-tertiary);opacity:1}
.anysearch-settings{display:flex;flex-direction:column;gap:16px;max-width:960px}
.anysearch-settings-head{display:flex;flex-direction:column;gap:4px}
.anysearch-settings-title{margin:0;font-size:18px;line-height:1.3;font-weight:600;color:var(--dsw-alias-label-primary)}
.anysearch-settings-hint{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-tertiary)}
.anysearch-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:4px}
.anysearch-note{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-tertiary)}
.anysearch-link{color:var(--dsw-alias-state-business-primary);text-decoration:none}
.anysearch-link:hover{text-decoration:underline}
.anysearch-link:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px;border-radius:var(--dsw-radius-sm)}
.anysearch-status-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;min-height:20px}
.anysearch-status-dot{width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-label-tertiary);flex:none}
.anysearch-status-label{margin:0;font-size:13px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary)}
.anysearch-status-dot[data-state=ok]{background:var(--dsw-alias-state-success-primary)}
.anysearch-status-dot[data-state=quota]{background:var(--dsw-alias-state-warn-primary)}
.anysearch-status-dot[data-state=retry]{background:var(--dsw-alias-state-warn-primary)}
.anysearch-status-dot[data-state=cooldown]{background:var(--dsw-alias-state-warn-primary)}
.anysearch-status-dot[data-state=error]{background:var(--dsw-alias-state-error-primary)}
.anysearch-error{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}
.anysearch-text-button{appearance:none;border:0;background:none;margin:0;padding:0;font:inherit;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);cursor:pointer;text-align:left}
.anysearch-text-button:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.anysearch-text-button:disabled{color:var(--dsw-alias-label-tertiary);cursor:default}
.anysearch-text-button[data-tone=error]{color:var(--dsw-alias-state-error-primary)}
.anysearch-text-button:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px;border-radius:var(--dsw-radius-sm)}
.anysearch-status-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0}
.anysearch-status-title{margin:0;flex:none;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary)}
.anysearch-status-action{margin-left:auto;flex:none}
.anysearch-lead{margin:0 0 12px;font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.anysearch-facts{display:grid;gap:6px;margin:0;font-size:13px}
.anysearch-facts>div{display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:baseline;column-gap:14px}
.anysearch-facts dt{color:var(--dsw-alias-label-tertiary);font-size:13px}
.anysearch-facts dd{margin:0;overflow-wrap:anywhere;font-size:13px}
.anysearch-status-note{margin:12px 0 0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-tertiary)}
@media(max-width:440px){.anysearch-facts>div{grid-template-columns:1fr;gap:2px}}
`

  /** The one `<style>` element this page owns, by id. */
  const STYLE_ID = 'anysearch-client-styles'

  /**
   * Install this page's rules once and hand back their removal.
   *
   * The browser module table evaluates the factory once per page, but the
   * slot's own effects can re-run; an id check keeps a second injection from
   * layering a duplicate sheet. A Host that renders this page without a
   * document (a test, a non-browser runtime) gets a no-op instead of a throw.
   */
  function injectStyles(): () => void {
    const doc = (globalThis as unknown as {
      document?: {
        head?: { appendChild(node: unknown): void }
        createElement(tag: string): { id?: string; textContent?: string; setAttribute(name: string, value: string): void; remove?: () => void }
        getElementById?: (id: string) => unknown
      }
    }).document
    if (doc === undefined || doc.head === undefined) return () => undefined
    if (doc.getElementById?.(STYLE_ID) !== null && doc.getElementById?.(STYLE_ID) !== undefined) return () => undefined
    const style = doc.createElement('style')
    style.id = STYLE_ID
    style.setAttribute('data-anysearch', 'client')
    style.textContent = CLIENT_CSS
    doc.head.appendChild(style)
    return () => {
      style.remove?.()
    }
  }

  /** One namespace row of the official settings describe mirror. */
  interface ConfigNamespaceView {
    ns: string
    /** Resolved live values of the entry's volatile fields. */
    value?: unknown
    /** Serialized schemastery envelope (`{uid, refs}`), not a live schema. */
    schema?: unknown
  }

  /**
   * The official shared configuration-form service (`ctx.configForms`). One
   * mirror feeds every settings surface, so this page reads exactly what the
   * official settings page reads instead of re-parsing the profile patch.
   */
  interface ConfigFormsService {
    describe(): {
      getSnapshot(): {
        status?: string | undefined
        view?: { namespaces?: ConfigNamespaceView[]; writable?: boolean } | null | undefined
      }
      subscribe(listener: () => void): () => void
      /** Start the mirror's one describe read when nothing is held yet. */
      ensure(): unknown
    }
    get(entryId: string): ConfigFormController
  }

  /** Live snapshot of one Host entry's shared form. */
  interface ConfigFormSnapshot {
    status?: string | undefined
    /** Effective live values (what the Host service actually resolves). */
    value?: Record<string, unknown> | undefined
    /** Inherited values from the bundle layers. */
    base?: Record<string, unknown> | undefined
    /** The profile-patch override layer. */
    user?: Record<string, unknown> | undefined
    revision?: number | undefined
    writable?: boolean | undefined
  }

  /** One field operation accepted by the shared write queue. */
  type ConfigFormOp =
    | { op: 'set'; path: string[]; value: unknown }
    | { op: 'unset'; path: string[] }

  /**
   * The shared form for one Host entry. Reads ride the settings mirror; writes
   * ride the settings provider's own queue, which fences each write with the
   * revision it read and re-reads after a refusal — no CAS logic lives here.
   */
  interface ConfigFormController {
    getSnapshot(): ConfigFormSnapshot
    subscribe(listener: () => void): () => void
    mutate(ops: ConfigFormOp[], expectedRevision?: number): Promise<boolean>
  }

  /** Props a `plugins.detail.section` contribution receives. */
  interface DetailSectionProps {
    subject?: { pkg?: string | { name?: string } } | undefined
  }

  /**
   * Resolve the shared primitives module, or `undefined` when the host's web
   * client no longer serves the id. `require` throws inside the module-loader
   * factory when the specifier is absent from the client bundle's registry —
   * that throw must never escape the factory (it would break the whole page
   * at materialization), so every call site gets an explicit degrade path.
   */
  function tryRequirePrimitives(
    require: (specifier: string) => unknown,
  ): Primitives | undefined {
    try {
      const mod = require('@deepseek-ai/dsh-client-ui-primitives') as
        | Partial<Primitives>
        | undefined
      if (
        mod === undefined ||
        mod.SettingsForm === undefined ||
        mod.SettingsSecretField === undefined ||
        mod.Button === undefined
      ) {
        return undefined
      }
      return mod as Primitives
    } catch {
      return undefined
    }
  }

  /** Which credential action is in flight, and what the last one settled as. */
  type Phase = 'idle' | 'saving' | 'clearing' | 'saved' | 'cleared' | 'failed'

  /** Simplified Chinese copy. */
  const zh: Record<string, string> = {
    nav: 'AnySearch',
    settingsTitle: 'AnySearch',
    settingsHint: '管理 API Key，并查看原生 web_search / web_fetch 当前使用的搜索源。',
    summary: '用你自己的 AnySearch 凭据驱动 web_search（匿名也能搜，配的是限额）。',
    credentialGroup: '凭据',
    apiKeyGetHint: '还没有 API Key？',
    apiKeyGet: '获取 API Key',
    statusTitle: '运行状态',
    statusRefresh: '刷新',
    statusLoading: '正在读取状态…',
    statusFailed: '读取状态失败：',
    statusAvailable: '可用',
    statusCooling: '冷却中',
    statusUnavailable: '不可用',
    statusRetry: '可重试',
    statusQuotaAnonymous: '匿名额度耗尽',
    statusQuotaCredential: '账号额度耗尽',
    statusQuotaAnonymousHint: '请先注册 AnySearch 账号，然后获取 API Key。',
    statusQuotaCredentialHint: '检查套餐或等待额度重置。',
    statusLastFailure: '最近失败',
    statusNoFailure: '最近没有失败记录',
    statusReason: '原因：',
    statusHint: '只读快照；基于最近一次请求，打开页面时读取一次，也可手动刷新。',
    apiKey: 'API Key',
    apiKeyHint: '写入凭据文件的 {ref}；留空表示保持当前密钥。',
    apiKeyHintUnset: '写入凭据文件的 {ref}；保存后不会在页面回显。',
    apiKeyPlaceholderMissing: '粘贴 API Key',
    apiKeyPlaceholderConfigured: '已保存；留空表示不修改',
    keySet: '已配置密钥',
    keyUnset: '未配置（匿名限额）',
    keyEnv: '由环境变量提供',
    apiKeyPlaceholderEnv: '由环境变量提供；保存可覆盖',
    apiKeyEnvHint: '当前密钥来自 {source} 的 {ref}；清除这里不会移除它。请删除该环境变量并重启 DSH，或保存一个新 Key 覆盖。',
    sourceFile: 'DSH 凭据文件',
    sourceEnv: '进程环境变量',
    sourceUserEnv: 'Windows 用户环境变量',
    sourceProjectEnv: '项目环境变量',
    loading: '正在读取凭据状态…',
    loadFailed: '读取凭据状态失败。',
    unavailable: '本部署没有提供凭据服务，无法在这里写入密钥。',
    readOnly: '凭据来源是只读的，无法在这里写入。',
    uiUnavailable: '当前 dsh web 前端不提供本页依赖的界面组件（client-ui-primitives），请升级 dsh 后重试。',
    save: '保存',
    saving: '保存中…',
    saved: '已保存；下一次搜索生效。若旧 Key 刚被拒绝，需要等冷却结束（默认 30 秒，最多 5 分钟）才会使用新 Key。',
    clear: '清除密钥',
    clearConfirm: '确认清除',
    clearCancel: '取消',
    cleared: '已清除密钥；搜索回到匿名限额。',
    clearedAmbient: '已清除凭据文件中的密钥；当前仍由 {source} 提供。',
    clearFailed: '清除失败：',
    webSourceTitle: '原生搜索源',
    webSourceSearch: 'web_search',
    webSourceFetch: 'web_fetch',
    webSourceLayer: '配置来源',
    webSourceProfile: '本 profile 的补丁覆盖',
    webSourceBundle: 'bundle 默认（未被覆盖）',
    webSourceNone: '未指定（按注册情况自动选择）',
    webSourceAnysearch: '原生工具当前由 AnySearch 提供。',
    webSourceOther: '原生工具当前未指向 AnySearch。',
    webSourceSwitch: '切换为 AnySearch',
    webSourceRestore: '恢复官方 provider',
    webSourceBusy: '正在写入…',
    webSourceRefused: '写入未成功；配置可能在别处被改动，已重新读取。',
    webSourceReadOnly: '当前配置只读，无法在这里切换。',
    webSourceLoading: '正在读取搜索源状态…',
    webSourceUnavailable: '本部署没有把这个原生搜索源暴露成可编辑配置，因此无法在这里显示或切换。',
    webSourceHint: '这两个字段是 volatile：切换后下一次搜索即生效，无需重启。若本插件被停用，原生工具会报 WEB_PROVIDER_CONFIGURED_MISSING；若凭据被 API 拒绝，冷却期间会报 WEB_PROVIDER_CONFIGURED_UNAVAILABLE，冷却后自动恢复。',
  }

  /** English copy; keys must match `zh` exactly. */
  const en: Record<string, string> = {
    nav: 'AnySearch',
    settingsTitle: 'AnySearch',
    settingsHint: 'Manage the API key and see which provider the native web_search and web_fetch use.',
    summary: 'Drives web_search with your own AnySearch credential (anonymous works too, at lower limits).',
    credentialGroup: 'Credential',
    apiKeyGetHint: 'No API key yet?',
    apiKeyGet: 'Get an API key',
    statusTitle: 'Runtime status',
    statusRefresh: 'Refresh',
    statusLoading: 'Reading status…',
    statusFailed: 'Could not read status: ',
    statusAvailable: 'Available',
    statusCooling: 'Cooling down',
    statusUnavailable: 'Unavailable',
    statusRetry: 'Retryable',
    statusQuotaAnonymous: 'Anonymous quota exhausted',
    statusQuotaCredential: 'Account quota exhausted',
    statusQuotaAnonymousHint: 'Register an AnySearch account, then get an API key.',
    statusQuotaCredentialHint: 'Check the plan or wait for the quota to reset.',
    statusLastFailure: 'Last failure',
    statusNoFailure: 'No recent failure',
    statusReason: 'Reason: ',
    statusHint: 'Read-only snapshot based on the last request; read once when the page opens, or refresh manually.',
    apiKey: 'API key',
    apiKeyHint: 'Stores the {ref} credential; leave blank to keep the current key.',
    apiKeyHintUnset: 'Stores the {ref} credential; it is never shown again after saving.',
    apiKeyPlaceholderMissing: 'Paste the API key',
    apiKeyPlaceholderConfigured: 'Saved; leave blank to keep it',
    keySet: 'A key is configured',
    keyUnset: 'No key (anonymous limits)',
    keyEnv: 'Provided by the environment',
    apiKeyPlaceholderEnv: 'Provided by the environment; save to override',
    apiKeyEnvHint: 'The current key comes from {source} ({ref}); clearing here will not remove it. Remove that environment variable and restart DSH, or save a new key to override it.',
    sourceFile: 'DSH credentials file',
    sourceEnv: 'process environment',
    sourceUserEnv: 'Windows user environment',
    sourceProjectEnv: 'project environment',
    loading: 'Reading credential state…',
    loadFailed: 'Could not read the credential state.',
    unavailable: 'This deployment serves no credential service, so a key cannot be written here.',
    readOnly: 'The credential source is read-only, so a key cannot be written here.',
    uiUnavailable: 'This dsh web frontend does not serve the UI components (client-ui-primitives) this page renders with; upgrade dsh and retry.',
    save: 'Save',
    saving: 'Saving…',
    saved: 'Saved; the next search uses it. If the previous key was just rejected, the new key is used after the cooldown (30 seconds by default, up to 5 minutes).',
    clear: 'Clear key',
    clearConfirm: 'Clear it',
    clearCancel: 'Cancel',
    cleared: 'Key cleared; searches are back to the anonymous limits.',
    clearedAmbient: 'Removed the stored key; {source} still provides one.',
    clearFailed: 'Clear failed: ',
    webSourceTitle: 'Native provider',
    webSourceSearch: 'web_search',
    webSourceFetch: 'web_fetch',
    webSourceLayer: 'Configuration layer',
    webSourceProfile: 'Overridden by this profile patch',
    webSourceBundle: 'Bundle default (not overridden)',
    webSourceNone: 'not specified (picked from what is registered)',
    webSourceAnysearch: 'AnySearch currently serves the native tools.',
    webSourceOther: 'The native tools do not point at AnySearch.',
    webSourceSwitch: 'Switch to AnySearch',
    webSourceRestore: 'Restore the official providers',
    webSourceBusy: 'Writing…',
    webSourceRefused: 'The write did not go through; the configuration may have changed elsewhere and has been re-read.',
    webSourceReadOnly: 'This configuration is read-only; it cannot be switched here.',
    webSourceLoading: 'Reading the provider state…',
    webSourceUnavailable: 'This deployment does not expose the native provider selection as an editable form, so it cannot be shown or switched here.',
    webSourceHint: 'Both fields are volatile: the next search applies the switch, with no restart. If this plugin is disabled, the native tools report WEB_PROVIDER_CONFIGURED_MISSING. If the API rejects the credential, they report WEB_PROVIDER_CONFIGURED_UNAVAILABLE during the cooldown and recover automatically afterwards.',
  }

  /** Flatten anything thrown — an Error, a Remote refusal, or a bare object — into one line of copy. */
  function messageOf(error: unknown): string {
    if (error === undefined || error === null) return ''
    if (typeof error === 'string') return error
    if (typeof error === 'object') {
      const message = (error as { message?: unknown }).message
      if (typeof message === 'string' && message.length > 0) return message
    }
    return String(error)
  }

  /** The one notice line under the form, or `''` when there is nothing to say. */
  function noticeOf(loaded: boolean, phase: Phase, failure: string, t: (key: string) => string): string {
    if (loaded && phase === 'saved') return t('saved')
    if (loaded && phase === 'cleared') return t('cleared')
    return phase === 'failed' ? failure : ''
  }

  /**
   * The credential reference this page manages: the row's configured `apiKeyEnv`,
   * or the provider's default whenever that configuration names no usable one.
   * Reading it from the row's own configuration is what keeps a re-pointed
   * reference from splitting the GUI away from the provider.
   */
  function credentialRefOf(form: ConfigPageForm | undefined): string {
    const declared = form?.state?.value?.apiKeyEnv
    // A volatile field reaches the page as a live reference rather than a plain
    // string (`get()`), exactly as the Host half receives it; a plain string is
    // what a configuration file states. Both are read the same way here.
    const value =
      typeof declared === 'string'
        ? declared
        : declared !== null && typeof declared === 'object' && typeof (declared as { get?: unknown }).get === 'function'
          ? (declared as LiveField<string>).get()
          : ''
    // A blank or whitespace-only name is not a reference the provider could
    // resolve, so treat it as absent rather than writing an unusable ref.
    const name = typeof value === 'string' ? value.trim() : ''
    return name.length > 0 ? name : DEFAULT_API_KEY_REF
  }

  /**
   * The deployment serves no credential service. Distinct from every other
   * failure so the page can say so in the user's language instead of pasting a
   * developer-facing sentence about `ctx.remote`.
   */
  class CredentialsUnavailableError extends Error {
    constructor() {
      super('ctx.remote.credentials is unavailable in this deployment')
      this.name = 'CredentialsUnavailableError'
    }
  }

  /** Resolve the credentials namespace, or fail with something a reader can act on. */
  function credentialsSeam(ctx: ClientContext): CredentialsSeam {
    const seam = ctx.remote === undefined ? undefined : ctx.remote.credentials
    if (
      seam === undefined ||
      typeof seam.describe !== 'function' ||
      typeof seam.set !== 'function' ||
      typeof seam.unset !== 'function'
    ) {
      throw new CredentialsUnavailableError()
    }
    return seam
  }

  /**
   * A Remote refusal arrives either as a `{ok: false}` envelope or as a throw;
   * both become one exception the page turns into its failure copy.
   */
  function unwrap<T>(result: RemoteResult<T> | undefined, method: string): RemoteResult<T> | undefined {
    if (result === undefined || result === null || result.ok === undefined || result.ok === true) return result
    throw new Error(messageOf(result.error) || `${method} was refused`)
  }

  /** Read whether the reference this row writes currently holds a key, and whether it is writable. */
  async function readCredential(ctx: ClientContext, ref: string): Promise<CredentialState> {
    const response = unwrap(await credentialsSeam(ctx).describe([ref]), 'credentials.describe')
    const view = response === undefined || response.value === undefined ? undefined : response.value[ref]
    return {
      configured: view !== undefined && view.configured === true,
      writable: !(view !== undefined && view.writable === false),
      ...view?.source === undefined ? {} : { source: view.source },
    }
  }

  /** `file` is the provider-managed writable source; every other source is ambient. */
  function isManagedSource(source: string | undefined): boolean {
    return source === undefined || source === 'file'
  }

  /** Render a credential source layer name in the user's language. */
  function sourceLabel(source: string | undefined, t: (key: string) => string): string {
    switch (source) {
      case 'file': return t('sourceFile')
      case 'env': return t('sourceEnv')
      case 'user-env': return t('sourceUserEnv')
      case 'project-env': return t('sourceProjectEnv')
      default: return source ?? ''
    }
  }

  /** Whether an object layer carries the named field (the layer may be absent). */
  function layerHas(layer: unknown, field: string): boolean {
    return layer !== null && typeof layer === 'object' && field in (layer as Record<string, unknown>)
  }

  /**
   * Whether a serialized schemastery envelope declares the named field.
   *
   * The wire shape is a reference envelope — `{uid, refs: {"4": {type:"object",
   * dict: {searchProvider: 1}}}}` — not the live schema's own `dict`, so a
   * direct `schema.dict` lookup finds nothing (verified against schemastery
   * 3.18.5). Walk the envelope instead of assuming one layout.
   */
  function schemaDeclares(schema: unknown, field: string): boolean {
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

  /**
   * The Host entry whose shared form carries the native web provider selection.
   *
   * Two independent facts identify it, because either can be absent: the
   * resolved `value` keys (the entry's live selection) and the serialized
   * schema (which still names the fields when neither is configured). Never a
   * guessed entry id.
   */
  function webEntryOf(forms: ConfigFormsService): string | undefined {
    const snapshot = forms.describe().getSnapshot()
    for (const row of snapshot?.view?.namespaces ?? []) {
      if (layerHas(row.value, 'searchProvider') || layerHas(row.value, 'fetchProvider')) return row.ns
    }
    for (const row of snapshot?.view?.namespaces ?? []) {
      if (schemaDeclares(row.schema, 'searchProvider')) return row.ns
    }
    return undefined
  }

  /** One string field out of a form value layer, or '' when it is absent. */
  function fieldOf(layer: Record<string, unknown> | undefined, field: string): string {
    const value = layer === undefined ? undefined : layer[field]
    return typeof value === 'string' ? value : ''
  }

  /** What the detail section reports, derived only from the official form layers. */
  interface WebSourceState {
    search: string
    fetch: string
    /** True when the profile patch (not the bundle) names the fields. */
    overridden: boolean
    /** True when both native tools already resolve through this plugin. */
    pointing: boolean
  }

  /** Fold one form snapshot into the section's facts. */
  function webSourceOf(snapshot: ConfigFormSnapshot): WebSourceState {
    const search = fieldOf(snapshot.value, 'searchProvider')
    const fetchProvider = fieldOf(snapshot.value, 'fetchProvider')
    const user = snapshot.user ?? {}
    return {
      search,
      fetch: fetchProvider,
      overridden: user.searchProvider !== undefined || user.fetchProvider !== undefined,
      pointing: search === ANYSEARCH_PROVIDER && fetchProvider === ANYSEARCH_PROVIDER,
    }
  }

  /**
   * The snapshot the section reports while the Host serves no web form. A stable
   * object on purpose: a fresh `{status:'absent'}` per read would make React's
   * external-store check see a change on every render.
   */
  const ABSENT_SNAPSHOT: ConfigFormSnapshot = { status: 'absent' }

  /** The snapshot shown while the mirror's first describe read is in flight. */
  const LOADING_SNAPSHOT: ConfigFormSnapshot = { status: 'loading' }

  // `any` on the `require` result is the module table's own contract: it hands
  // back an untyped module namespace, and every React surface this page touches
  // is re-typed below (`useState`, `useEffect`, `useRef`, `useCallback`) before
  // the component body sees it. Naming one concrete type here would only narrow
  // the seam without checking anything.
  const loader = (globalThis as unknown as {
    __ModuleLoader__?: { load(entry: { id: string; factory: (require: (specifier: string) => any) => unknown }): void }
  }).__ModuleLoader__

  if (loader === undefined) return

  loader.load({
    id: PACKAGE,
    factory(require) {
      const React = require('react')
      const h = React.createElement
      // The shared primitives specifier is resolved try-style, on purpose.
      // The npm package left the host's dependency graph in dsh 0.2.1 (the
      // web client UI rework folded it into the core bundle), but the module
      // id itself lives on in the deployed web client's specifier table —
      // every official settings page, including rc.2's own web-search
      // settings page, requires the exact same specifier inside the same
      // `__ModuleLoader__` factory pattern. Should a future host drop the id
      // after all, a throwing factory would take this whole plugin page down
      // at materialization; the catch keeps the row alive and the card
      // degrades to a readable notice below.
      const primitives = tryRequirePrimitives(require)
      // `SettingsForm` stays part of the required set above (the host ships it),
      // but this card composes its own action row: the native footer holds one
      // action, and Save + Clear belong on one line.
      const SettingsSecretField = primitives?.SettingsSecretField
      const Button = primitives?.Button

      /**
       * The host's secret field has no placeholder prop. A configured secret is
       * write-only, so the field is empty by design; the placeholder is what
       * tells the user that a key is already stored and that leaving the field
       * blank keeps it. This follows the established DSH plugin pattern.
       */
      function SecretFieldWithPlaceholder(props: {
        text: string
        placeholder: string
        fieldProps: Record<string, unknown>
      }): unknown {
        const wrap = useRef<HTMLDivElement | null>(null)
        useEffect(() => {
          const input = wrap.current?.querySelector<HTMLInputElement>('input')
          if (input !== null && input !== undefined) {
            input.placeholder = props.text === '' ? props.placeholder : ''
          }
        }, [props.placeholder, props.text])
        return h(
          'div',
          { ref: wrap, className: 'anysearch-secret-wrap' },
          h(SettingsSecretField, props.fieldProps),
        )
      }

      // `require` hands back untyped modules; these four bindings are the only
      // React surface this page uses, typed so the component body stays checked.
      const useState = React.useState as <T>(initial: T) => [T, (next: T) => void]
      const useEffect = React.useEffect as (effect: () => (() => void) | void, deps?: unknown[]) => void
      const useRef = React.useRef as <T>(initial: T) => { current: T }
      const useCallback = React.useCallback as <T extends (...args: never[]) => unknown>(callback: T, deps: unknown[]) => T
      const useSyncExternalStore = React.useSyncExternalStore as <T>(
        subscribe: (listener: () => void) => () => void,
        read: () => T,
      ) => T

      /** The row's configuration page: one write-only key field, plus the clear that removes it. */
      function ApiKeyCard(props: CardProps) {
        const t = props.t
        // The reference the provider resolves for this entry. It comes from the
        // row's configuration, so re-pointing `apiKeyEnv` moves this page with it.
        // The Settings page passes the default reference explicitly.
        const ref = props.fixedRef ?? credentialRefOf(props.form)
        const [draft, setDraft] = useState<Draft>({ ref, text: '' })
        const [credential, setCredential] = useState<{
          loaded: boolean
          configured: boolean
          writable: boolean
          error: string
          source?: string | undefined
        }>({ loaded: false, configured: false, writable: true, error: '', source: undefined })
        const [phase, setPhase] = useState<Phase>('idle')
        const [failure, setFailure] = useState('')
        const [confirming, setConfirming] = useState(false)
        const alive = useRef(true)
        /**
         * The reference currently in force, readable from a closure that captured
         * an older one — a save or clear still in flight when the row config
         * re-points `apiKeyEnv`. Synced in an effect, never during render: a render
         * can be discarded, and a ref written there could hold a reference that
         * never committed.
         */
        const inForce = useRef(ref)
        /**
         * Identifies the newest read. A response only paints the badge while it is
         * still the latest one issued, so an action's re-read and the effect's own
         * read cannot resolve out of order and leave the older answer on screen.
         */
        const readToken = useRef(0)
        const [runtime, setRuntime] = useState<StatusView>({
          loaded: false,
          loading: false,
          error: '',
          value: undefined,
        })
        /**
         * Identifies the newest status read. A manual refresh can race the
         * initial read; only the newest answer may paint the card.
         */
        const runtimeToken = useRef(0)
        /** The status snapshot is read once per page mount, not per render. */
        const runtimeRequested = useRef(false)

        useEffect(() => {
          inForce.current = ref
          // Everything the page says belongs to the reference it was read for, so
          // a re-point starts the page over: the badge goes back to "reading"
          // (its Clear control is gated on `configured`), and an in-flight or
          // settled action's phase/notice is dropped. Without the phase reset a
          // save or clear that is still running would keep `busy` true forever,
          // because the guard below skips its own `setPhase`.
          setCredential({ loaded: false, configured: false, writable: true, error: '', source: undefined })
          setPhase('idle')
          setFailure('')
          setConfirming(false)
        }, [ref])

        useEffect(() => {
          // Set inside the effect body (not just cleared in the cleanup) so a
          // StrictMode double-mount re-arms the sentinel instead of leaving
          // the page permanently in the loading state.
          alive.current = true
          return () => {
            alive.current = false
          }
        }, [])

        /**
         * Read the state of the reference now in force into the badge.
         * `stillWanted` is required, not optional: both call sites — the effect
         * below and the re-read `settle` triggers — must state a liveness rule, so
         * an unguarded `load()` cannot look safe while letting a superseded read
         * paint the badge. Each call also takes a read token: two reads can be in
         * flight at once (an action's re-read racing the effect's), and the later
         * one is the one that describes the reference now in force.
         */
        const load = useCallback(
          async (stillWanted: () => boolean) => {
            const token = ++readToken.current
            try {
              const next = await props.describe(ref)
              if (!alive.current || !stillWanted() || token !== readToken.current) return
              setCredential({ loaded: true, configured: next.configured, writable: next.writable, error: '', source: next.source })
            } catch (error) {
              if (!alive.current || !stillWanted() || token !== readToken.current) return
              // A failed read says nothing about writability, so the field is left
              // editable: whoever typed here can still save (that write reports
              // its own refusal), and a deployment that really is read-only
              // refuses the write instead of leaving a dead form. The error text
              // distinguishes "no seam" from anything else.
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

        useEffect(() => {
          // The reference can change under a still-pending read (the row config
          // re-points `apiKeyEnv`), so this run passes a liveness check of its
          // own: a response that arrives after the switch — or after this
          // effect's cleanup — is dropped, and only the read for the reference
          // now in force may paint the badge.
          //
          // A summary render shows no badge, so it issues no read: the detail page
          // asks for one line of copy, and a credential round-trip per summary is
          // work nobody sees.
          if (props.view !== 'page') return
          let cancelled = false
          void load(() => !cancelled)
          return () => {
            cancelled = true
          }
        }, [load, props.view])

        /** Read the Host's availability snapshot; never issues an AnySearch request. */
        const refreshRuntime = useCallback(async () => {
          if (props.loadStatus === undefined) return
          const token = ++runtimeToken.current
          setRuntime({ loaded: false, loading: true, error: '', value: undefined })
          try {
            const value = await props.loadStatus()
            if (!alive.current || token !== runtimeToken.current) return
            setRuntime({ loaded: true, loading: false, error: '', value })
          } catch (error) {
            if (!alive.current || token !== runtimeToken.current) return
            setRuntime({ loaded: true, loading: false, error: messageOf(error), value: undefined })
          }
        }, [props.loadStatus])

        useEffect(() => {
          if (props.view !== 'page' || props.loadStatus === undefined || runtimeRequested.current) return
          runtimeRequested.current = true
          void refreshRuntime()
        }, [props.loadStatus, props.view, refreshRuntime])

        /** One line of copy for a failed action, in the user's language where this page owns the words. */
        const failureCopy = useCallback(
          (error: unknown, kind: 'save' | 'clear'): string => {
            if (error instanceof CredentialsUnavailableError) return t('unavailable')
            const message = messageOf(error)
            return kind === 'clear' ? `${t('clearFailed')}${message}` : message
          },
          [t],
        )

        /** Run one credential action, then re-read the state it changed. */
        const settle = useCallback(
          async (run: () => Promise<void>, kind: 'save' | 'clear') => {
            setPhase(kind === 'save' ? 'saving' : 'clearing')
            setFailure('')
            try {
              await run()
              if (!alive.current) return
              // The action's outcome belongs to the reference it started on. If
              // the row config re-pointed `apiKeyEnv` while the write was in
              // flight, the page is now the new reference's, and its own read
              // supplies both the badge and the notice — a "saved"/"cleared"
              // notice for a reference that is no longer in force would mislead.
              if (inForce.current !== ref) return
              setDraft({ ref, text: '' })
              setConfirming(false)
              setPhase(kind === 'save' ? 'saved' : 'cleared')
              // `load` closes over the reference this action started on, and the
              // reference can move again while this read is pending: the guard
              // keeps a superseded response off the badge, exactly like the
              // effect's own run.
              await load(() => inForce.current === ref)
            } catch (error) {
              // A refusal whose reference is already gone is dropped along with
              // the notice, deliberately: the page has moved on to another
              // reference, whose own read reports that reference's state. Showing
              // the old reference's failure on the new one would attribute it to
              // the wrong credential. (The user acted on the reference the page
              // showed at the time; the write itself did happen.)
              if (!alive.current || inForce.current !== ref) return
              setPhase('failed')
              setFailure(failureCopy(error, kind))
            }
          },
          [failureCopy, load, ref],
        )

        // The row's detail page asks for `summary` only when the package ships no
        // description of its own; either way it is one line, not the form.
        if (props.view === 'summary') return t('summary')

        // Degraded host: the web client no longer serves the primitives id
        // (defensive — verified present in every shipped core bundle through
        // dsh 0.2.1-rc.2). One readable line instead of a broken form.
        if (primitives === undefined) {
          return h(
            'p',
            { role: 'status', style: { margin: '0', fontSize: '13px', lineHeight: '20px' } },
            t('uiUnavailable'),
          )
        }

        // A staged key belongs to the reference it was typed under: if the row's
        // configuration re-points `apiKeyEnv` under a half-typed value, that text
        // must not be saved into the reference that is now in force.
        const staged = draft.ref === ref ? draft.text : ''

        const busy = phase === 'saving' || phase === 'clearing'
        // The local provider reports every source as writable; only `file` is the
        // managed store `unset` can change. An environment-provided key survives a
        // clear, so the UI must say where it comes from and not offer Clear.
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

        // Save stays the primary action and Clear the secondary destructive one,
        // side by side — the same pairing the native status cards use. The native
        // SettingsForm owns its footer for Save alone, so the pair is composed
        // here from the same official Button: one row, native variants, and still
        // a single write path per action.
        const dirty = staged.trim().length > 0
        const blocked = !dirty || busy

        const status = credential.loaded
          ? null
          : h(
              'p',
              {
                key: 'status',
                role: 'status',
                // Native roles: a reading line is a note, a refusal is the
                // error colour — the same two roles the host's own cards use.
                className: credential.error === '' ? 'anysearch-note' : 'anysearch-error',
              },
              credential.error === '' ? t('loading') : `${t('loadFailed')} ${credential.error}`,
            )
        // A failed read says nothing about writability, so the field stays on
        // screen and the write reports its own refusal. Only the first read, with
        // nothing to contradict yet, withholds the form.
        const showForm = credential.loaded || credential.error !== ''

        /**
         * A quiet text action: the role the native reset plays next to a primary
         * button. Clear is destructive and rare, so it must not read as a peer of
         * Save; the confirm step keeps the error colour instead of a border.
         */
        const textButton = (options: {
          key: string
          label: string
          tone?: 'error'
          disabled: boolean
          onClick: () => void
        }): unknown => h(
          'button',
          {
            key: options.key,
            type: 'button',
            className: 'anysearch-text-button',
            ...options.tone === undefined ? {} : { 'data-tone': options.tone },
            disabled: options.disabled,
            onClick: options.onClick,
          },
          options.label,
        )

        // Built at the point of use, so the elements are created in the same
        // order they are painted (Save first, then Clear).
        const clearActions = (): unknown[] => (credential.configured && credential.writable && !ambient
          ? confirming
            ? [
                textButton({
                  key: 'confirm',
                  label: t('clearConfirm'),
                  tone: 'error',
                  disabled: busy,
                  onClick: () => {
                    void settle(() => props.clearKey(ref), 'clear')
                  },
                }),
                textButton({
                  key: 'cancel',
                  label: t('clearCancel'),
                  disabled: busy,
                  onClick: () => {
                    setConfirming(false)
                  },
                }),
              ]
            : [
                textButton({
                  key: 'ask',
                  label: t('clear'),
                  disabled: busy,
                  onClick: () => {
                    setConfirming(true)
                    setPhase('idle')
                    setFailure('')
                  },
                }),
              ]
          : [])

        // One line under the form: what just happened, in that order of precedence.
        // A success is only claimed while the badge actually reflects it
        // (`credential.loaded`), so a read that has not landed cannot sit under a
        // "saved" notice.
        const notice = phase === 'cleared' && ambient
          ? t('clearedAmbient', { source: sourceLabel(credential.source, t) })
          : noticeOf(credential.loaded, phase, failure, t)

        const runtimeValue = runtime.value
        const runtimeFailure = runtimeValue === undefined ? undefined : runtimeValue.lastFailure
        const targetFailure = runtimeFailure !== undefined && (
          runtimeFailure.errorCode === 'invalid_extract_url'
          || runtimeFailure.errorCode === 'extract_target_blocked'
          || runtimeFailure.errorCode === 'extract_content_too_large'
          || runtimeFailure.errorCode === 'extract_unsupported_content'
          || runtimeFailure.errorCode === 'extract_proxy_unavailable'
        )
        const credentialFailure = runtimeFailure !== undefined && (
          runtimeFailure.httpStatus === 401
          || (runtimeFailure.httpStatus === 403 && !targetFailure)
        )
        const quotaFailure = runtimeFailure !== undefined && runtimeFailure.httpStatus === 402
        const runtimeState = runtimeValue === undefined
          ? 'error'
          : !runtimeValue.available
            ? credentialFailure ? 'cooldown' : 'error'
            : quotaFailure
              ? 'quota'
              : credentialFailure ? 'retry' : 'ok'
        const runtimeLabel = runtimeState === 'quota'
          ? runtimeFailure?.authentication === 'anonymous' ? t('statusQuotaAnonymous') : t('statusQuotaCredential')
          : runtimeState === 'cooldown'
            ? t('statusCooling')
            : runtimeState === 'retry'
              ? t('statusRetry')
              : runtimeState === 'ok'
                ? t('statusAvailable')
                : t('statusUnavailable')
        const quotaHint = quotaFailure
          ? runtimeFailure?.authentication === 'anonymous'
            ? t('statusQuotaAnonymousHint')
            : t('statusQuotaCredentialHint')
          : undefined
        const failureParts = runtimeFailure === undefined
          ? []
          : [
              `HTTP ${runtimeFailure.httpStatus}`,
              runtimeFailure.authentication,
              runtimeFailure.errorCode,
              runtimeFailure.requestId === undefined ? undefined : `request_id ${runtimeFailure.requestId}`,
              runtimeFailure.retryAfter === undefined ? undefined : `retry-after ${runtimeFailure.retryAfter}`,
            ].filter((part): part is string => part !== undefined && part !== '')
        const failureLine = runtimeFailure === undefined
          ? t('statusNoFailure')
          : `${t('statusLastFailure')}: ${failureParts.join(' · ')}`
        const runtimeCard = props.loadStatus === undefined
          ? null
          : h('section', { key: 'runtime', className: 'anysearch-card' }, [
              h('div', { key: 'head', className: 'anysearch-status-head' }, [
                h('h3', { key: 'title', className: 'anysearch-status-title' }, t('statusTitle')),
                h('div', { key: 'action', className: 'anysearch-status-action' }, textButton({
                  key: 'refresh',
                  label: runtime.loading ? t('statusLoading') : t('statusRefresh'),
                  disabled: runtime.loading,
                  onClick: () => {
                    void refreshRuntime()
                  },
                })),
              ]),
              h('div', { key: 'body', className: 'anysearch-card-body' }, [
                runtime.error !== ''
                  ? h(
                      'p',
                      { key: 'error', role: 'alert', className: 'anysearch-error' },
                      `${t('statusFailed')}${runtime.error}`,
                    )
                  : runtime.loaded && runtimeValue !== undefined
                    ? h('div', { key: 'result', className: 'anysearch-page' }, [
                        h('div', { key: 'badge', className: 'anysearch-status-row' }, [
                          h('span', {
                            key: 'dot',
                            className: 'anysearch-status-dot',
                            'data-state': runtimeState,
                          }),
                          h('span', { key: 'label', className: 'anysearch-status-label' }, runtimeLabel),
                        ]),
                        h('p', { key: 'failure', className: 'anysearch-note' }, failureLine),
                        quotaHint === undefined
                          ? null
                          : h('p', { key: 'quota', className: 'anysearch-note' }, quotaHint),
                        runtimeValue.unavailableReason === undefined
                          ? null
                          : h(
                              'p',
                              { key: 'reason', className: 'anysearch-note' },
                              `${t('statusReason')}${runtimeValue.unavailableReason}`,
                            ),
                        h('p', { key: 'hint', className: 'anysearch-note' }, t('statusHint')),
                      ])
                    : h('p', { key: 'loading', className: 'anysearch-note' }, t('statusLoading')),
              ]),
            ])

        // One card for the one logical group this row pages over: the card head
        // names the group, the body is the sunken surface its editable field sits
        // on. Save and Clear stay outside the card, where the native forms put
        // their actions — a card is the object, the buttons act on the whole page.
        return h('div', { key: 'page', className: 'anysearch-page' }, [
          h('section', { key: 'card', className: 'anysearch-card' }, [
            h('div', { key: 'head', className: 'anysearch-card-head' }, [
              h('div', { key: 'text', className: 'anysearch-card-text' }, [
                h('h4', { key: 'title', className: 'anysearch-card-title' }, t('credentialGroup')),
                h('p', { key: 'hint', className: 'anysearch-hint' }, t('summary')),
              ]),
            ]),
            h('div', { key: 'body', className: 'anysearch-card-body' }, [
              status,
              showForm
                ? h(SecretFieldWithPlaceholder, {
                    key: 'key',
                    text: staged,
                    placeholder: keyPlaceholder,
                    fieldProps: {
                      id: 'anysearch-api-key',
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
                    },
                  })
                : null,
              showForm && !credential.writable
                ? h('p', { key: 'readonly', role: 'status', className: 'anysearch-note' }, t('readOnly'))
                : null,
              showForm
                ? h('p', { key: 'get-key', className: 'anysearch-note' }, [
                    `${t('apiKeyGetHint')} `,
                    h(
                      'a',
                      {
                        key: 'get-key-link',
                        className: 'anysearch-link',
                        href: API_KEYS_URL,
                        target: '_blank',
                        rel: 'noreferrer noopener',
                      },
                      t('apiKeyGet'),
                    ),
                  ])
                : null,
            ]),
          ]),
          showForm
            ? h('div', { key: 'actions', className: 'anysearch-actions' }, [
                h(
                  Button,
                  {
                    key: 'save',
                    variant: 'primary',
                    size: 'sm',
                    disabled: blocked,
                    onClick: () => {
                      // An empty field is not a write: removing a key is the
                      // Clear control's job, and writing '' would be a
                      // destructive no-op nobody asked for.
                      if (!dirty) return
                      void settle(() => props.setKey(ref, staged.trim()), 'save')
                    },
                  },
                  busy ? t('saving') : t('save'),
                ),
                ...clearActions(),
              ])
            : null,
          notice === ''
            ? null
            : h(
                'p',
                {
                  key: 'notice',
                  role: 'status',
                  className: phase === 'failed' ? 'anysearch-error' : 'anysearch-note',
                },
                notice,
              ),
          runtimeCard,
        ])
      }

      /**
       * Required Client services. `remote` and `remote.credentials` must be
       * declared: reading `ctx.remote` without them throws, and this page has
       * nothing to show if that happens.
       */
      /**
       * The plugin page's provider card: which provider the native `web_search`
       * and `web_fetch` resolve, which layer names that selection, and the one
       * reversible switch. Reads ride the official settings mirror; the write
       * rides that form's own revision-fenced queue, so a concurrent edit is
       * refused and re-read instead of being silently overwritten.
       *
       * The native web entry is discovered from the mirror schema on every read,
       * so a deployment that never composes it renders nothing here — the card
       * stays invisible rather than guessing an entry id that may not exist.
       */
      function createWebSourceSection(
        forms: ConfigFormsService,
        translate: (key: string) => string,
      ): (props: DetailSectionProps) => unknown {
        function WebSourceSection(props: DetailSectionProps) {
          const subject = props === undefined ? undefined : props.subject?.pkg
          const active =
            subject === PACKAGE ||
            (typeof subject === 'object' && subject !== null && subject.name === PACKAGE)

          function read(): ConfigFormSnapshot {
            if (!active) return ABSENT_SNAPSHOT
            const mirror = forms.describe()
            // The mirror loads nothing until someone asks: the official forms do
            // this inside `get()`, which cannot run before the entry is found.
            // Without this line discovery would wait on a document nobody ever
            // requests, and the card would report "unavailable" forever on a
            // deployment that serves the form just fine.
            void mirror.ensure()
            const state = mirror.getSnapshot()
            if (state.view === undefined) {
              return state.status === 'error' ? ABSENT_SNAPSHOT : LOADING_SNAPSHOT
            }
            const entry = webEntryOf(forms)
            return entry === undefined ? ABSENT_SNAPSHOT : forms.get(entry).getSnapshot()
          }
          // Identity changes on purpose: discovery depends on the mirror, the
          // values on the entry's form, and the entry can start being served
          // later. React re-subscribes when this changes, which is exactly the
          // refresh this card needs (both stores are cheap and local).
          function subscribe(listener: () => void): () => void {
            const offMirror = forms.describe().subscribe(listener)
            const entry = active ? webEntryOf(forms) : undefined
            if (entry === undefined) return offMirror
            const offForm = forms.get(entry).subscribe(listener)
            return () => {
              offMirror()
              offForm()
            }
          }

          const snapshot = useSyncExternalStore(subscribe, read)
          const [busy, setBusy] = useState(false)
          const [failure, setFailure] = useState('')

          // Another plugin's page: nothing to say, and nothing to leave behind.
          if (!active) return null
          if (snapshot.status === 'absent') {
            // Our own page, but the Host serves no web-selection form. Say so:
            // a silent empty render would make a missing seam indistinguishable
            // from a card that was never built.
            return h(
              'p',
              { role: 'status', className: 'anysearch-status-note' },
              translate('webSourceUnavailable'),
            )
          }
          if (snapshot.status === 'loading') {
            return h(
              'p',
              { role: 'status', className: 'anysearch-status-note' },
              translate('webSourceLoading'),
            )
          }

          const source = webSourceOf(snapshot)
          // One native description-list row: a max-content label column, the
          // value on the same baseline, and the grid's own 14px column gap.
          const fact = (label: string, value: string) => h(
            'div',
            { key: label },
            [
              h('dt', { key: 'label' }, label),
              h('dd', { key: 'value', title: value }, value),
            ],
          )
          const current = (value: string) => (value === '' ? translate('webSourceNone') : value)
          const readOnly = snapshot.writable === false

          // The composed value (bundle layers) is what the profile override sits
          // on. The native Web-search switch clears the override when a selection
          // equals it, instead of storing a copy — so switching back to AnySearch
          // removes the profile entry rather than pinning the same value twice.
          const composed = {
            searchProvider: fieldOf(snapshot.base, 'searchProvider'),
            fetchProvider: fieldOf(snapshot.base, 'fetchProvider'),
          }
          const target = source.pointing
            ? { searchProvider: OFFICIAL_PROVIDERS.searchProvider, fetchProvider: OFFICIAL_PROVIDERS.fetchProvider }
            : { searchProvider: ANYSEARCH_PROVIDER, fetchProvider: ANYSEARCH_PROVIDER }
          const opsFor = (next: { searchProvider: string; fetchProvider: string }): ConfigFormOp[] => {
            const ops: ConfigFormOp[] = []
            for (const field of ['searchProvider', 'fetchProvider'] as const) {
              const value = next[field]
              ops.push(
                value === composed[field] && composed[field] !== ''
                  ? { op: 'unset', path: [field] }
                  : { op: 'set', path: [field], value },
              )
            }
            return ops
          }

          async function switchProviders(): Promise<void> {
            const entry = webEntryOf(forms)
            if (entry === undefined) return
            setBusy(true)
            setFailure('')
            try {
              // One atomic mutation: both fields apply under one revision fence,
              // so search and fetch can never end up on different providers.
              // A refusal means someone else wrote first; the form re-reads and
              // the copy says the state may have moved.
              const accepted = await forms.get(entry).mutate(opsFor(target))
              if (!accepted) setFailure(translate('webSourceRefused'))
            } catch {
              // The page owns the wording, not the Host's raw error: a stack-ish
              // sentence here is developer copy on a user surface.
              setFailure(translate('webSourceRefused'))
            } finally {
              setBusy(false)
            }
          }

          // Native status-panel idiom (the voice-input card): the action lives at
          // the top right of the title row, and the state that would replace it
          // collapses to one note line at the bottom of the panel. The action is
          // two-way: to AnySearch, or back to the native Search API pair.
          const canSwitch = Button !== undefined && !readOnly
          const action = canSwitch
            ? h('div', { key: 'action', className: 'anysearch-status-action' }, h(
                Button,
                {
                  key: 'switch',
                  variant: 'outline',
                  size: 'sm',
                  disabled: busy,
                  onClick: () => {
                    void switchProviders()
                  },
                },
                busy
                  ? translate('webSourceBusy')
                  : source.pointing
                    ? translate('webSourceRestore')
                    : translate('webSourceSwitch'),
              ))
            : null
          const note = readOnly ? translate('webSourceReadOnly') : translate('webSourceHint')

          return h(
            'section',
            { key: 'web-source', className: 'anysearch-card', 'aria-label': translate('webSourceTitle') },
            [
              h(
                'div',
                { key: 'head', className: 'anysearch-status-head' },
                [
                  h('h3', { key: 'title', className: 'anysearch-status-title' }, translate('webSourceTitle')),
                  action,
                ],
              ),
              h(
                'div',
                {
                  key: 'panel',
                  className: 'anysearch-card-body',
                },
                [
                  // Lead line first: the panel opens with what the reader needs to
                  // know, then the facts, then one note — the native order.
                  h(
                    'p',
                    { key: 'verdict', className: 'anysearch-lead' },
                    source.pointing ? translate('webSourceAnysearch') : translate('webSourceOther'),
                  ),
                  h(
                    'dl',
                    { key: 'facts', className: 'anysearch-facts' },
                    [
                      fact(translate('webSourceSearch'), current(source.search)),
                      fact(translate('webSourceFetch'), current(source.fetch)),
                      fact(
                        translate('webSourceLayer'),
                        source.overridden ? translate('webSourceProfile') : translate('webSourceBundle'),
                      ),
                    ],
                  ),
                  h('p', { key: 'note', className: 'anysearch-status-note' }, note),
                  failure === ''
                    ? null
                    : h('p', { key: 'failure', role: 'alert', className: 'anysearch-error' }, failure),
                ],
              ),
            ],
          )
        }

        return WebSourceSection
      }

      const inject = ['slots', 'locale', 'remote', 'remote.credentials', 'configForms']

      /**
       * Register the row page and the copy it renders. Every credential action
       * takes the reference as an argument: the page resolves it from the row's
       * own configuration, which the owner hands over as a prop.
       */
      async function apply(ctx: ClientContext): Promise<void> {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), `${PACKAGE}: dictionaries`)
        // The page's own chrome: one sheet for both contributions, removed when
        // this plugin's fiber goes away.
        ctx.effect(() => injectStyles(), `${PACKAGE}: styles`)
        // The status Remote is an enhancement: a host that does not expose the
        // Typert client seam still gets the credential form, just not the live
        // availability card. Mount before registering slots so the injected
        // actions either carry a working reader or omit it entirely.
        let loadStatus: (() => Promise<StatusSnapshot>) | undefined
        const remote = ctx.remote
        if (remote !== undefined && typeof remote.$mount === 'function') {
          try {
            await remote.$mount(STATUS_CONTRIBUTION)
            const statusRemote = typeof ctx.get === 'function'
              ? ctx.get('remote.anysearchStatus') as StatusRemote | undefined
              : undefined
            if (statusRemote !== undefined) {
              loadStatus = async () => {
                const result = unwrap(await statusRemote.status(), 'anysearchStatus.status')
                if (result?.value === undefined) throw new Error('AnySearch status returned no value')
                return result.value
              }
            }
          } catch {
            // A host without Typert or with a conflicting namespace keeps the
            // credential UI; only the optional status card is unavailable.
            loadStatus = undefined
          }
        }
        const actions = {
          t,
          describe: (ref: string) => readCredential(ctx, ref),
          setKey: async (ref: string, value: string) => {
            unwrap(await credentialsSeam(ctx).set(ref, value), 'credentials.set')
          },
          clearKey: async (ref: string) => {
            unwrap(await credentialsSeam(ctx).unset(ref), 'credentials.unset')
          },
          ...loadStatus === undefined ? {} : { loadStatus },
        }
        // `slots.inject` rather than a bare `register`: the Plugins page declares
        // `plugins.row.config` when it mounts, which can follow this activation.
        ctx.slots.inject('plugins.row.config', () =>
          ctx.slots.register(
            {
              name: 'plugins.row.config',
              key: ROW_KEY,
              locale: NS,
              inject: () => actions,
            },
            ApiKeyCard,
          ),
        )
        // The provider card is an enhancement, not a prerequisite: a deployment
        // whose settings UI serves no shared configuration form (older DSH)
        // simply never registers it, and the Settings page keeps working.
        const forms = ctx.configForms
        let webSourceSection: ((props: DetailSectionProps) => unknown) | undefined
        if (forms !== undefined && typeof forms.get === 'function' && typeof forms.describe === 'function') {
          const section = createWebSourceSection(forms, t)
          webSourceSection = section
          ctx.slots.inject('plugins.detail.section', () =>
            ctx.slots.register(
              {
                name: 'plugins.detail.section',
                id: `${PACKAGE}.web-source`,
                order: 50,
                locale: NS,
              },
              section,
            ),
          )
        }
        // The established DSH pattern for plugin configuration: a labeled
        // Settings section, not only the small row chevron on the Plugins page.
        // Popular DSH plugins (Lark, Vision Toolkit, ImageGen, DirectorX) all
        // expose their key forms here.
        function AnySearchSettingsSection(props: CardProps): unknown {
          return h('div', { className: 'anysearch-settings' }, [
            h('header', { key: 'head', className: 'anysearch-settings-head' }, [
              h('h2', { key: 'title', className: 'anysearch-settings-title' }, t('settingsTitle')),
              h('p', { key: 'hint', className: 'anysearch-settings-hint' }, t('settingsHint')),
            ]),
            h(ApiKeyCard, { ...props, view: 'page', fixedRef: DEFAULT_API_KEY_REF }),
            webSourceSection === undefined
              ? null
              : h(webSourceSection, { subject: { pkg: PACKAGE }, ...props }),
          ])
        }
        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            {
              name: 'settings.section',
              id: 'anysearch',
              order: 40,
              label: () => t('nav'),
              locale: NS,
              inject: () => actions,
            },
            AnySearchSettingsSection,
          ),
        )
      }

      return { inject, apply }
    },
  })
})()
