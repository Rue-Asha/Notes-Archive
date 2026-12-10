# search Specification

## Purpose
TBD - created by archiving change build-notes-archive. Update Purpose after archive.
## Requirements
### Requirement: Full-text search
Search SHALL use SQLite FTS5 over title, body text and tag names with prefix matching, diacritic- and case-insensitive matching (Unicode, not only ASCII) that also treats "ß" as "ss", ranking with title matches first, and a highlighted snippet per result; an empty query SHALL return no results, and no input SHALL cause an error.

#### Scenario: Search finds notes by title, body and tag
- **WHEN** notes have "Kirschblüte" in the title, in the body and as a tag respectively, and "kirschblüte" is searched
- **THEN** all three are returned
- **proof:** unit

#### Scenario: Prefix matches while typing
- **WHEN** "kirsch" is searched
- **THEN** the notes with "Kirschblüte" are returned
- **proof:** unit

#### Scenario: Search ignores diacritics
- **WHEN** "uber" and "cafe" are searched
- **THEN** a note containing "über" and one containing "Café" are returned
- **proof:** unit

#### Scenario: Search treats ß as ss
- **WHEN** "strasse" and "straße" are searched while one note has "Straße" in its body and another has "Strasse" in its title
- **THEN** both searches return both notes
- **proof:** unit

#### Scenario: Snippet keeps the original ß
- **WHEN** "strasse" is searched and the note body reads "Die Straße war leer"
- **THEN** the snippet parts join to text containing "Straße", not "Strasse", with that word marked `hit: true`
- **proof:** unit

#### Scenario: Search ignores case including umlauts
- **WHEN** "ÜBUNG" is searched
- **THEN** a note containing "übung" is returned
- **proof:** unit

#### Scenario: Title matches rank first
- **WHEN** "Kyoto" is in one note's title and only in another note's body
- **THEN** the title match is ranked first
- **proof:** unit

#### Scenario: Snippet highlights the match
- **WHEN** "garten" is searched and a note's body holds "Im Garten blühen Tulpen"
- **THEN** that hit's parts join to a snippet containing "Garten", with exactly the part "Garten" marked `hit: true`
- **proof:** unit

#### Scenario: Special characters never cause an error
- **WHEN** `"`, `*`, `-`, `(`, `a AND`, `NEAR(` and `"kirsch*` are searched
- **THEN** each returns a result list (possibly empty) without throwing
- **proof:** unit

#### Scenario: Empty query returns no results
- **WHEN** "" and "   " are searched without filters
- **THEN** no hits are returned
- **proof:** unit

#### Scenario: Search reflects edits on save
- **WHEN** a note's body is changed with `updateNote` from "Apfel" to "Birne" and its tags set to "Obst"
- **THEN** "birne" and "obst" find it and "apfel" doesn't
- **proof:** unit

### Requirement: Command palette
After a failed search the palette SHALL forget the term it had answered before, so typing back to that term shows neither the old hits nor "No notes match" until the new answer arrives.

#### Scenario: Typing back to an answered term after a failure does not claim there are no matches
- **WHEN** "beta" answered, "betax" fails, and "beta" is typed again with its answer pending
- **THEN** no hit and no "No notes match" shows until the answer arrives
- **proof:** component

### Requirement: Search page
`/search?q=…` SHALL list the results of the query as note cards with snippets, with folder (including sub-folders) and tag filters that combine and are reflected in the URL; filters without a query SHALL list all notes matching the filters.

#### Scenario: Search page lists results for the query in the URL
- **WHEN** `/search?q=garten` opens
- **THEN** the input holds "garten" and the matching notes are listed as cards with highlighted snippets
- **proof:** e2e

#### Scenario: Folder filter includes sub-folders
- **WHEN** the folder filter "Reisen" is chosen while notes match in "Reisen", "Reisen/Japan" and "Küche"
- **THEN** the notes from "Reisen" and "Reisen/Japan" are listed and the one from "Küche" isn't
- **proof:** e2e

#### Scenario: Folder and tag filters combine and stay in the URL
- **WHEN** a folder filter and a tag filter are chosen, the page reloads, and the browser goes back once
- **THEN** the URL holds `q`, `folder` and `tag`, the reloaded page shows only notes matching all three, and back removes the tag filter
- **proof:** e2e

#### Scenario: Search page with only filters lists matching notes
- **WHEN** `/search?tag=<Reise id>` opens without a query
- **THEN** every note tagged Reise is listed, newest edit first
- **proof:** e2e

#### Scenario: Server filters without a query by folder subtree and tag
- **WHEN** `searchNotes({ q: '', folderId, tagId })` runs
- **THEN** it returns every note in that folder or its descendants with that tag, by last edited, with empty snippet parts
- **proof:** unit

### Requirement: Palette on the fingerprint
The command palette SHALL keep its contract behaviour on the fingerprint look: Cmd/Ctrl+K opens it anywhere outside an editor selection; empty, it SHALL show Recent and Actions; while typing it SHALL show at most 8 hits with highlighted snippets and "See all results"; on touch opening it SHALL add a history entry so Back closes it, and the page underneath SHALL neither scroll nor move while it opens, is open or closes; closing it SHALL restore the editor selection; Cmd/Ctrl+K on an editor selection SHALL edit the link instead.

#### Scenario: Empty palette shows Recent and Actions
- **WHEN** the palette opens with an empty input and five notes exist
- **THEN** it shows a Recent group with the most recently edited notes and an Actions group with "New note" and "New folder"
- **proof:** e2e

#### Scenario: Typing shows at most eight highlighted hits
- **WHEN** a query matching twelve notes is typed
- **THEN** the palette shows eight hits with the match highlighted and a "See all results" entry
- **proof:** e2e

#### Scenario: Back closes the palette on touch
- **WHEN** the palette is opened from the phone bar's Search and the browser goes back
- **THEN** the palette closes and the page underneath keeps its URL
- **proof:** e2e

#### Scenario: Opening the palette leaves the page where it was
- **WHEN** Home is scrolled 300 px at 390 and at 768 px wide, the dock's Search is tapped, the wheel turns over the palette, and Escape closes it
- **THEN** the search field has the focus and the page stays at 300 px throughout
- **proof:** e2e

#### Scenario: Closing the palette restores the editor selection
- **WHEN** text is selected in the body, the palette is opened with the Search entry and closed with Escape
- **THEN** the same text is selected in the body
- **proof:** e2e ("Scenario: Palette keeps the editor's selection and content")

#### Scenario: Cmd or Ctrl+K on a selection edits the link
- **WHEN** text is selected in the body and Cmd/Ctrl+K is pressed
- **THEN** the link field opens for the selection and the palette does not open
- **proof:** e2e ("Scenario: Cmd or Ctrl+K on a selection edits the link")

### Requirement: Search page states
`/search` SHALL hold the query, the folder filter (including sub-folders) and the tag filter in a shareable URL — replacing the history entry 200 ms after typing stops and pushing one on a filter change — and list at most 50 results; it SHALL show an idle hint without query and filters, "No notes match “<q>”" for a query without hits, "No results" for filters without hits, and "1 result" in the singular; long queries SHALL wrap and typed text SHALL survive a reload. The Folder and Tag filters SHALL be compact pills (an icon, the label over the chosen value in small type, a chevron; charcoal when set) with the native picker lying invisible over each at 16 px so a tap on a phone opens it without zooming the page (source: Rue, gate 7, signed hi-fi).

#### Scenario: Typing replaces the URL after 200 ms
- **WHEN** "kyoto" is typed into the search field
- **THEN** about 200 ms after the last key the URL holds `q=kyoto` and the history length did not grow
- **proof:** e2e

#### Scenario: Changing a filter pushes a history entry
- **WHEN** a folder filter is chosen and then the browser goes back
- **THEN** the first step added a history entry with `folder=<id>` and Back restores the unfiltered results
- **proof:** e2e

#### Scenario: Idle search page shows the hint
- **WHEN** `/search` opens with no query and no filters
- **THEN** it shows the idle hint and no results list
- **proof:** e2e

#### Scenario: Query without hits says No notes match
- **WHEN** `/search?q=zzzz` opens
- **THEN** it says "No notes match “zzzz”"
- **proof:** e2e

#### Scenario: Filters without hits say No results
- **WHEN** `/search` opens with a tag filter whose notes are all outside the chosen folder
- **THEN** it says "No results"
- **proof:** e2e

#### Scenario: One result reads singular
- **WHEN** a query matches exactly one note
- **THEN** the count reads "1 result"
- **proof:** e2e

#### Scenario: Results stop at fifty
- **WHEN** a query matches 60 notes
- **THEN** the page lists 50 results
- **proof:** e2e

#### Scenario: Filters are compact pills over a 16 px picker
- **WHEN** `/search` opens on phone and desktop and the folder "Reisen" is chosen
- **THEN** each filter's select is at least 16 px and invisible, the pill's value text is smaller than 16 px and the pill at most 64 px tall, and the Folder pill then reads "Reisen" on the charcoal pill while Tag reads "Any tag"
- **proof:** e2e

#### Scenario: Long query wraps and survives a reload
- **WHEN** a 200-character query is typed at 375 px and the page is reloaded
- **THEN** the field keeps the text, nothing scrolls horizontally, and the same results show
- **proof:** e2e

