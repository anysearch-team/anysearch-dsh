import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
/** Build one read-only availability snapshot without issuing a request. */
export function statusSnapshotOf(client, now = Date.now()) {
    const unavailableReason = client.unavailable();
    const lastFailure = client.lastFailure();
    return {
        available: client.available(),
        ...unavailableReason === undefined ? {} : { unavailableReason },
        ...lastFailure === undefined ? {} : { lastFailure },
        checkedAt: now,
    };
}
/**
 * Read-only Remote over the shared AnySearch client.
 *
 * This is a projection, not a probe: it issues no HTTP request and never
 * resolves a credential. The Settings page has no access to the Host client,
 * so this service is the smallest host→client channel for displaying the
 * availability state that the Provider already computes.
 */
export class AnySearchStatusService extends TypertRemoteService {
    client;
    constructor(ctx, client) {
        super(ctx, 'anysearchStatus');
        this.client = client;
    }
    /** Snapshot the current availability and last upstream failure. */
    status() {
        return statusSnapshotOf(this.client);
    }
}
