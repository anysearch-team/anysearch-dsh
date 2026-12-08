import type { Context } from '@deepseek-ai/cordis'
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'

import type { AnySearchClient, AnySearchClientStatus } from './client.ts'

/** Read-only runtime status served to the Settings page. */
export interface AnySearchStatusSnapshot {
  /** Whether the client can currently serve a request. */
  available: boolean
  /** Why the client is in a credential cooldown, if it is. */
  unavailableReason?: string
  /** Last upstream failure retained for diagnostics. */
  lastFailure?: AnySearchClientStatus
  /** Epoch milliseconds when this snapshot was read. */
  checkedAt: number
}

/** The slice of the shared client that the status projection reads. */
export interface AnySearchStatusReader {
  available(): boolean
  unavailable(): string | undefined
  lastFailure(): AnySearchClientStatus | undefined
}

/** Build one read-only availability snapshot without issuing a request. */
export function statusSnapshotOf(client: AnySearchStatusReader, now = Date.now()): AnySearchStatusSnapshot {
  const unavailableReason = client.unavailable()
  const lastFailure = client.lastFailure()
  return {
    available: client.available(),
    ...unavailableReason === undefined ? {} : { unavailableReason },
    ...lastFailure === undefined ? {} : { lastFailure },
    checkedAt: now,
  }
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
  constructor(ctx: Context, private readonly client: AnySearchClient) {
    super(ctx, 'anysearchStatus')
  }

  /** Snapshot the current availability and last upstream failure. */
  status(): AnySearchStatusSnapshot {
    return statusSnapshotOf(this.client)
  }
}
