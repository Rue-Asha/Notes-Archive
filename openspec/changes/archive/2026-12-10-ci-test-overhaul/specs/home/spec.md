## MODIFIED Requirements

### Requirement: Home desk
Home SHALL be the desk: a search entry that opens the command palette, "New note", Pinned in Rue's order (only when a note is pinned) and Recently edited (the 8 most recently updated notes). Top-level folders SHALL NOT be on Home. With no notes, whether or not folders exist, Home SHALL show the welcome state "Write your first note" with "New note". Counts SHALL use the singular for one. The kicker above the title SHALL read "Home — <weekday> <day> <month>" ("Tuesday 17 November") in the reader's own time zone, and SHALL turn over at local midnight (source: Rue, gate 7, signed hi-fi).

#### Scenario: Home shows search, New note, Pinned and Recently edited
- **WHEN** Home opens with two pinned notes among ten notes
- **THEN** it shows a search entry, "New note", a region named "Pinned" and a region named "Recently edited"
- **proof:** e2e

#### Scenario: The Home kicker names the reader's day
- **WHEN** Home is open in a browser whose local time is 23:59 on Monday 2 March, and a minute passes
- **THEN** the kicker reads "Monday 2 March", whatever the server's clock and time zone say, and then "Tuesday 3 March" without a reload
- **proof:** e2e

#### Scenario: Home search entry opens the palette
- **WHEN** the search entry on Home is activated by click and by keyboard
- **THEN** the command palette opens with its input focused
- **proof:** e2e

#### Scenario: Home has no folders
- **WHEN** Home opens with two top-level folders and notes in them
- **THEN** Home's main content has no Folders region and no folder links
- **proof:** e2e

#### Scenario: Recently edited shows the eight latest notes
- **WHEN** ten notes with distinct update times exist
- **THEN** the "Recently edited" region shows exactly the eight most recently updated, newest first
- **proof:** e2e

#### Scenario: No notes shows the welcome state even with folders
- **WHEN** Home opens with two folders and no notes
- **THEN** it shows "Write your first note" with "New note", and no Pinned or Recently edited region
- **proof:** e2e

#### Scenario: Pinned is absent without pins
- **WHEN** notes exist but none is pinned
- **THEN** Home has no "Pinned" region
- **proof:** e2e

#### Scenario: One pinned note has no reorder controls
- **WHEN** exactly one note is pinned
- **THEN** its entry has no drag handle and its menu offers no Move up or Move down
- **proof:** e2e

#### Scenario: One note reads singular
- **WHEN** the archive holds exactly one note
- **THEN** every count on Home reads "1 note", never "1 notes"
- **proof:** e2e
