import AxeBuilder from '@axe-core/playwright';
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
		return [...document.querySelectorAll('main *, nav *')]
			.filter((el) => {
				const box = el.getBoundingClientRect();
				return box.width > 0 && box.height > 0 && box.right > innerWidth + 1 && !scrolls(el) && getComputedStyle(el).position !== 'fixed';
			})
			.slice(0, 5)
			.map((el) => `${el.tagName.toLowerCase()}.${el.className} ${el.textContent?.slice(0, 24)}`);
	});
}

test('Scenario: Core pages do not scroll sideways @both', async ({ page, request }) => {
	const list = await screens(page, request);
	await calm(page);

	for (const { name, path } of list) {
		await open(page, path);

		const { scroll, client } = await page.evaluate(() => ({
			scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
			client: document.documentElement.clientWidth
		}));
		expect(scroll, name).toBeLessThanOrEqual(client);
		expect(await pastViewport(page), `${name}: wider than the viewport`).toEqual([]);
	}
});

// design.md P9: serious findings in the app are excluded by rule and selector with the reason, listed in ledger/U4.md; fixing them is a follow-up
const EXCLUDED = [
	{ rule: 'label-content-name-mismatch', target: '.pick', reason: 'a folder path deeper than three levels shows "first / … / last" while the button\'s name holds the full path' },
	{ rule: 'scrollable-region-focusable', target: '.table-scroll', reason: 'a wide table scrolls inside its block and the block takes no keyboard focus' },
	{ rule: 'scrollable-region-focusable', target: 'code', reason: 'a long code line scrolls inside its block and the block takes no keyboard focus' }
];

test('Scenario: Core pages have no serious accessibility violations', async ({ page, request }) => {
	// an axe scan per core page, more than one test's budget once three CI workers share the runner
	test.slow();
	const list = await screens(page, request);
	await calm(page);

	// target-size is off by default even under wcag22aa; landmark-unique is a best practice
	const scan = async (name: string) => {
		const { violations, passes } = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
			.options({ rules: { 'target-size': { enabled: true }, 'landmark-unique': { enabled: true } } })
			.analyze();
		expect(passes.map((rule) => rule.id), `${name}: axe ran`).toEqual(expect.arrayContaining(['target-size', 'landmark-unique']));
		const found = violations
			.filter((v) => v.impact === 'serious' || v.impact === 'critical' || v.id === 'landmark-unique')
			.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, target: n.target.join(' '), impact: v.impact })))
			.filter((f) => !EXCLUDED.some((e) => e.rule === f.rule && e.target === f.target))
			.map((f) => `${f.rule} (${f.impact}): ${f.target}`);
		expect(found, name).toEqual([]);
	};

	for (const { name, path } of list) {
		await open(page, path);
		await scan(name);
	}

	await open(page, '/');
	await page.getByRole('main').getByRole('button', { name: 'Note actions' }).first().click();
	await expect(page.getByRole('menu', { name: 'Note actions' })).toBeVisible();
	await scan('Note actions menu');
});

test('Scenario: App pages load nothing from other origins', async ({ page, request, baseURL }) => {
	const origin = new URL(baseURL!).origin;
	const foreign: string[] = [];
	const fonts = new Map<string, number>();
	page.on('request', (req) => {
		const url = new URL(req.url());
		if (url.protocol.startsWith('http') && url.origin !== origin) foreign.push(req.url());
	});
	page.on('response', (res) => {
		const url = new URL(res.url());
		if (url.origin === origin && url.pathname.startsWith('/fonts/fingerprint/') && !fonts.has(url.pathname)) fonts.set(url.pathname, res.status());
	});

	for (const { path } of await screens(page, request)) await open(page, path);

	expect(foreign).toEqual([]);
	for (const file of ['gilda-display-latin', 'dm-sans-latin']) await expect.poll(() => fonts.get(`/fonts/fingerprint/${file}.woff2`), file).toBe(200);
});
