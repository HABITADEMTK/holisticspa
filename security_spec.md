# Security Specification — Plataforma Editorial & Landings Puebla

## 1. Data Invariants

1. **Public Read Scope (`/pages/{pageId}`)**: Public visitors may only `get` individual page documents whose `pageId` matches `^(home|puebla_landing[1-5])$`. Blanket collection `list` is prohibited for public visitors.
2. **Strict Admin Write Gate**: Only verified administrators (`request.auth != null && request.auth.token.email_verified == true` and either the bootstrapped admin email or an existing `/admins/{uid}` document) may `create`, `update`, or `delete` documents in `/pages/{pageId}`.
3. **PII & RBAC Isolation (`/admins/{adminUid}`)**: Admin email addresses are PII and never exposed to other users. Only the admin reading their own record (`request.auth.uid == adminUid`) or the bootstrapped admin may read `/admins/{adminUid}`. Self-promotion to admin is strictly forbidden.
4. **Immutable Fields & Temporal Integrity**: `pageId`, `slug`, and `createdAt` are immutable after creation. `createdAt` (on create) and `updatedAt` (on create and update) MUST equal `request.time`.
5. **Volumetric & Schema Guardrails**: Every string field enforces strict `.size()` limits matching `firebase-blueprint.json`. `socialLinks` is capped at `<= 8` items with shape validation. No extra shadow fields are permitted (`hasOnly`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated Write**: Anonymous visitor tries `setDoc(/pages/home, validPayload)`.
2. **Non-Admin Authenticated Write**: Regular signed-in user tries `updateDoc(/pages/puebla_landing1, { title: "Hacked" })`.
3. **Unverified Email Spoof**: Attacker signs in with `email == "humanlabs002@gmail.com"` and `email_verified == false` and attempts to write `/pages/home`.
4. **Shadow Field Injection**: Admin sends all valid fields plus `"isSuperAdmin": true` to `/pages/home`.
5. **Invalid Document ID Poisoning**: Admin attempts to create `/pages/../../etc/passwd` or a 200-char ID or `/pages/puebla_landing99`.
6. **Value Poisoning (Oversized String)**: Admin tries to update `subtitle` with a 2,000-character string exceeding `maxLength: 600`.
7. **Invalid Enum Value**: Admin sends `ctaStyle: "rainbow"` (not in `['whatsapp', 'amber', 'obsidian', 'telegram']`).
8. **Identity Spoofing on `updatedBy`**: Admin sets `updatedBy: "different-uid"` instead of `request.auth.uid`.
9. **Immutable Field Tampering**: Admin attempts to modify `createdAt` or `slug` during an `update` on `/pages/puebla_landing2`.
10. **Forged Client Timestamp**: Admin supplies a backdated client timestamp for `updatedAt` instead of `serverTimestamp()` (`request.time`).
11. **Unbounded Array / Malformed Array Element**: Admin sends 9 items in `socialLinks` or an invalid string element inside `socialLinks`.
12. **RBAC Self-Promotion & PII Scraping**: Non-admin tries to create `/admins/{ownUid}` with `{ role: "admin" }` or read `/admins/{otherAdminUid}` or list `/pages`.
