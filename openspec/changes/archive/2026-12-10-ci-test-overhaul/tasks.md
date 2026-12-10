<!--
Waves (max 3 builders): W1: 1 ∥ 2 ∥ 3 · W2: 4 ∥ 5 ∥ 6 · W3: 7 ∥ 8 ∥ 9 · W4: 10. Post-merge steps are not a unit
(design.md → Migration Plan and post-merge checklist).
Worktrees: `flow-unit start /home/Rue/Repos/RA-Echosystem/Notes-Archive ci-test-overhaul U<n>` off flow/ci-test-overhaul.
Ports: every local e2e run uses PORT = 5200 + 10·n (U1 5210 … U10 5300); a run takes PORT … PORT+1 (design.md → P10).
Every local proof:full runs as `flock ~/.cache/flow/proof-full.lock npm run proof:full` (four repos share the machine).
Run `npm run build` once in a fresh worktree before e2e (webServer is gone, the fixture serves `build/`).
Pilot files: `git -C /home/Rue/Repos/RA-Echosystem/Creative-Archive show origin/main:<path>`; copy and adapt, don't re-decide.
Delta files: only the unit naming `specs/<cap>/spec.md` in its files edits it; other capabilities go into its ledger.
After any delta edit: `openspec validate ci-test-overhaul --strict`. Proof lines name tests without their tags.
Never get a test green by loosening it; a removed scenario needs a reason in the ledger. An e2e file is deleted or
trimmed by a move only after its replacement is green and the coverage diff shows no loss (or each line is justified).
No app code unless a behavioural test proves the app broken, with that test red first (S14 edge).
No version bump, no tag, no `gh api` writes, no push. Commit each task on green proof, staging files by name.
-->

## 1. CI check name, report upload, nightly and runbook

> unit: depends=none · scope=S1,S3,S5,S9,S15 · files=.github/workflows/ci.yml, .github/workflows/gate.yml, .github/workflows/nightly.yml, .github/actionlint.yaml, scripts/workflows.test.ts, docs/release.md

- [x] 1.1 Write `scripts/workflows.test.ts` (pilot file, adapted): "Scenario: Workflow actions are pinned to commit SHAs", "Scenario: The check is named checks / build-and-test", "Scenario: Release still finds the push run", "Scenario: A failed run uploads the report and traces", "Scenario: A green run uploads no report", "Scenario: PR and push runs skip nightly tests", "Scenario: CI e2e ports stay clear of the other repos", "Scenario: Nightly runs every e2e test", "Scenario: A failed nightly uploads the report and traces", "Scenario: A red nightly opens nothing", "Scenario: Runbook names the new check"; watch them fail
- [x] 1.2 `ci.yml`: job `ci` → `checks` (workflow name `ci`, concurrency `ci-…`, `security-baseline` unchanged). `gate.yml`: job id and name `build-and-test`, `env: PORT: "4600"` with the pilot's runner comment, e2e step `npm run test:e2e -- --reporter=list,html --grep-invert @nightly`, then the pinned `actions/upload-artifact` with `if: failure()` for `playwright-report/` and `test-results/` (`if-no-files-found: ignore`) before the unchanged `release-tarball` upload. Keep the unpack step's `--strip-components=1`. `release.yml` is not touched (its lookup is `--workflow ci.yml`)
- [x] 1.3 New `nightly.yml` (pilot shape): cron `17 3 * * *` and `workflow_dispatch`, `contents: read`, job `nightly-e2e` on `["self-hosted","homelab-check"]`, `PORT: "4600"`, checkout without credentials, setup-node 22 without cache (pins from `gate.yml`), `npm ci`, `npx playwright install chromium`, `npm run build`, `npm run test:e2e -- --reporter=list,html`, report upload on failure. New `.github/actionlint.yaml` declaring the `homelab-check` label
- [x] 1.4 New `docs/release.md` per the `release` delta → Release runbook: release path (`check-tag` → `publish` → `bump`, 90-day expiry, rerun hint), check `checks / build-and-test`, the `main` ruleset JSON for the rulesets follow-up (deletion, non_fast_forward, required_status_checks strict with `checks / build-and-test` and the three `security-baseline / …` contexts, each `integration_id` 15368; "no ruleset exists today, applying it is a separate ⚠ change"), the runner/port note (`4173+index`, this repo `PORT=4600`, local units 5200+10·n) and the post-merge checklist from design.md. No `ci / ci` anywhere; `npm run proof` green

## 2. Per-worker isolation, projects and tags (contract)

> unit: depends=none · scope=S2,S4,S5,S7,S8,S10 · files=playwright.config.ts, e2e/fixtures.ts, e2e/helpers.ts, e2e/media-helpers.ts, e2e/a11y-seed.ts, e2e/harness.test.ts, e2e/*.test.ts (import, title tags, project skips, `ago` only), e2e/smoke.test.ts, e2e/redesign-shots.test.ts, e2e/test-routes.test.ts, scripts/e2e-server.ts, scripts/e2e-server.test.ts, scripts/e2e-config.test.ts, scripts/e2e-tags.test.ts, src/routes/__test/test-routes.test.ts, AGENTS.md, openspec/changes/ci-test-overhaul/ledger/U2.md

- [x] 2.1 Write "Scenario: CI retries a failing e2e test once", "Scenario: Local e2e runs do not retry", "Scenario: A test that passes on retry is flaky, not red" and "Scenario: CI runs three workers, local runs two" (`scripts/e2e-config.test.ts`, pilot); then `retries` (CI 1, local 0), `trace: 'retain-on-failure'`, `workers` (CI 3, local 2) in `playwright.config.ts`
- [x] 2.2 Write "Scenario: A replacement worker starts on its own port", "Scenario: A stale worker database is removed", "Scenario: Tests wait until the worker's server answers", "Scenario: A taken port is refused" and "Scenario: The worker server gets the test environment" (`scripts/e2e-server.test.ts`); then `scripts/e2e-server.ts` (pilot, env per design.md → Contracts → Worker fixture)
- [x] 2.3 Write "Scenario: Every e2e file uses the worker fixture" (`scripts/e2e-config.test.ts`), "Scenario: Each worker gets its own server and database" and "Scenario: A reset only empties its own worker's database" (`e2e/harness.test.ts`); then `e2e/fixtures.ts` (incl. the `E2E_COVERAGE` hook), remove `webServer`, swap every e2e file's `test` import to `./fixtures.ts`; add `ago()` and `stays()` to `e2e/helpers.ts` and replace the seven local `ago` definitions (tag-page, sort-picker, folders-page, folder-page, folder-body, cards, palette-results' inline `Date.now`)
- [x] 2.4 Write the routing and static-rule scenarios in `scripts/e2e-tags.test.ts` (pilot, phone-dependent pattern per design.md → N4): "Untagged tests run on desktop only", "Phone tests run on the phone only", "Tests tagged both run in both projects", "A phone-dependent test without a tag fails the guard", "A test tagged phone and both fails the guard", "No test skips by project", "A test tagged smoke and nightly fails the guard", "A size matrix without nightly fails the guard", "Critical journeys are tagged smoke" (each failure rule with an inline sample); then the project `grep`/`grepInvert`
- [x] 2.5 Tag the suite (N4, N5): the 65 project skips become `@phone` or go, branching tests get `@both` (or one tag when only one branch proves the scenario), own-viewport tests follow their viewport, `@nightly` on every flagged size matrix, `@smoke` on the journey and "Scenario: Paste an image into a note". Report [phone]/[desktop] counts before and after
- [x] 2.6 Delete `e2e/smoke.test.ts`, `e2e/redesign-shots.test.ts` and `e2e/test-routes.test.ts`; move "Scenario: App is hydrated before tests interact" into `e2e/harness.test.ts`; in `src/routes/__test/test-routes.test.ts` rename and tighten the reset and seed cases to "Scenario: Reset empties the archive" and "Scenario: Seed returns the ids of what it inserted" per their THEN clauses; rows into `ledger/U2.md`
- [x] 2.7 Parallel check: the files that never call `reset()` and then the whole suite with `--workers=3 --repeat-each=3` green, fix coupling in the tests (own seed); measure the e2e wall time at workers 1, 2, 3 (evidence for "Tests without a reset are safe side by side"). Note how the four S14 files behave (N8)
- [x] 2.8 `AGENTS.md` `## Harness` e2e paragraph: tags and default project, per-worker fixture and ports, worker counts, CI retries and traces, `ago`/`stays` (the tier, component and coverage sentences follow in U10); `PORT=5220` `proof:full` green under the flock

## 3. Spike: component tier, coverage tooling

> unit: depends=none · scope=S11,S12 · files=vite.config.ts, package.json, package-lock.json, .gitignore, src/lib/testing/component.ts, src/lib/testing/Probe.svelte, src/lib/testing/probe.component.test.ts, scripts/component-tier.test.ts, scripts/coverage-diff.mjs, scripts/e2e-coverage.mjs, scripts/coverage.test.ts, openspec/changes/ci-test-overhaul/design.md

- [x] 3.1 Spike: `vitest-browser-svelte` and `@vitest/browser-playwright` at vitest's exact locked version (5.1.0 today), `test.projects` `unit` (today's includes minus `*.component.test.ts`) and `component` (Chromium, `setupFiles: src/lib/testing/component.ts`, the pilot's 60 s test timeout); write "Scenario: Component packages move in lockstep with vitest" (`scripts/component-tier.test.ts`); record versions, config and run time in design.md → S11 spike result
- [x] 3.2 Write "Scenario: Component tests run in Chromium in proof", "Scenario: A component that imports app modules renders with mocks" and "Scenario: A Svelte transition completes in a component test" against a test-only `Probe.svelte`; then `src/lib/testing/component.ts` (pilot). Only if 3.1 fails: P12 fallback, harness delta's "Component tests" rewritten, `openspec validate ci-test-overhaul --strict`
- [x] 3.3 Write "Scenario: The release build carries no sourcemaps", "Scenario: Coverage is not a CI gate", "Scenario: Raw Chromium coverage maps to source files", "Scenario: Coverage diff names lines lost by a replacement" and "Scenario: Coverage baselines do not depend on the checkout path" (`scripts/coverage.test.ts`, fixtures generated in the test); then `npm run coverage` (`@vitest/coverage-v8`), `scripts/e2e-coverage.mjs` (`npm run coverage:e2e`) and `scripts/coverage-diff.mjs` per Contracts; check the converter on one throwaway recording (not committed); the full `coverage:e2e` run needs U2's fixture and first runs in wave 2
- [x] 3.4 Add `@axe-core/playwright` (dev) for U4; `.gitignore`: `coverage/`, `coverage-e2e/`, `.vitest/`, the measurement build dir; `npm run proof` green, report the component project's duration

## 4. Cut CSS, geometry and motion e2e; layout smoke and axe

> unit: depends=2,3 · scope=S6,S10,S11,S12,S13,S14 · files=e2e/fingerprint.test.ts, e2e/chrome-cursor.test.ts, e2e/layout.test.ts, e2e/a11y-floor.test.ts, e2e/icons.test.ts, e2e/motion.test.ts, e2e/layout-smoke.test.ts, scripts/icons.test.ts, openspec/changes/ci-test-overhaul/specs/design-system/spec.md, openspec/changes/ci-test-overhaul/specs/motion/spec.md, openspec/changes/ci-test-overhaul/ledger/U4.md

- [x] 4.1 Baseline `npm run coverage:e2e -- <file>` for the six files (JSON outside the repo); list every test with its scenario and decide keep / move / remove per design.md → Test disposition
- [x] 4.2 Write "Scenario: Core pages do not scroll sideways" (`@both`), "Scenario: Core pages have no serious accessibility violations" (axe, exclusions per P9, each listed in the report) and "Scenario: App pages load nothing from other origins" (request check, fonts from the app answer 200) in `e2e/layout-smoke.test.ts`; "Scenario: Icon files are served", "Scenario: Manifest references existing icons", "Scenario: Head carries the icon links" as unit tests in `scripts/icons.test.ts`
- [x] 4.3 Remove the three `waitForTimeout` in `a11y-floor` and the `networkidle` in `fingerprint` with the file's fate; delete `fingerprint`, `chrome-cursor`, `layout`, `icons`; trim `a11y-floor` (320–1920 matrix stays `@nightly`) and `motion` to behaviour; coverage diff per file, every lost line justified in `ledger/U4.md` → Coverage
- [x] 4.4 Deltas `specs/design-system/spec.md` (extend the planning delta; "Chrome cursor" REMOVED with reason and migration) and `specs/motion/spec.md`; other capabilities into `ledger/U4.md`; `openspec validate ci-test-overhaul --strict`; `PORT=5240` `proof:full` green under the flock

## 5. Editor, media and link-preview

> unit: depends=2,3 · scope=S6,S10,S11,S12,S13,S14 · files=e2e/block-menu.test.ts, e2e/blocks-slash.test.ts, e2e/bubble-link.test.ts, e2e/bubble.test.ts, e2e/callout.test.ts, e2e/code-block.test.ts, e2e/editor-surfaces.test.ts, e2e/handle.test.ts, e2e/slash-all.test.ts, e2e/slash-phone.test.ts, e2e/slash.test.ts, e2e/spellcheck.test.ts, e2e/table.test.ts, e2e/task-list.test.ts, e2e/toggle.test.ts, e2e/file-card.test.ts, e2e/image-block.test.ts, e2e/image-insert.test.ts, e2e/link-preview.test.ts, e2e/link-preview-fallback.test.ts, new src/lib/editor/**/*.component.test.ts and src/lib/**/*.test.ts next to the code they cover, openspec/changes/ci-test-overhaul/specs/editor/spec.md, openspec/changes/ci-test-overhaul/specs/media/spec.md, openspec/changes/ci-test-overhaul/specs/link-preview/spec.md, openspec/changes/ci-test-overhaul/ledger/U5.md

- [x] 5.1 Replace the `waitForTimeout` in `bubble` with an auto-waiting assertion or `stays()`, and the two `setTimeout` sleeps in `image-block`'s route handler ("Upload shows a placeholder and a failure removes it") with a held route the test releases; remove "Floating editor menus are solid" (CSS); ledger the motion-timing parts of `slash-phone`
- [x] 5.2 S14 `image-block`: run it with `--repeat-each=5` on every project it still runs in; fix the waits behind the timeout (16 MB uploads get `test.slow()` as in the pilot), retire timing-only checks; same check for the other 19 files once
- [x] 5.3 Moves (N7, stoppable): baseline `coverage:e2e`, then file card and link-preview card states → component tests named after their scenarios; coverage diff; trim the e2e files; `ledger/U5.md` → Coverage
- [x] 5.4 Deltas `specs/editor`, `specs/media`, `specs/link-preview`; motion and search rows into `ledger/U5.md`; `openspec validate ci-test-overhaul --strict`; `PORT=5250` `proof:full` green under the flock

## 6. Notes

> unit: depends=2,3 · scope=S6,S10,S11,S12,S13,S14 · files=e2e/autosave-errors.test.ts, e2e/autosave.test.ts, e2e/capture.test.ts, e2e/discard.test.ts, e2e/home-pinned.test.ts, e2e/note-delete.test.ts, e2e/note-icon.test.ts, e2e/note-page.test.ts, e2e/note-title.test.ts, e2e/properties-pin.test.ts, e2e/save-status.test.ts, e2e/note-switch.test.ts, e2e/cards.test.ts, e2e/card-menu.test.ts, e2e/tag-input.test.ts, e2e/journey.test.ts, src/lib/notes/NoteCard.component.test.ts, src/lib/notes/SaveStatus.component.test.ts, new src/lib/notes/**/*.test.ts, openspec/changes/ci-test-overhaul/specs/notes/spec.md, openspec/changes/ci-test-overhaul/ledger/U6.md

- [x] 6.1 Replace the `waitForTimeout` in `autosave-errors` and both in `save-status` with response waits, `expect.poll` or `stays()`
- [x] 6.2 S14 `save-status`: `--repeat-each=5` on every project it still runs in, fix or retire per N8; same check for the other 15 files once
- [x] 6.3 Remove the `cards` geometry tests ("Long tags never run into the time", "Regression: One long unbreakable tag stays inside the card and keeps the time"), reason in the ledger
- [x] 6.4 Moves (N7, stoppable): baseline `coverage:e2e`; `NoteCard` (parts, first tag +n, Empty note, Untitled) and `SaveStatus` states → component tests named after their scenarios; coverage diff; trim or delete `cards`/`save-status`; `ledger/U6.md` → Coverage
- [x] 6.5 Delta `specs/notes`; editor, folders and tags rows into `ledger/U6.md`; `openspec validate ci-test-overhaul --strict`; `PORT=5260` `proof:full` green under the flock

## 7. Folders, home and tags

> unit: depends=2,3 · scope=S6,S10,S11,S12,S13,S14 · files=e2e/drill-down.test.ts, e2e/folder-actions.test.ts, e2e/folder-body.test.ts, e2e/folder-cover.test.ts, e2e/folder-create.test.ts, e2e/folder-delete.test.ts, e2e/folder-header.test.ts, e2e/folder-page.test.ts, e2e/folder-rename-move.test.ts, e2e/move-note.test.ts, e2e/home-desk.test.ts, e2e/pinned-reorder.test.ts, e2e/tag-page.test.ts, src/lib/folders/CoverControl.component.test.ts, new src/lib/{folders,home}/**/*.test.ts, openspec/changes/ci-test-overhaul/specs/folders/spec.md, openspec/changes/ci-test-overhaul/specs/home/spec.md, openspec/changes/ci-test-overhaul/specs/tags/spec.md, openspec/changes/ci-test-overhaul/ledger/U7.md

- [x] 7.1 `pinned-reorder`: replace the `waitForTimeout`; cut the `performance.now` motion probe test ("one run proves the probe sees motion"), reason in the ledger
- [x] 7.2 S14 `folder-cover` and `folder-page`: `--repeat-each=5` on every project each still runs in, fix or retire per N8; same check for the other 11 files once
- [x] 7.3 `home-desk` width loop and `tag-page` own-viewport tests: keep behaviour (`@nightly` if still a matrix), remove geometry-only checks
- [x] 7.4 Moves (N7, stoppable): `CoverControl` refusal states → component test where it pays; coverage diff; `ledger/U7.md` → Coverage
- [x] 7.5 Deltas `specs/folders`, `specs/home`, `specs/tags`; `openspec validate ci-test-overhaul --strict`; `PORT=5270` `proof:full` green under the flock

## 8. Shell

> unit: depends=2,3 · scope=S6,S10,S11,S12,S13 · files=e2e/bottom-bar.test.ts, e2e/dialogs.test.ts, e2e/folders-page.test.ts, e2e/sidebar-collapse.test.ts, e2e/sort-picker.test.ts, e2e/tags-section.test.ts, e2e/toasts.test.ts, e2e/tree-edges.test.ts, e2e/tree-focus.test.ts, e2e/tree-keyboard.test.ts, e2e/tree.test.ts, e2e/sidebar.test.ts, e2e/shortcuts.test.ts, src/lib/shell/Toast.component.test.ts, src/lib/ui/Dialog.component.test.ts, new src/lib/shell/**/*.test.ts, openspec/changes/ci-test-overhaul/specs/shell/spec.md, openspec/changes/ci-test-overhaul/ledger/U8.md

- [x] 8.1 Replace both `waitForTimeout` in `sort-picker`; `toasts`: write "Scenario: Toast is a polite status for about four seconds" and "Scenario: Toast survives a redirect" at the lowest tier that carries them (component or `toast.ts` unit test with fake timers; the redirect stays e2e if it needs navigation), remove the `Date.now` timing, the `waitForTimeout` and the `setTimeout` sleep in "Toast survives a redirect" (held route released by the test)
- [x] 8.2 Remove "Bar fits 320 px with safe areas" and "The content keeps clear of the rail" (geometry; layout-smoke covers overflow), reasons in the ledger; check the 13 files once with `--repeat-each=3`
- [x] 8.3 Moves (N7, stoppable): `Dialog` focus trap and return → component test; coverage diff; `ledger/U8.md` → Coverage
- [x] 8.4 Delta `specs/shell`; editor and motion rows into `ledger/U8.md`; `openspec validate ci-test-overhaul --strict`; `PORT=5280` `proof:full` green under the flock

## 9. Search

> unit: depends=2,3 · scope=S6,S11,S12,S13 · files=e2e/palette.test.ts, e2e/palette-actions.test.ts, e2e/palette-editor.test.ts, e2e/palette-results.test.ts, e2e/palette-states.test.ts, e2e/search-page.test.ts, e2e/search-states.test.ts, e2e/note-menu-search.test.ts, src/lib/search/CommandPalette.component.test.ts, new src/lib/search/**/*.test.ts, openspec/changes/ci-test-overhaul/specs/search/spec.md, openspec/changes/ci-test-overhaul/ledger/U9.md

- [x] 9.1 `palette-results` "Regression: See all results runs while the answer is pending": the `setTimeout` sleep in the route becomes a held route the test releases. `search-states`: replace both `waitForTimeout` and the `performance.now` race with response-ordered waits (`page.route` holding a response, `expect.poll`), or move the race to a `CommandPalette` component test with a mocked fetch; same behaviour, no timing
- [x] 9.2 Moves (N7, stoppable): `palette-states` empty/error/loading states → component test where it pays; coverage diff; `ledger/U9.md` → Coverage; check the 8 files once with `--repeat-each=3`
- [x] 9.3 Delta `specs/search`; `openspec validate ci-test-overhaul --strict`; `PORT=5290` `proof:full` green under the flock

## 10. Guards, remaining deltas, coverage report and docs

> unit: depends=1,2,3,4,5,6,7,8,9 · scope=S6,S10,S12,S13,S15 · files=scripts/e2e-config.test.ts, scripts/claude-md.test.ts, openspec/changes/ci-test-overhaul/specs/*/spec.md (ledger rows only), openspec/changes/ci-test-overhaul/coverage.md, AGENTS.md, README.md, e2e/a11y-floor.test.ts, e2e/fixtures.ts, playwright.config.ts, graphify-out/

- [x] 10.1 Write "Scenario: No fixed waits in e2e" (incl. `setTimeout` sleeps; `test.setTimeout` allowed), "Scenario: No wall-clock timing in e2e" and "Scenario: Throw-away tests are gone" (`scripts/e2e-config.test.ts`); they pass on the merged tree (any hit is fixed in the test that has it)
- [x] 10.2 Fold every cross-capability ledger row (`ledger/U2.md`, `U4.md` … `U9.md`) into its capability's delta; check every named test exists with that name; `rg -n 'proof:' openspec/specs` has no line whose test is gone without a delta; `openspec validate ci-test-overhaul --strict`
- [x] 10.3 `coverage.md`: one row per replaced or trimmed e2e file from the ledgers (e2e lines covered, lost, verdict; server tier by scenario mapping), the table Verify copies into `verification.md`
- [x] 10.4 Write "Scenario: The harness paragraph describes the new suite" (`scripts/claude-md.test.ts`); `AGENTS.md` `## Harness`: the `@smoke`/`@nightly` tiers and `nightly.yml`, the `component` project, the coverage commands, no `workers: 1`; `README.md`: checks text (per-worker `.e2e/<port>.db`, tags), coverage commands (not in CI), link to `docs/release.md`
- [x] 10.5 `graphify update .`; `PORT=5300` `proof:full` green under the flock
- [x] 10.6 Run before 10.5. Decided by Rue on 2026-12-10: the nightly width matrix in `e2e/a11y-floor.test.ts` (320–1920 px) gets the past-viewport overflow scan that `e2e/layout-smoke.test.ts` uses, because `.shell` has `overflow: clip` and `scrollWidth` alone cannot see the overflow. Red first: inject a box wider than the viewport and watch the matrix go red, then revert. A real app overflow it finds goes to `needs-human` and is not fixed in this unit
- [x] 10.7 Run before 10.5. Found by U4: the `E2E_COVERAGE` hook in `e2e/fixtures.ts` throws `coverage.stopJSCoverage: Target page, context or browser has been closed` for a test that closes its own page (`discard.test.ts` "closing the tab discards an empty new note"), so `npm run coverage:e2e` exits 1. Fix the hook so that run exits 0 on the merged tree, with a scenario that goes red first; refresh the stale "a11y-floor's tab walk: 12 s → 40 s" comment in `playwright.config.ts`, because that test was cut in U4
