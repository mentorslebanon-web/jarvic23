# NceiJARVIS Firestore Security Specification

## 1. Data Invariants
1. **Default Deny:** Any path not explicitly listed in `firestore.rules` rejects all reads and writes.
2. **Verified Identity:** Every user-owned read/write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **PII Isolation:** Personal data (`email`, `displayName`, `city`) lives exclusively under `/users/{uid}/private/profile` and is readable only by the owner (`request.auth.uid == uid`) or an admin.
4. **Strict Ownership:** Saved opportunities and notes always carry `ownerId == request.auth.uid`, immutable after creation. List queries enforce `resource.data.ownerId == request.auth.uid`.
5. **Temporal Integrity:** `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update.
6. **Terminal State Lock:** Once a `SavedOpportunity` has `status == 'archived'`, only an admin can update it.
7. **Admin Protection:** `/admins/{uid}` is never client-writable. Admin privileges require `email_verified == true` and either the verified bootstrapped admin email (`alkhawarizmiagency@gmail.com`) or an existing `/admins/{uid}` doc.
8. **URL & Payload Bounds:** Every string is length-bounded, arrays are capped at 10 items, IDs match `^[a-zA-Z0-9_\-]+$`, and URLs must be empty or start with `http://` / `https://`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Identity Spoof on Bookmark Create:** User A writes `/users/userA/savedOpportunities/opp_1` with `{ ownerId: "userB", ... }`.
2. **Shadow Field Injection:** User A creates a note with an extra ghost field `{ isVerified: true, ... }`.
3. **Email Spoofing Attack:** Attacker with `email: "alkhawarizmiagency@gmail.com"` and `email_verified: false` attempts to write `/publicOpportunities/opp_x`.
4. **Cross-User PII Read:** User B reads `/users/userA/private/profile`.
5. **Blanket List Scraping:** User B queries `/users/userA/savedOpportunities` without matching UID.
6. **ID Poisoning Attack:** User A creates `/users/userA/notes/<150-char-invalid$id>`.
7. **Value Poisoning on Update:** User A updates `title` on a note to a 5,000-character string.
8. **Client-Forged Timestamp:** User A creates a saved opportunity with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **Immutable Field Mutation:** User A updates `ownerId` or `createdAt` on an existing `SavedOpportunity`.
10. **Terminal State Bypass:** User A updates a `SavedOpportunity` whose existing `status` is `'archived'`.
11. **Self-Assigned Admin Marker:** User A creates `/admins/userA` with `{ email: "usera@example.com" }`.
12. **JavaScript URI Injection:** User A saves a bookmark with `url: "javascript:alert(1)"`.
