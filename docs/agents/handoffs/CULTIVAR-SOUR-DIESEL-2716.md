TASK: CULTIVAR-SOUR-DIESEL-2716
status: OPEN
owner: Grok (this branch)
branch: cursor/sour-diesel-verified-rework-b19b
base: verdant-grow-diary

## Goal
Rework the existing `/cultivars/sour-diesel` profile in place from the Dec 4, 2026 draft and index that page only. Fixes #2716.

## Decisions
- Content lives in `src/lib/sourDieselVerifiedProfile.ts` (`SourDieselVerifiedProfile` static methods). The seed stays first in `PROFILE_SEEDS`.
- Indexing uses the existing verified gate (`cultivarVerificationIsSearchIndexable`). Sitemap gained one loc.
- CTA uses `CultivarVerifiedProfileRules.diaryCta` (live guide UTM pattern, `utm_content=cultivar-sour-diesel`).
- datePublished stays `2026-07-22`. lastVerifiedAt and dateModified are `2026-12-04`.

## Gated widening (Cheek scope go, 9:34 PM CT Dec 4)
Local scorer unlocks only, file `.claude/scorer-unlock.json` (gitignored, not committed). Formal [UNLOCK] is still the exact SHA of the push.

- Pins updated to expect sour-diesel verified and indexed. Sample examples that used sour-diesel moved to og-kush or gg4.
- New migration `supabase/migrations/20261205040000_sour_diesel_verified_profile_parity.sql`. Published V1.1 migration not edited. `CULTIVAR_PARITY_MIGRATION_PATH` points at the new file.
- `supabase/functions/_shared/cultivarQaGrounding.ts` sour-diesel context matches `buildCultivarQaContext`. No second mirror file.
- Sour Diesel difficulty is Advanced, cited to Danko 2005 ("notoriously difficult"). SQL `unknown` stays excluded. The read surface selects the editorial, SEO, and link_policy columns, and the verified-index test round-trips them. V1 source ordinals stay pinned; new sources start at 111.
- The version-2 guide id is `55000000-0000-4000-8000-000000000902`, not the v1 guide id. The migration deletes and rewrites only sour-diesel child rows. Sour Diesel `breeder` is null end to end, so no breeders row is inserted for it. Unlinked seed-company sources use their real https addresses and stay unlinked on the page.

## Resume
PR: https://github.com/Verdant-OS/verdant-grow-diary/pull/3206
This file is not a scorer path. Seat A reviewed 895f74105a90a6ee94c0ebb14880cd63523cd529 at 2026-12-08 20:14 UTC (review 6248593383). The branch head is the commit that guards migration step 2b and drops the dead step 2f update, made 2026-12-08 20:16 UTC. The pull request body Head line is that full SHA. No resume comment exists.
Regression: `src/test/cultivar-sour-diesel-verified-index.test.tsx`.
Scorers were modified on this branch. `node scripts/scorer-lock.mjs --report --strict` (merge-base with origin/verdant-grow-diary, ff464222a) is the report in the pull request body. It lists 9 locked files before this accuracy commit, and the body lists every locked path from the re-run after the commit. The earlier line that said no tracked scorer was modified was wrong.
