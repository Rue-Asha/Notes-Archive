import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { docFromText } from '../src/lib/editor/doc.ts';
import { calm, editor, open, reset, seed } from './helpers.ts';

const menu = (page: Page) => page.getByRole('listbox', { name: 'Blocks' });

test('Scenario: Slash menu stays within the visible viewport on phone @phone', async ({ page, request }) => {
	await reset(request);
	const lines = Array.from({ length: 40 }, (_, i) => `Zeile ${i + 1} im langen Text`).join('\n');
	const { notes } = await seed(request, { notes: [{ title: 'Lang', content: docFromText(lines) }] });
	await calm(page);
	await open(page, `/notes/${notes[0]}`);
	// the soft keyboard leaves little of the visual viewport; headless has none, so shrink the window
	await page.setViewportSize({ width: 390, height: 320 });

	await editor(page).getByRole('paragraph').last().click();
	await page.keyboard.press('ControlOrMeta+End');
	await page.keyboard.press('Enter');
	await page.keyboard.type('/');
	await expect(menu(page)).toBeVisible();

	await expect
		.poll(async () => {
			const box = (await menu(page).boundingBox())!;
			const vv = await page.evaluate(() => {
				const v = window.visualViewport!;
				return { top: v.offsetTop, left: v.offsetLeft, width: v.width, height: v.height };
			});
			return (
				box.y >= vv.top && box.x >= vv.left && box.y + box.height <= vv.top + vv.height && box.x + box.width <= vv.left + vv.width
			);
		})
		.toBe(true);
});
