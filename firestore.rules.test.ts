/**
 * Security Rules Specification Verification Suite (Dirty Dozen Adversarial Payloads)
 * Documents and verifies every security invariant for /pages/{pageId} and /admins/{adminUid}.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: 'unauthenticated' | 'non_admin' | 'unverified_admin_spoof' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated write to /pages/home',
    actor: 'unauthenticated',
    operation: 'create',
    path: '/pages/home',
    payload: { pageId: 'home', title: 'Defaced' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-admin authenticated update to /pages/puebla_landing1',
    actor: 'non_admin',
    operation: 'update',
    path: '/pages/puebla_landing1',
    payload: { title: 'Unauthorized Edit' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Email spoofing with email_verified == false',
    actor: 'unverified_admin_spoof',
    operation: 'update',
    path: '/pages/home',
    payload: { title: 'Spoofed' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection (ghost field)',
    actor: 'admin',
    operation: 'update',
    path: '/pages/home',
    payload: { title: 'Valid', ghostFlag: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Invalid pageId path variable poisoning',
    actor: 'admin',
    operation: 'create',
    path: '/pages/puebla_landing99',
    payload: { pageId: 'puebla_landing99' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Value poisoning with oversized subtitle (>600 chars)',
    actor: 'admin',
    operation: 'update',
    path: '/pages/puebla_landing1',
    payload: { subtitle: 'A'.repeat(650) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid ctaStyle enum injection',
    actor: 'admin',
    operation: 'update',
    path: '/pages/puebla_landing2',
    payload: { ctaStyle: 'neon_rainbow' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Identity spoofing via mismatched updatedBy UID',
    actor: 'admin',
    operation: 'update',
    path: '/pages/puebla_landing3',
    payload: { updatedBy: 'other-user-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable createdAt and slug tampering on update',
    actor: 'admin',
    operation: 'update',
    path: '/pages/puebla_landing2',
    payload: { slug: '/puebla/hacked', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Forged client timestamp instead of request.time',
    actor: 'admin',
    operation: 'update',
    path: '/pages/puebla_landing4',
    payload: { updatedAt: '2025-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded socialLinks array (>8 elements)',
    actor: 'admin',
    operation: 'update',
    path: '/pages/puebla_landing5',
    payload: {
      socialLinks: Array.from({ length: 9 }, (_, i) => ({
        name: `Link ${i}`,
        label: 'Visit',
        url: 'https://example.com',
        platform: 'web',
      })),
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'RBAC self-promotion & PII scraping on /admins',
    actor: 'non_admin',
    operation: 'create',
    path: '/admins/non-admin-uid',
    payload: { uid: 'non-admin-uid', email: 'hacker@example.com', role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
  },
];
