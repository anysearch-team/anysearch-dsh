import { describe, expect, it } from 'vitest'

import type { AnySearchClientStatus } from '../src/client.ts'
import { statusSnapshotOf } from '../src/status.ts'
import { TYPERT } from '../src/typert.host.ts'

function reader(options: {
  available?: boolean
  unavailableReason?: string
  lastFailure?: AnySearchClientStatus
} = {}) {
  return {
    available: () => options.available ?? true,
    unavailable: () => options.unavailableReason,
    lastFailure: () => options.lastFailure,
  }
}

describe('AnySearch status snapshot', () => {
  it('reports availability when no failure is recorded', () => {
    expect(statusSnapshotOf(reader(), 1234)).toEqual({
      available: true,
      checkedAt: 1234,
    })
  })

  it('carries the cooldown reason and the last credential failure', () => {
    const lastFailure: AnySearchClientStatus = {
      operation: 'search',
      httpStatus: 401,
      errorCode: 'invalid_api_key',
      authentication: 'credential',
      requestId: 'req_status',
      retryAfter: '30',
    }
    expect(statusSnapshotOf(reader({ available: false, unavailableReason: 'HTTP 401', lastFailure }), 42)).toEqual({
      available: false,
      unavailableReason: 'HTTP 401',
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

  it('publishes a strict descriptor whose parser accepts the snapshot shape', () => {
    const [descriptor] = TYPERT.invocations
    expect(descriptor?.id).toBe('@anysearch/anysearch-dsh#anysearchStatus/status')
    expect(descriptor?.result.mode).toBe('strict')
    const value = statusSnapshotOf(reader(), 99)
    expect(descriptor?.result.create().parse(value)).toEqual(value)
    expect(() => descriptor?.result.create().parse({ available: 'yes' })).toThrow()
  })
})
