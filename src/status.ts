import type { Context } from '@deepseek-ai/cordis'
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'

import type { AnySearchClient, AnySearchClientStatus, AnySearchVerifyResult } from './client.ts'

/** Read-only runtime status served to the Settings and Plugins pages. */
export interface AnySearchStatusSnapshot {
  /** Whether the client can currently serve a request. */
  available: boolean
  /** Why the client is in a credential cooldown or unusable, if it is. */
  unavailableReason?: string
  /** Epoch milliseconds when the active credential cooldown expires, if cooling down. */
  unavailableUntil?: number
  /** Current configured API base URL (safe metadata, never contains credentials). */
  baseURL?: string
  /** Last upstream or transport failure retained for diagnostics. */
  lastFailure?: AnySearchClientStatus
  /** Epoch milliseconds when this snapshot was read. */
  checkedAt: number
}

/** The slice of the shared client that the status projection reads. */
export interface AnySearchStatusReader {
  available(): boolean
  unavailable(): string | undefined
  unavailableUntilEpoch?(): number | undefined
  baseURL?(): string
  lastFailure(): AnySearchClientStatus | undefined
}

/** Build one read-only availability snapshot without issuing a request. */
export function statusSnapshotOf(client: AnySearchStatusReader, now = Date.now()): AnySearchStatusSnapshot {
  const unavailableReason = client.unavailable()
  const unavailableUntil = client.unavailableUntilEpoch?.()
  const baseURL = client.baseURL?.()
  const lastFailure = client.lastFailure()
  return {
    available: client.available(),
    ...unavailableReason === undefined ? {} : { unavailableReason },
    ...unavailableUntil === undefined ? {} : { unavailableUntil },
    ...baseURL === undefined ? {} : { baseURL },
    ...lastFailure === undefined ? {} : { lastFailure },
    checkedAt: now,
  }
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
  constructor(ctx: Context, private readonly client: AnySearchClient) {
    super(ctx, 'anysearchStatus')
  }

  /** Snapshot the current availability, cooldown expiry, and last failure. */
  status(): AnySearchStatusSnapshot {
    return statusSnapshotOf(this.client)
  }

  /** Probe connectivity and credential validity against `GET /v1/domains`. */
  verify(): Promise<AnySearchVerifyResult> {
    return this.client.verify()
  }
}
