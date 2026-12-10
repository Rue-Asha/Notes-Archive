## MODIFIED Requirements

### Requirement: Note page
The note page SHALL show an optional icon (emoji picker; click to change or remove), a large multi-line title, the properties (icon, Folder chooser, Tags, Pinned) in a glass bar under the title, collapsible, and then the body on the white card; on the phone the properties SHALL start collapsed into one summary line (folder path · tag count) that expands on tap; each property change SHALL save immediately; untitled notes SHALL read "Untitled" in entries, the tree and the tab title.

#### Scenario: Note page shows icon, title and body
- **WHEN** a note with icon 🌿, title "Garten" and a body paragraph opens
- **THEN** the page shows the icon, the title as the page's level-1 heading field, and the paragraph in the editor below
- **proof:** e2e

#### Scenario: Pick, change and remove the note icon
- **WHEN** "Add icon" is clicked and 📚 is picked, then the icon is clicked and 🌿 picked, then the icon is clicked and "Remove icon" chosen
- **THEN** after each step and a reload the stored icon is 📚, then 🌿, then none
- **proof:** e2e

#### Scenario: Emoji picker is usable on phone
- **WHEN** the emoji picker opens on phone
- **THEN** it fits inside the viewport, its search filters emoji by keyword ("book" shows 📚), and tapping one sets the icon
- **proof:** e2e

#### Scenario: Untitled note's tab title reads Untitled
- **WHEN** a note without a title is open
- **THEN** the document title starts with "Untitled"
- **proof:** e2e

#### Scenario: Very long title wraps
- **WHEN** a 200-character title is typed on phone
- **THEN** the title wraps onto several lines inside the column and nothing scrolls horizontally
- **proof:** e2e

#### Scenario: Properties show under the title
- **WHEN** a note opens at 1280×800
- **THEN** the properties Folder, Tags and Pinned are expanded between the title and the body, and one control collapses and expands them with `aria-expanded`
- **proof:** e2e

#### Scenario: Properties collapse into a summary on the phone
- **WHEN** a note in "Reisen/Japan" with three tags opens at 390×844
- **THEN** the properties show one summary line with the folder path and "3 tags", and tapping it expands them
- **proof:** e2e

#### Scenario: Property changes save at once
- **WHEN** the folder, a tag and the pin are changed on the note page
- **THEN** each change is stored before the next one is made, without typing in the body
- **proof:** e2e

#### Scenario: The tag field has the hairline border of the chips beside it
- **WHEN** a note with a tag opens
- **THEN** the "Add a tag" field's border is the fingerprint `--ring-hairline`, not the heavier `--ring-control`
- **proof:** e2e

#### Scenario: Many tags wrap without horizontal scroll
- **WHEN** a note with 40 tags, some 40 characters long, opens at 320 px with the properties expanded
- **THEN** the tags wrap onto several lines and nothing scrolls horizontally
- **proof:** e2e

#### Scenario: Long folder path stays readable in the properties
- **WHEN** a note twelve folders deep opens on the phone
- **THEN** the summary line and the Folder row shorten or wrap the path inside the card, and the full path is available as the chooser's accessible name
- **proof:** e2e

#### Scenario: Note without tags shows no tag count
- **WHEN** a note without tags opens on the phone
- **THEN** the summary line shows the folder path and no tag count
- **proof:** e2e

### Requirement: Note cards
A single long unbreakable tag SHALL be clipped inside the card's meta line, never past the card or into the time. The tag field SHALL use the hairline ring.

#### Scenario: The tag field has the hairline border of the chips beside it
- **WHEN** a note with a tag opens
- **THEN** the "Add a tag" field's box-shadow is `--ring-hairline`
- **proof:** e2e

### Requirement: Save status
The note page SHALL show "Saving…" and "Saved"; a failed save SHALL turn the status into the actionable "Couldn't save — try again" plus one toast per run of failures; a note deleted elsewhere SHALL show "This note was deleted" and saving SHALL stop. The status SHALL NOT be a live region.

#### Scenario: Save status shows Saving and Saved
- **WHEN** text is typed in the body
- **THEN** the status reads "Saving…" while the save runs and "Saved" after it
- **proof:** e2e
- **proof:** component

#### Scenario: Failed saves show one toast and a retry status
- **WHEN** three saves in a row fail and the status is then activated
- **THEN** exactly one toast "Couldn't save — try again" appeared, the status reads "Couldn't save — try again" as a button, and activating it saves again
- **proof:** e2e

#### Scenario: Saving stops after the note was deleted elsewhere
- **WHEN** the open note is deleted in another tab and the body is edited
- **THEN** the status reads "This note was deleted" and no further save request is sent
- **proof:** e2e

#### Scenario: Save status is not a live region
- **WHEN** the save status is inspected
- **THEN** neither it nor an ancestor has `aria-live` or a `status` role
- **proof:** e2e
- **proof:** component
