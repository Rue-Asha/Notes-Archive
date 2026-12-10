import { describe, expect, it } from 'vitest';
import { appPage, render } from '#lib/testing/component.ts';
import type { NoteCard as Card, TreeFolder } from '#lib/types.ts';
import NoteCard from './NoteCard.svelte';

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(new Date().getTime() - hours * HOUR).toISOString();

const note = (over: Partial<Card> = {}): Card => ({
	id: 1,
	title: 'Frühling',
	icon: null,
	folderId: null,
	snippet: '',
	tags: [],
	pinned: false,
	updatedAt: ago(2.1),
	...over
});

const folder = (id: number, name: string): TreeFolder => ({ id, name, parentId: null, children: [], notes: [] });

describe('NoteCard', () => {
	it('Scenario: Note card shows its parts', async () => {
		appPage.data = { tree: { folders: [folder(3, 'Reisen')] } };
		const long = 'Im Garten blühen die ersten Krokusse und der Boden ist noch kühl und feucht vom Regen der letzten Tage. '.repeat(6);
		const screen = await render(NoteCard, {
			home: true,
			note: note({ icon: '🌿', snippet: long, folderId: 3, tags: [{ id: 1, name: 'Beet' }, { id: 2, name: 'Saat' }] })
		});

		await expect.element(screen.getByRole('article')).toBeVisible();
		await expect.element(screen.getByText('🌿', { exact: true })).toBeVisible();
		await expect.element(screen.getByRole('heading')).toHaveTextContent('Frühling');
		await expect.element(screen.getByRole('paragraph')).toMatchTextContent(/Im Garten blühen/);
		await expect.element(screen.getByText('Reisen', { exact: true })).toBeVisible();
		expect(screen.getByRole('listitem').elements().map((el) => el.textContent)).toEqual(['Beet', '+1']);
		await expect.element(screen.getByText('2h ago', { exact: true })).toBeVisible();
	});

	it('Scenario: Card shows its first tag and +n', async () => {
		const tags = ['eins', 'zwei', 'drei', 'vier', 'fünf'].map((name, i) => ({ id: i + 1, name }));
		const screen = await render(NoteCard, { note: note({ title: 'Viele Tags', snippet: 'Text', tags }) });

		expect(screen.getByRole('listitem').elements().map((el) => el.textContent)).toEqual(['eins', '+4']);
		await expect.element(screen.getByLabelText('4 more tags')).toBeVisible();
	});

	it('Scenario: Note without text shows Empty note', async () => {
		const screen = await render(NoteCard, { note: note({ title: 'Leer', snippet: '' }) });

		await expect.element(screen.getByRole('paragraph')).toHaveTextContent('Empty note');
	});

	it('Scenario: Untitled note card reads Untitled', async () => {
		const screen = await render(NoteCard, { note: note({ title: '', snippet: 'Nur Text' }) });

		await expect.element(screen.getByRole('heading')).toHaveTextContent('Untitled');
		await expect.element(screen.getByRole('paragraph')).toHaveTextContent('Nur Text');
	});

	it('a whitespace-only title reads Untitled on the card', async () => {
		const screen = await render(NoteCard, { note: note({ title: ' ', snippet: 'Nur Text' }) });

		await expect.element(screen.getByRole('heading')).toHaveTextContent('Untitled');
	});
});
