# Coverage report: replaced e2e files

Merged from the `## Coverage` sections of `ledger/U4.md` to `U9.md` (S9) and the scenario mapping of `ledger/U2.md`.
Client coverage only; server-side code is judged by scenario mapping (design.md → R5), which each ledger's Scenarios table holds.

Measured: baseline = `npm run coverage:e2e -- <file>` on the unchanged file (desktop; phone too where the file ran there).
"Lost" = lines the baseline covers that the replacement does not (`node scripts/coverage-diff.mjs`). "Alone" counts the
replacement tests only, "union" adds the other unit, component and e2e tests of the merged branch. Where a ledger gives
only the final figure, the column holds that figure. Every unit measured on its own branch with the e2e files of the other
units still in their old state; no whole-suite rerun was made on the merged tree, because `coverage:e2e` failed on
`discard` › "closing the tab discards an empty new note" until task 10.7.

## U2: deleted files, server tier by scenario mapping

| replaced e2e file | e2e lines covered | lost after replacement | verdict |
|---|---|---|---|
| `smoke` (deleted) | not measured | not measured | no loss: "home page hydrates" duplicated `e2e/harness.test.ts` › "App is hydrated before tests interact" |
| `test-routes` (deleted) | not measured | not measured | no loss: Reset and Seed run as unit tests in `src/routes/__test/test-routes.test.ts` under the scenario names |
| `redesign-shots` (deleted) | not measured | not measured | no loss: screenshots of a finished design phase, no assertion; the mockup guard unit tests stay |

## U4: CSS, geometry and motion

| replaced e2e file | e2e lines covered | lost after replacement | verdict |
|---|---|---|---|
| `fingerprint` (deleted) | 578 | 0 | no loss |
| `chrome-cursor` (deleted) | 1888 | 0 | no loss: the lines are shared with the rest of the suite |
| `layout` (deleted) | 929 | 0 | no loss |
| `icons` (deleted) | 572 | 0 | no loss: `scripts/icons.test.ts` reads `static/` and `src/app.html`, no `src/` code |
| `a11y-floor` (trimmed to the `@nightly` matrix; gains the past-the-viewport scan of the overflow smoke, so a red nightly at 320 px is possible) | 2318 | 0 | no loss |
| `motion` (trimmed to navigation and reduced motion) | 2356 | 5 | accepted: `src/lib/ui/motion.ts` 68 and 70 to 73, `depart()`, the fade-out keyframes and `inert` of a removed row; they run only with motion on, and the one test that drove them asserted a duration of at most 200 ms (timing, S10) |
| all six together | 2623 | 5 | the same five lines |

## U5: editor, media and link-preview

| replaced e2e file | e2e lines covered | lost alone | lost after union | verdict |
|---|---|---|---|---|
| `file-card` (trimmed: one test moved, one CSS check removed) | 1767 | 1451; of the card code only `fileCard.ts` 6 and 12 and `preview.ts` 53 and 75 (headers and braces) | 0 | no moved behaviour lost; `fileCard.component.test.ts` |
| `link-preview-fallback` (deleted) | 1773 | 1431; of the card code only headers and braces of `preview.ts` (6) and `urls.ts` (2) | 0 | no moved behaviour lost; `linkPreview.component.test.ts` and the server unit tests named in the ledger |

## U6: notes

| replaced e2e file | e2e lines covered | lost alone | lost after union | verdict |
|---|---|---|---|---|
| `cards` (3 tests moved to `NoteCard.component.test.ts`, 2 cut as geometry, 2 kept and renamed) | 911 | 679 with the component test, 140 with the kept tests (Home and tag page wiring) | 0 | no loss: the 140 lines are pages the geometry tests visited, which `home-pinned`, `home-desk`, `tag-page`, `journey` and the shell tests also load |
| `save-status` (all four tests kept; four component tests added) | 1746 | 0 | 0 | no move: nothing removed |

## U7: folders

| replaced e2e tests | e2e lines covered | lost alone | lost after union | verdict |
|---|---|---|---|---|
| `folder-cover` › "Wrong cover file is refused with a toast" and `folder-page` › "Cover upload failure shows a toast" (moved to `CoverControl.component.test.ts`) | 704 | 529 with the component test (pages the e2e tests loaded; of `CoverControl.svelte` only lines 1, 23, 33 and 40); 23 with the kept files (the toast host) | 9 with unit and component tests and the kept files (`Toast.svelte` 15 to 19, `toast.ts` 34, 38, 59, 62); 0 with `folder-delete` and `pinned-reorder` added | no loss: the toast host lines run in every e2e test that shows a toast, and the component test mocks `toast` on purpose |

The three width tests of `home-desk` and `tag-page` and the control test of `pinned-reorder` were cut without a replacement
(geometry or motion timing, S10); the ledger says what asserts their pages now.

## U8: shell

| replaced e2e file | e2e lines covered | lost alone | lost after union | verdict |
|---|---|---|---|---|
| `toasts` ("polite status" moved to `Toast.component.test.ts`, "survives a redirect" kept and trimmed, the regression kept) | 53 source files | 576 with the component test (pages the e2e test loaded); 4 with the kept tests (`toast.ts` 40 to 43) | 2 (`toast.ts` 40 and 43, header and brace of `dismiss`) | no loss: the body of `dismiss` is covered, the timer that calls it is the component test's |
| `dialogs` › "Modal dialog traps focus and returns it" (moved to `Dialog.component.test.ts`) | 84 source files | 1594 with the component test (the note page the test opened); 14 with the kept tests (`overlay.ts` `trapTab`) | 5 (`CommandPalette.svelte` 67, 68 and 71, the Cmd or Ctrl+K handler that six Tab presses ran through and the `palette` files cover; `overlay.ts` 9 and 19, a header and a brace) | no loss of the moved behaviour |

The two geometry tests of the shell files (the 320 px bar, the rail clearance) were cut without a replacement (S10).
The e2e suite was not run as a whole for a union column in this unit.

## U9: search

| replaced e2e file | e2e lines covered | lost after replacement | verdict |
|---|---|---|---|
| `palette-results` (6 of 10 tests moved to `CommandPalette.component.test.ts`, 4 kept) with `palette-states` (3 tests, all kept) | 2071 | 1775 with the component test alone; 30 with the kept tests (`capture.ts` 16, `motion.ts` 8, `search/+page.svelte` 4, `NoMatch.svelte` 2); 20 with the other six search files (`capture.ts` 16, `motion.ts` 4); 0 with `capture`, `tree` and `folder-create` | no loss: the 30 lines are what the old "Enter on a note waits" test ran by accident (Enter ran the "New note" action), and `capture`, `tree` and `folder-create` cover them on purpose; of `CommandPalette.svelte` no line is lost |

## App code touched

One file: `src/lib/search/CommandPalette.svelte` (task 2.7, scroll lock of the page behind the desktop palette; details in
ledger/U2.md). The rule is exercised by `palette-states` › "Opening the palette leaves the page where it was" (e2e); the palette
component tests do not scroll a page behind the overlay.
