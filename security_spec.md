# Security Specification — Plataforma Editorial, Páginas Dinámicas y Contadores de Clics

## 1. Data Invariants

1. **Public Read Scope (`/pages/{pageId}` & `/site/directory`)**: Public visitors may only `get` individual page documents whose `pageId` matches `^(home|puebla_[a-z0-9][a-z0-9\-]{0,31})$`, and may only `get` `/site/directory`. Blanket collection `list` on `/pages` is restricted strictly to the verified admin (`humanlabs002@gmail.com`).
2. **Strict Admin Write Gate**: Only the verified administrator (`request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'humanlabs002@gmail.com'`) may `create`, `update`, or `delete` documents in `/pages/{pageId}`, `/site/{docId}`, and `/admins/{adminUid}`.
3. **Click Counter Privacy & Atomic Increment (`/clickCounters/{counterId}`)**:
   - **Read/List/Delete/Reset**: Strictly restricted to `isAdmin()`. Public visitors and non-admin signed-in users CANNOT read, list, reset, decrement, or delete any counter.
   - **Public Increment**: Public visitors may only initialize a missing counter with `count == 1` (`create`) or atomically increment an existing counter by exactly `+1` (`incoming().count == existing().count + 1` on `update`), with strict `affectedKeys().hasOnly(...)` and immutable `counterId`, `pageId`, `buttonKey`, `createdAt`.
4. **Immutable Fields & Temporal Integrity**: `pageId`, `slug`, and `createdAt` on pages, and `counterId`, `pageId`, `buttonKey`, and `createdAt` on click counters are immutable after creation. Server timestamps (`request.time`) are enforced on `createdAt` and `updatedAt`.
5. **Volumetric & Schema Guardrails**: Every string enforces `.size()` limits verbatim from `firebase-blueprint.json`. `socialLinks` <= 8, `galleryImages` <= 12 (each `{ url, caption, linkUrl }`), `customPages` <= 40. No shadow fields permitted (`hasOnly`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated Page Write**: Anonymous visitor tries `setDoc(/pages/puebla_nueva, validPayload)`.
2. **Non-Admin Authenticated Write**: Regular signed-in user tries `updateDoc(/pages/home, { title: "Hacked" })`.
3. **Unverified Email Spoof**: Attacker signs in with `email == "humanlabs002@gmail.com"` and `email_verified == false` and tries to read `/clickCounters/home__primary_cta` or write `/pages/home`.
4. **Public Click Counter Snooping**: Unauthenticated visitor or non-admin attempts `getDoc(/clickCounters/home__primary_cta)` or `getDocs(/clickCounters)`.
5. **Public Click Counter Reset / Decrement**: Unauthenticated visitor tries `updateDoc(/clickCounters/home__primary_cta, { count: 0 })` or `{ count: existing - 1 }`.
6. **Click Counter Inflation Attack**: Unauthenticated visitor tries `setDoc(/clickCounters/home__primary_cta, { count: 500 })` or `updateDoc` with `count: existing + 10`.
7. **Shadow Field Injection**: Admin or visitor sends `"isSuperAdmin": true` on `/pages/home`, `/site/directory`, or `/clickCounters/home__primary_cta`.
8. **Invalid Document ID Poisoning**: Attempts to access `/pages/../../etc/passwd`, `/site/other`, or `/clickCounters/invalid!!id`.
9. **Oversized String / Value Poisoning**: Sending a 2,000-char `subtitle`, a 500-char gallery `linkUrl`, or invalid `buttonKey: "hack"`.
10. **Immutable Field Tampering**: Trying to change `pageId`, `slug`, `createdAt` on `/pages/*` or `buttonKey`/`pageId` on `/clickCounters/*`.
11. **Forged Client Timestamp**: Supplying a backdated timestamp instead of `request.time` for `updatedAt` or `createdAt`.
12. **RBAC Self-Promotion & Directory Tampering**: Non-admin attempts to write `/admins/{uid}` or `/site/directory`.
