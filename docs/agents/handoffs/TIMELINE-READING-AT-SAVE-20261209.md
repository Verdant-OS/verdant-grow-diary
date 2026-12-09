# TIMELINE-READING-AT-SAVE-20261209

```text
TASK TIMELINE-READING-AT-SAVE-20261209  priority: other  status: OPEN
goal: a Timeline card for a Quick Log note saved with the tent's sensor reading shows that reading's numbers and labels it "Reading at save", never Live.
why: Cheek picked option 1 on 2026-12-09 ("1"). Both Quick Log save paths persist the buildSensorSnapshotSavePayload envelope under details.sensor with metrics nested under .metrics and humidity_pct; the chip view model reads top-level keys only (no chips), and the persisted-snapshot fence shows the saved live label as "Source: invalid". This affects existing legacy Quick Log rows today.
fix: new pure src/lib/timelineReadingAtSaveRules.ts. projectSavedSensorEnvelope lifts nested metrics (humidity_pct -> rh) for the chip view model only; existing top-level values win; no value invented; stored row untouched. resolveTimelineReadingAtSave returns the "Reading at save" label only when the fenced verdict is invalid, the stored label is canonical live, and the row is a save envelope with a parseable captured_at. Timeline.tsx renders that label in place of the fenced source badge and the pill reads "Sensor reading".
not_changed: classifyTimelineSensorSource (fence untouched, canAssessStage stays false, so no stage VPD hint from these rows); resolveTimelineCardSensorResolution; any save path; #3233; schema.
overlap: #3232 edits the same pill line in Timeline.tsx (trivial rebase for whichever merges second). #3233 keeps the details.sensor shape, so this read-side fix serves both save designs.
branch: claude/timeline-reading-at-save
base: verdant-grow-diary at 80d2825a9c95457ad11874bc184507c8dfc70fa1
tests: src/test/timeline-reading-at-save.test.ts (new, 25) and src/test/timeline-reading-at-save-mounted.test.tsx (new, 3; renders the real Timeline page; CI only, this box cannot load jsdom deps). Round trip through the real envelope builder and the real Timeline card view model: before = kind none, after = temp/RH/VPD chips. bun: 25/25. Locked pins re-run: quicklog-timeline-manual-label 16/16, timeline-sensor-snapshot-view-model pass. 23 of 28 tests that read Timeline.tsx pass locally; 5 cannot load here (lucide-react, date-fns, typescript not installed; same on base). No locked test edited.
post_merge_check: NOT_MEASURED. As the fixture account, open the Timeline on an existing legacy Quick Log note saved with a live reading: temp, RH and VPD chips show beside "Reading at save"; no "Source: invalid" and no Live.
round_2: Seat A FAIL 0/1/3 at 474d7f87 (P2: drawer, filter and export still said invalid). Cheek picked drawer + export now, filter as a follow-up (2026-12-09 10:10 CT). Added resolvePersistedReadingAtSave + caption helpers; drawer and export project and label the same way; card caption (taken N min before the note, stale when saved, no values saved); VPD stage hint reads the projected sensor. New src/test/timeline-reading-at-save-readers.test.ts (16). bun 41/41; revert drawer -> 4 fail, revert export -> 2 fail.
round_3 (Copilot review 6264503719 at 9b3f5160, after Seat A PASS 0/0/1 there): the export now names the source of a demo, stale or fenced envelope ("... (Source: demo)") instead of exporting bare values; the drawer reads soil_moisture_pct from an envelope, keeps full precision through the 40°F boundary (rounding moved to the Celsius display), and gates Fahrenheit on the envelope shape, not object identity; the caption counts top-level values. New test file timeline-reading-at-save-envelope-edges.test.ts (11). Seat A's P3 (mounted drawer test) is still open.
follow_up: "Reading at save" choice in the Timeline source filter (new ?sensorSources= value + chip). Not started.
reviewer_seat: Seat A at the exact head, then Cheek's yes naming PR and SHA; UK Cheese merges.
owner: Claude (One-Tent Loop thread)
last_updated: 2026-12-09 16:55 UTC
```
