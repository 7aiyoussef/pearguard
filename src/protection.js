// src/protection.js
//
// Family Control: one honest protection state for a child device, kept separate
// from whether it is connected. Inputs are the native measurement
// (UsageStatsModule.getProtectionHealth) and the worklet's policyMeta.
//
//   healthy   Accessibility on, blocker service running, usage access on, and the
//             native layer holds the revision the worklet last accepted.
//   disabled  Accessibility is off: nothing is being blocked.
//   degraded  Something is missing (service not running, usage access off, or
//             the native layer is on another revision) but blocking may partly work.
//   unknown   No measurement, or the measurement is too old to trust.

const STALE_MS = 5 * 60 * 1000

function protectionState (health, meta, now) {
  const measuredAt = health && Number(health.measuredAt)
  if (!health || !(measuredAt > 0) || now - measuredAt > STALE_MS) {
    return { state: 'unknown', reasons: ['no_recent_measurement'], measuredAt: measuredAt || null }
  }
  const reasons = []
  if (!health.accessibility) reasons.push('accessibility_off')
  if (health.accessibility && !health.serviceConnected) reasons.push('service_not_running')
  if (!health.usageStats) reasons.push('usage_access_off')
  const nativeVersion = Number.isFinite(Number(health.policyVersion)) ? Number(health.policyVersion) : -1
  if (meta && typeof meta.version === 'number' && nativeVersion !== meta.version) reasons.push('policy_not_applied')
  const state = !health.accessibility ? 'disabled' : reasons.length ? 'degraded' : 'healthy'
  return {
    state,
    reasons,
    accessibility: !!health.accessibility,
    usageStats: !!health.usageStats,
    serviceConnected: !!health.serviceConnected,
    policyVersion: nativeVersion,
    policyAppliedAt: Number(health.policyAppliedAt) || null,
    measuredAt,
  }
}

// Outcome of a native apply, as acknowledged to the parent.
function applyOutcome (result) {
  if (!result || !result.ok) return { status: 'failed', reason: (result && result.error) || 'native_error' }
  if (!result.accessibility) return { status: 'degraded', reason: 'accessibility_off' }
  if (!result.serviceConnected) return { status: 'degraded', reason: 'service_not_running' }
  return { status: 'applied', reason: null }
}

module.exports = { protectionState, applyOutcome, STALE_MS }
