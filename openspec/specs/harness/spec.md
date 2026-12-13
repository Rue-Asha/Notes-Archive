# harness Specification

## Purpose
TBD - created by archiving change build-notes-archive. Update Purpose after archive.
## Requirements
### Requirement: Proof commands
The repo SHALL provide `npm run proof` (svelte-check with `--fail-on-warnings`, build, vitest) and `npm run proof:full` (proof plus Playwright e2e), both printing the name of every passed test and exiting non-zero on any failure.
vitest runs with `--reporter=verbose`, Playwright with `--reporter=list`.

#### Scenario: Proof prints test names and passes
- **WHEN** `npm run proof` runs on a clean checkout with all tests passing
- **THEN** the output lists each passed unit test by name and the command exits 0
- **proof:** manual (infrastructure; its output is the evidence every other unit relies on, read in U1's report)

#### Scenario: Proof fails on a failing check
- **WHEN** a typecheck error or a failing unit or e2e test is present
- **THEN** `npm run proof` and `npm run proof:full` exit non-zero
- **proof:** manual (infrastructure; proven once in U1 with a deliberately failing test, then reverted)

### Requirement: E2E projects and isolation
Playwright SHALL run two projects, `desktop` (1280×800) and `phone` (390×844, touch, mobile). A test SHALL run in
`desktop` only unless its title carries `@phone` (phone only) or `@both` (both projects); a test that depends on the
phone layout or on touch (it reads `isMobile`, `hasTouch` or the project name, or calls `isDesktop`, `treeScope` or
`openFolderMenu` with the test info) SHALL carry one of the two tags, and no test SHALL carry both. A test that only
uses `request` runs on desktop; a test that sets its own viewport is `@phone` or untagged according to that viewport.
Each Playwright worker SHALL start its own built adapter-node server (`node build`, from `$E2E_APP_DIR` when set)
through the worker-scoped fixture in `e2e/fixtures.ts`, on port `$PORT` (default 4173) plus its `workerIndex`, with
`DATABASE_PATH=.e2e/<port>.db` (and that file's `-wal`/`-shm`) removed before the server starts, and SHALL poll
`/healthz` until it answers before the worker's first test. The config SHALL have no `webServer` block and every e2e
test file SHALL import `test` from `./fixtures.ts`. The server SHALL get `NOTES_ARCHIVE_TEST=1`,
`PROTOCOL_HEADER=x-forwarded-proto`, `BODY_SIZE_LIMIT=17M` and `MOCKUP_PHOTOS_DIR` pointing at the repo's
`fixtures/mockups`, and every request SHALL send `x-forwarded-proto: http`. A `/__test/*` reset SHALL reach only the
calling worker's server. Playwright SHALL use 3 workers in CI and 2 locally. Every e2e test SHALL wait for
`html[data-hydrated]` before interacting.

#### Scenario: Each worker gets its own server and database
- **WHEN** `PORT=5220 npm run proof:full` runs with two workers
- **THEN** each test's server listens on `5220 + workerIndex`, that server's database is `.e2e/<its port>.db`, and nothing is written under `data/`
- **proof:** e2e

#### Scenario: A reset only empties its own worker's database
- **WHEN** a test on one worker seeds a note and a test on the other worker calls `reset()`
- **THEN** the first worker's `counts` still reports the seeded note
- **proof:** e2e

#### Scenario: A replacement worker starts on its own port
- **WHEN** Playwright replaces a crashed worker and the new worker has `workerIndex` 3 while `PORT` is 4173
- **THEN** the fixture starts its server on 4176 with `.e2e/4176.db`
- **proof:** unit

#### Scenario: A stale worker database is removed
- **WHEN** `.e2e/<port>.db`, `.e2e/<port>.db-wal` and `.e2e/<port>.db-shm` exist from an earlier run and the worker for that port starts
- **THEN** all three files are deleted before the server starts, so the server creates a fresh database
- **proof:** unit

#### Scenario: Tests wait until the worker's server answers
- **WHEN** the fixture has started the server
- **THEN** it polls `/healthz` until it answers 200 before yielding, and when the server never answers within the timeout the worker fails with the server's output in the error
- **proof:** unit

#### Scenario: A taken port is refused
- **WHEN** a worker's port already has a listener, or the `/healthz` answer comes before the worker's own server has printed its listening line
- **THEN** the fixture fails with "already taken" and the port number in the first case, and in the second keeps waiting and fails with the server's output instead of testing against the foreign server
- **proof:** unit

#### Scenario: The worker server gets the test environment
- **WHEN** the fixture starts a worker's server
- **THEN** its environment holds `PORT`, `DATABASE_PATH`, `NOTES_ARCHIVE_TEST=1`, `PROTOCOL_HEADER=x-forwarded-proto`, `BODY_SIZE_LIMIT=17M` and `MOCKUP_PHOTOS_DIR` pointing at `fixtures/mockups`, and its working directory is `$E2E_APP_DIR` when that is set
- **proof:** unit

#### Scenario: CI runs three workers, local runs two
- **WHEN** `playwright.config.ts` is loaded with `CI` set and without it
- **THEN** `workers` is 3 with `CI` set and 2 without
- **proof:** unit

#### Scenario: Every e2e file uses the worker fixture
- **WHEN** `playwright.config.ts` and every `e2e/*.test.ts` are read
- **THEN** the config has no `webServer` block, and every test file imports `test` from `./fixtures.ts` and none imports `test` from `@playwright/test`
- **proof:** unit

#### Scenario: Tests without a reset are safe side by side
- **WHEN** the files that never call `reset()` run on three workers next to data tests, three times over (`--workers=3 --repeat-each=3`)
- **THEN** every test passes in each round
- **proof:** manual (one-off suite property: the run is recorded in U2's report and read at Gate 2)

#### Scenario: Untagged tests run on desktop only
- **WHEN** `playwright test --list` lists the suite
- **THEN** every test without `@phone` or `@both` in its title is listed under `desktop` and not under `phone`
- **proof:** unit

#### Scenario: Phone tests run on the phone only
- **WHEN** `playwright test --list` lists the suite
- **THEN** every test with `@phone` in its title is listed under `phone` and not under `desktop`
- **proof:** unit

#### Scenario: Tests tagged both run in both projects
- **WHEN** `playwright test --list` lists the suite
- **THEN** every test with `@both` in its title is listed once under `phone` and once under `desktop`
- **proof:** unit

#### Scenario: A phone-dependent test without a tag fails the guard
- **WHEN** the tag guard reads an e2e test that reads `isMobile`, `hasTouch` or the project name, or calls `isDesktop`, `treeScope` or `openFolderMenu`, and carries neither `@phone` nor `@both`
- **THEN** the guard fails and names the file and the test
- **proof:** unit

#### Scenario: A test tagged phone and both fails the guard
- **WHEN** the tag guard reads an e2e test whose title carries both `@phone` and `@both`
- **THEN** the guard fails and names the file and the test
- **proof:** unit

#### Scenario: No test skips by project
- **WHEN** every file under `e2e/` is read
- **THEN** none calls `test.skip` with a condition on the project name or `isDesktop`
- **proof:** unit

#### Scenario: App is hydrated before tests interact
- **WHEN** a page is opened with the `open` helper
- **THEN** the helper resolves only after `html[data-hydrated]` is present
- **proof:** e2e

### Requirement: Database and migrations
The server SHALL open the SQLite database at `DATABASE_PATH` (default `./data/notes-archive.db`) with WAL and foreign keys on, create its directory if missing, and apply every not yet applied `migrations/NNNN_*.sql` file in name order at startup, each in its own transaction recorded in `schema_migrations`.

#### Scenario: Fresh database gets the schema
- **WHEN** the server opens a database file that does not exist
- **THEN** the file is created and every migration is applied and recorded in `schema_migrations`
- **proof:** unit

#### Scenario: Only new migrations run on an existing database
- **WHEN** a database already has `0001_images.sql` recorded and a new migration file exists
- **THEN** only the new migration runs
- **proof:** unit

#### Scenario: Failing migration stops the server
- **WHEN** a migration contains invalid SQL and the built server starts
- **THEN** the server exits non-zero naming the failing migration, and the database keeps no part of that migration
- **proof:** unit

#### Scenario: Server starts from any working directory
- **WHEN** the built server is started from a directory other than the package root
- **THEN** it finds `migrations/` next to `package.json` and answers `/healthz` with 200
- **proof:** unit

### Requirement: Health route
`GET /healthz` SHALL answer 200 `ok` when the database answers a query and 503 otherwise.

#### Scenario: Healthy server answers 200
- **WHEN** `/healthz` is requested on a running server
- **THEN** the response is 200 with body `ok`
- **proof:** unit

#### Scenario: Unreadable database answers 503
- **WHEN** the database cannot answer a query
- **THEN** `/healthz` answers 503
- **proof:** unit

### Requirement: Test-only routes and helpers
`POST /__test/reset`, `POST /__test/seed`, `GET /__test/counts` and `GET /__test/note/[id]` SHALL answer only when `NOTES_ARCHIVE_TEST=1` and 404 otherwise; `e2e/helpers.ts` SHALL wrap them and provide `open`, `calm`, `photo`, `watchSaves`, `ago` and `stays`.
Reset deletes every row of every table including the search index; seed inserts folders and notes as described in design.md → E2E helpers and returns their ids; `note/[id]` returns the stored note row. `ago(days)` returns an ISO timestamp that many days before the current time for seeding; `stays(check, ms)` passes only if `check` holds for the whole explicit window.

#### Scenario: Test routes answer 404 without the test flag
- **WHEN** the test routes are requested on a server started without `NOTES_ARCHIVE_TEST`
- **THEN** each answers 404 and changes nothing
- **proof:** unit

#### Scenario: Reset empties the archive
- **WHEN** notes, folders, tags and uploads exist and `reset` is called
- **THEN** `counts` reports 0 for notes, folders, tags, note_tags, images, files and notes_fts
- **proof:** unit

#### Scenario: Seed returns the ids of what it inserted
- **WHEN** `seed` is called with two folders (the second inside the first) and three notes with bodies and tags
- **THEN** it returns two folder ids and three note ids in input order, and `note/[id]` for each note returns its title, folder, tags and the derived body text
- **proof:** unit

#### Scenario: Saves settle before a reload
- **WHEN** a test types into a note page and calls `settled()` from `watchSaves` before reloading
- **THEN** the reloaded page shows every typed character, repeated 10 times without a loss
- **proof:** e2e

### Requirement: Package tarball
`npm run package` SHALL build and write `dist/notes-archive-<version>.tgz` plus a `.sha256` file. The tarball SHALL hold a single top-level folder `notes-archive-<version>/` (Homelab-Managment's service roles unpack with `--strip-components=1`) that holds exactly `build`, `migrations`, `node_modules`, `package.json` and `package-lock.json`.

#### Scenario: Package produces a verifiable tarball
- **WHEN** `npm run package` runs
- **THEN** the tarball and its checksum exist, the checksum matches, the only top-level entry is `notes-archive-<version>/`, and it holds exactly the five entries
- **proof:** unit

### Requirement: Harness declaration
`AGENTS.md` SHALL declare `## Harness` with proof `npm run proof`, proof-full `npm run proof:full`, run `npm run dev` → http://localhost:5173, package `npm run package`, `ship: merge` and `release: tag` (the repo ships through merged pull requests and tags `v<version>` for `release.yml`), followed by the e2e conventions paragraph: the projects and their `@phone`/`@both` tags (desktop by default), the per-worker server fixture with `PORT+workerIndex` and `.e2e/<port>.db`, the worker counts (3 in CI, 2 locally), CI retries and traces, no fixed waits, the `@smoke`/`@nightly` tiers and `nightly.yml`, the `component` test project and the coverage commands.

#### Scenario: Harness is declared in AGENTS.md
- **WHEN** `AGENTS.md` is read
- **THEN** its `## Harness` section lists proof, proof-full, run, package, `ship: merge` and `release: tag` with those exact commands
- **proof:** unit

#### Scenario: The harness paragraph describes the new suite
- **WHEN** `AGENTS.md` `## Harness` is read
- **THEN** it names `@phone`, `@both`, `@smoke`, `@nightly`, `e2e/fixtures.ts`, `PORT+workerIndex`, `retries`, `retain-on-failure`, the `component` project, `npm run coverage` and `npm run coverage:e2e`, and no longer says `workers: 1`
- **proof:** unit

### Requirement: E2E failure diagnosis
In CI (`CI` set) Playwright SHALL retry a failed test once and keep its trace (`trace: 'retain-on-failure'`); locally it
SHALL not retry. A test that fails and then passes on its retry SHALL leave the run green and be reported as flaky; a
test that fails twice SHALL stay red.

#### Scenario: CI retries a failing e2e test once
- **WHEN** `playwright.config.ts` is loaded with `CI` set
- **THEN** `retries` is 1 and `use.trace` is `retain-on-failure`
- **proof:** unit

#### Scenario: Local e2e runs do not retry
- **WHEN** `playwright.config.ts` is loaded without `CI`
- **THEN** `retries` is 0
- **proof:** unit

#### Scenario: A test that passes on retry is flaky, not red
- **WHEN** a test that fails on its first attempt and passes on its second runs under the repo's CI retry setting
- **THEN** Playwright exits 0 and its JSON report marks the test `flaky`
- **proof:** unit

### Requirement: E2E waits on conditions
E2E tests and helpers SHALL NOT use `waitForTimeout`, `networkidle` or `setTimeout` sleeps (`new Promise((r) => setTimeout(r, n))`, also inside a `page.route` handler); they SHALL wait with auto-waiting assertions,
`expect.poll`, a response wait or `stays()`. A check that something does not happen SHALL use an explicit window, and a held response SHALL wait for a promise the test releases, not for a delay.
E2E tests SHALL NOT measure time with `Date.now` or `performance.now`; seed timestamps come from `ago()`.

#### Scenario: No fixed waits in e2e
- **WHEN** every file under `e2e/` is read
- **THEN** none contains `waitForTimeout`, `networkidle` or a `setTimeout` call (`test.setTimeout` is allowed)
- **proof:** unit

#### Scenario: No wall-clock timing in e2e
- **WHEN** every file under `e2e/` is read
- **THEN** none calls `Date.now` or `performance.now`
- **proof:** unit

### Requirement: Test tags and tiers
A test whose title carries `@smoke` SHALL be a critical journey or the tarball runtime test; a test whose title carries
`@nightly` SHALL be a long matrix test (four or more viewport sizes). No test SHALL carry both. Local `proof:full` runs
every test. The suite SHALL hold no throw-away tests: no screenshot-only e2e, no e2e duplicate of a unit test.

#### Scenario: Critical journeys are tagged smoke
- **WHEN** `playwright test --list --grep @smoke` lists the suite
- **THEN** it lists every test in `e2e/journey.test.ts` and "Scenario: Paste an image into a note", the test that needs sharp from the tarball's `node_modules`
- **proof:** unit

#### Scenario: A test tagged smoke and nightly fails the guard
- **WHEN** the tag guard reads an e2e test whose title carries both `@smoke` and `@nightly`
- **THEN** the guard fails and names the file and the test
- **proof:** unit

#### Scenario: A size matrix without nightly fails the guard
- **WHEN** the tag guard reads an e2e test that sets viewport sizes in a loop over four or more sizes and has no `@nightly`
- **THEN** the guard fails and names the file and the test
- **proof:** unit

#### Scenario: Throw-away tests are gone
- **WHEN** the repo's files are listed
- **THEN** `e2e/redesign-shots.test.ts`, `e2e/smoke.test.ts`, `e2e/test-routes.test.ts` and `e2e/fingerprint.test.ts` are absent, while the `src/routes/__mockups/` routes and their guard unit tests are still there
- **proof:** unit

### Requirement: Component tests
Vitest SHALL run a second project, `component`, next to the node `unit` project: it SHALL render Svelte components in
Chromium through `vitest-browser-svelte` and `@vitest/browser-playwright` (that package at the repo's exact vitest
version), pick up `src/**/*.component.test.ts`, mock the `$app/*` modules a component imports, and run in
`npm run test:unit`, so `proof` runs it. A component test that would load an image from the app gets a stubbed `src`.
The component project SHALL stay under about one minute.

#### Scenario: Component tests run in Chromium in proof
- **WHEN** `npm run test:unit` runs
- **THEN** the verbose output lists the `component` project's tests as passed, and a component test reports a Chromium user agent and a rendered, clickable component
- **proof:** component

#### Scenario: A component that imports app modules renders with mocks
- **WHEN** a component test renders a component that imports from `$app/navigation` or `$app/state`
- **THEN** it renders with the mocked modules, and a call the component makes to the mocked navigation is recorded
- **proof:** component

#### Scenario: A Svelte transition completes in a component test
- **WHEN** a component test toggles an element that has a Svelte `transition:` off
- **THEN** the element is removed from the DOM once the transition ends, without a fixed wait
- **proof:** component

#### Scenario: Component packages move in lockstep with vitest
- **WHEN** `package.json` and `package-lock.json` are read
- **THEN** the installed `@vitest/browser-playwright` version equals the installed `vitest` version, and `vitest-browser-svelte` declares a peer range that includes it
- **proof:** unit

#### Scenario: The component project stays under a minute
- **WHEN** `npm run test:unit` runs after the last group has moved
- **THEN** the `component` project's duration in the output is under about 60 s
- **proof:** manual (timing; read from the proof output at Gate 2)

### Requirement: Tests at the lowest tier
A scenario whose behaviour lives in one component SHALL be proven by a component test, one whose behaviour lives in a
server load, form action, endpoint or pure function by a unit test; e2e SHALL keep journeys across pages, the runtime
against the tarball and behaviour that needs the whole app. An e2e file SHALL be deleted only after every scenario it
proved has its replacement passing in `proof` (or is removed with a reason in its unit's ledger) and the coverage
comparison shows no client line it covered left uncovered. Every scenario's proof line SHALL name the tier that holds
its test.

#### Scenario: A replaced e2e file is deleted only after its replacement covers it
- **WHEN** an e2e file listed in design.md → Test disposition has been deleted or trimmed by a move
- **THEN** every scenario it proved names a component or unit test that passes in `proof`, or is removed with a reason in the unit's ledger, and `coverage.md` shows no client line of that file's coverage left uncovered (server-tier replacements: a scenario mapping instead)
- **proof:** manual (cross-file evidence; Verify's scenario table and `coverage.md`, read at Gate 2)

#### Scenario: Journeys stay end to end
- **WHEN** `npm run proof:full` runs after the last group has moved
- **THEN** its list output still shows every test of `journey`, `autosave`, `tree-keyboard` and `drill-down`
- **proof:** manual (suite structure; read from the proof:full list output at Gate 2)

#### Scenario: Every scenario of the change names a passing test
- **WHEN** Verify collects every scenario of this change's delta specs
- **THEN** each `unit`, `component` or `e2e` proof line finds its test passed in the proof output, and the scenario table shows no gap
- **proof:** manual (Verify's Layer 2 table in `verification.md`)

### Requirement: Coverage evidence
`npm run coverage` SHALL run the `unit` and `component` projects with `@vitest/coverage-v8` and write a per-file report.
`npm run coverage:e2e -- <e2e files>` SHALL build a separate sourcemapped build outside `build/`, run those e2e files
against it with Chromium JS coverage collected per test, and map it to source files. `scripts/coverage-diff.mjs` SHALL
compare two coverage files. Baselines SHALL be path-independent. None of them SHALL run in CI, and the release build
SHALL carry no sourcemaps.

#### Scenario: Unit and component coverage per file
- **WHEN** `npm run coverage` runs
- **THEN** it writes a per-file report under `coverage/` that lists `.ts` and `.svelte` files under `src/lib/`
- **proof:** manual (measurement tool; run once at Gate 2)

#### Scenario: Raw Chromium coverage maps to source files
- **WHEN** the converter reads a recorded Chromium JS coverage file of a page served by the measurement build
- **THEN** it reports covered and uncovered lines per original `src/` file, not per bundled chunk
- **proof:** unit

#### Scenario: Coverage diff names lines lost by a replacement
- **WHEN** the diff script compares an e2e file's coverage with its replacement's coverage, and one line was covered only by the e2e file
- **THEN** it prints that source file and line and exits non-zero; with no such line it exits 0
- **proof:** unit

#### Scenario: Coverage baselines do not depend on the checkout path
- **WHEN** the diff script compares a baseline recorded in one worktree with a run recorded in another
- **THEN** it matches files by their path relative to the repo root and reports no line as lost because of the path
- **proof:** unit

#### Scenario: The release build carries no sourcemaps
- **WHEN** `build/` is listed after `npm run build`
- **THEN** it holds no `.map` file
- **proof:** unit

#### Scenario: Coverage is not a CI gate
- **WHEN** every workflow under `.github/workflows/` is read
- **THEN** none runs `npm run coverage` or `npm run coverage:e2e`
- **proof:** unit

