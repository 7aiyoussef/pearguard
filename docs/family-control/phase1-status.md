# Family Control — Phase 1 status

Base: upstream PearGuard `2aea5d2`. Branch: `phase1/secure-pairing`.

## Done in this branch

| Item | Change | Evidence |
|------|--------|----------|
| Pairing security | Invites carry a random single-use secret (10 min). A first `hello` from an unknown key is trusted only with a valid proof of that secret, in the opposite role, from the key named in the invite. The secret is deleted once used. | `tests/secure-pairing.test.js`; local-testnet probe: an outsider who knows the child's key is now rejected on both sides |
| Target validation | The child rejects a policy addressed to another device. | unit test |
| Revisions and hashes | The child records `policyMeta {version, hash}`. Stale revision → rejected. Same revision + same hash → acknowledged, not re-applied. Same revision + different hash → rejected. | unit tests |
| Parent is the only author | The parent ignores policies pushed by a child. If the child reports the parent is behind, the parent re-issues its policy above the child's revision. | harness scenario 11 |
| Single-app block | `app:decide` now sends a revisioned `policy:update`, so the ack matches the edit. | probe: parent v2 / acked v2 |
| Relay | Off by default (`relay:enabled` must be explicitly true). | `tests/relay.test.js` |
| APK build | `.github/workflows/android-apk.yml` builds a debug APK on GitHub. | NOT VERIFIED until the first run |

## Not done yet (Phase 1)

- **Truthful Applied**: the ack is still sent when the worklet stores the policy, before Android's native layer confirms it. Next step.
- Protection health in heartbeats (`enforcementActive` is still `null`).
- Explicit "confirm this device" step in the parent UI.
- Removing co-parent UI, `wipe-data` admin policy, Keystore for the identity, backup exclusions.
- Real-device tests on two phones: NOT VERIFIED.

## Known pre-existing failure

`tests/relayFallback.test.js`: 2 tests fail on upstream too (before any change).
