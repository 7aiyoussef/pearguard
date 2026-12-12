const { protectionAlert, unreachableAlert, UNREACHABLE_MS } = require('../src/health-alerts')

describe('protection alerts', () => {
  const now = 1_000_000
  test('raised when protection becomes disabled or degraded', () => {
    expect(protectionAlert('healthy', { state: 'disabled' }, 'k', 'Sam', now)).toMatchObject({ type: 'protection_off', childDisplayName: 'Sam' })
    expect(protectionAlert('healthy', { state: 'degraded', reasons: ['service_not_running'] }, 'k', 'Sam', now)).toMatchObject({ type: 'protection_limited', reasons: ['service_not_running'] })
    expect(protectionAlert(undefined, { state: 'disabled' }, 'k', 'Sam', now)).not.toBeNull()
  })
  test('not repeated while the state stays the same, and never for healthy or unknown', () => {
    expect(protectionAlert('disabled', { state: 'disabled' }, 'k', 'Sam', now)).toBeNull()
    expect(protectionAlert('disabled', { state: 'healthy' }, 'k', 'Sam', now)).toBeNull()
    expect(protectionAlert('healthy', { state: 'unknown' }, 'k', 'Sam', now)).toBeNull()
  })
})

describe('unreachable alerts', () => {
  const now = 10 * UNREACHABLE_MS
  const peer = { publicKey: 'k', displayName: 'Sam', lastSeen: now - UNREACHABLE_MS - 1 }
  test('raised once the child has been away for the threshold', () => {
    expect(unreachableAlert(peer, false, null, now)).toMatchObject({ type: 'unreachable', lastSeen: peer.lastSeen })
  })
  test('not while online, not too early, not twice for the same offline stretch', () => {
    expect(unreachableAlert(peer, true, null, now)).toBeNull()
    expect(unreachableAlert({ ...peer, lastSeen: now - 1000 }, false, null, now)).toBeNull()
    expect(unreachableAlert(peer, false, peer.lastSeen, now)).toBeNull()
    expect(unreachableAlert({ ...peer, lastSeen: undefined }, false, null, now)).toBeNull()
  })
})
