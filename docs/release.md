# Release

## Cutting a release

1. Bump `version` in `package.json` and in `package-lock.json` (root and `packages[""]`) in the change itself:
   feature → minor, fix or tweak → patch.
2. Merge to `main`. The push run of `ci.yml` runs the gate on `ubuntu-24.04`, builds the tarball once and uploads it as
   the `release-tarball` artifact. The PR check is `checks / build-and-test`.
3. Tag the merge commit and push only that tag:

       git fetch
       git tag -a v<version> <merge-sha> -m "v<version>"
       git push origin v<version>

4. `release.yml` runs `check-tag` → `publish` → `bump`:
   - `check-tag`: the tag equals `v` + `package.json` version, the `ci` push run on that commit passed and its
     `release-tarball` has not expired.
   - `publish`: the tested tarball and its `.sha256` as a GitHub release with provenance attestation, no rebuild.
   - `bump`: opens the pin PR in Homelab-Managment (see its `docs/release-bump.md`).

The artifact expires after 90 days. If `check-tag` says it is missing or expired, rerun the `ci` push run
(`gh run rerun <run-id>`) and push the tag again (delete and re-push the tag only after Rue's go).

## Checks

A pull request runs two things: `checks / build-and-test` (the gate: `npm run check`, `npm run package`,
`npm run test:unit`, e2e without `@nightly` against the unpacked tarball) and `security-baseline`
(`workflow-lint`, `secret-scan`, `dependency-review`). A red e2e step uploads `playwright-report/` and `test-results/`
as the `playwright-report` artifact; open a trace with `npx playwright show-trace <trace.zip>`.

`nightly.yml` (cron `17 3 * * *`, or `gh workflow run nightly.yml --repo Rue-Asha/Notes-Archive --ref main`) runs every
e2e test including `@nightly`. A red nightly only shows in the Actions tab; it opens nothing and blocks no PR.

## Runner and ports

The check runner instances share one network namespace and each gets `PORT=4173+index` (Homelab-Managment
`check_runner`). The e2e workers take `PORT`, `PORT+1`, … so this repo pins `PORT=4600` in `gate.yml` and `nightly.yml`
(Life-Manager 4500, Arcade 4700, Cooking-Hub 4800). Local unit runs of this change use `5200 + 10·n`.

## The `main` ruleset (follow-up)

No ruleset exists on `Rue-Asha/Notes-Archive` today (`gh api repos/Rue-Asha/Notes-Archive/rulesets` returns `[]`).
Applying the one below is a separate ⚠ change on Rue's go, not part of the CI change. Write `ruleset.json` outside the
repo: deletion and non-fast-forward blocked, the four checks required and strict, no pull-request rule.

```json
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "bypass_actors": [],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "do_not_enforce_on_create": false,
        "required_status_checks": [
          { "context": "checks / build-and-test", "integration_id": 15368 },
          { "context": "security-baseline / workflow-lint", "integration_id": 15368 },
          { "context": "security-baseline / secret-scan", "integration_id": 15368 },
          { "context": "security-baseline / dependency-review", "integration_id": 15368 }
        ]
      }
    }
  ]
}
```

    gh api -X POST repos/Rue-Asha/Notes-Archive/rulesets --input ruleset.json

## Post-merge checklist (ci-test-overhaul)

No tag and no bump in that change; rollback is a revert of the merge.

1. Before merge, read-only: the PR shows `checks / build-and-test` green with its homelab e2e step time, and
   `gh api repos/Rue-Asha/Notes-Archive/rulesets` still returns `[]`.
2. ⚠ After merge (leaves the machine, Rue's go):

       gh workflow run nightly.yml --repo Rue-Asha/Notes-Archive --ref main
       gh run list --repo Rue-Asha/Notes-Archive --workflow nightly.yml --limit 1

   Repeat the list until the run is green and confirm the `@nightly` tests are in its log.
3. Read-only, after 5 PR runs on homelab that do not overlap another repo's PR run: the e2e step median is at most
   400 s and the run p90 at most 20 min, from `gh run view <id> --repo Rue-Asha/Notes-Archive --json jobs`. Above
   400 s the next lever is moving more tests down a tier, then fewer workers.
4. No tag is pushed in that change, so `check-tag` is proven statically (the unit test "Release still finds the push
   run"); the next real release is the live proof.
