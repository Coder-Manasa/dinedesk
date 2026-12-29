# DineDesk Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified collection and path denies read and write access.
2. **Verified Admin RBAC**: Admin operations (`/dishes` writes, `/tables`, `/staff`, `/settings/billing` writes, `/admins`, `/meta/seedState`, full `/orders` and `/reservations` management) require `request.auth.token.email_verified == true` AND either the verified bootstrapped admin email (`manasakm549@gmail.com`) or an existing `/admins/{uid}` record.
3. **Public Catalog Integrity**: `/dishes` is publicly readable so diners can browse the menu before signing in, but only verified admins can alter prices, descriptions, prep times, or availability.
4. **Order Ownership & State Integrity**: An `/orders/{orderId}` document can only be created by a verified user with `ownerId == request.auth.uid`, `paymentStatus == 'Pending'`, `started == false`, `bumped == false`, server-assigned `createdAt`/`updatedAt == request.time`, and bounded `items` (1–20 entries). Once `paymentStatus` reaches `'Paid'`, a non-admin cannot revert or re-modify it.
5. **Reservation PII Isolation**: `/reservations/{reservationId}` stores `guestName` and `phone` (PII). Reads, list queries, updates, and deletes are strictly limited to `existing().ownerId == request.auth.uid` or verified admins. No blanket `isSignedIn()` read or list rules exist.
6. **Immutability & Temporal Integrity**: `ownerId` and `createdAt` cannot change on update. Every `createdAt` / `updatedAt` / `grantedAt` / `seededAt` timestamp must equal `request.time`.
7. **ID & Payload Bounds**: Every single-document target path ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`. Every string field has explicit `.size()` bounds; every array has explicit `.size() <= MAX` plus index-0 type checking.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Owner Spoofing on Order Create**: Signed-in user `alice` creates `/orders/ord-1` with `{ ownerId: "bob", ... }` → DENIED (`incoming().ownerId == request.auth.uid`).
2. **Shadow Field Injection on Reservation Create**: User creates `/reservations/res-1` with extra field `{ isVip: true }` → DENIED (`hasOnly(...)` schema check).
3. **Unverified Admin Email Spoofing**: Token has `email: "manasakm549@gmail.com"`, `email_verified: false` attempting `/dishes/paneer_tikka` update → DENIED (`request.auth.token.email_verified == true`).
4. **ID Poisoning**: User writes `/orders/` with a 1,500-character document ID containing `/` or spaces → DENIED (`isValidId(orderId)`).
5. **PII Cross-User Read**: Signed-in user `bob` tries `get /reservations/alice-res-1` → DENIED (`existing().ownerId == request.auth.uid || isAdmin()`).
6. **Blanket List Query Scraping**: Signed-in non-admin runs unfiltered `list /orders` or `list /reservations` → DENIED (`resource.data.ownerId == request.auth.uid || isAdmin()`).
7. **Price Tampering on Menu**: Non-admin user updates `/dishes/butter_chicken` setting `{ price: 1 }` → DENIED (`isAdmin()`).
8. **Fake Self-Paid Order on Create**: User creates `/orders/ord-2` with `{ paymentStatus: "Paid" }` → DENIED (`incoming().paymentStatus == 'Pending'`).
9. **Terminal State Rollback**: Owner attempts to update an already `'Paid'` order back to `{ paymentStatus: "Pending" }` → DENIED (`existing().paymentStatus == 'Pending'`).
10. **Client-Forged Timestamp**: User creates `/reservations/res-2` with `{ createdAt: "2020-01-01T00:00:00Z" }` → DENIED (`incoming().createdAt == request.time`).
11. **Value Poisoning on Update**: Owner updates `/orders/ord-3` with `{ paymentMethod: 99999 }` or 500-char string → DENIED (`isValidOrder(incoming())`).
12. **Self-Assigned Admin Record**: Non-admin tries `set /admins/{theirUid}` → DENIED (`isAdmin()`).

## 3. Red Team Verification Checklist
- Every `allow create` validates exact required + allowed keys (`hasAll` + `hasOnly`).
- Every `allow update` begins with `isValid[Entity](incoming())` and enforces `affectedKeys().hasOnly(...)` per action branch.
- No `incoming()` or `request.resource` appears inside `allow read` or `allow delete`.
- All `allow list` rules explicitly evaluate `resource.data` or `isAdmin()`.
- `eslint` with `@firebase/eslint-plugin-security-rules` reports 0 errors and 0 warnings.
