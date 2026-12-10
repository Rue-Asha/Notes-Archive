import { expect, test } from './fixtures.ts';
import { calm, open, reset, seed } from './helpers.ts';

test('Scenario: Toast survives a redirect', async ({ page, request }) => {
	await reset(request);
	const { folders } = await seed(request, { folders: [{ name: 'Reisen' }] });
	await calm(page);
	await open(page, `/folders/${folders[0]}`);
	// the upload answers only after the person has left the folder page
	let release!: () => void;
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route(`**/api/folders/${folders[0]}/cover`, async (route) => {
		await held;
		await route.fulfill({ status: 500, body: 'nope' });
	});

	const sent = page.waitForRequest(`**/api/folders/${folders[0]}/cover`);
	await page.getByRole('main').getByLabel('Add cover').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('png') });
	await sent;
	await page.getByRole('link', { name: 'Home' }).first().click();
	await page.waitForURL((url) => url.pathname === '/');
	release();

	const toast = page.getByRole('status').filter({ hasText: "Couldn't upload — try again" });
	await expect(toast).toBeVisible();
	expect(new URL(page.url()).pathname).toBe('/');

	// a full page load drops the in-memory store; the toast comes back from sessionStorage
	await page.goto(`/folders/${folders[0]}`);
	await expect(toast).toBeVisible();
});

test('Regression: blocked site data leaves the app and its toasts working', async ({ page, request }) => {
	await reset(request);
	const { folders } = await seed(request, { folders: [{ name: 'Reisen' }] });
	await calm(page);
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.addInitScript(() => {
		Object.defineProperty(window, 'sessionStorage', {
			get() {
				throw new DOMException('The operation is insecure.', 'SecurityError');
			}
		});
	});
	await open(page, `/folders/${folders[0]}`);

	await page.getByRole('main').getByLabel('Add cover').setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
	await expect(page.getByRole('status').filter({ hasText: "That file isn't an image" })).toBeVisible();
	expect(errors).toEqual([]);
});
