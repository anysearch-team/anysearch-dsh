const VALID_FAILURE_KINDS = new Set([
    'http',
    'timeout',
    'network',
    'credential',
    'invalid_response',
]);
function optionalString(value, field) {
    if (value === undefined)
        return undefined;
    if (typeof value !== 'string')
        throw new TypeError(`AnySearch status ${field} must be a string`);
    return value;
}
function optionalInteger(value, field, min) {
    if (value === undefined)
        return undefined;
    if (typeof value !== 'number' || !Number.isInteger(value)) {
        throw new TypeError(`AnySearch status ${field} must be an integer`);
    }
    if (min !== undefined && value < min) {
        throw new TypeError(`AnySearch status ${field} must be >= ${min}`);
    }
    return value;
}
function parseLastFailure(value) {
    if (typeof value !== 'object' || value === null) {
        throw new TypeError('AnySearch status lastFailure must be an object');
    }
    const record = value;
    const operation = record.operation;
    if (operation !== 'search' && operation !== 'extract' && operation !== 'domains' && operation !== 'sub_domains') {
        throw new TypeError('AnySearch status lastFailure.operation is invalid');
    }
    const kind = record.kind;
    if (kind !== undefined && (typeof kind !== 'string' || !VALID_FAILURE_KINDS.has(kind))) {
        throw new TypeError('AnySearch status lastFailure.kind is invalid');
    }
    const httpStatus = optionalInteger(record.httpStatus, 'lastFailure.httpStatus');
    if ((kind === undefined || kind === 'http') && httpStatus === undefined) {
        throw new TypeError('AnySearch status lastFailure.httpStatus must be an integer');
    }
    const authentication = record.authentication;
    if (authentication !== undefined && authentication !== 'anonymous' && authentication !== 'credential') {
        throw new TypeError('AnySearch status lastFailure.authentication is invalid');
    }
    const errorCode = optionalString(record.errorCode, 'lastFailure.errorCode');
    const requestId = optionalString(record.requestId, 'lastFailure.requestId');
    const retryAfter = optionalString(record.retryAfter, 'lastFailure.retryAfter');
    const message = optionalString(record.message, 'lastFailure.message');
    return {
        operation,
        ...kind === undefined ? {} : { kind: kind },
        ...httpStatus === undefined ? {} : { httpStatus },
        ...errorCode === undefined ? {} : { errorCode },
        ...authentication === undefined ? {} : { authentication },
        ...requestId === undefined ? {} : { requestId },
        ...retryAfter === undefined ? {} : { retryAfter },
        ...message === undefined ? {} : { message },
    };
}
function parseStatus(value) {
    if (typeof value !== 'object' || value === null) {
        throw new TypeError('AnySearch status must be an object');
    }
    const record = value;
    if (typeof record.available !== 'boolean')
        throw new TypeError('AnySearch status.available must be a boolean');
    if (typeof record.checkedAt !== 'number' || !Number.isInteger(record.checkedAt)) {
        throw new TypeError('AnySearch status.checkedAt must be an integer');
    }
    const unavailableReason = optionalString(record.unavailableReason, 'unavailableReason');
    const unavailableUntil = optionalInteger(record.unavailableUntil, 'unavailableUntil');
    const baseURL = optionalString(record.baseURL, 'baseURL');
    return {
        available: record.available,
        ...unavailableReason === undefined ? {} : { unavailableReason },
        ...unavailableUntil === undefined ? {} : { unavailableUntil },
        ...baseURL === undefined ? {} : { baseURL },
        ...record.lastFailure === undefined ? {} : { lastFailure: parseLastFailure(record.lastFailure) },
        checkedAt: record.checkedAt,
    };
}
function parseVerifyResult(value) {
    if (typeof value !== 'object' || value === null) {
        throw new TypeError('AnySearch verify result must be an object');
    }
    const record = value;
    if (typeof record.ok !== 'boolean')
        throw new TypeError('AnySearch verify.ok must be a boolean');
    const authentication = record.authentication;
    if (authentication !== 'anonymous' && authentication !== 'credential') {
        throw new TypeError('AnySearch verify.authentication is invalid');
    }
    const latencyMs = optionalInteger(record.latencyMs, 'verify.latencyMs', 0);
    if (latencyMs === undefined)
        throw new TypeError('AnySearch verify.latencyMs must be a non-negative integer');
    if (typeof record.baseURL !== 'string')
        throw new TypeError('AnySearch verify.baseURL must be a string');
    const checkedAt = optionalInteger(record.checkedAt, 'verify.checkedAt');
    if (checkedAt === undefined)
        throw new TypeError('AnySearch verify.checkedAt must be an integer');
    const domainCount = optionalInteger(record.domainCount, 'verify.domainCount', 0);
    const httpStatus = optionalInteger(record.httpStatus, 'verify.httpStatus');
    const errorCode = optionalString(record.errorCode, 'verify.errorCode');
    const requestId = optionalString(record.requestId, 'verify.requestId');
    const message = optionalString(record.message, 'verify.message');
    return {
        ok: record.ok,
        authentication,
        latencyMs,
        baseURL: record.baseURL,
        ...domainCount === undefined ? {} : { domainCount },
        ...httpStatus === undefined ? {} : { httpStatus },
        ...errorCode === undefined ? {} : { errorCode },
        ...requestId === undefined ? {} : { requestId },
        ...message === undefined ? {} : { message },
        checkedAt,
    };
}
/** Hand-written host manifest; `create()` returns the output parsers used by the Gateway. */
export const TYPERT = Object.freeze({
    package: '@anysearch/anysearch-dsh',
    face: 'host',
    schemas: Object.freeze([]),
    invocations: Object.freeze([
        Object.freeze({
            id: '@anysearch/anysearch-dsh#anysearchStatus/status',
            service: 'anysearchStatus',
            namespace: 'anysearchStatus',
            method: 'status',
            description: 'Read the last observed AnySearch availability and credential state without issuing a request.',
            invocation: Object.freeze({ kind: 'direct' }),
            parameters: Object.freeze([]),
            result: Object.freeze({
                mode: 'strict',
                typeSymbol: '@anysearch/anysearch-dsh#AnySearchStatusSnapshot',
                description: 'Current availability, cooldown reason/expiry, base URL, and last failure; no credentials.',
                create: () => ({ parse: parseStatus }),
            }),
        }),
        Object.freeze({
            id: '@anysearch/anysearch-dsh#anysearchStatus/verify',
            service: 'anysearchStatus',
            namespace: 'anysearchStatus',
            method: 'verify',
            description: 'Probe AnySearch connectivity and credential validity with one lightweight GET /v1/domains request.',
            invocation: Object.freeze({ kind: 'direct' }),
            parameters: Object.freeze([]),
            result: Object.freeze({
                mode: 'strict',
                typeSymbol: '@anysearch/anysearch-dsh#AnySearchVerifyResult',
                description: 'Connectivity and authentication probe outcome with latency and safe diagnostics; no credentials.',
                create: () => ({ parse: parseVerifyResult }),
            }),
        }),
    ]),
    model: Object.freeze({
        services: Object.freeze([]),
        events: Object.freeze([]),
        objects: Object.freeze([]),
    }),
});
