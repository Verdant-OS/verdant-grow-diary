# Dependency security repairs

- [x] Update semver and seroval using the scanner commands; remove the vulnerable seroval override.
- [ ] Blocked: React Email requires domutils 3.x; current published parent versions cannot resolve domutils above 4.0.2 without unsupported overrides.
- [x] Verify resolved versions with the dependency scanner: TanStack findings cleared; React Email findings remain active.
- [x] Repair compatible additional audit findings: axios, fast-xml-parser, hono, parse5, and the TypeScript lint-tool minimatch copy.
- [ ] Blocked: archive-tool glob/minimatch and typography selector-parser require upstream releases with compatible patched dependency ranges.
- [x] Final preview typecheck, 133 focused tests, and isolated production compilation passed; pilot tooling and protected files are unchanged.
- [ ] Blocked: full production build stops at the existing invalid canonical Paddle token; no payment configuration changes are authorized.
- [ ] Blocked: one existing policy test cannot initialize its temporary Git repository in this environment.
