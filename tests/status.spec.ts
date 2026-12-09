import { describe, expect, it } from 'vitest'

import type { AnySearchClientStatus, AnySearchVerifyResult } from '../src/client.ts'
import { statusSnapshotOf } from '../src/status.ts'
import { TYPERT } from '../src/typert.host.ts'

function reader(options: {
  available?: boolean
  unavailableReason?: string
  unavailableUntil?: number
  baseURL?: string
  lastFailure?: AnySearchClientStatus
} = {}) {
  return {
    available: () => options.available ?? true,
    unavailable: () => options.unavailableReason,
    ...(options.unavailableUntil === undefined ? {} : { unavailableUntilEpoch: () => options.unavailableUntil }),
    ...(options.baseURL === undefined ? {} : { baseURL: () => options.baseURL as string }),
    lastFailure: () => options.lastFailure,
  }
}

describe('AnySearch status snapshot & Typert descriptors', () => {
  it('reports availability when no failure is recorded', () => {
    expect(statusSnapshotOf(reader(), 1234)).toEqual({
      available: true,
      checkedAt: 1234,
    })
  })

  it('carries cooldown reason, cooldown expiry, base URL, and last credential failure', () => {
    const lastFailure: AnySearchClientStatus = {
      operation: 'search',
      httpStatus: 401,
      errorCode: 'invalid_api_key',
      authentication: 'credential',
      requestId: 'req_status',
      retryAfter: '30',
    }
    expect(statusSnapshotOf(reader({
      available: false,
      unavailableReason: 'HTTP 401',
      unavailableUntil: 30_042,
      baseURL: 'https://api.anysearch.com',
      lastFailure,
    }), 42)).toEqual({
      available: false,
      unavailableReason: 'HTTP 401',
      unavailableUntil: 30_042,
      baseURL: 'https://api.anysearch.com',
      lastFailure,
      checkedAt: 42,
    })
  })

  it('keeps quota exhaustion actionable while reporting the last failure', () => {
    const lastFailure: AnySearchClientStatus = {
      operation: 'search',
      httpStatus: 402,
      errorCode: 'daily_free_quota_exhausted',
      authentication: 'anonymous',
    }
    expect(statusSnapshotOf(reader({ lastFailure }), 7)).toMatchObject({
      available: true,
      lastFailure,
    })
  })

  it('publishes strict descriptors for both status and verify invocations', () => {
    const statusDesc = TYPERT.invocations.find(i => i.id === '@anysearch/anysearch-dsh#anysearchStatus/status')
    const verifyDesc = TYPERT.invocations.find(i => i.id === '@anysearch/anysearch-dsh#anysearchStatus/verify')
    expect(statusDesc?.result.mode).toBe('strict')
    expect(verifyDesc?.result.mode).toBe('strict')

    const statusValue = statusSnapshotOf(reader({
      unavailableUntil: 5000,
      baseURL: 'https://api.anysearch.com',
      lastFailure: { operation: 'search', kind: 'network', message: 'connection refused' },
    }), 99)
    expect(statusDesc?.result.create().parse(statusValue)).toEqual(statusValue)
    expect(() => statusDesc?.result.create().parse({ available: 'yes' })).toThrow()

    const verifyValue: AnySearchVerifyResult = {
      ok: true,
      authentication: 'credential',
      latencyMs: 145,
      baseURL: 'https://api.anysearch.com',
      domainCount: 12,
      requestId: 'req_v1',
      checkedAt: 1000,
    }
    expect(verifyDesc?.result.create().parse(verifyValue)).toEqual(verifyValue)
    expect(() => verifyDesc?.result.create().parse({ ok: true, authentication: 'other' })).toThrow()
  })
})
