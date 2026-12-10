import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COPY } from '#lib/copy.ts';
import { navigation, render } from '#lib/testing/component.ts';
import type { NoteCard, SearchHit } from '#lib/types.ts';
import CommandPalette from './CommandPalette.svelte';
import { closePalette, openPalette } from './palette.svelte.ts';

const note = (id: number, title: string, snippet = ''): NoteCard => ({
	id,
	title,
	icon: null,
	folderId: null,
	snippet,
	tags: [],
	pinned: false,
	updatedAt: '2026-12-01T10:00:00.000Z'
});

const hit = (card: NoteCard): SearchHit => ({ note: card, parts: [{ text: card.snippet, hit: false }], inBody: true });

// one pending /api/search request: the test decides when and how it ends, and an abort ends it as a real fetch does
type Asked = { term: string; settled: boolean; answer(body: { hits?: SearchHit[]; recent?: NoteCard[] }): void; fail(): void };
let asks: Asked[] = [];

beforeEach(async () => {
	asks = [];
	vi.stubGlobal('fetch', (url: string, init: { signal: AbortSignal }) =>
		new Promise((resolve, reject) => {
			if (!url.startsWith('/api/search?')) throw new Error(`unexpected request ${url}`);
			const ask: Asked = {
				term: new URL(url, location.href).searchParams.get('q') ?? '',
				settled: false,
				answer: (body) => {
					ask.settled = true;
					resolve({ ok: true, json: async () => ({ hits: [], recent: [], ...body }) });
				},
				fail: () => {
					ask.settled = true;
					reject(new TypeError('Failed to fetch'));
				}
			};
			init.signal.addEventListener('abort', () => {
				ask.settled = true;
				reject(new DOMException('The operation was aborted.', 'AbortError'));
			});
			asks.push(ask);
		})
	);
	await page.viewport(1280, 800);
});

afterEach(() => {
	closePalette();
	vi.unstubAllGlobals();
});

const asked = (term: string) =>
	vi.waitFor(
		() => {
			const ask = asks.find((a) => a.term === term && !a.settled);
			expect(ask, `no pending request for "${term}"`).toBeDefined();
			return ask!;
		},
		{ timeout: 5000 }
	);

async function opened(recent: NoteCard[] = []) {
	const screen = await render(CommandPalette);
	openPalette();
	(await asked('')).answer({ recent });
	const palette = screen.getByRole('dialog', { name: 'Search' });
	const input = palette.getByRole('combobox', { name: 'Search notes' });
	await expect.element(input).toHaveFocus();
	return {
		palette,
		input,
		hits: palette.getByRole('group', { name: 'Notes' }),
		recent: palette.getByRole('group', { name: 'Recent' }),
		options: palette.getByRole('option'),
		seeAll: palette.getByRole('option', { name: COPY.seeAll })
	};
}

describe('CommandPalette', () => {
	it('Scenario: No hits shows No notes match', async () => {
		const ui = await opened([note(1, 'Tulpenbeet', 'Im Garten')]);

		await ui.input.fill('zzzz');
		(await asked('zzzz')).answer({ hits: [] });

		await expect.element(ui.palette.getByRole('status')).toHaveTextContent('No notes match “zzzz”');
		await expect.element(ui.hits).not.toBeInTheDocument();
	});

	it('Scenario: Enter on a note waits for the answer', async () => {
		const alpha = note(1, 'Alpha', 'Erster');
		const beta = note(2, 'Beta', 'Zweiter');
		const ui = await opened([alpha, beta]);
		await ui.input.fill('alp');
		(await asked('alp')).answer({ hits: [hit(alpha)] });
		await expect.poll(() => ui.hits.getByRole('option').elements().length).toBe(1);

		// the first row is still the hit for "alp": Enter there does nothing while "beta" has no answer
		await ui.input.fill('beta');
		const pending = await asked('beta');
		await expect.element(ui.hits.getByRole('option')).toMatchTextContent(/Alpha/);
		await userEvent.keyboard('{Enter}');
		expect(navigation.goto).not.toHaveBeenCalled();

		pending.answer({ hits: [hit(beta)] });
		await expect.element(ui.hits.getByRole('option')).toMatchTextContent(/Beta/);
		// the held Enter was dropped, not queued: the answer alone opens nothing
		expect(navigation.goto).not.toHaveBeenCalled();
		await userEvent.keyboard('{Enter}');
		expect(navigation.goto).toHaveBeenCalledExactlyOnceWith('/notes/2');
	});

	it('Scenario: A failed search clears the hits and says so', async () => {
		const ui = await opened();

		await ui.input.fill('beta');
		(await asked('beta')).answer({ hits: [hit(note(2, 'Beta', 'Zweiter'))] });
		await expect.poll(() => ui.hits.getByRole('option').elements().length).toBe(1);
		// the next query fails: the hit for "beta" goes, the list says the search failed, and Enter opens nothing stale
		await ui.input.fill('betax');
		(await asked('betax')).fail();

		await expect.element(ui.palette.getByRole('status')).toHaveTextContent(COPY.loadFailed);
		await expect.element(ui.hits).not.toBeInTheDocument();
		await expect.element(ui.palette.getByRole('option', { selected: true })).toHaveTextContent(COPY.newNote);
		await userEvent.keyboard('{ArrowUp}');
		await expect.element(ui.seeAll).toHaveAttribute('aria-selected', 'true');
		await userEvent.keyboard('{Enter}');
		expect(navigation.goto).toHaveBeenCalledExactlyOnceWith('/search?q=betax');
	});

	it('Scenario: Typing back to an answered term after a failure does not claim there are no matches', async () => {
		const ui = await opened();
		await ui.input.fill('beta');
		(await asked('beta')).answer({ hits: [hit(note(2, 'Beta', 'Zweiter'))] });
		await expect.poll(() => ui.hits.getByRole('option').elements().length).toBe(1);
		await ui.input.fill('betax');
		(await asked('betax')).fail();
		await expect.element(ui.palette.getByRole('status')).toHaveTextContent(COPY.loadFailed);

		// "beta" was answered before the failure, but its hits are gone: until it answers again the list is not "No notes match"
		await ui.input.fill('beta');
		const again = await asked('beta');
		await expect.element(ui.palette.getByText('No notes match')).not.toBeInTheDocument();
		await expect.element(ui.hits).not.toBeInTheDocument();
		again.answer({ hits: [hit(note(2, 'Beta', 'Zweiter'))] });
		await expect.poll(() => ui.hits.getByRole('option').elements().length).toBe(1);
	});

	it('Scenario: See all results runs while the answer is pending', async () => {
		const ui = await opened([note(2, 'Beta', 'Zweiter')]);

		await ui.input.fill('beta');
		await userEvent.keyboard('{ArrowUp}');
		await expect.element(ui.seeAll).toHaveAttribute('aria-selected', 'true');
		await asked('beta');
		await userEvent.keyboard('{Enter}');

		expect(navigation.goto).toHaveBeenCalledExactlyOnceWith('/search?q=beta');
	});

	it('Scenario: Options stay out of the tab order and follow the arrow keys', async () => {
		const ui = await opened();

		await ui.input.fill('garten');
		(await asked('garten')).answer({ hits: [hit(note(1, 'Tulpenbeet', 'Garten')), hit(note(2, 'Gartenplan', 'Garten'))] });
		await expect.poll(() => ui.hits.getByRole('option').elements().length).toBe(2);

		for (const option of ui.options.elements()) expect(option.getAttribute('tabindex')).toBe('-1');
		const [first, second] = ui.hits.getByRole('option').elements();
		await expect.element(ui.input).toHaveAttribute('aria-activedescendant', first.id);
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(ui.hits.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true');
		await expect.element(ui.input).toHaveAttribute('aria-activedescendant', second.id);
		expect(ui.palette.getByRole('option', { selected: true }).elements()).toHaveLength(1);
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement?.getAttribute('role')).not.toBe('option');
	});
});
