// A parent whose copy of the rules has fallen behind the child's (a stale UI
// snapshot written back, or an old backup restored) pushes an older revision.
// Family Control: the parent is the only author. The child rejects the stale
// revision and reports the revision it holds; the parent re-issues its intended
// policy above it, so the parent's latest edit is what ends up enforced.
module.exports = {
  name: 'stale-push-reply',
  async run (lib, log) {
    const { spawnInstance, call, waitEvent, init, teardown } = lib
    const parent = spawnInstance('parent')
    const child = spawnInstance('child')
    try {
      const [, c] = await Promise.all([init(parent, true), init(child, true)])
      const childPub = c.data.publicKey
      await call(parent, 'setMode', ['parent'])
      await call(child, 'setMode', ['child'])
      await call(parent, 'identity:setName', { name: 'Daddy' })
      await call(child, 'identity:setName', { name: 'Kiddo' })
      const invite = await call(parent, 'invite:generate')
      const paired = Promise.all([
        waitEvent(parent, (m) => m.event === 'peer:paired', 90000),
        waitEvent(child, (m) => m.event === 'peer:paired', 90000),
      ])
      await call(child, 'acceptInvite', [invite.inviteLink])
      await paired
      await call(child, 'apps:sync', { apps: [{ packageName: 'com.a', appName: 'A' }], installedAll: ['com.a'] })
      await new Promise((r) => setTimeout(r, 3000))

      const snapshot = await call(parent, 'policy:get', { childPublicKey: childPub })
      log('UI snapshot taken at v' + snapshot.version)
      // Two edits land after the snapshot, so the child moves two versions on.
      for (const status of ['blocked', 'allowed']) {
        const p = await call(parent, 'policy:get', { childPublicKey: childPub })
        p.apps['com.a'] = { ...p.apps['com.a'], status }
        await call(parent, 'policy:update', { childPublicKey: childPub, policy: p })
        await new Promise((r) => setTimeout(r, 1500))
      }
      const childV = ((await call(child, 'policy:getCurrent')).policy || {}).version
      log('child now at v' + childV)

      // The stale snapshot is written back: parent stores snapshot+1 and pushes it.
      const mark = parent.events.length
      snapshot.apps['com.a'] = { ...snapshot.apps['com.a'], status: 'blocked' }
      await call(parent, 'policy:update', { childPublicKey: childPub, policy: snapshot })
      const staleV = (await call(parent, 'policy:get', { childPublicKey: childPub })).version
      log('parent wrote the stale snapshot back as v' + staleV)
      if (!(staleV < childV)) throw new Error('setup: expected the parent to fall behind the child')

      const deadline = Date.now() + 15000
      let childNow = {}
      while (Date.now() < deadline) {
        childNow = ((await call(child, 'policy:getCurrent')).policy || {})
        if (childNow.version > childV) break
        await new Promise((r) => setTimeout(r, 500))
      }
      const parentNow = await call(parent, 'policy:get', { childPublicKey: childPub })
      const rejected = parent.events.slice(mark).some((m) => m.event === 'policy:rejected')
      log('child moved to v' + childNow.version + ', parent at v' + parentNow.version + ', rejection seen:', rejected)
      if (!rejected) throw new Error('parent was not told its revision was stale')
      if (!(childNow.version > childV)) throw new Error('child never received the re-issued policy')
      if (parentNow.version !== childNow.version) throw new Error('parent v' + parentNow.version + ' != child v' + childNow.version)
      if (childNow.apps['com.a'].status !== 'blocked') throw new Error('child is not enforcing the parent\'s latest edit')
    } finally {
      teardown([parent, child])
    }
  },
}
