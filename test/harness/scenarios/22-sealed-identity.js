// Family Control: with a Keystore storage key the identity secret is stored
// sealed, the plaintext block is compacted out of the log, the same key opens
// it again after a restart, and without the key the worklet refuses to start
// instead of overwriting the identity.
const fs = require('fs')
const path = require('path')

function logContains (dir, needle) {
  let found = false
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (fs.readFileSync(p).includes(needle)) found = true
    }
  }
  walk(dir)
  return found
}

module.exports = {
  name: 'sealed-identity',
  async run (lib, log) {
    const { spawnInstance, respawn, kill, init, waitEvent, teardown } = lib
    const KEY = 'ab'.repeat(32)
    let a = spawnInstance('child')
    try {
      // 1. First start WITHOUT a key: plaintext record, as before.
      a.storageKey = undefined
      const first = await init(a, true)
      const pub = first.data.publicKey
      await kill(a)
      const coreDir = path.join(a.dataDir, 'pearguard', 'core')
      if (!logContains(coreDir, '"secretKey":"')) throw new Error('expected a plaintext record before sealing')

      // 2. Restart WITH a key: same identity, record sealed, log compacted.
      a = respawn(a); a.storageKey = KEY
      const second = await init(a, true)
      if (second.data.publicKey !== pub) throw new Error('identity changed when sealing')
      await new Promise((r) => setTimeout(r, 8000)) // compaction runs 5 s after start
      await kill(a)
      const stillPlain = logContains(coreDir, '"secretKey":"')
      log('plaintext secret still in log after sealing:', stillPlain)
      if (stillPlain) throw new Error('plaintext secret left in the log')

      // 3. Same key again: opens.
      a = respawn(a); a.storageKey = KEY
      const third = await init(a, true)
      if (third.data.publicKey !== pub) throw new Error('sealed identity did not open with its key')
      await kill(a)

      // 4. No key: refuses, and does not overwrite.
      a = respawn(a); a.storageKey = null
      a.child.send({ in: { method: 'init', dataDir: a.dataDir, debug: true, storageKey: null } })
      await waitEvent(a, (m) => m.event === 'identity:locked', 20000)
      await kill(a)
      a = respawn(a); a.storageKey = KEY
      const fifth = await init(a, true)
      if (fifth.data.publicKey !== pub) throw new Error('identity was lost after a keyless start')
      log('sealed, compacted, reopened, locked without key, intact afterwards')
    } finally {
      teardown([a])
    }
  },
}
