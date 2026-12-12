const { sealSecret, openSecret, parseStorageKey, identityRecord, loadIdentity } = require('../src/identity-store')
const { generateKeypair } = require('../src/identity')
const sodium = require('sodium-native')

const key = () => { const k = Buffer.alloc(32); sodium.randombytes_buf(k); return k }

describe('identity sealing', () => {
  test('seal and open round-trip; a wrong key or tampering fails', () => {
    const kp = generateKeypair(); const k = key()
    const enc = sealSecret(kp.secretKey, k)
    expect(openSecret(enc, k).equals(kp.secretKey)).toBe(true)
    expect(openSecret(enc, key())).toBeNull()
    expect(openSecret({ ...enc, c: enc.c.slice(0, -2) + (enc.c.endsWith('00') ? '01' : '00') }, k)).toBeNull()
    expect(openSecret(null, k)).toBeNull()
  })

  test('the sealed record carries no plaintext secret', () => {
    const kp = generateKeypair(); const k = key()
    const rec = identityRecord(kp, k, { createdAt: 1 })
    expect(rec.secretKey).toBeUndefined()
    expect(JSON.stringify(rec)).not.toContain(kp.secretKey.toString('hex'))
    expect(rec.createdAt).toBe(1)
  })

  test('without a key the record stays as before (tests, harness)', () => {
    const kp = generateKeypair()
    const rec = identityRecord(kp, null)
    expect(rec.secretKey).toBe(kp.secretKey.toString('hex'))
    expect(loadIdentity(rec, null)).toMatchObject({ rewrite: null })
  })

  test('a plaintext record is migrated when a key is available', () => {
    const kp = generateKeypair(); const k = key()
    const plain = { publicKey: kp.publicKey.toString('hex'), secretKey: kp.secretKey.toString('hex'), createdAt: 5 }
    const out = loadIdentity(plain, k)
    expect(out.keypair.secretKey.equals(kp.secretKey)).toBe(true)
    expect(out.rewrite.secretKey).toBeUndefined()
    expect(out.rewrite.createdAt).toBe(5)
    expect(loadIdentity(out.rewrite, k).keypair.secretKey.equals(kp.secretKey)).toBe(true)
  })

  test('a sealed record without the right key is locked, never rewritten', () => {
    const kp = generateKeypair(); const k = key()
    const sealed = identityRecord(kp, k)
    expect(loadIdentity(sealed, null)).toEqual({ error: 'locked' })
    expect(loadIdentity(sealed, key())).toEqual({ error: 'locked' })
  })

  test('storage keys from the host are validated', () => {
    expect(parseStorageKey('ab'.repeat(32))).toHaveLength(32)
    expect(parseStorageKey('xyz')).toBeNull()
    expect(parseStorageKey(null)).toBeNull()
  })
})
