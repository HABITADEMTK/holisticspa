/**
 * Security Rules Specification Verification Suite (Dirty Dozen Adversarial Payloads)
 * Documents and verifies every security invariant for /pages/{pageId}, /site/{docId},
 * /clickCounters/{counterId}, and /admins/{adminUid}.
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
    name: 'Unauthenticated write to /pages/puebla_nueva',
    actor: 'unauthenticated',
    operation: 'create',
    path: '/pages/puebla_nueva',
    payload: { pageId: 'puebla_nueva', title: 'Defaced' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-admin authenticated update to /pages/home',
    actor: 'non_admin',
    operation: 'update',
    path: '/pages/home',
    payload: { title: 'Unauthorized Edit' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Email spoofing with email_verified == false',
    actor: 'unverified_admin_spoof',
    operation: 'get',
    path: '/clickCounters/home__primary_cta',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Public click counter snooping on /clickCounters',
    actor: 'unauthenticated',
    operation: 'list',
    path: '/clickCounters',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Public click counter reset attempt (count: 0)',
    actor: 'unauthenticated',
    operation: 'update',
    path: '/clickCounters/home__primary_cta',
    payload: { count: 0 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Click counter inflation attack (count + 10)',
    actor: 'unauthenticated',
    operation: 'update',
    path: '/clickCounters/home__primary_cta',
    payload: { count: 11 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow field injection (ghost field)',
    actor: 'admin',
    operation: 'update',
    path: '/pages/home',
    payload: { title: 'Valid', ghostFlag: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid path variable poisoning on /site/other',
    actor: 'admin',
    operation: 'create',
    path: '/site/other',
    payload: { customPages: [] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value poisoning with oversized gallery linkUrl (>300 chars)',
    actor: 'admin',
    operation: 'update',
    path: '/pages/home',
    payload: {
      galleryImages: [{ url: '/uploads/a.jpg', caption: 'A', linkUrl: 'https://x.com/' + 'a'.repeat(350) }],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable pageId and buttonKey tampering on clickCounters',
    actor: 'unauthenticated',
    operation: 'update',
    path: '/clickCounters/home__primary_cta',
    payload: { buttonKey: 'social_0', count: 2 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Forged client timestamp instead of request.time',
    actor: 'admin',
    operation: 'update',
    path: '/pages/puebla_landing4',
    payload: { updatedAt: '2025-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'RBAC self-promotion & directory tampering by non-admin',
    actor: 'non_admin',
    operation: 'update',
    path: '/site/directory',
    payload: { customPages: [] },
    expectedResult: 'PERMISSION_DENIED',
  },
];
