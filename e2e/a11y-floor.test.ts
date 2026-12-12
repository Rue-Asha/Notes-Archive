import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { screens } from './a11y-seed.ts';
import { calm, open } from './helpers.ts';

// The frame clips its own overflow (`overflow: clip`), so scrollWidth alone cannot see a box wider than the screen.
// Lists what runs past the right edge; only an ancestor the user can scroll (a table, a code block) excuses a box.
async function pastViewport(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const root = document.documentElement;
		const scrolls = (el: Element) => {
			for (let node = el.parentElement; node && node !== root; node = node.parentElement)
				if (['auto', 'scroll'].includes(getComputedStyle(node).overflowX) && node.scrollWidth > node.clientWidth) return true;
			return false;
		};
		return [...document.querySelectorAll('main *, nav, nav *')]
			.filter((el) => {
				const box = el.getBoundingClientRect();
				return box.width > 0 && box.height > 0 && box.right > innerWidth + 1 && !scrolls(el) && getComputedStyle(el).position !== 'fixed';
			})
			.slice(0, 5)
			.map((el) => `${el.tagName.toLowerCase()}.${el.className} ${el.textContent?.slice(0, 24)}`);
	});
}

test('Scenario: No horizontal page scroll from 320 to 1920 @nightly', async ({ page, request }) => {
	// five widths over every worst-case screen took 32 s on a CI worker and was still going at the 30 s limit
	test.slow();
	const list = await screens(page, request);
	await calm(page);

	for (const width of [320, 375, 768, 1280, 1920]) {
		await page.setViewportSize({ width, height: 800 });
		for (const { name, path } of list) {
			await open(page, path);
			const wide = await page.evaluate(() => ({
				page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
				body: document.body.scrollWidth - document.documentElement.clientWidth
			}));
			expect(Math.max(wide.page, wide.body), `${name} at ${width}`).toBeLessThanOrEqual(0);
			expect(await pastViewport(page), `${name} at ${width}: wider than the viewport`).toEqual([]);
		}
	}
});
