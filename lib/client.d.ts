/** Shared HTTP client for every AnySearch provider and tool operation. */
import type { AnySearchDomainsResponse, AnySearchExtractRequest, AnySearchExtractResponse, AnySearchSearchRequest, AnySearchSearchResponse, AnySearchSubDomainsResponse } from './types.ts';
export { ANYSEARCH_DSH_CLIENT_ID } from './version.ts';
/** Public AnySearch API origin. */
export declare const ANYSEARCH_DEFAULT_BASE_URL = "https://api.anysearch.com";
/** Public AnySearch sign-up page linked from anonymous-quota remediation. */
export declare const ANYSEARCH_SIGNUP_URL = "https://anysearch.com";
/** AnySearch operation names retained in safe diagnostics. */
export type AnySearchOperation = 'search' | 'extract' | 'domains' | 'sub_domains';
/** One read of the API key together with the reference it was read from. */
export interface CredentialResolution {
    /** The key; `undefined` uses anonymous access. */
    key: string | undefined;
    /** Credential reference the key was read from. */
    reference: string;
}
/** Resolved AnySearch client configuration. */
export interface AnySearchClientOptions {
    /**
     * Resolve the key and its reference in one step. Preferred over
     * `resolveApiKey`/`apiKeyReference`: when the reference is live configuration
     * that can be re-pointed while a request is in flight, reading the key under
     * one reference and then validating it against a second read of another is a
     * race the caller cannot see — the key is attributed to the wrong reference,
     * and the placeholder guard may compare against a value that never applied.
     */
    resolveCredential?: () => Promise<CredentialResolution>;
    /** Resolve the API key for one operation; `undefined` uses anonymous access. */
    resolveApiKey?: () => Promise<string | undefined>;
    /** Credential reference whose literal value must never be sent as an API key. */
    apiKeyReference?: string;
    /** API base URL; public paths are appended to its pathname. */
    baseURL: string;
}
/** Last upstream failure retained for diagnostics and UI status. */
export interface AnySearchClientStatus {
    /** Operation that failed. */
    operation: AnySearchOperation;
    /** Upstream HTTP status. */
    httpStatus: number;
    /** Stable AnySearch business error code, when supplied. */
    errorCode?: string;
    /** Authentication mode used for the failed request. */
    authentication?: 'anonymous' | 'credential';
    /** AnySearch request id, when supplied. */
    requestId?: string;
    /** Upstream retry delay, when supplied. */
    retryAfter?: string;
}
/** Safe HTTP and credential failure surfaced by the shared client. */
export declare class AnySearchClientError extends Error {
    /** Failure category used by Harness adapters. */
    readonly kind: 'aborted' | 'provider';
    /** Operation that failed. */
    readonly operation: AnySearchOperation;
    /** Upstream HTTP status when a response arrived. */
    readonly httpStatus?: number;
    /** Authentication mode used for an upstream response. */
    readonly authentication?: 'anonymous' | 'credential';
    /** AnySearch request id when the response supplied one. */
    readonly requestId?: string;
    /** Upstream retry delay retained for diagnostics; the client never retries. */
    readonly retryAfter?: string;
    /** Stable AnySearch business error code when the response supplied one. */
    readonly errorCode?: string;
    constructor(message: string, options: {
        kind?: 'aborted' | 'provider';
        operation: AnySearchOperation;
        httpStatus?: number;
        authentication?: 'anonymous' | 'credential';
        requestId?: string;
        retryAfter?: string;
        errorCode?: string;
        cause?: unknown;
    });
}
/** HTTP client shared by the native Provider and AnySearch-specific tools. */
export declare class AnySearchClient {
    private readonly options;
    /** Credential identity (`''` for anonymous access) behind the recorded failure. */
    private failedCredential;
    /** Epoch milliseconds after which the next request probes a rejected credential again. */
    private unavailableUntil;
    /** Why the client is in a credential cooldown, if it is. */
    private unavailableReason;
    /** Last upstream failure retained for diagnostics; cleared by the next success. */
    private lastFailureValue;
    constructor(options: AnySearchClientOptions);
    /**
     * Whether this provider can currently serve requests.
     *
     * A well-formed base URL is required. A rejected credential (HTTP 401/403)
     * starts a short cooldown so the same broken key is not retried on every
     * call; the client then probes again. Quota exhaustion (402) is deliberately
     * not a cooldown: the provider stays callable so every call returns the
     * actionable registration message, and a newly configured key is observed
     * immediately.
     */
    available(): boolean;
    /** Why the client is in a credential cooldown, if it is. */
    unavailable(): string | undefined;
    /** Last upstream failure retained for diagnostics; cleared by the next success. */
    lastFailure(): AnySearchClientStatus | undefined;
    /** Execute one search and validate its complete response. */
    search(request: AnySearchSearchRequest, signal?: AbortSignal): Promise<AnySearchSearchResponse>;
    /** Extract and validate the cleaned content of one public HTTP(S) URL. */
    extract(request: AnySearchExtractRequest, signal?: AbortSignal): Promise<AnySearchExtractResponse>;
    /** List all top-level domains in the dynamic capability catalog. */
    listDomains(signal?: AbortSignal): Promise<AnySearchDomainsResponse>;
    /** Read detailed capabilities for the supplied ordered domain names. */
    getSubDomains(domains: readonly string[], signal?: AbortSignal): Promise<AnySearchSubDomainsResponse>;
    private request;
    /** Send one validated request under the credential resolved for this operation. */
    private send;
    /**
     * The key resolution the configured callback pair describes: `resolveCredential`
     * when the wiring supplies it, otherwise one call of `resolveApiKey` labelled
     * with the static `apiKeyReference`.
     */
    private readCredential;
    /** Drop a recorded failure; called once a request succeeds. */
    private clearFailure;
    /** Remember the credential being used, dropping a failure recorded for another one. */
    private noteCredential;
    /** Record the failure and start a credential cooldown when it proves the key cannot work. */
    private recordFailure;
    private resolveApiKey;
}
