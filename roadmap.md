# Dependency security repairs

- [x] Update semver and seroval using the scanner commands; remove the vulnerable seroval override.
- [ ] Blocked: React Email requires domutils 3.x; current published parent versions cannot resolve domutils above 4.0.2 without unsupported overrides.
- [x] Verify resolved versions with the dependency scanner: TanStack findings cleared; React Email findings remain active.
- [x] Repair compatible additional audit findings: axios, fast-xml-parser, hono, parse5, and the TypeScript lint-tool minimatch copy.
- [x] Typography selector-parser: existing pin moved 7.1.6 → 7.1.8 (patched); lockfile resolves 7.1.8.
- [ ] Blocked: archive-tool glob 10.5.0 / minimatch 9.0.9 — @actions/artifact 6.3.1 still needs archiver ^7 → archiver-utils 5.0.2 → glob ^10; no patched 10.x or 9.x exists.
- [x] Final preview typecheck, 133 focused tests, and isolated production compilation passed; pilot tooling and protected files are unchanged.
- [ ] Blocked: full production build stops at the existing invalid canonical Paddle token; no payment configuration changes are authorized.
- [ ] Blocked: one existing policy test cannot initialize its temporary Git repository in this environment.
