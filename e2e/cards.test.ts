import { expect, test } from './fixtures.ts';
import { calm, open, reset, seed } from './helpers.ts';

test('a folder row reads Untitled for a note without a title', async ({ page, request }) => {
	await reset(request);
	const { folders } = await seed(request, { folders: [{ name: 'Garten' }], notes: [{ body: 'Nur Text', folder: 0 }] });
	await calm(page);
	await open(page, `/folders/${folders[0]}`);

	await expect(page.locator('[data-note-row] [data-note-title]')).toHaveText('Untitled');
	await expect(page.locator('[data-note-row] .snippet')).toHaveText('Nur Text');
});

test('a folder row reads Untitled for a whitespace-only title', async ({ page, request }) => {
	await reset(request);
	const { folders } = await seed(request, { folders: [{ name: 'Garten' }], notes: [{ title: ' ', body: 'Nur Text', folder: 0 }] });
	await calm(page);
	await open(page, `/folders/${folders[0]}`);

	await expect(page.locator('[data-note-row] [data-note-title]')).toHaveText('Untitled');
});
