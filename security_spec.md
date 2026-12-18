# Security Specification — School Data Management System

## 1. Data Invariants
1. **Closed Account Access**: Only the bootstrapped administrator (`insidebukidnon08@gmail.com`, verified email) or users whose email exists in `authorizedAccounts` with `active == true` may create/activate a `users/{uid}` profile or read/write school records.
2. **No Self-Role Escalation**: A user creating their own `users/{uid}` profile cannot choose an arbitrary role; their `role` and `active` flag must match `authorizedAccounts/{email}` (or `admin` strictly for the bootstrapped admin email). Non-admins cannot update `role` or `active` on any `users` or `authorizedAccounts` document.
3. **Learner Registry Referential Integrity**: Every `attendance`, `grades`, `healthRecords`, `booksIssued`, and `learnerRequirements` record must reference an existing `learners/{learnerId}` document via `exists(...)` on create, and `learnerId` is immutable after creation.
4. **Role-Based Access Control (RBAC)**:
   - `admin`: Full read/write across all collections, including `authorizedAccounts`, `users`, `backups`, `schoolSettings`, and `auditLogs`.
   - `school_head`: Read school-wide records, approve/manage calendar, forms, remarks, reports; cannot alter `authorizedAccounts`, `backups`, or `users` roles.
   - `registrar`: Full CRUD on `learners`, `booksIssued`, `learnerRequirements`, `generatedForms`, `personnel`; read attendance/grades/health for forms; cannot alter `authorizedAccounts` or `backups`.
   - `teacher`: Read learners/resources/calendar; create/update `attendance`, `grades`, `healthRecords`, `learnerRequirements`, `learningResources`, `generatedForms`; cannot delete learners or manage user accounts/backups.
   - `parent` / `student`: Read-only access scoped strictly to their own linked `learnerId` (`resource.data.learnerId == myLinkedLearnerId()`), plus school `calendarEvents` and `learningResources`.
5. **Temporal & Schema Integrity**: Every document enforces strict `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, string `.size()` bounds on every string field, and `createdAt == request.time` / `updatedAt == request.time`.
6. **Audit Log Immutability**: `auditLogs` are append-only (`allow update, delete: if false;`), and `actorUid` must equal `request.auth.uid`.

## 2. "Dirty Dozen" Adversarial Payloads (Must All Yield PERMISSION_DENIED)
1. **Unauthenticated Read on Learners**: Anonymous `getDocs(collection(db, 'learners'))` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Token with `email: 'insidebukidnon08@gmail.com'`, `email_verified: false` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Role**: Authenticated non-invited user creating `/users/{uid}` with `{ role: 'admin', active: true }` -> `PERMISSION_DENIED`.
4. **Role Escalation Update**: Teacher updating `/users/{uid}` changing `role` from `'teacher'` to `'admin'` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Registrar creating a learner with an extra unexpected field `isVerifiedBySystem: true` -> `PERMISSION_DENIED`.
6. **Oversized ID Poisoning**: Creating `/learners/aaaa... (200 chars)` -> `PERMISSION_DENIED` (`isValidId` rejects > 128 chars or invalid chars).
7. **Oversized String DoS**: Creating a learner with `address` of 5,000 chars -> `PERMISSION_DENIED` (`size() <= 200`).
8. **Orphaned Grade Injection**: Teacher creating a grade with non-existent `learnerId: 'fake_learner_999'` -> `PERMISSION_DENIED` (`exists()` fails).
9. **Parent/Student Cross-Learner Snooping**: Parent linked to `learner_1` querying `grades` without `where('learnerId', '==', 'learner_1')` or reading `learners/learner_2` -> `PERMISSION_DENIED`.
10. **Backup Exfiltration by Teacher**: Teacher attempting `list` or `get` on `/backups` -> `PERMISSION_DENIED`.
11. **Audit Log Tampering**: Even an Admin attempting `update` or `delete` on `/auditLogs/{id}` -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp**: Creating a learner with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
