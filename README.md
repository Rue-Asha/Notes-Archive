# Notes Archive

A private notes archive for one person on her homelab: folders, tags, full-text search and a block editor. Single user,
self-hosted.

## Setup

Requires Node.js ≥ 22.18 (`node:sqlite` without a flag).

```sh
npm install
npx playwright install chromium   # once, for e2e
npm run dev                       # http://localhost:5173
```

The `/__mockups` design checkpoint reads its photos from `fixtures/mockups` and, like the `/__test/*` routes, only answers
with the test flag: start it with `NOTES_ARCHIVE_TEST=1 npm run dev`.

## Checks

```sh
npm run proof        # typecheck, build, unit and component tests
npm run proof:full   # proof + Playwright e2e on phone and desktop viewports
npm run package      # build, then dist/notes-archive-<version>.tgz + .sha256
```

Every Playwright worker serves the production build on its own port, `$PORT` (default 4173) plus the worker's index,
with a throwaway database at `.e2e/<port>.db`, so a run takes `$PORT` up to `$PORT` plus the worker count minus one, and
several runs on different ports don't interfere. A test runs on desktop unless its title carries `@phone` (phone only)
or `@both`; `@smoke` marks the critical journeys and `@nightly` the long width matrices. The PR gate skips `@nightly`;
the nightly workflow and a local `proof:full` run everything.

Coverage is measured by hand and is not part of CI:

```sh
npm run coverage                        # unit and component tests -> coverage/
npm run coverage:e2e -- e2e/<file>      # Playwright tests -> coverage-e2e/
```

## Configuration

The production server (`node build`) reads these environment variables:

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | port to listen on |
| `HOST` | `0.0.0.0` | address to bind |
| `DATABASE_PATH` | `./data/notes-archive.db` | SQLite file; its directory is created, migrations apply on start |
| `PROTOCOL_HEADER` | unset | proxy header carrying the scheme, e.g. `x-forwarded-proto`; needed behind plain-http nginx for form posts |
| `BODY_SIZE_LIMIT` | `512K` | largest request body; set `17M` so 16 MB image uploads fit |
| `NOTES_ARCHIVE_TEST` | unset | `1` enables the `/__test/*` and `/__mockups` routes; never set in production |
| `MOCKUP_PHOTOS_DIR` | unset | folder of CC0 photos for the mockups and e2e fixtures; the e2e config points it at `fixtures/mockups` |

`GET /healthz` answers `ok` (200) while the database responds, 503 otherwise.

## Upgrading to 0.2.0

Copy `data/notes-archive.db` on the host before the first start of 0.2.0: migration 0005 runs on the real database.

## Release

Bump `version` in `package.json`, merge to `main`, then push the tag `vX.Y.Z` that matches it. The release workflow
refuses a tag that doesn't match `package.json` or isn't on `main`, builds the tarball itself, boots it once (`/healthz`
must answer 200), and only then publishes it with its checksum and a build attestation and opens a pin-bump PR in
`Rue-Asha/Homelab-Managment`. The steps, the checks and the runner setup are in [docs/release.md](docs/release.md).
