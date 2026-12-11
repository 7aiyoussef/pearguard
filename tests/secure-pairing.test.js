// tests/secure-pairing.test.js
//
// Family Control Phase 1: parent-approved pairing and policy validation.
const { createDispatch, handlePolicyUpdate, policyHash } = require('../src/bare-dispatch')
const { protectionState, applyOutcome } = require('../src/protection')
const { parseInviteLink, buildInviteLink } = require('../src/invite')
const { generateKeypair } = require('../src/identity')
const pairing = require('../src/pairing')

const hex = (kp) => Buffer.from(kp.publicKey).toString('hex')

// Minimal ordered key/value store with the Hyperbee calls the code uses.
function memDb (init = {}) {
  const m = new Map(Object.entries(init))
  return {
    m,
    async get (k) { return m.has(k) ? { key: k, value: JSON.parse(JSON.stringify(m.get(k))) } : null },
    async put (k, v) { m.set(k, JSON.parse(JSON.stringify(v))) },
    async del (k) { m.delete(k) },
    createReadStream ({ gt, lt }) {
      const keys = [...m.keys()].filter((k) => k > gt && k < lt).sort()
      return (async function * () { for (const k of keys) yield { key: k, value: m.get(k) } })()
    },
  }
}

function ctxFor (kp, db, mode) {
  return { db, identity: kp, mode, getMode: () => mode, peers: new Map(), send: jest.fn(), joinTopic: jest.fn().mockResolvedValue(), sendToPeer: jest.fn() }
}

describe('invites carry a single-use pairing secret', () => {
  test('invite:generate stores the secret and puts it in the link', async () => {
    const kp = generateKeypair(); const db = memDb()
    const res = await createDispatch(ctxFor(kp, db, 'parent'))('invite:generate', [])
    const parsed = parseInviteLink(res.inviteLink)
    expect(parsed.ok).toBe(true)
    expect(pairing.isValidSecret(parsed.pairingSecret)).toBe(true)
    expect(db.m.get('pendingInviteTopic:' + parsed.swarmTopic).secret).toBe(parsed.pairingSecret)
    expect(res.expiresAt).toBeGreaterThan(Date.now())
  })

  test('acceptInvite refuses an invite without a secret', async () => {
    const parent = generateKeypair(); const child = generateKeypair()
    const link = buildInviteLink({ parentPublicKey: hex(parent), swarmTopic: 'cd'.repeat(32) })
    await expect(createDispatch(ctxFor(child, memDb(), 'child'))('acceptInvite', [link])).rejects.toThrow(/older version/)
  })

  test('a child that already has a parent refuses a second one', async () => {
    const parentA = generateKeypair(); const parentB = generateKeypair(); const child = generateKeypair()
    const db = memDb({ ['peers:' + hex(parentA)]: { publicKey: hex(parentA) } })
    const link = buildInviteLink({ parentPublicKey: hex(parentB), swarmTopic: 'cd'.repeat(32), pairingSecret: 'ab'.repeat(32) })
    await expect(createDispatch(ctxFor(child, db, 'child'))('acceptInvite', [link])).rejects.toThrow(/already has a parent/)
  })

  test('a malformed secret makes the invite invalid', () => {
    const link = buildInviteLink({ parentPublicKey: 'aa'.repeat(32), swarmTopic: 'cd'.repeat(32), pairingSecret: 'nothex' })
    expect(parseInviteLink(link).ok).toBe(false)
  })
})

describe('pairing proofs', () => {
  const now = Date.now()
  async function hostAndJoiner () {
    const parent = generateKeypair(); const child = generateKeypair()
    const pdb = memDb(); const cdb = memDb()
    const res = await createDispatch(ctxFor(parent, pdb, 'parent'))('invite:generate', [])
    await createDispatch(ctxFor(child, cdb, 'child'))('acceptInvite', [res.inviteLink])
    return { parent, child, pdb, cdb }
  }

  test('both sides of a real invite verify each other', async () => {
    const { parent, child, pdb, cdb } = await hostAndJoiner()
    const childProofs = pairing.proofsFor(await pairing.pendingSecrets(cdb, now), hex(child), hex(parent))
    expect(childProofs).toHaveLength(1)
    const onParent = pairing.matchHello(await pairing.pendingSecrets(pdb, now), childProofs, hex(child), hex(parent))
    expect(onParent).not.toBeNull()
    const parentProof = [pairing.pairingProof(onParent.secret, hex(parent), hex(child))]
    expect(pairing.matchHello(await pairing.pendingSecrets(cdb, now), parentProof, hex(parent), hex(child))).not.toBeNull()
  })

  test('an outsider without the secret is rejected', async () => {
    const { parent, pdb } = await hostAndJoiner()
    const outsider = generateKeypair()
    const fake = [pairing.pairingProof('11'.repeat(32), hex(outsider), hex(parent))]
    expect(pairing.matchHello(await pairing.pendingSecrets(pdb, now), fake, hex(outsider), hex(parent))).toBeNull()
    expect(pairing.matchHello(await pairing.pendingSecrets(pdb, now), undefined, hex(outsider), hex(parent))).toBeNull()
  })

  test('a proof stolen from the child cannot be replayed by another key', async () => {
    const { parent, child, pdb, cdb } = await hostAndJoiner()
    const childProofs = pairing.proofsFor(await pairing.pendingSecrets(cdb, now), hex(child), hex(parent))
    const outsider = generateKeypair()
    expect(pairing.matchHello(await pairing.pendingSecrets(pdb, now), childProofs, hex(outsider), hex(parent))).toBeNull()
  })

  test('the joiner only accepts the parent named in the invite', async () => {
    const { parent, child, pdb, cdb } = await hostAndJoiner()
    const secret = (await pairing.pendingSecrets(pdb, now))[0].secret
    const impostor = generateKeypair()
    const proof = [pairing.pairingProof(secret, hex(impostor), hex(child))]
    expect(pairing.matchHello(await pairing.pendingSecrets(cdb, now), proof, hex(impostor), hex(child))).toBeNull()
    expect(hex(parent)).not.toBe(hex(impostor))
  })

  test('expired secrets are ignored', async () => {
    const { pdb } = await hostAndJoiner()
    expect(await pairing.pendingSecrets(pdb, now + pairing.PAIRING_TTL_MS + 1000)).toHaveLength(0)
  })
})

describe('child policy validation', () => {
  const child = generateKeypair()
  const me = hex(child)
  const parentKey = 'pp'.replace(/p/g, 'a').repeat(32)
  const setup = (init) => {
    const db = memDb({ identity: { publicKey: me, secretKey: 'x' }, ...init })
    return { db, send: jest.fn(), reply: jest.fn() }
  }
  const apply = (t, p) => handlePolicyUpdate(p, t.db, t.send, null, parentKey, t.reply)
  const nativeCalls = (t) => t.send.mock.calls.filter(([m]) => m.method === 'native:applyPolicy').length
  const lastAck = (t) => t.reply.mock.calls.at(-1)[1]

  test('a policy addressed to another device is rejected and not applied', async () => {
    const t = setup()
    await apply(t, { version: 1, childPublicKey: 'ff'.repeat(32), apps: { a: { status: 'allowed' } } })
    expect(await t.db.get('policy')).toBeNull()
    expect(nativeCalls(t)).toBe(0)
    expect(lastAck(t).payload).toMatchObject({ status: 'rejected', reason: 'wrong_target' })
  })

  test('a new revision is applied and recorded with its hash', async () => {
    const t = setup()
    const p = { version: 3, childPublicKey: me, apps: { a: { status: 'blocked' } } }
    await apply(t, { ...p })
    expect(nativeCalls(t)).toBe(1)
    expect((await t.db.get('policyMeta')).value).toMatchObject({ version: 3, hash: policyHash(p) })
  })

  test('a duplicate is acknowledged without being applied twice', async () => {
    const t = setup()
    const p = { version: 3, childPublicKey: me, apps: { a: { status: 'blocked' } } }
    await apply(t, { ...p })
    await apply(t, { ...p })
    expect(nativeCalls(t)).toBe(1)
    expect(lastAck(t).payload).toMatchObject({ version: 3, hash: policyHash(p), status: 'received' })
  })

  test('the same revision with different content is rejected', async () => {
    const t = setup()
    await apply(t, { version: 3, childPublicKey: me, apps: { a: { status: 'blocked' } } })
    await apply(t, { version: 3, childPublicKey: me, apps: { a: { status: 'allowed' } } })
    expect(nativeCalls(t)).toBe(1)
    expect((await t.db.get('policy')).value.apps.a.status).toBe('blocked')
    expect(lastAck(t).payload).toMatchObject({ status: 'rejected', reason: 'revision_conflict' })
  })

  test('a stale revision is rejected', async () => {
    const t = setup()
    await apply(t, { version: 5, childPublicKey: me, apps: { a: { status: 'blocked' } } })
    await apply(t, { version: 4, childPublicKey: me, apps: { a: { status: 'allowed' } } })
    expect(nativeCalls(t)).toBe(1)
    expect((await t.db.get('policy')).value.version).toBe(5)
  })

  test('a local change on the child does not make a re-send look like a conflict', async () => {
    const t = setup()
    const p = { version: 2, childPublicKey: me, apps: { a: { status: 'blocked' } } }
    await apply(t, { ...p })
    const local = (await t.db.get('policy')).value
    local.apps.newapp = { status: 'pending' }
    await t.db.put('policy', local)
    await apply(t, { ...p })
    expect(lastAck(t).payload.status).toBe('received')
    expect((await t.db.get('policy')).value.apps.newapp).toBeDefined()
  })
})

describe('truthful acknowledgment', () => {
  const child = generateKeypair()
  const me = hex(child)
  const parentKey = 'ab'.repeat(32)
  const P = (v, st) => ({ version: v, childPublicKey: me, apps: { a: { status: st } } })

  async function setup () {
    const db = memDb({ identity: { publicKey: me, secretKey: 'x' } })
    const send = jest.fn(); const reply = jest.fn(); const toParents = jest.fn()
    const dispatch = createDispatch({ ...ctxFor(child, db, 'child'), send, sendToAllParents: toParents })
    return { db, send, reply, toParents, dispatch }
  }
  const nativeMsg = (t) => t.send.mock.calls.map(([m]) => m).filter((m) => m.method === 'native:applyPolicy').at(-1)

  test('receiving a policy acks Received only, and hands it to native with version and hash', async () => {
    const t = await setup()
    await handlePolicyUpdate(P(1, 'blocked'), t.db, t.send, t.toParents, parentKey, t.reply)
    expect(t.reply.mock.calls.at(-1)[1].payload).toMatchObject({ version: 1, status: 'received' })
    expect(t.toParents).not.toHaveBeenCalled()
    expect(nativeMsg(t).args).toMatchObject({ version: 1, hash: policyHash(P(1, 'blocked')) })
  })

  test('native success with Accessibility on reports Applied to the parent', async () => {
    const t = await setup()
    await handlePolicyUpdate(P(1, 'blocked'), t.db, t.send, t.toParents, parentKey, t.reply)
    const { version, hash } = nativeMsg(t).args
    await t.dispatch('native:policyResult', { version, hash, ok: true, accessibility: true, serviceConnected: true })
    expect(t.toParents.mock.calls.at(-1)[0].payload).toMatchObject({ version: 1, hash, status: 'applied' })
    expect((await t.db.get('policyMeta')).value.outcome).toBe('applied')
  })

  test('native failure reports Failed; Accessibility off reports Degraded', async () => {
    const t = await setup()
    await handlePolicyUpdate(P(1, 'blocked'), t.db, t.send, t.toParents, parentKey, t.reply)
    let { version, hash } = nativeMsg(t).args
    await t.dispatch('native:policyResult', { version, hash, ok: false, error: 'persist_failed' })
    expect(t.toParents.mock.calls.at(-1)[0].payload).toMatchObject({ status: 'failed', reason: 'persist_failed' })
    await handlePolicyUpdate(P(2, 'allowed'), t.db, t.send, t.toParents, parentKey, t.reply)
    ;({ version, hash } = nativeMsg(t).args)
    await t.dispatch('native:policyResult', { version, hash, ok: true, accessibility: false, serviceConnected: false })
    expect(t.toParents.mock.calls.at(-1)[0].payload).toMatchObject({ version: 2, status: 'degraded', reason: 'accessibility_off' })
  })

  test('a late native result for a superseded revision is ignored', async () => {
    const t = await setup()
    await handlePolicyUpdate(P(1, 'blocked'), t.db, t.send, t.toParents, parentKey, t.reply)
    const old = nativeMsg(t).args
    await handlePolicyUpdate(P(2, 'allowed'), t.db, t.send, t.toParents, parentKey, t.reply)
    expect(await t.dispatch('native:policyResult', { version: old.version, hash: old.hash, ok: true, accessibility: true, serviceConnected: true })).toEqual({ ignored: true })
    expect(t.toParents).not.toHaveBeenCalled()
  })

  test('a duplicate returns the stored outcome and is not applied again', async () => {
    const t = await setup()
    await handlePolicyUpdate(P(1, 'blocked'), t.db, t.send, t.toParents, parentKey, t.reply)
    const { version, hash } = nativeMsg(t).args
    await t.dispatch('native:policyResult', { version, hash, ok: true, accessibility: true, serviceConnected: true })
    const applies = t.send.mock.calls.filter(([m]) => m.method === 'native:applyPolicy').length
    await handlePolicyUpdate(P(1, 'blocked'), t.db, t.send, t.toParents, parentKey, t.reply)
    expect(t.send.mock.calls.filter(([m]) => m.method === 'native:applyPolicy').length).toBe(applies)
    expect(t.reply.mock.calls.at(-1)[1].payload).toMatchObject({ version: 1, status: 'applied' })
  })
})

describe('protection health', () => {
  const now = 1_000_000_000
  const ok = { accessibility: true, serviceConnected: true, usageStats: true, policyVersion: 4, measuredAt: now - 1000 }
  test('healthy only when everything is on and native holds the accepted revision', () => {
    expect(protectionState(ok, { version: 4 }, now).state).toBe('healthy')
    expect(protectionState(ok, { version: 5 }, now)).toMatchObject({ state: 'degraded', reasons: ['policy_not_applied'] })
  })
  test('Accessibility off is Disabled, a stopped service or missing usage access is Degraded', () => {
    expect(protectionState({ ...ok, accessibility: false }, { version: 4 }, now).state).toBe('disabled')
    expect(protectionState({ ...ok, serviceConnected: false }, { version: 4 }, now).state).toBe('degraded')
    expect(protectionState({ ...ok, usageStats: false }, { version: 4 }, now).state).toBe('degraded')
  })
  test('no measurement or an old one is Unknown, never Healthy', () => {
    expect(protectionState(null, { version: 4 }, now).state).toBe('unknown')
    expect(protectionState({ ...ok, measuredAt: now - 10 * 60 * 1000 }, { version: 4 }, now).state).toBe('unknown')
  })
  test('apply outcomes', () => {
    expect(applyOutcome({ ok: true, accessibility: true, serviceConnected: true }).status).toBe('applied')
    expect(applyOutcome({ ok: true, accessibility: true, serviceConnected: false }).status).toBe('degraded')
    expect(applyOutcome({ ok: false, error: 'not_adopted' })).toEqual({ status: 'failed', reason: 'not_adopted' })
    expect(applyOutcome(undefined).status).toBe('failed')
  })
})
