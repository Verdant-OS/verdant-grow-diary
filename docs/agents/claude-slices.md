# Claude slices

The draft-only builder for `CLAUDE-CODE-ACTION-001` has no authority to merge,
publish, access production databases or change spending. Start each run with
[AGENTS.md](../../AGENTS.md) section 14 and [CLAUDE.md](../../CLAUDE.md).
Check [CURRENT_STATE.md](CURRENT_STATE.md) for holds. Follow
[OWNERSHIP.md](OWNERSHIP.md) for routing and the [roster](constitution/roster.md)
for current seat holders. The Coordinator routes review. The Merge Steward merges.

## Routing

- Copilot, unchanged: UI or library slices with 5 files or fewer and no data or
  writer paths.
- Codex, unchanged: P1, publish-gating, data-integrity and CI or build
  infrastructure slices, plus any slice Copilot stalls on twice.
- Claude, new: spec and content-contract docs, and knowledge-library and SEO page
  content; test-only slices; non-critical library or refactor work over 5 files,
  meaning not P1, not publish-gating and not data-integrity; and Copilot-sized
  slices when Copilot is backed up.
- If Claude has changed zero files about 10 minutes after starting, the
  Coordinator nudges it once. After a second stall, return the blocker to the
  Coordinator for a documented handoff before another writer starts.
- Claude never reviews its own work. The Coordinator checks for an existing
  request and routes the full scope to an available independent reviewer
  under [OWNERSHIP.md](OWNERSHIP.md) section 4.3. Exclude all authors and
  repairers. A verdict applies only to the full commit SHA reviewed.

Plant-memory-first priority, inherited from AGENTS.md. The product promise is
"Plant memory. Sensor truth. Better decisions." Priority order is Grow, Tent,
Plant, Quick Log, Timeline, Sensor Snapshot, AI Doctor, Alert, then the
Approval-Required Action Queue. Diary first, sensors second, AI third, automation
last. When unsure, protect the grower's plant memory (logs, timeline, photos,
sensor truth) over any new surface.

## Routing entry point

The Coordinator opens the slice issue in the same block format used for Copilot,
then comments `@claude Implement this slice for a draft PR. Stay draft. Owner Claude. The Coordinator routes review.`
or applies the `claude-slice` label.

Only events performed by `cheekhimself`, the account the Main Coordinator seat posts through, can start
the builder. Accepted events are a newly created comment (on an issue or a PR)
containing `@claude`, or an issue labeled `claude-slice`. Opening an issue whose
body mentions `@claude` does not start it; comment `@claude` afterwards. A comment from any other account
skips at the job gate. Labels applied by another account also skip. PR events
only run configuration tests and, for `claude-slice/**` heads, the path guard; they
cannot enter the Claude builder. There is no schedule or `pull_request_target`.

The Main Coordinator seat must provide a closed file plan and a slice ID in the issue. Claude checks
for collisions, branches from `verdant-grow-diary` as `claude-slice/<slice-id>`, and
commits locally. Nudges continue the existing Claude draft. Claude cannot push,
merge, mark ready, review or open a PR: its job holds only a read-only token. A
separate publish job, with no Claude in it, checks the committed diff against the
locked-path policy, pushes the `claude-slice/*` branch with a normal (fast-forward)
push and opens one draft PR into `verdant-grow-diary`; it never opens a second PR
for the same branch. Claude's final commit message becomes the PR title and body,
which names its owner and assigned independent reviewer. If review has not
been assigned, record that routing is pending with the Coordinator.

## Matthew: setup steps

1. No GitHub App is required. The builder passes the job's read-only
   `GITHUB_TOKEN` to the action, and the publish job pushes with its own token.
2. Workflow tokens must be allowed to create pull requests (Settings, Actions,
   General, "Allow GitHub Actions to create and approve pull requests").
3. Billing mode selected by Matthew: **Claude Max subscription**. On Matthew's
   machine, run `claude setup-token` while signed in to the intended Max account.
   Add the resulting token as repo secret `CLAUDE_CODE_OAUTH_TOKEN` under Settings,
   then Secrets and variables, then Actions. The Max plan's own usage limit acts
   as the cap. Never commit a key or token and never print one in logs.
4. Explicit model selected by Matthew: `claude-sonnet-5-5`. The workflow limits
   a session to 40 turns and 45 minutes. Builder runs share one `builder`
   concurrency group: at most one runs at a time and a running build is never
   cancelled. GitHub keeps only one _pending_ run per group, so a newer
   authorized request (an `@claude` comment from Matthew or a `claude-slice`
   label) replaces an older one that is still waiting; check the Actions history
   and repost a request that shows as cancelled. Concurrency is evaluated before
   the job's trigger gate, so every other comment or label event gets its own
   one-off group and can never cancel a waiting request. PR validation uses a per-PR group,
   and each merge-queue entry uses its own group keyed on the queued head SHA,
   so neither waits behind or is cancelled by a builder run.
5. After this workflow is independently reviewed and lands through the normal
   release process, the Main Coordinator seat can post one real authorized slice. Confirm the real run
   opens a draft into `verdant-grow-diary` and that its locked-path check passes.

The workflow also accepts `ANTHROPIC_API_KEY` as an alternative when no OAuth
token is configured. An API key comes from the Anthropic Console and requires
a separately approved monthly spend limit in that Console before the key is
added. This slice selects Max and sets no API spend cap. When both secrets exist,
Max OAuth takes precedence and the API key is not passed to Claude. When neither
exists, the first step writes **Claude billing secret not configured**, succeeds,
and skips checkout, policy preparation, the Claude action and publishing.

Because the publish job uses the workflow token, GitHub does not start CI for a
Claude draft on its own (workflow-token events never trigger workflows). A
maintainer starts CI by pushing to the draft's branch or by closing and
reopening the draft; there is no earlier run to re-run. The billing credential
must be configured by Matthew; this slice does not add a secret or change a
spend ceiling.

## Locked paths and verification

Claude must not edit migrations/SQL, `supabase/`, RLS, auth, Edge functions,
Action Queue code, lockfiles, or device control. If a slice needs a locked path,
Claude stops before committing and returns `HOLD-CHEEK: needs locked path <path>`
and a reason in its final response. No production
database access on knk. HOLD #1250 remains on HOLD. PRs #1625, #1727, #1737,
#1735, #1369 and #1767 are outside this slice.

The policy also protects governance files, `.github/`, `.claude/`, `.grok/`,
Git metadata, `docs/agents/OWNERSHIP.md`, `docs/agents/CURRENT_STATE.md`, and private
environment files. It also locks code that CI executes with repository secrets
when a maintainer starts CI on a draft: every `package.json` (its scripts), every
`*.config.*` module (Vite, Vitest, Playwright, ESLint and the rest),
`tsconfig*.json`/`jsconfig*.json`, `.npmrc`, `.yarnrc*`, `bunfig.toml`, Node version
files, Vitest/Playwright setup and workspace files, `src/test/setup*`, and
Playwright global setup and teardown files, `.prettierrc*` and legacy
`.eslintrc*` (both can load plugins), and all of `scripts/**` (CI workflows run
scripts there in jobs that hold write tokens or secrets, and `scripts/e2e/**`
runs with E2E secrets). File-edit denials cover the common locked paths. Before any
push or new PR, the publish job checks the committed diff using the same path
policy as the Claude PR guard. SQL and lockfiles are blocked anywhere in the
tree. Auth, RLS, Action Queue and device-control code are blocked in source,
script, test, E2E and package paths; Markdown explanations can remain eligible.
The guard checks both old and new paths for renames and includes deletions.
Action Queue coverage includes the `actions_.$actionId.tsx` detail route,
outcome and follow-up modules, Action Response Memory, linked-action counts,
assigned-tent actions and live-proof action status. Diary-only Action Response
Pairing and the guided diary checklist remain eligible; their source contracts
do not operate on the Action Queue.

**Content locks.** Filenames don't always say what a file does, so the guard also
locks files by their contents (Matthew, 2026-10-06). Under `src/`, `scripts/`,
`tests/`, `e2e/`, `e2e-local/` and `packages/`, Markdown aside, a file is locked
when its text:

- calls a Supabase auth mutation (`auth-mutation`): `signIn*`, `signOut`, `signUp`,
  `updateUser`, `resetPassword*`, `exchangeCode*`, `verifyOtp`, `setSession`,
  `refreshSession`, `admin.*`, `mfa.*`, `resend`, `reauthenticate`,
  `linkIdentity`, `unlinkIdentity` or `onAuthStateChange`. Optional chaining
  (`auth?.signOut()`), bracket access (`auth["signOut"]()`, `auth[key]()`,
  `supabase["auth"]`; a plain literal read-only key such as `auth["getUser"]()` does
  not lock), destructuring (`const { signOut } = supabase.auth;`, including a rest element such as
  `const { auth: { ...a } } = supabase;`) and aliasing the
  namespace (`const a = supabase.auth;`, `const { auth: a } = supabase;`, a literal
  computed key such as `const { ["auth"]: a } = supabase;` or ``({ [`auth`]: a } = x)``,
  a destructuring assignment, a parameter or destructuring default such as
  `function f(a = supabase.auth)`) also lock. An alias spreads only from a proven
  reference (`x.auth`, a name destructured from an `auth` key, `import { auth }`, or
  another proven alias), so an unrelated local or parameter named `auth` that is
  copied or returned doesn't lock. On the
  AST, the namespace locks in every position except a short safe list, so a syntax
  form nobody listed fails closed: after climbing through casts, `await`, `??`, `||`,
  `&&` and `? :`, it may only be read as a member (`x.auth.getUser()`, unless the member
  chain is deleted, incremented, destructured into or iterated into), called or passed
  to a call, tested (`if (x.auth)`, `!`, `+`, `-`, `~`, `typeof`, a comparison, the left
  of `&&`), interpolated into an untagged template, used as a bare statement, or
  returned from an arrow's concise body. `delete`, `++` and `--` on the namespace lock. `throw`, `new`, tagged templates, class
  fields, `export default`, JSX attributes, computed keys and every binding, literal,
  spread, return or yield lock. They lock with or
  without the trailing `;`, across a line break (`supabase\n  .auth`), and through
  parentheses, `!`, `as T` or `satisfies T` (`(supabase.auth as any).signOut()`),
  including with `//` or `/* */` comments inside the call chain
  (`supabase.auth /* c */ .signOut()`), a cast to any balanced type, on one
  line or several (`as Foo<Bar<Baz>>`, `as (x: A) => B`, `as import("x").T`,
  `as { signOut(): Promise<void>; }`) and `\u`/`\x` escapes
  (`supabase.\u0061uth`, `"action\x5fqueue"`).
  `mfa.*` locks reads such as `mfa.listFactors()` too. A `getSession()` or
  `getUser()` used only for the user ID doesn't lock, because RLS is the real
  boundary;
- reads or writes the Action Queue (`aq-io`): `.from("action_queue…")` or
  `.rpc("action_queue…")`, including `?.from(`, a type argument
  (`.from<Row>("action_queue")`) and a variable declared with a table or RPC name
  (`const TABLE = "action_queue";`), also with comments inside the call
  (`db.from(/* c */ "action_queue")`), and through `call`, `apply` or `bind`
  (`db.from.call(db, "action_queue")`, `db.from.apply(db, ["action_queue"])`,
  `db.from.bind(db)("action_queue")`, any chain of `bind` followed by `call` or `apply`
  such as `db.from.bind(db).call(null, "action_queue")`), also with the arguments spread from a literal
  array (`db.from(...["action_queue"])`). A file that also uses `.from` or `.rpc` as a
  value (anything but a direct call: `.bind`, `.call`, `.apply`, `Reflect.apply(db.from, …)`,
  `const f = db.from`) and has an Action Queue table or RPC name anywhere locks as well, so
  no Function-method composition can hide the call. Any member read counts too
  (`db.from.valueOf()`), except the `vi.fn` mock members (`x.from.mock.calls`,
  `x.from.mockImplementation(…)`) and `length`. An `expect(...)` argument doesn't count only
  when it goes straight into a built-in matcher that doesn't run the value
  (`expect(db.from).not.toHaveBeenCalled()`, `.toHaveBeenCalledWith(…)`), and only in a file
  that defines no `expect` of its own (other than importing it from `vitest`,
  `@playwright/test`, `@jest/globals` or `bun:test`) and never calls `expect.extend`.
  A same-name mock property (`{ from: mock.from }`) and a write to a member named `from`
  don't count either. Mentioning an Action Queue row ID, type or
  comment doesn't lock, and neither does a bare string literal elsewhere
  (generated types, view models, source-scan tests), so pure helpers stay editable
  under the content rules. The path guard still locks the full paths
  `src/pages/ResetPassword.tsx` and `src/lib/pendingOutcomeReviewRules.ts`.

Test files follow the same rules. The publish job and `claude-locked-paths` check
the text on both sides of every change: the merge-base version catches editing,
deleting or renaming a locked file, and the head version catches adding these
calls to a file with a neutral name. Head content is read as git blob data and
never checked out or run. A binary file under those roots is locked. Claude's
Edit/Write denials also list every content-locked file in the base tree, so it
doesn't spend a run on a draft that can't publish; a new file can only be caught
at publish.

`config/claude-slice-lock-exceptions.json` lists reviewed exceptions for false
positives. It starts empty, is itself path-locked, and each entry needs `path`,
`rule`, `reason` and `approved_by` (Matthew approves each one in the PR that adds
it). Exceptions apply to content locks only, never to path locks; a malformed file
fails the guard. Every rule is checked separately: a file that matches both rules
needs an exception for each, and an exception for one rule never clears the other.

**AST rules.** The same D1 and D2 rules are also matched on a TypeScript parse of
every `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts` and `.cts` file
(Matthew's Option 1, 2026-10-07). Casts, `satisfies`, `!`, parentheses and comma
operators are unwrapped to any depth, `\u`/`\x` escapes are decoded by the
parser, type arguments are separate nodes, and aliases are followed through any
number of hops, so no type syntax, comment or line break can hide a call. The
policy step downloads exactly `typescript-5.9.3.tgz` from the npm registry and
checks it against a pinned sha512 (the one `bun.lock` records); a mismatch stops
the job. Only `ts.createSourceFile` runs, on PR text read as data. The AST rules
are OR-ed with the text rules below, so they only add locks. Every JS/TS file is
parsed, with no word pre-check, because a line continuation or a legacy octal
escape inside a string can hide `auth` or `action_queue` from the text rules but
not from the parser. A JS/TS file over 512 KiB, a parser that can't be loaded and
a parse that throws lock the file under both rules. The tree walk uses an explicit
stack, so a deeply nested expression can't overflow it. The text rules also decode
line continuations.

**Residual risk.** This list is not exhaustive; known forms that are not locked
include:

- a helper with a neutral name that wraps the calls (for example a `requireUser()`
  wrapper), or a module that receives the client or `client.auth` as an argument
  and calls it there;
- a table or RPC name imported from another module, held in an object property
  (`db.from(TABLES.queue)`), passed as a parameter, or built at runtime
  (`"action_" + "queue"`);
- reaching the namespace without naming it as `auth` or `["auth"]`, for example
  `Reflect.get(supabase, "auth")` or a computed key held in a variable;
- the namespace passed as a call argument (`wrap(supabase.auth, "x").signOut()`;
  `vi.spyOn(client.auth, "getSession")`, `expect(client.auth)` and
  `asString(p.auth)` must stay allowed; locking every argument would newly lock three
  tree files, so it is left to the owner), or a plain assignment to a non-D1 member
  (`supabase.auth.x = y`; auth-store mocks such as `mocks.auth.user = u` would
  otherwise lock two tree files, and a D1 member such as `supabase.auth.signOut = f`
  already locks)
  or returned from an arrow's concise body (`() => mocks.auth`), or an alias that
  crosses a module boundary;
- raw HTTP to Supabase (`fetch` to `/auth/v1/…` or `/rest/v1/action_queue`).

Comments are handled by also matching the text with comments blanked out, once
through a small JavaScript lexer (strings, regex literals and template literals
are skipped, and the code inside a template's `${…}` is lexed as code) and once
treating every `//` and `/*` as a comment. A lock found in the raw text or either
stripped version counts, so stripping can only add locks. The same checks also run on a copy with
`\uXXXX`, `\u{…}` and `\xXX` escapes decoded; legacy octal escapes (the AST rules
cover them) and names built at runtime (`String.fromCharCode`) are not decoded. Every version is also matched
with each `as T` / `satisfies T` cast and each `.from<T>` / `.rpc<T>` type argument
blanked. A small scanner finds where the type ends by balancing `( [ { <`,
skipping strings and the `>` of `=>`. Like TypeScript's parser, it continues a
type across a line break after or before `.`, `|`, `&` or `=>`, after `keyof`,
`typeof`, `infer`, `readonly`, `unique` or `extends`, and around a conditional
type's `?` and `:`; type arguments (`<`), array types (`[`) and `extends` itself
never follow a line break. Types are found twice: in the code alone (comments, strings,
regex bodies and template text blanked, so `as` in prose starts no type), where a
type still open after 2,000 characters locks the file; and in each version as it
is, where such a type is left alone. The scan also has a per-file budget. A file
that hits the limit or uses up the budget locks under `auth-mutation` (if it
contains `auth`) and `aq-io` (if it contains `action_queue`) instead of being
skipped, and a JS/TS file is still parsed for the AST rules, so an escaped name
behind the exhausted scan still locks. The lexer guesses
regex literals from the previous token and gives up on one longer than 200
characters, so a construction that fools both stripped versions is still
possible.

Following imports and data flow would close these, and is deferred.

`claude-locked-paths` has read-only permission and runs only on PR heads starting
with `claude-slice/`. Slice branches use that prefix so they do not collide with
Claude Code's own `claude/*` branches. The job checks out the exact base and reads
the PR head as blob data through the GitHub compare and contents APIs at the
immutable base and head SHAs. Each changed path's mode comes from the git tree of
that head commit and of the merge-base commit, also at those SHAs. A symlink
(mode 120000), a submodule (mode 160000), or a mode that cannot be read fails
the check. It does not fetch or check out the PR head, and it does not execute
PR code. A locked path fails the real check. `claude-configuration` runs
checksum-verified actionlint and focused policy regressions on pull requests,
including #1927. It also checks out the base and reads only the workflow file
from the contents API at the head SHA for actionlint; it does not check out or
execute PR application code.
Neither job impersonates an existing required check. In a `merge_group` run all
four jobs (builder, publish, locked paths, configuration) report skipped: the builder still requires an authorized comment or
label, and both validation jobs are gated on `pull_request` events, where
`github.head_ref` and the PR SHAs exist.

Issue text is untrusted, so the design assumes Claude may be steered by it and
keeps both credentials out of reach:

- **GitHub token.** The builder job has Contents and Pull requests read and
  Issues write only, and passes that token to the action instead of the Claude
  App token. It cannot push, merge or open a PR, and it expires with the job.
  Pushing and draft creation happen only in the publish job, which runs no Claude
  and no repository code and treats Claude's commits as a git bundle.
  - **The token is kept out of `.git/config`.** The Claude step sets
    `allowed_non_write_users: cheekhimself`. In the pinned action that input
    switches git auth from a token embedded in the origin URL to a token-free URL
    plus a credential helper that reads `GH_TOKEN` at push time. It widens no
    trigger: the job `if` already admits only `cheekhimself`, who has write
    access. The configuration job fails if the input is removed, set to `*` or
    another user, or if the builder's actor gate is removed.
  - An earlier revision relied on denying `--pathspec-from-file` and
    `--pathspec-file-nul`. Durban Poison showed that git accepts abbreviated long
    options (`--pathspec-fr .git/config`), which printed the token and matched no
    denial. No denylist can enumerate every abbreviation, so the fix is to remove
    the token from the file, not to deny more spellings.
  - The policy self-test proves this behaviourally: it builds throwaway repos in
    the action's two layouts and runs `git add`/`git commit` with full and
    abbreviated `--pathspec-from-file` forms against `.git/config`. The
    token-in-URL layout must leak (so the probe can see a leak) and the
    credential-helper layout must not.
  - After Claude finishes, the bundle step fails and publishes nothing if any
    credential is present in `.git/config`, so a change in the pinned action's
    behaviour shows up as a failed run.
  - The token still lives in the action process's environment (`gh` and the
    credential helper need it). The subprocess scrub and bubblewrap PID
    isolation below are what keep commands from reading it; the scrub is
    best-effort, so this is `NOT_MEASURED` until a real run.
- **Max or API credential.** The Claude step sets
  `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` (the pinned action enables it only for
  `allowed_non_write_users` otherwise), which removes Anthropic credentials from
  the environment of every command Claude runs. The scrub alone doesn't protect
  the Claude process's own `/proc/<pid>/environ`, and the action's docs call it
  best-effort, so the workflow adds two layers:
  - **A fail-closed isolation gate.** Before the credential is passed, a step
    installs bubblewrap, lifts Ubuntu's AppArmor user-namespace restriction, and
    runs `bwrap --unshare-pid` to confirm that a sandboxed process sees only its
    own PIDs. If it can't, the job fails and Claude never runs. That the Claude CLI
    then uses bubblewrap for its subprocesses rests on Anthropic's documentation
    (`NOT_MEASURED` until a real run).
  - **Known file-reading command forms are denied, as defence in depth only.**
    A denylist is not a guarantee: git accepts abbreviated long options, so
    these denials cannot block every spelling, and Claude can still post through
    the action's tracking comment. They are not what protects the job token (see
    above). The builder must not post comments. It returns blockers in its
    final response. The job denies `gh issue comment`.
    `git diff` is allowed only without arguments (plain, `--stat`, `--cached`),
    so it can't use `--no-index` or a path outside the repository. `git commit`
    is allowed only with `-m`, and `-F`/`--file`/`--template`/`-C`/`-c` are denied.
    Any command mentioning `--no-index`, `--output`, `--pathspec-from-file`,
    `--pathspec-file-nul`, `/proc/` or `environ` is denied; abbreviated forms of
    the long options are not matched. The `Read(//proc/**)` denial covers only the Read tool.
  - The configuration job fails if the gate is removed, moved after the Claude
    step, or stops failing the job, or if any of these commands is allowed again.
- **No repository code runs.** Installs, tests, builds and other runners (`bun`,
  `bunx`, `npm`, `npx`, `node` and similar) are denied, and git hooks point at an
  empty read-only directory, so code planted in the checkout never executes while
  a credential is present. CI tests the draft instead.
- **One exception: `scorer-unlock`** (Matthew, 2026-10-08). The repository's scorer-lock
  hook still runs in the job and blocks edits to existing tests and checks until an unlock
  is declared, which needs `node`. So the job allows exactly one extra command,
  `<runner temp>/claude-bin/scorer-unlock <path>... --reason "<why>"`. It runs
  `scorer-lock.mjs --unlock` from a read-only copy of the base branch's script, taken
  before Claude starts, so a slice that edits `scripts/` cannot change what it runs. Any
  other form (`--lock`, `--hook`, `--report`, a path starting with `-`, a missing reason,
  or a reason shorter than the scorer's 8-character minimum after trimming) exits 2
  without running anything. The scorer's git-ignored `.claude/scorer-unlock.json` record
  leaves the builder as data alongside the bundle, and the publish job posts every
  declared path and reason: in the body of a new draft, or as a comment on the existing
  PR for a nudge, whose body the job never rewrites. Each field is flattened to one line,
  capped and shown in a code span, so a reason cannot add mentions, links or HTML. The
  configuration job runs the wrapper against a stub, checks the reason minimum against
  the base branch's `UNLOCK_MIN_REASON_LENGTH`, and fails if the wrapper accepts any
  other form, if any other allowed command can reach `node`, or if the nudge path stops
  posting the reasons.
- The pinned action grants its own `scripts/git-push.sh` wrapper; it is denied
  explicitly, and a push would fail with the read-only token in any case.

Full Claude output and the Claude-authored report are off. Standing instructions
prohibit reading, printing or committing credentials.

## Evidence boundaries

Source configuration and fixture tests can establish the trigger gates,
no-credential exit, locked-path policy and workflow syntax. A real Claude trigger,
Max model access, draft creation, and automatic review routing remain
**NOT_MEASURED** until Matthew adds the secret and a real `@claude` run opens a
draft (no GitHub App is needed). Whether the bubblewrap gate passes on
`ubuntu-latest` is also measured only by that first real run. The Main Coordinator seat owns its routing/stall handling (formerly GDP's, with the #1767
ownership follow-up); this slice provides the entry point and instructions.

The repository's existing `required-check-audit` workflow is a post-merge audit
of deploy-branch commits. It requires an associated merged PR, so its merge audit
is **NOT_APPLICABLE** to an unmerged draft. Report the draft's actual required
checks separately; do not manufacture a successful audit or merge to obtain one.

## Upstream references

The action is pinned to `8ce9314fa9a404564fa7e954cd84f25bcba2b829`, the verified
commit behind `v1` on 2026-09-28. Its supported inputs are documented in the
[pinned action definition](https://github.com/anthropics/claude-code-action/blob/8ce9314fa9a404564fa7e954cd84f25bcba2b829/action.yml)
and [README](https://github.com/anthropics/claude-code-action/blob/8ce9314fa9a404564fa7e954cd84f25bcba2b829/README.md).
See Anthropic's [GitHub Actions setup](https://code.claude.com/docs/en/github-actions),
[model configuration](https://code.claude.com/docs/en/model-config), and
[tool permissions](https://code.claude.com/docs/en/permissions). Model access and
credential validity are measured only by the real configured run.
