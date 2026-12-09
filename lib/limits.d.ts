/** Cooperative deadline advertised by every AnySearch-specific tool. */
export declare const ANYSEARCH_TOOL_TIMEOUT_MS = 60000;
/** HTTP deadline kept below the tool budget so failures can settle cleanly. */
export declare const ANYSEARCH_HTTP_TIMEOUT_MS = 55000;
/** Maximum cleaned page content retained in one canonical search response. */
export declare const MAX_CANONICAL_CONTENT_CHARS = 200000;
/** Maximum upstream-controlled error detail retained in one failure message. */
export declare const MAX_UPSTREAM_ERROR_CHARS = 2000;
/**
 * Cooldown after a credential-level failure (HTTP 401/403) before the next
 * probe. Long enough to stop a broken key from being retried on every call,
 * short enough that a rotated credential recovers without a restart.
 */
export declare const ANYSEARCH_AUTH_COOLDOWN_MS = 30000;
/** Upper bound for a server-provided `retry-after` credential cooldown. */
export declare const ANYSEARCH_AUTH_MAX_COOLDOWN_MS: number;
