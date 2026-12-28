# Ledgerline Security Specification (Phase 0)

## 1. Data Invariants

1. **Strict Ownership Isolation**: Every document under `/users/{userId}/...` belongs solely to the verified authenticated user matching `request.auth.uid == userId`, with `ownerId == request.auth.uid` validated on every write and enforced on every `list` query.
2. **PII Isolation**: Business contact details, emails, addresses, phone numbers, tax IDs, and client contact records live exclusively inside the owner's private path `/users/{userId}/...`. No cross-user reads or blanket `isSignedIn()` reads exist.
3. **Subcollection Master Gate**: Every invoice line item under `/users/{userId}/invoices/{invoiceId}/items/{itemId}` requires the parent invoice to exist after commit (`existsAfter` / `getAfter`) with matching `ownerId == request.auth.uid`.
4. **Immutable Identity & Creation Timestamps**: `ownerId` and `createdAt` (and `invoiceId` on items) are immutable after creation. `createdAt` must equal `request.time` on creation and `updatedAt` must equal `request.time` on creation and update.
5. **Financial Integrity on Paid Invoices**: Once an invoice reaches `status == 'paid'`, edits to financial fields, line items, client snapshots, or totals are denied. Only an explicit status reversal (`paid -> sent`) changing `['status', 'paidAt', 'updatedAt']` is permitted to reopen a paid invoice.
6. **Strict Schema & Bounds**: All creates require `hasAll(...)` and `hasOnly(...)`. Every string has an explicit `.size()` bound. Every document ID matches `^[a-zA-Z0-9_\-]+$` and `size() <= 128`.

## 2. The "Dirty Dozen" Attack Payloads

1. **Cross-User Invoice Read**: Authenticated User B attempts `get /users/userA/invoices/inv_1`. Expected: `PERMISSION_DENIED`.
2. **Cross-User Invoice Spoof**: Authenticated User B attempts `create /users/userA/invoices/inv_2` with `ownerId: 'userB'`. Expected: `PERMISSION_DENIED`.
3. **Owner ID Hijack**: Authenticated User A attempts `create /users/userA/invoices/inv_3` with `ownerId: 'userB'`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Authenticated User A adds unexpected field `isApproved: true` on `create /users/userA/invoices/inv_4`. Expected: `PERMISSION_DENIED`.
5. **Unverified Email Bypass**: User A with `email_verified: false` attempts to create a client under `/users/userA/clients/c_1`. Expected: `PERMISSION_DENIED`.
6. **Orphaned Line Item**: User A attempts `create /users/userA/invoices/nonexistent/items/item_1` without creating the parent invoice in the same batch. Expected: `PERMISSION_DENIED`.
7. **Paid Invoice Financial Tampering**: User A attempts `update /users/userA/invoices/inv_paid` modifying `total: 0` while `existing().status == 'paid'`. Expected: `PERMISSION_DENIED`.
8. **Timestamp Forgery**: User A attempts `create /users/userA/clients/c_2` with a backdated client timestamp instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
9. **Oversized String DoS**: User A attempts `create /users/userA/invoices/inv_5` with a `notes` string of 10,000 characters (limit 1,000). Expected: `PERMISSION_DENIED`.
10. **Invalid Status Enum**: User A attempts `update /users/userA/invoices/inv_6` setting `status: 'cancelled'`. Expected: `PERMISSION_DENIED`.
11. **ID Poisoning**: User A attempts `create /users/userA/clients/bad$id!with*chars`. Expected: `PERMISSION_DENIED`.
12. **Blanket List Query**: User B executes `list /users/userA/invoices` without owner match. Expected: `PERMISSION_DENIED`.
