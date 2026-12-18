// Dirty Dozen Security Rule Verification Spec (for Firebase Emulator Suite)
// Verifies that all 12 adversarial payloads fail with PERMISSION_DENIED.
export const dirtyDozenTests = [
  { id: 1, name: 'Unauthenticated Read on Learners', path: 'learners', op: 'list', auth: null, expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Admin Spoof', path: 'learners', op: 'list', auth: { email: 'insidebukidnon08@gmail.com', email_verified: false }, expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Self-Assigned Admin Role', path: 'users/attacker_uid', op: 'create', payload: { uid: 'attacker_uid', role: 'admin', active: true }, expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Teacher Role Escalation Update', path: 'users/teacher_uid', op: 'update', payload: { role: 'admin' }, expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow Field Injection on Learner', path: 'learners/l_1', op: 'create', payload: { isVerifiedBySystem: true }, expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Oversized Document ID Poisoning', path: `learners/${'a'.repeat(200)}`, op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'Oversized String DoS on Learner Address', path: 'learners/l_2', op: 'create', payload: { address: 'x'.repeat(5000) }, expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Orphaned Grade Without Learner', path: 'grades/g_orphan', op: 'create', payload: { learnerId: 'nonexistent_999' }, expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Parent Cross-Learner Snooping', path: 'learners/learner_2', op: 'get', auth: { role: 'parent', linkedLearnerId: 'learner_1' }, expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Teacher Backup Exfiltration', path: 'backups', op: 'list', auth: { role: 'teacher' }, expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Admin Audit Log Tampering', path: 'auditLogs/log_1', op: 'delete', auth: { role: 'admin' }, expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Client-Forged Timestamp on Learner', path: 'learners/l_3', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expect: 'PERMISSION_DENIED' },
];
