# Current request
- [x] Prove caller-supplied Action Queue timestamps with an isolated database regression (baseline: 4 failed, 4 passed).
- [x] Apply the server-time creation guard, preserving existing records and access rules.
- [x] Save the remaining breeding direct-insert caller on the controlled creation path.
- [x] Verify the production guard definition and trigger; 42 focused tests pass across six files, including the real controlled creation RPC. Scoped lint and preview check pass. Signed-in production flow not measured.
- [x] Mark only lov_finding_687793e8f39ba887 fixed after verification.
- [x] Save the scoped change in Git.

# Owner-held follow-up
- Breeding service deployment and revoking direct creation are not authorized. Owner selected server time only for now; no deployment or access-rule change in this request.

# Progression reward claims (lov_finding_6a10c12eff9a62f3)
- [x] Prove the reward path on an isolated database (baseline: 25 failed, 6 passed).
- [x] Apply verified sources, fixed amounts (owner confirmed: daily log 25, photo 15, quick log 10, sensor reading 10, AI Coach 20) and one award per source.
- [x] Live definitions verified; 92 focused tests pass across six files; only this finding marked fixed; saved in Git. Signed-in production claim not measured.
- Owner-held: harvest and quest rewards stay closed until a verifiable record exists; no app screen calls rewards yet.

# Harvest progression (lov_finding_921caf13e99ce6a4)
- [x] Prove on an isolated database that self-entered harvest records raised the level limit (baseline: 5 failed, 13 passed).
- [x] Apply verified harvest counting: one per owned grow, harvest log recorded 30+ days after an earlier log (owner confirmed 30 days), on the database's own record time.
- [x] Verify live definitions, run focused tests, mark only this finding fixed, save in Git. Signed-in production flow not measured.
- Owner-held: harvest point rewards stay closed; only the level limit uses verified harvests.
