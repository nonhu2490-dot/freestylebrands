/**
 * Verification specification for Freestyle Brands Firestore Security Rules.
 * Covers all 12 Dirty Dozen adversarial payloads against firestore.rules.
 */
export const dirtyDozenSecurityCases = [
  {
    name: '1. Shadow Field Injection on Product Create',
    collection: 'products',
    operation: 'create',
    payload: { name: 'Vestido', ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified Email Admin Spoof',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'u1', email: 'nonhu2490@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Privilege Escalation After Setup',
    collection: 'admins',
    operation: 'create',
    auth: { uid: 'attacker', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Non-Atomic Setup Claim',
    collection: 'config',
    docId: 'setupStatus',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Order Status Shortcutting on Create',
    collection: 'orders',
    operation: 'create',
    payload: { status: 'pago' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Order Timestamp Forgery',
    collection: 'orders',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. PII Cross-Tenant Read on Customers & Orders',
    collection: 'customers',
    docId: 'victimUid',
    operation: 'get',
    auth: { uid: 'otherUid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Coupon List Scraping',
    collection: 'coupons',
    operation: 'list',
    auth: { uid: 'shopper', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Path Variable ID Poisoning',
    collection: 'products',
    docId: 'invalid id with spaces and $$$',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Unbounded Array Exhaustion',
    collection: 'orders',
    operation: 'create',
    payload: { itemsCount: 50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Value Poisoning on Order Update',
    collection: 'orders',
    operation: 'update',
    payload: { total: 'invalid-string' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Admin Secrets Read by Non-Admin',
    collection: 'adminSecrets',
    docId: 'shipping',
    operation: 'get',
    auth: { uid: 'shopper', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
] as const;
