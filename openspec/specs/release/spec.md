# release Specification

## Purpose
TBD - created by archiving change ci-test-overhaul. Update Purpose after archive.
## Requirements
### Requirement: CI workflow
`.github/workflows/ci.yml` (workflow `ci`) SHALL run on `pull_request` targeting `main` only and never on `push`, with `contents: read`, and call `.github/workflows/gate.yml` from its job `checks`; the gate's job `build-and-test` SHALL be the check `checks / build-and-test`. A job `pick` SHALL call the runner picker (`Rue-Asha/ci` `picker.yml`, pinned by SHA) and `checks` SHALL declare `needs: pick` and `if: ${{ !cancelled() }}` and pass `runner: ${{ needs.pick.outputs.runner || '"ubuntu-24.04"' }}` to the gate, so a failed pick still runs the checks on `ubuntu-24.04`; the `security-baseline` call SHALL NOT depend on the pick and always runs on GitHub-hosted. The concurrency group SHALL be `ci-${{ github.event.pull_request.number }}` with `cancel-in-progress: true`: a newer run for the same pull request SHALL cancel the one still running, and runs for different pull requests SHALL NOT cancel each other. The gate SHALL set `PORT=4600`, run `npm ci`, install Playwright Chromium, run `npm run check`, `npm run package`, `npm run test:unit`, verify the tarball's sha256, run every e2e test except `@nightly` against the unpacked tarball (`E2E_APP_DIR`, unpacked with `--strip-components=1`) with the `list` and `html` reporters, and upload `playwright-report/` and `test-results/` only when a step failed. It SHALL NOT upload the tarball: `release.yml` builds its own. The file names `ci.yml`, `gate.yml`, `release.yml` and the `security-baseline` job SHALL stay. Every `uses:` SHALL be pinned to a full commit SHA with the version in a comment, `actions/checkout` SHALL use `persist-credentials: false`, and no dependency cache SHALL be used. The fleet requirements `Callers use the pick result for checks and never for releases` in Homelab-Managment's `runner-picker` and `No CI workflow runs on push to main` and `The gate still tests the packaged tarball and uploads nothing for releases` in Homelab-Managment's change `ci-overhaul` (`ci-fleet`) hold the shared text.

#### Scenario: Workflow actions are pinned to commit SHAs
- **WHEN** every workflow file under `.github/workflows/` is read
- **THEN** the files are `ci.yml`, `gate.yml`, `nightly.yml` and `release.yml`, each `uses:` of a remote action or workflow ends in `@<40 hex chars> # v…`, each `actions/checkout` step sets `persist-credentials: false`, and no step uses a `cache:` input
- **proof:** unit

#### Scenario: The check is named checks / build-and-test
- **WHEN** `ci.yml` and `gate.yml` are read
- **THEN** `ci.yml` is named `ci` and its jobs are exactly `pick`, `checks` and `security-baseline`, `checks` calls `./.github/workflows/gate.yml`, the gate's only job has id and name `build-and-test`, `security-baseline` is pinned to the picker's `ci` SHA, and no job is named `ci` any more
- **proof:** unit

#### Scenario: Check jobs wait for the pick
- **WHEN** `ci.yml` and `release.yml` are read
- **THEN** `pick` calls the pinned `picker.yml` with the `RUNNER_PICKER_APP_ID` and `RUNNER_PICKER_APP_KEY` secrets, `checks` declares `needs: pick`, `if: ${{ !cancelled() }}` and takes its runner from `needs.pick.outputs.runner || '"ubuntu-24.04"'`, the `security-baseline` call has no `needs`, `if` or `runner`, and `release.yml` has no `pick` job and no `needs.pick`, and the `pick` job of `ci.yml` grants itself `contents: read` and `actions: read`, which the picker's own job requests
- **proof:** unit

#### Scenario: A pick job that fails still runs the checks
- **WHEN** `ci.yml` is read
- **THEN** `checks` runs under `!cancelled()` rather than `success()`, and its runner falls back to `"ubuntu-24.04"` when `pick` sets no output, so no fixed `homelab-check` label remains
- **proof:** unit; manual (a cancelled or failed pick on a live PR after rollout)

#### Scenario: CI triggers on pull requests only
- **WHEN** `ci.yml` is read
- **THEN** its `on:` has `pull_request` with `branches: [main]` and no `push`, and its concurrency group is `ci-${{ github.event.pull_request.number }}` with `cancel-in-progress: true`
- **proof:** unit

#### Scenario: The gate uploads no release tarball
- **WHEN** `gate.yml` is read
- **THEN** it runs `npm run package`, `sha256sum -c` and e2e with `E2E_APP_DIR`, and no step uploads an artifact named `release-tarball`
- **proof:** unit

#### Scenario: A failed run uploads the report and traces
- **WHEN** `gate.yml` is read
- **THEN** the e2e step asks Playwright for the `list` and `html` reporters, and after it a pinned `actions/upload-artifact` step with `if: failure()` uploads `playwright-report/` and `test-results/`
- **proof:** unit

#### Scenario: A green run uploads no report
- **WHEN** `gate.yml` is read
- **THEN** the report upload step's only condition is `failure()`, so a green run skips it, and no other step uploads `playwright-report/` or `test-results/`
- **proof:** unit

#### Scenario: PR runs skip nightly tests
- **WHEN** `gate.yml` is read
- **THEN** its e2e step runs the suite with `--grep-invert @nightly` and no other filter
- **proof:** unit

#### Scenario: CI e2e ports stay clear of the other repos
- **WHEN** `gate.yml` and `nightly.yml` are read
- **THEN** both set `PORT` to `4600`, so the workers take `PORT + workerIndex` from 4600 (4600–4602 while no worker is replaced; a worker replaced after a failure or a retry takes the next index, so a red run can reach 4603 and beyond), outside the runner instances' `4173+index` range and the other repos' 4400/4500/4700/4800 blocks
- **proof:** unit

#### Scenario: CI is green on the change's PR
- **WHEN** the change's pull request is opened on GitHub
- **THEN** the `checks / build-and-test` check and the `security-baseline` jobs pass and no `release-tarball` artifact is uploaded
- **proof:** manual (runs on GitHub; the change's own PR shows the checks green)

#### Scenario: A red CI run has a downloadable trace
- **WHEN** a CI run of this repo goes red in the e2e step
- **THEN** its run page offers the `playwright-report` artifact, and the trace of the failed test opens in the Playwright trace viewer
- **proof:** manual (runs on GitHub; read from the first red run after the change, otherwise from the workflow at Gate 2)

#### Scenario: Superseded PR run is cancelled
- **WHEN** a second commit is pushed to a pull request branch while its `ci` run is still running
- **THEN** the earlier run ends as cancelled and the new run starts, and a run of another pull request is not affected
- **proof:** unit ("Scenario: CI triggers on pull requests only" asserts the group and `cancel-in-progress: true`); manual (proven by pushing twice to a PR)

#### Scenario: PR e2e step is under 400 seconds
- **WHEN** the e2e step durations of 5 PR runs on the homelab runner after the merge are read, none of them overlapping another repo's PR run
- **THEN** their median is at most 400 s and the p90 of the whole run is at most 20 min
- **proof:** manual (post-merge measurement over 5 PRs; read-only `gh run view` timings)

#### Scenario: No ruleset needs changing
- **WHEN** `gh api repos/Rue-Asha/Notes-Archive/rulesets` is read
- **THEN** it returns an empty list, so no required check refers to `ci / ci`
- **proof:** manual (read-only API call at Gate 2; `[]` on 2026-12-09)

### Requirement: Nightly e2e workflow
`.github/workflows/nightly.yml` SHALL run on the cron `17 3 * * *` and on `workflow_dispatch` with
`permissions: contents: read`, with `PORT=4600`, in a job `pick` (the runner picker, pinned by SHA) and one job `nightly-e2e` that declares `needs: pick` and `if: ${{ !cancelled() }}` and runs on `${{ fromJSON(needs.pick.outputs.runner || '"ubuntu-24.04"') }}` without a container, that
builds the app and runs every e2e test including `@nightly` with the `list` and `html` reporters, and uploads
`playwright-report/` and `test-results/` when it fails. Its actions SHALL be pinned like the other workflows, with
`persist-credentials: false` and no cache. A red nightly SHALL only show in the Actions tab: it opens no pull request or
issue and blocks no PR.

#### Scenario: Nightly runs every e2e test
- **WHEN** `nightly.yml` is read
- **THEN** it triggers on `schedule` with `17 3 * * *` and on `workflow_dispatch`, its jobs are `pick` and `nightly-e2e`, and `nightly-e2e` runs on the pick result with the `ubuntu-24.04` fallback (no fixed `homelab-check` label), and its e2e step has no `--grep` or `--grep-invert`
- **proof:** unit

#### Scenario: A failed nightly uploads the report and traces
- **WHEN** `nightly.yml` is read
- **THEN** after the e2e step a pinned `actions/upload-artifact` step with `if: failure()` uploads `playwright-report/` and `test-results/`
- **proof:** unit

#### Scenario: A red nightly opens nothing
- **WHEN** `nightly.yml` is read
- **THEN** its workflow-level permission is `contents: read` only, the `pick` job adds `actions: read` for the picker, and  no step calls `gh` or an action that opens a pull request or issue
- **proof:** unit

#### Scenario: Nightly ran green once
- **WHEN** `nightly.yml` is dispatched on `main` after the merge
- **THEN** the run finishes green and its e2e step lists the `@nightly` tests as passed
- **proof:** manual (runs on GitHub; `gh workflow run nightly.yml --ref main` after the merge, post-merge checklist)

### Requirement: Release runbook
`docs/release.md` SHALL describe the release path (bump `version` in the change, merge, no `ci` run on the merge commit, tag `v<version>` on the merge commit, `release.yml` `check-tag` → `build` → `smoke` → `publish` → `bump`; no push run, no artifact expiry), name the PR check `checks / build-and-test`, give the `main` ruleset JSON for the rulesets follow-up (required contexts `checks / build-and-test` and `security-baseline / {workflow-lint,secret-scan,dependency-review}`, each with `integration_id` 15368; no ruleset exists today), explain the runner and port note (runner instances share one network namespace with `PORT=4173+index`; this repo pins `PORT=4600` in CI) and hold the post-merge checklist of the earlier `ci-test-overhaul` change. `README.md` SHALL link to it.

#### Scenario: Runbook names the new check
- **WHEN** `docs/release.md` is read
- **THEN** its ruleset JSON requires the context `checks / build-and-test` with `integration_id` 15368, its text names `checks / build-and-test`, `ci / ci` appears nowhere, it lists `check-tag`, `build`, `smoke`, `publish` and `bump` in that order, and neither it nor the README mentions a push run or artifact expiry
- **proof:** unit

#### Scenario: Runbook covers the tag path and the ports
- **WHEN** `docs/release.md` is read
- **THEN** it describes `check-tag`, `build`, `smoke`, `publish` and `bump`, `PORT=4600` and the `4173+index` runner ports, and the post-merge checklist (nightly dispatch, 5-PR measurement)
- **proof:** manual (documentation; checked by reading the file at Gate 2)

### Requirement: Releases are published only from matching tags
A GitHub Release SHALL be published only by `.github/workflows/release.yml`, only for a pushed tag `v<version>` equal to `package.json` `version` whose commit is an ancestor of `origin/main`, and only from a tarball that the same run built and smoke-tested. The job order SHALL be `check-tag`, `build`, `smoke`, `publish`, `bump`, all on `ubuntu-24.04` except the `bump` reusable call. `check-tag` SHALL run `scripts/release/check-tag.sh` and SHALL NOT look for a CI run; no job SHALL need `actions: read`. `publish` SHALL download `release-tarball` from the same run (never from another run), verify its checksum, and attach the tarball, its `.sha256` and a build-provenance attestation; there is no container image. Only `publish` SHALL hold `contents: write`, `id-token: write` and `attestations: write`. The `bump` job SHALL stay unchanged. The fleet requirements `check-tag gates the release on version and ancestry`, `The release run builds its own tarball on GitHub-hosted` and `publish ships the tarball from the same run` in Homelab-Managment's change `ci-overhaul` (`app-release`) hold the shared text.

#### Scenario: Matching tag publishes a release
- **WHEN** tag `v0.4.2` is pushed on a `main` commit and `package.json` `version` is `0.4.2`
- **THEN** a Release `v0.4.2` exists with `notes-archive-0.4.2.tgz` and `notes-archive-0.4.2.tgz.sha256` built by that run's `build` job, and the release run contains no gate job
- **AND** `gh attestation verify notes-archive-0.4.2.tgz --repo Rue-Asha/Notes-Archive` succeeds
- **proof:** manual (needs a real tag push to GitHub; the checksum on the release equals the run's `release-tarball`)

#### Scenario: A tag that doesn't match the version fails
- **WHEN** tag `v9.9.9` is pushed and `package.json` `version` is `0.4.2`
- **THEN** `check-tag.sh` exits non-zero naming both versions, and `build`, `smoke`, `publish` and `bump` do not run
- **proof:** unit ("Scenario: A tag that doesn't match the version fails" in `scripts/release.test.ts`)

#### Scenario: A tag on a feature branch fails
- **WHEN** the tag points at a commit that is not an ancestor of `origin/main`
- **THEN** `check-tag.sh` exits non-zero with `<tag> (<sha>) is not on origin/main` and nothing is built or published
- **proof:** unit ("Scenario: A tag on a feature branch fails" in `scripts/release.test.ts`)

#### Scenario: A matching tag on main passes
- **WHEN** the tag equals `v` + the version and the commit is on `origin/main`
- **THEN** `check-tag.sh` exits 0 and `build` starts
- **proof:** unit ("Scenario: A matching tag on main passes" in `scripts/release.test.ts`)

#### Scenario: Release builds its own tarball
- **WHEN** `release.yml` is read
- **THEN** job `build` needs `check-tag`, runs on `ubuntu-24.04`, runs `npm ci`, `npm run package` and `sha256sum -c`, has no `cache:` and uploads `release-tarball`; `publish` needs `build` and `smoke` and downloads `release-tarball` without `run-id`; the file has no `gh run list`, no `--workflow ci.yml`, no `run-id:` and no `actions: read`
- **proof:** unit ("Scenario: Release builds its own tarball" in `scripts/workflows.test.ts`)

#### Scenario: Release jobs run on GitHub-hosted only
- **WHEN** any job of `release.yml` is read
- **THEN** its `runs-on` is `ubuntu-24.04` (or it is the `bump` reusable call) and nothing references `needs.pick` or `homelab-check`
- **proof:** unit ("Scenario: Release jobs run on GitHub-hosted only" in `scripts/workflows.test.ts`)

#### Scenario: Every setup-node step disables the package-manager cache
- **WHEN** every workflow file under `.github/workflows/` is read, `release.yml` included
- **THEN** each `actions/setup-node` step sets `package-manager-cache: false`, so no build or smoke job restores or saves a cache that could poison the release
- **proof:** unit ("Scenario: Every setup-node step disables the package-manager cache" in `scripts/workflows.test.ts`)

#### Scenario: A release that downloads from another run fails the guard
- **WHEN** `release.yml` is changed so that `publish` downloads `release-tarball` with a `run-id:`, or the download of `release-tarball` is removed
- **THEN** the guard that checks `publish` reports it
- **proof:** unit ("Scenario: A release that downloads from another run fails the guard" in `scripts/workflows.test.ts`)

#### Scenario: A failed smoke publishes nothing
- **WHEN** the `smoke` job fails
- **THEN** `publish` and `bump` do not run and no release or bump PR appears
- **proof:** unit ("Scenario: Release builds its own tarball" asserts `publish` needs `build` and `smoke`); manual (GitHub `needs` semantics)

### Requirement: The tarball is smoke-tested before anything is published
`release.yml` SHALL have a job `smoke` (`needs: build`) on `ubuntu-24.04` that downloads `release-tarball` from the same run, verifies its checksum, unpacks it and runs `scripts/release/smoke.sh <unpacked dir>`. The script SHALL start `node build` in that directory with `PORT=3000`, `HOST=127.0.0.1` and `DATABASE_PATH` set to a file in a fresh temp directory (the server applies `migrations/` from the package root on start), require `GET http://127.0.0.1:3000/healthz` to answer 200 within 60 seconds, stop the server, and on failure exit non-zero after printing the server's log. The fleet requirement `The tarball is smoke-tested before anything is published` (`app-release`) holds the shared text.

#### Scenario: A booting tarball passes the smoke
- **WHEN** `smoke.sh` runs against an unpacked directory whose server answers `/healthz` with 200
- **THEN** it exits 0 and no server process is left running
- **proof:** unit ("Scenario: A booting tarball passes the smoke" in `scripts/release.test.ts`); manual (one local run against the real `npm run package` output on port 5610, recorded in the unit report)

#### Scenario: A server that never comes up fails the smoke
- **WHEN** the server exits early or never answers `/healthz` with 200
- **THEN** `smoke.sh` exits non-zero within the timeout and the output contains the server's log lines
- **proof:** unit ("Scenario: A server that never comes up fails the smoke" in `scripts/release.test.ts`)

#### Scenario: The smoke defaults to port 3000 and a 60 s timeout
- **WHEN** `smoke.sh` runs without `SMOKE_PORT` and `SMOKE_TIMEOUT`
- **THEN** it starts the server with `PORT=3000` and gives up on `/healthz` after 60 seconds (`SMOKE_PORT` and `SMOKE_TIMEOUT` override both, for tests)
- **proof:** unit ("Scenario: The smoke defaults to port 3000 and a 60 s timeout" in `scripts/release.test.ts`)

#### Scenario: The database path is always explicit
- **WHEN** `smoke.sh` starts the server
- **THEN** `DATABASE_PATH` points into a fresh temp directory
- **proof:** unit ("Scenario: The database path is always explicit" in `scripts/release.test.ts`)

### Requirement: Gate, nightly and release build pin the exact Node version
`gate.yml`, `nightly.yml` and the release `build` job SHALL run `actions/setup-node` (pinned by SHA) with the same exact `node-version: 22.24.0`, declare no `container:`, and keep `npx playwright install chromium` without `--with-deps`. The fleet requirement `App gate and nightly jobs pin the exact Node version` in Homelab-Managment's change `ci-overhaul` (`ci-fleet`) holds the shared text.

#### Scenario: The Node pin is exact and shared
- **WHEN** `gate.yml`, `nightly.yml` and `release.yml` are read
- **THEN** every `actions/setup-node` step is SHA-pinned and sets `node-version` to `22.24.0`, gate and nightly declare no `container:` and run `npx playwright install chromium` without `--with-deps`
- **proof:** unit

### Requirement: Dependabot proposes action updates monthly only
`.github/dependabot.yml` SHALL have exactly one `updates` entry, `package-ecosystem: github-actions`, `directory: /`, `schedule.interval: monthly`, and one group matching every update (`patterns: ["*"]`), and no `npm` entry; npm security fixes arrive through automated security updates. The fleet requirement `Dependabot proposes action updates monthly and npm security fixes only` in Homelab-Managment's change `ci-overhaul` (`ci-fleet`) holds the shared text.

#### Scenario: One grouped monthly actions entry
- **WHEN** `.github/dependabot.yml` is read
- **THEN** it has one `updates` entry for `github-actions`, `interval: monthly`, one group with `patterns: ["*"]`, and no `npm` entry
- **proof:** unit

### Requirement: Version 0.4.3
`package.json` and `package-lock.json` SHALL carry version `0.4.3`, the patch bump that ships the local `proof:full` change so `release.yml` can tag and publish it.

#### Scenario: Package and lockfile carry 0.4.3
- **WHEN** `package.json` and `package-lock.json` are read
- **THEN** `package.json` `version`, the lockfile's top-level `version` and `packages[""].version` are all `0.4.3`
- **proof:** unit ("Scenario: Package and lockfile carry 0.4.3" in `scripts/version.test.ts`)

