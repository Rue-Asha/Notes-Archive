## Context

79 e2e files (77 `*.test.ts` plus `helpers.ts`, `media-helpers.ts`, `a11y-seed.ts`), ~437 tests, each run under
`[phone]` and `[desktop]` on one worker against one `webServer` and one shared `.e2e/$PORT.db`; 65 `test.skip(project…)`
lines, 13 `waitForTimeout`, 1 `networkidle`, 4 `setTimeout` sleeps in `page.route` handlers (image-block 2, toasts 1,
palette-results 1), `Date.now` in toasts and in 7 local `ago()` seed helpers, `performance.now`
in search-states and pinned-reorder. 252 of 359 `proof:` lines in `openspec/specs` are `e2e`, almost all by
`Scenario:` title. PR e2e step median ~1204 s on `homelab-check`. Vitest is locked at 5.1.0, Playwright at 1.64.1,
Kit 3, Svelte 5.57. `release.yml`'s `check-tag` looks the push run up by `--workflow ci.yml --event push --commit`, not
by job or check name. No ruleset exists (`gh api repos/Rue-Asha/Notes-Archive/rulesets` → `[]`, 2026-12-09).
Harness: `ship: ask`, `release: none`.

This is a rollout of the Creative-Archive pilot. Pilot artifacts:
`git -C /home/Rue/Repos/RA-Echosystem/Creative-Archive show origin/main:<path>`, archive
`openspec/changes/archive/2026-12-09-ci-test-overhaul/`, plus PR #19's fixes (`test.slow()` on 17 MiB uploads, the
60 s component timeout, the CI `PORT` pin, `expect.poll` in a11y-floor, nightly report upload). Builders copy the pilot
files listed under Contracts and adapt them; they don't re-decide them.

## Goals / Non-Goals

**Goals:** S1–S15 and S18 of `scope.md` for this repo: a diagnosable red run, a check named `checks / build-and-test`,
one server and DB per worker, each test in one project unless tagged, no fixed waits, `@smoke`/`@nightly` tiers and a
nightly, CSS/geometry/motion e2e cut, a component tier with behaviour moved down where it pays, coverage evidence,
specs that point at the tests, and today's phone timeouts fixed or retired.

**Non-Goals:** see proposal → Non-Goals. S16 (ruleset swap) and S17 (bump, tag) do not apply to Notes-Archive.

## Decisions

Pilot decisions apply unchanged by reference (pilot design.md): **P2** one owner per delta file per wave, ledger for
the rest; **P3** `component` proof tier (done at planning in `openspec/config.yaml`); **P4** tags are title suffixes,
projects route by `grep`/`grepInvert`, proof lines name tests without tags; **P5** local `proof:full` runs everything,
only `gate.yml` filters; **P6** the gate and nightly pass `--reporter=list,html` themselves; **P7** worker-server helpers
are pure and unit-tested in `scripts/e2e-server.ts`; **P8** guards read the real suite (`--list --reporter=json`) and
take source strings for inline failure samples; **P9** axe findings are excluded per rule and selector with a one-line
reason, not fixed in app code; **P10** a run occupies `PORT … PORT+workers−1`, so units use `PORT = 5200 + 10·n`, and
every local `proof:full` takes `flock ~/.cache/flow/proof-full.lock`; **P11** if `homelab-check` chokes at 3 workers,
CI falls back to `workers: 2` (one config line plus the "CI runs three workers" scenario, by a fixer at Ship); **P12**
spike fallback (`svelte/server` node project) if the browser packages don't resolve.

Repo planning decisions:

- **N1 Wave 1 is three disjoint contract units.** U1 owns `.github/` and the runbook, U2 owns `e2e/` and the
  Playwright side (fixture, config, tags, guards), U3 owns `vite.config.ts`/`package.json` (component spike, coverage
  tooling, `@axe-core/playwright` so no wave-2 unit touches `package.json`). The fixture swap and the tag routing have
  to land together with every file's import change, so U2 does them in one pass over all files (mechanical edits only:
  import, title tags, project skips, `ago`). Pilot needed two waves for this (its U2 + U4); here the waits move out of
  the contract unit instead (N3), which keeps U2 mechanical.
- **N2 Area units own e2e files and capabilities.** From wave 2 on each unit owns a disjoint set of e2e files and the
  delta files of the capabilities those files mostly prove (Test disposition). A scenario in a capability the unit
  doesn't own goes into its ledger; U10 writes those rows into the deltas. U2 owns `e2e/helpers.ts`, `fixtures.ts`,
  `media-helpers.ts` and `a11y-seed.ts` in wave 1; after that they are frozen, and an area unit that needs another
  helper defines it in its own test file.
- **N3 Waits go with the file's owner.** Each `waitForTimeout`/`networkidle`/`setTimeout` sleep/timing call is removed
  by the unit that owns its file (a delayed route becomes a held route released by the test once it has seen the
  pending state; Gate 1: sleeps are banned in all four repos) (U2 only replaces the local `ago()` seeds with a shared `ago()` from `helpers.ts`, which uses
  `new Date().getTime()` as the pilot does, and adds `stays()`). The two wait guards ("No fixed waits in e2e", "No
  wall-clock timing in e2e") and "Throw-away tests are gone" are written by U10, once the last file is clean.
- **N4 Phone-dependent includes the repo's helpers.** The tag guard treats `isDesktop(`, `treeScope(`, `openFolderMenu(`,
  `info.project.name`, `isMobile` and `hasTouch` as phone-dependent. A test that branches on them and proves its
  scenario on both postures gets `@both`; a phone-only skip becomes `@phone`; a desktop-only skip is dropped. Tests
  with their own viewport follow it (≤ 430 px wide → `@phone`).
- **N5 `@smoke`** marks every `Done:` test in `e2e/journey.test.ts` and "Scenario: Paste an image into a note" (sharp
  from the tarball). **`@nightly`** marks every test the guard calls a size matrix (today: the a11y-floor 320–1920
  loop, the `home-desk` and `layout` width loops); U2 tags them, U4/U7 may cut them later.
- **N6 New capability `release`.** Notes-Archive has no CI or release spec; the CI workflow, nightly and runbook
  requirements go into a new `release` capability (pilot naming) rather than into `harness`.
- **N7 Moves are the last task of each area unit and can stop.** Every area unit first does what S6/S10/S14 need, then
  moves behaviour down (S11) from its candidate list. If the repo runs over the appetite, the orchestrator stops the
  moves of later units and lists the rest under Split off (S11 edge); S18 is expected to hold without them (one
  project per test plus 3 workers should take the ~1204 s step to roughly a third).
- **N8 S14 under isolation.** `folder-cover`, `save-status` and most of `image-block` have no project dependence, so
  they become desktop-only under N4; `folder-page` keeps `@both` for its posture branches. The owning unit (U5, U6, U7)
  runs each file with `--repeat-each=5` on every project it still runs in, fixes the test's wait (behaviour) or retires
  a timing-only check. An app fix needs the test red first (S14 edge). If one of them is red in U2's run, U2 makes it
  pass the same way and reports it.

## Contracts

- **Pilot files to copy and adapt** (U1, U2, U3): `.github/workflows/{ci,gate,nightly}.yml`, `.github/actionlint.yaml`,
  `playwright.config.ts`, `e2e/fixtures.ts`, `scripts/{e2e-server.ts,e2e-server.test.ts,e2e-tags.test.ts,
  e2e-config.test.ts,workflows.test.ts,coverage-diff.mjs}`, the pilot's `e2e-coverage.mjs`, `vite.config.ts`,
  `src/lib/testing/component.ts`, `docs/release.md` (layout only; this repo has no ship runbook, no ruleset, no tag).
- **Tags** (U2 sets, U4–U9 keep): `@phone`, `@both`, `@smoke`, `@nightly` as title suffixes; `test.describe('… @phone')`
  for a whole file.
- **Worker fixture** (U2): `e2e/fixtures.ts` exports `test` (worker fixture `server: { port: number; db: string }`,
  auto, `baseURL` overridden) and re-exports `expect`. Server env per worker: `PORT`, `DATABASE_PATH`,
  `NOTES_ARCHIVE_TEST=1`, `PROTOCOL_HEADER=x-forwarded-proto`, `BODY_SIZE_LIMIT=17M`, `MOCKUP_PHOTOS_DIR`
  (absolute `fixtures/mockups`); cwd `E2E_APP_DIR` when set. With `E2E_COVERAGE=<dir>` the `page` fixture records JS
  coverage to `<dir>/<testId>-<project>.json` (pilot).
- **Helpers** (U2, frozen afterwards): `e2e/helpers.ts` keeps today's exports and adds `ago(days: number): string`
  and `stays(check: () => Promise<boolean>, ms: number)` (the pilot's "nothing happens in this window" helper).
- **Component tests** (U3 creates, U4–U9 use read-only): `src/**/*.component.test.ts` next to the component, project
  `component`; `src/lib/testing/component.ts` is setup file and helper (`render`, mocked `navigation`, `forms`,
  `appPage`). Extra mocks go into the test file with `vi.mock`. One test file per component, owned by the unit whose
  e2e file is about it; another unit writes `<Component>.<topic>.component.test.ts`. A component that would load an
  image from the app gets a stubbed `src`.
- **Coverage commands** (U3, used by U4–U9): `npm run coverage -- <filters>` → `coverage/coverage-final.json`;
  `npm run coverage:e2e -- <e2e files>` → `coverage-e2e/coverage-final.json`, paths relative to the repo root;
  `node scripts/coverage-diff.mjs <e2e.json> <unit.json>` prints lines lost and exits 1 if any.
- **Ledger** (U2, U4–U9): `openspec/changes/ci-test-overhaul/ledger/U<n>.md` with
  `| capability | requirement | scenario | old proof | new proof or "removed: <reason>" | test (file › name) |` and, for
  moves, `## Coverage` `| replaced e2e file | e2e lines covered | lost after replacement | verdict |` (server-tier: the
  scenario mapping). U10 merges the Coverage sections into `coverage.md`.
- **Group deltas**: MODIFIED copies the whole requirement from `openspec/specs/<cap>/spec.md`, changes only proof lines,
  drops removed scenarios (reason in the ledger); a requirement left without a scenario goes under REMOVED with Reason
  and Migration. A renamed test keeps its `Scenario:` title or the proof line names it as `e2e ("<name>")`.
  `openspec validate ci-test-overhaul --strict` after every delta edit.

## Test disposition

Every e2e file, its owner and where it ends up. "keep" means: U2's mechanical pass, plus the owner's waits, S14 fix and
geometry cut where listed. Cross-capability scenarios in brackets go through the owner's ledger.

| Unit | e2e files | proof lines (e2e) | caps it writes | cuts / moves (defaults; the unit decides per test and ledgers each) |
|---|---|---|---|---|
| U2 | `smoke`, `redesign-shots`, `test-routes` | 5 | harness (planning delta, frozen) | all three deleted: `smoke` → `@smoke` journey + "App is hydrated before tests interact" in new `e2e/harness.test.ts`; `test-routes` Reset/Seed → unit tests in `src/routes/__test/test-routes.test.ts` renamed to their scenarios; `redesign-shots` scenarios removed (planning delta) |
| U4 | `fingerprint`, `chrome-cursor`, `layout`, `a11y-floor`, `icons`, `motion` | 19 | design-system (extends planning delta), motion | `fingerprint` deleted: slate accent removed (check-slop/check-drift guard tokens), fonts-from-app and no-foreign-origin → request check in new `e2e/layout-smoke.test.ts`; `chrome-cursor` deleted, "Chrome cursor" requirement removed (CSS only); `layout` deleted: phone overflow → layout-smoke, side-by-side/stacked/44 px removed; `a11y-floor` trimmed or deleted: 320–1920 matrix stays `@nightly`, 24 px → axe `target-size`, landmarks → axe, focus-visible/obscured removed (CSS; "Bar hides while the editor has focus" keeps the behaviour), reduced motion → motion's scenario; `icons` deleted → unit `scripts/icons.test.ts` on `static/` and `src/app.html`; `motion` trimmed: durations and animation probes removed, kept only where reduced motion or navigation changes what the user can do |
| U5 | `block-menu`, `blocks-slash`, `bubble-link`, `bubble`, `callout`, `code-block`, `editor-surfaces`, `handle`, `slash-all`, `slash-phone`, `slash`, `spellcheck`, `table`, `task-list`, `toggle`, `file-card`, `image-block`, `image-insert`, `link-preview`, `link-preview-fallback` | 51 | editor, media, link-preview [motion, search] | wait in `bubble`; two `setTimeout` sleeps in `image-block`; S14 `image-block`; "Floating editor menus are solid" removed (CSS); motion-timing parts of `slash-phone` → ledger; moves: file card and link-preview card states → component tests where the component renders standalone |
| U6 | `autosave-errors`, `autosave`, `capture`, `discard`, `home-pinned`, `note-delete`, `note-icon`, `note-page`, `note-title`, `properties-pin`, `save-status`, `note-switch`, `cards`, `card-menu`, `tag-input`, `journey` | 52 | notes [editor, folders, harness, tags] | waits in `autosave-errors`, `save-status`; S14 `save-status`; `cards` geometry ("Long tags never run into the time", "One long unbreakable tag…") removed; moves: `NoteCard` (parts, first tag +n, Empty note, Untitled) and `SaveStatus` states → component tests; `journey` keep (`@smoke`) |
| U7 | `drill-down`, `folder-actions`, `folder-body`, `folder-cover`, `folder-create`, `folder-delete`, `folder-header`, `folder-page`, `folder-rename-move`, `move-note`, `home-desk`, `pinned-reorder`, `tag-page` | 59 | folders, home, tags | wait and `performance.now` probe in `pinned-reorder` (motion probe test cut); S14 `folder-cover`, `folder-page`; width loop in `home-desk` kept `@nightly` or cut if geometry only; moves: `CoverControl` refusal states → component test where it pays |
| U8 | `bottom-bar`, `dialogs`, `folders-page`, `sidebar-collapse`, `sort-picker`, `tags-section`, `toasts`, `tree-edges`, `tree-focus`, `tree-keyboard`, `tree`, `sidebar`, `shortcuts` | 47 | shell [editor, motion] | waits in `sort-picker`; `toasts` wait, `setTimeout` sleep and `Date.now` → `Toast`/`toast.ts` component or unit test with fake timers; "Bar fits 320 px with safe areas" and "The content keeps clear of the rail" removed (geometry); moves: `Dialog` focus trap/return → component test |
| U9 | `palette`, `palette-actions`, `palette-editor`, `palette-results`, `palette-states`, `search-page`, `search-states`, `note-menu-search` | 19 | search | `setTimeout` sleep in `palette-results`; waits and `performance.now` race in `search-states` → response-ordered waits or a `CommandPalette` component test with a mocked fetch |

Unit- and manual-tier proof lines (90 + 16) stay where they are; their capability's owner only touches them if a move
renames a test. `harness` and `release` are written at planning; `design-system` has a planning part (U4 extends it).

## Removed scenarios (planning)

| capability › requirement | scenario | reason |
|---|---|---|
| design-system › Redesign mockups | Every mockup screen is shot at three widths | screenshots of a finished design phase (S10 throw-away) |
| design-system › Redesign mockups | Worst-case data switches the fixtures | mockup fixture check of a finished design phase; the mockup guard unit test stays |
| harness › E2E projects and isolation | Proof-full runs e2e on an isolated database | replaced by "Each worker gets its own server and database" (S4) |
| harness › E2E projects and isolation | Each e2e test runs on phone and desktop | replaced by the tag routing scenarios (S7) |

## Risks / Trade-offs

- [R1 three workers × (server + SQLite + sharp) per repo on one host] → P11 fallback; S18 measured per repo, not while
  other repos' PRs run.
- [R2 U2 is wide (every e2e file)] → its edits are mechanical; if `proof:full` surfaces coupling, the test gets its
  own seed (S4 edge), never `mode: 'serial'` unless the scenario is sequential. If it runs long, the orchestrator
  splits the tagging task off to a fixer on the same branch.
- [R3 lockstep: `@vitest/browser-playwright` pins vitest exactly] → spike in U3 (wave 1), P12 fallback.
- [R4 moves cost more than S18 needs] → N7.
- [R5 client coverage can't see server code] → server-tier moves are judged by scenario mapping.
- [R6 axe findings on core pages] → P9 exclusions listed at Gate 2; app fixes are follow-ups.

## Migration Plan and post-merge checklist

Ship is `ask`: Rue decides PR and merge. No tag, no bump. Rollback is a revert of the merge. The verifier copies this
checklist into `verification.md`; `docs/release.md` holds the same list.

1. Before merge, read-only: the PR shows `checks / build-and-test` green with its homelab e2e step time; on overload
   the P11 fallback by a fixer. `gh api repos/Rue-Asha/Notes-Archive/rulesets` still returns `[]`.
2. ⚠ After merge (leaves the machine, Rue's go): `gh workflow run nightly.yml --repo Rue-Asha/Notes-Archive --ref main`,
   then `gh run list --repo Rue-Asha/Notes-Archive --workflow nightly.yml --limit 1` until it is green, and confirm the
   `@nightly` tests are in its log ("Nightly ran green once").
3. Read-only, after 5 PR runs on homelab that don't overlap another repo's PR run: e2e-step median ≤ 400 s and run
   p90 ≤ 20 min from `gh run view <id> --repo Rue-Asha/Notes-Archive --json jobs` ("PR e2e step is under 400 seconds").
   Above 400 s: next lever S11 moves, then P11.
4. S1 edge: no tag is pushed in this change, so `check-tag` is proven statically ("Release still finds the push run");
   the next real release is the live proof.

## Open Questions

None blocking.

## S11 spike result

**Works; no fallback.** P12 is not needed and the harness delta's "Component tests" requirement stands as written.

- **Versions:** `vitest-browser-svelte` 3.1.0 (peer `vitest ^4.0.0 || ^5.0.0`) and `@vitest/browser-playwright` 5.1.0
  (peer `vitest` exactly 5.1.0, pinned without a caret in `package.json` so it moves with the lockfile's `vitest`),
  `@vitest/coverage-v8` 5.1.0, `@axe-core/playwright` ^4.14.1, on vitest 5.1.0, Vite 8.3.5, Svelte 5.57.3, Kit 3.1.1
  and the installed Playwright Chromium. Dev dependencies only.
- **Config:** `vite.config.ts` has `test.projects`, both `extends: true`: `unit` keeps today's includes and excludes
  `src/**/*.component.test.ts`; `component` includes only that pattern, `testTimeout: 60_000`, runs
  `browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] }` and has
  `setupFiles: ['src/lib/testing/component.ts']`. It also sets `optimizeDeps.entries` to the component tests and the
  setup file: the default dependency scan reads every route and fails on `${RAIL_SCRIPT}` in `(app)/+layout.svelte`
  (a warning, but it skips pre-bundling).
- **Run time:** the `component` project alone (three Probe tests, Chromium launch included) takes about 5.6 s wall
  clock; `npm run proof` with it takes about 15 s of vitest time. With the dependency pre-bundle cached, the `component`
  project alone takes 1.1 s and the whole vitest step of `proof` (58 files, 410 tests) 4.0 s.
