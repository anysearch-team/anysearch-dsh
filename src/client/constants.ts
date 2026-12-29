import { ANYSEARCH_DSH_VERSION } from '../version'

/** Package name; also the id this Client artifact registers its factory under. */
export const PACKAGE = '@anysearch/anysearch-dsh'

/** Currently loaded plugin version mirrored from `src/version.ts`. */
export const CURRENT_PLUGIN_VERSION = ANYSEARCH_DSH_VERSION

/** Recommended CLI upgrade command when host auto-update is unavailable or fails. */
export const UPDATE_COMMAND = 'dsh plugin --profile web add @anysearch/anysearch-dsh@latest'

/** npm registry metadata endpoint used only when host `pluginManager.listVersions` is unavailable. */
export const NPM_LATEST_URL = 'https://registry.npmjs.org/@anysearch%2Fanysearch-dsh/latest'

/** Cache TTL (ms) for plugin update checks across client surfaces. */
export const UPDATE_CHECK_TTL_MS = 5 * 60_000

/** Network timeout (ms) for fallback registry metadata check. */
export const UPDATE_FETCH_TIMEOUT_MS = 5_000

/** Row id declared by `cordis.patch.yml` for the AnySearch plugin entry. */
export const ROW_ID = 'web-search-anysearch'

/** `plugins.row.config` key: `<package name>#<row id>`. */
export const ROW_KEY = `${PACKAGE}#${ROW_ID}`

/** Default credential reference name, matching Host `src/index.ts`. */
export const DEFAULT_API_KEY_REF = 'ANYSEARCH_API_KEY'

/** Default AnySearch API base URL, matching Host `src/client.ts`. */
export const DEFAULT_BASE_URL = 'https://api.anysearch.com'

/** Default max rendered characters per advanced tool operation, matching Host `src/tools/search.ts`. */
export const DEFAULT_MAX_RENDERED_CHARS = 12_000

/** Public console page for creating and rotating AnySearch API keys. */
export const API_KEYS_URL = 'https://www.anysearch.com/console/api-keys'

/** Public AnySearch sign-up page. */
export const SIGNUP_URL = 'https://www.anysearch.com'

/** Dictionary namespace owned by this client bundle. */
export const NS = 'settings.anysearchApiKey'

/** This plugin's provider id registered on Host `ctx.web`. */
export const ANYSEARCH_PROVIDER = 'anysearch'

/** Known native DSH provider presets for `web.searchProvider` + `web.fetchProvider`. */
export const PROVIDER_PRESETS = {
  anysearch: {
    id: 'anysearch',
    searchProvider: 'anysearch',
    fetchProvider: 'anysearch',
  },
  deepseekOfficial: {
    id: 'deepseek-official',
    searchProvider: 'deepseek-official',
    fetchProvider: 'http',
  },
  deepseekSearchApi: {
    id: 'deepseek-search-api',
    searchProvider: 'deepseek-search-api',
    fetchProvider: 'deepseek-fetch-api',
  },
} as const

/** Known placeholder values that must never be stored as real API keys. */
export const API_KEY_PLACEHOLDERS = new Set([
  'ANYSEARCH_API_KEY',
  'as_sk_your_key',
])

/**
 * Client face of the AnySearch Host Remote (`anysearchStatus/status` &
 * `anysearchStatus/verify`). The Host manifest owns strict validation;
 * the browser uses `src-json` so no schema runtime is shipped to the client.
 */
export const STATUS_CONTRIBUTION = Object.freeze({
  package: PACKAGE,
  descriptors: [
    Object.freeze({
      id: `${PACKAGE}#anysearchStatus/status`,
      service: 'anysearchStatus',
      namespace: 'anysearchStatus',
      method: 'status',
      invocation: Object.freeze({ kind: 'direct' }),
      parameters: Object.freeze([]),
      result: Object.freeze({ mode: 'src-json' }),
    }),
    Object.freeze({
      id: `${PACKAGE}#anysearchStatus/verify`,
      service: 'anysearchStatus',
      namespace: 'anysearchStatus',
      method: 'verify',
      invocation: Object.freeze({ kind: 'direct' }),
      parameters: Object.freeze([]),
      result: Object.freeze({ mode: 'src-json' }),
    }),
  ],
})

/** DOM `<style>` id owned by this client plugin. */
export const STYLE_ID = 'anysearch-client-styles'
