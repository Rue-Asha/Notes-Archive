## Why

The e2e suite (79 files, ~437 tests run in both the `phone` and the `desktop` project, `workers: 1`, one shared server
and database) is agent-written and was never reviewed. It dominates CI: the PR e2e step median on the homelab runner is
~1204 s (~518 s on ubuntu-24.04 pushes). There are no retries, no trace and no report artifact, and 13 `waitForTimeout`
plus 1 `networkidle` make it timing-dependent, so a red run cannot be told from a flake (the four `tickets-pointer` PRs
of 2026-12-09 went red under load while main stayed green). This is the Notes-Archive rollout of the Creative-Archive
pilot (PR #17 + #19); `scope.md` is the Gate 0 input and holds the full problem.

## What Changes

- **Check name (S1).** `ci.yml` job `ci` → `checks`, `gate.yml` job → `build-and-test`: the PR check becomes
  `checks / build-and-test`. File names, `release-tarball`, `security-baseline` and `release.yml` stay (its `check-tag`
  finds the push run by `--workflow ci.yml`, not by job name).
- **Diagnosis (S2, S3).** CI retries a failed test once with `trace: 'retain-on-failure'`; a test green on retry is
  flaky, not red. A red gate or nightly uploads `playwright-report/` and `test-results/`.
- **One server and database per worker (S4, S5).** `e2e/fixtures.ts` replaces `webServer`: port `PORT+workerIndex`,
  database `.e2e/<port>.db`, `NOTES_ARCHIVE_TEST`, `MOCKUP_PHOTOS_DIR`, `BODY_SIZE_LIMIT`, `PROTOCOL_HEADER` and
  `E2E_APP_DIR` per worker. 3 workers in CI, 2 locally. CI pins `PORT=4600`.
- **One project per test (S7).** Desktop by default, `@phone` phone only, `@both` both; the 65 `test.skip(project…)`
  lines go. A tag guard fails untagged phone-dependent tests. **BREAKING (suite):** device-independent tests stop
  running twice.
- **No fixed waits (S6).** Every `waitForTimeout`, `networkidle`, `setTimeout` sleep, `Date.now` and `performance.now` leaves `e2e/`; a
  guard keeps them out.
- **Tiers and nightly (S8, S9).** `@smoke` on the journeys and the tarball image test, `@nightly` on size matrices.
  PR and push skip `@nightly`; new `nightly.yml` (03:17, `homelab-check`, `PORT=4600`) runs everything.
- **Cuts (S10, S14).** Throw-away, CSS, geometry, motion-timing and screenshot e2e go (`redesign-shots`, `smoke`,
  `test-routes`, `fingerprint`, `chrome-cursor`, `layout`, `a11y-floor` sizes, `motion` timing, size/colour checks in
  kept files). `e2e/layout-smoke.test.ts` (overflow, `@both`) and `@axe-core/playwright` on core pages replace them.
  The phone timeouts in `folder-cover`, `folder-page`, `image-block` and `save-status` are fixed or retired.
- **Component tier and moves (S11, S12).** A Vitest `component` project (Chromium, `vitest-browser-svelte`,
  `@vitest/browser-playwright` in lockstep with vitest 5.1.0); behaviour that one component or one server module
  carries moves down a tier, an e2e file is deleted only after its replacement is green and coverage shows no loss.
  `npm run coverage`, `npm run coverage:e2e`, `scripts/coverage-diff.mjs` as evidence, not as a gate.
- **Specs follow tests (S13), docs (S15).** Every `proof:` line is kept or migrated; CSS/geometry-only scenarios are
  removed with a reason. `openspec/config.yaml` gains the `component` tier. New `docs/release.md`; `AGENTS.md`
  `## Harness` gains the pilot's e2e paragraph.

## Capabilities

### New Capabilities

- `release`: the CI workflow and its check name, the nightly workflow and the release runbook. Notes-Archive has no
  release or CI spec yet; the pilot keeps the same requirements in its `release` capability.

### Modified Capabilities

- `harness`: e2e projects and per-worker isolation, failure diagnosis, waits on conditions, tags and tiers,
  component tests, lowest-tier rule, coverage evidence, test-route scenarios moved to unit, harness declaration.
- `design-system`: redesign-shot scenarios removed (planning); fingerprint, chrome cursor, icons and the accessibility
  floor cut or moved to unit and layout smoke (U4).
- `motion`: timing and animation scenarios removed, behavioural ones kept (U4, plus ledger rows at the end).
- `editor`, `media`, `link-preview` (U5), `notes`, `search` (U6), `folders`, `home`, `tags` (U7), `shell` (U8):
  proof lines follow the tests their unit moves or cuts; written by that unit.

## Impact

- Test infrastructure: `playwright.config.ts`, new `e2e/fixtures.ts`, `e2e/helpers.ts`, every `e2e/*.test.ts`,
  `vite.config.ts` (`unit` + `component` projects, coverage), new guards under `scripts/`, component tests next to
  their components.
- CI: `ci.yml`, `gate.yml`, new `nightly.yml`, new `.github/actionlint.yaml`; `release.yml` untouched.
- Dev dependencies only: `vitest-browser-svelte`, `@vitest/browser-playwright`, `@vitest/coverage-v8`,
  `@axe-core/playwright`.
- Docs: new `docs/release.md`, `AGENTS.md`, `README.md`, `openspec/config.yaml` (done at planning).
- App code: none, unless a red behavioural test proves the app broken (S14 edge, test red first).
- No version bump and no tag: `release: none`, `ship: ask`.

## Non-Goals

- A ruleset for Notes-Archive (live GET 2026-12-09: `[]`) and the general rulesets follow-up; S16 does not apply here.
- The flow-skill chore in `~/.agents`, Rue-Asha.github.io, Homelab-Managment (runner port scheme), Design-System and
  the shared `ci` repo; gate and nightly stay local copies.
- From the pilot: splitting `build-and-test` into jobs, visual regression, mutation testing, upgrading
  Svelte/Vite/Vitest (component deps lockstep only), npm and browser caching, editing archived spec copies, narrowing
  PR runs to `@smoke`.
- App code changes beyond what a red behavioural test proves broken; fixing axe findings in the app (excluded per rule
  and selector, pilot P9).
- A version bump or release tag (S17 does not apply: `release: none`).
- The open dependabot PRs; they re-run on the new check after the merge.

## Appetite

1–2 weeks shared with the three other repo rollouts; this repo's part is ~4–5 build sessions in five waves.

## Done criteria

- [ ] The change's PR shows `checks / build-and-test`; `playwright.config.ts` has `retries: 1` in CI; `gate.yml`
      uploads `playwright-report/` and `test-results/` on failure.
- [ ] `rg 'waitForTimeout|networkidle|[^.]setTimeout|Date\.now|performance\.now' e2e` has no hits; every e2e file imports `test` from
      `./fixtures.ts`; no `test.skip(` on a project name is left; the tag guard is red on an untagged phone test
      (inline sample in `scripts/e2e-tags.test.ts`).
- [ ] `nightly.yml` has been dispatched once on main after the merge and is green.
- [ ] Local `npm run proof:full` and the PR CI run are green; `folder-cover`, `folder-page`, `image-block` and
      `save-status` pass on every project they still run in; `fingerprint.test.ts` is gone.
- [ ] `docs/release.md` names `checks / build-and-test`.
- [ ] `openspec validate ci-test-overhaul --strict` is clean, Verify reports 0 scenario gaps, and `coverage.md`
      shows before/after for every replaced e2e file.
- [ ] After merge, the PR e2e step median is ≤ 400 s over 5 PR runs on homelab, p90 of the run ≤ 20 min (manual,
      not measured while the other repos' PRs run).
