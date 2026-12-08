import type { Context } from '@deepseek-ai/cordis';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import type { AnySearchClient, AnySearchClientStatus } from './client.ts';
/** Read-only runtime status served to the Settings page. */
export interface AnySearchStatusSnapshot {
    /** Whether the client can currently serve a request. */
    available: boolean;
    /** Why the client is in a credential cooldown, if it is. */
    unavailableReason?: string;
    /** Last upstream failure retained for diagnostics. */
    lastFailure?: AnySearchClientStatus;
    /** Epoch milliseconds when this snapshot was read. */
    checkedAt: number;
}
/** The slice of the shared client that the status projection reads. */
export interface AnySearchStatusReader {
    available(): boolean;
    unavailable(): string | undefined;
    lastFailure(): AnySearchClientStatus | undefined;
}
/** Build one read-only availability snapshot without issuing a request. */
export declare function statusSnapshotOf(client: AnySearchStatusReader, now?: number): AnySearchStatusSnapshot;
/**
 * Read-only Remote over the shared AnySearch client.
 *
 * This is a projection, not a probe: it issues no HTTP request and never
 * resolves a credential. The Settings page has no access to the Host client,
 * so this service is the smallest host→client channel for displaying the
 * availability state that the Provider already computes.
 */
export declare class AnySearchStatusService extends TypertRemoteService {
    private readonly client;
    constructor(ctx: Context, client: AnySearchClient);
    /** Snapshot the current availability and last upstream failure. */
    status(): AnySearchStatusSnapshot;
}
