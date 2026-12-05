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

## Not done (locks)
Scorer hook refused edits to existing checks. Do not unlock them from this task: the user said to stop and report instead of unlocking.
- `src/test/strain-reference-library-v1.test.ts:23` and `:69`
- `src/test/strain-reference-library-source-verification.test.ts:49`
- `src/test/route-indexation-matrix.test.ts:403`
- `src/test/cultivar-detail-seo.test.ts:6` and `:33`
- `src/test/cultivar-sample-verification-noindex.test.tsx:78` (`VERDANT_CULTIVARS[0]` is now verified)
- `src/test/cultivar-database-parity-rules.test.ts:88` counts and `:105` payload equality
- `src/test/cultivar-qa-server-context-parity.test.ts:19`
- `scripts/run-cultivar-reference-rls-harness.ts:230` still looks up `sour-diesel-public-profile`

Did not edit `supabase/migrations/20261001160000_strain_reference_library_v1_1_parity.sql:89` or `supabase/functions/_shared/cultivarQaGrounding.ts:30`. A new additive migration and a regenerated server QA context are still required before those two checks can pass. `CULTIVAR_PARITY_MIGRATION_PATH` remains `src/lib/cultivarDatabaseSeedPayloadRules.ts:38`.

## Resume
New regression: `src/test/cultivar-sour-diesel-verified-index.test.tsx` (2 passing).
Scorer report before the locked pins were left untouched: `node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary` → no tracked scorer modified.
