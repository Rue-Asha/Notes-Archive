## MODIFIED Requirements

### Requirement: Preview cards in the editor
Pasting a URL alone into an empty paragraph SHALL turn it into a link preview card (title, description, site name, image when present); a URL inside a sentence SHALL stay an inline link; undo right after the paste SHALL turn the card back into a plain link; an invalid URL SHALL stay plain text; when no preview can be fetched the card SHALL show only the domain and URL.

#### Scenario: Pasting a URL alone makes a preview card
- **WHEN** `https://garden.example/` (fake remote page with og:title "Garden Notes", og:description, og:site_name "Garden" and og:image) is pasted into an empty paragraph
- **THEN** a card shows "Garden Notes", the description, "Garden" and an image from `/images/<id>`, and the stored content holds a `linkPreview` node with those attributes
- **proof:** e2e

#### Scenario: URL inside a sentence stays an inline link
- **WHEN** `https://garden.example/` is pasted after "Siehe " in a paragraph
- **THEN** the paragraph reads "Siehe https://garden.example/" with the URL as a link and no card is created
- **proof:** e2e

#### Scenario: Undo turns the card back into a link
- **WHEN** a URL is pasted alone, the card appears, and Cmd/Ctrl+Z is pressed once
- **THEN** the card is gone and the paragraph holds the URL as a link
- **proof:** e2e

#### Scenario: Invalid URL stays plain text
- **WHEN** `htp:/kaputt` is pasted alone into an empty paragraph
- **THEN** the paragraph holds that text without a link and no card is created
- **proof:** e2e

#### Scenario: Failed preview shows domain and URL only
- **WHEN** `https://blocked.example/page` (fake remote answers 403) is pasted alone
- **THEN** a card shows "blocked.example" and the URL, with no title, description or image
- **proof:** component (the paste handler asks `/api/preview` and the card keeps domain and URL for the server's domain-only answer; a refused page becoming that answer is unit: `src/lib/server/preview.test.ts` "answers domain and URL only for a page without a preview")

#### Scenario: Private address gives a domain-only card
- **WHEN** `http://192.168.1.10/admin` is pasted alone
- **THEN** a card shows "192.168.1.10" and the URL, with no title, description or image
- **proof:** component (same card; the server's answer for a private address is unit: `src/routes/api/preview/preview-api.test.ts` "answers domain and URL only for a private address")
