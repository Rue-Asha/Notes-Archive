verified-at: d342601

# Verification: ci-test-overhaul

## Layer 1: `PORT=5300 VITEST_MAX_WORKERS=4 npm run proof:full` (exit 0)

```
npm notice run node scripts/fingerprint/check-slop.mjs && node scripts/fingerprint/check-drift.mjs && npm run check && npm run build && npm run test:unit
check-slop: 147 file(s) clean
check-drift: 25 file(s) match lock v2.0.0
 Test Files  71 passed (71)
      Tests  477 passed (477)
  374 passed (3.1m)   [playwright e2e]
```

Vitest: 71 files, 477 tests passed (unit + component projects). Playwright: 374 passed, 0 failed, 0 flaky (round 3, tip d342601). Slop and drift checks, svelte-check and build green. The `@nightly` test ran (`e2e/a11y-floor.test.ts` › "Scenario: No horizontal page scroll from 320 to 1920 @nightly" ✓).

## Layer 2: spec coverage

162 scenarios in 13 delta specs. Passing: 140 (unit 53, e2e 76, component 11). Gaps: 0. Manual: 22.

Lookup: each `Scenario: <title>` (or the name in the proof line) appears as passed in the proof:full output. The multi-name proof line (editor, "Editor surfaces keep every action after the restyle") lists 8 test names; all 8 appear as passed.

| Capability | scenarios | passing | manual | gaps |
|---|---|---|---|---|
| harness | 46 | 40 | 6 | 0 |
| design-system | 17 | 11 | 6 | 0 |
| notes | 17 | 17 | 0 | 0 |
| release | 17 | 11 | 6 | 0 |
| folders | 13 | 13 | 0 | 0 |
| shell | 12 | 10 | 2 | 0 |
| editor | 10 | 8 | 2 | 0 |
| home | 9 | 9 | 0 | 0 |
| media | 7 | 7 | 0 | 0 |
| link-preview | 6 | 6 | 0 | 0 |
| tags | 4 | 4 | 0 | 0 |
| motion | 3 | 3 | 0 | 0 |
| search | 1 | 1 | 0 | 0 |

### Gaps

None. "Bar fits 320 px" now names its test in the proof line and the test appears as passed.

### Manual rows (Gate 2 checklist)

| Scenario | proof | Evidence |
|---|---|---|
| Wireframes carry no colour | manual | visual judgement; only Rue can sign off gate 4 |
| Hi-fi mockups render every contract state | manual | visual judgement; fresh-context review and Rue's sign-off |
| Built screens match the signed-off hi-fi | manual | visual judgement at gate 7 |
| Icon belongs to the family and reads as Notes Archive | manual | visual judgement: fresh-context review and Rue's gate-5 sign-off |
| Home-screen shortcut shows the icon | manual | real hardware: Playwright has no home screen |
| WCAG 2.2 AA review passes | manual | expert review; contrast in context, semantics and reading order need jud |
| A level-3 heading reads as a ruled overline | manual | visual, gate 7 |
| Phone menus stay clear of the keyboard and the selection menu | manual | real hardware: Playwright has no soft keyboard or native selection menu |
| Tests without a reset are safe side by side | manual | one-off suite property: the run is recorded in U2's report and read at G |
| The component project stays under a minute | manual | timing; read from the proof output at Gate 2 |
| A replaced e2e file is deleted only after its replacement covers it | manual | cross-file evidence; Verify's scenario table and `coverage.md`, read at  |
| Journeys stay end to end | manual | suite structure; read from the proof:full list output at Gate 2 |
| Every scenario of the change names a passing test | manual | Verify's Layer 2 table in `verification.md` |
| Unit and component coverage per file | manual | measurement tool; run once at Gate 2 |
| CI is green on the change's PR | manual | runs on GitHub; the change's own PR shows the checks green |
| A red CI run has a downloadable trace | manual | runs on GitHub; read from the first red run after the change, otherwise  |
| PR e2e step is under 400 seconds | manual | post-merge measurement over 5 PRs; read-only `gh run view` timings |
| No ruleset needs changing | manual | read-only API call at Gate 2; `[]` on 2026-12-09 |
| Nightly ran green once | manual | runs on GitHub; `gh workflow run nightly.yml --ref main` after the merge |
| Runbook covers the tag path and the ports | manual | documentation; checked by reading the file at Gate 2 |
| Bar respects the safe-area insets | manual | Playwright cannot set `env(safe-area-inset-*)`; real hardware |
| Bar stays out of the soft keyboard | manual | real hardware: Playwright only emulates phones and has no soft keyboard |

No change in the manual rows since round 2. The "Bar fits 320 px" gap is closed.

## Diffstat vs origin/main

```
 207 files changed, 11698 insertions(+), 3328 deletions(-)
```

## Review

Fresh-context review, two rounds. No severe findings in either.

Round 1 (diff origin/main...flow/ci-test-overhaul), 16 findings, fixed in commits 79936b5 to 92b641b:
- Reduced-motion probes in motion.test.ts and pinned-reorder.test.ts strengthened (getAnimations, per-frame sampling), mutation-checked.
- "Bar fits 320 px" had no phone proof: now proved by the @nightly width sweep, and "Bar respects the safe-area insets" is a manual scenario (Playwright cannot set env(safe-area-inset-*)).
- @both restored on three properties-row tests. The tag guard cannot see helpers that branch on the DOM; recorded in ledger U2.
- test-routes: reset counts every table in SQL, dropped seed cases restored.
- Guards tightened with red samples: workflows (checkout blocks, cron 17 3 * * *, release --event push and release-tarball, no coverage in any workflow), fixed waits (timers/promises, sleep), size-matrix tag guard.
- Release spec says CI ports are PORT + workerIndex from 4600 and may pass 4602 after worker restarts.
- Ledger and coverage.md corrected (nightly matrix has the past-viewport scan; CommandPalette scroll lock recorded as an app change).
- data/ snapshot moved into a globalSetup.
- Rejected: CommandPalette.svelte html overflow:hidden without scrollbar-gutter shifts the page by the scrollbar width on classic-scrollbar desktops. App change, outside a CI-only change. Gate 2 note.

Round 2 (scoped to the fix commits), 5 findings, fixed in d342601:
- The motion probe log was wiped by each full-load open(): now drained and asserted before every open(), mutation-checked on a step that is not on the last page.
- Three guards tightened (size-matrix regex, checkout step blocks, testInfo.setTimeout allowed), each with a red sample.
- The nightly sweep includes the nav element's own box.
- Shell delta proof line for "Bar fits 320 px" names the test.

Open at Gate 2: scrollbar-gutter note above, the tag guard limit, the 22 manual rows, three axe exclusions on the long-note page (app defects, not fixed here), s10-candidates.md, and the scenario "Coverage recording survives a test that closes its page", which has no spec scenario.
