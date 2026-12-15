# Security Specification — lenzy_dev Portfolio

## 1. Data Invariants
1. **Zero Plaintext PII at Rest**: Every document in `/contact_submissions/{submissionId}` must store only AES-256-GCM encrypted fields (`ciphertext`, `iv`, `authTag`, `integrityHash`, `algorithm`, `keyVersion`) — never plaintext `telegram` or `gmail` strings.
2. **Strict Creation Schema**: Public visitors can create a `/contact_submissions/{submissionId}` document only if `submissionId` matches `^[a-zA-Z0-9_-]{8,64}$`, all 8 required keys are present (`hasAll` + `hasOnly`), `status == 'unread'`, `algorithm == 'AES-256-GCM'`, and `createdAt == request.time`.
3. **Owner-Only Read/List/Update/Delete**: Only the verified portfolio owner (`request.auth != null && request.auth.token.email_verified == true && (request.auth.token.email == 'akbarjonilhomov17@gmail.com' || request.auth.token.email == 'lenzydev@gmail.com' || exists(.../admins/$(request.auth.uid)))`) can read, list, update status (`unread` -> `reviewed`), or delete submissions.
4. **Immutable Ciphertext & Timestamps**: During owner updates on `/contact_submissions/{submissionId}`, only `status` may change (`affectedKeys().hasOnly(['status'])`), preserving `ciphertext`, `iv`, `authTag`, `integrityHash`, `algorithm`, `keyVersion`, and `createdAt`.
5. **Default Deny**: Catch-all `match /{document=**} { allow read, write: if false; }` denies every unlisted path.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Plaintext Leak Shadow Field**: `{ ...validFields, telegram: "@leak", gmail: "a@gmail.com" }` -> Rejected by `hasOnly(...)`.
2. **Oversized Ciphertext DoS**: `{ ...validFields, ciphertext: "A".repeat(5000) }` -> Rejected by `size() <= 2048`.
3. **Invalid ID Poisoning**: Doc ID `"../etc/passwd"` or `"x".repeat(200)` -> Rejected by `isValidSubmissionId()`.
4. **Forged Timestamp**: `{ ...validFields, createdAt: "2026-01-01T00:00:00Z" }` -> Rejected by `createdAt == request.time`.
5. **Pre-Marked Reviewed Status**: `{ ...validFields, status: "reviewed" }` on create -> Rejected by `status == 'unread'`.
6. **Algorithm Downgrade**: `{ ...validFields, algorithm: "NONE" }` -> Rejected by `algorithm == 'AES-256-GCM'`.
7. **Unverified Admin Email Spoof**: Auth token with `email: "akbarjonilhomov17@gmail.com", email_verified: false` -> Rejected by `email_verified == true`.
8. **Non-Owner Authenticated Read**: Random signed-in user reading `/contact_submissions/{id}` -> Rejected by `isOwner()`.
9. **Non-Owner Collection List Scraping**: Random signed-in user calling `getDocs(collection(db, 'contact_submissions'))` -> Rejected by `isOwner()`.
10. **Ciphertext Tampering on Update**: Owner updating `ciphertext` alongside `status` -> Rejected by `affectedKeys().hasOnly(['status'])`.
11. **Self-Assigned Admin Escalation**: Visitor writing `/admins/{uid}` with `{ role: "owner" }` -> Rejected by `allow write: if false;`.
12. **SQL/NoSQL Operator Injection**: `{ ...validFields, integrityHash: { "$gt": "" } }` -> Rejected by `is string` + hex regex.
