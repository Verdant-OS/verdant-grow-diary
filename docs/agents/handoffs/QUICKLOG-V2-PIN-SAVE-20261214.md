# QUICKLOG-V2-PIN-SAVE-20261214

```text
TASK QUICKLOG-V2-PIN-SAVE-20261214  priority: P2  status: OPEN
goal: on a phone, Quick Log's Save is on screen without scrolling. The save area (save error and Retry, save state, helper, Cancel / target / Save, and the saved card) sticks to the bottom of the sheet's scroll region, above an unanswered consent banner. Layout only.
why: Dec 12 friction pass on the live app, item 1 ("Save is never on screen": Save sits below Photo, Video, Maturity evidence and Manual sensor snapshot, and for watering below nine sections; about 1-2 screens of scrolling per log), and zero-defect board D17 (Phone: Save out of reach). Both reports live in the project's QA folder (friction-pass-pro-2026-12-12.md, defect-board-2026-12-12.md), not in this repo.
cause: QuickLogV2Sheet renders every section, then the save area, in one scrolling SheetContent (max-h-[92vh] overflow-y-auto), so Save is the last thing in the scroll.
fix: (1) new src/lib/quickLogV2SaveFooterLayout.ts: class constants only. The sheet keeps max-h-[92vh] overflow-y-auto text-base and adds pb-0; the footer is sticky, bottom = var(--analytics-consent-banner-offset,0px), z-10, opaque bg-background, -mx-6/px-6 full width, border-t, pb-6. (2) QuickLogV2Sheet.tsx: one wrapper div with data-testid qlv2-save-footer around the existing nodes from the qlv2-error alert through the save/post-save block. DOM order is unchanged; nothing moved in or out.
base: verdant-grow-diary at 22c15640c5b7d164bb1be952c48879df599a378b (#3235)
branch: claude/quicklog-pin-save
pr: draft; read the URL and head from GitHub
tests: new src/test/quick-log-v2-save-footer-pinned.test.tsx: class rules (sticky, banner offset, opaque, sheet keeps its cap and scroll); helper/Cancel/target/Save inside the footer inside the dialog; fields not in the footer; consent strip still follows the footer; Save stays a focusable enabled button; failed save shows qlv2-error and Retry in the footer after one quicklog_save_manual call; confirmed save shows the saved card in the footer after one call. No existing test edited (scorer lock untouched).
red_green: local vitest, tsc and lint BLOCKED: bun install --frozen-lockfile cannot reach the lockfile's pinned registry from this session (HTTP 403). Hosted CI is the gate. Prettier 3.9.6 (lockfile pin) from a scratch install on touched files only.
not_changed: save path (quicklog_save_manual, idempotency keys, payload, guards), timestamps, Correct/Retract, consent banner behaviour, section order, ui/sheet.tsx, any other dialog, schema/RLS/auth/edge/billing.
ownership_check: 2026-12-14 ~08:10 UTC. No open PR touches QuickLogV2Sheet.tsx (7 open: #3077, #3145, #3198, #3224, #3234, #3238, #3239). Handoffs naming the sheet that still read OPEN all have merged PRs (#3067, #3102, #3113, #3137, #3140, #3205, #3213). ONE-PRIMARY-CAPTURE-FLOW-SPEC is CLOSED; its D1-D3 are about naming and guided-walk placement, not Save placement. No Quick Log freeze is written in the repo; the freeze in UK Cheese's pasted handoff starts only after a passing Quick Log PREFLIGHT, and the three Dec 13 PREFLIGHT runs at 7d5c55f5 all failed. Re-check before merge.
post_merge_check: once live /version.json reports the merge SHA, on a real phone at 390 px, signed in to the test account on the fixture plant: open Quick Log, choose Water, confirm Save is on the first screen without scrolling; with the consent banner unanswered, Save sits above the banner; Save once (one entry, saved card shows in the footer). NOT_MEASURED until then.
gate: not gated by file class (no locked test, no migration). Reviewer seat at the exact head, Cheek's yes, then the Merge Steward (UK Cheese) queues. Agents do not approve, mark ready, enqueue or merge.
follow_ups (separate slices, on Cheek's word): D8 waterings lose their stage; D12 photo too large on desktop timeline; D19 Log tab opens a different tent; Enter in a reading field does not save (friction pass).
reviewer_seat: any non-author Reviewer seat; this Claude session excluded
reviewer_sha: none yet
claimed_by: Claude (thread session cmsg_01GkR54RWXR95GABRF2oNsPJH3QBWgJGguuLFcjBNoZaqr), 2026-12-14 08:20 UTC
owner: Claude (thread session cmsg_01GkR54RWXR95GABRF2oNsPJH3QBWgJGguuLFcjBNoZaqr)
last_updated: 2026-12-14 08:20 UTC, by Claude (holder)
```
