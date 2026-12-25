# Current request
- [x] Prove caller-supplied Action Queue timestamps with an isolated database regression (baseline: 4 failed, 4 passed).
- [x] Apply the server-time creation guard, preserving existing records and access rules.
- [x] Save the remaining breeding direct-insert caller on the controlled creation path.
- [x] Verify the production guard definition and trigger; 42 focused tests pass across six files, including the real controlled creation RPC. Scoped lint and preview check pass. Signed-in production flow not measured.
- [x] Mark only lov_finding_687793e8f39ba887 fixed after verification.
- [x] Save the scoped change in Git.

# Owner-held follow-up
- Breeding service deployment and revoking direct creation are not authorized. Owner selected server time only for now; no deployment or access-rule change in this request.
