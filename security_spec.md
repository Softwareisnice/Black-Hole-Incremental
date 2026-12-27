# Security Specification — Aetherwerk Cloud Saves

## 1. Data Invariants
1. Each save document lives at `/gameSaves/{userId}` where `userId == request.auth.uid`.
2. Users may ONLY read (`get`), create, update, or delete their own save document. Collection listing (`list`) is strictly denied.
3. All writes require an authenticated user (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`).
4. `ownerId` must equal `request.auth.uid` on create and remain immutable on update.
5. `createdAt` must equal `request.time` on create and remain immutable on update.
6. `updatedAt` must equal `request.time` on both create and update.
7. Shadow fields (any key outside the declared schema allowlist) are rejected on both create and update.
8. All numeric counters must be non-negative finite numbers within safe upper bounds; all maps and lists are strictly size-bounded.
9. Document IDs must match `^[a-zA-Z0-9_\\-]+$` and have length `<= 128`.
10. Zero PII (no email, phone, address) is stored inside `/gameSaves/{userId}`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /gameSaves/uidA` with `auth == null`.
2. **Cross-user read**: `GET /gameSaves/uidB` with `auth.uid == "uidA"`.
3. **Collection scraping**: `LIST /gameSaves` with `auth.uid == "uidA"`.
4. **Unverified email write**: `CREATE /gameSaves/uidA` with `email_verified: false`.
5. **Identity spoofing**: `CREATE /gameSaves/uidA` with `ownerId: "uidB"`.
6. **Shadow field injection (create)**: `CREATE /gameSaves/uidA` with extra key `"isAdmin": true`.
7. **Shadow field injection (update)**: `UPDATE /gameSaves/uidA` with extra key `"hacked": true`.
8. **Immutable ownerId hijack**: `UPDATE /gameSaves/uidA` changing `ownerId` to `"uidB"`.
9. **Timestamp forgery**: `CREATE /gameSaves/uidA` with client-supplied `createdAt` != `request.time`.
10. **Negative currency poisoning**: `UPDATE /gameSaves/uidA` with `aether: -500`.
11. **Unbounded array DoW attack**: `UPDATE /gameSaves/uidA` with `upgrades` array of 500 elements.
12. **ID poisoning**: `GET /gameSaves/invalid$id!with*bad#chars` or 200-char ID.
