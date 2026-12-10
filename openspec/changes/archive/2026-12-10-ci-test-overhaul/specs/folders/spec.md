## MODIFIED Requirements

### Requirement: Folder cover
The folder page header SHALL let the user upload or replace a cover photo (stored as WebP in SQLite, at most 16 MB) or remove it; a wrong file type or a too large file SHALL be refused with a toast; removing the cover SHALL leave the header without an image and offer "Add cover" again.

#### Scenario: Upload and replace a folder cover
- **WHEN** a JPEG is chosen with "Add cover" on a folder page, then another with "Change cover"
- **THEN** the header shows the first image, then the second, and only one cover image row exists for the folder
- **proof:** e2e

#### Scenario: Removing the cover brings back Add cover
- **WHEN** "Remove cover" is chosen on a folder page with a cover
- **THEN** the header has no image and offers "Add cover"
- **proof:** e2e

#### Scenario: Wrong cover file is refused with a toast
- **WHEN** a PDF and then a 17 MB image are chosen as cover
- **THEN** the toasts "That file isn't an image" and "That image is too large" appear and no upload request is sent
- **proof:** component

#### Scenario: Server replaces covers and stores them as WebP
- **WHEN** `setFolderCover` runs twice for a folder and then `removeFolderCover`
- **THEN** after each set exactly one `image/webp` row has that `folder_id`, and after removal none
- **proof:** unit

### Requirement: Folder page layout
The folder page SHALL show the path, the cover (with "Add cover" when there is none, and a "Change cover" button opening the cover menu with "Change cover" / "Remove cover" when there is one, source: Rue, gate 7, signed hi-fi), the folder's notes as rows with their absolute edit date ("14 Nov", the year once it is another year's; source: Rue, gate 7, signed hi-fi), the sub-folders with server-provided counts that include sub-folders, the folder's notes newest edited first, "New note", "New folder" and a folder menu with Rename, Move to… and Delete. A section with nothing in it SHALL be omitted; an empty folder SHALL show "Nothing here yet"; counts SHALL use the singular for one; a new "Untitled folder" SHALL appear in the tree and the list without a reload; upload errors SHALL show toasts.

#### Scenario: Folder page shows path, cover, sub-folders and notes
- **WHEN** folder "Kyoto" inside "Reisen/Japan" with a cover, one sub-folder holding two notes and four notes of its own opens
- **THEN** the path links Reisen and Japan, the cover shows, the sub-folder lists "2 notes", and the four notes follow newest edited first
- **proof:** e2e

#### Scenario: Only sub-folders or only notes omits the other section
- **WHEN** a folder with only sub-folders opens, and then a folder with only notes
- **THEN** the first has no Notes section and the second has no Folders section
- **proof:** e2e

#### Scenario: Cover menu adds, changes and removes the cover
- **WHEN** "Add cover" is used on a folder without a cover, then "Change cover" and "Remove cover" from the cover menu
- **THEN** the cover appears and the cover button reads "Change cover", the cover is replaced, and it is gone with "Add cover" back
- **proof:** e2e

#### Scenario: Folder note rows show the absolute date
- **WHEN** a folder holds a note edited on 3 March 2025 and one edited today
- **THEN** their rows read "3 Mar 2025" and today's day and short month without a year
- **proof:** e2e

#### Scenario: Cover upload failure shows a toast
- **WHEN** a cover upload is answered with a server error
- **THEN** a toast says "Couldn't upload — try again" and the page data is not reloaded, so the previous cover state stays
- **proof:** component

#### Scenario: Folder counts read singular
- **WHEN** a folder holds one sub-folder with one note
- **THEN** its counts read "1 folder" and "1 note"
- **proof:** e2e

#### Scenario: New folder appears without reload
- **WHEN** "New folder" is chosen on a folder page
- **THEN** "Untitled folder" appears in the page's Folders section and in the tree without a reload
- **proof:** e2e

#### Scenario: Folder menu offers Rename, Move to and Delete
- **WHEN** the folder menu is opened on a folder page
- **THEN** it offers Rename, Move to… and Delete, and Rename changes the name in the page heading, the path and the tree without a reload
- **proof:** e2e

#### Scenario: Long folder names wrap on the folder page
- **WHEN** a folder with a 120-character name and an unbroken 60-character name opens at 375 px
- **THEN** its heading and its path wrap and nothing scrolls horizontally
- **proof:** e2e
