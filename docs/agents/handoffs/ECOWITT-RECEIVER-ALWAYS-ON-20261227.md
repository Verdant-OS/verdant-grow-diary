# ECOWITT-RECEIVER-ALWAYS-ON-20261227

```text
TASK ECOWITT-RECEIVER-ALWAYS-ON-20261227  priority: other  status: CLOSED (merged 2026-12-29 19:43 UTC as de932837d4490b715b834bed62f2882441a04dce, from reviewed head cb400fdbddeaeef7c1f99e9a2110ee85b510db8a; the check before first real use is still owed)
goal: give the local EcoWitt HTTP receiver an unattended mode (--always-on) that can run on an always-on PC, passes on only the listed soil channels, and refuses to start open.
why: the receiver took any sender, any size and any rate, and passed every channel on. Matthew's setup needs only CH6 soil from EcoWitt, because SensorPush is that tent's only air source. Matthew, 2026-12-27: "Open the draft PR" (16:10 CT) and "Open the receiver PR" (18:09 CT). Those words cover this branch, a draft PR and its CI. They are not a yes to ready, merge, a deploy, a live gateway, credentials, or any firewall or network change.
branch: claude/project-thread-azfot2 (merged and deleted, then reused for the docs-only pull request that closed this entry)
base: verdant-grow-diary at 88b6376a78ea534e1d61c41f63b08c57496a02ae
checkout: git fetch origin verdant-grow-diary && git switch verdant-grow-diary (the work is on that branch)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3324 (merged)
head_sha: cb400fdbddeaeef7c1f99e9a2110ee85b510db8a (merged head)
state: merged through the merge queue. The receiver has not been turned on anywhere.
current_step: none; built and tested with made-up uploads only
next_action: none for this entry. The check before first real use, below, waits for Matthew's go-ahead.
post_merge_check: NOT_APPLICABLE to the live site: these files are never deployed. Before first real use, on the always-on PC with Matthew's go-ahead: start with --always-on --dry-run and read one real gateway upload's log line (channel names only). NOT_MEASURED until then.
active_writer: Claude thread session (task ud6b3f722015c4cff826302d71199c163)
decisions:
- The gateway can send only a custom path over plain HTTP. So the path is a bearer value, not proof of the sender. A firewall rule is not authentication either. The code comments say so.
- Exact copies are refused, also after a restart. A new process refuses every gateway time up to its own start plus the two-minute clock allowance, so each start leaves a gap of about two minutes. A clock correction of up to two minutes back costs no reading and lets no copy through; a much larger one can still drop a few minutes of readings (seen from about 11 minutes) or let an old copy through (from about 15 minutes), because nothing is kept on disk.
- A publish that times out may still arrive, so its retry is refused. A publish that certainly failed can be retried.
- In --always-on the MQTT client does not queue readings while the broker is away, and the receiver starts without a broker and answers 502.
- If CH6 arrives under both of its names with different values, it is left as a gap. A real zero is kept.
- The ordinary modes keep their behaviour apart from the new limits: 16 KB body, 10 s to read it, 12 requests a minute, 5 s to publish. A custom endpoint is no longer logged, and a failed reconnect no longer ends the process.
tried_and_rejected:
- Reopening a time after a publish timeout: a slow broker could deliver the same upload twice.
- Remembering only this process's own start time: with a gateway clock ahead of the PC, a copy from before a restart passed.
- Raising the cutoff on every step back of the clock: it dropped about two minutes of good readings (Seat C P2 at 8f3bc0ad97121bcf49d5c66cf0844436e5a3b751). Never raising it at all let a forgotten copy back in.
- Relying on server.maxConnections: Bun ignored it when tried, so it is not claimed as protection there.
commands: bunx vitest run src/test/ecowitt-http-receiver-guard.test.ts src/test/ecowitt-http-local-bridge.test.ts src/test/ecowitt-http-local-bridge-safety.test.ts src/test/ecowitt-local-bridge-smoke.test.ts --reporter=dot ; bun run typecheck ; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: scripts/dev/ecowitt-http-local-bridge.ts; scripts/dev/ecowitt-http-receiver-guard.ts (new); src/test/ecowitt-http-receiver-guard.test.ts (new); this file
files_remaining: none in this slice. Two separate changes, not started: docs/integrations/ecowitt-pc-dry-run-runbook.md does not describe the new mode or limits yet; and scripts/dev/ecowitt-http-local-bridge.ts:544 does not pass timeouts.publishMs on in the ordinary modes, so only a test override is ignored (optional P3, left out of #3324 on Matthew's word).
blockers: none
open_questions:
- Whether the real gateway accepts a path of this length, and which CH6 field name it sends. NOT_MEASURED.
- dateutc is taken as the reading's time. If a gateway repeats a lost probe's last value under a new time, it passes as current. NOT_MEASURED.
gotchas:
- Someone who copied the path can still send a made-up new reading. A test named KNOWN LIMIT pins this.
- The PASSKEY still travels on the local MQTT broker, because the forwarder needs it to find the tent.
- Never put a real path value in this repo, a log, a PR or a chat.
links: docs/integrations/ecowitt-pc-dry-run-runbook.md
reviewer_seat: Reviewer Seats A and C, which did not write this
reviewer_sha: cb400fdbddeaeef7c1f99e9a2110ee85b510db8a: Seat A PASS 0/0/0/0 (review 6548937760), Seat C PASS 0/0/1 (review 6548819379); GitHub approval from mcheekostick-web (review 6550267973). Historical, at 8f3bc0ad97121bcf49d5c66cf0844436e5a3b751: Seat A PASS (0/0/0/1), Seat C PASS-with-P2 (one P2, fixed in the merged head)
session_state: no routines, no paused workflows
claimed_by: Claude thread session (task ud6b3f722015c4cff826302d71199c163), 2026-12-28 UTC
owner: Claude thread session (task ud6b3f722015c4cff826302d71199c163)
last_updated: 2026-12-29 CT, by Claude thread session (task ud6b3f722015c4cff826302d71199c163), closed as merged at Matthew's request ("Close the handoff", 13:54 CT)
```
