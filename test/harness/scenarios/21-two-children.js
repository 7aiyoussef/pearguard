// Family Control: one parent, two children. Each child is paired with its own
// invite, gets only its own rules, and reports its own status.
module.exports = {
  name: 'two-children',
  async run (lib, log) {
    const { spawnInstance, call, waitEvent, init, teardown } = lib
    const parent = spawnInstance('parent')
    const a = spawnInstance('child')
    const b = spawnInstance('child-b')
    try {
      const [, ia, ib] = await Promise.all([init(parent, true), init(a, true), init(b, true)])
      await call(parent, 'setMode', ['parent'])
      await call(a, 'setMode', ['child'])
      await call(b, 'setMode', ['child'])
      for (const kid of [a, b]) {
        const invite = await call(parent, 'invite:generate')
        const paired = waitEvent(kid, (m) => m.event === 'peer:paired', 90000)
        await call(kid, 'acceptInvite', [invite.inviteLink])
        await paired
        await call(kid, 'apps:sync', { apps: [{ packageName: 'com.game', appName: 'Game' }], installedAll: ['com.game'] })
      }
      const pa = ia.data.publicKey; const pb = ib.data.publicKey
      await new Promise((r) => setTimeout(r, 2000))
      const kids = await call(parent, 'children:list')
      log('children on parent:', kids.length)
      if (kids.length !== 2) throw new Error('expected 2 children, got ' + kids.length)

      const p = await call(parent, 'policy:get', { childPublicKey: pa })
      p.apps['com.game'] = { ...(p.apps['com.game'] || {}), status: 'blocked' }
      await call(parent, 'policy:update', { childPublicKey: pa, policy: p })
      await new Promise((r) => setTimeout(r, 2500))
      const curA = (await call(a, 'policy:getCurrent')).policy
      const curB = (await call(b, 'policy:getCurrent')).policy
      log('A game:', curA.apps['com.game']?.status, '| B game:', curB.apps['com.game']?.status)
      if (curA.apps['com.game']?.status !== 'blocked') throw new Error('child A did not get its block')
      if (curB.apps['com.game']?.status === 'blocked') throw new Error('child B got child A\'s rule')
      const list = await call(parent, 'children:list')
      const sa = list.find((x) => x.publicKey === pa).policyStatus
      const sb = list.find((x) => x.publicKey === pb).policyStatus
      log('status A', sa && sa.status + ' v' + sa.version, '| status B', sb && sb.status + ' v' + sb.version)
      if (!sa || sa.status !== 'applied' || sa.version !== curA.version) throw new Error('child A status not applied')
    } finally {
      teardown([parent, a, b])
    }
  },
}
