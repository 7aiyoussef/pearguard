// src/identity-store.js
//
// Family Control: the identity secret key is stored sealed (XSalsa20-Poly1305,
// libsodium secretbox) under a 32-byte storage key. On Android that key is kept
// wrapped by a non-exportable AES key in the Android Keystore
// (UsageStatsModule.getStorageKey) and handed to the worklet at start.
//
// Hosts without a storage key (tests, the harness) keep the plaintext record,
// exactly as before. A plaintext record found while a key is available is
// sealed (migration); the caller then compacts the append-only log so the old
// plaintext block does not stay on disk.

const sodium = require('sodium-native')

function sealSecret (secretKey, storageKey) {
  const nonce = Buffer.alloc(sodium.crypto_secretbox_NONCEBYTES)
  sodium.randombytes_buf(nonce)
  const ct = Buffer.alloc(secretKey.length + sodium.crypto_secretbox_MACBYTES)
  sodium.crypto_secretbox_easy(ct, secretKey, nonce, storageKey)
  return { v: 1, n: nonce.toString('hex'), c: ct.toString('hex') }
}

function openSecret (enc, storageKey) {
  try {
    if (!enc || enc.v !== 1) return null
    const nonce = Buffer.from(enc.n, 'hex')
    const ct = Buffer.from(enc.c, 'hex')
    if (nonce.length !== sodium.crypto_secretbox_NONCEBYTES || ct.length <= sodium.crypto_secretbox_MACBYTES) return null
    const out = Buffer.alloc(ct.length - sodium.crypto_secretbox_MACBYTES)
    return sodium.crypto_secretbox_open_easy(out, ct, nonce, storageKey) ? out : null
  } catch (_e) {
    return null
  }
}

// Parse a hex storage key from the host; null when absent or malformed.
function parseStorageKey (hex) {
  if (typeof hex !== 'string' || !/^[0-9a-f]{64}$/i.test(hex)) return null
  return Buffer.from(hex, 'hex')
}

// The record to store for a keypair: sealed when a storage key exists.
function identityRecord (keypair, storageKey, extra = {}) {
  const rec = { ...extra, publicKey: Buffer.from(keypair.publicKey).toString('hex') }
  delete rec.secretKey
  delete rec.secretKeyEnc
  if (storageKey) rec.secretKeyEnc = sealSecret(Buffer.from(keypair.secretKey), storageKey)
  else rec.secretKey = Buffer.from(keypair.secretKey).toString('hex')
  return rec
}

// Turn a stored record into a keypair.
//   { keypair, rewrite }  rewrite is the sealed record to store (migration), or null
//   { error }             'locked': sealed but no key / wrong key. Never rewrite then.
function loadIdentity (stored, storageKey) {
  if (stored && stored.secretKeyEnc) {
    if (!storageKey) return { error: 'locked' }
    const sk = openSecret(stored.secretKeyEnc, storageKey)
    if (!sk) return { error: 'locked' }
    return { keypair: { publicKey: Buffer.from(stored.publicKey, 'hex'), secretKey: sk }, rewrite: null }
  }
  const keypair = { publicKey: Buffer.from(stored.publicKey, 'hex'), secretKey: Buffer.from(stored.secretKey, 'hex') }
  return { keypair, rewrite: storageKey ? identityRecord(keypair, storageKey, stored) : null }
}

module.exports = { sealSecret, openSecret, parseStorageKey, identityRecord, loadIdentity }
