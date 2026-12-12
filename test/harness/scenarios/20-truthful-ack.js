// Family Control: the parent may show a rule as Applied only after the child's
// Android layer confirmed it. Uses the harness's SIMULATED native layer, so it
// proves the protocol, not real enforcement (that needs a phone).
module.exports = {
  name: 'truthful-ack',
  async run (lib, log) {
    const { spawnInstance, call, waitEvent, init, teardown } = lib
    const parent = spawnInstance('parent')
    const child = spawnInstance('child')
    try {
      const [, c] = await Promise.all([init(parent, true), init(child, true)])
      const childPub = c.data.publicKey
      await call(parent, 'setMode', ['parent'])
      await call(child, 'setMode', ['child'])
      const invite = await call(parent, 'invite:generate')
      const paired = Promise.all([
        waitEvent(parent, (m) => m.event === 'peer:paired', 90000),
        waitEvent(child, (m) => m.event === 'peer:paired', 90000),
      ])
      await call(child, 'acceptInvite', [invite.inviteLink])
      await paired
      await call(child, 'apps:sync', { apps: [{ packageName: 'com.a', appName: 'A' }], installedAll: ['com.a'] })
      await new Promise((r) => setTimeout(r, 2000))

      const status = async () => ((await call(parent, 'children:list')).find((x) => x.publicKey === childPub) || {})
      const edit = async (st) => {
        const p = await call(parent, 'policy:get', { childPublicKey: childPub })
        p.apps['com.a'] = { ...(p.apps['com.a'] || {}), status: st }
        await call(parent, 'policy:update', { childPublicKey: childPub, policy: p })
        return (await call(parent, 'policy:get', { childPublicKey: childPub })).version
      }
      const settle = async (v, want, ms = 10000) => {
        const end = Date.now() + ms
        let k
        do { await new Promise((r) => setTimeout(r, 300)); k = await status() } while (!(k.policyStatus && k.policyStatus.version === v && want.includes(k.policyStatus.status)) && Date.now() < end)
        return k
      }

      // 1. Native confirms with Accessibility on: Applied.
      let v = await edit('blocked')
      let k = await settle(v, ['applied'])
      log('native ok:', JSON.stringify(k.policyStatus), 'pending', k.policyPending)
      if (k.policyStatus?.status !== 'applied' || k.ackedPolicyVersion !== v) throw new Error('confirmed policy not shown as Applied')

      // 2. Saved but Accessibility off: Degraded, never Applied.
      child.nativeSim = { accessibility: false, serviceConnected: false }
      v = await edit('allowed')
      k = await settle(v, ['degraded'])
      log('accessibility off:', JSON.stringify(k.policyStatus))
      if (k.policyStatus?.status !== 'degraded' || k.policyStatus.reason !== 'accessibility_off') throw new Error('disabled protection not reported as Degraded')

      // 3. Native fails to persist: Failed, and the parent keeps waiting.
      child.nativeSim = { fail: 'persist_failed' }
      v = await edit('blocked')
      k = await settle(v, ['failed'])
      log('native failure:', JSON.stringify(k.policyStatus), 'pending', k.policyPending)
      if (k.policyStatus?.status !== 'failed' || k.policyPending !== true) throw new Error('native failure not reported as Failed')

      // 4. No native layer answers at all: stays Received, never Applied.
      child.nativeSim = null
      v = await edit('allowed')
      await new Promise((r) => setTimeout(r, 4000))
      k = await status()
      log('no native answer:', JSON.stringify(k.policyStatus), 'pending', k.policyPending)
      if (k.policyStatus?.version !== v || k.policyStatus.status !== 'received' || k.policyPending !== true) throw new Error('a received-only policy was not left at Received')

    } finally {
      teardown([parent, child])
    }
  },
}
