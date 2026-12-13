## MODIFIED Requirements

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
