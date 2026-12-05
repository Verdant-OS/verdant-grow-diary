# BLUEPRINT-SERVER-ENV-FALLBACK-3175

```text
TASK BLUEPRINT-SERVER-ENV-FALLBACK-3175  priority: P1  status: OPEN
goal: Craft and Founder Lifetime growers see the Blueprint paywall on every plant page (issue #3175). Make getBlueprintAccess return a real verdict on the production Worker.
why: The live Worker has no server-only SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY. requireSupabaseAuth throws before it reads the token, so every signed-in caller gets an error and the plant page falls back to the Free paywall.
evidence: 2026-12-04 15:16 UTC, live /version.json = ea696d733de520f8d0197c8b0f54bd86739708b0. An unauthenticated GET to the live getBlueprintAccess server function (id from the live plants_._id chunk) returned the serialized error "Missing Supabase environment variable(s): SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY". The env check runs before the bearer check, so the result is the same for every caller. Read-only request; no write.
branch: posthog-self-driving/fixblueprint-founder-lifetime-gets-8d703c
base: verdant-grow-diary at ea696d733 (#3170)
checkout: git fetch origin posthog-self-driving/fixblueprint-founder-lifetime-gets-8d703c && git switch posthog-self-driving/fixblueprint-founder-lifetime-gets-8d703c
pr: read from the branch (draft)
head_sha: read from the PR
state: pushed draft
current_step: waiting on CI, review, and Matthew's decision (auth-middleware file)
next_action: (1) 35/35 required checks at the head; (2) independent exact-head review (exclude this session, the author); (3) Matthew's per-item yes naming the PR and full SHA, because the change is in the auth middleware; the Merge Steward queues it.
post_merge_check: after the Worker serves the merge SHA, repeat the unauthenticated GET to the getBlueprintAccess server function on https://verdantgrowdiary.com. PASS = the error is "Unauthorized: No authorization header provided", not "Missing Supabase environment variable(s)". Then a Founder or Craft account sees Blueprint, not the paywall, on a plant page.
active_writer: PostHog Desktop self-driving session (Claude), inbox report 01a2418c-1494-7b43-b627-dc0e3d6332ba
decisions: (1) Fall back to import.meta.env.VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY. Both are public, already in the client bundle, and point at the same project. Vite inlines them into the server bundle (checked in .output/server after vite build). Server variables still win when the host sets them. (2) Header note in the generated file, same as the client.ts precedent, so a regeneration re-applies the edit. (3) Token verification (bearer, getClaims, sub) is unchanged.
tried_and_rejected: Leave the code and ask the host owner to set the two variables: that also works, but the fix then depends on dashboard state that the repo cannot see, and the next host move breaks it again. It stays a valid alternative if Matthew rejects the code edit.
not_done: the blueprint_access_checked PostHog event from the report. It needs edits to three pinned analytics catalogs (FUNNEL_EVENTS list test, per-event schema, PostHog mapping) and is a separate slice.
commands: bunx vitest run src/test/blueprint-access-server-env-fallback.test.ts src/test/blueprint-access-server-fn.test.ts src/test/request-hostname-client-graph-guard.test.ts src/test/use-blueprint-server-access.test.tsx src/test/use-blueprint-server-access-disable.test.tsx src/test/plant-blueprint-overlay-section.test.tsx src/test/plant-blueprint-overlay-server-pending.test.tsx src/test/blueprint-access-rules.test.ts src/test/blueprint-access-rules-edge-cases.test.ts src/test/v0-operating-loop-contract.test.ts; bun run typecheck; node scripts/scorer-lock.mjs --report --strict
files_touched: src/integrations/supabase/auth-middleware.ts; src/test/blueprint-access-server-env-fallback.test.ts; this file
files_remaining: none
gotchas: bun is not on the sandbox PATH (npm i -g bun). bun run build fails stamp_dirty on an uncommitted tree; bunx vite build skips the prebuild gate, then restore public/version.json and src/generated/buildInfo.ts.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3175; https://github.com/Verdant-OS/verdant-grow-diary/pull/3173; https://github.com/Verdant-OS/verdant-grow-diary/issues/2768
reviewer_seat: routed by the Coordinator
reviewer_sha: none yet
session_state: no routines, no paused workflows. Pending human decision: Matthew's yes for the auth-middleware edit and the merge.
claimed_by: PostHog Desktop self-driving session (Claude), 2026-12-04
owner: PostHog Desktop self-driving session (Claude)
last_updated: 2026-12-04, by PostHog Desktop self-driving session (Claude)
```
