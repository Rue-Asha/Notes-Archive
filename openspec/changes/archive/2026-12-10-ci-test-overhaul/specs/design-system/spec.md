## MODIFIED Requirements

### Requirement: Redesign mockups
The gate-4 wireframes and gate-5 hi-fi mockups SHALL live under `/__mockups/redesign/*`, answer 404 without `NOTES_ARCHIVE_TEST=1`, load the vendored fingerprint and none of the old global styles, and render from static fixtures that include a worst-case set (selected with `?data=worst`) and mocked pin order and tree sort. Wireframes SHALL be greyscale (fingerprint type scale and spacing, neutral roles only, no accent, imagery, shadows or decoration). Hi-fi mockups SHALL render every state the contract lists with English copy. No hi-fi work starts before gate 4 is signed off, and no build unit starts before gate 5 is signed off.

#### Scenario: Redesign mockups are hidden without the test flag
- **WHEN** a `/__mockups/redesign/*` page is requested on a server without the test flag
- **THEN** it answers 404
- **proof:** unit

#### Scenario: Wireframes carry no colour
- **WHEN** Rue reviews the wireframe screenshots
- **THEN** every screen's primary action and main content can be identified without colour, and Rue signs off gate 4
- **proof:** manual (visual judgement; only Rue can sign off gate 4)

#### Scenario: Hi-fi mockups render every contract state
- **WHEN** the hi-fi screenshots, the master icon and the fresh-context review are presented
- **THEN** every state the contract lists is rendered, the reviewer's findings are fixed or accepted with a reason, and Rue signs off gate 5
- **proof:** manual (visual judgement; fresh-context review and Rue's sign-off)

#### Scenario: Built screens match the signed-off hi-fi
- **WHEN** the built screens are compared with the gate-5 mockups at 375, 768 and 1280 px
- **THEN** layout, type, accent and component treatment match
- **proof:** manual (visual judgement at gate 7)

### Requirement: Vendored fingerprint
The app SHALL consume Design-System fingerprint 2.0.0 only through `Design-System/scripts/sync.sh <app-path>`: the runtime files in `src/lib/styles/fingerprint/`, `DESIGN.md`, `DESIGN.json` and `DESIGN-reference.md` at the repo root, the guard scripts and `banned.md` in `scripts/fingerprint/`, the fonts in `static/fonts/fingerprint/`, and `fingerprint.lock` with the version and file hashes. Vendored files SHALL NOT be edited here; fingerprint changes go to Design-System `requests.md`. `proof` SHALL run `check-slop` and `check-drift` before its other steps. Every app page SHALL render with `<html lang="en" data-accent="slate">` and SHALL load no resource from another origin.
`check-slop` SHALL run directly, with no baseline: the baseline filter that tolerated the violations recorded at sync time was removed with the old styles in 21.3, so its scenario is gone too.

#### Scenario: Proof runs the fingerprint guards
- **WHEN** the `proof` script in `package.json` is read
- **THEN** it runs `check-slop` and `node scripts/fingerprint/check-drift.mjs` before `npm run check`, and `fingerprint.lock` names version 2.0.0
- **proof:** unit

#### Scenario: Vendored files match the lock
- **WHEN** `proof` runs on a tree where every vendored file is unchanged
- **THEN** `check-drift` reports that every file matches lock v2.0.0, and a changed vendored file makes it fail naming that file
- **proof:** unit (`scripts/proof-guards.test.ts` runs `check-drift` on the tree and on a copy with one changed file; `proof` also runs it as its second step)

#### Scenario: App pages load nothing from other origins
- **WHEN** Home, `/folders`, a deep folder page, a long note, `/search` and a tag page are opened with the worst-case seed
- **THEN** no request leaves the app's origin, and the fingerprint's display and text font files are requested from `/fonts/fingerprint/` on the app's origin and answer 200
- **proof:** e2e

### Requirement: App icon
The app SHALL serve the Notes Archive icon from the fingerprint's icon family: a master `icons/Notes-Archive/icon.svg` designed at gate 5 in Design-System (glyph from the app's main jobs, slate field) and rendered by `build-icons.mjs`, vendored by `sync.sh` into `static/` (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`), with the link tags, a `theme-color` meta tag and `static/manifest.webmanifest` in place.

#### Scenario: Icon files are served
- **WHEN** `static/` is read
- **THEN** `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` and `icon-maskable-512.png` exist and each carries the signature of its image format, and `manifest.webmanifest` exists
- **proof:** unit

#### Scenario: Manifest references existing icons
- **WHEN** `static/manifest.webmanifest` is parsed
- **THEN** it has `name`, `short_name`, `theme_color` and `background_color`, lists a 192 px, a 512 px and a maskable 512 px icon, and each listed file exists in `static/`
- **proof:** unit

#### Scenario: Head carries the icon links
- **WHEN** the `<head>` of `src/app.html` is read
- **THEN** it links `/favicon.svg`, `/favicon.ico` (32x32), `/apple-touch-icon.png` and `/manifest.webmanifest` and has one `theme-color` meta tag
- **proof:** unit

#### Scenario: Icon belongs to the family and reads as Notes Archive
- **WHEN** the icon sheet of all apps is shown at 16, 32, 180 and 512 px
- **THEN** Notes Archive's icon reads as part of the family and can be told apart at 16 px
- **proof:** manual (visual judgement: fresh-context review and Rue's gate-5 sign-off)

#### Scenario: Home-screen shortcut shows the icon
- **WHEN** Rue adds the app to her phone's home screen
- **THEN** the shortcut shows the Notes Archive icon, not a blank or screenshot tile
- **proof:** manual (real hardware: Playwright has no home screen)

### Requirement: Accessibility floor
Every screen SHALL meet WCAG 2.2 AA, including target size of at least 24 by 24 CSS px and a visible focus indicator that is not obscured, SHALL respect `prefers-reduced-motion`, and SHALL not scroll horizontally at any width from 320 to 1920 px.

#### Scenario: No horizontal page scroll from 320 to 1920
- **WHEN** Home, `/folders`, a deep folder page, a long note, `/search` with results and a tag page open with worst-case data at 320, 375, 768, 1280 and 1920 px
- **THEN** no page is wider than its viewport
- **proof:** e2e

#### Scenario: Reduced motion removes movement
- **WHEN** the browser reports `prefers-reduced-motion: reduce` and the user creates a folder, reorders pinned notes, navigates and opens the delete dialog
- **THEN** no element animation runs and the dialog has no transition; changes are instant
- **proof:** e2e ("Scenario: Reduced motion makes all of it instant")

#### Scenario: WCAG 2.2 AA review passes
- **WHEN** the built screens are reviewed against WCAG 2.2 AA at gate 7
- **THEN** no AA failure remains open
- **proof:** manual (expert review; contrast in context, semantics and reading order need judgement)

## REMOVED Requirements

### Requirement: Chrome cursor
**Reason**: Cursor and `user-select` are computed CSS values, and the e2e suite no longer asserts CSS (S10); the three scenarios read `getComputedStyle` on headings, rows, menu items and dialog text and double-click chrome text.
**Migration**: None for the cursor and selection rules (CSS only). The note page's single `contenteditable` element is no longer asserted anywhere; `editor(page)` still reaches the body through its label "Note body".

## ADDED Requirements

### Requirement: Layout and accessibility smoke
The e2e suite SHALL check layout with one overflow smoke in the phone and the desktop project and with `@axe-core/playwright` on the core pages (Home, `/folders`, a deep folder page, a long note, `/search`, a tag page, and the open Note actions menu); it SHALL NOT assert computed CSS values, token values, element geometry for its own sake, animation durations or screenshots. Axe SHALL run the WCAG 2 A, AA, 2.1 AA and 2.2 AA rules with `target-size` (off by default) and `landmark-unique` switched on; a serious or critical finding that the app has is excluded by rule and selector in the test with a one-line reason, not fixed here. Tokens and raw styles stay guarded by `check-slop` and `check-drift` in `proof`. Reduced-motion behaviour that changes what a user can do SHALL stay tested.

#### Scenario: Core pages do not scroll sideways
- **WHEN** Home, `/folders`, a deep folder page, a long note, `/search` and a tag page are opened with the worst-case seed in the `phone` and the `desktop` project
- **THEN** on each the document's `scrollWidth` is at most its `clientWidth` and no box outside a user-scrollable ancestor runs past the right edge
- **proof:** e2e

#### Scenario: Core pages have no serious accessibility violations
- **WHEN** axe-core runs on those pages and on Home with the Note actions menu open
- **THEN** it reports no violation of impact `serious` or `critical`, no target under 24 by 24 CSS px without the spacing exception and no landmark repeated with the same role and name, apart from the exclusions named in the test with a reason
- **proof:** e2e
