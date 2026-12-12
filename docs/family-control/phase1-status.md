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

## Simplification (agreed with the owner)

- One parent per child: a child with a parent refuses another (`acceptInvite` and `handleHello`). Co-parent invite route removed.
- One pairing method: the parent shows a QR code (or shares the same link); the child scans it. Child-hosted QR removed.
- Removed: Windows/Linux client (`desktop/`), iPhone app (`ios/`), child "remove supervision" (leave) flow, rules export/import, detailed usage reports screen.
- Kept on purpose: parent device backup in Settings. With the leave flow gone it is the only way to recover a child if the parent's phone is lost.

## Truthful command lifecycle (this step)

| Stage | Meaning | Where |
|------|---------|-------|
| Pending | Parent holds a revision the child has not confirmed | `children:list.policyPending` |
| Received | Child validated and durably stored it (Hyperbee + `policyMeta`) | `policy:ack {status:'received'}` |
| Applied | `UsageStatsModule.applyPolicy` committed it, read it back, the blocker's own `loadPolicy` returns that revision, Accessibility on and service running | `native:policyResult` → `policy:ack {status:'applied'}` |
| Degraded | Same, but Accessibility off or service not running | `status:'degraded'` |
| Failed | Invalid JSON, version mismatch, commit/read-back failure, not adopted, no native module | `status:'failed'` |

The ack carries the revision and hash. A duplicate returns the stored outcome without applying again. A late native result for a superseded revision is ignored. A revision still at Received when the app restarts is handed to native again. The parent's card never says "All good" without a protection report less than 5 minutes old.

Protection health (heartbeat `protection`): healthy / disabled / degraded / unknown, from Accessibility, usage access, blocker service, the native revision vs the accepted one, and the measurement time (`src/protection.js`).

Also: `wipe-data` removed from the device-admin policies; `allowBackup=false` and `data_extraction_rules.xml` keep keys and policies out of cloud backup and device transfer.

Evidence: unit tests (`tests/secure-pairing.test.js`, `ChildCard.test.jsx`); harness scenario `20-truthful-ack` with a SIMULATED native layer. Real Android adoption: NOT VERIFIED.

## Not done yet (Phase 1)

- Explicit "confirm this device" tap on the parent: skipped at the owner's request (simple pairing). The parent's deliberate, expiring, single-use QR is the approval.
- Real-device tests on two phones: NOT VERIFIED.

## Known pre-existing failure

`tests/relayFallback.test.js`: 2 tests fail on upstream too (before any change).

## Phase 1 on real phones

The owner ran the 17-step phone checklist (pairing, block/unblock, status, protection off, offline, reboot, temporary access, unreachable alert, Wi-Fi vs mobile data) and reported all passing on 2026-12-12. Device models and Android versions were not reported.

## Arabic interface

All screens (parent, child, setup, block screen, notifications, alerts) are in Arabic, right-to-left. App name: Family Control. Block-reason strings in `AppBlockerModule` are Arabic and `getBlockCategory` matches the Arabic markers; keep the two in step. The hidden Rules tab and its preset dialog are not translated.

## Phase 3

- Already present in PearGuard and kept: several children per parent, block/allow several apps at once (`apps:decideBatch`), temporary access 15/30/60/120 min (a re-sent grant is deduplicated by its request id and does not restart), daily usage, last connected time.
- New alerts on the parent (with a phone notification): protection turned off or limited (on the change only), and a child phone not connected for an hour (once per offline stretch). `src/health-alerts.js`.
- Parent screens: Home and Settings in the bar (About opens from Settings). Per child: Apps, Usage, Alerts, Settings. The Rules tab (schedules, daily screen-time cap, contacts) is hidden; its code is kept so it can come back.
- Harness: `21-two-children`.

## Identity key sealed with Android Keystore

`UsageStatsModule.getStorageKey` keeps a random 32-byte storage key wrapped by a non-exportable AES-256-GCM key (`family_control_storage_v1`) in the Android Keystore, in the `FamilyControlKeys` preferences (excluded from backups). The shell passes it to the worklet at `init`; `src/identity-store.js` stores the identity secret sealed (libsodium secretbox). An existing plaintext record is sealed on the first start that has a key, then the append-only log is compacted so the plaintext block is gone. If a sealed record cannot be opened (Keystore key missing or wrong), the worklet stops and the UI says so; it never overwrites the identity, and Android keeps enforcing the last applied policy natively. Parent backups still export the secret in clear (by design: they must open on another phone).

Evidence: `tests/identity-store.test.js`; harness `22-sealed-identity` (plaintext gone after compaction, reopens with its key, refuses without it, identity intact). On a real phone: NOT VERIFIED.

## Release

- App id: `com.familysbai.app` (debug builds: `com.familysbai.app.debug`). The Java namespace stays `com.pearguard`.
- Signed releases: Actions > "Android release" > Run workflow, with the four `RELEASE_*` secrets set. The keystore is held by the owner; it is not in the repository.
