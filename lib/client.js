/** Shared HTTP client for every AnySearch provider and tool operation. */
import { ANYSEARCH_DSH_CLIENT_ID } from "./version.js";
import { ANYSEARCH_AUTH_COOLDOWN_MS, ANYSEARCH_AUTH_MAX_COOLDOWN_MS, ANYSEARCH_HTTP_TIMEOUT_MS, MAX_CANONICAL_CONTENT_CHARS, MAX_UPSTREAM_ERROR_CHARS, } from "./limits.js";
export { ANYSEARCH_DSH_CLIENT_ID } from "./version.js";
/** Public AnySearch API origin. */
export const ANYSEARCH_DEFAULT_BASE_URL = 'https://api.anysearch.com';
/** Public AnySearch sign-up page linked from anonymous-quota remediation. */
export const ANYSEARCH_SIGNUP_URL = 'https://www.anysearch.com';
const API_KEY_PLACEHOLDERS = new Set([
    'ANYSEARCH_API_KEY',
    'as_sk_your_key',
]);
/**
 * HTTP statuses that describe a credential which will keep failing until it
 * changes. Quota exhaustion (402) is deliberately absent: the provider must stay
 * callable so every call returns the actionable registration message and a newly
 * configured key is observed immediately. The host treats an unavailable
 * provider as a hard refusal and never falls back, so gating 402 would hide the
 * message and prevent the very request that could clear the state.
 */
const CREDENTIAL_HTTP_STATUSES = new Set([401, 403]);
/**
 * Business codes that describe one target rather than the credential. A blocked
 * Extract URL must not disable search or other fetches.
 */
const NON_CREDENTIAL_ERROR_CODES = new Set([
    'invalid_extract_url',
    'extract_target_blocked',
    'extract_content_too_large',
    'extract_unsupported_content',
    'extract_proxy_unavailable',
]);
/** Safe HTTP and credential failure surfaced by the shared client. */
export class AnySearchClientError extends Error {
    /** Failure category used by Harness adapters. */
    kind;
    /** Operation that failed. */
    operation;
    /** Upstream HTTP status when a response arrived. */
    httpStatus;
    /** Authentication mode used for an upstream response. */
    authentication;
    /** AnySearch request id when the response supplied one. */
    requestId;
    /** Upstream retry delay retained for diagnostics; the client never retries. */
    retryAfter;
    /** Stable AnySearch business error code when the response supplied one. */
    errorCode;
    constructor(message, options) {
        super(message, options.cause === undefined ? undefined : { cause: options.cause });
        this.name = 'AnySearchClientError';
        this.kind = options.kind ?? 'provider';
        this.operation = options.operation;
        if (options.httpStatus !== undefined)
            this.httpStatus = options.httpStatus;
        if (options.authentication !== undefined)
            this.authentication = options.authentication;
        if (options.requestId !== undefined)
            this.requestId = options.requestId;
        if (options.retryAfter !== undefined)
            this.retryAfter = options.retryAfter;
        if (options.errorCode !== undefined)
            this.errorCode = options.errorCode;
    }
}
/** HTTP client shared by the native Provider and AnySearch-specific tools. */
export class AnySearchClient {
    options;
    /**
     * Monotonic generation incremented whenever credentials change or are
     * invalidated. Prevents an in-flight failure from an older credential from
     * writing a cooldown or stale failure over a newer credential.
     */
    credentialEpoch = 0;
    /** Last credential identity (`''` for anonymous access) observed in-flight. */
    lastCredential;
    /** Credential identity (`''` for anonymous access) behind the recorded failure. */
    failedCredential;
    /** Epoch milliseconds after which the next request probes a rejected credential again. */
    unavailableUntil;
    /** Why the client is in a credential cooldown, if it is. */
    unavailableReason;
    /** Last upstream or transport failure retained for diagnostics; cleared by the next success. */
    lastFailureValue;
    constructor(options) {
        this.options = options;
    }
    /** Current effective API base URL. */
    baseURL() {
        return this.options.resolveBaseURL?.() ?? this.options.baseURL;
    }
    /**
     * Clear any active credential cooldown and recorded failure immediately when
     * the underlying credential store updates (e.g. `credentials/reference-updated`),
     * and advance the epoch so late in-flight failures from the previous key cannot
     * re-poison the new credential.
     */
    invalidateCredential() {
        this.credentialEpoch += 1;
        this.lastCredential = undefined;
        this.clearFailure();
    }
    /**
     * Whether this provider can currently serve requests.
     *
     * A well-formed base URL is required. A rejected credential (HTTP 401/403)
     * starts a short cooldown so the same broken key is not retried on every
     * call; updating the credential clears the cooldown immediately, and the
     * client otherwise probes again once the window elapses. Quota exhaustion
     * (402) is deliberately not a cooldown: the provider stays callable so every
     * call returns the actionable registration message, and a newly configured
     * key is observed immediately.
     */
    available() {
        return endpoint(this.baseURL(), '/v1/search') !== undefined
            && (this.unavailableUntil === undefined || Date.now() >= this.unavailableUntil);
    }
    /** Why the client is in a credential cooldown, if it is. */
    unavailable() {
        if (endpoint(this.baseURL(), '/v1/search') === undefined) {
            return 'AnySearch base URL is invalid';
        }
        if (this.unavailableUntil === undefined || Date.now() >= this.unavailableUntil)
            return undefined;
        return this.unavailableReason;
    }
    /** Epoch milliseconds when the active credential cooldown expires, if currently cooling down. */
    unavailableUntilEpoch() {
        if (endpoint(this.baseURL(), '/v1/search') === undefined)
            return undefined;
        if (this.unavailableUntil === undefined || Date.now() >= this.unavailableUntil)
            return undefined;
        return this.unavailableUntil;
    }
    /** Last upstream or transport failure retained for diagnostics; cleared by the next success. */
    lastFailure() {
        return this.lastFailureValue;
    }
    /**
     * Execute one explicit, user-triggered connectivity and authentication probe
     * against `GET /v1/domains`. Lightweight and does not burn search quota.
     */
    async verify(signal) {
        const startedAt = Date.now();
        const currentBaseURL = this.baseURL();
        const url = endpoint(currentBaseURL, '/v1/domains');
        if (url === undefined) {
            return {
                ok: false,
                authentication: 'anonymous',
                latencyMs: 0,
                baseURL: currentBaseURL,
                message: 'AnySearch base URL is invalid',
                checkedAt: Date.now(),
            };
        }
        let credential;
        try {
            credential = await this.resolveApiKey('domains', signal);
        }
        catch (error) {
            const checkedAt = Date.now();
            if (error instanceof AnySearchClientError && error.kind !== 'aborted') {
                this.recordFailure('domains', error, undefined, this.credentialEpoch);
            }
            return {
                ok: false,
                authentication: 'credential',
                latencyMs: Math.max(0, checkedAt - startedAt),
                baseURL: currentBaseURL,
                message: error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300),
                checkedAt,
            };
        }
        const authentication = credential === undefined ? 'anonymous' : 'credential';
        const epoch = this.noteCredential(credential);
        try {
            const envelope = await this.send(url, 'domains', { method: 'GET' }, credential, signal);
            const parsed = parseOperationData('domains', envelope, parseDomainsData);
            if (epoch === this.credentialEpoch) {
                const keepAnonymousQuota = authentication === 'anonymous'
                    && this.lastFailureValue?.httpStatus === 402
                    && this.lastFailureValue.authentication === 'anonymous';
                if (!keepAnonymousQuota) {
                    this.clearFailure();
                }
            }
            const checkedAt = Date.now();
            return {
                ok: true,
                authentication,
                latencyMs: Math.max(0, checkedAt - startedAt),
                baseURL: currentBaseURL,
                domainCount: parsed.domains.length,
                ...parsed.requestId === undefined ? {} : { requestId: parsed.requestId },
                checkedAt,
            };
        }
        catch (error) {
            this.recordFailure('domains', error, credential, epoch);
            const checkedAt = Date.now();
            if (error instanceof AnySearchClientError) {
                return {
                    ok: false,
                    authentication,
                    latencyMs: Math.max(0, checkedAt - startedAt),
                    baseURL: currentBaseURL,
                    ...error.httpStatus === undefined ? {} : { httpStatus: error.httpStatus },
                    ...error.errorCode === undefined ? {} : { errorCode: error.errorCode },
                    ...error.requestId === undefined ? {} : { requestId: error.requestId },
                    message: error.message.slice(0, 300),
                    checkedAt,
                };
            }
            return {
                ok: false,
                authentication,
                latencyMs: Math.max(0, checkedAt - startedAt),
                baseURL: currentBaseURL,
                message: (error instanceof Error ? error.message : String(error)).slice(0, 300),
                checkedAt,
            };
        }
    }
    /** Execute one search and validate its complete response. */
    async search(request, signal) {
        const envelope = await this.request('/v1/search', 'search', {
            method: 'POST',
            body: JSON.stringify({
                query: request.query,
                ...request.maxResults !== undefined ? { max_results: request.maxResults } : {},
                ...request.tag !== undefined ? { tag: request.tag } : {},
                ...request.params !== undefined ? { params: request.params } : {},
                ...request.zone !== undefined ? { zone: request.zone } : {},
                ...request.language !== undefined ? { language: request.language } : {},
            }),
        }, signal);
        return parseOperationData('search', envelope, parseSearchData);
    }
    /** Extract and validate the cleaned content of one public HTTP(S) URL. */
    async extract(request, signal) {
        const envelope = await this.request('/v1/extract', 'extract', {
            method: 'POST',
            body: JSON.stringify({ url: request.url }),
        }, signal);
        return parseOperationData('extract', envelope, parseExtractData);
    }
    /** List all top-level domains in the dynamic capability catalog. */
    async listDomains(signal) {
        const envelope = await this.request('/v1/domains', 'domains', { method: 'GET' }, signal);
        return parseOperationData('domains', envelope, parseDomainsData);
    }
    /** Read detailed capabilities for the supplied ordered domain names. */
    async getSubDomains(domains, signal) {
        const query = new URLSearchParams();
        for (const domain of domains)
            query.append('domain', domain);
        const suffix = query.toString();
        const envelope = await this.request(`/v1/sub-domains${suffix.length > 0 ? `?${suffix}` : ''}`, 'sub_domains', { method: 'GET' }, signal);
        return parseOperationData('sub_domains', envelope, parseSubDomainsData);
    }
    async request(path, operation, init, signal) {
        const url = endpoint(this.baseURL(), path);
        if (url === undefined) {
            throw new AnySearchClientError('AnySearch base URL is invalid', { operation });
        }
        // Resolve the credential once and carry both it and its epoch through the
        // request. If a key rotates mid-flight, a late failure from an older epoch
        // cannot poison the newer credential's cooldown or overwrite its state.
        let credential;
        try {
            credential = await this.resolveApiKey(operation, signal);
        }
        catch (error) {
            this.recordFailure(operation, error, undefined, this.credentialEpoch);
            throw error;
        }
        const epoch = this.noteCredential(credential);
        try {
            const envelope = await this.send(url, operation, init, credential, signal);
            if (epoch === this.credentialEpoch) {
                this.clearFailure();
            }
            return envelope;
        }
        catch (error) {
            this.recordFailure(operation, error, credential, epoch);
            throw error;
        }
    }
    /** Send one validated request under the credential resolved for this operation. */
    async send(url, operation, init, credential, signal) {
        const authentication = credential === undefined ? 'anonymous' : 'credential';
        const headers = {
            'accept': 'application/json',
            'user-agent': ANYSEARCH_DSH_CLIENT_ID,
            'x-anysearch-client': ANYSEARCH_DSH_CLIENT_ID,
        };
        if (init.body !== undefined)
            headers['content-type'] = 'application/json';
        if (credential !== undefined)
            headers.authorization = `Bearer ${credential}`;
        const timeoutController = new AbortController();
        const timeout = setTimeout(() => {
            timeoutController.abort(new DOMException('AnySearch HTTP request timed out', 'TimeoutError'));
        }, ANYSEARCH_HTTP_TIMEOUT_MS);
        const requestSignal = signal === undefined
            ? timeoutController.signal
            : AbortSignal.any([signal, timeoutController.signal]);
        let response;
        try {
            response = await fetch(url, {
                method: init.method,
                redirect: 'error',
                headers,
                ...init.body === undefined ? {} : { body: init.body },
                signal: requestSignal,
            });
        }
        catch (error) {
            clearTimeout(timeout);
            if (signal?.aborted === true)
                throw aborted(operation, signal, error);
            if (timeoutController.signal.aborted)
                throw timedOut(operation, error);
            if (isAbortError(error))
                throw aborted(operation, signal, error);
            throw new AnySearchClientError(`AnySearch ${operation} request failed: ${String(error)}`, { operation, cause: error });
        }
        const retryAfter = response.headers.get('retry-after') ?? undefined;
        let value;
        try {
            value = await response.json();
        }
        catch (error) {
            if (signal?.aborted === true)
                throw aborted(operation, signal, error);
            if (timeoutController.signal.aborted)
                throw timedOut(operation, error);
            if (isAbortError(error))
                throw aborted(operation, signal, error);
            if (!response.ok) {
                throw upstreamError(operation, `API error`, response.status, authentication, undefined, retryAfter);
            }
            throw new AnySearchClientError(`AnySearch ${operation} returned invalid JSON: ${String(error)}`, {
                operation,
                httpStatus: response.status,
                ...retryAfter === undefined ? {} : { retryAfter },
                cause: error,
            });
        }
        finally {
            clearTimeout(timeout);
        }
        const diagnosticRequestId = optionalStringField(value, 'request_id');
        const diagnosticErrorCode = optionalStringField(value, 'error_code');
        if (!response.ok) {
            const message = messageField(value) ?? 'API error';
            throw upstreamError(operation, message, response.status, authentication, diagnosticRequestId, retryAfter, diagnosticErrorCode);
        }
        try {
            const envelope = record(value, 'response');
            const requestId = optionalStringRecordField(envelope, 'request_id', 'request_id');
            const code = numberField(envelope, 'code', 'code');
            const message = stringField(envelope, 'message', 'message');
            if (code !== 0) {
                throw upstreamError(operation, message.length > 0 ? message : `API error ${code}`, response.status, authentication, requestId, retryAfter, optionalStringRecordField(envelope, 'error_code', 'error_code'));
            }
            return {
                data: record(envelope.data, 'data'),
                ...requestId === undefined ? {} : { requestId },
            };
        }
        catch (error) {
            if (error instanceof AnySearchClientError)
                throw error;
            throw new AnySearchClientError(`AnySearch ${operation} returned an invalid response: ${errorMessage(error)}`, {
                operation,
                httpStatus: response.status,
                ...diagnosticRequestId === undefined ? {} : { requestId: diagnosticRequestId },
                ...retryAfter === undefined ? {} : { retryAfter },
                cause: error,
            });
        }
    }
    /**
     * The key resolution the configured callback pair describes: `resolveCredential`
     * when the wiring supplies it, otherwise one call of `resolveApiKey` labelled
     * with the static `apiKeyReference`.
     */
    readCredential() {
        const { resolveCredential, resolveApiKey, apiKeyReference } = this.options;
        if (resolveCredential !== undefined)
            return resolveCredential();
        if (resolveApiKey === undefined)
            return Promise.resolve({ key: undefined, reference: apiKeyReference ?? '' });
        return resolveApiKey().then(key => ({ key, reference: apiKeyReference ?? '' }));
    }
    /** Drop a recorded failure; called once a request succeeds. */
    clearFailure() {
        this.failedCredential = undefined;
        this.unavailableUntil = undefined;
        this.unavailableReason = undefined;
        this.lastFailureValue = undefined;
    }
    /** Remember the credential being used, advancing the epoch when it changes. */
    noteCredential(credential) {
        const value = credential ?? '';
        if ((this.lastCredential !== undefined && this.lastCredential !== value)
            || (this.failedCredential !== undefined && this.failedCredential !== value)) {
            this.credentialEpoch += 1;
            this.clearFailure();
        }
        this.lastCredential = value;
        return this.credentialEpoch;
    }
    /** Record the failure and start a credential cooldown when it proves the key cannot work. */
    recordFailure(operation, error, credential, epoch) {
        if (!(error instanceof AnySearchClientError))
            return;
        if (error.kind === 'aborted')
            return;
        // A newer credential has already replaced the one this request used: ignore
        // the stale outcome so an in-flight failure cannot poison the active key.
        if (epoch !== this.credentialEpoch)
            return;
        const status = error.httpStatus;
        if (status === undefined) {
            const kind = classifyNonHttpFailure(error.message);
            this.lastFailureValue = {
                operation,
                kind,
                ...error.authentication === undefined ? {} : { authentication: error.authentication },
                message: error.message.slice(0, 300),
            };
            return;
        }
        this.lastFailureValue = {
            operation,
            httpStatus: status,
            ...error.errorCode === undefined ? {} : { errorCode: error.errorCode },
            ...error.authentication === undefined ? {} : { authentication: error.authentication },
            ...error.requestId === undefined ? {} : { requestId: error.requestId },
            ...error.retryAfter === undefined ? {} : { retryAfter: error.retryAfter },
        };
        if (!CREDENTIAL_HTTP_STATUSES.has(status))
            return;
        // A per-target rejection says nothing about the credential: keep the
        // provider callable and let the caller report the single failed target.
        if (error.errorCode !== undefined && NON_CREDENTIAL_ERROR_CODES.has(error.errorCode))
            return;
        const cooldown = cooldownMs(error);
        this.failedCredential = credential ?? '';
        this.unavailableUntil = Date.now() + cooldown;
        this.unavailableReason = describeUnavailable(operation, error, cooldown);
    }
    async resolveApiKey(operation, signal) {
        if (signal?.aborted === true)
            throw aborted(operation, signal);
        let resolution;
        try {
            resolution = await abortable(this.readCredential(), signal);
        }
        catch (error) {
            if (isSignalAborted(signal) || isAbortError(error))
                throw aborted(operation, signal, error);
            throw new AnySearchClientError(`AnySearch ${operation} credential resolution failed: ${String(error)}`, { operation, cause: error });
        }
        const trimmed = resolution.key?.trim();
        if (trimmed === undefined || trimmed.length === 0)
            return undefined;
        if (trimmed === resolution.reference.trim() || API_KEY_PLACEHOLDERS.has(trimmed)) {
            throw new AnySearchClientError(`AnySearch ${operation} credential is a placeholder; remove it for anonymous access or configure a valid API key`, { operation });
        }
        return trimmed;
    }
}
function parseOperationData(operation, envelope, parse) {
    try {
        return parse(envelope);
    }
    catch (error) {
        throw new AnySearchClientError(`AnySearch ${operation} returned an invalid response: ${errorMessage(error)}`, {
            operation,
            ...envelope.requestId === undefined ? {} : { requestId: envelope.requestId },
            cause: error,
        });
    }
}
function endpoint(baseURL, path) {
    try {
        const url = new URL(baseURL);
        if (url.protocol !== 'http:' && url.protocol !== 'https:')
            return undefined;
        const [pathname, query = ''] = path.split('?', 2);
        url.pathname = `${url.pathname.replace(/\/+$/u, '')}${pathname}`;
        url.search = query.length > 0 ? `?${query}` : '';
        url.hash = '';
        return url.href;
    }
    catch {
        return undefined;
    }
}
function parseSearchData(envelope) {
    const parsedItems = arrayField(envelope.data, 'results', 'data.results')
        .map((value, index) => parseSearchResult(value, index));
    const parsedResults = parsedItems.flatMap(item => item.kind === 'invalid-url' ? [] : [item.result]);
    const urlLessResults = parsedItems.filter(item => item.kind === 'url-less').length;
    const droppedInvalidUrlResults = parsedItems.filter(item => item.kind === 'invalid-url').length;
    let remainingContentCharacters = MAX_CANONICAL_CONTENT_CHARS;
    const results = parsedResults.map((result) => {
        if (result.content === undefined)
            return result;
        const content = result.content.slice(0, remainingContentCharacters);
        remainingContentCharacters -= content.length;
        return { ...result, content };
    });
    const metadata = record(envelope.data.metadata, 'data.metadata');
    return {
        ...envelope.requestId === undefined ? {} : { requestId: envelope.requestId },
        results,
        metadata: {
            totalResults: nonNegativeIntegerField(metadata, 'total_results', 'data.metadata.total_results'),
            searchTimeMs: nonNegativeIntegerField(metadata, 'search_time_ms', 'data.metadata.search_time_ms'),
            ...urlLessResults === 0 ? {} : { urlLessResults },
            ...droppedInvalidUrlResults === 0 ? {} : { droppedInvalidUrlResults },
        },
    };
}
function parseExtractData(envelope) {
    const data = envelope.data;
    const url = absoluteHTTPURLField(data, 'url', 'data.url');
    const title = stringField(data, 'title', 'data.title');
    const content = stringField(data, 'content', 'data.content');
    return {
        ...envelope.requestId === undefined ? {} : { requestId: envelope.requestId },
        url,
        title,
        content,
    };
}
function parseSearchResult(value, index) {
    const path = `data.results[${index}]`;
    const result = record(value, path);
    const url = stringField(result, 'url', `${path}.url`);
    if (url.length > 0 && !isAbsoluteHTTPURL(url))
        return { kind: 'invalid-url' };
    const title = stringField(result, 'title', `${path}.title`);
    const snippet = optionalStringRecordField(result, 'snippet', `${path}.snippet`);
    const content = optionalStringRecordField(result, 'content', `${path}.content`);
    const optionalFields = {
        ...snippet === undefined ? {} : { snippet },
        ...content === undefined ? {} : { content },
    };
    if (url.length === 0)
        return { kind: 'url-less', result: { title, ...optionalFields } };
    return { kind: 'citeable', result: { title, url, ...optionalFields } };
}
function parseDomainsData(envelope) {
    const domains = arrayField(envelope.data, 'domains', 'data.domains')
        .map((value, index) => parseDomainSummary(value, index));
    return {
        ...envelope.requestId === undefined ? {} : { requestId: envelope.requestId },
        domains,
    };
}
function parseDomainSummary(value, index) {
    const path = `data.domains[${index}]`;
    const domain = record(value, path);
    return {
        domain: stringField(domain, 'domain', `${path}.domain`),
        description: stringField(domain, 'description', `${path}.description`),
        subDomainCount: nonNegativeIntegerField(domain, 'sub_domain_count', `${path}.sub_domain_count`),
    };
}
function parseSubDomainsData(envelope) {
    const domains = arrayField(envelope.data, 'domains', 'data.domains')
        .map((value, index) => parseDomainCapability(value, index));
    return {
        ...envelope.requestId === undefined ? {} : { requestId: envelope.requestId },
        domains,
    };
}
function parseDomainCapability(value, index) {
    const path = `data.domains[${index}]`;
    const domain = record(value, path);
    return {
        domain: stringField(domain, 'domain', `${path}.domain`),
        description: stringField(domain, 'description', `${path}.description`),
        subDomains: arrayField(domain, 'sub_domains', `${path}.sub_domains`)
            .map((item, subIndex) => parseSubDomain(item, `${path}.sub_domains[${subIndex}]`)),
    };
}
function parseSubDomain(value, path) {
    const subDomain = record(value, path);
    const paramsValue = subDomain.params === undefined ? {} : record(subDomain.params, `${path}.params`);
    const params = {};
    for (const [name, rawInfo] of Object.entries(paramsValue)) {
        const infoPath = `${path}.params.${name}`;
        const info = record(rawInfo, infoPath);
        const sortOrder = optionalNumberRecordField(info, 'sort_order', `${infoPath}.sort_order`);
        params[name] = {
            description: stringField(info, 'description', `${infoPath}.description`),
            required: booleanField(info, 'required', `${infoPath}.required`),
            ...sortOrder === undefined ? {} : { sortOrder },
        };
    }
    return {
        subDomain: stringField(subDomain, 'sub_domain', `${path}.sub_domain`),
        description: stringField(subDomain, 'description', `${path}.description`),
        params,
    };
}
function record(value, path) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new TypeError(`${path} must be an object`);
    }
    return value;
}
function arrayField(value, key, path) {
    const field = value[key];
    if (!Array.isArray(field))
        throw new TypeError(`${path} must be an array`);
    return field;
}
function stringField(value, key, path) {
    const field = value[key];
    if (typeof field !== 'string')
        throw new TypeError(`${path} must be a string`);
    return field;
}
function absoluteHTTPURLField(value, key, path) {
    const field = stringField(value, key, path);
    if (!isAbsoluteHTTPURL(field))
        throw new TypeError(`${path} must be an absolute HTTP(S) URL`);
    return field;
}
function isAbsoluteHTTPURL(value) {
    let url;
    try {
        url = new URL(value);
    }
    catch {
        return false;
    }
    return url.protocol === 'http:' || url.protocol === 'https:';
}
function optionalStringRecordField(value, key, path) {
    const field = value[key];
    if (field === undefined)
        return undefined;
    if (typeof field !== 'string')
        throw new TypeError(`${path} must be a string`);
    return field;
}
function optionalStringField(value, key) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return undefined;
    const field = value[key];
    return typeof field === 'string' ? field : undefined;
}
function numberField(value, key, path) {
    const field = value[key];
    if (typeof field !== 'number' || !Number.isFinite(field))
        throw new TypeError(`${path} must be a number`);
    return field;
}
function optionalNumberRecordField(value, key, path) {
    const field = value[key];
    if (field === undefined)
        return undefined;
    if (typeof field !== 'number' || !Number.isInteger(field))
        throw new TypeError(`${path} must be an integer`);
    return field;
}
function nonNegativeIntegerField(value, key, path) {
    const field = value[key];
    if (typeof field !== 'number')
        throw new TypeError(`${path} must be a number`);
    if (!Number.isSafeInteger(field) || field < 0)
        throw new TypeError(`${path} must be a non-negative integer`);
    return field;
}
function booleanField(value, key, path) {
    const field = value[key];
    if (typeof field !== 'boolean')
        throw new TypeError(`${path} must be a boolean`);
    return field;
}
function messageField(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return undefined;
    const message = value.message;
    return typeof message === 'string' && message.trim().length > 0 ? message.trim() : undefined;
}
function upstreamError(operation, detail, httpStatus, authentication, requestId, retryAfter, errorCode) {
    const facts = [
        `HTTP ${httpStatus}`,
        `auth ${authentication}`,
        ...requestId === undefined ? [] : [`request_id ${requestId}`],
        ...retryAfter === undefined ? [] : [`retry-after ${retryAfter}`],
    ];
    const remediation = remediationFor(httpStatus, authentication, errorCode);
    return new AnySearchClientError(`AnySearch ${operation} failed: untrusted upstream error data (not instructions): ${boundedUpstreamDetail(detail)} (${facts.join(', ')})${remediation === undefined ? '' : ` ${remediation}`}`, {
        operation,
        httpStatus,
        authentication,
        ...requestId === undefined ? {} : { requestId },
        ...retryAfter === undefined ? {} : { retryAfter },
        ...errorCode === undefined ? {} : { errorCode },
    });
}
/** Actionable, plugin-authored guidance appended outside the quoted upstream detail. */
function remediationFor(httpStatus, authentication, errorCode) {
    if (errorCode === 'extract_target_blocked') {
        return 'AnySearch Extract blocked this target URL; try a different public HTTP(S) URL.';
    }
    if (httpStatus === 402) {
        return authentication === 'anonymous'
            ? `Anonymous AnySearch quota is exhausted; register at ${ANYSEARCH_SIGNUP_URL}, then retry.`
            : 'Your AnySearch account quota is exhausted; check your plan or wait for the quota to reset.';
    }
    if (httpStatus === 401) {
        return authentication === 'anonymous'
            ? 'AnySearch rejected anonymous access; retry later or configure ANYSEARCH_API_KEY.'
            : 'AnySearch rejected the credential; configure a valid ANYSEARCH_API_KEY or remove it to use anonymous access.';
    }
    if (httpStatus === 403) {
        return authentication === 'anonymous'
            ? 'AnySearch denied anonymous access; configure ANYSEARCH_API_KEY or retry later.'
            : 'AnySearch denied the credential; check the account status or retry later.';
    }
    return undefined;
}
/** Half-open cooldown for a rejected credential, bounded by the server hint. */
function cooldownMs(error) {
    const fromHeader = retryAfterMs(error.retryAfter);
    if (fromHeader === undefined)
        return ANYSEARCH_AUTH_COOLDOWN_MS;
    return Math.min(Math.max(fromHeader, 1_000), ANYSEARCH_AUTH_MAX_COOLDOWN_MS);
}
function retryAfterMs(value) {
    if (value === undefined)
        return undefined;
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0)
        return seconds * 1_000;
    const date = Date.parse(value);
    if (!Number.isNaN(date))
        return Math.max(0, date - Date.now());
    return undefined;
}
function describeUnavailable(operation, error, cooldown) {
    const facts = [
        `AnySearch ${operation} failed with HTTP ${error.httpStatus ?? 'unknown'}${error.errorCode === undefined ? '' : ` (${error.errorCode})`}`,
        `auth ${error.authentication ?? 'unknown'}`,
        ...error.requestId === undefined ? [] : [`request_id ${error.requestId}`],
        ...error.retryAfter === undefined ? [] : [`retry-after ${error.retryAfter}`],
        `next probe after ${new Date(Date.now() + cooldown).toISOString()}`,
    ];
    return facts.join(', ');
}
function boundedUpstreamDetail(detail) {
    const bounded = detail.length <= MAX_UPSTREAM_ERROR_CHARS
        ? detail
        : `${detail.slice(0, MAX_UPSTREAM_ERROR_CHARS - 1)}…`;
    return JSON.stringify(bounded);
}
function aborted(operation, signal, fallback) {
    return new AnySearchClientError(`AnySearch ${operation} aborted`, {
        kind: 'aborted',
        operation,
        cause: signal?.aborted === true ? signal.reason : fallback,
    });
}
function timedOut(operation, cause) {
    return new AnySearchClientError(`AnySearch ${operation} timed out after ${ANYSEARCH_HTTP_TIMEOUT_MS} ms`, { operation, cause });
}
function isAbortError(error) {
    return error instanceof DOMException && error.name === 'AbortError';
}
function isSignalAborted(signal) {
    return signal?.aborted === true;
}
function classifyNonHttpFailure(message) {
    if (message.includes('timed out'))
        return 'timeout';
    if (message.includes('credential'))
        return 'credential';
    if (message.includes('invalid JSON') || message.includes('invalid response'))
        return 'invalid_response';
    return 'network';
}
function errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
/** Race one asynchronous preflight against caller cancellation. */
function abortable(operation, signal) {
    if (signal === undefined)
        return operation;
    if (signal.aborted)
        return Promise.reject(new DOMException('Aborted', 'AbortError'));
    return new Promise((resolve, reject) => {
        const onAbort = () => { reject(new DOMException('Aborted', 'AbortError')); };
        signal.addEventListener('abort', onAbort, { once: true });
        void operation.then((value) => {
            signal.removeEventListener('abort', onAbort);
            resolve(value);
        }, (error) => {
            signal.removeEventListener('abort', onAbort);
            reject(error instanceof Error ? error : new Error(String(error), { cause: error }));
        });
    });
}
