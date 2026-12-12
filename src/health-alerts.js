// src/health-alerts.js
//
// Family Control: parent-side alerts that do not depend on the child noticing
// anything itself.
//
//   protection_off / protection_limited  The child's heartbeat reports that
//     protection changed to disabled / degraded (src/protection.js). Raised on
//     the change only, not on every heartbeat.
//   unreachable  The child has not been connected for UNREACHABLE_MS. Raised once
//     per offline stretch (keyed by the lastSeen it went quiet at).

const UNREACHABLE_MS = 60 * 60 * 1000

const PROTECTION_ALERT = {
  disabled: { type: 'protection_off', title: 'Protection is off', body: (n) => `${n}'s phone reports that app blocking is turned off.` },
  degraded: { type: 'protection_limited', title: 'Protection is limited', body: (n) => `${n}'s phone reports that app blocking is not fully working.` },
}

function protectionAlert (prevState, protection, childPublicKey, childDisplayName, now) {
  const state = protection && protection.state
  const def = PROTECTION_ALERT[state]
  if (!def || prevState === state) return null
  const name = childDisplayName || 'Your child'
  return {
    id: 'protection:' + now,
    type: def.type,
    timestamp: now,
    appDisplayName: def.title,
    body: def.body(name),
    reasons: Array.isArray(protection.reasons) ? protection.reasons : [],
    childPublicKey,
    childDisplayName: name,
  }
}

function unreachableAlert (peer, isOnline, alreadyAlertedForLastSeen, now) {
  if (!peer || isOnline || !(peer.lastSeen > 0)) return null
  if (now - peer.lastSeen < UNREACHABLE_MS) return null
  if (alreadyAlertedForLastSeen === peer.lastSeen) return null
  const name = peer.displayName || 'Your child'
  const hours = Math.floor((now - peer.lastSeen) / 3600000)
  return {
    id: 'unreachable:' + peer.lastSeen,
    type: 'unreachable',
    timestamp: now,
    lastSeen: peer.lastSeen,
    appDisplayName: 'Phone not reachable',
    body: `${name}'s phone has not connected for ${hours >= 1 ? hours + 'h' : 'an hour'}. Rules already on the phone keep working, but new changes cannot reach it.`,
    childPublicKey: peer.publicKey,
    childDisplayName: name,
  }
}

module.exports = { protectionAlert, unreachableAlert, UNREACHABLE_MS }
