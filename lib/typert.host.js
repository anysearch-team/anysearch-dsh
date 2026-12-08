function optionalString(value, field) {
    if (value === undefined)
        return undefined;
    if (typeof value !== 'string')
        throw new TypeError(`AnySearch status ${field} must be a string`);
    return value;
}
function parseLastFailure(value) {
    if (typeof value !== 'object' || value === null) {
        throw new TypeError('AnySearch status lastFailure must be an object');
    }
    const record = value;
    const operation = record.operation;
    const httpStatus = record.httpStatus;
    if (operation !== 'search' && operation !== 'extract' && operation !== 'domains' && operation !== 'sub_domains') {
        throw new TypeError('AnySearch status lastFailure.operation is invalid');
    }
    if (typeof httpStatus !== 'number' || !Number.isInteger(httpStatus)) {
        throw new TypeError('AnySearch status lastFailure.httpStatus must be an integer');
    }
    const authentication = record.authentication;
    if (authentication !== undefined && authentication !== 'anonymous' && authentication !== 'credential') {
        throw new TypeError('AnySearch status lastFailure.authentication is invalid');
    }
    const errorCode = optionalString(record.errorCode, 'lastFailure.errorCode');
    const requestId = optionalString(record.requestId, 'lastFailure.requestId');
    const retryAfter = optionalString(record.retryAfter, 'lastFailure.retryAfter');
    return {
        operation,
        httpStatus,
        ...errorCode === undefined ? {} : { errorCode },
        ...authentication === undefined ? {} : { authentication },
        ...requestId === undefined ? {} : { requestId },
        ...retryAfter === undefined ? {} : { retryAfter },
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
    return {
        available: record.available,
        ...unavailableReason === undefined ? {} : { unavailableReason },
        ...record.lastFailure === undefined ? {} : { lastFailure: parseLastFailure(record.lastFailure) },
        checkedAt: record.checkedAt,
    };
}
/** Hand-written host manifest; `create()` returns the output parser used by the Gateway. */
export const TYPERT = Object.freeze({
    package: '@anysearch/anysearch-dsh',
    face: 'host',
    schemas: Object.freeze([]),
    invocations: Object.freeze([Object.freeze({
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
                description: 'Current availability, cooldown reason, and last upstream failure; no credentials.',
                create: () => ({ parse: parseStatus }),
            }),
        })]),
    model: Object.freeze({
        services: Object.freeze([]),
        events: Object.freeze([]),
        objects: Object.freeze([]),
    }),
});
