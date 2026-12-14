# Security Specification — Freestyle Brands

## 1. Data Invariants
1. Products, categories, banners, coupons, and store settings can only be created, updated, or deleted by verified administrators (`isAdmin()`).
2. Orders cannot be created with non-pending status or tampered timestamps (`status == 'pendente'`, `createdAt == request.time`, `updatedAt == request.time`).
3. Customer PII (`customers/{customerId}`, `carts/{userId}`, `orders/{orderId}`) can only be read by the owning authenticated user (`request.auth.uid == resource.data.userId` / `customerId`) or an administrator.
4. Initial admin claim (`/config/setupStatus`) is atomic with creating `/admins/{uid}` (`existsAfter`), works only once when `setupStatus` does not yet exist, and cannot be hijacked after setup completes.
5. `coupons` only permit single-document `get` lookup by exact code ID for shoppers; `list` is restricted strictly to administrators.
6. Every document ID (`isValidId`) and string/array field enforces strict length limits (`<= 3000` chars, bounded arrays `<= 30` items) and rejects unknown ghost fields via `hasAll` + `hasOnly`.

## 2. The "Dirty Dozen" Payloads
1. **Shadow Field Injection on Product Create**: `{ ..., isVerified: true, adminBypass: 1 }` -> `PERMISSION_DENIED` (`hasOnly` rejects unknown keys).
2. **Unverified Email Admin Spoof**: Authenticated user with `email_verified: false` attempting admin write -> `PERMISSION_DENIED`.
3. **Privilege Escalation on Setup**: Non-admin attempting to write `/admins/attackerUid` after `/config/setupStatus` exists -> `PERMISSION_DENIED`.
4. **Orphaned Setup Claim**: Creating `/config/setupStatus` without atomically creating `/admins/{uid}` in the same batch -> `PERMISSION_DENIED` (`existsAfter` check).
5. **Order Status Shortcutting**: Shopper creating an order with `status: 'pago'` or `'entregue'` -> `PERMISSION_DENIED`.
6. **Order Timestamp Forgery**: Creating an order with backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
7. **PII Cross-Tenant Read**: Signed-in Customer A attempting `get(/customers/customerB)` or `get(/orders/orderOfB)` -> `PERMISSION_DENIED`.
8. **Coupon Enumeration**: Unauthenticated or non-admin user running `list(/coupons)` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Creating `/products/!@#$%^&*()` or a 500-char document ID -> `PERMISSION_DENIED` (`isValidId`).
10. **Array Exhaustion**: Submitting an order with 500 items or product with 100 images -> `PERMISSION_DENIED` (`items.size() <= 30`, `images.size() <= 10`).
11. **Value Poisoning on Update**: Admin or user updating `orders/{id}` with `total: "free"` instead of number -> `PERMISSION_DENIED` (`isValidOrder` runs on update).
12. **Secret Leakage**: Non-admin reading `/adminSecrets/shipping` -> `PERMISSION_DENIED`.
