# MOD HUB Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Only a verified admin (`dc8128881660@gmail.com` with `email_verified == true` or UID present in `/admins/{uid}`) may create, edit, or delete `/apps/{appId}`, `/updates/{updateId}`, and `/settings/public`.
2. Every `/updates/{updateId}` document created must reference an existing or atomically created `/apps/{appId}` document via `existsAfter(...)`.
3. `createdAt` and `ownerId` / `authorId` fields are immutable after creation and validated against `request.time` and `request.auth.uid`.
4. Regular verified signed-in users may create `/requests/{requestId}` only with `status == 'pending'`, `adminNote == ''`, and `authorId == request.auth.uid`.
5. Private `contactHandle` PII is isolated in `/requests/{requestId}/private/contact`, readable only by the request author or an admin.
6. Non-admins cannot alter arbitrary fields on `/apps/{appId}`; they may only atomically increment `downloads` by exactly `+1` while verified and signed in.
7. Terminal request statuses (`completed`, `rejected`) cannot be overwritten by non-admins; only admins can moderate requests.
8. Every document ID must pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `size() <= 128`).
9. Every string and list has explicit `.size()` boundaries preventing denial-of-wallet payloads.
10. `/admins/{uid}` is strictly read-only for the matching user and never writable from client SDKs.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated app injection**: `POST /apps/fake-app` with no auth -> DENIED.
2. **Non-admin app creation**: verified user `other@example.com` tries creating `/apps/hack` -> DENIED.
3. **Spoofed admin email**: `email: 'dc8128881660@gmail.com'`, `email_verified: false` tries updating `/settings/public` -> DENIED.
4. **Shadow field on app create**: admin sends `isVerified: true` extra field on `/apps/x` -> DENIED.
5. **ID poisoning**: `/apps/bad$id!...` or 200-char doc ID -> DENIED.
6. **Value poisoning on downloads**: user updates `downloads` from `5` to `999999` or string `"10"` -> DENIED.
7. **Orphaned update**: admin creates `/updates/u1` referencing missing `appId: 'does-not-exist'` -> DENIED.
8. **Self-assigned admin role**: regular user writes `/admins/{uid}` with `role: 'admin'` -> DENIED.
9. **Request status shortcut**: user creates `/requests/r1` with `status: 'completed'` -> DENIED.
10. **Request author spoofing**: user creates `/requests/r1` with `authorId: 'someone-else'` -> DENIED.
11. **PII leak on private contact**: non-owner, non-admin calls `get /requests/r1/private/contact` -> DENIED.
12. **Client-forged timestamp**: create `/apps/a1` with `createdAt` set to a year in the past instead of `request.time` -> DENIED.
