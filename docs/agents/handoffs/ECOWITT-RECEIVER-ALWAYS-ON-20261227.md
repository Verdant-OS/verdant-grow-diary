# ECOWITT-RECEIVER-ALWAYS-ON-20261227

```text
TASK ECOWITT-RECEIVER-ALWAYS-ON-20261227  priority: other  status: OPEN
goal: give the local EcoWitt HTTP receiver an unattended mode (--always-on) that can run on an always-on PC, passes on only the listed soil channels, and refuses to start open.
why: the receiver took any sender, any size and any rate, and passed every channel on. Matthew's setup needs only CH6 soil from EcoWitt, because SensorPush is that tent's only air source. Matthew, 2026-12-27: "Open the draft PR" (16:10 CT) and "Open the receiver PR" (18:09 CT). Those words cover this branch, a draft PR and its CI. They are not a yes to ready, merge, a deploy, a live gateway, credentials, or any firewall or network change.
branch: claude/project-thread-azfot2
base: verdant-grow-diary at 88b6376a78ea534e1d61c41f63b08c57496a02ae
checkout: git fetch origin claude/project-thread-azfot2 verdant-grow-diary && git switch claude/project-thread-azfot2
pr: the pull request from this branch; its body names the full head SHA and the CI runs
head_sha: the PR body names the full SHA
state: not merged; GitHub shows whether it is a draft, ready, approved or queued
current_step: built and tested with made-up uploads only
next_action: one clean exact-head pass from Reviewer Seat A (no gated path is touched), then Matthew's own yes naming the PR and full SHA and Matthew's GitHub approval. Only the Merge Steward queues it. A new commit voids an earlier pass.
post_merge_check: NOT_APPLICABLE to the live site: these files are never deployed. Before first real use, on the always-on PC with Matthew's go-ahead: start with --always-on --dry-run and read one real gateway upload's log line (channel names only). NOT_MEASURED until then.
active_writer: Claude thread session (task ud6b3f722015c4cff826302d71199c163)
decisions:
- The gateway can send only a custom path over plain HTTP. So the path is a bearer value, not proof of the sender. A firewall rule is not authentication either. The code comments say so.
- Exact copies are refused, also after a restart. A new process refuses every gateway time up to its own start plus the two-minute clock allowance, so each start leaves a gap of about two minutes.
- A publish that times out may still arrive, so its retry is refused. A publish that certainly failed can be retried.
- In --always-on the MQTT client does not queue readings while the broker is away, and the receiver starts without a broker and answers 502.
- If CH6 arrives under both of its names with different values, it is left as a gap. A real zero is kept.
- The ordinary modes keep their behaviour apart from the new limits: 16 KB body, 10 s to read it, 12 requests a minute, 5 s to publish. A custom endpoint is no longer logged, and a failed reconnect no longer ends the process.
tried_and_rejected:
- Reopening a time after a publish timeout: a slow broker could deliver the same upload twice.
- Remembering only this process's own start time: with a gateway clock ahead of the PC, a copy from before a restart passed.
- Relying on server.maxConnections: Bun ignored it when tried, so it is not claimed as protection there.
commands: bunx vitest run src/test/ecowitt-http-receiver-guard.test.ts src/test/ecowitt-http-local-bridge.test.ts src/test/ecowitt-http-local-bridge-safety.test.ts src/test/ecowitt-local-bridge-smoke.test.ts --reporter=dot ; bun run typecheck ; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: scripts/dev/ecowitt-http-local-bridge.ts; scripts/dev/ecowitt-http-receiver-guard.ts (new); src/test/ecowitt-http-receiver-guard.test.ts (new); this file
files_remaining: none in this slice. docs/integrations/ecowitt-pc-dry-run-runbook.md does not describe the new mode or limits yet; that is a separate change.
blockers: none for review
open_questions:
- Whether the real gateway accepts a path of this length, and which CH6 field name it sends. NOT_MEASURED.
- dateutc is taken as the reading's time. If a gateway repeats a lost probe's last value under a new time, it passes as current. NOT_MEASURED.
gotchas:
- Someone who copied the path can still send a made-up new reading. A test named KNOWN LIMIT pins this.
- The PASSKEY still travels on the local MQTT broker, because the forwarder needs it to find the tent.
- Never put a real path value in this repo, a log, a PR or a chat.
links: docs/integrations/ecowitt-pc-dry-run-runbook.md
reviewer_seat: Reviewer Seat A, which did not write this; Matthew relays
reviewer_sha: none yet
session_state: no routines, no paused workflows
claimed_by: Claude thread session (task ud6b3f722015c4cff826302d71199c163), 2026-12-28 UTC
owner: Claude thread session (task ud6b3f722015c4cff826302d71199c163)
last_updated: 2026-12-27 CT, by Claude thread session (task ud6b3f722015c4cff826302d71199c163)
```
