## MODIFIED Requirements

### Requirement: Inline files
Dropping a non-image file or choosing "/file" SHALL upload it as-is (up to 16 MB, empty files allowed, the filename with umlauts and spaces preserved) and insert a file card with type icon, name and size; clicking the card SHALL open the file in a new tab (PDFs display in the browser), with a download fallback; larger files SHALL be refused with "Files can be up to 16 MB".

#### Scenario: Drop a file to insert a file card
- **WHEN** a PDF named "Mietvertrag Köln.pdf" is dropped onto the editor
- **THEN** a file card shows a PDF icon, "Mietvertrag Köln.pdf" and its size, and the stored content holds a `fileCard` node
- **proof:** e2e

#### Scenario: A file card names its kind, name and size
- **WHEN** file cards for a PDF, a text file, an audio file, a zip archive and a file of an unknown type are rendered
- **THEN** each card links to `/files/<id>`, shows the file's name and its size, and carries an icon named for its kind ("PDF file", "Text file", "Audio file", "Archive", "File") with the badge PDF, TXT, AUD, ZIP and none for the unknown type
- **proof:** component

#### Scenario: Insert a file with the slash command
- **WHEN** "/file" is chosen and a `.txt` file picked
- **THEN** a file card for that file replaces the slash text
- **proof:** e2e

#### Scenario: File card opens in a new tab
- **WHEN** a PDF's file card is clicked
- **THEN** a new tab opens `/files/<id>`, which answers `application/pdf` with `Content-Disposition: inline`
- **proof:** e2e

#### Scenario: Oversized file is refused in the editor
- **WHEN** a 17 MB file is dropped
- **THEN** the toast "Files can be up to 16 MB" appears and no card or upload is created
- **proof:** e2e

#### Scenario: Server stores files as-is with their names
- **WHEN** an empty file, a 1 KB file named "Übung 1 (final).txt" and a 17 MB file are posted
- **THEN** the first two are stored byte for byte with their names, the third answers 413 `{ error: 'file-too-large' }`
- **proof:** unit

#### Scenario: Files are served safely with a download fallback
- **WHEN** `/files/<id>` is requested for a PDF, for an HTML file and with `?download=1`
- **THEN** the PDF is inline, the HTML is an attachment, `?download=1` is always an attachment, every response carries `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox` and `filename*=UTF-8''` with the encoded name
- **proof:** unit
