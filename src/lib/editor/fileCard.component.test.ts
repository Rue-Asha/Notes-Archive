import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { FileCard } from './fileCard.ts';

let editor: Editor | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
	editor?.destroy();
	host?.remove();
	editor = host = null;
});

function cards(...attrs: Record<string, unknown>[]) {
	host = document.body.appendChild(document.createElement('div'));
	editor = new Editor({
		element: host,
		extensions: [StarterKit, FileCard],
		content: { type: 'doc', content: attrs.map((a) => ({ type: 'fileCard', attrs: a })) }
	});
	return page.elementLocator(host).getByRole('link');
}

describe('file card', () => {
	it('Scenario: A file card names its kind, name and size', async () => {
		const links = cards(
			{ id: 11, name: 'Mietvertrag Köln.pdf', size: 15, mime: 'application/pdf' },
			{ id: 12, name: 'notizen.txt', size: 1536, mime: 'text/plain' },
			{ id: 13, name: 'lied.mp3', size: 4 * 1024 * 1024, mime: 'audio/mpeg' },
			{ id: 14, name: 'fotos.zip', size: 0, mime: 'application/zip' },
			{ id: 15, name: 'rohdaten.bin', size: 20, mime: 'application/octet-stream' }
		);

		const expected: [href: string, name: string, size: string, kind: string, badge?: string][] = [
			['/files/11', 'Mietvertrag Köln.pdf', '15 B', 'PDF file', 'PDF'],
			['/files/12', 'notizen.txt', '1.5 KB', 'Text file', 'TXT'],
			['/files/13', 'lied.mp3', '4 MB', 'Audio file', 'AUD'],
			['/files/14', 'fotos.zip', '0 B', 'Archive', 'ZIP'],
			['/files/15', 'rohdaten.bin', '20 B', 'File']
		];
		await expect.element(links).toHaveLength(expected.length);
		for (const [i, [href, name, size, kind, badge]] of expected.entries()) {
			const card = links.nth(i);
			await expect.element(card).toHaveAttribute('href', href);
			await expect.element(card.getByText(name, { exact: true })).toBeVisible();
			await expect.element(card.getByText(size, { exact: true })).toBeVisible();
			const icon = card.getByRole('img', { name: kind });
			await expect.element(icon).toBeVisible();
			expect(icon.element().dataset.badge).toBe(badge);
		}
	});
});
