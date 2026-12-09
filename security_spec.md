# Security Specification — Holistic Spa Editorial Contact Directory

## 1. Data Invariants
1. **Default Deny**: All unmatched paths deny read and write (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Admin Sole Authority**: Only the verified owner account (`request.auth.token.email == 'humanlabs002@gmail.com' && request.auth.token.email_verified == true`) may create, update, delete, or list `/pages`, write `/site/directory`, read/list/reset/delete `/clickCounters`, or access `/admins`.
3. **Public Single-Doc Reads Only**: Public visitors may only call `get` on valid `/pages/{pageId}` and `/site/directory`. Collection scraping (`list`) is denied for public users.
4. **Strict Schema & Legacy Migration Safety**:
   - Every `/pages/{pageId}` document must satisfy `isValidPageConfig(incoming(), pageId)` with exact allowed keys and bounded string/list lengths.
   - Deprecated Google Maps fields (`showMap`, `mapTitle`, `mapAddress`, `mapUrl`) are strictly rejected in `incoming()`, while allowed in `affectedKeys()` during admin update solely so legacy documents can be cleanly migrated and stripped without permission failures.
5. **Click Counter Integrity**:
   - Public visitors cannot `get`, `list`, `delete`, or reset `/clickCounters/{counterId}`.
   - Public visitors may only `create` with `count == 1` or `update` with `incoming().count == existing().count + 1` and immutable `counterId`, `pageId`, `buttonKey`, `createdAt`.
   - Only the verified admin may reset `count == 0` with `lastResetAt == request.time`.
6. **Temporal Integrity**: All `createdAt` (on create) and `updatedAt` (on create/update) must strictly equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated `create` to `/pages/dir_cdmx`.
2. Non-admin authenticated `update` to `/pages/home`.
3. Spoofed admin email with `email_verified == false` attempting `get` on `/clickCounters/home__primary_cta`.
4. Unauthenticated `list` scraping on `/clickCounters`.
5. Public reset attempt (`count: 0`) on `/clickCounters/dir_puebla__phone_cta`.
6. Public inflation attack (`count + 10`) on `/clickCounters/home__primary_cta`.
7. Shadow field injection (`ghostFlag: true` or removed `showMap: true`) by admin on `/pages/home`.
8. Path poisoning on `/site/other`.
9. Value poisoning with oversized `phoneNumber` (>32 chars) by admin on `/pages/home`.
10. Immutable `buttonKey` tampering on `/clickCounters/home__primary_cta`.
11. Forged client timestamp (`updatedAt: '2025-01-01T00:00:00Z'`) on `/pages/puebla_landing4`.
12. Non-admin tampering on `/site/directory`.
