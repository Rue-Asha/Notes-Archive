# release Specification

## Purpose
TBD - created by archiving change ci-test-overhaul. Update Purpose after archive.
## Requirements
### Requirement: CI workflow
`.github/workflows/ci.yml` (workflow `ci`) SHALL run on pull requests and pushes to `main` with `contents: read` and
call `.github/workflows/gate.yml` from its job `checks`; the gate's job `build-and-test` SHALL be the check
`checks / build-and-test`. It SHALL run on `["self-hosted","homelab-check"]` for pull requests and on `ubuntu-24.04`
for pushes to `main`; a newer run for the same pull request SHALL cancel the one still running (concurrency group
`ci-…`) and push runs SHALL NOT be cancelled. The gate SHALL set `PORT=4600`, run `npm ci`, install Playwright Chromium,
run `npm run check`, `npm run package`, `npm run test:unit`, verify the tarball's sha256, run every e2e test except
`@nightly` against the unpacked tarball (`E2E_APP_DIR`) with the `list` and `html` reporters, upload
`playwright-report/` and `test-results/` only when a step failed, and upload tarball and checksum as the
`release-tarball` artifact. The file names `ci.yml`, `gate.yml`, `release.yml`, the `security-baseline` job and the
artifact name `release-tarball` SHALL stay, so `release.yml`'s `check-tag` finds the push run by `--workflow ci.yml`
unchanged. Every `uses:` SHALL be pinned to a full commit SHA with the version in a comment, `actions/checkout` SHALL
use `persist-credentials: false`, and no dependency cache SHALL be used.

#### Scenario: Workflow actions are pinned to commit SHAs
- **WHEN** every workflow file under `.github/workflows/` is read
- **THEN** the files are `ci.yml`, `gate.yml`, `nightly.yml` and `release.yml`, each `uses:` of a remote action or workflow ends in `@<40 hex chars> # v…`, each `actions/checkout` step sets `persist-credentials: false`, and no step uses a `cache:` input
- **proof:** unit

#### Scenario: The check is named checks / build-and-test
- **WHEN** `ci.yml` and `gate.yml` are read
- **THEN** `ci.yml` is named `ci` and its job `checks` calls `./.github/workflows/gate.yml`, the gate's only job has id and name `build-and-test`, the `security-baseline` job is unchanged, and no job is named `ci` any more
- **proof:** unit

#### Scenario: Release still finds the push run
- **WHEN** `ci.yml`, `gate.yml` and `release.yml` are read
- **THEN** the concurrency group still starts with `ci-`, the gate's `release-tarball` upload step has no `if:` condition, and `release.yml`'s `check-tag` still looks the run up with `--workflow ci.yml --event push` and `publish` downloads `release-tarball`
- **proof:** unit

#### Scenario: A failed run uploads the report and traces
- **WHEN** `gate.yml` is read
- **THEN** the e2e step asks Playwright for the `list` and `html` reporters, and after it a pinned `actions/upload-artifact` step with `if: failure()` uploads `playwright-report/` and `test-results/`
- **proof:** unit

#### Scenario: A green run uploads no report
- **WHEN** `gate.yml` is read
- **THEN** the report upload step's only condition is `failure()`, so a green run skips it, and no other step uploads `playwright-report/` or `test-results/`
- **proof:** unit

#### Scenario: PR and push runs skip nightly tests
- **WHEN** `gate.yml` is read
- **THEN** its e2e step runs the suite with `--grep-invert @nightly` and no other filter
- **proof:** unit

#### Scenario: CI e2e ports stay clear of the other repos
- **WHEN** `gate.yml` and `nightly.yml` are read
- **THEN** both set `PORT` to `4600`, so the workers take `PORT + workerIndex` from 4600 (4600–4602 while no worker is replaced; a worker replaced after a failure or a retry takes the next index, so a red run can reach 4603 and beyond), outside the runner instances' `4173+index` range and the other repos' 4400/4500/4700/4800 blocks
- **proof:** unit

#### Scenario: CI is green on the change's PR
- **WHEN** the change's pull request is opened on GitHub
- **THEN** the `checks / build-and-test` check and the `security-baseline` jobs pass and a `release-tarball` artifact is uploaded
- **proof:** manual (runs on GitHub; the change's own PR shows the checks green)

#### Scenario: A red CI run has a downloadable trace
- **WHEN** a CI run of this repo goes red in the e2e step
- **THEN** its run page offers the `playwright-report` artifact, and the trace of the failed test opens in the Playwright trace viewer
- **proof:** manual (runs on GitHub; read from the first red run after the change, otherwise from the workflow at Gate 2)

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
`permissions: contents: read`, on `["self-hosted","homelab-check"]` with `PORT=4600`, in one job `nightly-e2e` that
builds the app and runs every e2e test including `@nightly` with the `list` and `html` reporters, and uploads
`playwright-report/` and `test-results/` when it fails. Its actions SHALL be pinned like the other workflows, with
`persist-credentials: false` and no cache. A red nightly SHALL only show in the Actions tab: it opens no pull request or
issue and blocks no PR.

#### Scenario: Nightly runs every e2e test
- **WHEN** `nightly.yml` is read
- **THEN** it triggers on `schedule` with `17 3 * * *` and on `workflow_dispatch`, its one job `nightly-e2e` runs on `self-hosted` and `homelab-check`, and its e2e step has no `--grep` or `--grep-invert`
- **proof:** unit

#### Scenario: A failed nightly uploads the report and traces
- **WHEN** `nightly.yml` is read
- **THEN** after the e2e step a pinned `actions/upload-artifact` step with `if: failure()` uploads `playwright-report/` and `test-results/`
- **proof:** unit

#### Scenario: A red nightly opens nothing
- **WHEN** `nightly.yml` is read
- **THEN** its only permission is `contents: read` and no step calls `gh` or an action that opens a pull request or issue
- **proof:** unit

#### Scenario: Nightly ran green once
- **WHEN** `nightly.yml` is dispatched on `main` after the merge
- **THEN** the run finishes green and its e2e step lists the `@nightly` tests as passed
- **proof:** manual (runs on GitHub; `gh workflow run nightly.yml --ref main` after the merge, post-merge checklist)

### Requirement: Release runbook
`docs/release.md` SHALL describe the release path (bump `version` in the change, merge, the push run of `ci.yml`
uploads `release-tarball`, tag `v<version>` on the merge commit, `release.yml` `check-tag` → `publish` → `bump`,
artifact expiry after 90 days), name the PR check `checks / build-and-test`, give the `main` ruleset JSON for the
rulesets follow-up (required contexts `checks / build-and-test` and `security-baseline / {workflow-lint,secret-scan,
dependency-review}`, each with `integration_id` 15368; no ruleset exists today), explain the runner and port note (runner
instances share one network namespace with `PORT=4173+index`; this repo pins `PORT=4600` in CI) and hold the
post-merge checklist of this change. `README.md` SHALL link to it.

#### Scenario: Runbook names the new check
- **WHEN** `docs/release.md` is read
- **THEN** its ruleset JSON requires the context `checks / build-and-test` with `integration_id` 15368, its text names `checks / build-and-test`, and `ci / ci` appears nowhere
- **proof:** unit

#### Scenario: Runbook covers the tag path and the ports
- **WHEN** `docs/release.md` is read
- **THEN** it describes `check-tag`, `publish` and `bump`, the 90-day artifact expiry, `PORT=4600` and the `4173+index` runner ports, and the post-merge checklist (nightly dispatch, 5-PR measurement)
- **proof:** manual (documentation; checked by reading the file at Gate 2)

