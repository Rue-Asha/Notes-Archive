## MODIFIED Requirements

### Requirement: Phone bar
In the touch posture (below 1024 px) the app SHALL show a `navigation` landmark named "Bottom bar" with Home, Folders and Search as glass pills and a separate round "New note" button; the current section SHALL be marked; the bar SHALL be hidden, inert and `aria-hidden` while the editor has focus and return on blur; it SHALL fit 320 px and respect the safe-area insets.

#### Scenario: Phone bar shows three pills and New note
- **WHEN** any app page opens at 390×844
- **THEN** the "Bottom bar" landmark holds Home, Folders and Search and a separate "New note" button, and no sidebar is visible
- **proof:** e2e

#### Scenario: Current section is marked
- **WHEN** Home, `/folders`, a folder page and `/search` are opened in turn
- **THEN** Home, Folders, Folders and Search carry `aria-current` in turn
- **proof:** e2e

#### Scenario: Bar hides while the editor has focus
- **WHEN** the note body is focused on a touch device and then blurred
- **THEN** the bar is hidden, inert and `aria-hidden` while focused and back, focusable, after the blur
- **proof:** e2e

#### Scenario: Bar fits 320 px
- **WHEN** any core page opens at 320 px wide, where the touch posture shows the bar on either project
- **THEN** no box of the bar or the page runs past the right edge and the page does not scroll sideways
- **proof:** e2e ("Scenario: No horizontal page scroll from 320 to 1920 @nightly")

#### Scenario: Bar respects the safe-area insets
- **WHEN** the phone has a notch or a home indicator
- **THEN** the bar keeps clear of the inset areas
- **proof:** manual (Playwright cannot set `env(safe-area-inset-*)`; real hardware)

#### Scenario: Bar stays out of the soft keyboard
- **WHEN** Rue types a note on her phone
- **THEN** the bar is out of the way while the keyboard is open and back when it closes
- **proof:** manual (real hardware: Playwright only emulates phones and has no soft keyboard)

### Requirement: Dialogs and menus
Dialogs, menus and choosers (delete confirm, Move to chooser, icon picker, cover menu, note and folder menus, sort menu) SHALL use the fingerprint primitives with contract behaviour: the delete confirm shows its counts once they are known; the Move to chooser lists Root and then the tree in tree order without the moved folder and its descendants; modal dialogs trap focus; Escape and an outside click cancel; focus returns to the opener.

#### Scenario: Delete confirm shows counts once known
- **WHEN** Delete is chosen for a folder holding 2 folders and 5 notes
- **THEN** the alert dialog is titled "Delete “<name>”?" and says "This deletes 2 folders and 5 notes inside it. This can't be undone." once the counts have loaded, and the confirm button is not active before that
- **proof:** e2e

#### Scenario: Move to chooser starts with Root in tree order
- **WHEN** Move to… is opened for folder "Japan" inside "Reisen"
- **THEN** the chooser lists Root first, then the folders in tree order, without "Japan" and its descendants
- **proof:** e2e

#### Scenario: Modal dialog traps focus and returns it
- **WHEN** a delete confirm is open and Tab is pressed repeatedly, then Escape
- **THEN** focus cycles inside the dialog, Escape cancels, and focus returns to the control that opened it
- **proof:** component

#### Scenario: Outside click cancels a menu or dialog
- **WHEN** a note menu and then a delete confirm are open and the page outside them is clicked
- **THEN** each closes without acting and focus returns to its opener
- **proof:** e2e

### Requirement: Toasts
Notes' toast host SHALL use the fingerprint toast primitive's markup and styles (an inverse card with the message, an error mark and a dismiss button) with Notes' own timing and queue instead of the primitive's: every toast, errors included, SHALL be announced as a polite status and stay about 4 s, and a toast raised right before a redirect SHALL survive onto the next page (decided 2026-11-16).

#### Scenario: Toast is a polite status for about four seconds
- **WHEN** a toast is raised
- **THEN** it appears inside a polite status region and is gone after about 4 s
- **proof:** component

#### Scenario: Toast survives a redirect
- **WHEN** an action raises a toast and then navigates to another page
- **THEN** the toast is visible on the new page
- **proof:** e2e
- **proof:** component
