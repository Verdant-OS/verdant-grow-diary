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
- Sour Diesel difficulty is Advanced, cited to Danko 2005 ("notoriously difficult"). SQL `unknown` stays excluded. Editorial fields (lineage claims, same-name lines, FAQ, SEO summaries, source link_policy) round-trip on the new payload. V1 source ordinals stay pinned; new sources start at 111.

## Resume
New regression: `src/test/cultivar-sour-diesel-verified-index.test.tsx` (2 passing).
Scorer report before the locked pins were left untouched: `node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary` → no tracked scorer modified.
