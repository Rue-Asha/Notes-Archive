# shell Specification

## Purpose
TBD - created by archiving change build-notes-archive. Update Purpose after archive.
## Requirements
### Requirement: Wide layouts
At 1100 px and wider the note column SHALL widen to 1.5 × `--measure` (102ch) plus the card's padding (32 px a side), fill the frame's content column at 1280 px, grow toward that cap when the sidebar is folded, and stay centred in the content area; below 1100 px it stays at `--measure` plus padding.

#### Scenario: Note column is capped and centred on wide screens
- **WHEN** a note opens at 1600×900, the sidebar is folded and unfolded
- **THEN** the column fills the content area, never exceeds the cap, is wider than 1.25 × `--measure` plus padding while folded, and stays centred
- **proof:** e2e

### Requirement: Tree sort preference
The user SHALL be able to choose how the folder tree is ordered, and the choice SHALL be stored on the server so it applies on every device and in the first server render. The modes are `mixed` (default: folders by natural name order, notes by last edited), `name` (folders and notes by natural name order, untitled notes by "Untitled"), `edited` (folders and notes by last edited, newest first; a folder's time is the latest edit of any note inside it, else its own update time) and `created` (folders and notes by creation time, newest first). The mode applies at every level of the tree and to nothing else. An unknown mode SHALL be refused with 400 and change nothing.

#### Scenario: Reading the preference defaults to mixed
- **WHEN** nothing was ever stored
- **THEN** the preference reads `mixed`
- **proof:** unit

#### Scenario: The preference survives a restart
- **WHEN** `name` is stored, the database is closed and opened again
- **THEN** the preference reads `name` and `getTree` follows it
- **proof:** unit

#### Scenario: Each mode orders folders and notes
- **WHEN** a tree with folders and notes of different names, edit times and creation times is read in each mode
- **THEN** folders and notes are ordered as the mode defines, at every nesting level
- **proof:** unit

#### Scenario: An edited note lifts its folder
- **WHEN** the mode is `edited` and a note deep inside the older of two folders is edited
- **THEN** that folder and its ancestors sort before the other folder
- **proof:** unit

#### Scenario: An unknown mode is refused
- **WHEN** the settings endpoint receives `{ "treeSort": "random" }`
- **THEN** it answers 400 and the stored preference is unchanged
- **proof:** unit

#### Scenario: First render uses the stored sort
- **WHEN** `edited` is stored and the app is loaded
- **THEN** the layout data's tree is already in that order, without a client-side change after load
- **proof:** unit

### Requirement: Focus tree
In the pointer posture (1024 px and up) the app SHALL show a `navigation` landmark named "Sidebar" with Home, Search (opens the palette), New note, the folder tree, the tags list and the sort picker. Opening a folder (its name in the tree, or any link to it) SHALL show its page in the frame and focus the tree on it: a path row at the top with each ancestor as a link up, and that folder's subtree below, indented from the focused level. At the top level there SHALL be no path row. Untitled notes SHALL read "Untitled"; with no folders the tree SHALL show "No folders yet" with a "New folder" action.

#### Scenario: Opening a folder focuses the tree on it
- **WHEN** folder "Kyoto" inside "Reisen/Japan" is opened by its name in the tree at 1280×800
- **THEN** the URL is `/folders/<kyoto>`, the path row holds links "Reisen" and "Japan", and Kyoto's sub-folders and notes sit at the first indent level below it
- **proof:** e2e

#### Scenario: Path row links go up
- **WHEN** "Japan" is clicked in the path row while the tree is focused on "Kyoto"
- **THEN** Japan's folder page opens and the tree is focused on Japan
- **proof:** e2e

#### Scenario: Top level has no path row
- **WHEN** Home or `/folders` opens on desktop
- **THEN** the tree shows the top-level folders and there is no path row
- **proof:** e2e

#### Scenario: Deep path shortens the middle
- **WHEN** a folder twelve levels deep is focused
- **THEN** the path row shows the first and the nearest ancestors with the middle collapsed into one control, that control reveals every ancestor's full name, and the sidebar does not scroll horizontally
- **proof:** e2e

#### Scenario: Long names stay readable in the tree
- **WHEN** a folder with a 120-character name and an unbroken 60-character name is in the focused subtree and the path row
- **THEN** each wraps or shortens inside the sidebar width and its full name is available as its accessible name or tooltip
- **proof:** e2e

#### Scenario: Deleting the focused folder moves the focus up
- **WHEN** the folder the tree is focused on is deleted
- **THEN** the tree is focused on its parent, or on the top level for a top-level folder
- **proof:** e2e

#### Scenario: Empty tree offers New folder
- **WHEN** no folders exist
- **THEN** the tree shows "No folders yet" with a "New folder" action
- **proof:** e2e

#### Scenario: Untitled note in the tree reads Untitled
- **WHEN** a note without a title is in the focused subtree
- **THEN** its tree row reads "Untitled"
- **proof:** e2e

### Requirement: Tree follows the open note
Opening a note from anywhere (tree, folder page, Home, search, palette) SHALL focus the tree on the note's folder and mark the note's row `aria-current="page"`.

#### Scenario: Opening a note from search focuses its folder
- **WHEN** a note in "Reisen/Japan" is opened from the palette, from `/search` and from Home
- **THEN** each time the tree is focused on "Japan" and the note's row carries `aria-current="page"`
- **proof:** e2e

#### Scenario: Top-level note shows the top level
- **WHEN** a note without a folder is opened
- **THEN** the tree shows the top level with no path row and the note's row is current
- **proof:** e2e

#### Scenario: Moving the open note moves the focus
- **WHEN** the open note is moved to "Island" with Move to…
- **THEN** the tree is focused on "Island" without a reload and the note's row is current there
- **proof:** e2e

#### Scenario: Deleting the open note keeps its folder focused
- **WHEN** the open note in "Japan" is deleted
- **THEN** Japan's folder page opens and the tree stays focused on "Japan"
- **proof:** e2e

### Requirement: Tree expansion and keyboard
The tree header SHALL hold one button, "Expand all folders" / "Collapse all folders", that opens or closes every folder of the shown level through the chevrons' open state; it is absent when no folder has content.

#### Scenario: One control expands and collapses every folder of the tree
- **WHEN** it is activated from the keyboard and again by click
- **THEN** every folder opens and closes, the button keeps the focus, and the arrow keys still walk the tree
- **proof:** e2e

### Requirement: Tree rail
One control SHALL fold the sidebar (17.5rem, 280 px at the default root size) into a 60 px rail and back (the signed hi-fi's sizes); the state SHALL be remembered per browser and applied on first render without a flash; the toggle SHALL expose its expanded state; the rail's Home, Search, New note and expand controls SHALL keep accessible names. When browser storage is unavailable the sidebar SHALL be expanded.

#### Scenario: One control folds the tree into a rail
- **WHEN** the sidebar's fold control is clicked
- **THEN** the 280 px sidebar becomes the 60 px rail, the control's `aria-expanded` is false, and clicking it again restores the 280 px tree with `aria-expanded` true
- **proof:** e2e

#### Scenario: Rail state survives a reload without a flash
- **WHEN** the rail is folded and the page is reloaded
- **THEN** the server-rendered document already shows the rail before hydration, and no layout shift happens after it
- **proof:** e2e

#### Scenario: Storage unavailable falls back to expanded
- **WHEN** `localStorage` throws on access and a page opens
- **THEN** the sidebar is expanded and no error surfaces
- **proof:** e2e

#### Scenario: Rail controls keep accessible names
- **WHEN** the rail is folded
- **THEN** Home, Search, New note and the expand control are reachable by role and name
- **proof:** e2e

### Requirement: Tags list
Tags SHALL sit below the tree on desktop and after the folders on `/folders`, each with its note count and linking to its tag page; on a tag page that tag's row SHALL be the current one (`aria-current="page"`, the charcoal pill) and keep its count (source: Rue, gate 7, signed hi-fi); the section SHALL be absent when no tags exist; counts SHALL update without a reload.

#### Scenario: Tags sit below the tree with counts
- **WHEN** tags "Übung" (2 notes) and "Reise" (1 note) exist on desktop
- **THEN** a Tags section below the tree lists both with counts 2 and 1, linking to `/tags/<id>`
- **proof:** e2e

#### Scenario: Tags follow the folders on the phone
- **WHEN** `/folders` opens on the phone with folders and tags
- **THEN** the Tags section comes after the folders and lists every tag with its count
- **proof:** e2e

#### Scenario: The open tag is the current row
- **WHEN** the page of tag "Übung" (2 notes) opens on desktop
- **THEN** its row in the sidebar's Tags list has `aria-current="page"` and still shows 2, and no other tag row is current
- **proof:** e2e

#### Scenario: Tags section is absent without tags
- **WHEN** no note has a tag
- **THEN** neither the sidebar nor `/folders` shows a Tags section
- **proof:** e2e

#### Scenario: Tag counts update without reload
- **WHEN** tag "Reise" is added to a second note on its note page
- **THEN** the Tags section shows 2 for "Reise" without a page reload
- **proof:** e2e

### Requirement: Tree sort picker
A quiet icon button with a menu SHALL sit in the tree header on desktop and on `/folders` on the phone, offering the four modes `mixed`, `name`, `edited` and `created` with the English labels fixed at gate 5, marking the current mode; choosing one SHALL re-sort the tree without reload and save it with `PATCH /api/settings`. A failed save SHALL show a toast and restore the previous mode. The sort SHALL affect only the tree and `/folders`.

#### Scenario: Sort picker marks the current mode
- **WHEN** the sort button is opened
- **THEN** a menu lists four modes and exactly the stored one is checked
- **proof:** e2e

#### Scenario: Choosing a mode re-sorts and persists
- **WHEN** the mode for last edited is chosen
- **THEN** the tree re-orders without a reload, and after a reload the same mode is checked and the order holds
- **proof:** e2e

#### Scenario: Failed sort save reverts with a toast
- **WHEN** `PATCH /api/settings` fails while a new mode is chosen
- **THEN** a toast reports the failure and the previous mode and order return
- **proof:** e2e

#### Scenario: Sort leaves the other lists alone
- **WHEN** the sort is set to name
- **THEN** a folder page, Home, a tag page and `/search` keep their own orders
- **proof:** e2e

#### Scenario: Sort picker on the phone lives on the Folders page
- **WHEN** `/folders` opens on the phone
- **THEN** the sort button is there and changing the mode re-sorts the folder list
- **proof:** e2e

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

### Requirement: Folders page
`/folders` SHALL be a UI-only page using layout data only, showing "New folder" and the sort button under the counts in the head, then the top-level folders with their counts, then the tags as chips with their note counts (as in the signed hi-fi); it SHALL replace the Folders drawer. On desktop it SHALL render with the tree at the top level.

#### Scenario: Folders page lists top-level folders with counts, then tags
- **WHEN** `/folders` opens on the phone with two top-level folders (one holding 3 notes, 1 of them in a sub-folder) and two tags
- **THEN** the head holds "New folder" and the sort button, and below it the page lists the two folders with "3 notes" and "0 notes", then the Tags section
- **proof:** e2e

#### Scenario: Folders pill opens the Folders page
- **WHEN** "Folders" is tapped in the phone bar
- **THEN** the URL becomes `/folders` and no dialog opens
- **proof:** e2e

#### Scenario: No folders shows No folders yet
- **WHEN** `/folders` opens with no folders
- **THEN** it shows "No folders yet" with "New folder"
- **proof:** e2e

#### Scenario: New folder from the Folders page
- **WHEN** "New folder" is chosen on `/folders`
- **THEN** an "Untitled folder" appears at the top level of the list and in the tree without a reload
- **proof:** e2e

#### Scenario: Desktop Folders page shows the tree at the top level
- **WHEN** `/folders` opens at 1280×800
- **THEN** the page renders the folder list and the sidebar tree is at the top level with no path row
- **proof:** e2e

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

