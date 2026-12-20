# Security Specification — CodeXr TOEIC Study Persistence

## 1. Data Invariants
1. Every document under `/users/{userId}/private/profile` and `/users/{userId}/progress/main` belongs strictly to `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. `ownerId` is immutable after creation and must always equal both the path wildcard `userId` and `request.auth.uid`.
3. `createdAt` is immutable after creation and must equal `request.time` on create. `updatedAt` (and `lastLoginAt` on profile) must equal `request.time` on every write.
4. No collection-wide `list` operations are permitted on `/users/{userId}/private` or `/users/{userId}/progress`; clients access only their own exact document paths.
5. Every string, list, and map field enforces strict type and upper-bound size limits to prevent resource exhaustion and shadow fields.
6. Only `docId == 'profile'` is valid in `private`, and only `docId == 'main'` is valid in `progress`.
7. Default-deny catch-all closes every other path in the database.

## 2. The "Dirty Dozen" Attack Payloads (all MUST fail with `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/alice/progress/main`.
2. Authenticated user `bob` reading `/users/alice/progress/main` (cross-user PII/data leak).
3. Authenticated user `alice` with `email_verified: false` writing `/users/alice/progress/main`.
4. User `alice` creating `/users/alice/progress/main` with `ownerId: "bob"` (identity spoofing).
5. User `alice` creating `/users/alice/progress/main` with an extra shadow field `isAdmin: true` (ghost field injection).
6. User `alice` updating `/users/alice/progress/main` to change `ownerId` or `createdAt` (immutable field mutation).
7. User `alice` writing a forged client timestamp `updatedAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` (`request.time`).
8. User `alice` listing `/users/alice/private` or `/users/alice/progress` (unneeded list query).
9. User `alice` creating `/users/alice/progress/poisoned_doc` (invalid docId).
10. User `alice` sending `flaggedQuestions` with 500 items or `flaggedQuestions[0]: "not-a-number"` (array poisoning).
11. User `alice` sending `displayName` of 5,000 characters on `/users/alice/private/profile` (resource poisoning).
12. User `alice` writing `resume: "invalid-string"` or `answers: []` on `/users/alice/progress/main` (value type poisoning).
