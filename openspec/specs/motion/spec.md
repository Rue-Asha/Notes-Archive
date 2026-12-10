# motion Specification

## Purpose
TBD - created by archiving change build-notes-archive. Update Purpose after archive.
## Requirements
### Requirement: Quiet editor
While typing in the editor nothing SHALL animate, and the editor menus that typing or a selection opens (slash menu, bubble toolbar) SHALL open without animation; the block menu, opened from the drag handle, opens softly like every other menu (Requirement: Things the user makes move).

#### Scenario: Typing in the editor runs no animations
- **WHEN** a sentence is typed into a note body
- **THEN** `document.getAnimations()` holds no animation whose target is inside the editor or the note page
- **proof:** e2e

### Requirement: Motion on real devices
The fingerprint motion set (press feedback, the gliding current pill, the pinned reorder) and the app's own motion (rows arriving, leaving and making room, menus and dialogs opening and closing) SHALL feel smooth and calm on Rue's phone and desktop; navigation and the command palette SHALL stay instant.

#### Scenario: Motion feels smooth on real devices
- **WHEN** Rue navigates Home → folder → note and back, switches phone-bar sections, creates, renames, moves, pins and deletes notes and folders, reorders a pinned note, opens the palette, menus and dialogs on her phone and desktop
- **THEN** presses, the pill, the reorder, arriving and leaving rows and opening menus and dialogs look smooth and short, navigation and the palette are instant, and nothing animates while she types
- **proof:** manual (visual judgement on real hardware at Gate 7)

### Requirement: Things the user makes move
What the user makes happen SHALL move briefly, with only `transform` and `opacity`, timed by the fingerprint motion tokens (Rue, 2026-11-16): a row she creates in the tree, a folder list, a folder's notes, the Home lists or a tag page SHALL settle in (opacity and a 6 px drop with a scale from 0.98, `--motion-glide`, `--ease-out`), including the first row that replaces an empty state; a removed row SHALL fade and shrink a touch in `--motion-quick`; the rows that stay SHALL glide to their new place when one is added, removed, renamed into another position, moved or pinned (`--motion-glide`, `--ease-in-out`). Menus and popovers (note, card, folder, block and sort menus) SHALL open with a fade and a scale from 0.97 out of their trigger's side in `--motion-quick` (160 ms) and close in three quarters of that; dialogs and sheets SHALL fade and rise (a bottom sheet from its edge, a centred dialog by a few pixels and from 0.97) in 160–260 ms. Pressed rows SHALL darken and pressed pills scale (`data-press`). Navigation, a folder opened by its chevron, the command palette, the slash menu and the bubble toolbar SHALL stay instant, and under `prefers-reduced-motion` all of this SHALL be instant.

#### Scenario: Navigation stays instant
- **WHEN** one folder page links to another in-app
- **THEN** no list row animates
- **proof:** e2e

#### Scenario: Reduced motion makes all of it instant
- **WHEN** the browser reports `prefers-reduced-motion: reduce`, a folder is created, a pinned note is moved down, pages are navigated and the delete dialog is opened
- **THEN** no element animation runs and the dialog has no transition
- **proof:** e2e

