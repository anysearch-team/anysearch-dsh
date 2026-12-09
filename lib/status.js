import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
/** Build one read-only availability snapshot without issuing a request. */
export function statusSnapshotOf(client, now = Date.now()) {
    const unavailableReason = client.unavailable();
    const unavailableUntil = client.unavailableUntilEpoch?.();
    const baseURL = client.baseURL?.();
    const lastFailure = client.lastFailure();
    return {
        available: client.available(),
        ...unavailableReason === undefined ? {} : { unavailableReason },
        ...unavailableUntil === undefined ? {} : { unavailableUntil },
        ...baseURL === undefined ? {} : { baseURL },
        ...lastFailure === undefined ? {} : { lastFailure },
        checkedAt: now,
    };
}
/**
 * Host Remote over the shared AnySearch client.
 *
 * - `status()` is a pure read-only projection: it issues no HTTP request and
 *   never resolves a credential.
 * - `verify()` is an explicit, user-triggered connectivity and credential probe
 *   (`GET /v1/domains`), never invoked automatically.
 */
export class AnySearchStatusService extends TypertRemoteService {
    client;
    constructor(ctx, client) {
        super(ctx, 'anysearchStatus');
        this.client = client;
    }
    /** Snapshot the current availability, cooldown expiry, and last failure. */
    status() {
        return statusSnapshotOf(this.client);
    }
    /** Probe connectivity and credential validity against `GET /v1/domains`. */
    verify() {
        return this.client.verify();
    }
}
