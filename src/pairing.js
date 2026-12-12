// src/pairing.js
//
// Parent-approved pairing (Family Control, Phase 1).
//
// Before this module, any device that knew a peer's public key could connect
// with a signed `hello` and be stored as a trusted peer. Now a first `hello`
// from an unknown identity is accepted only when it proves knowledge of a
// single-use secret that travelled in an invite the user scanned or pasted.
//
//   1. The host (parent, or child for a child-hosted QR) creates an invite with a
//      random 32-byte secret and stores it in a pending record with a timestamp.
//   2. The joiner stores the same secret with the host's expected public key.
//   3. Each side's first hello carries pairProofs: keyed BLAKE2b of
//      (sender key, receiver key) under the secret. Swarm noise key == identity
//      key in this app, so the proof is bound to the actual connection.
//   4. The receiver accepts an unknown identity only if one of its own unexpired
//      pending secrets verifies a proof, and (for a joiner) only from the exact
//      host key named in the invite.
//   5. The matching pending record is deleted once the peer is stored, so the
//      secret is consumed. Records older than PAIRING_TTL_MS are ignored.

const sodium = require('sodium-native')

const PAIRING_TTL_MS = 10 * 60 * 1000
const MAX_PROOFS = 4
const HEX_64 = /^[0-9a-f]{64}$/

function newPairingSecret () {
  const buf = Buffer.alloc(32)
  sodium.randombytes_buf(buf)
  return buf.toString('hex')
}

function isValidSecret (s) {
  return typeof s === 'string' && HEX_64.test(s)
}

function pairingProof (secretHex, senderKeyHex, receiverKeyHex) {
  const out = Buffer.alloc(32)
  const msg = Buffer.from('pearguard-pair-v1:' + senderKeyHex + ':' + receiverKeyHex)
  sodium.crypto_generichash(out, msg, Buffer.from(secretHex, 'hex'))
  return out.toString('hex')
}

function proofEquals (a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !HEX_64.test(a) || !HEX_64.test(b)) return false
  return sodium.sodium_memcmp(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'))
}

// Every unexpired pending pairing secret this device holds, newest first.
// expectedPeer is the remote identity the secret is bound to, when known
// (the joiner always knows the host's key from the invite).
async function pendingSecrets (db, now) {
  const out = []
  const scan = async (prefix, toEntry) => {
    for await (const { key, value } of db.createReadStream({ gt: prefix, lt: prefix + '~' })) {
      const e = value && toEntry(value)
      if (!e || !isValidSecret(e.secret)) continue
      if (!(e.createdAt > 0) || now - e.createdAt > PAIRING_TTL_MS || e.createdAt > now + 60000) continue
      out.push({ key, ...e })
    }
  }
  await scan('pendingInviteTopic:', (v) => ({ secret: v.secret, createdAt: v.createdAt, topicHex: v.topicHex, expectedPeer: null }))
  await scan('pendingParent:', (v) => ({ secret: v.secret, createdAt: v.ts, topicHex: v.swarmTopic, expectedPeer: v.publicKey }))
  await scan('pendingChild:', (v) => ({ secret: v.secret, createdAt: v.ts, topicHex: v.swarmTopic, expectedPeer: v.publicKey }))
  out.sort((a, b) => b.createdAt - a.createdAt)
  return out
}

// Proofs to attach to a hello sent to remoteKeyHex. Empty for a known peer.
function proofsFor (secrets, myKeyHex, remoteKeyHex) {
  return secrets
    .filter((s) => !s.expectedPeer || s.expectedPeer === remoteKeyHex)
    .slice(0, MAX_PROOFS)
    .map((s) => pairingProof(s.secret, myKeyHex, remoteKeyHex))
}

// Find the pending secret that authorises an unknown peer's hello, or null.
function matchHello (secrets, helloProofs, peerKeyHex, myKeyHex) {
  if (!Array.isArray(helloProofs) || helloProofs.length === 0) return null
  const proofs = helloProofs.slice(0, MAX_PROOFS)
  for (const s of secrets) {
    if (s.expectedPeer && s.expectedPeer !== peerKeyHex) continue
    const want = pairingProof(s.secret, peerKeyHex, myKeyHex)
    if (proofs.some((p) => proofEquals(p, want))) return s
  }
  return null
}

module.exports = {
  PAIRING_TTL_MS,
  newPairingSecret,
  isValidSecret,
  pairingProof,
  pendingSecrets,
  proofsFor,
  matchHello,
}
