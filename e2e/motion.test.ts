import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { COPY } from '../src/lib/copy.ts';
import { calm, clientNav, editor, folderLink, open, reset, seed, sidebar, stays, treeScope } from './helpers.ts';

type Seen = { tag: string; key: string | null };

// Svelte runs its transitions through element.animate(); an intro is over before a poll could see it, so the page
// records every call that has a duration: which element and which row
async function record(page: Page): Promise<() => Promise<Seen[]>> {
	await page.addInitScript(() => {
		const seen: Seen[] = [];
		(window as unknown as { __seen: Seen[] }).__seen = seen;
		const animate = Element.prototype.animate;
		Element.prototype.animate = function (this: Element, keyframes, options) {
			const duration = typeof options === 'number' ? options : Number(options?.duration ?? 0);
			const pinned = this.getAttribute('data-pinned-id');
			if (duration > 0) seen.push({ tag: this.tagName.toLowerCase(), key: this.getAttribute('data-key') ?? (pinned ? `p${pinned}` : null) });
			return animate.call(this, keyframes, options);
		};
	});
	return () => page.evaluate(() => (window as unknown as { __seen: Seen[] }).__seen.splice(0));
}

// everything a transform, translate, scale or rotate could animate; opacity and colour changes are allowed
const MOVEMENT = new Set(['transform', 'translate', 'scale', 'rotate', 'offsetDistance', 'insetBlockStart', 'insetInlineStart', 'top', 'left']);

// A fresh page load starts a fresh recording, so the test drains it with moved() before every load. Also catches CSS transitions and keyframe animations, which never pass through element.animate(): the page looks at
// document.getAnimations() on every frame and on every animationstart and keeps each animation that moves something
async function recordMovement(page: Page): Promise<() => Promise<string[]>> {
	await page.addInitScript((movement) => {
		const moved = new Set<string>();
		(window as unknown as { __moved: Set<string> }).__moved = moved;
		const sample = () => {
			for (const animation of document.getAnimations()) {
				const effect = animation.effect as KeyframeEffect | null;
				const name = (animation as CSSTransition).transitionProperty ?? (animation as CSSAnimation).animationName ?? 'waapi';
				for (const frame of effect?.getKeyframes() ?? [])
					for (const property of Object.keys(frame)) if (movement.includes(property)) moved.add(`${property}|${name}|${effect?.target?.tagName.toLowerCase()}`);
			}
		};
		const tick = () => {
			sample();
			requestAnimationFrame(tick);
		};
		tick();
		document.addEventListener('animationstart', sample, true);
	}, [...MOVEMENT]);
	return () =>
		page.evaluate(() => {
			const moved = (window as unknown as { __moved: Set<string> }).__moved;
			const found = [...moved];
			moved.clear();
			return found;
		});
}

// Svelte starts a transition a frame after it sets the first keyframe: collect the calls until `pick` finds some
async function until(seen: () => Promise<Seen[]>, pick: (a: Seen) => boolean): Promise<Seen[]> {
	let calls: Seen[] = [];
	await expect.poll(async () => (calls = calls.concat(await seen())).filter(pick).length).toBeGreaterThan(0);
	return calls.filter(pick);
}

const quiet = (seen: () => Promise<Seen[]>, pick: (a: Seen) => boolean = () => true) => stays(async () => (await seen()).filter(pick).length === 0, 400);

test('Scenario: Navigation stays instant', async ({ page, request }) => {
	await reset(request);
	const { folders } = await seed(request, {
		folders: [{ name: 'Reisen' }, { name: 'Garten' }],
		notes: [
			{ title: 'Packliste', folder: 0 },
			{ title: 'Beete', folder: 1 }
		]
	});
	const seen = await record(page);
	await open(page, `/folders/${folders[0]}`);
	await seen();

	await page.getByRole('main').locator('a[href^="/notes/"]').first().waitFor();
	await page.evaluate((href) => {
		const a = document.createElement('a');
		a.href = href;
		document.body.append(a);
		a.click();
		a.remove();
	}, `/folders/${folders[1]}`);
	await page.waitForURL((url) => url.pathname === `/folders/${folders[1]}`);
	await expect(page.getByRole('main').getByText('Beete')).toBeVisible();
	await quiet(seen, (a) => a.tag === 'li');
});

// regression: motion used to be hushed in beforeNavigate, so a leave the note page's failed-save guard cancelled left every
// row still until the next navigation that went through
test('A cancelled navigation leaves motion on', async ({ page, request }) => {
	await reset(request);
	const { notes } = await seed(request, { folders: [{ name: 'Beta' }], notes: [{ title: 'Fehler' }] });
	const seen = await record(page);
	await open(page, `/notes/${notes[0]}`);
	await editor(page).click();
	await page.route(`**/api/notes/${notes[0]}`, (route) => (route.request().method() === 'PATCH' ? route.fulfill({ status: 500, body: 'down' }) : route.continue()));
	await page.keyboard.type('Wort');
	await expect(page.locator('[data-save-state]')).toHaveText(COPY.saveFailed);

	await sidebar(page).getByRole('link', { name: 'Home' }).click();
	await expect(page.locator('[data-save-state]')).toHaveText(COPY.saveFailed);
	expect(new URL(page.url()).pathname).toBe(`/notes/${notes[0]}`);
	await seen();

	await sidebar(page).getByRole('button', { name: 'New folder' }).click();
	const field = sidebar(page).getByRole('textbox', { name: 'Folder name' });
	await expect(field).toBeVisible();
	const fresh = await sidebar(page).locator('li[data-key]:has(> .row input[aria-label="Folder name"])').getAttribute('data-key');
	await until(seen, (a) => a.key === fresh);
});

test('Scenario: Reduced motion makes all of it instant @both', async ({ page, request }, info) => {
	await reset(request);
	const { notes } = await seed(request, {
		folders: [{ name: 'Beta' }],
		notes: [
			{ title: 'Ruhig', body: 'Ein Satz.', pinnedAt: '2026-11-01T09:00:00.000Z' },
			{ title: 'Still', body: 'Noch ein Satz.', pinnedAt: '2026-11-02T09:00:00.000Z' }
		]
	});
	const seen = await record(page);
	const moved = await recordMovement(page);
	await calm(page);
	await open(page, '/');
	const scope = await treeScope(page, info);
	await seen();

	await scope.getByRole('button', { name: 'New folder' }).first().click();
	await expect(page.getByRole('textbox', { name: 'Folder name' })).toBeVisible();
	await page.getByRole('textbox', { name: 'Folder name' }).fill('Alpha');
	await page.keyboard.press('Enter');
	await expect(folderLink(scope, 'Alpha')).toBeVisible();
	await quiet(seen);
	expect(await moved()).toEqual([]);

	await open(page, '/');
	await page.getByRole('main').getByRole('region', { name: 'Pinned' }).getByRole('button', { name: 'Note actions' }).first().click();
	await expect(page.getByRole('menu', { name: 'Note actions' })).toBeVisible();
	const saved = page.waitForRequest((req) => new URL(req.url()).pathname === '/api/pinned' && req.method() === 'PUT');
	await page.getByRole('menuitem', { name: 'Move down' }).click();
	await saved;
	await clientNav(page, '/folders');
	await page.getByRole('main').getByRole('link').first().click();
	await expect(page).toHaveURL(/\/folders\/\d+$/);
	await clientNav(page, '/search?q=ruhig');
	await quiet(seen);
	expect(await moved()).toEqual([]);

	await open(page, `/notes/${notes[0]}`);
	await page.getByRole('button', { name: 'Note menu' }).click();
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	const dialog = page.getByRole('alertdialog');
	await expect(dialog).toBeVisible();
	// the fingerprint floor keeps colour and opacity in the property list; every duration is zero
	const durations = await dialog.evaluate((el) => getComputedStyle(el).transitionDuration.split(',').map((d) => parseFloat(d)));
	expect(durations.every((d) => d === 0)).toBe(true);
	await quiet(seen);
	expect(await moved()).toEqual([]);
});
