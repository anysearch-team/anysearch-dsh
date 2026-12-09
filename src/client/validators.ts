import { API_KEY_PLACEHOLDERS } from './constants'

/** Printable ASCII excluding spaces, matching DSH credential charset hygiene. */
const LEGAL_API_KEY = /^[\x21-\x7E]+$/

/** Pasted `.env` assignment line such as `ANYSEARCH_API_KEY=as_sk_...`. */
const ENV_LINE = /^[A-Z][A-Z0-9_]*=[^=]/

/** Pasted Authorization header prefix such as `Bearer as_sk_...`. */
const BEARER_PREFIX = /^bearer\s+/i

function isWrappedInQuotes(value: string): boolean {
  const first = value[0]
  if (first !== '"' && first !== "'" && first !== '`') return false
  return value.length > 1 && value.endsWith(first)
}

/** Validation failure copy key for a drafted API key. */
export type ApiKeyValidationError =
  | 'keyBlank'
  | 'keyBearerPrefix'
  | 'keyEnvLine'
  | 'keyQuoted'
  | 'keyPlaceholder'
  | 'keyIllegalCharacters'

/**
 * Validate a drafted API key in the browser before persisting it.
 *
 * An empty field is valid (means "keep current key"); whitespace-only input is
 * rejected rather than silently discarded.
 */
export function validateApiKeyDraft(draft: string, activeRef: string): ApiKeyValidationError | undefined {
  if (draft.length === 0) return undefined
  const trimmed = draft.trim()
  if (trimmed.length === 0) return 'keyBlank'
  if (BEARER_PREFIX.test(trimmed)) return 'keyBearerPrefix'
  if (ENV_LINE.test(trimmed)) return 'keyEnvLine'
  if (isWrappedInQuotes(trimmed)) return 'keyQuoted'
  if (trimmed === activeRef.trim() || API_KEY_PLACEHOLDERS.has(trimmed)) return 'keyPlaceholder'
  if (!LEGAL_API_KEY.test(trimmed)) return 'keyIllegalCharacters'
  return undefined
}

/** Validation failure copy key for `baseURL` in Advanced Settings. */
export type BaseUrlValidationError =
  | 'advancedBaseUrlInvalid'
  | 'advancedBaseUrlProtocol'
  | 'advancedBaseUrlCredentials'

/** Validate an optional custom `baseURL`. Blank restores the default endpoint. */
export function validateBaseUrlDraft(draft: string): BaseUrlValidationError | undefined {
  const trimmed = draft.trim()
  if (trimmed.length === 0) return undefined
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return 'advancedBaseUrlInvalid'
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'advancedBaseUrlProtocol'
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return 'advancedBaseUrlCredentials'
  }
  return undefined
}

/** Validate `maxRenderedContentChars` input. Blank restores the default budget. */
export function validateMaxCharsDraft(draft: string): 'advancedMaxCharsInvalid' | undefined {
  const trimmed = draft.trim()
  if (trimmed.length === 0) return undefined
  if (!/^\d+$/.test(trimmed)) return 'advancedMaxCharsInvalid'
  const num = Number(trimmed)
  if (!Number.isSafeInteger(num) || num < 1) return 'advancedMaxCharsInvalid'
  return undefined
}
